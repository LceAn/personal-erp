import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {IntegrationTokens} from './integrations.js';
import {
  MultiUserJsonStore,MultiUserMySQLStore,exportRuntimeData,importRuntimeData,verifyRuntimeData,
  normalizeMySQLConfig,readStorageConfig,readStorageSettings,storageConfigPath,writeStorageConfig,writePrivateStorageJSON,
} from './persistence.js';

const tables=['erp_user','erp_state','erp_session','erp_audit','erp_snapshot','erp_push','erp_vapid','erp_push_sent','erp_integration_token'];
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
        push:(await runtime.listPushSubscriptions(id)).map(row=>({userID:id,endpoint:row.endpoint,...row.keys})),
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
  return {users:data.core.users.length,ledgers:states.length,logs:count('logs'),accounts:count('accounts'),
    assets:count('possessions'),snapshots:data.related.snapshots.length,connections:data.related.tokens.length};
}

function compareData(expected,actual){
  const core=verifyRuntimeData(expected.core,actual.core);
  if(!core.ok||digest(comparableRelated(expected.related))!==digest(comparableRelated(actual.related)))
    throw invalid('迁移后的账本或连接资料校验未通过，服务仍使用原存储。',409);
  return migrationCounts(actual);
}

async function loadSnapshot(runtime){
  const core=await exportRuntimeData(runtime);
  return {core,related:await relatedData(runtime,core.users)};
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

export function createStorageManager(runtime,env){
  const plans=new Map();
  let preparing=false;
  const directory=dirname(storageConfigPath(env));
  const options={registrationEnabled:runtime.registrationEnabled,sessionTTLMs:runtime.sessionTTLMs};
  const targetConfig=async input=>{
    const mysql=normalizeMySQLConfig(input.mysql||{});
    if(!input.useStoredPassword)return mysql;
    const stored=(await readStorageSettings(env)).mysql;
    if(!stored.password||['host','port','user'].some(key=>stored[key]!==mysql[key]))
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
      return store;
    }catch(error){await store.close().catch(()=>{});throw databaseError(error);}
  };
  const ready=async config=>{
    const result=await inspectMySQL(config);
    if(result.databaseState==='occupied')throw invalid('目标库已有数据或其他表，请选择一个专用的空数据库。',409);
    if(result.databaseState!=='ready')throw invalid('请先创建并初始化目标数据库。',409);
    return result;
  };

  return {
    async info(){
      const [config,settings,core]=await Promise.all([readStorageConfig(env),readStorageSettings(env),exportRuntimeData(runtime)]);
      const {password,...fields}=settings.mysql;
      const last=config?.migration;
      return {backend:runtime.name,configSource:settings.source,
        mysql:runtime.name==='mysql'||config?.mysql||env.MYSQL_HOST?{...fields,hasPassword:Boolean(password)}:null,
        counts:{users:core.users.length,states:Object.values(core.states).map(state=>({logs:state.logs?.length||0,accounts:state.accounts?.length||0}))},
        migration:last||null};
    },
    async test(input){return inspectMySQL(await targetConfig(input));},
    async prepare(input){
      if(runtime.name==='mysql')throw invalid('当前已使用 MySQL，无需创建迁移目标。',409);
      if(preparing||runtime.storageChanging)throw invalid('已有存储操作正在执行。',409);
      preparing=true;
      try{
        const config=await targetConfig(input),result=await inspectMySQL(config,{create:true});
        if(result.databaseState==='occupied')throw invalid('目标库已有数据或其他表，请改用专用空库。',409);
        const store=await initialized(config);
        await store.close();
        return ready(config);
      }finally{preparing=false;}
    },
    async preview(owner,input){
      const backend=targetFor(input.backend),config=backend==='mysql'?await targetConfig(input):null;
      if(config)await ready(config);
      const data=await loadSnapshot(runtime),planId=randomUUID(),expires=Date.now()+planTTL;
      for(const [id,plan] of plans)if(plan.expires<=Date.now()||id===owner)plans.delete(id);
      // The preview binds the exact target, including connection credentials. It holds no password.
      plans.set(owner,{planId,backend,target:digest(config),source:digest(data.core),expires});
      return {planId,from:runtime.name,to:backend,database:config?.database||null,counts:migrationCounts(data),expiresAt:new Date(expires).toISOString()};
    },
    async migrate(owner,input,drain){
      const backend=targetFor(input.backend),config=backend==='mysql'?await targetConfig(input):null;
      const plan=plans.get(owner);
      if(input.migrate===false||!plan||plan.planId!==input.planId||plan.expires<=Date.now()||plan.backend!==backend||plan.target!==digest(config))
        throw invalid('请重新核对迁移预览。',409);
      if(runtime.storageChanging||preparing)throw invalid('已有存储操作进行中。',409);
      runtime.storageChanging=true;
      let store,connection,locked=false,backupPath,completed=false,sqlCommitted=false,previousFiles;
      try{
        await drain();
        const data=await loadSnapshot(runtime);
        if(plan.source!==digest(data.core))throw invalid('预览后账本有更新，请重新核对数据量。',409);
        const id=new Date().toISOString().replace(/[^0-9]/g,'').slice(0,14)+'-'+randomUUID().slice(0,8);
        const backup=join(directory,'storage-migrations',id);
        await mkdir(backup,{recursive:true,mode:0o700});
        backupPath=join('storage-migrations',id,'source.json');
        await writePrivateStorageJSON(join(directory,backupPath),data);
        let counts;
        if(config){
          await ready(config);
          store=await initialized(config);
          connection=await store.pool.getConnection();
          const lock='personal-erp-migration-'+digest(config.database).slice(0,25);
          const [[outcome]]=await connection.execute('SELECT GET_LOCK(?,8) AS acquired',[lock]);
          if(Number(outcome.acquired)!==1)throw invalid('目标数据库正在迁移，请稍后重试。',409);
          locked=true;
          if((await inspectTables(connection)).databaseState!=='ready')throw invalid('目标数据库已变化，请改用专用空库。',409);
          await connection.beginTransaction();
          const target={name:'mysql',pool:connection};
          await importRuntimeData(target,data.core,{insertOnly:true});
          await insertRelated(connection,data.related);
          counts=compareData(data,await loadSnapshot(target));
          await connection.commit();
          sqlCommitted=true;
        }else{
          const files=jsonChanges(data);
          const before=Object.fromEntries(await Promise.all(Object.keys(files).map(async name=>[name,await readJSON(join(directory,name),null)])));
          await writePrivateStorageJSON(join(backup,'previous-json.json'),before);
          previousFiles=before;
          await applyJSONChanges(directory,files);
          counts=compareData(data,await loadSnapshot(await new MultiUserJsonStore({directory,...options}).init()));
        }
        const result={from:runtime.name,to:backend,counts,backup:backupPath,finishedAt:new Date().toISOString()};
        const stored=(await readStorageConfig(env))?.mysql;
        await writeStorageConfig({backend,...(config||stored?{mysql:config||stored}:{}),migration:result},env);
        completed=true;
        plans.delete(owner);
        return {ok:true,backend,verify:{users:counts.users,states:counts.ledgers},migration:result};
      }catch(error){
        if(connection)await connection.rollback().catch(()=>{});
        if(previousFiles){
          try{await applyJSONChanges(directory,previousFiles);}
          catch{throw invalid('JSON 文件回退未完成，MySQL 仍在服务。可使用迁移目录的 previous-json.json 恢复。',503);}
        }
        if(sqlCommitted)throw invalid('MySQL 副本已校验，配置保存失败，服务仍使用原存储。',503);
        if(error.statusCode)throw error;
        if(config&&(store||error.code))throw databaseError(error);
        throw invalid(backupPath?'切换未完成，原后端仍在使用，迁移备份已保留。':'切换未完成，原后端仍在使用。',503);
      }finally{
        if(connection){
          if(locked)await connection.query('SELECT RELEASE_ALL_LOCKS()').catch(()=>{});
          connection.release();
        }
        await store?.close().catch(()=>{});
        if(!completed)runtime.storageChanging=false;
      }
    },
  };
}
