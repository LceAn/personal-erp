import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const operations=new AsyncLocalStorage();
const DAY=86400000, LIMIT=500, BODY_BYTES=65536;
const bad=(message,statusCode=422)=>Object.assign(new Error(message),{statusCode});
const defaults={enabled:true,days:30};
const briefColumns='seq,id,started,stage,channel,provider,model,summary,transport,http,duration,outcome,reason';
let lastWarning=0;
function bestEffort(fn){
  try{return fn();}catch{
    if(Date.now()-lastWarning>60000){lastWarning=Date.now();console.warn('[model-journal] 保存模型诊断日志失败，请检查数据目录。');}
  }
}

// All calls made for one message share its eventual business outcome. Pure
// ledger queries and cached results create no entries.
export async function modelOperation(actor,input,work){
  if(operations.getStore()?.owner===actor.userID)return work();
  const ctx={owner:actor.userID,channel:actor.channel||'web',messageId:input?.messageId||'',original:input?.text||'',calls:[]};
  return operations.run(ctx,async()=>{
    let outcome='error',reason='',reference='';
    try{
      const result=await work();
      outcome=result?.status||(result?.ok?'completed':'unknown');
      reason=result?.error||result?.reason||'';
      reference=result?.confirmationId||result?.id||'';
      return result;
    }catch(err){reason=err.message;throw err;}
    finally{for(const finish of ctx.calls)bestEffort(()=>finish(outcome,reason,reference));}
  });
}

function redact(value,key){
  let s=String(value??'');
  if(key)s=s.replaceAll(key,'[已隐藏]');
  return s.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9_.~+/=-]{8,}/gi,'$1 [已隐藏]');
}
function bounded(value){
  const bytes=Buffer.from(value);
  return bytes.length<=BODY_BYTES?{text:value,truncated:0}:{text:bytes.subarray(0,BODY_BYTES).toString('utf8'),truncated:1};
}

export class ModelJournal{
  constructor(directory){this.directory=join(directory,'model-history');this.path=join(this.directory,'history.sqlite');}
  database(){
    if(this.db)return this.db;
    mkdirSync(this.directory,{recursive:true,mode:0o700});
    closeSync(openSync(this.path,'a',0o600));
    const db=new DatabaseSync(this.path);
    try{
      db.exec(`PRAGMA busy_timeout=3000; PRAGMA secure_delete=ON;
        CREATE TABLE IF NOT EXISTS preferences(owner TEXT PRIMARY KEY, enabled INTEGER NOT NULL, days INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS calls(
          seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, owner TEXT NOT NULL, started INTEGER NOT NULL,
          stage TEXT,channel TEXT,endpoint TEXT,provider TEXT,model TEXT,summary TEXT,original TEXT,messageId TEXT,request TEXT,requestCut INTEGER,
          response TEXT,responseCut INTEGER,http INTEGER,duration INTEGER,transport TEXT,outcome TEXT,reason TEXT,reference TEXT,transportError TEXT
        );
        CREATE INDEX IF NOT EXISTS owner_sequence ON calls(owner,seq);
        CREATE INDEX IF NOT EXISTS owner_time ON calls(owner,started);`);
    }catch(e){db.close();throw e;}
    this.db=db;return db;
  }
  prefs(owner){
    const row=this.database().prepare('SELECT enabled,days FROM preferences WHERE owner=?').get(owner);
    return row?{enabled:!!row.enabled,days:row.days}:{...defaults};
  }
  prune(owner){
    const db=this.database(),days=this.prefs(owner).days;
    db.prepare('DELETE FROM calls WHERE owner=? AND started<?').run(owner,Date.now()-days*DAY);
  }
  sweep(){
    if(!existsSync(this.path))return;
    bestEffort(()=>this.database().prepare('DELETE FROM calls WHERE started < ? - ? * COALESCE((SELECT days FROM preferences WHERE preferences.owner=calls.owner),30)').run(Date.now(),DAY));
  }
  settings(owner,input){
    if(typeof input?.enabled!=='boolean'||![7,30,90].includes(input.days))throw bad('请选择有效的记录方式和保留期限。');
    this.database().prepare('INSERT OR REPLACE INTO preferences VALUES(?,?,?)').run(owner,Number(input.enabled),input.days);
    this.prune(owner);return this.prefs(owner);
  }
  clear(owner){this.database().prepare('DELETE FROM calls WHERE owner=?').run(owner);}
  forget(owner){
    if(!existsSync(this.path))return;
    this.clear(owner);this.database().prepare('DELETE FROM preferences WHERE owner=?').run(owner);
  }
  close(){this.db?.close();this.db=null;}
  begin(owner,{provider,model,stage,text,body,key,endpoint}){
    return bestEffort(()=>{
      if(!this.prefs(owner).enabled)return;
      const db=this.database(),id=randomUUID(),started=Date.now();
      const ctx=operations.getStore(),op=ctx?.owner===owner?ctx:null;
      const original=redact(op?.original||text,key),request=bounded(redact(body,key));
      this.prune(owner);
      db.prepare(`INSERT INTO calls(id,owner,started,stage,channel,endpoint,provider,model,summary,original,messageId,request,requestCut,transport)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'pending')`).run(id,owner,started,stage,op?.channel||'web',endpoint,provider,model,
        original.slice(0,90),original.slice(0,16000),redact(op?.messageId,key),request.text,request.truncated);
      db.prepare('DELETE FROM calls WHERE owner=? AND seq <= (SELECT seq FROM calls WHERE owner=? ORDER BY seq DESC LIMIT 1 OFFSET ?)').run(owner,owner,LIMIT);
      op?.calls.push((outcome,reason,reference)=>db.prepare('UPDATE calls SET outcome=?,reason=?,reference=? WHERE owner=? AND id=?')
        .run(outcome,redact(reason,key).slice(0,500),String(reference).slice(0,180),owner,id));
      return (http,raw,error)=>bestEffort(()=>{
        const response=bounded(redact(raw,key));
        db.prepare('UPDATE calls SET http=?,response=?,responseCut=?,transport=?,duration=?,transportError=? WHERE owner=? AND id=?')
          .run(http,response.text,response.truncated,error?'error':'ok',Date.now()-started,redact(error,key).slice(0,500),owner,id);
      });
    });
  }
  latestInference(owner){
    this.prune(owner);
    return this.database().prepare("SELECT started,stage,provider,model,transport,outcome,duration FROM calls WHERE owner=? AND stage!='test' ORDER BY seq DESC LIMIT 1").get(owner)||null;
  }
  list(owner,query,term=''){
    this.prune(owner);
    const stage=query.get('stage')||'',status=query.get('status')||'',before=query.get('before');
    if(!['','route','capture','workflow','analysis','fallback','vision','test'].includes(stage)||!['','problem'].includes(status)||
      before!==null&&(!/^\d{1,15}$/.test(before)||Number(before)<1))throw bad('日志筛选条件无效。');
    const conditions=['owner=?'],args=[owner];
    if(term){
      conditions.push("instr(lower(coalesce(model,'')||char(10)||coalesce(provider,'')||char(10)||coalesce(summary,'')||char(10)||coalesce(channel,'')),lower(?))>0");
      args.push(term);
    }
    if(stage){conditions.push('stage=?');args.push(stage);}
    if(status)conditions.push("(transport='error' OR outcome IN ('needs_input','error'))");
    if(before){conditions.push('seq<?');args.push(Number(before));}
    const rows=this.database().prepare('SELECT '+briefColumns+' FROM calls WHERE '+conditions.join(' AND ')+' ORDER BY seq DESC LIMIT 21').all(...args);
    const items=rows.slice(0,20);return {items,next:rows.length>20?items.at(-1).seq:null,settings:this.prefs(owner)};
  }
  detail(owner,id){
    this.prune(owner);
    const row=this.database().prepare('SELECT '+briefColumns+',endpoint,original,messageId,request,requestCut,response,responseCut,transportError,reference FROM calls WHERE owner=? AND id=?').get(owner,id);
    if(!row)throw bad('该日志已清理或不存在。',404);
    return row;
  }
}
