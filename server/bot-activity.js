import {mkdirSync,closeSync,openSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const retention=30*86400000;
const relayActions=new Set(['chat','capture','preview','confirm','cancel','probe','screenshot','menu','drafts','inspect','revise','account']);
const responses=new Set(['saved','recorded','pending_confirmation','needs_input','answered','help','permission_required','cancelled','not_found','empty','drafts','menu','image_review','image_dismissed','images']);
const cleanAction=action=>relayActions.has(action)?action:'invalid';
const excerpt=(text,limit)=>typeof text==='string'?text.replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9_.+/=-]{8,}/gi,'[已隐藏的密钥]').replace(/\b(?:erp_ingest_|sk-ant-|sk-or-|sk-)[A-Za-z0-9_-]{8,}/g,'[已隐藏的密钥]').slice(0,limit):'';

export class BotActivity {
  constructor(directory){this.directory=join(directory,'bot-activity');}
  database(){
    if(this.db)return this.db;
    mkdirSync(this.directory,{recursive:true,mode:0o700});
    const path=join(this.directory,'activity.sqlite');
    closeSync(openSync(path,'a',0o600));
    const db=new DatabaseSync(path);
    try {
      db.exec(`PRAGMA busy_timeout=3000; BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS events(
        seq INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, token TEXT NOT NULL,
        channel TEXT NOT NULL, at INTEGER NOT NULL, action TEXT NOT NULL, status TEXT NOT NULL,
        http INTEGER NOT NULL, duration INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS bot_events_owner ON events(owner,seq);
      CREATE INDEX IF NOT EXISTS bot_events_time ON events(at);`);
      const columns=new Set(db.prepare('PRAGMA table_info(events)').all().map(row=>row.name));
      for(const name of ['message_id','original','reply','reference','connection']){
        if(!columns.has(name))db.exec(`ALTER TABLE events ADD COLUMN ${name} TEXT NOT NULL DEFAULT ''`);
      }
      db.exec('COMMIT');
    } catch(error) {
      db.close();
      throw error;
    }
    this.db=db;
    return db;
  }
  record(token,action,status,http,duration,details=null){
    try{
      const db=this.database(),at=Date.now();
      db.prepare('INSERT INTO events(owner,token,channel,at,action,status,http,duration,message_id,original,reply,reference,connection) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(token.userID,token.id,token.channel,at,cleanAction(action),responses.has(status)||status==='probe_ok'||status==='rejected'?status:'handled',http,duration,
          excerpt(details?.input?.messageId,180),excerpt(details?.input?.text,360),excerpt(details?.response?.text||details?.response?.error,6000),
          excerpt(details?.response?.confirmationId||details?.response?.id||details?.input?.confirmationId,180),excerpt(token.name,64));
      db.prepare('DELETE FROM events WHERE at<?').run(at-retention);
      db.prepare('DELETE FROM events WHERE owner=? AND seq<=(SELECT seq FROM events WHERE owner=? ORDER BY seq DESC LIMIT 1 OFFSET 300)')
        .run(token.userID,token.userID);
    }catch{ /* Keep relay responses independent of diagnostic storage. */ }
  }
  list(owner,term=''){
    const db=this.database();
    db.prepare('DELETE FROM events WHERE at<?').run(Date.now()-retention);
    // 搜索保留范围内的原文，但列表始终只返回摘要，详情仍需逐条鉴权读取。
    const condition=term?"WHERE instr(lower(coalesce(original,'')||char(10)||coalesce(reply,'')||char(10)||connection||char(10)||message_id),lower(?))>0":'';
    return db.prepare(`SELECT seq AS id,token,connection,channel,at,action,status,http,duration,
      (original<>'' OR reply<>'' OR message_id<>'' OR reference<>'') AS hasDetail
      FROM (SELECT * FROM events WHERE owner=? ORDER BY seq DESC LIMIT 300)
      ${condition} ORDER BY seq DESC`).all(owner,...(term?[term]:[]));
  }
  detail(owner,id){
    return this.database().prepare(`SELECT original,reply,message_id AS messageId,reference FROM events WHERE owner=? AND seq=? AND at>=?`)
      .get(owner,id,Date.now()-retention);
  }
  close(){this.db?.close();}
}
