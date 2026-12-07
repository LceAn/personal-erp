import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {seededState} from '../Web/model.js';import {normalizeAttentionPolicy} from '../Web/attention-model.js';import {dispatchAttention} from '../server/attention-dispatch.js';import {createApp} from '../server/index.js';
const at=new Date('2026-06-01T09:30:00+08:00');
const channel=(id='a')=>({id,type:'webhook',name:'合成渠道 '+id,url:'https://synthetic.example/'+id,enabled:true,eventTypes:['membership']});
const fixture=(patch={})=>({...seededState(),accounts:[],logs:[],commitments:[],benefits:[],insurancePolicies:[],documents:[],trips:[],memberships:[{id:'m',name:'合成会员',status:'active',autoRenew:true,price:30,nextBillingDate:'2026-06-03'}],notificationSettings:{channels:[channel()],attention:normalizeAttentionPolicy({enabled:true,enabledAt:'2026-05-01T00:00:00Z',...patch})}});
const memory=initial=>{let state=structuredClone(initial),queue=Promise.resolve();return {load:async()=>structuredClone(state),update(fn){const op=queue.then(async()=>{state=await fn(structuredClone(state));return structuredClone(state);});queue=op.catch(()=>{});return op;}};};const ok=()=>new Response('{}',{status:200});
test('month/week/event coincide: one message, durable independent receipts, no repeat on a later day',async()=>{const store=memory(fixture()),bodies=[];const send=async(url,options)=>{bodies.push(JSON.parse(options.body));return ok();};await dispatchAttention({},'u',store,{reference:at,fetchImpl:send});assert.equal(bodies.length,1);assert.equal(bodies[0].prompts.length,1);let state=await store.load();assert.equal(Object.keys(state.notificationSettings.attentionDelivery.receipts).length,3);await dispatchAttention({},'u',store,{reference:new Date('2026-06-02T09:30:00+08:00'),fetchImpl:send});assert.equal(bodies.length,1);});
test('concurrent workers claim the same envelope once',async()=>{const store=memory(fixture());let calls=0;const send=async()=>{calls++;await new Promise(r=>setTimeout(r,10));return ok();};await Promise.all([dispatchAttention({},'u',store,{reference:at,fetchImpl:send}),dispatchAttention({},'u',store,{reference:at,fetchImpl:send})]);assert.equal(calls,1);});
test('channel A success does not suppress failed channel B, and failure observes retry backoff',async()=>{const s=fixture();s.notificationSettings.channels=[channel('a'),channel('b')];const store=memory(s),accepted=[];let fail=true,calls=0;const send=async url=>{calls++;if(url.endsWith('/b')&&fail)return new Response('{}',{status:500});accepted.push(url);return ok();};const reports=await dispatchAttention({},'u',store,{reference:at,fetchImpl:send});assert.equal(reports.filter(r=>r.status==='failed').length,1);await dispatchAttention({},'u',store,{reference:new Date(at.getTime()+10000),fetchImpl:send});assert.equal(calls,2);fail=false;await dispatchAttention({},'u',store,{reference:new Date(at.getTime()+120000),fetchImpl:send});assert.equal(calls,3);assert.equal(accepted.filter(u=>u.endsWith('/a')).length,1);assert.equal(accepted.filter(u=>u.endsWith('/b')).length,1);});
test('long digests retain all events across partial failure without repeating accepted parts',async()=>{const s=fixture({weekly:false,event:false});s.memberships=Array.from({length:35},(_,i)=>({id:'m'+i,name:'会员_'+i+'_'+ '合成长名称'.repeat(8),status:'active',autoRenew:true,price:10,nextBillingDate:'2026-06-20'}));const store=memory(s);let calls=0,failSecond=true;const accepted=[];const send=async(url,options)=>{calls++;const payload=JSON.parse(options.body);if(calls===2&&failSecond)return new Response('{}',{status:500});accepted.push(...payload.prompts.map(p=>p.id));return ok();};await dispatchAttention({},'u',store,{reference:at,fetchImpl:send});assert.ok(accepted.length>0&&accepted.length<35);assert.equal(Object.keys((await store.load()).notificationSettings.attentionDelivery.receipts||{}).length,0);failSecond=false;await dispatchAttention({},'u',store,{reference:new Date(at.getTime()+120000),fetchImpl:send});assert.equal(accepted.length,35);assert.equal(new Set(accepted).size,35);assert.equal(Object.keys((await store.load()).notificationSettings.attentionDelivery.receipts).length,1);});
test('resolved item is removed before retry and does not produce a stale renewal message',async()=>{const store=memory(fixture());let calls=0;await dispatchAttention({},'u',store,{reference:at,fetchImpl:async()=>{calls++;return new Response('{}',{status:500});}});await store.update(s=>({...s,memberships:[]}));await dispatchAttention({},'u',store,{reference:new Date(at.getTime()+120000),fetchImpl:async()=>{calls++;return ok();}});assert.equal(calls,1);});
test('failed event milestone may retry across midnight for at most its recovery window',async()=>{const store=memory(fixture({monthly:false,weekly:false,time:'00:00'}));let calls=0;await dispatchAttention({},'u',store,{reference:new Date('2026-06-01T23:58:00+08:00'),fetchImpl:async()=>{calls++;return new Response('{}',{status:500});}});await dispatchAttention({},'u',store,{reference:new Date('2026-06-02T00:01:00+08:00'),fetchImpl:async()=>{calls++;return ok();}});assert.equal(calls,2);});
test('explicitly disabling plan notifications does not silently fall back to legacy dispatch',async()=>{const s=fixture({enabled:false}),store=memory(s);assert.deepEqual(await dispatchAttention({},'u',store,{reference:at,fetchImpl:async()=>{throw Error('must not send');}}),[]);});
test('attention API, preview, partial settings and per-user isolation use real isolated HTTP without sending',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'erp-attention-api-'));let sent=0;const server=await createApp({env:{ERP_DATA_FILE:join(directory,'state.json')},automation:false,notificationFetch:async()=>{sent++;return ok();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>server.close(r));await server.runtime.close();await rm(directory,{recursive:true,force:true});});const base='http://127.0.0.1:'+server.address().port;
 const register=async username=>{const r=await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username,password:'Synthetic-attention-2026'})});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];};const cookie=await register('attention_a');const headers={cookie,'content-type':'application/json'};
 let r=await fetch(base+'/api/notification-settings',{method:'PUT',headers,body:JSON.stringify({pushEnabled:true,digestHour:21})});assert.equal(r.status,200);
 r=await fetch(base+'/api/notification-settings',{method:'PUT',headers,body:JSON.stringify({attention:{enabled:true,time:'10:00',leadDays:3}})});const settings=(await r.json()).settings;assert.equal(settings.pushEnabled,true);assert.equal(settings.digestHour,21);assert.equal(settings.attention.leadDays,3);
 r=await fetch(base+'/api/notifications/preview',{method:'POST',headers,body:'{}'});assert.equal(r.status,200);assert.equal((await r.json()).sent,false);assert.equal(sent,0);
 r=await fetch(base+'/api/attention?period=month&day=2026-02-30',{headers});assert.equal(r.status,422);
 const other=await register('attention_b');r=await fetch(base+'/api/state',{headers:{cookie:other}});assert.equal((await r.json()).notificationSettings.attention,undefined);
});

test('DingTalk sends payday at its own morning time, with no financial mutation or repeated reminder',async()=>{
 const initial=fixture({monthly:false,weekly:false,event:true,dueDay:true,leadDays:2,time:'09:00',
  categories:['payday','loanRepayment','repayment'],payday:{day:8,time:'08:30'}});
 initial.commitments=[{id:'mortgage',name:'示例房贷',kind:'debtService',monthlyPayment:2441.17,dueDay:15,startDate:'2020-10-26',isActive:true}];
 initial.notificationSettings.channels=[{id:'private',type:'dingtalk-direct',name:'测试钉钉',enabled:true,eventTypes:['payday','loanRepayment','repayment']}];
 const store=memory(initial),sent=[];
 const run=time=>dispatchAttention({},'owner',store,{reference:new Date(time+'+08:00'),dingtalk:{send:async(owner,items)=>{
  assert.equal(owner,'owner');sent.push(...items);return 'receipt';
 }}});
 await run('2026-06-06T09:30:00');
 await run('2026-06-08T08:29:59');
 assert.equal(sent.length,0);
 await run('2026-06-08T08:30:00');
 await run('2026-06-08T09:30:00');
 assert.deepEqual(sent.map(e=>e.eventType),['payday']);
 assert.equal(sent[0].amount,null);
 await run('2026-06-13T09:30:00');
 await store.update(s=>({...s,logs:[{kind:'commitmentTrigger',entries:[],commitmentID:'mortgage',occurredAt:'2026-06-15T08:00:00+08:00'}]}));
 await run('2026-06-15T09:30:00');
 assert.deepEqual(sent.map(e=>[e.eventType,e.amount]),[['payday',null],['loanRepayment',2441.17]]);
});

test('DingTalk OpenAPI privately targets only the bound user and checks delivery receipt',async()=>{
 const {createDingTalkSender}=await import('../server/dingtalk-notifications.js');
 const calls=[];
 let invalid=false;
 const send=createDingTalkSender({clientId:'fixture-app',clientSecret:'fixture-secret',staffId:'fixture-staff'},async(url,request)=>{
  calls.push([url,request]);
  if(url.endsWith('/accessToken'))return Response.json({accessToken:'fixture-token',expireIn:7200});
  return Response.json({processQueryKey:'fixture-receipt',invalidStaffIdList:invalid?['fixture-staff']:[]});
 });
 assert.equal(await send('test'), 'fixture-receipt');
 invalid=true;
 await assert.rejects(send('test'), /未接受/);
 assert.deepEqual(calls.map(([url])=>new URL(url).pathname),['/v1.0/oauth2/accessToken','/v1.0/robot/oToMessages/batchSend','/v1.0/robot/oToMessages/batchSend']);
 const last=calls[2][1];
 assert.equal(last.headers['x-acs-dingtalk-access-token'],'fixture-token');
 assert.deepEqual(JSON.parse(last.body),{robotCode:'fixture-app',userIds:['fixture-staff'],msgKey:'sampleText',msgParam:'{"content":"test"}'});
});
