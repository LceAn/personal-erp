import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {crc32} from 'node:zlib';
import {mkdirSync,openSync,closeSync,fchmodSync,fstatSync} from 'node:fs';
import {join} from 'node:path';
import {toEnglish} from '../Web/ui-copy.js';
import {DOCUMENT_TYPES} from '../Web/life-model.js';

const MiB=1024*1024;
const reject=(message,statusCode=422)=>{throw Object.assign(Error(message),{statusCode});};
const formats={jpg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',pdf:'application/pdf'};
const columns='id,documentID,name,ext,size,created,thumb IS NOT NULL AS thumbnail,preview IS NOT NULL AS hasPreview';
const safe=(s,n=84)=>Array.from(String(s||'').normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g,'_').trim())
  .slice(0,n).join('').replace(/^[. ]+|[. ]+$/g,'')||'凭证';
const filename=(name,ext)=>safe(String(name||'').replace(/\.[^.]*$/,''),60)+'.'+ext;
const downloadHeader=(name,ext)=>"attachment; filename=\"certificate."+ext+"\"; filename*=UTF-8''"+encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));

export function format(data){
  if(data.length<12)return '';
  if(data.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&data.toString('latin1',12,16)==='IHDR')return 'png';
  if(data[0]===255&&data[1]===216&&data[2]===255&&data.lastIndexOf(Buffer.from([255,217]))>3)return 'jpg';
  if(data.toString('latin1',0,4)==='RIFF'&&data.toString('latin1',8,12)==='WEBP')return 'webp';
  if(data.toString('latin1',4,8)==='ftyp'&&/^(heic|heix|mif1|hevc)$/.test(data.toString('latin1',8,12)))return 'heic';
  if(data.toString('latin1',0,5)==='%PDF-'&&data.subarray(-2048).includes('%%EOF'))return 'pdf';
  return '';
}
function decode(value,max){
  if(typeof value!=='string'||!value||value.length>Math.ceil(max/3)*4)reject('附件为空或超出大小限制',413);
  const bytes=Buffer.from(value,'base64');
  if(bytes.length>max||bytes.toString('base64')!==value)reject('附件数据不完整');
  return bytes;
}
function jpeg(value,max){
  if(!value)return null;
  const data=decode(value,max);
  if(format(data)!=='jpg')reject('预览图格式无效');
  return data;
}

// ZIP "store" entries preserve the original bytes. Images and documents are
// already compressed. UTF-8 names and a BOM in the CSV work with desktop unzip/Excel.
function zip(entries){
  const parts=[],central=[];
  let offset=0;
  for(const {path,body} of entries){
    const name=Buffer.from(path);
    const header=Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(0x0800,6);
    const date=new Date();
    header.writeUInt16LE((date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1),10);
    header.writeUInt16LE(((date.getFullYear()-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate(),12);
    header.writeUInt32LE(crc32(body),14);
    header.writeUInt32LE(body.length,18);header.writeUInt32LE(body.length,22);
    header.writeUInt16LE(name.length,26);
    const row=Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50);row.writeUInt16LE(20,4);
    header.copy(row,6,4);row.writeUInt32LE(offset,42);
    central.push(row,name);parts.push(header,name,body);
    offset+=header.length+name.length+body.length;
  }
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);
  end.writeUInt32LE(central.reduce((sum,b)=>sum+b.length,0),12);end.writeUInt32LE(offset,16);
  return [...parts,...central,end];
}
function cell(value){
  const text=String(value??'').replace(/[\r\n\t]/g,' ');
  return '"'+(/^\s*[=@+\-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
}

export class DocumentFiles {
  constructor(directory){this.directory=directory;}
  database(){
    if(this.db)return this.db;
    mkdirSync(this.directory,{recursive:true,mode:0o700});
    const file=join(this.directory,'document-files.sqlite');
    // NAS ACL inheritance can override the requested creation mode.
    const fd=openSync(file,'a',0o600);
    try{
      if((fstatSync(fd).mode&0o777)!==0o600)fchmodSync(fd,0o600);
    }finally{closeSync(fd);}
    const db=new DatabaseSync(file);
    db.exec('PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS files('+
      'id TEXT PRIMARY KEY,owner TEXT NOT NULL,documentID TEXT NOT NULL,name TEXT NOT NULL,ext TEXT NOT NULL,'+
      'size INTEGER NOT NULL,created TEXT NOT NULL,digest TEXT NOT NULL,original BLOB NOT NULL,thumb BLOB,preview BLOB,'+
      'UNIQUE(owner,documentID,digest));');
    return this.db=db;
  }
  list(owner,docs){
    return this.database().prepare('SELECT '+columns+' FROM files WHERE owner=? ORDER BY created,id').all(owner)
      .filter(f=>docs.has(f.documentID));
  }
  add(owner,doc,input){
    const original=decode(input.data,20*MiB);
    const ext=format(original);
    if(!ext)reject('请上传有效的 JPG、PNG、WebP、HEIC 或 PDF 文件');
    const thumb=ext==='pdf'?null:jpeg(input.thumb,320*1024);
    const preview=ext==='heic'?jpeg(input.preview,3*MiB):null;
    const digest=createHash('sha256').update(original).digest('hex');
    const db=this.database(),find=db.prepare('SELECT '+columns+' FROM files WHERE owner=? AND documentID=? AND digest=?');
    const prior=find.get(owner,doc.id,digest);
    if(prior)return {file:prior,duplicate:true};
    const count=db.prepare('SELECT count(*) AS n FROM files WHERE owner=? AND documentID=?').get(owner,doc.id);
    if(count.n>=20)reject('每份档案最多保存 20 个附件');
    db.prepare('INSERT INTO files VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(randomUUID(),owner,doc.id,
      filename(input.name||doc.title,ext),ext,original.length,new Date().toISOString(),digest,original,thumb,preview);
    return {file:find.get(owner,doc.id,digest),duplicate:false};
  }
  get(owner,docs,id,action){
    const db=this.database();
    const file=db.prepare('SELECT '+columns+' FROM files WHERE owner=? AND id=?').get(owner,id);
    if(!file||!docs.has(file.documentID))reject('未找到对应凭证',404);
    if(action==='delete'){
      db.prepare('DELETE FROM files WHERE owner=? AND id=?').run(owner,id);
      return {ok:true};
    }
    const field=action==='thumb'&&file.thumbnail?'thumb':action!=='download'&&file.hasPreview?'preview':'original';
    const {bytes}=db.prepare('SELECT '+field+' AS bytes FROM files WHERE owner=? AND id=?').get(owner,id);
    return {file,bytes,type:field==='original'?formats[file.ext]:formats.jpg};
  }
  bundle(owner,docs,ids,language='zh-CN'){
    if(!Array.isArray(ids)||!ids.length||ids.length>500||ids.some(k=>!docs.has(k)))reject('请重新选择需要导出的档案，单次最多 500 份');
    const selected=new Set(ids),files=this.list(owner,docs).filter(f=>selected.has(f.documentID));
    if(files.reduce((sum,f)=>sum+f.size,0)>160*MiB)reject('文件总量超过 160 MB，请分批导出',413);
    const read=this.database().prepare('SELECT original FROM files WHERE owner=? AND id=?');
    const en=language==='en';
    const csv=[en?['Title','Type','Year','Award / grade / role','Issuer','Issue date','Expiry date','File count','Folder']:['证书名称','类型','年份','奖项或级别','签发机构','签发日期','到期日期','凭证数量','文件夹']];
    const entries=[];
    for(const [index,id] of [...selected].entries()){
      const d=docs.get(id),list=files.filter(f=>f.documentID===id);
      const folder=String(index+1).padStart(2,'0')+' '+safe(d.title,48);
      const type=Object.hasOwn(DOCUMENT_TYPES,d.docType)?DOCUMENT_TYPES[d.docType]:'其他';
      const expiry=d.expiresAt||(d.longTerm?(en?'No expiry':'长期有效'):'');
      csv.push([d.title,en?toEnglish(type):type,d.eventYear||d.issuedAt?.slice(0,4),d.result,d.issuer,d.issuedAt,expiry,list.length,list.length?folder:'']);
      for(const [i,file] of list.entries()){
        entries.push({path:folder+'/'+String(i+1).padStart(2,'0')+' '+file.name,body:read.get(owner,file.id).original});
      }
    }
    entries.unshift({path:en?'Documents.csv':'证书清单.csv',body:Buffer.from('\uFEFF'+csv.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n')});
    return zip(entries);
  }
}

export async function serveDocumentFiles({request,response,user,runtime,store,url,parse,send,audit,headers}){
  if(!user)reject('请先登录',401);
  const path=url.pathname.slice('/api/document-files'.length),method=request.method;
  const owner=user.sharedLedger===true?'shared':user.id;
  const writable=user.sharedRole!=='read';
  const upload=method==='POST'&&!path,exporting=method==='POST'&&path==='/export';
  const match=path.match(/^\/([a-f0-9-]{36})\/(thumb|view|download|delete)$/);
  if((upload||method==='DELETE')&&!writable)reject('只读账本不能修改凭证',403);
  if(method!=='GET'){
    const origin=request.headers.origin;
    if((origin&&(!/^https?:\/\/[^/]+$/.test(origin)||origin.split('//')[1]!==request.headers.host))||request.headers['sec-fetch-site']==='cross-site')reject('请从当前站点操作',403);
  }
  const input=upload||exporting?await parse(request,upload?33*MiB:128*1024):null;
  const state=await (await runtime.stateStoreFor(user)).load();
  const docs=new Map((state.documents||[]).map(d=>[d.id,d]));
  const fileHeaders={...headers,'cache-control':'private, no-store','cross-origin-resource-policy':'same-origin'};
  if(method==='GET'&&!path)return send(response,200,{files:store.list(owner,docs)},request);
  if(upload){
    const doc=docs.get(input?.documentID);
    if(!doc)reject('请先保存档案并同步到服务器',404);
    const result=store.add(owner,doc,input);
    if(!result.duplicate)await audit(runtime,'document_file_added',{username:user.username});
    return send(response,result.duplicate?200:201,result,request);
  }
  if(exporting){
    const parts=store.bundle(owner,docs,input?.ids,input?.language);
    await audit(runtime,'document_files_exported',{username:user.username});
    response.writeHead(200,{...fileHeaders,'content-type':'application/zip',
      'content-length':parts.reduce((n,b)=>n+b.length,0),'content-disposition':downloadHeader(input?.language==='en'?'Documents.zip':'证书与凭证.zip','zip')});
    for(const part of parts)response.write(part);
    return response.end();
  }
  if(!match)reject('未找到凭证',404);
  const [,id,action]=match;
  if(method==='DELETE'&&action==='delete'){
    const result=store.get(owner,docs,id,action);
    await audit(runtime,'document_file_removed',{username:user.username});
    return send(response,200,result,request);
  }
  if(method!=='GET'||action==='delete')reject('请求方法不支持',405);
  const {file,bytes,type}=store.get(owner,docs,id,action);
  response.writeHead(200,{...fileHeaders,'content-type':type,'content-length':bytes.length,
    'content-disposition':action==='download'?downloadHeader(file.name,file.ext):'inline'});
  response.end(bytes);
}
