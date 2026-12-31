import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,closeSync,openSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const hash=value=>createHash('sha256').update(value).digest('hex');
const reject=(message,statusCode=422)=>{throw Object.assign(Error(message),{statusCode});};
const kinds=['note','reminder'];
const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';

export class AppleInbox {
  constructor(directory){this.directory=directory;this.defaultLists=new Set();}
  paired(secret){
    try{return Boolean(secret)&&hash(secret)===readFileSync(join(this.directory,'apple-bridge.sha256'),'utf8').trim();}
    catch(error){if(error.code==='ENOENT')return false;throw error;}
  }
  database(){
    if(this.db)return this.db;
    mkdirSync(this.directory,{recursive:true});
    const file=join(this.directory,'apple-inbox.sqlite');
    closeSync(openSync(file,'a',0o600));
    const db=new DatabaseSync(file);
    db.exec(`PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS paused(owner TEXT,kind TEXT,PRIMARY KEY(owner,kind));
      CREATE TABLE IF NOT EXISTS jobs(owner TEXT,id TEXT,kind TEXT,title TEXT,body TEXT,due TEXT,image TEXT,status TEXT,detail TEXT,at TEXT, PRIMARY KEY(owner,id));
      CREATE TABLE IF NOT EXISTS items(owner TEXT,kind TEXT,id TEXT,title TEXT,body TEXT,due TEXT,done INTEGER,attachments INTEGER,at TEXT,PRIMARY KEY(owner,kind,id));
      CREATE TABLE IF NOT EXISTS bindings(owner TEXT PRIMARY KEY, label TEXT);
      CREATE TABLE IF NOT EXISTS sync(owner TEXT,kind TEXT,at TEXT,detail TEXT,PRIMARY KEY(owner,kind));`);
    return this.db=db;
  }
  paused(owner){
    return this.database().prepare('SELECT kind FROM paused WHERE owner=?').all(owner).map(item=>item.kind);
  }
  setPaused(owner,{kind,paused}){
    if(!kinds.includes(kind)||typeof paused!=='boolean')reject('请选择同步项目');
    this.database().prepare(paused?'INSERT OR IGNORE INTO paused VALUES(?,?)':'DELETE FROM paused WHERE owner=? AND kind=?').run(owner,kind);
    return {paused:this.paused(owner)};
  }
  enqueue(owner,input){
    const {kind}=input,title=clean(input.title,180),body=clean(input.body,10000),external=clean(input.externalId,250);
    if(!kinds.includes(kind)||!title||!external)reject('请填写名称和请求编号');
    if(this.paused(owner).includes(kind))reject('同步已暂停，请先在设置中恢复',409);
    const due=input.dueAt||'',image=input.image||'';
    if(due&&(kind!=='reminder'||typeof due!=='string'||!/^\d{4}-\d\d-\d\dT/.test(due)||!Number.isFinite(Date.parse(due))))reject('提醒时间无效');
    if(image&&(kind!=='note'||typeof image!=='string'||image.length>8388608||!/^[A-Za-z0-9+/]+={0,2}$/.test(image)))reject('备忘录只接受单张 6 MB 以内的图片');
    const id=hash(external),db=this.database();
    const prior=db.prepare('SELECT status,detail FROM jobs WHERE owner=? AND id=?').get(owner,id);
    if(prior)return {id,...prior};
    if(db.prepare("SELECT count(*) AS n FROM jobs WHERE owner=? AND status!='sent'").get(owner).n>=100)reject('请先处理现有待发送内容',409);
    db.prepare("INSERT INTO jobs VALUES(?,?,?,?,?,?,?,'pending','',?)").run(owner,id,kind,title,body,due,image,new Date().toISOString());
    return {id,status:'pending'};
  }
  list(owner){
    const db=this.database();
    return {systemDefault:this.defaultLists.has(owner),binding:db.prepare('SELECT label FROM bindings WHERE owner=?').get(owner)?.label||'',paused:this.paused(owner),items:db.prepare('SELECT kind,id,title,body,due,done,attachments,at FROM items WHERE owner=? ORDER BY at DESC,title').all(owner),
      jobs:db.prepare('SELECT id,kind,title,status,detail,at FROM jobs WHERE owner=? ORDER BY at DESC LIMIT 100').all(owner),
      sync:db.prepare('SELECT kind,at,detail FROM sync WHERE owner=?').all(owner)};
  }
  bridge(owner,input){
    const db=this.database();
    if(input.action==='queue')return this.enqueue(owner,input);
    if(input.action==='pull')return {paused:this.paused(owner),jobs:db.prepare("SELECT id,kind,title,body,due,image FROM jobs WHERE owner=? AND status='pending' AND NOT EXISTS(SELECT 1 FROM paused WHERE paused.owner=jobs.owner AND paused.kind=jobs.kind) ORDER BY at LIMIT 1").all(owner)};
    if(input.action==='ack'){
      const ok=input.ok===true;
      db.prepare("UPDATE jobs SET status=?,detail=?,image=CASE WHEN ? THEN '' ELSE image END WHERE owner=? AND id=? AND status='pending'").run(ok?'sent':'error',ok?'':clean(input.error,220),Number(ok),owner,clean(input.id,64));
      return {ok:true};
    }
    if(input.action!=='snapshot'||!kinds.includes(input.kind))reject('苹果连接操作无效');
    const {kind}=input,now=new Date().toISOString(),detail=clean(input.error,220);
    if(this.paused(owner).includes(kind))return {ok:true,paused:true};
    if(!detail&&(!Array.isArray(input.rows)||input.rows.length>500))reject('单类收件箱每次最多同步 500 项');
    db.exec('BEGIN IMMEDIATE');
    try{
      if(!detail){
        if(kind==='reminder'){
          if(/^[a-f0-9]{6}$/i.test(input.binding||''))db.prepare('INSERT OR REPLACE INTO bindings VALUES(?,?)').run(owner,input.binding);
          else db.prepare('DELETE FROM bindings WHERE owner=?').run(owner);
        }
        if(input.complete===true)db.prepare('DELETE FROM items WHERE owner=? AND kind=?').run(owner,kind);
        const insert=db.prepare('INSERT OR REPLACE INTO items VALUES(?,?,?,?,?,?,?,?,?)');
        for(const r of input.rows){
          if(!clean(r.id,250)||!clean(r.title,180))reject('苹果条目缺少编号或名称');
          insert.run(owner,kind,clean(r.id,250),clean(r.title,180),clean(r.body,4000),clean(r.due,40),Number(r.done===true),Math.max(0,Math.min(1000,Number(r.attachments)||0)),clean(r.at,40));
        }
      }
      db.prepare('INSERT OR REPLACE INTO sync VALUES(?,?,?,?)').run(owner,kind,now,detail||(!input.complete?'仅展示最近同步的 500 项':''));
      db.exec('COMMIT');
      // The OS default is a live Mac preference. Refresh it on each successful scan.
      if(kind==='reminder'&&!detail){
        if(input.systemDefault===true&&input.binding)this.defaultLists.add(owner);
        else this.defaultLists.delete(owner);
      }
    }catch(error){db.exec('ROLLBACK');throw error;}
    return {ok:true};
  }
  retry(owner,id){this.database().prepare("UPDATE jobs SET status='pending',detail='' WHERE owner=? AND id=? AND status='error'").run(owner,clean(id,64));return {ok:true};}
}
