import {createHash,randomUUID} from 'node:crypto';
import {existsSync} from 'node:fs';
import {mkdir,readFile,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {defaultSyncTime,nextSyncAt,publicSync,recordSync,scheduleTime,syncDue} from './storage-schedule.js';
import {IntegrationTokens} from './integrations.js';
import {
  MultiUserJsonStore,MultiUserMySQLStore,exportRuntimeData,importRuntimeData,verifyRuntimeData,
  normalizeMySQLConfig,readStorageConfig,readStorageSettings,storageConfigPath,writeStorageConfig,writePrivateStorageJSON,
} from './persistence.js';

import {collectFiles,manifest,fileStats,installFiles,archiveFor} from './attachment-backup.js';
import {ensureFileTable,writeSQLFiles,readSQLFiles} from './attachment-sql.js';

const tables=['erp_user','erp_state','erp_session','erp_audit','erp_snapshot','erp_push','erp_vapid','erp_push_sent','erp_integration_token','erp_attachment'];
const invalid=(message,statusCode=422)=>Object.assign(new Error(message),{statusCode});
const jsonValue=value=>typeof value==='string'?JSON.parse(value):value;
const sorted=(rows,key)=>[...rows].sort((a,b)=>key(a).localeCompare(key(b)));
const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'
  ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])):value;
const digest=value=>createHash('sha256').update(JSON.stringify(stable(value))).digest('hex');
const sqlIdentifier=value=>'`'+value.replaceAll('`','``')+'`';
const planTTL=10*60_000;

function databaseError(error){
  if(error.statusCode)return error;
  const messages={
    ECONNREFUSED:'连接被拒绝，请检查数据库服务、地址和端口。',
    ETIMEDOUT:'数据库连接超时，请检查 NAS 到数据库的网络。',
    EHOSTUNREACH:'服务器无法访问数据库主机，请核对网络路径。',
    ECONNRESET:'数据库连接已中断，请检查网络后重试。',
    PROTOCOL_CONNECTION_LOST:'未收到完整的 MySQL 响应，请检查数据库服务、监听地址和端口。',
    EAI_AGAIN:'数据库主机解析暂时失败，将在下次同步时重试。',
    ER_HOST_NOT_PRIVILEGED:'数据库未允许这台服务器登录，请检查访问来源限制。',
    ER_NET_PACKET_TOO_LARGE:'账本超过 MySQL 单次传输限制，请检查 max_allowed_packet。',
    ENOTFOUND:'找不到数据库主机，请核对地址。',
    ER_ACCESS_DENIED_ERROR:'登录失败，请检查用户名、密码和允许连接的主机。',
    ER_DBACCESS_DENIED_ERROR:'此账号无权访问目标数据库，请授权后重试。',
    ER_TABLEACCESS_DENIED_ERROR:'此账号缺少读写或建表权限，请检查数据库授权。',
    ER_SPECIFIC_ACCESS_DENIED_ERROR:'此账号缺少操作所需权限，请检查数据库授权。',
    ER_BAD_DB_ERROR:'目标数据库不存在，请先在此页面创建。',
    ER_NOT_SUPPORTED_AUTH_MODE:'此账号的认证方式不受支持，请检查数据库配置。',
  };
  return invalid(messages[error.code]||'数据库操作未完成，请检查连接、授权和数据库日志。');
}

async function inspectTables(connection){
  const [rows]=await connection.query('SHOW FULL TABLES');
  const names=[];
  for(const row of rows){
    const [name,type]=Object.values(row);
    if(type!=='BASE TABLE'||!tables.includes(name))return {databaseState:'occupied',reason:'foreign_tables'};
    names.push(name);
  }
  for(const name of names){
    const [record]=await connection.query('SELECT 1 FROM '+sqlIdentifier(name)+' LIMIT 1');
    if(record.length)return {databaseState:'occupied',reason:'erp_data'};
  }
  return {databaseState:names.length===tables.length?'ready':'empty'};
}

async function inspectMySQL(config,{create=false}={}){
  let driver,connection;
  try{driver=await import('mysql2/promise');}
  catch{throw invalid('服务器未安装 MySQL 驱动 mysql2。',503);}
  const {database,...credentials}=config;
  const quoted=sqlIdentifier(database);
  try{
    connection=await driver.createConnection({...credentials,connectTimeout:6000});
    connection.connection.stream.setTimeout(30000,()=>connection.destroy());
    const [[{version}]]=await connection.query('SELECT VERSION() AS version');
    try{await connection.query('USE '+quoted);}
    catch(error){
      if(error.code!=='ER_BAD_DB_ERROR')throw error;
      if(!create)return {ok:true,version,database,databaseState:'missing'};
      // MySQL can report DBACCESS_DENIED when an account may not CREATE a schema.
      await connection.query('CREATE DATABASE IF NOT EXISTS '+quoted+' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
      await connection.query('USE '+quoted);
    }
    return {ok:true,version,database,...await inspectTables(connection)};
  }catch(error){throw databaseError(error);}
  finally{await connection?.end().catch(()=>{});}
}

async function readJSON(path,fallback){
  try{return JSON.parse(await readFile(path,'utf8'));}
  catch(error){if(error.code==='ENOENT')return fallback;throw error;}
}

async function relatedData(runtime,users){
  const root=runtime.directory;
  if(runtime.name==='json'){
    const [tokens,vapid,byUser]=await Promise.all([
      readJSON(join(root,'integration-tokens.json'),{tokens:[]}),
      readJSON(join(root,'vapid.json'),null),
      Promise.all(users.map(async ({id})=>({
        snapshots:(await readJSON(join(root,`snapshots-${id}.json`),{snapshots:[]})).snapshots.map(row=>({userID:id,day:row.day,netWorth:row.netWorth,assets:row.assets,liabilities:row.liabilities})),
        push:(await readJSON(join(root,`push-${id}.json`),{subscriptions:[]})).subscriptions.map(row=>({userID:id,endpoint:row.endpoint,...row.keys})),
      }))),
    ]);
    return {tokens:tokens.tokens,push:byUser.flatMap(row=>row.push),snapshots:byUser.flatMap(row=>row.snapshots),vapid};
  }
  const connection=runtime.pool;
  const [tokenRows]=await connection.execute('SELECT metadata_json FROM erp_integration_token').catch(error=>{
    if(error.code==='ER_NO_SUCH_TABLE')return [[]];
    throw error;
  });
  const [snapshots]=await connection.execute(`SELECT user_id AS userID,DATE_FORMAT(day,'%Y-%m-%d') AS day,net_worth AS netWorth,assets,liabilities FROM erp_snapshot`);
  const [push]=await connection.execute('SELECT user_id AS userID,endpoint,p256dh,auth FROM erp_push');
  const [[vapid]]=await connection.execute('SELECT public_key AS publicKey,private_key AS privateKey FROM erp_vapid WHERE id=1');
  return {tokens:tokenRows.map(row=>jsonValue(row.metadata_json)),snapshots,push,vapid:vapid||null};
}

function comparableRelated(data){
  return {
    tokens:sorted(data.tokens,row=>row.id),
    snapshots:sorted(data.snapshots,row=>row.userID+row.day),
    push:sorted(data.push,row=>row.userID+row.endpoint),
    vapid:data.vapid,
  };
}

function migrationCounts(data){
  const states=Object.values(data.core.states);
  const count=key=>states.reduce((sum,state)=>sum+(Array.isArray(state[key])?state[key].length:0),0);
  const files=fileStats(data.files);
  return {attachments:files.count,attachmentBytes:files.bytes,users:data.core.users.length,ledgers:states.length,logs:count('logs'),accounts:count('accounts'),
    assets:count('possessions'),snapshots:data.related.snapshots.length,connections:data.related.tokens.length};
}

function compareData(expected,actual){
  const core=verifyRuntimeData(expected.core,actual.core);
  if(!core.ok||manifest(expected.files)!==manifest(actual.files)||digest(comparableRelated(expected.related))!==digest(comparableRelated(actual.related)))
    throw invalid('迁移后的账本、附件或连接资料校验未通过，服务仍使用原存储。',409);
  return migrationCounts(actual);
}

async function loadSnapshot(runtime){
  const core=await exportRuntimeData(runtime);
  const files=runtime.name==='mysql'?await readSQLFiles(runtime.pool):collectFiles(runtime.directory,core,{includeOrphans:true});
  const missing=[];
  if(runtime.name==='json'){
    for(const [type,file] of [['document','document-files.sqlite'],['inbox','cloud.sqlite'],['screenshot','possession-screenshots']])
      if(!existsSync(join(runtime.directory,file)))missing.push(type);
    if(!Object.keys(core.states).some(k=>existsSync(join(runtime.directory,'attachments-'+k))))missing.push('receipt');
  }
  return {core,files,missing,related:await relatedData(runtime,core.users)};
}

async function insertRelated(connection,data){
  for(const row of data.tokens)await connection.execute('INSERT INTO erp_integration_token (id,user_id,token_hash,metadata_json) VALUES (?,?,?,?)',
    [row.id,row.userID,row.hash,JSON.stringify(row)]);
  for(const row of data.snapshots)await connection.execute('INSERT INTO erp_snapshot (user_id,day,net_worth,assets,liabilities) VALUES (?,?,?,?,?)',
    [row.userID,row.day,row.netWorth,row.assets,row.liabilities]);
  for(const row of data.push)await connection.execute('INSERT INTO erp_push (user_id,endpoint,p256dh,auth) VALUES (?,?,?,?)',
    [row.userID,row.endpoint,row.p256dh,row.auth]);
  if(data.vapid)await connection.execute('INSERT INTO erp_vapid (id,public_key,private_key) VALUES (1,?,?)',[data.vapid.publicKey,data.vapid.privateKey]);
}

function jsonChanges(data){
  const files={'users.json':{users:data.core.users},'sessions.json':{sessions:{}},
    'integration-tokens.json':{tokens:data.related.tokens},'vapid.json':data.related.vapid};
  const ids=[...data.core.users.map(user=>user.id),...Object.keys(data.core.states)];
  if(ids.some(id=>typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/u.test(id)))throw invalid('本地账本编号无效，已停止迁移。',409);
  for(const {id} of data.core.users){
    files[`snapshots-${id}.json`]={snapshots:data.related.snapshots.filter(row=>row.userID===id).map(({userID,...row})=>row)};
    files[`push-${id}.json`]={subscriptions:data.related.push.filter(row=>row.userID===id)
      .map(({endpoint,p256dh,auth})=>({endpoint,keys:{p256dh,auth}}))};
  }
  for(const [id,state] of Object.entries(data.core.states))files[`state-${id}.json`]=state;
  return files;
}

async function applyJSONChanges(directory,files){
  for(const [name,value] of Object.entries(files)){
    const path=join(directory,name);
    if(value===null)await rm(path,{force:true});
    else await writePrivateStorageJSON(path,value);
  }
}

const targetKey=({host,port,user,database})=>digest([host,port,user,database]);
function snapshotHash(data){
  return digest({...(data.files.length?{files:manifest(data.files)}:{}),users:sorted(data.core.users,u=>u.id),states:data.core.states,related:comparableRelated(data.related)});
}
function managedTarget(file,config){
  const sync=file?.sync;
  return (sync?.fingerprint||sync?.pending)&&sync.target===targetKey(config)?sync:null;
}
const changedTarget=()=>invalid('MySQL 副本已被其他程序修改，已停止写入。请核对两边的数据或使用新的空库。',409);
const managedTables=['erp_integration_token','erp_push','erp_snapshot','erp_vapid','erp_state','erp_user'];
async function copyToMySQL(config,previous,data,{promote=false,checkSource}={}){
  let connection,locked=false,transaction=false;
  const fingerprint=snapshotHash(data);
  try{
    const driver=await import('mysql2/promise');
    connection=await driver.createConnection({...config,connectTimeout:6500,charset:'utf8mb4'});
    connection.connection.stream.setTimeout(45000,()=>connection.destroy());
    const lock='personal-erp-migration-'+digest(config.database).slice(0,25);
    const [[outcome]]=await connection.execute('SELECT GET_LOCK(?,8) AS acquired',[lock]);
    if(Number(outcome.acquired)!==1)throw invalid('目标数据库正在复制，请稍后重试。',409);
    locked=true;
    const [schema]=await connection.query('SELECT TABLE_NAME AS name, ENGINE AS engine FROM information_schema.tables WHERE table_schema=DATABASE()');
    const legacy=schema.length===tables.length-1&&!schema.some(t=>t.name==='erp_attachment');
    if((!legacy&&schema.length!==tables.length)||schema.some(t=>!tables.includes(t.name)||t.engine!=='InnoDB'))
      throw invalid('目标库结构不符。请选择由本平台初始化的专用数据库。',409);
    const [triggers]=await connection.query('SHOW TRIGGERS');
    if(triggers.length)throw invalid('目标库有额外的触发器，请改用专用数据库。',409);
    if(legacy){
      // DDL commits implicitly. Verify the legacy nine-table snapshot before
      // creating the new table, then check ownership again under row locks.
      const old={name:'mysql',pool:connection};
      const core=await exportRuntimeData(old);
      if(!previous?.fingerprint||snapshotHash({core,files:[],related:await relatedData(old,core.users)})!==previous.fingerprint)throw changedTarget();
      await ensureFileTable(connection);
    }
    await connection.query('SET SESSION innodb_lock_wait_timeout = 8');
    await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await connection.beginTransaction();
    transaction=true;
    // Lock rows and insertion gaps before checking ownership and the previous contents.
    for(const name of tables)await connection.query('SELECT 1 FROM '+sqlIdentifier(name)+' FOR UPDATE');
    const target={name:'mysql',pool:connection};
    let unchanged=false,before=[];
    if(previous?.fingerprint){
      const prior=await loadSnapshot(target);
      before=prior.files;
      const actual=snapshotHash(prior);
      if(actual!==previous.fingerprint&&actual!==fingerprint)throw changedTarget();
      unchanged=actual===fingerprint;
      for(const kind of ['document','receipt','screenshot','inbox']){
        if(data.missing?.includes(kind)&&before.some(r=>r.kind===kind))throw invalid('本地附件目录缺失，已保留 MySQL 副本。请先下载副本补回附件。',409);
      }
    }else if((await inspectTables(connection)).databaseState!=='ready'){
      throw invalid('只允许写入空库或本服务已校验的副本。',409);
    }
    if(!unchanged){
      if(previous?.fingerprint)for(const name of managedTables)await connection.query('DELETE FROM '+sqlIdentifier(name));
      await importRuntimeData(target,data.core,{insertOnly:true});
      await insertRelated(connection,data.related);
      await writeSQLFiles(connection,data.files,before);
    }
    // Never reactivate previous MySQL logins after switching back from JSON.
    if(promote&&previous?.fingerprint)await connection.query('DELETE FROM erp_session');
    const counts=compareData(data,await loadSnapshot(target));
    if(checkSource)await checkSource(fingerprint);
    await connection.commit();
    transaction=false;
    return {fingerprint,counts,unchanged};
  }catch(error){
    if(transaction)await connection.rollback().catch(()=>{});
    throw databaseError(error);
  }finally{
    if(locked)await connection.query('SELECT RELEASE_ALL_LOCKS()').catch(()=>{});
    await connection?.end().catch(()=>{});
  }
}


export function createStorageManager(runtime,env){
  const plans=new Map();
  let preparing=false;
  const directory=dirname(storageConfigPath(env));
  const options={registrationEnabled:runtime.registrationEnabled,sessionTTLMs:runtime.sessionTTLMs};
  const targetConfig=async input=>{
    const mysql=normalizeMySQLConfig(input.mysql||{});
    if(!input.useStoredPassword)return mysql;
    const stored=(await readStorageSettings(env)).mysql;
    if(!stored.password||['host','port','user','database'].some(key=>stored[key]!==mysql[key]))
      throw invalid('已保存密码仅可用于原有连接，请输入此连接的密码。');
    return {...mysql,password:stored.password};
  };
  const targetFor=backend=>{
    if(!['json','mysql'].includes(backend))throw invalid('请选择存储后端');
    if(backend===runtime.name)throw invalid('当前已使用该存储后端',400);
    return backend;
  };
  const initialized=async config=>{
    const store=new MultiUserMySQLStore({...config,...options});
    try{
      await store.init();
      await new IntegrationTokens(store).init();
      await ensureFileTable(store.pool);
      return store;
    }catch(error){await store.close().catch(()=>{});throw databaseError(error);}
  };
  const inspect=async config=>{
    const result=await inspectMySQL(config);
    if(result.reason==='erp_data'&&managedTarget(await readStorageConfig(env),config)?.fingerprint)result.databaseState='replica';
    return result;
  };
  const ready=async config=>{
    const result=await inspect(config);
    if(result.databaseState==='occupied')throw invalid('目标库已有数据或其他表，请选择一个专用的空数据库。',409);
    if(!['ready','replica'].includes(result.databaseState))throw invalid('请先创建并初始化目标数据库。',409);
    return result;
  };

  async function initializeEmpty(config){
    if(config.mounted)throw invalid('服务器上的数据库凭据不可用，请重新配置连接。',409);
    const status=await inspectMySQL(config,{create:true});
    if(status.databaseState==='occupied')throw invalid('目标库已有数据或其他表，请改用专用空库。',409);
    if(status.databaseState!=='ready'){
      const store=await initialized(config);
      await store.close();
    }
    return ready(config);
  }

  // Provisioning from a trusted server console can be queued while the DB is offline.
  // Never make this a way to adopt a populated schema or replace an existing plan.
  const queueInitial=async(mysql,time=defaultSyncTime)=>{
    if(runtime.name!=='json'||runtime.storageChanging||preparing||syncing)throw invalid('存储正在使用中。',409);
    preparing=true;
    try{
      const previous=await readStorageConfig(env);
      if(previous)throw invalid('已经有存储配置，请在管理页修改。',409);
      const config=normalizeMySQLConfig(mysql);
      const sync={pending:true,time:scheduleTime(time),enabled:true,nextAt:new Date().toISOString(),target:targetKey(config)};
      await writeStorageConfig({backend:'json',mysql:config,sync},env);
      return publicSync(sync);
    }finally{preparing=false;}
  };
  let syncing=false;
  const runSync=async (kind,owner,input)=>{
    if(runtime.name!=='json'||runtime.storageChanging||preparing||syncing){
      if(kind==='scheduled')return;
      throw invalid('仅在 JSON 主存储空闲时可同步副本。',409);
    }
    syncing=true;
    try{
      const file=await readStorageConfig(env);
      if(kind==='scheduled'&&!syncDue(file?.sync))return;
      const first=kind==='setup';
      const config=first?await targetConfig(input):file?.mysql;
      const previous=config&&managedTarget(file,config);
      if(!config||(!first&&!previous))throw invalid('请先完成 MySQL 副本的首次校验。',409);
      const time=first?scheduleTime(input.time):previous.time;
      const plan=first?plans.get(owner):null;
      if(first&&(!plan||plan.operation!=='sync'||plan.planId!==input.planId||plan.expires<=Date.now()
        ||plan.target!==digest(config)||plan.time!==time||plan.daily!==(input.daily===true)))
        throw invalid('请重新核对同步预览。',409);
      const sync={...previous,time,enabled:first?input.daily===true:previous.enabled,target:targetKey(config)};
      let result;
      try{
        if(config.mounted)throw invalid('服务器上的数据库凭据不可用，请重新配置连接。',409);
        if(!first&&previous?.pending)await initializeEmpty(config);
        const data=await loadSnapshot(runtime);
        if(!data.core.users.length||data.core.users.some(u=>!Object.hasOwn(data.core.states,u.sharedLedger?'shared':u.id)))
          throw invalid('源账本文件不完整，已保留上次成功的副本。',409);
        if(first&&plan.source!==snapshotHash(data))throw invalid('预览后数据有更新，请重新核对。',409);
        result=await copyToMySQL(config,previous,data,{checkSource:async original=>{
          if(original!==snapshotHash(await loadSnapshot(runtime)))throw invalid('同步期间账本有更新，请重试。',409);
        }});
      }catch(error){
        const safe=error.statusCode?error:invalid('无法读取完整的源数据，已停止同步。',503);
        if(!first){
          const failed=recordSync(sync,{kind,ok:false,message:safe.message});
          await writeStorageConfig({...file,sync:failed},env);
        }
        throw safe;
      }
      const {fingerprint,counts,unchanged}=result;
      const saved=recordSync({...sync,pending:false,fingerprint,verifiedFiles:counts.attachments,verifiedBytes:counts.attachmentBytes},{kind,ok:true,counts,unchanged});
      await writeStorageConfig({...file,backend:'json',mysql:config,sync:saved},env);
      plans.clear();
      return {ok:true,counts,unchanged,sync:publicSync(saved)};
    }finally{syncing=false;}
  };
  const schedule=async input=>{
    if(runtime.name!=='json'||preparing||syncing||runtime.storageChanging)throw invalid('当前无法修改同步计划。',409);
    if(typeof input.enabled!=='boolean')throw invalid('请选择是否启用定时同步。');
    preparing=true;
    try{
      const file=await readStorageConfig(env);
      if(!file?.mysql||!managedTarget(file,file.mysql))throw invalid('请先完成一次副本同步。',409);
      const time=scheduleTime(input.time??file.sync.time);
      const sync={...file.sync,time,enabled:input.enabled,nextAt:input.enabled?nextSyncAt(time):null};
      await writeStorageConfig({...file,sync},env);
      plans.clear();
      return {ok:true,sync:publicSync(sync)};
    }finally{preparing=false;}
  };


  return {
    schedule,queueInitial,
    sync:()=>runSync('manual'),
    tick:()=>runSync('scheduled'),
    replicate:(owner,input)=>runSync('setup',owner,input),
    async replica(user){
      const file=await readStorageConfig(env);
      const previous=file?.mysql&&managedTarget(file,file.mysql);
      if(runtime.name!=='json'||!previous?.fingerprint||syncing||preparing)throw invalid('当前没有可读取的已校验副本。',409);
      let connection;
      try{
        const driver=await import('mysql2/promise');
        connection=await driver.createConnection({...file.mysql,connectTimeout:6500,charset:'utf8mb4'});
        connection.connection.stream.setTimeout(45000,()=>connection.destroy());
        await connection.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
        const [tables]=await connection.query("SHOW TABLES LIKE 'erp_attachment'");
        if(!tables.length)throw invalid('旧副本没有附件，请先同步一次。',409);
        const data=await loadSnapshot({name:'mysql',pool:connection});
        if(snapshotHash(data)!==previous.fingerprint)throw changedTarget();
        const saved=data.core.users.find(u=>u.id===user.id);
        if(!saved||!!saved.sharedLedger!==!!user.sharedLedger)throw invalid('副本中没有当前账本。',404);
        const owner=user.sharedLedger?'shared':user.id,state=data.core.states[owner];
        const docs=new Set((state.documents||[]).map(d=>d.id)),logs=new Set(state.logs.map(l=>l.id));
        const files=data.files.filter(r=>r.kind==='document'?r.owner===owner&&docs.has(r.documentID):
          r.kind==='receipt'?r.owner===owner&&logs.has(r.logID):r.owner===user.id);
        return {state,archive:archiveFor(null,user,state,files),at:previous.lastSuccessAt};
      }catch(error){throw databaseError(error);}
      finally{await connection?.end().catch(()=>{});}
    },
    async info(){
      const [config,settings,core]=await Promise.all([readStorageConfig(env),readStorageSettings(env),exportRuntimeData(runtime)]);
      const {password,...fields}=settings.mysql;
      const last=config?.migration;
      let attachments;
      try{attachments=fileStats(collectFiles(runtime.directory,core,{statsOnly:true,includeOrphans:true}));}catch{attachments=null;}
      return {backend:runtime.name,configSource:settings.source,attachments,fileError:!!runtime.fileError,
        mysql:runtime.name==='mysql'||config?.mysql||env.MYSQL_HOST?{...fields,hasPassword:Boolean(password)}:null,
        counts:{users:core.users.length,states:Object.values(core.states).map(state=>({logs:state.logs?.length||0,accounts:state.accounts?.length||0}))},
        migration:last||null,sync:publicSync(runtime.name==='json'?config?.sync:null,syncing)};
    },
    async test(input){return inspect(await targetConfig(input));},
    async prepare(input){
      if(runtime.name==='mysql')throw invalid('当前已使用 MySQL，无需创建迁移目标。',409);
      if(preparing||syncing||runtime.storageChanging)throw invalid('已有存储操作正在执行。',409);
      preparing=true;
      try{
        return await initializeEmpty(await targetConfig(input));
      }finally{preparing=false;}
    },
    async preview(owner,input){
      const backend=targetFor(input.backend),config=backend==='mysql'?await targetConfig(input):null;
      const operation=input.operation==='sync'?'sync':'switch';
      if(operation==='sync'&&!config)throw invalid('仅支持从 JSON 同步到 MySQL。');
      const time=operation==='sync'?scheduleTime(input.time):null;
      if(config)await ready(config);
      await runtime.flushFiles?.();
      const data=await loadSnapshot(runtime),planId=randomUUID(),expires=Date.now()+planTTL;
      for(const [id,plan] of plans)if(plan.expires<=Date.now()||id===owner)plans.delete(id);
      // The preview binds the exact target, including connection credentials. It holds no password.
      plans.set(owner,{planId,backend,operation,time,daily:input.daily===true,target:digest(config),source:snapshotHash(data),expires});
      return {planId,operation,time,from:runtime.name,to:backend,database:config?.database||null,counts:migrationCounts(data),expiresAt:new Date(expires).toISOString()};
    },
    async migrate(owner,input,drain){
      const backend=targetFor(input.backend),config=backend==='mysql'?await targetConfig(input):null;
      const plan=plans.get(owner);
      if(input.migrate===false||!plan||plan.operation!=='switch'||plan.planId!==input.planId||plan.expires<=Date.now()||plan.backend!==backend||plan.target!==digest(config))
        throw invalid('请重新核对迁移预览。',409);
      if(runtime.storageChanging||syncing||preparing)throw invalid('已有存储操作进行中。',409);
      runtime.storageChanging=true;
      let backupPath,completed=false,sqlCommitted=false,previousFiles;
      try{
        await drain();
        await runtime.flushFiles?.();
        const data=await loadSnapshot(runtime);
        if(plan.source!==snapshotHash(data))throw invalid('预览后账本有更新，请重新核对数据量。',409);
        const id=new Date().toISOString().replace(/[^0-9]/g,'').slice(0,14)+'-'+randomUUID().slice(0,8);
        const backup=join(directory,'storage-migrations',id);
        await mkdir(backup,{recursive:true,mode:0o700});
        backupPath=join('storage-migrations',id,'source.json');
        await writePrivateStorageJSON(join(directory,backupPath),data);
        const file=await readStorageConfig(env);
        let counts;
        if(config){
          const result=await copyToMySQL(config,managedTarget(file,config),data,{promote:true});
          counts=result.counts;
          sqlCommitted=true;
        }else{
          const files=jsonChanges(data);
          const before=Object.fromEntries(await Promise.all(Object.keys(files).map(async name=>[name,await readJSON(join(directory,name),null)])));
          await writePrivateStorageJSON(join(backup,'previous-json.json'),before);
          previousFiles=before;
          await installFiles(directory,data.files,()=>applyJSONChanges(directory,files));
          counts=compareData(data,await loadSnapshot(await new MultiUserJsonStore({directory,...options}).init()));
        }
        const result={from:runtime.name,to:backend,counts,backup:backupPath,finishedAt:new Date().toISOString()};
        const stored=config||file?.mysql;
        // A successful return to JSON leaves a verified but paused copy on MySQL.
        const sync=!config&&stored?recordSync({time:defaultSyncTime,enabled:false,verifiedFiles:counts.attachments,verifiedBytes:counts.attachmentBytes,target:targetKey(stored),fingerprint:snapshotHash(data)},
          {kind:'return',ok:true,counts,unchanged:true}):undefined;
        await writeStorageConfig({backend,...(stored?{mysql:stored}:{}),sync,migration:result},env);
        completed=true;
        plans.delete(owner);
        return {ok:true,backend,verify:{users:counts.users,states:counts.ledgers},migration:result};
      }catch(error){
        if(previousFiles){
          try{await applyJSONChanges(directory,previousFiles);}
          catch{throw invalid('JSON 文件回退未完成，MySQL 仍在服务。可使用迁移目录的 previous-json.json 恢复。',503);}
        }
        if(sqlCommitted)throw invalid('MySQL 副本已校验，配置保存失败，服务仍使用原存储。',503);
        if(error.statusCode)throw error;
        if(config&&error.code)throw databaseError(error);
        throw invalid(backupPath?'切换未完成，原后端仍在使用，迁移备份已保留。':'切换未完成，原后端仍在使用。',503);
      }finally{
        if(!completed)runtime.storageChanging=false;
      }
    },
  };
}
