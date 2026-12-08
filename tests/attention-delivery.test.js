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
 const patch=messageTemplates=>fetch(base+'/api/notification-settings',{method:'PUT',headers,body:JSON.stringify({messageTemplates})});
 const payday={title:'工资核对',body:'{日期} 请查流水'};
 assert.equal((await patch({payday})).status,200);
 assert.equal((await patch({payday:{title:'工资',body:'{金额}'}})).status,422);
 assert.equal((await patch({bad:payday})).status,422);
 const next=(await (await patch({week:{title:'周报',body:'共 {数量} 项'}})).json()).settings;
 assert.deepEqual(next.messageTemplates.payday,payday);
 assert.equal(next.attention.leadDays,3);
 const other=await register('attention_b');r=await fetch(base+'/api/state',{headers:{cookie:other}});const isolated=(await r.json()).notificationSettings;
 assert.equal(isolated.attention,undefined);
 assert.equal(isolated.messageTemplates,undefined);
 const restored=(await (await patch({payday:null})).json()).settings.messageTemplates;
 assert.equal(restored.payday,undefined);
 assert.equal(restored.week.title,'周报');
 assert.equal(sent,0);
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

test('scheduled private payroll reminder uses one Markdown title, accurate date and no invented income',async t=>{
 const {writeFile}=await import('node:fs/promises');
 const {loadDingTalkNotifications}=await import('../server/dingtalk-notifications.js');
 const directory=await mkdtemp(join(tmpdir(),'erp-reminder-markdown-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const file=join(directory,'binding.json'),calls=[];
 await writeFile(file,JSON.stringify({clientId:'fixture',clientSecret:'fixture-secret',owner:'u',connection:'conn',staffId:'staff'}));
 const dingtalk=await loadDingTalkNotifications(file,{owner:async id=>id,list:async()=>[
  {channel:'dingtalk',id:'conn',senderId:'staff',expiresAt:'2099-01-01T00:00:00Z'}
 ]},async(url,request)=>{
  if(url.endsWith('/accessToken'))return Response.json({accessToken:'fixture-token',expireIn:7200});
  calls.push(JSON.parse(request.body));
  return Response.json({processQueryKey:'fixture-receipt'});
 });
 const state=fixture({monthly:false,weekly:false,categories:['payday'],payday:{day:8,time:'08:30'}});
 state.notificationSettings.channels=[{id:'private',type:'dingtalk-direct',enabled:true,eventTypes:['payday']}];
 const reference=new Date('2026-12-08T08:30:00+08:00');
 const store=memory(state);
 const [report]=await dispatchAttention({},'u',store,{reference,dingtalk});
 assert.equal(report.messageTitle,'💰 发薪日提醒');
 assert.doesNotMatch(JSON.stringify(report),/工资卡流水/);
 await dispatchAttention({},'u',store,{reference,dingtalk});
 assert.equal(calls.length,1);
 assert.equal(calls[0].msgKey,'sampleMarkdown');
 const {title,text}=JSON.parse(calls[0].msgParam);
 assert.equal(title,'💰 发薪日提醒');
 assert.equal(text.split(title).length,2);
 assert.match(text,/今天 · 12月8日 · 周二/);
 assert.match(text,/到账待核对/);
 assert.doesNotMatch(text,/已到账|Personal ERP|【|¥|￥/);
 state.notificationSettings.messageTemplates={payday:{title:'工资卡核对',body:'{日期}，查看银行流水。'}};
 await dispatchAttention({},'u',memory(state),{reference,dingtalk});
 const custom=JSON.parse(calls[1].msgParam);
 assert.equal(custom.title,'💰 工资卡核对');
 assert.match(custom.text,/12月8日，查看银行流水。/);
});

test('channel formats preserve signatures, plain text and event boundaries under long custom digests',async()=>{
 const {reminderBatch,formatReminder,templates,templateGroups}=await import('../Web/message-templates.js');
 const {channelRequest}=await import('../server/notifications.js');
 assert.deepEqual(templateGroups.flatMap(g=>g[1]).sort(),Object.keys(templates).sort());
 const options={today:'2026-12-08',kind:'month',keyword:'家底册',saved:{month:{title:'本月安排',body:'这条有 {数量} 项'}}};
 const events=Array.from({length:30},(_,id)=>({id,eventType:'membership',title:'云服务 **<tag>**',day:'2026-12-09',amount:18,note:'示例'.repeat(60)}));
 const ids=[];
 while(ids.length<events.length){
  const {rows,message}=reminderBatch(events.slice(ids.length),options);
  assert.ok(Buffer.byteLength(message.markdown)<=1750);
  assert.ok(message.markdown.includes('这条有 '+rows.length+' 项'));
  assert.ok(!message.markdown.includes('<tag>'));
  ids.push(...rows.map(e=>e.id));
 }
 assert.deepEqual(ids,events.map(e=>e.id));
 const message=formatReminder(events.slice(0,1),options);
 const signed=channelRequest({type:'dingtalk',url:'https://oapi.dingtalk.com/robot/send',secret:'test'},events,1234,message);
 assert.ok(new URL(signed.url).searchParams.get('sign'));
 assert.equal(signed.payload.markdown.text,message.markdown);
 assert.equal(channelRequest({type:'wecom',url:'https://example.org'},events,1234,message).payload.text.content,message.text);
 assert.equal(channelRequest({type:'feishu',url:'https://example.org'},events,1234,message).payload.content.text,message.text);
 assert.doesNotMatch(formatReminder([{eventType:'repayment',title:'银行',note:'待还 USD 50'}]).text,/待出账确认/);
});

import {paydayBreakdown,comparePayday} from '../Web/payday.js';
import {formatReminder} from '../Web/message-templates.js';

function payrollFixture(){
 const s=fixture({monthly:false,weekly:false,event:false,categories:['payday'],payday:{day:8,time:'08:30'}});
 s.accounts=[{id:'bank',kind:'cash',currency:'CNY'}];
 s.payrollStatements=Array.from({length:11},(_,i)=>{
   const incomeTax=i<7?150:i===7?430:500;
   return {month:'2026-'+String(i+1).padStart(2,'0'),employer:'测试公司',grossSalary:12000,personalSocial:1000,providentFund:1000,otherDeductions:0,
     incomeTax,netCash:10000-incomeTax,taxStatus:'estimated',netStatus:'estimated'};
 });
 s.socialSecurity=s.payrollStatements.map(r=>({month:r.month,employer:r.employer,providentFundEmployee:1000,providentFundEmployer:600,status:'draft'}));
 return s;
}
const payDate=new Date('2026-12-08T08:30:00+08:00');
test('payday rolls forward stable salary, resets annual withholding and keeps employer payments separate',()=>{
 const s=payrollFixture(),original=structuredClone(s);
 const p=paydayBreakdown(s,'2026-12',payDate);
 assert.equal(p.net,9500);assert.equal(p.tax,500);assert.equal(p.personal,2000);
 assert.equal(p.companyFund,600);assert.equal(p.fundTotal,1600);assert.equal(p.companyTotal,null);
 assert.equal(p.cash,null);assert.equal(p.actual,false);
 assert.equal(paydayBreakdown(s,'2027-01',payDate).net,9850);
 assert.equal(paydayBreakdown(s,'2027-08',payDate).tax,430);
 assert.deepEqual(s,original);
 s.payrollStatements[2].incomeTax=90;
 assert.equal(paydayBreakdown(s,'2026-12',payDate).net,null);
 s.payrollStatements[2].incomeTax=150;
 s.payrollStatements[10].grossSalary=14500;
 assert.equal(paydayBreakdown(s,'2026-12',payDate).net,null);
});
test('payday uses current payslip and real salary cash, excludes bonuses, future entries, and prior synthetic deposits',()=>{
 const s=payrollFixture();
 const log=(id,amount,tags=[],category='工资',day='08')=>({id,kind:'income',category,tags,occurredAt:'2026-12-'+day+'T08:00:00+08:00',entries:[{accountID:'bank',monetaryDelta:amount}]});
 s.logs=[log('estimated',9500,['salary-estimate']),log('bonus',200,[],'奖金'),log('later',1300,[],'工资','12')];
 assert.equal(paydayBreakdown(s,'2026-12',payDate).cash,null);
 s.logs.push(log('real',9600.01));
 s.payrollStatements.push({...s.payrollStatements[10],month:'2026-12',netCash:9600,incomeTax:400,netStatus:'recorded',taxStatus:'withheld'});
 const p=paydayBreakdown(s,'2026-12',payDate);
 assert.ok(p.actual);assert.equal(p.net,9600);assert.equal(p.taxLabel,'已扣个税');assert.equal(p.difference,.01);
 assert.equal(comparePayday(p.cash,p.net),'多到账 ¥0.01');
 assert.equal(comparePayday(9599.99,p.net),'少到账 ¥0.01');
 const event={eventType:'payday',day:'2026-12-08'};
 const msg=formatReminder([event],{payroll:p});
 assert.match(msg.markdown,/工资单实发　¥9,600.00/);assert.match(msg.text,/多到账 ¥0.01/);
 assert.doesNotMatch(formatReminder([{...event,day:'2027-01-08'}],{payroll:p}).text,/9,600/);
 s.payrollStatements.at(-1).incomeTax=0;
 s.payrollStatements.at(-1).taxStatus='paid';
 const mismatch=paydayBreakdown(s,'2026-12',payDate);
 assert.equal(mismatch.tax,0);assert.equal(mismatch.taxLabel,'已缴个税');assert.equal(mismatch.equationDifference,-400);
 s.payrollStatements.push({month:'2026-12',employer:'另一单位',grossSalary:200});
 assert.equal(paydayBreakdown(s,'2026-12',payDate).net,null);
});
test('salary details reach the bound private chat only and remain absent from events, delivery history, group and lock screen',async()=>{
 const s=payrollFixture();
 s.notificationSettings.channels=[{id:'dm',type:'dingtalk-direct',enabled:true},{id:'group',type:'dingtalk',enabled:true,url:'https://oapi.dingtalk.com/robot/send'},channel('hook')].map(c=>({...c,eventTypes:['payday']}));
 s.notificationSettings.pushEnabled=true;
 s.notificationSettings.messageTemplates={payday:{title:'工资核对',body:'到卡 {到卡金额}，个税 {个税}，五险一金 {个人五险一金}'}};
 const store=memory(s),external=[],messages=[];
 const run=()=>dispatchAttention({listPushSubscriptions:async()=>[{endpoint:'fixture'}]},'u',store,{
  reference:payDate,dingtalk:{send:async(owner,rows,message)=>{external.push(rows);messages.push(message);}},
  fetchImpl:async(url,options)=>{external.push(JSON.parse(options.body));return Response.json({errcode:0});},
  browserDeliver:async(...args)=>{external.push(args);}
 });
 const reports=await run();await run();
 assert.equal(messages.length,1);assert.equal(reports.length,4);assert.ok(reports.every(r=>r.status==='success'));
 assert.match(messages[0].markdown,/预计到卡　¥9,500.00/);
 assert.match(messages[0].text,/到卡 ¥9,500.00，个税 ¥500.00，五险一金 ¥2,000.00/);
 assert.match(messages[0].text,/单位公积金  约 ¥600.00/);
 assert.doesNotMatch(JSON.stringify([external,reports,(await store.load()).notificationSettings.attentionDelivery]),/¥|9,500|9500|12,000/);
 assert.deepEqual((await store.load()).logs,[]);
});

import {autoConfirmMonthly,confirmMonthly,reviewFor,reviewQueue,saveMonthlyPlan,saveReviewedRecord,suggestedReview} from '../Web/monthly-review.js';
const reviewPlan={enabled:true,day:8,time:'08:30',delayDays:3,accountID:'bank',employer:'测试公司',grossSalary:12000,personalSocial:1000,providentFund:1000,otherDeductions:0,extraDeduction:0};
function monthlyFixture(patch={}){
 const s=payrollFixture();
 for(const r of s.socialSecurity)Object.assign(r,{pensionEmployee:800,medicalEmployee:150,unemploymentEmployee:50});
 return saveMonthlyPlan(s,{...reviewPlan,...patch},payDate);
}
const dueTime=new Date('2026-12-11T08:30:00+08:00');
test('monthly salary and security confirmations recur independently, run once, keep missing fields and reset annual withholding',()=>{
 const s=monthlyFixture();
 assert.equal(reviewQueue(s,new Date(payDate-1)).length,0);
 const pending=reviewQueue(s,payDate);
 assert.deepEqual(pending.map(p=>[p.kind,p.amount]),[['salary',9500],['security',2600]]);
 assert.equal(pending[1].partial,true);
 assert.equal(autoConfirmMonthly(s,new Date(dueTime-1)),s);
 const confirmed=autoConfirmMonthly(s,dueTime);
 assert.equal(confirmed.logs.length,1);
 assert.equal(confirmed.logs[0].entries[0].monetaryDelta,9500);
 assert.ok(confirmed.logs[0].tags.includes('salary-estimate'));
 assert.equal(confirmed.payrollStatements.at(-1).linkedLogID,confirmed.logs[0].id);
 assert.equal(confirmed.payrollStatements.at(-1).taxStatus,'estimated');
 assert.equal(confirmed.socialSecurity.at(-1).status,'confirmed');
 assert.equal(confirmed.socialSecurity.at(-1).pensionEmployer,null);
 assert.equal(confirmed.socialSecurity.at(-1).paidAt,undefined);
 assert.equal(autoConfirmMonthly(confirmed,dueTime),confirmed);
 assert.deepEqual(reviewQueue(confirmed,dueTime),[]);
 assert.throws(()=>confirmMonthly(confirmed,pending[0],dueTime),e=>e.statusCode===409);
 assert.equal(s.logs.length,0);
 let next=confirmed;
 for(let i=1;i<=12;i++){
  const date=new Date(Date.UTC(2027,i-1,11,0,30));
  assert.equal(reviewQueue(next,date).length,2);
  next=autoConfirmMonthly(next,date);assert.equal(next.logs.length,i+1);
  assert.equal(next.payrollStatements.at(-1).incomeTax,i<8?150:i===8?430:500);
  assert.equal(next.socialSecurity.at(-1).providentFundEmployer,600);
  assert.equal(reviewQueue(next,date).length,0);
 }
});
test('manual edits precede timeout and later corrections update only generated salary entries',()=>{
 const s=monthlyFixture(),[salary]=reviewQueue(s,payDate);
 const manual=confirmMonthly(s,{...salary,values:{netStatus:'recorded',netCash:9430,otherDeductions:70}},payDate);
 assert.equal(manual.logs.length,1);
 assert.equal(reviewQueue(manual,payDate)[0].kind,'security');
 const closed=autoConfirmMonthly(manual,dueTime);
 assert.equal(closed.logs.length,1);
 assert.equal(closed.monthlyReview.history['2026-12'].salary.mode,'manual');
 assert.equal(closed.monthlyReview.history['2026-12'].security.mode,'auto');
 const revised=saveReviewedRecord(closed,{...closed.payrollStatements.at(-1),recordType:'payrollStatement',otherDeductions:80,netCash:9420},dueTime);
 assert.equal(revised.logs.length,1);assert.equal(revised.logs[0].entries[0].monetaryDelta,9420);
 assert.equal(closed.logs[0].entries[0].monetaryDelta,9430);
 assert.equal(autoConfirmMonthly(revised,dueTime),revised);
});
test('existing real deposits block auto-posting, manual links preserve original cash, edits do not touch linked bank records',()=>{
 const s=monthlyFixture();
 s.logs=[{id:'real',kind:'income',category:'工资',title:'本月工资',monthKey:'2026-12',counterparty:'本月工资',occurredAt:payDate.toISOString(),entries:[{accountID:'bank',monetaryDelta:9500}]}];
 const partial=autoConfirmMonthly(s,dueTime);
 assert.equal(partial.payrollStatements.length,11);
 const [row]=reviewQueue(partial,dueTime);
 assert.match(row.issue,/关联/);
 assert.throws(()=>confirmMonthly(partial,row,dueTime),/关联/);
 const linked=confirmMonthly(partial,{...row,values:{linkedLogID:'real'}},dueTime);
 const revised=saveReviewedRecord(linked,{...linked.payrollStatements.at(-1),recordType:'payrollStatement',netCash:9400},dueTime);
 assert.deepEqual(revised.logs,s.logs);
});
test('monthly plan supports manual only, suspension, no posting, short months and fresh security rates',()=>{
 const manual=monthlyFixture({delayDays:0});
 assert.equal(autoConfirmMonthly(manual,dueTime),manual);
 assert.equal(reviewQueue(monthlyFixture({enabled:false}),dueTime).length,0);
 const s=monthlyFixture({accountID:''});
 s.socialSecurityPlans=[{effectiveMonth:'2026-12',employeeBase:10000,providentFundEmployeeBase:10000,rates:{pensionEmployee:.08,medicalEmployee:.02,unemploymentEmployee:.005,injuryEmployee:0,maternityEmployee:0,providentFundEmployee:.07}}];
 const committed=autoConfirmMonthly(s,dueTime);
 assert.equal(committed.payrollStatements.at(-1).personalSocial,1050);
 assert.equal(committed.payrollStatements.at(-1).providentFund,700);
 assert.equal(committed.logs.length,0);
 const shorter=monthlyFixture({day:31});
 shorter.notificationSettings.attention.payday.day=31;
 assert.equal(reviewFor(shorter,'2027-02','salary').date,'2027-02-28');
 assert.equal(reviewFor(shorter,'2027-02','salary').deadline,'2027-03-03T00:30:00.000Z');
 assert.equal(suggestedReview(s).day,8);
});
test('background scheduler dispatches the correct month privately and posts each estimate only once across New Year',async()=>{
 const {runAutomation}=await import('../server/index.js');
 const s=monthlyFixture();
 s.notificationSettings.channels=[{id:'direct',type:'dingtalk-direct',enabled:true,eventTypes:['payday']}];
 const store=memory(s),sent=[];
 const runtime={users:[{id:'u'}],stateStoreFor:async()=>store,upsertSnapshot:async()=>{},listPushSubscriptions:async()=>[],lastAccountSyncAt:Date.now(),automationFailures:0};
 const tick=reference=>runAutomation(runtime,{reference,fetchImpl:async()=>{throw Error('external calls disabled');},dingtalk:{send:async(owner,events,message)=>sent.push(message.markdown)}});
 for(const [i,amount] of ['9,500.00','9,850.00'].entries()){
   const payday=new Date(Date.UTC(2026,11+i,8,0,31)),due=new Date(Date.UTC(2026,11+i,11,0,31));
   await tick(payday);await tick(payday);
   assert.equal(sent.length,i+1);assert.ok(sent[i].includes(amount));
   assert.equal(reviewQueue(await store.load(),payday).length,2);
   await tick(due);await tick(due);
   const state=await store.load();
   assert.equal(state.logs.length,i+1);assert.equal(state.socialSecurity.length,12+i);
   assert.equal(reviewQueue(state,due).length,0);assert.equal(sent.length,i+1);
 }
 assert.equal(runtime.automationFailures,0);
});
