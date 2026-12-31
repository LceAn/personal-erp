// 通知链路的缺口回归：免打扰、兴趣卡券、证件/药品自定义提前天数、后台推送。
// 全部使用注入的假发送器，不联系任何真实渠道。
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import vm from 'node:vm';
import {seededState,dataPrompts} from '../Web/model.js';
import {ATTENTION_TYPES,normalizeAttentionPolicy,attentionReminderGroups,attentionEvents} from '../Web/attention-model.js';
import {REMINDER_TYPES,notificationChannels,inQuietHours,quietAdjustedTime} from '../Web/reminder-options.js';
import {templates,templateGroups,formatReminder} from '../Web/message-templates.js';
import {dispatchAttention,attentionMessageParts} from '../server/attention-dispatch.js';
import {validateChannels} from '../server/notifications.js';
import {runAutomation} from '../server/index.js';

const ok=()=>new Response('{}',{status:200});
const hook=(eventTypes=Object.keys(REMINDER_TYPES))=>({id:'hook',type:'webhook',name:'合成渠道',url:'https://synthetic.example/a',enabled:true,eventTypes,typesRevision:2});
const ledger=(patch={},policy={},settings={})=>({...seededState(),accounts:[],logs:[],commitments:[],benefits:[],memberships:[],insurancePolicies:[],documents:[],medications:[],possessions:[],hobbies:[],trips:[],...patch,
  notificationSettings:{channels:[hook()],...settings,attention:normalizeAttentionPolicy({enabled:true,monthly:false,weekly:false,enabledAt:'2026-01-01T00:00:00Z',...policy})}});
const memory=initial=>{let state=structuredClone(initial),queue=Promise.resolve();return {load:async()=>structuredClone(state),update(fn){const op=queue.then(async()=>{state=await fn(structuredClone(state));return structuredClone(state);});queue=op.catch(()=>{});return op;}};};
const collect=()=>{const sent=[];return {sent,run:(store,time)=>dispatchAttention({},'u',store,{reference:new Date(time+'+08:00'),fetchImpl:async(_,o)=>{sent.push(...JSON.parse(o.body).prompts);return ok();}})};};
const member={id:'m',name:'合成会员',status:'active',autoRenew:true,price:30,nextBillingDate:'2026-06-03'};

test('every attention type can be selected on a channel and has its own message template',()=>{
  const grouped=new Set(templateGroups.flatMap(([,types])=>types));
  for(const type of Object.keys(ATTENTION_TYPES)){
    assert.ok(Object.hasOwn(REMINDER_TYPES,type),type+' 缺少渠道选项');
    assert.ok(Object.hasOwn(templates,type)&&grouped.has(type),type+' 缺少推送模板');
  }
});
test('hobby card expiry reaches channels, including ones saved before the type existed',async()=>{
  const old=Object.keys(REMINDER_TYPES).filter(t=>t!=='hobbyCard');
  const {typesRevision,...legacy}=hook(old);
  assert.ok(notificationChannels({channels:[legacy]})[0].eventTypes.includes('hobbyCard'),'原先全选的渠道应自动包含新类型');
  assert.ok(!notificationChannels({channels:[{...legacy,eventTypes:['membership']}]})[0].eventTypes.includes('hobbyCard'),'只选了部分类型的渠道不应被扩大');
  const saved=validateChannels([hook(old)])[0];
  assert.ok(!notificationChannels({channels:[saved]})[0].eventTypes.includes('hobbyCard'),'重新保存时主动取消的类型不应被加回');
  const state=ledger({hobbies:[{id:'swim',name:'游泳',status:'active',passes:[],accessCards:[{id:'c',name:'次卡',expiresAt:'2026-06-03'}]}]});
  if(!attentionEvents(state,{from:'2026-06-01',to:'2026-06-05',reference:new Date('2026-06-01T09:30:00+08:00')}).some(e=>e.eventType==='hobbyCard'))state.hobbies[0].passes=[{id:'c',name:'次卡',expiresAt:'2026-06-03',status:'active'}];
  state.notificationSettings.channels=[legacy];
  const box=collect();await box.run(memory(state),'2026-06-01T09:30:00');
  assert.deepEqual(box.sent.map(e=>e.type),['hobbyCard']);
});
test('quiet hours hold plan reminders and release them the same day',async()=>{
  const store=memory(ledger({memberships:[member]},{time:'06:00'},{quietStart:22,quietEnd:8})),box=collect();
  await box.run(store,'2026-06-01T06:05:00');assert.equal(box.sent.length,0,'免打扰时段内不应外发');
  await box.run(store,'2026-06-01T08:02:00');assert.equal(box.sent.length,1,'结束后应补发');
  await box.run(store,'2026-06-01T09:00:00');assert.equal(box.sent.length,1,'不应重复');
});
test('a reminder planned inside overnight quiet hours moves earlier instead of being lost',async()=>{
  const settings={quietStart:22,quietEnd:7};
  assert.equal(quietAdjustedTime('23:30',settings),'21:00');
  assert.equal(quietAdjustedTime('06:15',settings),'07:00');
  assert.equal(quietAdjustedTime('09:00',settings),'09:00');
  assert.equal(quietAdjustedTime('13:10',{quietStart:12,quietEnd:14}),'14:00');
  assert.equal(quietAdjustedTime('00:10',{quietStart:0,quietEnd:8}),'08:00');
  assert.equal(quietAdjustedTime('23:30',{quietStart:22}),'23:30','只填一端不生效');
  const store=memory(ledger({memberships:[member]},{time:'23:30'},settings)),box=collect();
  await box.run(store,'2026-06-01T21:05:00');assert.equal(box.sent.length,1);
  await box.run(store,'2026-06-01T23:35:00');assert.equal(box.sent.length,1);
});
test('income recorded during overnight quiet hours is announced once after they end',async()=>{
  const log={id:'in',kind:'income',title:'合成收入',category:'收入',tags:[],occurredAt:'2026-06-01T23:10:00+08:00',entries:[{id:'e',accountID:'cash',monetaryDelta:500,note:''}]};
  const store=memory(ledger({accounts:[{id:'cash',name:'现金',kind:'cash',openingBalance:0,currency:'人民币'}],logs:[log]},{event:false},{quietStart:22,quietEnd:7})),box=collect();
  await box.run(store,'2026-06-01T23:15:00');assert.equal(box.sent.length,0);
  await box.run(store,'2026-06-02T09:05:00');assert.equal(box.sent.length,1);
  await box.run(store,'2026-06-02T10:05:00');assert.equal(box.sent.length,1);
});
test('documents and medications honour their own advance days in addition to the shared lead time',async()=>{
  const store=memory(ledger({documents:[{id:'p',title:'护照',docType:'passport',expiresAt:'2026-09-01',remindBefore:90}],medications:[{id:'d',title:'合成药品',status:'active',expiresAt:'2026-07-02',remindBefore:30}]})),box=collect();
  await box.run(store,'2026-06-02T09:05:00');assert.deepEqual(box.sent.map(e=>e.type),['medication']);
  await box.run(store,'2026-06-03T09:05:00');assert.deepEqual(box.sent.map(e=>e.type),['medication','document']);
  await box.run(store,'2026-06-04T09:05:00');assert.equal(box.sent.length,2,'提前提醒只发一次');
  await box.run(store,'2026-08-30T09:05:00');assert.equal(box.sent.length,3,'统一提前量仍然生效');
});
test('failed early document reminders can still retry after midnight',async()=>{
  const store=memory(ledger({documents:[{id:'p',title:'护照',docType:'passport',expiresAt:'2026-09-01',remindBefore:90}]},{time:'23:50'}));let calls=0;
  const run=(time,status)=>dispatchAttention({},'u',store,{reference:new Date(time+'+08:00'),fetchImpl:async()=>{calls++;return new Response('{}',{status});}});
  await run('2026-06-03T23:55:00',500);await run('2026-06-04T00:05:00',200);assert.equal(calls,2);
});
test('reminder text states how many days remain and never prints NaN',()=>{
  const message=formatReminder([{id:'a',eventType:'document',title:'护照',day:'2026-09-01',amount:null,note:'证件有效期'}],{today:'2026-06-03'});
  assert.match(message.text,/还有 90 天/);
  const [part]=attentionMessageParts([{id:'a',eventType:'document',title:'护照',day:'2026-09-01',note:'证件有效期'}],'提醒');
  assert.doesNotMatch(part[0].note,/NaN|undefined/);
});
test('reading channels never mutates the ledger',()=>{
  const {typesRevision,...legacy}=hook(Object.keys(REMINDER_TYPES).filter(t=>t!=='hobbyCard')),settings={channels:[legacy]},before=structuredClone(settings);
  notificationChannels(settings);assert.deepEqual(settings,before);
  assert.equal(inQuietHours({quietStart:22,quietEnd:7},new Date('2026-06-01T23:00:00+08:00')),true);
  assert.equal(inQuietHours({quietStart:22,quietEnd:7},new Date('2026-06-01T12:00:00+08:00')),false);
  assert.equal(attentionReminderGroups(ledger({},{enabled:false})).length,0);
});
test('an overdue renewal is not described as upcoming',()=>{
  const at=new Date('2026-06-10T12:00:00+08:00'),title=day=>dataPrompts({...ledger(),memberships:[{...member,nextBillingDate:day}]},at).find(p=>p.id.startsWith('membership-renew'))?.title;
  assert.equal(title('2026-06-03'),'合成会员续费待核对');assert.equal(title('2026-06-12'),'合成会员即将续费');
});
test('legacy browser push waits for the daily start hour and respects quiet hours',async()=>{
  const state={...ledger({memberships:[member]}),notificationSettings:{channels:[],digestHour:9,quietStart:12,quietEnd:14}};let looked=0;
  const runtime={users:[{id:'u'}],lastAccountSyncAt:Date.now()+3600000,stateStoreFor:async()=>memory(state),upsertSnapshot:async()=>{},listPushSubscriptions:async()=>{looked++;return [];}};
  const run=async time=>{looked=0;await runAutomation(runtime,{reference:new Date('2026-06-01T'+time+'+08:00'),fetchImpl:async()=>{throw Error('must not send');}});assert.equal(runtime.automationFailures||0,0);return looked;};
  assert.equal(await run('00:05:00'),0,'零点后不应推送');
  assert.equal(await run('12:30:00'),0,'免打扰内不应推送');
  assert.equal(await run('09:05:00'),1);
});
test('clicking a notification reuses the open page and only accepts in-app routes',async()=>{
  const code=await readFile(new URL('../Web/service-worker.js',import.meta.url),'utf8'),handlers={},scope='https://erp.example/';
  const click=async(hash,open)=>{const calls=[];const client={url:scope+'#dashboard',postMessage:m=>calls.push(['message',m.hash]),focus:async()=>calls.push(['focus'])};
    const self={addEventListener:(name,fn)=>{handlers[name]=fn;},registration:{scope},clients:{matchAll:async()=>open?[client]:[],openWindow:async url=>calls.push(['open',url])}};
    vm.runInNewContext(code,{self,caches:{},URL,Promise,fetch:()=>{}});let done;handlers.notificationclick({notification:{close(){},data:{hash}},waitUntil:p=>{done=p;}});await done;return calls;};
  assert.deepEqual(await click('#notifications',true),[['message','#notifications'],['focus']]);
  assert.deepEqual(await click('#notifications',false),[['open','./#notifications']]);
  assert.deepEqual(await click('https://evil.example/',false),[['open','./#notifications']]);
});

test('shell caches only versioned local files, restores its entry offline and preserves other app caches',async()=>{
  const code=await readFile(new URL('../Web/service-worker.js',import.meta.url),'utf8');
  const scope='https://erp.example/app/',handlers={},removed=[],manifest=[],reads=[];
  let online=true,fetched=0;
  const self={
    addEventListener:(name,fn)=>{handlers[name]=fn;},registration:{scope},skipWaiting(){},
    clients:{claim:async()=>{},matchAll:async()=>[]}
  };
  const caches={
    keys:async()=>['personal-erp-shell-old','other-site','personal-erp-attachments',manifest[0].name],
    delete:key=>removed.push(key),
    open:async name=>({addAll:files=>manifest.push({name,files:[...files]})}),
    match:async (req,options)=>{
      const url=typeof req==='string'?req:req.url;
      reads.push([url,options.cacheName]);
      return 'cache:'+url;
    }
  };
  vm.runInNewContext(code,{self,caches,URL,Promise,Response,fetch:async()=>{fetched++;if(!online)throw new Error('offline');return 'online';}});
  for(const name of ['install','activate']){
    let ready;handlers[name]({waitUntil:promise=>{ready=promise;}});await ready;
  }
  assert.deepEqual(removed,['personal-erp-shell-old']);
  const {name,files}=manifest[0];
  const asset=new URL(files.find(x=>x.startsWith('./app.js?v=')),scope).href;
  const read=(url,mode='cors',method='GET',headers={})=>{
    let result;
    handlers.fetch({request:{url,mode,method,headers:new Headers(headers)},respondWith:p=>result=p});
    return result;
  };
  assert.equal(await read(asset),'cache:'+asset);
  assert.equal(fetched,0);
  assert.deepEqual(reads,[[asset,name]]);
  for(const url of [scope+'api/state',scope+'uploads/avatar.png',scope+'app.js?v=other',asset.replace('erp.example','other.example'),scope+'index.html']){
    assert.equal(read(url),undefined);
  }
  assert.equal(read(asset,'cors','POST'),undefined);
  assert.equal(read(asset,'cors','GET',{range:'bytes=0-4'}),undefined);
  assert.equal(await read(scope,'navigate'),'online');
  online=false;
  assert.equal(await read(scope+'?home=1','navigate'),'cache:'+scope+'index.html');
  assert.equal(await read(scope+'index.html','navigate'),'cache:'+scope+'index.html');
  assert.equal(fetched,3);
});
