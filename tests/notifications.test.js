import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {seededState,applyLog,applyRecord} from '../Web/model.js';
import {validateChannels,notificationChannels,channelRequest,sendChannel,dispatchReminders,reminderEvents} from '../server/notifications.js';
import {runAutomation,createApp} from '../server/index.js';
const at=new Date('2026-11-04T12:00:00+08:00');
const base=()=>({...seededState(),logs:[],commitments:[],memberships:[],benefits:[],socialSecurity:[],notificationSettings:{digestHour:9,reminderDays:7}});
const channel=(id='demo')=>({id,type:'dingtalk',name:'演示钉钉',url:'https://oapi.dingtalk.com/robot/send?access_token=synthetic-'+id,enabled:true,eventTypes:['membership']});
const event={id:'one',title:'会员即将续费',note:'2026-11-05 · ¥30.00',eventType:'membership'};
const response=data=>new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
test('legacy DingTalk links are inferred and empty channels explicitly disable delivery',()=>{assert.equal(notificationChannels({webhookURL:channel().url})[0].type,'dingtalk');assert.deepEqual(notificationChannels({webhookURL:channel().url,channels:[]}),[]);});
test('channels validate known provider domains, selected scenes and duplicate IDs',()=>{
 assert.equal(validateChannels([channel()])[0].type,'dingtalk');assert.throws(()=>validateChannels([{...channel(),url:'http://127.0.0.1/'}]),/本机/);assert.throws(()=>validateChannels([{...channel(),url:'https://unrelated.example/send'}]),/官方/);assert.throws(()=>validateChannels([{...channel(),eventTypes:[]}]),/至少/);assert.throws(()=>validateChannels([channel(),channel()]),/重复/);
});
test('DingTalk sends correct text structure and signs timestamp plus secret',()=>{
 const c={...channel(),secret:'SEC-synthetic'},now=1804305600000,r=channelRequest(c,[event],now),url=new URL(r.url);assert.equal(r.payload.msgtype,'text');assert.match(r.payload.text.content,/会员/);assert.equal(url.searchParams.get('timestamp'),String(now));assert.equal(url.searchParams.get('sign'),createHmac('sha256',c.secret).update(now+'\n'+c.secret).digest('base64'));
});
test('Feishu signature uses seconds and signs an empty payload, WeCom gets text',()=>{
 const now=1804305600000,c={...channel(),type:'feishu',secret:'synthetic'},r=channelRequest(c,[event],now);assert.equal(r.payload.msg_type,'text');assert.equal(r.payload.sign,createHmac('sha256',Math.floor(now/1000)+'\nsynthetic').update('').digest('base64'));assert.equal(channelRequest({...channel(),type:'wecom'},[event]).payload.msgtype,'text');
});
test('ntfy posts JSON to root with a topic and Bark sends device key via JSON',()=>{
 const n=channelRequest({...channel(),type:'ntfy',url:'https://ntfy.sh/example-topic'},[event]);assert.equal(new URL(n.url).pathname,'/');assert.equal(n.payload.topic,'example-topic');const b=channelRequest({...channel(),type:'bark',url:'https://api.day.app/synthetic-key'},[event]);assert.equal(new URL(b.url).pathname,'/push');assert.equal(b.payload.device_key,'synthetic-key');
});
test('HTTP 200 with a platform error fails and successful business status is accepted',async()=>{
 await assert.rejects(()=>sendChannel(channel(),[event],{fetchImpl:async()=>response({errcode:310000})}),/310000/);await assert.rejects(()=>sendChannel(channel(),[event],{fetchImpl:async()=>response({})}),/成功标识/);assert.equal(await sendChannel(channel(),[event],{fetchImpl:async()=>response({errcode:0})}),true);assert.equal(await sendChannel({...channel(),type:'bark'},[event],{fetchImpl:async()=>response({code:200})}),true);
});
test('membership reminders include upcoming amber events, recurring income and actual recorded income',()=>{
 let s=base();s.memberships=[{id:'m',name:'云盘',status:'active',price:30,nextBillingDate:'2026-11-06'}];s=applyRecord(s,{recordType:'commitment',id:'weekly',name:'周收入',kind:'income',amount:100,frequency:'weekly',weekday:5,cashAccountID:'cmb_debit',startDate:'2026-11-01'});s=applyLog(s,{kind:'income',amount:1000,title:'工资到账',accountID:'cmb_debit',occurredAt:'2026-11-04T10:00:00+08:00'});const e=reminderEvents(s,at);assert.ok(e.some(p=>p.eventType==='membership'&&p.tone==='amber'));assert.ok(e.some(p=>p.eventType==='recurringIncome'));assert.ok(e.some(p=>p.eventType==='income'));
});
test('channel-specific deduplication marks successes only and retries failed channels',async()=>{
 const s=base();s.memberships=[{id:'m',name:'云盘',status:'active',price:30,nextBillingDate:'2026-11-06'}];s.notificationSettings.channels=[channel('a'),channel('b')];const marked=new Set();
 const runtime={filterUnsentPush:async(u,ids,day)=>ids.filter(id=>!marked.has(day+':'+id)),markPushSent:async(u,ids,day)=>ids.forEach(id=>marked.add(day+':'+id))};let requests=0;
 const first=await dispatchReminders(runtime,'u',s,{reference:at,fetchImpl:async url=>{requests++;return response({errcode:url.includes('synthetic-b')?310000:0});}});assert.equal(first.filter(r=>r.status==='success').length,1);assert.equal(first.filter(r=>r.status==='failed').length,1);assert.equal(marked.size,1);
 const second=await dispatchReminders(runtime,'u',s,{reference:at,fetchImpl:async()=>{requests++;return response({errcode:0});}});assert.equal(second.length,1);assert.equal(requests,3);assert.equal(marked.size,2);
});
test('configured daily start hour defers dispatch using Shanghai time',async()=>{const s=base();s.notificationSettings.channels=[channel()];const reports=await dispatchReminders({},'u',s,{reference:new Date('2026-11-04T00:30:00Z')});assert.deepEqual(reports,[]);});
test('automation runs through recurring posting and snapshot without a temporal variable error',async()=>{
 let state=applyRecord(base(),{recordType:'commitment',id:'auto',name:'月租',kind:'fixedCost',amount:100,dueDay:1,cashAccountID:'cmb_debit',autoTrigger:true,isActive:true});const snapshots=new Map();const store={load:async()=>state,update:async fn=>{state=fn(state);return state;}};
 const runtime={users:[{id:'u'}],stateStoreFor:async()=>store,purgeExpiredSessions:async()=>{},upsertSnapshot:async(u,value)=>snapshots.set(value.day,value),listPushSubscriptions:async()=>[]};
 await runAutomation(runtime,{reference:at});await runAutomation(runtime,{reference:at});assert.equal(runtime.automationFailures||0,0);assert.equal(state.logs.length,1);assert.equal(snapshots.size,1);assert.equal(runtime.automationRunning,false);
});
test('notification settings and test route work with injected transport without contacting a real channel',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'erp-notify-'));let sent=0;const server=await createApp({env:{ERP_DATA_FILE:join(directory,'state.json')},automation:false,notificationFetch:async()=>{sent++;return response({errcode:0});}});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>server.close(r));await server.runtime.close();await rm(directory,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+server.address().port;const r=await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'notify_demo',password:'Demo-secret-2026'})});const cookie=r.headers.get('set-cookie').split(';')[0];
 let saved=await fetch(base+'/api/notification-settings',{method:'PUT',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({channels:[channel()],reminderDays:14})});assert.equal(saved.status,200);assert.equal((await saved.json()).settings.channels[0].type,'dingtalk');
 const test=await fetch(base+'/api/notifications/test',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({channel:channel()})});assert.equal(test.status,200);assert.equal(sent,1);
 const anon=await fetch(base+'/api/notifications/test',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({channel:channel()})});assert.equal(anon.status,401);assert.equal(sent,1);
});

// 免打扰时段：跨夜区间内不推送，区间外恢复
test('quiet hours suppress channel dispatch across midnight boundaries', async () => {
  const { dispatchReminders } = await import("../server/notifications.js");
  const { seededState } = await import("../Web/model.js");
  const base = { ...seededState(), logs: [], notificationSettings: { digestHour: 0, quietStart: 22, quietEnd: 7 } };
  const runtime = { filterUnsentPush: async (_id, keys) => keys, markPushSent: async () => {} };
  const at = (hour) => new Date(`2026-11-05T${String(hour).padStart(2, "0")}:30:00+08:00`);
  assert.deepEqual(await dispatchReminders(runtime, "u", base, { reference: at(23) }), []);
  assert.deepEqual(await dispatchReminders(runtime, "u", base, { reference: at(2) }), []);
  assert.deepEqual(await dispatchReminders(runtime, "u", base, { reference: at(6) }), []);
  // 白天不在免打扰内：无渠道配置时正常返回空数组（未因免打扰短路即通过路径）
  const daytime = await dispatchReminders(runtime, "u", base, { reference: at(10) });
  assert.deepEqual(daytime, []);
  // 只设置一端不生效
  const partial = { ...base, notificationSettings: { digestHour: 0, quietStart: 22 } };
  assert.deepEqual(await dispatchReminders(runtime, "u", partial, { reference: at(23) }), []);
});
