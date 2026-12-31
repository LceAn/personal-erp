import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,utimes,readFile,readdir,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createApp} from '../server/index.js';
import {syncDevice} from '../server/drive-client.mjs';
import {dueBackup} from '../server/cloud.js';
import {calendarFile} from '../Web/cloud.js';
import {backupData} from '../Web/backup.js';
import {financeDay} from '../Web/recurrence.js';
import {seededState} from '../Web/model.js';

const statement=()=>`交易时间,交易分类,交易对方,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号
${financeDay()} 00:00:00,餐饮,测试餐馆,青菜,支出,17.66,余额,交易成功,1000001
${financeDay()} 00:00:00,餐饮,其他餐馆,青菜,支出,12.66,未知,交易成功,1000002
2021-01-01 00:00:00,餐饮,测试餐馆,青菜,支出,12.66,余额,交易成功,1000003
${financeDay()} 00:00:00,退款,商户,退款,收入,18.20,余额,交易成功,1000004`;

async function setup(t,cloudFetch=()=>{throw Error('offline');}){
  const dir=await mkdtemp(join(tmpdir(),'cloud-test-'));
  const server=await createApp({env:{ERP_DATA_FILE:join(dir,'state.json')},automation:false,cloudFetch});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(async()=>{await new Promise(r=>server.close(r));await server.runtime.close();await rm(dir,{recursive:true,force:true});});
  const base='http://127.0.0.1:'+server.address().port;
  const post=async(path,body,headers={})=>{
    const res=await fetch(base+path,{method:'POST',body:JSON.stringify(body),headers:{origin:base,'content-type':'application/json',...headers}});
    const data=await res.json();
    if(!res.ok)throw Object.assign(Error(data.error),{status:res.status});
    return {data,cookie:res.headers.get('set-cookie')?.split(';')[0]};
  };
  const {data:{user},cookie}=await post('/api/auth/register',{username:'cloud_test',password:'Test-password-2026'});
  const owner=await server.cloud.integrations.owner(user.id);
  const store=await server.runtime.stateStoreFor(owner);
  await store.save(seededState());
  const manage=async(action,data={})=>(await post('/api/cloud/manage',{action,...data},{cookie})).data;
  const device=async(data,token)=>(await post('/api/cloud/device',data,token?{authorization:'Bearer '+token}:{})).data;
  return {dir,base,manage,device,cookie,server,store,owner,post};
}

test('Mac pairing and recovery use private paths, scope, duplicate checks, review and authenticated receipts',async t=>{
  const {base,manage,device,dir,store,server,owner,post}=await setup(t);
  await assert.rejects(post('/api/cloud/manage',{action:'status'}),{status:401});
  const {code}=await manage('code');
  const pair=await device({action:'pair',code});
  await assert.rejects(device({action:'pair',code}),{status:401});
  assert.equal((await manage('status')).device,undefined);
  await assert.rejects(device({action:'backup'},pair.token),{status:403});
  await manage('intake',{mac:true,auto:true});
  await manage('schedule',{backup:'icloud',time:'23:59'});
  await manage('backup');
  await assert.rejects(device({action:'ack',name:'x',digest:'bad'},pair.token),{status:409});
  const root=join(dir,'家底册-'+pair.folder),inbox=join(root,'账单收件箱');
  await mkdir(inbox,{recursive:true});
  const file=join(inbox,'测试.csv');await writeFile(file,statement());await utimes(file,1,1);
  const cfg={...pair,site:base};
  await syncDevice(cfg,dir);
  const status=await manage('status');
  assert.equal(status.pending,false);
  assert.equal(status.macError,'');
  const [entry]=status.entries;
  assert.equal(entry.applied,1);
  assert.equal(entry.review,3);
  const ledger=await store.load();
  assert.ok(ledger.logs.some(l=>l.importKey==='alipay:1000001'));
  assert.equal(ledger.statementUndo.user,owner.id);
  const out=join(root,'账本备份');
  const data=JSON.parse(await readFile(join(out,status.lastFile),'utf8'));
  assert.ok(!data.notificationSettings&&!data.purchaseScreenshots);
  assert.ok(backupData(data).accounts.length);
  await syncDevice({...cfg,seen:[]},dir);
  assert.equal((await readdir(out)).length,1);
  assert.equal((await manage('status')).entries.length,1);
  const {digest}=entry;
  assert.equal(Buffer.from((await manage('review',{digest})).data,'base64').toString(),statement());
  await manage('dismiss',{digest});
  await assert.rejects(manage('review',{digest}),{status:404});
  await manage('unlink');
  await assert.rejects(device({action:'status'},pair.token),{status:401});
  await assert.rejects(server.cloud.run('other',()=>{}),{statusCode:403});
});
test('Google callback binds to one user session. Drive folder pull, backup, calendar and disconnect',async t=>{
  const bytes=Buffer.from(statement());
  let scope,uploads=0,downloads=0,created=0,folder,trashed=false;
  const {manage,cookie,base,server,dir}=await setup(t,async(url,options)=>{
    if(url.endsWith('openid-configuration'))return Response.json(discovery);
    if(url.includes('oauth2.googleapis.com/token'))return Response.json({access_token:'access',refresh_token:'refresh_test_only',scope});
    if(url.includes('/revoke'))return Response.json({});
    assert.equal(options.headers.authorization,'Bearer access');
    if(url.includes('userinfo'))return Response.json({email:'test@example.org',email_verified:true});
    if(url.includes('/calendar/'))return Response.json({items:[{summary:'test',start:{date:'2026-12-25'}}]});
    if(url.includes('/upload/')){
      const content=options.body.split('\r\n\r\n')[2].split('\r\n--')[0];
      assert.ok(backupData(JSON.parse(content)).accounts.length);
      uploads++;
      return Response.json({id:'backup_id',size:Buffer.byteLength(content)});
    }
    if(url.includes('alt=media')){downloads++;return new Response(bytes);}
    if(url.includes('jiadiceInbox'))return Response.json({files:folder?[folder]:[]});
    if(url.endsWith('files?fields=id,name')&&options.method==='POST'){
      const body=JSON.parse(options.body);
      assert.match(body.appProperties.jiadiceInbox,/^[a-f0-9]{8}$/);
      assert.equal(body.mimeType,'application/vnd.google-apps.folder');
      created++;folder={...body,id:'generated_123'};
      return Response.json(folder);
    }
    if(url.includes('/files/generated_123'))return Response.json({...folder,trashed});
    if(url.includes('/files/folder_123'))return Response.json({mimeType:'application/vnd.google-apps.folder'});
    if(url.includes('/files?'))return Response.json({files:[{name:'账单.csv',id:'sample_123',size:bytes.length,md5Checksum:createHash('md5').update(bytes).digest('hex')}]});
    throw Error('unexpected request');
  });
  const {url}=await manage('connect',{clientID:'app.apps.googleusercontent.com',clientSecret:'only_for_tests',calendar:true,pull:true,backup:true});
  const params=new URL(url).searchParams;scope=params.get('scope');
  assert.equal(params.get('code_challenge_method'),'S256');
  const path=base+'/api/cloud/callback?code=sample&state='+params.get('state');
  const response=await fetch(path,{redirect:'manual',headers:{cookie}});
  assert.equal(response.status,303);
  const c=await manage('status');assert.equal(c.email,'test@example.org');
  assert.ok(!c.box&&!c.pull);
  assert.deepEqual(await manage('checkGoogle'),{reachable:true,verified:true});
  assert.equal((await manage('calendar')).events[0].name,'test');
  assert.ok(c.features.includes('provision'));
  assert.equal(created,0);
  const enabled=await manage('enable',{source:'google'});
  assert.equal(enabled.folder,'generated_123');assert.equal(enabled.auto,false);
  assert.match(enabled.folderName,/账单收件箱/);
  await manage('pause',{source:'google'});
  trashed=true;
  await assert.rejects(manage('enable',{source:'google'}),/有效的云端文件夹/);
  assert.equal((await manage('status')).pull,false);
  trashed=false;
  assert.equal((await manage('enable',{source:'google'})).pull,true);
  assert.equal(created,1);
  await manage('intake',{pull:true,folder:'folder_123'});
  await manage('schedule',{backup:'google',time:'00:00'});
  await server.cloud.tick();await server.cloud.tick();
  assert.equal((await manage('scan')).entries[0].review,4);
  assert.equal(uploads,1);assert.equal(downloads,1);
  assert.ok(!(await readFile(join(dir,'cloud.sqlite'))).includes('refresh_test_only'));
  await fetch(path,{redirect:'manual',headers:{cookie}});
  assert.match((await manage('status')).oauthError,/过期/);
  const disconnected=await manage('disconnect');
  assert.equal(disconnected.backup,'off');assert.equal(disconnected.pull,false);
  await assert.rejects(manage('calendar'),{status:403});
});
test('timezone and iCalendar boundaries, folded titles and no injected properties',()=>{
  const c={backup:'icloud',time:'03:30'};
  assert.equal(dueBackup(c,new Date('2026-12-19T19:29:00Z')),false);
  assert.equal(dueBackup(c,new Date('2026-12-19T19:30:00Z')),true);
  assert.equal(dueBackup({...c,lastDay:'2026-12-20'},new Date('2026-12-19T20:00:00Z')),false);
  const ics=calendarFile({commitments:[{name:'测试'.repeat(30)+'\nEND:VEVENT',id:'a',dueDay:3}],logs:[]},'2026-12-01');
  assert.equal(ics.split('\r\nBEGIN:VEVENT').length,4);
  assert.equal(ics.split('\r\nEND:VEVENT').length,4);
  assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
});

test('A paired Notes relay only provisions after consent, reports errors and stops immediately when paused',async t=>{
  const {server,owner,manage,dir}=await setup(t);
  const cloud=server.cloud;
  const send=payload=>cloud.relay(owner.id,'paired',payload);
  await assert.rejects(manage('enable',{source:'icloud'}),/先连接 Mac/);
  assert.equal(cloud.relayTask(owner,'paired'),null);
  assert.equal((await manage('status')).canRelay,true);
  await assert.rejects(send({action:'upload'}),/尚未开启/);
  const waiting=await manage('enable',{source:'icloud'});
  assert.ok(waiting.mac&&!waiting.macReady&&!waiting.relayID&&!waiting.auto);
  const task=cloud.relayTask(owner,'paired');
  assert.equal(task.folder,waiting.folderTag);
  await assert.rejects(cloud.relay(owner.id,'other',{action:'report'}),/尚未开启/);
  await assert.rejects(send({action:'backup'}),/仅允许收取/);
  const call=(_,p)=>p.action==='status'?{collect:true}:send(p);
  await syncDevice(task,join(dir,'missing'),call);
  const failed=await manage('status');
  assert.ok(!failed.macReady&&failed.macError);
  const root=join(dir,'家底册-'+task.folder);
  await syncDevice(task,dir,call);
  assert.deepEqual(await readdir(root),['账单收件箱']);
  assert.ok((await manage('status')).macReady);
  assert.equal(cloud.relayTask(owner,'paired'),null);
  const file=join(root,'账单收件箱','样本.csv');
  await writeFile(file,statement());await utimes(file,1,1);
  await syncDevice(task,dir,call);
  const received=await manage('status');
  assert.equal(received.entries.length,1);assert.ok(received.entries[0].pending);
  await manage('pause',{source:'icloud'});
  assert.equal(cloud.relayTask(owner,'paired'),null);
  await assert.rejects(send({action:'upload'}),/尚未开启/);
  assert.ok((await readFile(file)).length);
});

const discovery={
  issuer:'https://accounts.google.com',authorization_endpoint:'https://accounts.google.com/o/oauth2/v2/auth',
  token_endpoint:'https://oauth2.googleapis.com/token',userinfo_endpoint:'https://openidconnect.googleapis.com/v1/userinfo',
  code_challenge_methods_supported:['S256']
};

test('Google preflight needs no credentials, never posts ledger data or starts OAuth, and rejects invalid metadata',async t=>{
  let mode='ready',calls=0;
  const {manage,server}=await setup(t,(url,opts)=>{
    calls++;
    assert.equal(url,'https://accounts.google.com/.well-known/openid-configuration');
    assert.equal(opts.body,undefined);assert.equal(opts.headers.authorization,undefined);
    if(mode==='offline')throw Error('unreachable');
    return Response.json(mode==='ready'?discovery:{});
  });
  assert.deepEqual(await manage('checkGoogle'),{reachable:true,verified:false});
  assert.equal((await manage('status')).configured,false);
  assert.equal(server.cloud.google.pending.size,0);
  assert.equal(server.cloud.db().prepare('SELECT COUNT(*) n FROM profiles').get().n,0);
  mode='offline';await assert.rejects(manage('checkGoogle'),/无法连接 Google/);
  mode='unexpected';await assert.rejects(manage('checkGoogle'),/响应异常/);
  assert.equal(calls,3);
});

test('Google cancellation, callback replay and missing app configuration leave the account unlinked',async t=>{
  const {base,manage,cookie}=await setup(t);
  await assert.rejects(manage('connect',{calendar:true}),/OAuth/);
  const client={clientID:'test.apps.googleusercontent.com',clientSecret:'test_only'};
  await assert.rejects(manage('connect',client),/至少选择/);
  const {url}=await manage('connect',{...client,calendar:true});
  const q=new URL(url).searchParams;
  assert.equal(q.get('redirect_uri'),base+'/api/cloud/callback');
  assert.equal(q.get('client_secret'),null);
  assert.doesNotMatch(q.get('scope'),/drive/);
  const path=base+'/api/cloud/callback?error=access_denied&state='+q.get('state');
  for(const msg of [/已取消/,/已过期/]){
    const res=await fetch(path,{headers:{cookie},redirect:'manual'});
    assert.equal(res.status,303);
    assert.equal(res.headers.get('location'),'/#settings?tab=integrations&section=apple');
    const status=await manage('status');
    assert.match(status.oauthError,msg);
    assert.ok(!status.email&&!status.pull&&!status.paired);
  }
});
