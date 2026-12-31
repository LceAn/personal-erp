import {collectFiles,identity,fileHash,installFiles} from './attachment-backup.js';
import {exportRuntimeData} from './persistence.js';

const chunkSize=1024*1024;
const corrupt=()=>{throw Object.assign(Error('MySQL 附件分块不完整或校验失败，已停止写入。'),{statusCode:409});};
export async function ensureFileTable(connection){
  await connection.query('CREATE TABLE IF NOT EXISTS erp_attachment ('+
    'file_id CHAR(64) CHARACTER SET ascii NOT NULL,part_no INT UNSIGNED NOT NULL,'+
    'kind VARCHAR(16) NOT NULL,owner_id VARCHAR(128) NOT NULL,checksum CHAR(64) CHARACTER SET ascii NOT NULL,'+
    'metadata MEDIUMTEXT,content MEDIUMBLOB NOT NULL,PRIMARY KEY(file_id,part_no)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
}
export async function readSQLFiles(connection){
  const [heads]=await connection.query('SELECT file_id,COUNT(*) AS n FROM erp_attachment GROUP BY file_id ORDER BY file_id');
  const rows=[];
  for(const head of heads){
    const [parts]=await connection.execute('SELECT * FROM erp_attachment WHERE file_id=? ORDER BY part_no',[head.file_id]);
    if(parts.length!==Number(head.n)||!parts.length)corrupt();
    let info;
    try{info=JSON.parse(parts[0].metadata);}catch{corrupt();}
    if(!info?.row||identity(info.row)!==head.file_id)corrupt();
    const {row,thumb,preview}=info;
    if(parts.some((p,i)=>p.part_no!==i||p.owner_id!==row.owner||p.kind!==row.kind||
      p.checksum!==parts[0].checksum||i&&p.metadata!=null))corrupt();
    const bytes=Buffer.concat(parts.map(p=>p.content));
    if(bytes.length!==row.size+thumb+preview)corrupt();
    row.data=bytes.toString('base64',0,row.size);
    if(thumb)row.thumb=bytes.toString('base64',row.size,row.size+thumb);
    if(preview)row.preview=bytes.toString('base64',row.size+thumb);
    if(fileHash(row)!==parts[0].checksum)corrupt();
    rows.push(row);
  }
  return rows;
}
// Called inside the same transaction as erp_state. Identical originals, including
// their thumbnail and HEIC preview, cost no writes on the next ledger sync.
export async function writeSQLFiles(connection,rows,before){
  const next=new Map(rows.map(row=>[identity(row),row]));
  for(const old of before){
    const id=identity(old);
    if(next.has(id)&&fileHash(old)===fileHash(next.get(id)))next.delete(id);
    else await connection.execute('DELETE FROM erp_attachment WHERE file_id=?',[id]);
  }
  for(const [id,entry] of next){
    const {data,thumb,preview,...row}=entry;
    const pieces=[data,thumb,preview].map(s=>Buffer.from(s||'','base64'));
    const bytes=Buffer.concat(pieces);
    const meta=JSON.stringify({row,thumb:pieces[1].length,preview:pieces[2].length});
    const checksum=fileHash(entry);
    for(let i=0;i*chunkSize<bytes.length;i++){
      await connection.execute('INSERT INTO erp_attachment (file_id,part_no,kind,owner_id,checksum,metadata,content) VALUES(?,?,?,?,?,?,?)',
        [id,i,row.kind,row.owner,checksum,i?null:meta,bytes.subarray(i*chunkSize,(i+1)*chunkSize)]);
    }
  }
}

// With a MySQL primary the local stores are a serving cache. Hydrate on a clean
// install, then reconcile mutations serially. Never discard the saved replica
// on a failed or incomplete local read.
export async function startFileMirror(runtime){
  if(runtime.name!=='mysql')return;
  await ensureFileTable(runtime.pool);
  const saved=await readSQLFiles(runtime.pool);
  if(saved.length)await installFiles(runtime.directory,saved);
  let pending=Promise.resolve();
  runtime.flushFiles=()=>{
    const operation=pending.then(async()=>{
      const core=await exportRuntimeData(runtime);
      const rows=collectFiles(runtime.directory,core,{includeOrphans:true});
      const connection=await runtime.pool.getConnection();
      try{
        await connection.beginTransaction();
        await connection.query('SELECT file_id FROM erp_attachment FOR UPDATE');
        await writeSQLFiles(connection,rows,await readSQLFiles(connection));
        await connection.commit();
        runtime.fileError=false;
      }catch(error){
        await connection.rollback().catch(()=>{});
        throw error;
      }finally{connection.release();}
    });
    pending=operation.catch(()=>{runtime.fileError=true;});
    return operation;
  };
  await runtime.flushFiles();
}
