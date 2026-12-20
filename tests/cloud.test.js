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
  let scope,uploads=0,downloads=0;
  const {manage,cookie,base,server,dir}=await setup(t,async(url,options)=>{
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
  assert.equal((await manage('calendar')).events[0].name,'test');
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
