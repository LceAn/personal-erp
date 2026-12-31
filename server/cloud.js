import {archiveFor} from './attachment-backup.js';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash} from 'node:crypto';
import {mkdirSync,openSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {Worker} from 'node:worker_threads';
import {financeDay} from '../Web/recurrence.js';
import {planStatement,suggestedAccount} from '../Web/statement-import.js';
import {statementCommitment} from '../Web/model.js';
import {GoogleDrive,googleConfigured} from './google-drive.js';

const now=()=>new Date().toISOString();
const hash=val=>createHash('sha256').update(val).digest('hex');
const fail=(message,statusCode=422)=>{throw Object.assign(Error(message),{statusCode});};
const reason=e=>e.statusCode===422?e.message:'连接失败，请稍后重试。';
const defaults=()=>({mac:false,pull:false,auto:false,backup:'off',time:'03:30'});
const stamp=user=>hash(JSON.stringify([user.id,user.passwordHash,user.sharedLedger===true]));
const max=12*1024*1024;
function parse(name,bytes){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./statement-worker.js',import.meta.url),{
      workerData:{name,bytes},execArgv:[],resourceLimits:{maxOldGenerationSizeMb:256}});
    const timer=setTimeout(()=>worker.terminate(),20000);
    worker.once('message',resolve);
    worker.once('error',reject);
    worker.once('exit',()=>{clearTimeout(timer);reject(Error('解析超时'));});
  });
}
export function classify(state,parsed,since){
  const plan=planStatement(state,parsed.rows),approved=[];
  let review=parsed.issues,duplicate=0;
  for(const {status,row,group,source,day} of plan.entries){
    if(status==='duplicate'){duplicate++;continue;}
    const accountID=plan.groups.get(group)?.id;
    const candidate={...row,accountID};
    if(since&&day>=since&&Date.parse(row.occurredAt)<=Date.now()&&source!=='table'&&status==='ready'&&
       /^(支付成功|交易成功|已存入零钱|已转入零钱通|已收款)$/.test(row.paymentStatus)&&
       accountID&&accountID===suggestedAccount(state.accounts,source,row.payMethod)&&
       row.counterparty&&!/转账|还款|退款|提现|分期|借款|理财|代付|红包|充值/.test(row.memo+row.counterparty)&&
       !statementCommitment(state,candidate))approved.push(candidate);
    else review++;
  }
  return {approved,review,duplicate};
}
export function dueBackup(c,at=new Date()){
  const hhmm=new Date(at.getTime()+8*3600000).toISOString().slice(11,16);
  return c.backup!=='off'&&(!!c.job||hhmm>=c.time&&c.lastDay!==financeDay(at.toISOString())&&(!c.retry||Date.now()>c.retry));
}
// Never include credential stores, raw chat, purchase images or push endpoints.
export function portableBackup(state,archive,exportedAt=now()){
  const {attachmentArchive,chatCaptures,purchaseScreenshots,statementUndo,notificationSettings, ...data}=state;
  const ledger=JSON.stringify({...data,exportedAt},(k,v)=>
    /^(password|secret|authorization|token|webhook|steamKey|apiKey|accessToken|refreshToken|privateKey|clientSecret|pushSubscriptions)$/i.test(k)?undefined:v);
  if(!archive)return ledger;
  return ledger.slice(0,-1)+',"attachmentArchive":'+JSON.stringify({...archive,ledgerHash:hash(ledger)})+'}';
}

export class CloudService {
  constructor({directory,env,integrations,vault,fetcher,apply}){
    Object.assign(this,{directory,env,integrations,vault,apply});
    this.google=new GoogleDrive(fetcher);
    this.busy=new Set();
    this.codes=new Map();this.relays=new Map();
  }
  db(){
    if(!this.database){
      mkdirSync(this.directory,{recursive:true,mode:0o700});
      const file=join(this.directory,'cloud.sqlite');
      closeSync(openSync(file,'a',0o600));
      this.database=new DatabaseSync(file);
      this.database.exec(`PRAGMA secure_delete=ON;
        CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY, stamp TEXT, device TEXT UNIQUE, config TEXT);
        CREATE TABLE IF NOT EXISTS inbox(owner TEXT, digest TEXT, name TEXT, source TEXT,
          at TEXT, result TEXT, content BLOB, PRIMARY KEY(owner,digest));
        CREATE TABLE IF NOT EXISTS seen(owner TEXT, remote TEXT, PRIMARY KEY(owner,remote));`);
    }
    return this.database;
  }
  forget(id){
    this.google.cancel(id);
    for(const [code,p] of this.codes)if(p.id===id)this.codes.delete(code);
    this.db().prepare('DELETE FROM profiles WHERE id=?').run(id);
    for(const t of ['seen','inbox'])this.db().prepare('DELETE FROM '+t+' WHERE owner=?').run(id);
  }
  async run(id,action){
    if(this.busy.has(id))fail('正在同步，请稍后重试。',409);
    this.busy.add(id);
    try{
      const user=await this.integrations.owner(id);
      if(user.sharedRole==='read')fail('共享账本只读，无法连接云服务。',403);
      const row=this.db().prepare('SELECT * FROM profiles WHERE id=?').get(id);
      if(row&&row.stamp!==stamp(user))this.forget(id);
      const c=row?.stamp===stamp(user)?JSON.parse(row.config):defaults();
      const save=()=>this.db().prepare('INSERT OR REPLACE INTO profiles VALUES (?,?,?,?)')
        .run(id,stamp(user),c.device||null,JSON.stringify(c));
      return await action(user,c,save);
    }finally{this.busy.delete(id);}
  }
  summary(user,c){
    const {device,box,job,relayID,...visible}=c;
    const relay=this.relays.get(user.id);
    const canRelay=!!relay&&Date.now()-relay.at<180000&&(!relayID||relayID===relay.tokenID);
    const entries=this.db().prepare(`SELECT digest,name,at,source,result,content IS NOT NULL AS pending
      FROM inbox WHERE owner=? ORDER BY pending DESC,at DESC LIMIT 50`).all(user.id)
      .map(({result,...r})=>({...r,...JSON.parse(result)}));
    return {...visible,canRelay,viaRelay:!!relayID,paired:!!device,folderTag:hash(user.id).slice(0,8),pending:!!job,entries,configured:googleConfigured(this.env)};
  }
  async ingest(user,c,source,name,bytes){
    if(!/\.(csv|xlsx)$/i.test(name)||name.length>255||!bytes.length||bytes.length>max)fail('只支持 12 MB 以内的 CSV 和 XLSX。');
    const db=this.db(),id=user.id,digest=hash(bytes);
    if(db.prepare('SELECT 1 FROM inbox WHERE owner=? AND digest=?').get(id,digest))return;
    const {n,size}=db.prepare('SELECT COUNT(*) n,SUM(length(content)) size FROM inbox WHERE owner=? AND content IS NOT NULL').get(id);
    if(n>=40||size+bytes.length>64*1024*1024)fail('收件箱已满，请先处理待核对文件。');
    const parsed=await parse(name,bytes).catch(()=>({invalid:true}));
    const result={applied:0,duplicate:0,review:0};
    if(parsed.invalid)result.invalid=true;
    else{
      const store=await this.integrations.runtime.stateStoreFor(user);
      const evaluate=state=>classify(state,parsed,c.auto?c.since:'');
      let plan=evaluate(await store.load());
      if(plan.approved.length)await store.update(state=>{
        plan=evaluate(state);
        if(!plan.approved.length)return state;
        const {next,stats}=this.apply(state,plan.approved,user);
        result.applied=stats.applied;
        plan.review+=stats.failed.length;
        return next;
      });
      Object.assign(result,{review:plan.review,duplicate:plan.duplicate});
    }
    db.prepare('INSERT INTO inbox VALUES(?,?,?,?,?,?,?)').run(id,digest,name,source,now(),JSON.stringify(result),
      result.review||result.invalid?bytes:null);
  }
  async credentials(user,c){
    if(!c.box)fail('请先连接 Google。');
    return JSON.parse(await this.vault.decrypt(c.box,user.id,'google-drive'));
  }
  async scan(user,c){
    if(!c.pull||!c.features?.includes('pull'))fail('请先启用 Google Drive 账单目录。');
    try{
      const token=await this.google.token(await this.credentials(user,c));
      await this.google.scan(token,c.folder,async(file,download)=>{
        const key=file.id+':'+file.md5Checksum;
        const db=this.db();
        if(db.prepare('SELECT 1 FROM seen WHERE owner=? AND remote=?').get(user.id,key))return false;
        await this.ingest(user,c,'google',file.name,await download());
        db.prepare('INSERT OR IGNORE INTO seen VALUES(?,?)').run(user.id,key);
        return true;
      });
      c.scanError='';c.lastScan=now();
    }catch(e){c.scanError=reason(e);}
    c.checked=now();
  }
  async snapshot(user,c){
    const store=await this.integrations.runtime.stateStoreFor(user);
    const state=await store.load();
    const content=portableBackup(state,c.includeFiles?archiveFor(this.directory,user,state):null);
    const name='Jiadice-'+hash(user.id).slice(0,8)+'-'+now().replace(/[:.]/g,'-')+'.json';
    c.job={name,digest:hash(content)};
    return {name,content,digest:c.job.digest};
  }
  done(c){
    c.lastBackup=now();c.lastDay=financeDay();c.lastFile=c.job.name;c.lastTarget=c.backup;
    delete c.job;delete c.retry;delete c.backupError;
  }
  async backup(user,c){
    if(c.backup==='off')fail('请先保存备份目标。');
    if(c.backup==='icloud'){
      if(!c.job)c.job={queued:now()};
      return;
    }
    try{
      const token=await this.google.token(await this.credentials(user,c));
      const {name,content}=await this.snapshot(user,c);
      c.fileID=await this.google.backup(token,name,content);
      this.done(c);
    }catch(e){delete c.job;c.backupError=reason(e);c.retry=Date.now()+30*60000;}
  }
  async tick(){
    if(this.running||this.integrations.runtime.storageChanging)return;
    this.running=true;
    try{
      const db=this.db();
      db.prepare('UPDATE inbox SET content=NULL WHERE at<? AND content IS NOT NULL').run(new Date(Date.now()-7*86400000).toISOString());
      for(const {id} of db.prepare('SELECT id FROM profiles').all()){
        if(this.integrations.runtime.storageChanging)break;
        await this.run(id,async(user,c,save)=>{
          if(c.pull&&(!c.checked||Date.now()-Date.parse(c.checked)>=15*60000)){await this.scan(user,c);save();}
          if(!c.job&&dueBackup(c)){await this.backup(user,c);save();}
        }).catch(()=>{});
      }
    }finally{this.running=false;}
  }
  // A Notes relay may only submit statements after explicit per-ledger opt-in.
  // It cannot obtain a backup or a general device token.
  relayTask(user,tokenID){
    this.relays.set(user.id,{tokenID,at:Date.now()});
    const row=this.db().prepare('SELECT stamp,config FROM profiles WHERE id=?').get(user.id);
    if(!row||row.stamp!==stamp(user))return null;
    const c=JSON.parse(row.config);
    if(!c.mac||c.relayID!==tokenID||c.device||Date.now()-Date.parse(c.macChecked)<290000)return null;
    return {folder:hash(user.id).slice(0,8)};
  }
  async relay(id,tokenID,input){
    return this.run(id,async(user,c,save)=>{
      if(c.device||!c.mac||!tokenID||c.relayID!==tokenID)fail('尚未开启 Mac 云盘收取。',403);
      if(input?.action==='upload')await this.ingest(user,c,'icloud',String(input.name),Buffer.from(String(input.data||''),'base64'));
      else if(input?.action==='report'){this.report(c,input);save();}
      else fail('当前设备仅允许收取账单。',403);
      return {ok:true};
    });
  }
  report(c,input){
    c.macError=({drive:'iCloud 云盘不可用，请在 Mac 启用云盘并检查权限。',file:'账单读取失败，请检查文件、大小或收件箱容量。',backup:'写入备份失败，请检查云盘空间和权限。'})[input.problem]||'';
    c.macChecked=now();
    if(c.mac&&!input.problem)c.macReady=c.macChecked;
    else if(input.problem==='drive'||input.problem==='file')delete c.macReady;
  }
  async device(bearer,input){
    if(!input||typeof input!=='object')fail('请提供操作类型。');
    if(input.action==='pair'){
      const code=String(input.code||'').toUpperCase();
      const p=this.codes.get(code);
      if(!p||p.until<Date.now())fail('配对码无效或已过期。',401);
      this.codes.delete(code);
      return this.run(p.id,async(user,c,save)=>{
        if(stamp(user)!==p.stamp)fail('账号状态已变更。',403);
        const token=randomBytes(32).toString('base64url');
        c.device=hash(token);c.heartbeat=now();delete c.relayID;delete c.macReady;save();
        return {token,folder:hash(user.id).slice(0,8)};
      });
    }
    const device=hash(bearer||'');
    const row=this.db().prepare('SELECT id FROM profiles WHERE device=?').get(device);
    if(!row)fail('请重新配对。',401);
    return this.run(row.id,async(user,c,save)=>{
      if(c.device!==device)fail('配对已失效。',401);
      switch(input.action){
        case 'status':{
          c.heartbeat=now();
          const backup=c.backup==='icloud'&&dueBackup(c);
          save();return {collect:c.mac,backup};
        }
        case 'report':
          this.report(c,input);break;
        case 'upload':
          if(!c.mac)fail('收件已关闭。',403);
          await this.ingest(user,c,'icloud',String(input.name),Buffer.from(String(input.data||''),'base64'));
          break;
        case 'backup':{
          if(c.backup!=='icloud'||!dueBackup(c))fail('没有待写入的备份。',403);
          const file=await this.snapshot(user,c);save();return file;
        }
        case 'ack':
          if(!c.job?.digest||c.backup!=='icloud'||input.digest!==c.job.digest||input.name!==c.job.name)fail('备份回执不匹配。',409);
          this.done(c);break;
        default:fail('未知设备操作。');
      }
      save();return {ok:true};
    });
  }
  async manage(id,input,session,origin,query){
    return this.run(id,async(user,c,save)=>{
      switch(input.action){
        case 'status':break;
        case 'code':{
          if(c.device)fail('请先解除原设备配对。');
          for(const [k,p] of this.codes)if(p.id===id||p.until<Date.now())this.codes.delete(k);
          const code=randomBytes(8).toString('hex').toUpperCase();
          this.codes.set(code,{id,stamp:stamp(user),until:Date.now()+600000});
          return {code};
        }
        case 'unlink':
          for(const [k,p] of this.codes)if(p.id===id)this.codes.delete(k);
          delete c.device;delete c.heartbeat;delete c.macError;delete c.macChecked;delete c.macReady;delete c.relayID;c.mac=false;
          if(c.backup==='icloud'){c.backup='off';delete c.job;}save();break;
        case 'checkGoogle':{
          const credentials=c.box?await this.credentials(user,c):null;
          return this.google.check(credentials,c.email);
        }
        case 'connect':return {url:this.google.begin(id,session,origin,input,this.env)};
        case 'callback':
          try{
            const {email,features,credentials}=await this.google.finish(id,session,query);
            c.box=await this.vault.encrypt(JSON.stringify(credentials),id,'google-drive');
            Object.assign(c,{email,features,pull:false,folder:'',scanError:'',oauthError:''});
            delete c.checked;delete c.lastScan;delete c.folderName;if(!c.mac)c.auto=false;
            if(c.backup==='google')c.backup='off';
          }catch(e){c.oauthError=reason(e);}
          save();break;
        case 'disconnect':
          this.google.cancel(id);
          c.oauthError='';
          if(c.box)try{await this.google.revoke(await this.credentials(user,c));}
          catch{c.oauthError='本机授权已删除。Google 未确认撤销，请在 Google 账号的第三方连接中移除访问权限。';}
          for(const k of ['box','email','features','folder','checked','lastScan','scanError'])delete c[k];
          c.pull=false;delete c.folderName;if(!c.mac)c.auto=false;
          if(c.backup==='google')c.backup='off';
          save();break;
        case 'calendar':
          if(!c.features?.includes('calendar'))fail('请先授权日历只读。',403);
          return {events:await this.google.events(await this.google.token(await this.credentials(user,c)))};
        case 'enable':{
          if(!['icloud','google'].includes(input.source))fail('请选择云盘。');
          if(c.auto&&input.confirmAuto!==true)fail('请确认新目录也使用自动入账。');
          if(input.source==='icloud'){
            const relay=this.relays.get(id);
            if(!c.device){
              if(!relay||Date.now()-relay.at>=180000)fail('请先连接 Mac，稍后刷新重试。');
              c.relayID=relay.tokenID;
            }
            delete c.macChecked;delete c.macError;delete c.macReady;
            c.mac=true;
          }else{
            if(!c.features?.includes('pull'))fail('请先授权读取 Google Drive。');
            const token=await this.google.token(await this.credentials(user,c));
            const manual=String(input.folder||'').trim();
            if(!manual&&!c.features.includes('provision'))fail('请重新授权 Google 创建专用目录，或选择已有文件夹。');
            const folder=manual|| (await this.google.inbox(token,hash(user.id).slice(0,8))).id;
            const meta=await this.google.verifyFolder(token,folder);
            c.folder=folder;c.folderName=meta.name||'账单收件箱';c.pull=true;
            delete c.scanError;delete c.checked;delete c.lastScan;
          }
          if(c.auto)c.since=financeDay();
          save();break;
        }
        case 'pause':{
          if(input.source==='icloud'){c.mac=false;delete c.relayID;delete c.macReady;}
          else if(input.source==='google')c.pull=false;
          else fail('请选择云盘。');
          if(!c.pull&&!c.mac)c.auto=false;
          save();break;
        }
        case 'policy':
          if(!c.mac&&!c.pull)fail('请先开启账单收取。');
          if(input.auto&&!c.auto)c.since=financeDay();
          c.auto=input.auto===true;save();break;
        case 'intake':
          if(input.mac&&!c.device)fail('请先配对 Mac。');
          if(input.pull&&(!c.features?.includes('pull')||!/^[\w-]{8,180}$/.test(input.folder||'')))fail('请连接 Google Drive 并填写文件夹 ID。');
          if(input.auto&&(!c.auto||input.mac&&!c.mac||input.pull&&(!c.pull||input.folder!==c.folder)))c.since=financeDay();
          if(c.folder!==input.folder){delete c.lastScan;delete c.checked;delete c.scanError;}
          Object.assign(c,{mac:input.mac===true,pull:input.pull===true,folder:input.pull?input.folder:'',auto:input.auto===true&&!!(input.pull||input.mac)});
          save();break;
        case 'scan':await this.scan(user,c);save();break;
        case 'schedule':
          if(!['off','google','icloud'].includes(input.backup)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time))fail('请选择备份目标与时间。');
          if(input.backup==='google'&&!c.features?.includes('backup')||input.backup==='icloud'&&!c.device)fail('请先连接所选备份目标。');
          if(c.backup!==input.backup||!!c.includeFiles!==(input.includeFiles===true))delete c.lastDay;
          c.includeFiles=input.includeFiles===true;
          c.backup=input.backup;c.time=input.time;
          delete c.job;delete c.backupError;delete c.retry;save();break;
        case 'backup':await this.backup(user,c);save();break;
        case 'review':{
          const item=this.db().prepare('SELECT name,content FROM inbox WHERE owner=? AND digest=?').get(id,input.digest);
          if(!item?.content)fail('待核对文件已移除或过期。',404);
          return {name:item.name,data:Buffer.from(item.content).toString('base64')};
        }
        case 'dismiss':
          this.db().prepare('UPDATE inbox SET content=NULL WHERE owner=? AND digest=?').run(id,input.digest);break;
        default:fail('未知操作。');
      }
      return this.summary(user,c);
    });
  }
}
