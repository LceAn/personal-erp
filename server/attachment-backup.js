import {createHash,randomUUID} from 'node:crypto';
import {existsSync,mkdirSync,openSync,closeSync,readFileSync,statSync,readdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {DocumentFiles,format} from './document-files.js';

const MB=1024*1024;
const fail=(message,statusCode=422)=>{throw Object.assign(Error(message),{statusCode});};
export const sha=value=>createHash('sha256').update(value).digest('hex');
const ledger=user=>user.sharedLedger?'shared':user.id;
const safeID=id=>typeof id==='string'&&/^[\w-]{1,128}$/.test(id);
const shotID=id=>/^shot-[a-f0-9]{48}$/.test(id);
const shotPath=(root,user,id)=>join(root,'possession-screenshots',sha(user),id+'.img');
const types=['document','receipt','screenshot','inbox'];
// A portable copy can show the original and its summary. It cannot authorize
// review, edit or confirm on the original sender's behalf after restoration.
function photoSummary(shot,state){
  const {type,at,message,tripTitle}=shot;
  const capture=shot.draftId&&state?.chatCaptures?.find(r=>r.id===shot.draftId&&r.owner===shot.owner);
  const fields=capture?.preview||shot.review?.fields;
  const status=shot.batch||shot.target&&shot.target!==shot.id||['review','ledger','needs_name','retry'].includes(shot.status)?'archived':shot.status;
  return {type,at,status,name:fields?.title||fields?.name||shot.name,category:fields?.category||shot.category,
    price:fields?.amount??fields?.price??shot.price,message,mode:shot.review?.mode||shot.mode||(shot.status==='trip'?'place':undefined),
    city:fields?.city||shot.city,tripTitle,date:fields?.date||shot.date};
}
export function receiptName(file,id){
  return typeof id==='string'&&id.length>0&&id.length<=256&&!/[\\/\x00-\x1f]/.test(id)&&
    file.startsWith(id+'.')&&/^\d{10,16}\.(png|jpeg)$/.test(file.slice(id.length+1));
}
function dbRead(root,name,read){
  const path=join(root,name);
  if(!existsSync(path))return;
  const db=new DatabaseSync(path,{readOnly:true});
  try{db.exec('PRAGMA busy_timeout=5000');read(db);}finally{db.close();}
}
const base64=bytes=>Buffer.from(bytes).toString('base64');
const decode=value=>Buffer.from(value,'base64');
export const identity=row=>sha(JSON.stringify([row.kind,row.owner,row.id]));
export function fileHash({data,thumb,preview,...metadata}){
  return createHash('sha256').update(JSON.stringify(metadata)).update('\0').update(data).update('\0')
    .update(thumb||'').update('\0').update(preview||'').digest('hex');
}
export function manifest(rows){
  return sha(JSON.stringify(rows.map(r=>[identity(r),fileHash(r)]).sort()));
}
export function fileStats(rows){
  const byKind=Object.fromEntries(types.map(k=>[k,{count:0,bytes:0}]));
  let bytes=0;
  for(const r of rows){
    const n=r.size+(r.additional||0);
    byKind[r.kind].count++;byKind[r.kind].bytes+=n;bytes+=n;
  }
  return {count:rows.length,bytes,byKind};
}
export function userCore(user,state){
  return {users:[user],states:{[ledger(user)]:state}};
}
// Only live records belong in a portable archive. Shared ledgers share receipts
// and document files, never the other members' private screenshots or inboxes.
export function collectFiles(root,{states,users},{statsOnly=false,includeOrphans=false}={}){
  if(!root)return [];
  const rows=[];
  const add=(meta,bytes,thumb,preview)=>{
    if(statsOnly){rows.push(meta);return;}
    if(!bytes?.length||bytes.length!==meta.size||meta.digest&&meta.digest!==sha(bytes))
      fail('附件原件长度或校验值不符，已停止备份。',409);
    rows.push({...meta,digest:meta.digest||sha(bytes),data:base64(bytes),
      ...(thumb?{thumb:base64(thumb)}:{}),...(preview?{preview:base64(preview)}:{})});
  };
  for(const [owner,state] of Object.entries(states)){
    if(!safeID(owner))fail('账本标识无效');
    const docs=new Set((state.documents||[]).map(d=>d.id));
    dbRead(root,'document-files.sqlite',db=>{
      const query='SELECT id,documentID,name,ext,size,created,digest,coalesce(length(thumb),0)+coalesce(length(preview),0) AS additional'+
        (statsOnly?'':',original,thumb,preview')+' FROM files WHERE owner=? ORDER BY id';
      for(const {original,thumb,preview,...file} of db.prepare(query).iterate(owner)){
        if(includeOrphans||docs.has(file.documentID))add({kind:'document',owner,...file},original,thumb,preview);
      }
    });
    const dir=join(root,'attachments-'+owner);
    const logs=new Set((state.logs||[]).map(l=>l.id));
    for(const f of existsSync(dir)?readdirSync(dir,{withFileTypes:true}):[]){
      const id=f.name.replace(/\.\d+\.(png|jpeg)$/,'');
      if(!f.isFile()||!receiptName(f.name,id)||(!includeOrphans&&!logs.has(id)))continue;
      const path=join(dir,f.name);
      add({kind:'receipt',owner,id:f.name,logID:id,size:statSync(path).size},statsOnly?null:readFileSync(path));
    }
  }
  for(const user of users){
    const owner=user.id;
    if(!safeID(owner))fail('用户标识无效');
    for(const shot of states[ledger(user)]?.purchaseScreenshots||[]){
      if(shot.deleted||shot.owner!==owner)continue;
      if(!shotID(shot.id))fail('截图编号无效');
      const path=shotPath(root,owner,shot.id);
      if(!existsSync(path))fail('图片存档缺少原件，请先从备份补回。',409);
      add({kind:'screenshot',owner,id:shot.id,shot:photoSummary(shot,states[ledger(user)]),size:statSync(path).size},
        statsOnly?null:readFileSync(path));
    }
    dbRead(root,'cloud.sqlite',db=>{
      const query='SELECT digest,name,source,at,result,length(content) AS size'+(statsOnly?'':',content')+
        ' FROM inbox WHERE owner=? AND content IS NOT NULL ORDER BY digest';
      for(const {content,...item} of db.prepare(query).iterate(owner)){
        add({kind:'inbox',owner,id:item.digest,...item},content);
      }
    });
  }
  return rows;
}

export function archiveFor(root,user,state,source){
  const rows=source||collectFiles(root,userCore(user,state));
  const entries=rows.map(({owner,...row})=>row);
  return {version:1,...fileStats(entries),checksum:manifest(entries),entries};
}
function validate(row){
  const {kind,id,size,data,thumb,preview}=row;
  if(!types.includes(kind)||typeof id!=='string'||typeof data!=='string'||!Number.isSafeInteger(size)||size<1||
    size>({document:20*MB,receipt:400*1024,screenshot:6*MB,inbox:12*MB})[kind])fail('附件类型或大小无效');
  const bytes=decode(data);
  if(bytes.length!==size||data!==base64(bytes)||sha(bytes)!==row.digest)fail('附件原件校验失败，请换一份备份');
  if(kind==='document'){
    if(!/^[a-f0-9-]{36}$/.test(id)||!row.ext||format(bytes)!==row.ext||typeof row.name!=='string'||
      row.name.length>255||/[\\/\x00-\x1f]/.test(row.name)||!Number.isFinite(Date.parse(row.created)))fail('证书原件或文件名无效');
    for(const [img,max] of [[thumb,320*1024],[preview,3*MB]])if(img!=null&&
      (typeof img!=='string'||decode(img).length>max||format(decode(img))!=='jpg'||base64(decode(img))!==img))fail('证书预览图无效');
  }else if(thumb||preview)fail('附件预览格式无效');
  if(kind==='receipt'&&!receiptName(id,row.logID))fail('流水附件编号无效');
  if(kind==='screenshot'&&(!shotID(id)||!['image/png','image/jpeg','image/webp'].includes(row.shot?.type)))fail('截图信息无效');
  if(kind==='inbox'){
    if(row.digest!==id||typeof row.name!=='string'||row.name.length>255||/[\\/\x00-\x1f]/.test(row.name)||
      !/\.(csv|xlsx)$/i.test(row.name)||!Number.isFinite(Date.parse(row.at))||typeof row.source!=='string'||typeof row.result!=='string')fail('账单附件信息无效');
    try{if(!JSON.parse(row.result))throw Error();}catch{fail('账单摘要无效');}
  }
  return bytes;
}

export function openArchive(archive,user,state,onlyFiles=false){
  const entries=archive?.entries;
  if(archive?.version!==1||!Array.isArray(entries)||entries.length!==archive.count||entries.some(r=>!r||
    typeof r.data!=='string'||typeof (r.thumb??'')!=='string'||typeof (r.preview??'')!=='string')||
    manifest(entries)!==archive.checksum)fail('备份附件清单损坏或版本不兼容');
  const docs=new Set((state.documents||[]).map(d=>d.id)),logs=new Set(state.logs.map(l=>l.id));
  const shots=[...(state.purchaseScreenshots||[])],keys=new Set(),rows=[];
  for(const r of entries){
    validate(r);
    const row={...r,owner:['receipt','document'].includes(r.kind)?ledger(user):user.id};
    const key=identity(row);
    if(keys.has(key))fail('备份内有重复附件');
    keys.add(key);
    if((r.kind==='document'&&!docs.has(r.documentID))||(r.kind==='receipt'&&!logs.has(r.logID))){
      if(onlyFiles)continue;
      fail('备份缺少对应的档案或流水');
    }
    if(r.kind==='screenshot'){
      const existing=shots.find(s=>s.id===r.id&&s.owner===user.id);
      if(onlyFiles&&(!existing||existing.deleted))continue;
      if(!existing||existing.deleted){
        const {type,at,status,name,category,price,message,mode,city,tripTitle,date}=r.shot;
        const shot={id:r.id,owner:user.id,...photoSummary({type,at,status,name,category,price,message,mode,city,tripTitle,date})};
        if(existing)shots[shots.indexOf(existing)]=shot;else shots.push(shot);
      }
    }
    rows.push(row);
  }
  return {rows,skipped:entries.length-rows.length,state:onlyFiles?state:{...state,purchaseScreenshots:shots}};
}

// Staged inserts only. Existing files are never overwritten. SQLite ATTACH
// lets both catalogues commit together, and new loose files are undone on error.
export async function installFiles(root,rows,save=async()=>{}){
  const created=[];
  let db,transaction=false,added=0;
  try{
    mkdirSync(root,{recursive:true,mode:0o700});
    if(rows.some(r=>r.kind==='document'))db=new DocumentFiles(root).database();
    if(rows.some(r=>r.kind==='inbox')){
      const path=join(root,'cloud.sqlite');
      closeSync(openSync(path,'a',0o600));
      db??=new DatabaseSync(':memory:');
      db.prepare('ATTACH DATABASE ? AS cloud').run(path);
      db.exec('CREATE TABLE IF NOT EXISTS cloud.inbox(owner TEXT,digest TEXT,name TEXT,source TEXT,at TEXT,result TEXT,content BLOB,PRIMARY KEY(owner,digest))');
    }
    if(db){db.exec('PRAGMA busy_timeout=3000; BEGIN IMMEDIATE');transaction=true;}
    for(const r of rows){
      const bytes=validate(r);
      if(!safeID(r.owner))fail('附件归属无效');
      if(r.kind==='document'){
        const prior=db.prepare('SELECT original FROM files WHERE owner=? AND documentID=? AND digest=?').get(r.owner,r.documentID,r.digest);
        if(prior){
          if(sha(prior.original)!==r.digest)fail('现有凭证内容冲突，已停止恢复',409);
          continue;
        }
        const id=db.prepare('SELECT 1 FROM files WHERE id=?').get(r.id)?randomUUID():r.id;
        db.prepare('INSERT INTO files VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,r.owner,r.documentID,r.name,r.ext,r.size,r.created,
          r.digest,bytes,r.thumb?decode(r.thumb):null,r.preview?decode(r.preview):null);
      }else if(r.kind==='inbox'){
        const prior=db.prepare('SELECT content FROM cloud.inbox WHERE owner=? AND digest=?').get(r.owner,r.digest);
        if(prior?.content){
          if(sha(prior.content)!==r.digest)fail('现有账单原件冲突',409);
          continue;
        }
        db.prepare('INSERT OR REPLACE INTO cloud.inbox VALUES(?,?,?,?,?,?,?)').run(r.owner,r.digest,r.name,r.source,r.at,r.result,bytes);
      }else{
        const path=r.kind==='receipt'?join(root,'attachments-'+r.owner,r.id):shotPath(root,r.owner,r.id);
        if(existsSync(path)){
          if(sha(readFileSync(path))!==r.digest)fail('现有附件与备份内容冲突，已停止恢复。',409);
          continue;
        }
        mkdirSync(dirname(path),{recursive:true,mode:0o700});
        writeFileSync(path,bytes,{flag:'wx',mode:0o600});created.push(path);
      }
      added++;
    }
    await save();
    if(db){db.exec('COMMIT');transaction=false;}
    return added;
  }catch(error){
    if(transaction)db.exec('ROLLBACK');
    for(const file of created)unlinkSync(file);
    throw error;
  }finally{db?.close();}
}
