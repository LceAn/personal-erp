import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp,autoExportOnce} from '../server/index.js';
import {seededState,applyLog} from '../Web/model.js';
import {archiveFor,installFiles,openArchive,sha} from '../server/attachment-backup.js';
import {DocumentFiles} from '../server/document-files.js';
import {CloudService} from '../server/cloud.js';

const pdf=Buffer.from('%PDF-1.4\n% synthetic\n%%EOF\n');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
async function temp(t){
  const root=await mkdtemp(join(tmpdir(),'erp-vault-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  return root;
}

test('portable archive restores linked files to a new owner, omits other members and rolls back on failure',async t=>{
  const root=await temp(t),dst=await temp(t),user={id:'first',sharedLedger:true};
  const doc={id:'doc',title:'Test'};
  const files=new DocumentFiles(root);
  files.add('shared',doc,{data:pdf.toString('base64')});
  files.add('unrelated',doc,{data:pdf.toString('base64')});
  files.db.close();
  const shot='shot-'+sha('test').slice(0,48);
  const dir=join(root,'possession-screenshots',sha(user.id));
  await mkdir(dir,{recursive:true});await writeFile(join(dir,shot+'.img'),png);
  await mkdir(join(root,'attachments-shared'));
  await writeFile(join(root,'attachments-shared','receipt.1700000000000.png'),png);
  const cloud=new CloudService({directory:root});
  const csv=Buffer.from('test,amount\nsample,100');
  for(const id of ['first','other'])cloud.db().prepare('INSERT INTO inbox VALUES(?,?,?,?,?,?,?)')
    .run(id,sha(csv),'example.csv','google',new Date().toISOString(),'{}',csv);
  cloud.database.close();
  const state={documents:[doc],logs:[{id:'receipt'}],purchaseScreenshots:[
    {id:shot,owner:'first',type:'image/png',status:'stored',tokenId:'private-token'},
    {id:shot,owner:'other',type:'image/png'}]};
  const archive=archiveFor(root,user,state);
  assert.equal(archive.count,4);
  assert.ok(!JSON.stringify(archive).includes('private-token'));
  const target={id:'target'},empty={...state,purchaseScreenshots:[]};
  const result=openArchive(archive,target,empty);
  await assert.rejects(installFiles(dst,result.rows,()=>{throw Error('disk failure');}),/disk failure/);
  assert.equal(archiveFor(dst,target,empty).count,0);
  assert.equal(await installFiles(dst,result.rows),4);
  assert.equal(await installFiles(dst,result.rows),0);
  assert.equal(archiveFor(dst,target,result.state).checksum,archive.checksum);
  assert.equal(openArchive(archive,target,{logs:[]},true).skipped,3);
});

test('authenticated backup, restore, revision checks and scheduled recovery include certificate bytes',async t=>{
  const dir=await temp(t),app=await createApp({env:{ERP_DATA_FILE:join(dir,'state.json')},automation:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(r=>app.close(r));await app.runtime.close();});
  const base='http://127.0.0.1:'+app.address().port;
  const login=await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({username:'vault_member',password:'Synthetic-Test-2026'})});
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const request=(path,obj,rev)=>fetch(base+'/api/'+path,{method:obj?'POST':'GET',
    headers:{cookie,'content-type':'application/json',...(rev?{'x-ledger-revision':rev}:{})},body:obj?JSON.stringify(obj):undefined});
  const user=app.runtime.users[0],store=await app.runtime.stateStoreFor(user);
  const doc={id:'proof',title:'Demo',docType:'qualification'};
  const state={...seededState(),documents:[doc],logs:[]};
  await store.save(state);
  assert.equal((await fetch(base+'/api/backup/full')).status,401);
  assert.equal((await request('document-files',{documentID:doc.id,data:pdf.toString('base64')})).status,201);
  const response=await request('backup/full'),rev=response.headers.get('x-ledger-revision');
  const full=await response.json();
  assert.equal(full.attachmentArchive.count,1);
  const {id}=full.attachmentArchive.entries[0];
  assert.equal((await fetch(base+'/api/document-files/'+id+'/delete',{method:'DELETE',headers:{cookie}})).status,200);
  await store.update(s=>applyLog(s,{kind:'expense',accountID:'cmb_debit',title:'sample',amount:7}));
  assert.equal((await request('backup/restore',full,rev)).status,409);
  const current=(await request('state')).headers.get('x-ledger-revision');
  const bad=structuredClone(full);bad.attachmentArchive.entries[0].data='AA==';
  assert.equal((await request('backup/restore',bad,current)).status,422);
  assert.equal((await (await request('backup/status')).json()).count,0);
  const repair=await request('backup/restore?mode=files',full,current);
  assert.equal(repair.status,200);
  assert.equal(repair.headers.get('x-files-added'),'1');
  assert.equal((await repair.json()).logs.length,1);
  assert.deepEqual(Buffer.from(await (await request('document-files/'+id+'/download')).arrayBuffer()),pdf);
  const restore=await request('backup/restore',full,current);
  assert.equal(restore.status,200);
  assert.equal((await restore.json()).logs.length,0);
  assert.equal((await store.load()).attachmentArchive,undefined);
  await autoExportOnce(app.runtime,store,user.id,'2026-12-27',user);
  const scheduled=JSON.parse(await readFile(join(dir,'exports','state-'+user.id+'-2026-12-27.json'),'utf8'));
  assert.equal(scheduled.attachmentArchive.checksum,full.attachmentArchive.checksum);
});

test('a restored image carries its summary but never its original authorization or live draft',async t=>{
  const root=await temp(t),user={id:'sender'},next={id:'recipient'};
  const directory=join(root,'possession-screenshots',sha(user.id));
  await mkdir(directory,{recursive:true});
  const shot={id:'shot-'+sha('photo').slice(0,48),type:'image/png',owner:user.id,at:new Date().toISOString(),
    status:'review',tokenId:'prior-token',conversationId:'prior-chat',revision:'prior-revision',
    scan:{title:'original-private-output'},review:{mode:'place',fields:{name:'西溪湿地',city:'杭州'}}};
  await writeFile(join(directory,shot.id+'.img'),png);
  const copy=archiveFor(root,user,{purchaseScreenshots:[shot],logs:[]});
  assert.doesNotMatch(JSON.stringify(copy),/prior-|original-private-output/);
  const [row]=openArchive(copy,next,{logs:[]}).state.purchaseScreenshots;
  assert.equal(row.status,'archived');
  assert.equal(row.mode,'place');
  assert.equal(row.city,'杭州');
  assert.equal(row.name,'西溪湿地');
  assert.equal(row.owner,next.id);
  assert.equal(row.review,undefined);
});
