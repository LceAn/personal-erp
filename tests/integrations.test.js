import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../server/index.js';
import {IntegrationTokens,ingestTransaction} from '../server/integrations.js';
import {createChatInterpreter} from '../server/chat-ollama.js';
import {quickDate} from '../Web/quick-entry.js';
import {seededState,currentBalance,creditCardSnapshots,cardPurchaseInstallment,applyImportRules,importStatementRows,removeLog,applyLog,spendingAmount,hobbySpendingReport} from '../Web/model.js';

async function context(t,{chatFetch,model}={}){
 const directory=await mkdtemp(join(tmpdir(),'erp-integrations-'));const env={ERP_DATA_FILE:join(directory,'state.json'),ERP_CHAT_OLLAMA_MODEL:model};const server=await createApp({env,chatFetch,automation:false});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>server.close(r));await server.runtime.close();await rm(directory,{recursive:true,force:true});});
 const register=await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'integration_test',password:'test-secret-2026'})});
 const cookie=register.headers.get('set-cookie').split(';')[0],payload=await register.json(),accountID=payload.state.accounts.find(a=>a.kind==='cash').id;
 const api=async(path,options={})=>{const r=await fetch(base+path,{...options,headers:{'content-type':'application/json',cookie,...options.headers},body:options.body===undefined?undefined:JSON.stringify(options.body)});return {status:r.status,data:await r.json()};};
 const created=await api('/api/integrations/tokens',{method:'POST',body:{name:'iPhone',accountID}});assert.equal(created.status,201);
 const token=created.data;
 const ingest=(input,secret=token.token)=>api('/api/integrations/transactions',{method:'POST',headers:{authorization:'Bearer '+secret,cookie:''},body:input});
 const input={externalId:'test-event-1',kind:'expense',amount:28.5,title:'午餐',category:'餐饮',occurredAt:'2026-10-01T12:30:00+08:00'};
 return {server,directory,env,base,api,ingest,input,token,accountID,cookie,user:payload.user};
}

test('scoped tokens reveal secret once, persist only hash and reload across store instances',async t=>{
 const c=await context(t);const listed=await c.api('/api/integrations/tokens');assert.equal(listed.data.tokens.length,1);assert.equal(listed.data.tokens[0].token,undefined);assert.equal(listed.data.tokens[0].hash,undefined);
 const text=await readFile(join(c.directory,'integration-tokens.json'),'utf8');assert.ok(!text.includes(c.token.token));
 const restarted=new IntegrationTokens(c.server.runtime);assert.equal((await restarted.verify(c.token.token)).user.id,c.user.id);
});

test('local chat drafts select an authorized account and confirm exactly once',async t=>{
 let modelCalls=0;
 const c=await context(t,{model:'local-fixture:7b',chatFetch:async(url,options)=>{
  modelCalls++;
  assert.equal(url.href,'http://127.0.0.1:11434/api/chat');
  const input=JSON.parse(options.body);
  assert.equal(input.model,'local-fixture:7b');assert.equal(input.messages.at(-1).content,'昨晚叫车用支付宝付了56块8');assert.equal(input.tools,undefined);
  return Response.json({message:{content:JSON.stringify({verdict:'single',kind:'expense',title:'叫车',amountText:'56块8',category:'交通',dateText:'昨晚',accountText:'支付宝'})}});
 }});
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>({...state,accounts:state.accounts.map(account=>account.id==='alipay'?{...account,name:'支付宝余额'}:account)}));
 const token=(await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'feishu',accountID:c.accountID,accountIDs:['alipay'],senderId:'ou-fixture'}})).data;
 const send=body=>c.api('/api/integrations/messages',{method:'POST',headers:{authorization:'Bearer '+token.token,cookie:''},body});
 const actor={channel:'feishu',senderId:'ou-fixture',conversationId:'erp-bot:private1',chatType:'private'};
 const event={...actor,action:'preview',messageId:'original-1',messageAt:'2026-10-01T12:30:00+08:00',text:'昨晚叫车用支付宝付了56块8'};
 assert.equal((await send({...event,senderId:'imposter'})).status,403);
 assert.equal((await send({...event,chatType:'group'})).status,403);
 assert.equal((await c.ingest(c.input,token.token)).status,403);
 const before=(await c.api('/api/state')).data;
 const [first,repeat]=await Promise.all([send(event),send(event)]);
 assert.equal(modelCalls,1);
 assert.deepEqual(first.data,repeat.data);
 assert.equal(first.data.status,'pending_confirmation',JSON.stringify(first.data));
 assert.deepEqual(first.data.preview,{kind:'expense',title:'叫车',amount:56.8,currency:'CNY',category:'交通',date:'2026-09-30',account:'支付宝余额',accountSource:'specified',categorySource:'suggested',parser:'ollama',model:'local-fixture:7b'});
 assert.equal((await c.api('/api/state')).data.logs.length,before.logs.length);
 assert.equal((await send({...event,text:'changed original'})).status,409);
 const confirm={...actor,action:'confirm',confirmationId:first.data.confirmationId};
 assert.equal((await send({...confirm,conversationId:'somewhere-else'})).status,403);
 const posted=await Promise.all([send(confirm),send(confirm)]);
 assert.deepEqual(posted.map(result=>result.status).sort(),[200,201]);
 assert.equal(posted[0].data.id,posted[1].data.id);
 const after=(await c.api('/api/state')).data;
 assert.equal(after.logs.length,before.logs.length+1);
 assert.ok(Math.abs(currentBalance(before,'alipay')-currentBalance(after,'alipay')-56.8)<0.005);
 assert.ok(after.logs.find(log=>log.id===posted[0].data.id).tags.includes('飞书'));
});

test('template channel distinguishes cancellation, invalid timestamps, and revoked credentials',async t=>{
 const c=await context(t);
 const token=(await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'telegram',accountID:c.accountID,senderId:'181'}})).data;
 const send=body=>c.api('/api/integrations/messages',{method:'POST',headers:{authorization:'Bearer '+token.token,cookie:''},body});
 const event={channel:'telegram',senderId:'181',conversationId:'bot-id:181',chatType:'private',action:'preview',messageId:'100',messageAt:'2026-10-01T12:30:00+08:00',text:'午饭 38.50'};
 assert.equal((await send({...event,messageAt:'2026-02-30T12:30:00+08:00'})).status,422);
 assert.equal((await send({...event,text:'午饭 38.50 @支付宝'})).data.field,'account');
 const before=(await c.api('/api/state')).data.logs.length;
 const preview=(await send(event)).data;
 assert.equal(preview.preview.parser,'template');
 const action={...event,confirmationId:preview.confirmationId};
 assert.equal((await send({...action,action:'cancel'})).data.status,'cancelled');
 assert.equal((await send(event)).data.status,'cancelled');
 assert.equal((await send({...action,action:'confirm'})).status,410);
 assert.equal((await c.api('/api/state')).data.logs.length,before);
 await c.api('/api/integrations/tokens/'+token.id,{method:'DELETE'});
 assert.equal((await send(event)).status,401);
});

test('autonomous chat selects the actual account, queues ambiguity, and keeps an audit after deletion',async t=>{
 const c=await context(t,{model:'fixture:7b',chatFetch:async(_url,options)=>{
  const text=JSON.parse(options.body).messages.at(-1).content;
  const name=text.includes('尾号')?'信用卡':text.includes('微信支付')?'微信支付':text.includes('支付宝余额')?'支付宝余额':'';
  return Response.json({message:{content:JSON.stringify({verdict:'single',kind:'expense',title:'咖啡',amountText:'38元',category:'餐饮',dateText:'',accountText:name})}});
 }});
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>({...state,accounts:[...state.accounts,{id:'wchat',name:'微信零钱',kind:'cash'},{id:'new_card',name:'招行信用卡',kind:'creditCard',lastFour:'8899'}]}));
 const created=await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'feishu',senderId:'auto_fixture',accountMode:'auto',captureMode:'auto',scope:'income-expense'}});
 assert.equal(created.status,201);assert.equal(created.data.accountID,'');
 const actor={channel:'feishu',senderId:'auto_fixture',conversationId:'app:single',chatType:'private',action:'capture',messageAt:'2026-11-29T12:30:00+08:00'};
 const send=body=>c.api('/api/integrations/messages',{method:'POST',headers:{authorization:'Bearer '+created.data.token,cookie:''},body:{...actor,...body}});
 const first={messageId:'auto-1',text:'咖啡38元，用招行信用卡尾号8899付的'};
 const settled=await Promise.all([send(first),send(first)]);
 assert.deepEqual(settled.map(reply=>reply.status).sort(),[200,201]);
 const posted=settled.find(reply=>reply.status===201).data;
 assert.equal(posted.operation,'auto');assert.equal(posted.preview.account,'招行信用卡');assert.equal(posted.preview.accountID,undefined);
 assert.equal((await send({...first,text:'另外花了38元'})).status,409);
 const wallet=await send({messageId:'auto-2',text:'微信支付买咖啡38元'});
 assert.equal(wallet.data.status,'pending_confirmation');
 assert.equal(wallet.data.requiresAccount,true);
 const queue=(await c.api('/api/integrations/message-log?status=pending')).data;
 assert.equal(queue.pending,1);assert.equal(queue.items[0].reason,'paymentRail');
 const matched=(await c.api('/api/integrations/message-log/search',{method:'POST',body:{query:'微信支付',status:'pending',offset:0}})).data;
 assert.equal(matched.items.length,1);
 assert.equal(matched.items[0].id,wallet.data.confirmationId);
 assert.equal((await c.api('/api/integrations/message-log/search',{method:'POST',body:{query:'微信',status:'cancelled'}})).data.items.length,0);
 const review='/api/integrations/message-log/'+wallet.data.confirmationId;
 assert.equal((await c.api(review,{method:'POST',body:{action:'confirm'}})).status,422);
 assert.equal((await c.api(review,{method:'POST',body:{action:'confirm',accountID:'wchat'}})).data.status,'recorded');
 assert.equal((await c.api('/api/state')).data.chatCaptures,undefined);
 const ledger=(await c.api('/api/state')).data;
 assert.ok(ledger.logs.find(log=>log.id===posted.id).tags.includes('AI记账'));
 assert.equal(ledger.logs.length,2);
 await c.api('/api/log/'+posted.id,{method:'DELETE'});
 assert.equal((await send(first)).status,409);
 const audit=(await c.api('/api/integrations/message-log')).data.items;
 assert.equal(audit.find(row=>row.recordId===posted.id).removed,true);
 assert.equal(audit.find(row=>row.recordId===posted.id).accountEvidence,'cardSuffix');
 assert.equal(audit.find(row=>row.recordId!==posted.id).operation,'web-confirm');
 assert.ok(audit.every(row=>!row.fingerprint&&!row.senderId&&!row.messageId));
 const preview=await send({action:'preview',messageId:'preview-only',text:'咖啡38元，招行信用卡尾号8899'});
 assert.equal(preview.data.status,'pending_confirmation');
 assert.equal((await c.api('/api/state')).data.logs.length,1);
 await store.update(state=>['2026-11-20','2026-11-21'].reduce((next,day)=>applyLog(next,{
  kind:'expense',amount:38,title:'咖啡',transactionCategory:'餐饮',occurredAt:day+'T12:00:00+08:00',accountID:'wchat',
 }),state));
 const history=await send({messageId:'history',text:'咖啡38元',messageAt:'2026-11-30T12:30:00+08:00'});
 assert.equal(history.status,201);assert.equal(history.data.preview.account,'微信零钱');
 assert.equal((await c.api('/api/integrations/message-log')).data.items.find(row=>row.recordId===history.data.id).accountEvidence,'history');
});

test('model cannot invent money, silently drop digits, or post when unavailable',async()=>{
 const extracted={verdict:'single',kind:'expense',title:'午饭',amountText:'38',category:'餐饮',dateText:'',accountText:''};
 const now='2026-10-01T12:30:00+08:00';
 const parse=createChatInterpreter({ERP_CHAT_OLLAMA_MODEL:'fixture:7b'},async()=>Response.json({message:{content:JSON.stringify(extracted)}}));
 for(const input of ['午饭没记住多少钱','午饭是138元','午饭38.5元','大概38元','午饭38元晚饭38元','午饭38千元','午饭38晚饭45','午饭38元晚饭45'])assert.equal((await parse(input,now)).field,'amount',input);
 assert.equal((await parse('午饭 38 元',now)).draft.amount,38);
 const payroll={...extracted,kind:'income',title:'工资',category:'工资',amountText:'15000元'};
 const normalized=createChatInterpreter({ERP_CHAT_OLLAMA_MODEL:'fixture:7b'},async()=>Response.json({message:{content:JSON.stringify(payroll)}}));
 assert.equal((await normalized('今天收到工资1.5万，进了招行',now)).field,'account');
 assert.equal((await normalized('今天收到工资1.5万元',now)).draft.amount,15000);
 assert.equal((await normalized('今天收到工资-1.5万',now)).field,'kind');
 const down=createChatInterpreter({ERP_CHAT_OLLAMA_MODEL:'fixture:7b'},async()=>{throw new Error('Ollama offline');});
 assert.equal((await down('午饭 38 元',now)).field,'model');
});

test('web assistant routes ledger queries, retains a follow-up, and previews writes',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>[
   {id:'qa-oct',kind:'expense',title:'餐饮样例',amount:29,transactionCategory:'餐饮',occurredAt:'2026-10-10T12:00:00+08:00'},
   {id:'qa-nov',kind:'expense',title:'咖啡',amount:35,transactionCategory:'餐饮',occurredAt:'2026-11-01T00:03:00+08:00'},
 ].reduce((ledger,row)=>applyLog(ledger,{...row,accountID:c.accountID}),{...state,monthlyBudgets:[{month:'2026-11',income:1000,essential:600,lifestyle:200,savings:200}]}));
 const send=(text,conversationId='browser_sample')=>c.api('/api/integrations/assistant',{method:'POST',body:{text,conversationId,
   messageId:'qa-'+Buffer.from(text).toString('hex'),messageAt:'2026-11-29T13:00:00+08:00'}});
 const current=(await send('这个月餐饮花了多少钱？')).data;
 assert.equal(current.status,'answered');
 assert.deepEqual(current.metrics,[{label:'净支出',value:'¥35.00'}]);
 assert.equal(current.source.month,'2026-11');
 const prior=(await send('那上个月呢')).data;
 assert.equal(prior.status,'answered');assert.equal(prior.metrics[0].value,'¥29.00');
 assert.equal((await send('那上个月呢','isolated_sample')).data.status,'help');
 const search=(await send('查找“咖啡”的流水')).data;
 assert.equal(search.rows[0].title,'咖啡');assert.equal(search.rows.length,1);
  const budget=(await send('这个月预算还剩多少')).data;
  assert.ok(budget.metrics.some(item=>item.label==='已发生支出'&&item.value==='¥35.00'));
 const read=(await c.api('/api/integrations/message-log')).data;
 assert.equal(read.items.length,0);
 assert.equal((await send('不要记午饭 123 元')).data.status,'help');
 const draft=(await send('午饭 40')).data;
 assert.equal(draft.status,'pending_confirmation');
 assert.equal((await c.api('/api/state')).data.logs.length,2);
 const approved=await c.api('/api/integrations/message-log/'+draft.confirmationId,{method:'POST',body:{action:'confirm',accountID:c.accountID}});
 assert.equal(approved.data.status,'recorded');
 assert.equal((await c.api('/api/state')).data.logs.length,3);
 assert.equal((await c.api('/api/integrations/message-log')).data.items[0].channel,'web');
});

test('ledger provenance and analysis are separate, grounded and scoped to the result owner',async t=>{
 let calls=0,invalid=false;
 const c=await context(t,{model:'analysis-fixture:7b',chatFetch:async(_url,options)=>{
  calls++;
  const request=JSON.parse(options.body);
  const snapshot=JSON.parse(request.messages[1].content);
  assert.equal(snapshot.facts[0].value,'¥120.00');
  assert.doesNotMatch(request.messages[1].content,/只留在账本里的商户|secret-row/);
  const analysis={summary:'该笔出行支出主要集中在交通。',findings:[{text:invalid==='amount'?'这趟出行花了9999元。':'这趟出行的已记账支出为120元。',evidence:[invalid==='evidence'?'F999':'F1']}],checks:['打开原始流水核对票款。']};
  return Response.json({message:{content:JSON.stringify(analysis)}});
 }});
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>applyLog(state,{id:'secret-row',title:'只留在账本里的商户',kind:'expense',amount:120,transactionCategory:'交通',accountID:c.accountID,occurredAt:'2026-11-21T12:00:00+08:00'}));
 const ask=text=>c.api('/api/integrations/assistant',{method:'POST',body:{text,conversationId:'on-demand',messageId:'qa-report',messageAt:'2026-12-01T13:00:00+08:00'}});
 const endpoint='/api/integrations/assistant/analysis';
 const report=(await ask('11月21号和22号出游花了多少')).data;
 assert.deepEqual(report.provenance,{kind:'ledger',routedBy:'rules'});
 assert.ok(report.analysis.id);
 assert.equal(calls,0);
 assert.equal((await c.api(endpoint,{method:'POST',headers:{cookie:''},body:report.analysis})).status,401);
 const other=await fetch(c.base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'analysis_other',password:'synthetic-isolated-2026'})});
 const otherCookie=other.headers.get('set-cookie').split(';')[0];
 assert.equal((await c.api(endpoint,{method:'POST',headers:{cookie:otherCookie},body:report.analysis})).status,404);
 const run=analysis=>c.api(endpoint,{method:'POST',body:analysis});
 const [one,two]=await Promise.all([run(report.analysis),run(report.analysis)]);
 assert.equal(calls,1);
 assert.deepEqual(one,two);
 assert.equal(one.data.status,'analyzed');
 assert.equal(one.data.provenance.model.location,'local');
 assert.deepEqual(one.data.findings[0].evidence,[{id:'F1',label:'所选日期净支出',value:'¥120.00'}]);
 assert.deepEqual(await run(report.analysis),one);
 const fresh=(await ask('11月21号和22号出游花了多少')).data.analysis;
 invalid='evidence';
 assert.equal((await run(fresh)).status,502);
 invalid='amount';
 assert.equal((await run(fresh)).status,502);
 invalid=false;
 assert.equal((await run(fresh)).data.status,'analyzed');
 assert.equal((await store.load()).logs.length,1);
});

test('cloud analysis requires confirmation for the current model; unconfigured analysis keeps ledger replies available',async t=>{
 let outbound=0;
 const c=await context(t,{chatFetch:async(url,options)=>{
  outbound++;
  assert.match(url.hostname,/deepseek\.com$/);
  const request=JSON.parse(options.body);
  assert.equal(request.model,'deepseek-chat');
  return Response.json({choices:[{message:{content:JSON.stringify({summary:'这段时间仅有一项支出。',findings:[{text:'可以对照原始分类核对支出。',evidence:['F1']}],checks:[]})}}]});
 }});
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>applyLog(state,{title:'午饭',kind:'expense',amount:35,transactionCategory:'餐饮',accountID:c.accountID,occurredAt:'2026-11-21T12:00:00+08:00'}));
 const report=(await c.api('/api/integrations/assistant',{method:'POST',body:{text:'11月支出多少',conversationId:'cloud-analysis',messageId:'qa-1',messageAt:'2026-12-01T13:00:00+08:00'}})).data;
 assert.ok(report.analysis.id);
 const run=cloudModel=>c.api('/api/integrations/assistant/analysis',{method:'POST',body:{id:report.analysis.id,cloudModel}});
 assert.equal((await run()).data.status,'model_required');
 assert.equal((await c.api('/api/integrations/ai-models',{method:'PUT',body:{provider:'deepseek',model:'deepseek-chat',key:'fixture-deepseek-key'}})).status,200);
 const consent=(await run()).data;
 assert.equal(consent.status,'cloud_confirmation');
 assert.equal((await run({...consent.model,id:'different-model'})).data.status,'cloud_confirmation');
 assert.equal(outbound,0);
 assert.equal((await run(consent.model)).data.provenance.model.location,'cloud');
 assert.equal(outbound,1);
});

test('assistant totals the requested travel dates, supports follow-ups, and keeps reading separate from writing',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 const purchase=(id,title,amount,category,occurredAt,tripID)=>({id,title,kind:'expense',amount,transactionCategory:category,occurredAt,tripID,accountID:c.accountID});
 await store.update(state=>[
   purchase('train','往返高铁',100,'交通','2026-11-20T16:05:00Z'),
   purchase('lunch','午餐',40,'餐饮','2026-11-21T13:00:00+08:00'),
   purchase('lodging','旅店住宿',260,'居住','2026-11-22T13:00:00+08:00'),
   purchase('ticket','公园门票',60,'娱乐','2026-11-23T13:00:00+08:00'),
   {id:'transfer',kind:'transfer',amount:990,fromAccountID:c.accountID,toAccountID:'wallet',occurredAt:'2026-11-21T13:00:00+08:00'},
 ].reduce(applyLog,{...state,accounts:[...state.accounts,{id:'wallet',kind:'cash',name:'合成钱包',openingBalance:1000}]}));
 const query=(text,conversationId='travel-example')=>c.api('/api/integrations/assistant',{method:'POST',body:{text,conversationId,
   messageId:Buffer.from(text).toString('hex').slice(0,170),messageAt:'2026-12-01T13:00:00+08:00'}});
 const first=(await query('我11月21号和22号这两天出去玩了，帮我算一下这趟开销')).data;
 assert.equal(first.status,'answered');
 assert.deepEqual(first.metrics[0],{label:'所选日期净支出',value:'¥400.00'});
 assert.deepEqual(first.source.days,['2026-11-21','2026-11-22']);
 assert.deepEqual(first.breakdowns[0].rows,[{label:'2026-11-21',value:'¥140.00'},{label:'2026-11-22',value:'¥260.00'}]);
 assert.match(first.note,/可能含日常消费/);
 assert.deepEqual(first.rows.map(row=>row.id).sort(),['lodging','lunch','train']);
 assert.equal((await query('哪一笔金额最大？')).data.rows[0].id,'lodging');
 assert.equal((await query('只算交通')).data.metrics[0].value,'¥100.00');
 assert.equal((await query('11月21号和23号出游开销','new-dates')).data.metrics[0].value,'¥200.00');
 assert.equal((await query('11月21号至23号出游开销','range-dates')).data.metrics[0].value,'¥460.00');
 assert.equal((await query('那22号呢','range-dates')).data.metrics[0].value,'¥260.00');
 assert.equal((await query('那22号呢','isolated')).data.status,'help');
 assert.equal((await query('11月31号出游开销','invalid')).data.status,'clarification');
 assert.equal((await store.load()).logs.length,5);
});

test('trip totals include explicitly linked prepayment and its later refund',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>[
   {id:'prepay',kind:'expense',title:'提前订杭州酒店',amount:320,transactionCategory:'居住',tripID:'hangzhou',accountID:c.accountID,occurredAt:'2026-11-18T12:00:00+08:00'},
   {id:'meal',kind:'expense',title:'普通午饭',amount:35,transactionCategory:'餐饮',accountID:c.accountID,occurredAt:'2026-11-21T12:00:00+08:00'},
   {id:'refund',kind:'purchaseRefund',refundOfID:'prepay',amount:20,occurredAt:'2026-11-24T12:00:00+08:00'},
 ].reduce(applyLog,{...state,trips:[{id:'hangzhou',title:'杭州旅行',destination:'杭州',startDate:'2026-11-21',endDate:'2026-11-22',status:'completed'}]}));
 const response=await c.api('/api/integrations/assistant',{method:'POST',body:{text:'杭州旅行开销合计多少',conversationId:'linked-trip',messageId:'one',messageAt:'2026-12-01T13:00:00+08:00'}});
 assert.equal(response.data.status,'answered');
 assert.deepEqual(response.data.metrics[0],{label:'已关联行程净支出',value:'¥300.00'});
 assert.deepEqual(response.data.rows.map(row=>row.id),['refund','prepay']);
 assert.equal(response.data.source.view,'travel');
});

test('web assistant records an explicit credit wallet purchase and only reviews the duplicate',async t=>{
 const original='支付宝花呗支付119会员买入uu远程vip';
 const c=await context(t,{model:'fixture:7b',chatFetch:async(_url,options)=>{
  const request=JSON.parse(options.body);
  assert.equal(request.messages.at(-1).content,original);
  return Response.json({message:{content:JSON.stringify({verdict:'single',kind:'expense',title:original,amountText:'119',category:'其他',dateText:'',accountText:'支付宝'})}});
 }});
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>({...state,accounts:[...state.accounts,{id:'alipay',name:'支付宝',kind:'cash'},{id:'huabei',name:'花呗',kind:'creditCard'}]}));
 const send=messageId=>c.api('/api/integrations/assistant',{method:'POST',body:{text:original,messageId,conversationId:'huabei-web',messageAt:'2026-11-30T13:00:00+08:00'}});
 const receipt=(await send('purchase')).data;
 assert.equal(receipt.status,'recorded');
 assert.equal(receipt.operation,'auto');
 assert.deepEqual([receipt.preview.title,receipt.preview.amount,receipt.preview.category,receipt.preview.account,receipt.preview.date],['UU 远程 VIP 会员',119,'数码','花呗','2026-11-30']);
 assert.equal((await send('purchase')).data.duplicate,true);
 await c.api('/api/log/'+receipt.id,{method:'PATCH',body:{title:'UU远程会员续费',category:'其他'}});
 assert.equal((await store.load()).logs[0].title,'UU远程会员续费');
 const duplicate=(await send('purchase-2')).data;
 assert.equal(duplicate.status,'pending_confirmation');
 assert.equal(duplicate.reason,'duplicate');
 const detail='/api/integrations/message-log/'+duplicate.confirmationId;
 const invalid=await c.api(detail,{method:'POST',body:{action:'confirm',edits:{category:'不存在'}}});
 assert.equal(invalid.status,422);
 const edits={title:'远程控制软件续费',amount:'39.50',date:'2026-11-29',category:'数码'};
 const edited=(await c.api(detail,{method:'POST',body:{action:'confirm',edits}})).data;
 assert.equal(edited.status,'recorded');
 assert.equal(edited.preview.title,edits.title);
 const state=await store.load();
 assert.equal(state.logs.length,2);
 assert.equal(state.logs.find(log=>log.id===receipt.id).entries[0].accountID,'huabei');
 const audit=(await c.api('/api/integrations/message-log')).data.items;
 assert.equal(audit.find(row=>row.recordId===receipt.id).accountEvidence,'creditWallet');
 assert.equal(audit.find(row=>row.recordId===edited.id).initialPreview.amount,119);
 assert.equal(audit[0].originalText,original);
});

test('an unambiguous named subscription with an explicit payment wallet posts and links even offline',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>({...state,accounts:[...state.accounts,{id:'huabei',name:'花呗',kind:'creditCard'}]}));
 const response=await c.api('/api/integrations/assistant',{method:'POST',body:{text:'支付宝花呗支付119会员买入uu远程vip',
   messageId:'offline-purchase',conversationId:'huabei-web',messageAt:'2026-11-30T13:00:00+08:00'}});
 assert.equal(response.data.status,'recorded');
 assert.deepEqual([response.data.preview.title,response.data.preview.category,response.data.preview.account],['UU 远程 VIP 会员','数码','花呗']);
 assert.equal(response.data.preview.purchase.kind,'membership');
 assert.equal(response.data.preview.purchase.validUntil,'2026-12-30');
 assert.equal(response.data.preview.purchase.estimated,true);
 assert.equal((await store.load()).logs.length,1);
});

const watchPayment='APpleWatch还了今天的分期565元，支付宝余额表支付';
const sendWatch=(c,messageId,extra={})=>c.api('/api/integrations/assistant',{method:'POST',body:{text:watchPayment,
   conversationId:'watch-test',messageId,messageAt:'2026-12-01T13:00:00+08:00',...extra}});

test('installment wording with a typo stages a spendable legacy wallet draft without making up a linked plan',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>({...state,accounts:[...state.accounts,{id:'old-wallet',name:'支付宝',kind:'restrictedAsset',openingBalance:1000},
   {id:'social-security',name:'医保',kind:'restrictedAsset',openingBalance:3000}]}));
 const reply=(await sendWatch(c,'watch-no-plan')).data;
 assert.equal(reply.status,'pending_confirmation');
 assert.equal(reply.reason,'installmentUnlinked');
 assert.equal(reply.requiresAccount,false);
 assert.deepEqual([reply.preview.title,reply.preview.amount,reply.preview.date,reply.preview.category,reply.preview.account],['Apple Watch 分期',565,'2026-12-01','数码','支付宝']);
 assert.equal((await store.load()).logs.length,0);
 const url='/api/integrations/message-log/'+reply.confirmationId;
 assert.equal((await c.api(url,{method:'POST',body:{action:'confirm',accountID:'social-security'}})).status,422);
 assert.equal((await c.api(url,{method:'POST',body:{action:'confirm'}})).data.status,'recorded');
 const state=await store.load();
 assert.equal(state.logs.length,1);
 assert.equal(state.logs[0].entries[0].accountID,'old-wallet');
 assert.equal(state.logs[0].entries[0].monetaryDelta,-565);
 assert.equal(state.chatCaptures[0].originalText,watchPayment);
});

test('named installment advances the period once and debits the stated wallet instead of the scheduled default',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>({...state,accounts:[...state.accounts,{id:'old-wallet',name:'支付宝',kind:'restrictedAsset',openingBalance:1000}],
   commitments:[{id:'watch',name:'Apple Watch 分期',category:'分期负债',kind:'fixedCost',amount:565,totalTerms:3,paidTerms:2,isActive:true,frequency:'monthly',cashAccountID:c.accountID}]}));
 const a=(await sendWatch(c,'watch-with-plan')).data;
 assert.equal(a.status,'recorded');
 assert.equal(a.preview.commitment,'Apple Watch 分期');
 const retry=(await sendWatch(c,'watch-second-message')).data;
 assert.equal(retry.duplicate,true);
 assert.equal(retry.id,a.id);
 const state=await store.load();
 assert.equal(state.logs.length,1);
 assert.equal(state.logs[0].kind,'commitmentTrigger');
 assert.equal(state.logs[0].entries[0].accountID,'old-wallet');
 assert.equal(state.commitments[0].paidTerms,3);
 assert.equal(state.commitments[0].isActive,false);
 assert.equal(state.commitments[0].cashAccountID,c.accountID);
});

const speakerPurchase='淘宝买了个水月雨MM3A音箱，花了616.9元，分了3期，用的浦发信用卡1529支付的分期。';
const speakerCard={id:'spdb-speaker',name:'浦发',bankName:'上海浦发银行',lastFour:'1529',kind:'creditCard',currency:'CNY',
  creditLimit:2000,openingBalance:0,statementDay:10,dueDay:28};
const sendSpeaker=(c,id,extra={})=>c.api('/api/integrations/assistant',{method:'POST',body:{
  text:speakerPurchase,messageId:id,conversationId:'speaker-test',messageAt:'2026-12-04T22:30:00+08:00',...extra,
}});

test('a completed credit card installment purchase posts once and spreads estimated principal across statement cycles',async t=>{
  const c=await context(t,{model:'unavailable:7b',chatFetch:async()=>{throw new Error('offline');}});
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(state=>({...state,accounts:[...state.accounts,speakerCard,
    {...speakerCard,id:'same-tail',name:'招商卡',bankName:'招商银行'},
    {...speakerCard,id:'other-spdb',lastFour:'2631'}]}));
  const initial=await store.load();
  const response=await sendSpeaker(c,'speaker-exact',{text:'**'+speakerPurchase+'**'});
  assert.equal(response.data.status,'recorded');
  assert.deepEqual([response.data.operation,response.data.preview.title,response.data.preview.amount,response.data.preview.cardInstallmentTerms,
    response.data.preview.category,response.data.preview.merchant],['auto','水月雨MM3A音箱',616.9,3,'数码','淘宝']);
  assert.match(response.data.text,/已登记 3 期/u);
  assert.equal(response.data.preview.purchase.kind,'possession');
  const retry=await sendSpeaker(c,'speaker-exact',{text:'**'+speakerPurchase+'**'});
  assert.equal(retry.data.duplicate,true);
  const second=await sendSpeaker(c,'speaker-second',{text:speakerPurchase.replace('分了3期','分了三期')});
  assert.equal(second.data.id,response.data.id);
  assert.equal(second.data.duplicate,true);
  const ledger=await store.load();
  assert.equal(ledger.logs.length,1);
  assert.equal(ledger.possessions.filter(row=>row.sourceLogID===response.data.id).length,1);
  assert.deepEqual(ledger.commitments,initial.commitments);
  const [item]=ledger.logs;
  assert.equal(item.entries[0].accountID,speakerCard.id);
  assert.equal(spendingAmount(ledger,item),616.9);
  const plan=cardPurchaseInstallment(ledger,item);
  assert.deepEqual(plan.amounts,[205.63,205.63,205.64]);
  assert.equal(plan.schedule.length,3);
  assert.equal(currentBalance(ledger,speakerCard.id),616.9);
  const cardStatement=(state,date)=>creditCardSnapshots(state,date).find(card=>card.id===speakerCard.id).statement;
  assert.equal(cardStatement(ledger,new Date(2026,11,6,12)).dueAmount,0);
  assert.equal(cardStatement(ledger,new Date(2026,11,11,12)).dueAmount,205.63);
  assert.equal(cardStatement(ledger,new Date(2026,11,11,12)).minimumPayment,205.63);
  const repaid=applyLog({...ledger,accounts:ledger.accounts.map(row=>row.id===c.accountID?{...row,currency:'CNY'}:row)},
    {kind:'creditRepayment',fromAccountID:c.accountID,creditAccountID:speakerCard.id,amount:205.63,occurredAt:'2026-12-20T13:00:00+08:00'});
  assert.equal(cardStatement(repaid,new Date(2027,0,11,12)).dueAmount,205.63);
  assert.equal(repaid.logs.reduce((sum,log)=>sum+spendingAmount(repaid,log),0),616.9);
});

test('wallet utility language auto-posts the correctly dated debit and treats wallet funding as a transfer',async t=>{
  const c=await context(t,{model:'offline:7b',chatFetch:async()=>{throw new Error('offline');}});
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(state=>({...state,accounts:[...state.accounts,{id:'wechat-available',name:'微信零钱',kind:'restrictedAsset',currency:'人民币',openingBalance:500}]}));
  const ask=async(id,text,extra={})=>(await c.api('/api/integrations/assistant',{method:'POST',body:{
    text,messageId:id,conversationId:'utility-language',messageAt:'2026-12-05T01:00:00+08:00',...extra,
  }})).data;
  const text='本周三消费充值200块电费，用的微信余额';
  const reply=await ask('electricity',text);
  assert.equal(reply.status,'recorded');
  assert.deepEqual([reply.preview.title,reply.preview.amount,reply.preview.category,reply.preview.date,reply.preview.account],
    ['电费',200,'居住','2026-12-02','微信零钱']);
  assert.equal((await ask('electricity',text)).duplicate,true);
  assert.equal((await ask('similar','本周三用微信零钱交了200块电费')).reason,'duplicate');
  assert.equal((await ask('future','下周三用微信余额交了200块电费')).field,'date');
  assert.equal((await ask('fund','给微信零钱充值200元')).field,'kind');
  assert.equal((await ask('fund-into','把200元转入微信余额')).field,'kind');
  assert.equal((await ask('query','微信余额还有多少钱？')).status,'answered');
  const result=await store.load();
  assert.equal(currentBalance(result,'wechat-available'),300);
  assert.equal(result.logs.length,1);
});

test('structured AI evidence links a durable item outside the retail keyword list',async t=>{
  let calls=0;
  const c=await context(t,{model:'purchase-fixture:7b',chatFetch:async()=>{
    calls++;
    return Response.json({message:{content:JSON.stringify({verdict:'single',kind:'expense',title:'松木收纳柜',amountText:'480元',
      category:'日用',accountText:'支付宝余额',dateText:'',merchant:'京东',purchaseKind:'physical',purchaseName:'松木收纳柜'})}});
  }});
  const wallet={id:'fixture-alipay',kind:'cash',name:'支付宝余额',currency:'CNY',openingBalance:1000};
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(state=>({...state,accounts:[...state.accounts.filter(account=>!['支付宝','支付宝余额'].includes(account.name)),wallet]}));
  const reply=(await c.api('/api/integrations/assistant',{method:'POST',body:{
    text:'京东买了一个松木收纳柜，花了480元，用的支付宝余额',messageId:'new-cabinet',conversationId:'profiles',messageAt:'2026-12-04T17:00:00+08:00',
  }})).data;
  assert.equal(calls,1);
  assert.equal(reply.status,'recorded');
  assert.equal(reply.preview.purchase.kind,'possession');
  assert.equal((await store.load()).possessions.find(item=>item.sourceLogID===reply.id).name,'松木收纳柜');
});

test('installments stop for conflicting terms or an unmatched card, and can be attached to an existing order',async t=>{
  const c=await context(t);
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(state=>({...state,accounts:[...state.accounts,speakerCard]}));
  for(const [id,text,field] of [
    ['terms',speakerPurchase.replace('分了3期','分了3期，办理了12期'),'terms'],
    ['partial',speakerPurchase.replace('花了616.9元','每期付205.63元'),'amount'],
    ['deposit',speakerPurchase.replace('花了616.9元','付了616.9元定金'),'amount'],
    ['negated-card',speakerPurchase.replace('用的浦发','用的不是浦发'),'account'],
    ['planned','我准备购买一个音箱，预算616.90元，做3期，用浦发1529信用卡支付。',null],
    ['missing-terms',speakerPurchase.replace('分了3期，',''),'terms'],
  ]){
    const {data}=await sendSpeaker(c,id,{text});
    if(field){
      assert.equal(data.status,'needs_input',id);
      assert.equal(data.field,field,id);
    }else assert.notEqual(data.status,'recorded',id);
  }
  const unmatched=await sendSpeaker(c,'unmatched',{text:speakerPurchase.replace('1529','3299')});
  assert.equal(unmatched.data.reason,'cardUnmatched');
  assert.equal(unmatched.data.preview.cardInstallmentTerms,3);
  assert.equal((await store.load()).logs.length,0);
  await store.update(state=>applyLog(state,{id:'existing-speaker',kind:'expense',amount:616.9,title:'水月雨MM3A音箱',accountID:speakerCard.id,
    occurredAt:'2026-12-04T17:00:00+08:00'}));
  const draft=(await sendSpeaker(c,'existing')).data;
  assert.equal(draft.reason,'installmentExisting');
  assert.equal((await store.load()).logs[0].cardInstallmentTerms,undefined);
  const reply=await c.api('/api/integrations/message-log/'+draft.confirmationId,{method:'POST',body:{action:'confirm'}});
  assert.equal(reply.data.id,'existing-speaker');
  const ledger=await store.load();
  assert.equal(ledger.logs.length,1);
  assert.equal(ledger.logs[0].cardInstallmentTerms,3);
});

test('the web assistant reads life records and links to the correct sections without posting transactions',async t=>{
  const c=await context(t);
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(state=>({...state,
    books:[{title:'在读图书',status:'reading',currentPage:37,totalPages:160},{title:'候选图书',status:'planned'}],
    trips:[{title:'春游一路',status:'booked',destination:'湖州'},{title:'已结束的旧行程',status:'completed'}],
    networkDevices:[{title:'书房路由',kind:'router',location:'家',status:'online',ip:'192.0.2.123'},{title:'办公室存储',kind:'nas',status:'online'}],
    documents:[{title:'旅行证件',docType:'passport',expiresAt:'2026-12-20',number:'fixture-private-document-number'}],
  }));
  const ask=async(text,extra={})=>(await c.api('/api/integrations/assistant',{method:'POST',body:{
    text,messageId:'test-'+Math.random().toString(36).slice(2),conversationId:'life-test',messageAt:'2026-12-04T20:00:00+08:00',...extra,
  }})).data;
  const books=await ask('我正在读哪些书？');
  assert.equal(books.provenance.kind,'workspace');
  assert.deepEqual(books.rows.map(r=>r.title),['在读图书']);
  assert.match(books.rows[0].subtitle,/37\/160/u);
  assert.equal(books.source.view,'books');
  assert.deepEqual((await ask('只看想读的还有哪些')).rows.map(r=>r.title),['候选图书']);
  assert.deepEqual((await ask('有哪些旅行计划？')).rows.map(r=>r.title),['春游一路']);
  assert.deepEqual((await ask('这个页面有哪些项目？',{contextView:'network'})).metrics,[{label:'网络设备',value:'2 项'}]);
  assert.deepEqual((await ask('有哪些路由器？')).rows.map(r=>r.title),['书房路由']);
  const documents=await ask('未来30天有哪些护照到期？');
  assert.equal(documents.rows[0].title,'旅行证件');
  assert.match(documents.rows[0].subtitle,/2026-12-20/u);
  assert.equal(JSON.stringify(documents).includes('fixture-private-document-number'),false);
  const ruleLink=(await ask('打开规则整理')).source;
  assert.equal(ruleLink.tab,'integrations');
  assert.equal(ruleLink.section,'rules');
  assert.equal((await ask('新增就诊记录，花了30元')).source.view,'health');
  assert.equal((await ask('这个月花了多少钱？')).provenance.kind,'ledger');
  assert.equal((await store.load()).logs.length,0);
});

test('classification follows the saved rule order in imports and assistant, exposes the same policy and protects concurrent edits',async t=>{
  const c=await context(t);
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(state=>({...state,accounts:[...state.accounts,speakerCard]}));
  const rules=[{match:'水月雨',category:'影音设备'},{match:'音箱',category:'数码'},{match:'午饭',category:'日用'}];
  const save=(newRules,expectedRules)=>c.api('/api/record',{method:'POST',body:{recordType:'importRules',rules:newRules,expectedRules}});
  assert.equal((await save(rules,'[]')).status,200);
  assert.equal((await save(rules,'[]')).status,200);
  assert.equal((await save([], '[]')).status,422);
  assert.equal(applyImportRules(await store.load(),{direction:'支出',counterparty:'水月雨旗舰店',memo:'音箱'}),'影音设备');
  const plan=(await sendSpeaker(c,'rule-speaker')).data;
  assert.equal(plan.status,'recorded');
  assert.equal(plan.preview.category,'影音设备');
  assert.equal(plan.preview.classificationRule,'水月雨');
  const explicit=(await sendSpeaker(c,'rule-explicit',{text:'午饭 38 #餐饮'})).data.preview;
  assert.equal(explicit.category,'餐饮');
  assert.equal(explicit.classificationRule,undefined);
  const response=await c.api('/api/integrations/assistant/rules');
  assert.deepEqual(response.data.expenseClassification.rules[0],{keyword:'水月雨',category:'影音设备',priority:1});
  assert.equal((await c.api('/api/integrations/assistant/rules',{headers:{cookie:''}})).status,401);
});

test('bot queries require explicit authority and a query-only token cannot write',async t=>{
 const c=await context(t);
 const actor={action:'chat',channel:'feishu',senderId:'private_user',chatType:'private',conversationId:'qa_bot',messageId:'qa_msg',messageAt:'2026-11-29T09:00:00+08:00'};
 const token=async scope=>(await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'feishu',senderId:actor.senderId,accountMode:'auto',scope}})).data;
 const read=await token('chat-read'),write=await token('expense');
 const send=(secret,text,options={})=>c.api('/api/integrations/messages',{method:'POST',headers:{authorization:'Bearer '+secret,cookie:''},body:{...actor,text,...options}});
 assert.equal((await send(write.token,'我的净资产是多少？')).data.status,'permission_required');
 assert.equal((await send(read.token,'我的净资产是多少？')).data.status,'answered');
 assert.equal((await send(read.token,'午饭 40')).data.status,'permission_required');
 assert.equal((await send(read.token,'午饭 40',{action:'capture'})).status,403);
 assert.equal((await send(read.token,'我的净资产是多少？',{senderId:'other'})).status,403);
 assert.equal((await send(read.token,'我的净资产是多少？',{chatType:'group'})).status,403);
 assert.equal((await fetch(c.base+'/mcp',{method:'POST',headers:{authorization:'Bearer '+read.token},body:'{"jsonrpc":"2.0","id":1,"method":"tools/list"}'})).status,403);
 assert.equal((await c.api('/api/state')).data.logs.length,0);
});

test('model settings choose a cloud provider per user, protect keys and preserve the server default',async t=>{
 const requests=[];
 const c=await context(t,{model:'local-fixture:7b',chatFetch:async(url,options)=>{
  requests.push({url:url.href,headers:options.headers,body:options.body?JSON.parse(options.body):null});
  if(url.pathname==='/api/tags')return Response.json({models:[{name:'local-fixture:7b'}]});
  const user=JSON.parse(options.body).messages.at(-1).content;
  const content=user.includes('固定的连接测试')?{ready:true}:{verdict:'single',kind:'expense',title:'午饭',amountText:'38元',category:'餐饮',dateText:'',accountText:''};
  return Response.json({choices:[{message:{content:JSON.stringify(content)}}]});
 }});
 const path='/api/integrations/ai-models',key='test-private-model-key';
 assert.equal((await c.api(path)).data.model,'local-fixture:7b');
 assert.deepEqual((await c.api(path+'/local',{method:'POST',body:{}})).data.models,['local-fixture:7b']);
 assert.equal((await c.api(path,{method:'PUT',body:{provider:'https://example.test',model:'x',key}})).status,422);
 const selected=await c.api(path,{method:'PUT',body:{provider:'deepseek',model:'cloud-fixture',key}});
 assert.equal(selected.data.active,'deepseek');
 assert.deepEqual(selected.data.profiles.deepseek,{model:'cloud-fixture',hasKey:true});
 assert.ok(!JSON.stringify(selected.data).includes(key));
 const files=await readdir(join(c.directory,'model-connections'));
 const saved=await readFile(join(c.directory,'model-connections',files.find(name=>name.endsWith('.json'))),'utf8');
 assert.ok(!saved.includes(key));
 assert.equal((await c.api(path+'/test',{method:'POST',body:{}})).data.ok,true);
 const draft=(await c.api('/api/integrations/assistant',{method:'POST',body:{text:'午饭 38元',conversationId:'cloud_qa',messageId:'id_01',messageAt:'2026-11-29T09:00:00+08:00'}})).data;
 assert.equal(draft.status,'pending_confirmation');
 assert.equal(draft.preview.parser,'cloud');
 assert.equal(requests.at(-1).url,'https://api.deepseek.com/chat/completions');
 assert.equal(requests.at(-1).headers.authorization,'Bearer '+key);
 assert.deepEqual(requests.at(-1).body.messages.map(row=>row.role),['system','user']);
 assert.equal(requests.at(-1).body.messages[1].content,'午饭 38元');
 const other=await fetch(c.base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'another_model_user',password:'test-secret-2026'})});
 const cookie=other.headers.get('set-cookie').split(';')[0];await other.text();
 const defaults=await c.api(path,{headers:{cookie}});
 assert.equal(defaults.data.active,'default');assert.deepEqual(defaults.data.profiles,{});
 await c.api(path,{method:'PUT',body:{provider:'default'}});
 assert.equal((await c.api('/api/integrations/message-settings')).data.parser,'ollama');
 const cleared=await c.api(path,{method:'PUT',body:{provider:'deepseek',clearKey:true}});
 assert.equal(cleared.data.profiles.deepseek,undefined);
});
test('Anthropic catalog and draft tests use native API without switching the active model',async t=>{
 const requests=[];
 const c=await context(t,{model:'local-fixture:7b',chatFetch:async(url,options)=>{
  requests.push({url:url.href,headers:options.headers,body:options.body?JSON.parse(options.body):null});
  if(url.pathname==='/v1/models')return Response.json({data:[{id:'claude-fixture'},{id:'invalid model'}]});
  return Response.json({content:[{type:'text',text:'{"ready":true}'}]});
 }});
 const path='/api/integrations/ai-models',key='sk-ant-fixture-secret';
 const draft={provider:'anthropic',model:'claude-fixture',key};
 assert.deepEqual((await c.api(path+'/catalog',{method:'POST',body:draft})).data.models,['claude-fixture']);
 assert.equal(requests[0].url,'https://api.anthropic.com/v1/models?limit=100');
 assert.equal((await c.api(path+'/test',{method:'POST',body:draft})).data.ok,true);
 assert.equal(requests[1].url,'https://api.anthropic.com/v1/messages');
 assert.equal(requests[1].headers['x-api-key'],key);
 assert.equal(requests[1].headers['anthropic-version'],'2023-06-01');
 assert.equal(requests[1].body.model,'claude-fixture');
 assert.match(requests[1].body.system,/JSON/);
 assert.deepEqual(requests[1].body.messages.map(row=>row.role),['user']);
 const current=(await c.api(path)).data;
 assert.equal(current.active,'default');
 assert.deepEqual(current.profiles,{});
 const saved=(await c.api(path,{method:'PUT',body:{...draft,activate:false}})).data;
 assert.equal(saved.active,'default');
 assert.deepEqual(saved.profiles.anthropic,{model:'claude-fixture',hasKey:true});
 assert.ok(!JSON.stringify(saved).includes(key));
 assert.equal((await c.api(path,{method:'PUT',body:{provider:draft.provider,model:draft.model}})).data.active,'anthropic');
 assert.equal((await c.api(path+'/test',{method:'POST',body:{}})).data.provider,'anthropic');
});
test('external writes need Bearer token and cannot use it as a browser session',async t=>{
 const c=await context(t);assert.equal((await c.ingest(c.input,'bad')).status,401);
 const r=await fetch(c.base+'/api/state',{headers:{cookie:'erp_session='+c.token.token,authorization:'Bearer '+c.token.token}});assert.equal(r.status,401);
 const manage=await fetch(c.base+'/api/integrations/tokens',{headers:{authorization:'Bearer '+c.token.token}});assert.equal(manage.status,401);
});
test('successful ingestion returns a receipt only and concurrent retries make one expense',async t=>{
 const c=await context(t);const before=(await c.api('/api/state')).data;const results=await Promise.all(Array.from({length:6},()=>c.ingest(c.input)));assert.equal(results.filter(r=>r.status===201).length,1);assert.equal(results.filter(r=>r.status===200&&r.data.duplicate).length,5);
 assert.ok(results.every(r=>!r.data.state&&!r.data.accounts));const after=(await c.api('/api/state')).data;assert.equal(after.logs.length,before.logs.length+1);assert.equal(currentBalance(after,c.accountID),currentBalance(before,c.accountID)-28.5);
});
test('reusing event id with changed content conflicts rather than silently overriding',async t=>{
 const c=await context(t);await c.ingest(c.input);assert.equal((await c.ingest({...c.input,amount:30})).status,409);
});
test('deleted ingested entries are not silently recreated on retry',async t=>{
 const c=await context(t);const first=await c.ingest(c.input);await c.api('/api/log/'+first.data.id,{method:'DELETE'});assert.equal((await c.ingest(c.input)).status,409);
});
test('account binding, expense scope and accepted entry types are enforced',async t=>{
 const c=await context(t);assert.equal((await c.ingest({...c.input,accountID:'another'})).status,403);assert.equal((await c.ingest({...c.input,kind:'income'})).status,403);assert.equal((await c.ingest({...c.input,kind:'transfer'})).status,422);
});
test('income can be explicitly enabled for a cash account',async t=>{
 const c=await context(t);const created=await c.api('/api/integrations/tokens',{method:'POST',body:{accountID:c.accountID,scope:'income-expense'}});assert.equal((await c.ingest({...c.input,kind:'income'},created.data.token)).status,201);
});
test('invalid amount, timezone, calendar date, future date and missing event id are rejected',async t=>{
 const c=await context(t);for(const patch of [{amount:0},{amount:-1},{amount:1.234},{amount:'NaN'},{occurredAt:'2026-10-01 12:00:00'},{occurredAt:'2026-02-30T12:00:00+08:00'},{occurredAt:'2099-01-01T00:00:00Z'},{externalId:''}])assert.equal((await c.ingest({...c.input,...patch})).status,422);
});
test('revocation, password changes, account disabling and expiration invalidate keys',async t=>{
 const c=await context(t);await c.api('/api/integrations/tokens/'+c.token.id,{method:'DELETE'});assert.equal((await c.ingest(c.input)).status,401);
 const registry=new IntegrationTokens(c.server.runtime),user=c.server.runtime.users.find(u=>u.id===c.user.id),state=await (await c.server.runtime.stateStoreFor(user)).load();
 const one=await registry.create(user,{accountID:c.accountID},state);user.passwordHash+='changed';await assert.rejects(()=>registry.verify(one.token),/密码/);user.passwordHash=user.passwordHash.slice(0,-7);
 const two=await registry.create(user,{accountID:c.accountID},state);user.disabled=true;await assert.rejects(()=>registry.verify(two.token),/账户不可用/);user.disabled=false;
 await registry.mutate(rows=>{rows.find(r=>r.id===two.id).expiresAt='2000-01-01T00:00:00Z';});await assert.rejects(()=>registry.verify(two.token),/过期/);
});
test('shared read-only permission and ledger reassignment invalidate writes',async t=>{
 const c=await context(t),registry=new IntegrationTokens(c.server.runtime),user=c.server.runtime.users.find(u=>u.id===c.user.id);user.sharedRole='read';await assert.rejects(()=>registry.verify(c.token.token),/权限/);user.sharedRole='';user.sharedLedger=true;await assert.rejects(()=>registry.verify(c.token.token),/权限/);
});
test('one user cannot list or revoke another user token',async t=>{
 const c=await context(t);const r=await fetch(c.base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'second_user',password:'test-secret-2026'})});const cookie=r.headers.get('set-cookie').split(';')[0];
 const listed=await c.api('/api/integrations/tokens',{headers:{cookie}});assert.deepEqual(listed.data.tokens,[]);assert.equal((await c.api('/api/integrations/tokens/'+c.token.id,{method:'DELETE',headers:{cookie}})).status,404);
});
test('official transaction IDs reconcile with later CSV import and vice versa',()=>{
 const initial=seededState(),token={id:'token',scope:'expense',accountID:'cmb_debit'},input={externalId:'e1',source:'wechat',transactionID:'WX123',kind:'expense',amount:20,title:'咖啡',occurredAt:'2026-10-01T12:00:00+08:00'};
 const added=ingestTransaction(initial,input,token);const row={importKey:'wechat:WX123',direction:'支出',amount:20,counterparty:'咖啡',occurredAt:input.occurredAt};assert.equal(importStatementRows(added.state,[row],'cmb_debit').skipped,1);
 const imported=importStatementRows(initial,[row],'cmb_debit');assert.equal(ingestTransaction(imported.state,input,token).result.duplicate,true);
 const mismatch={...input,amount:21};assert.throws(()=>ingestTransaction(imported.state,mismatch,token),/不同/);
});
test('token creation validates duration, ledger permission, supported currency and active token cap',async t=>{
 const c=await context(t);for(const body of [{days:0},{days:366},{scope:'admin'},{accountID:'missing'}])assert.equal((await c.api('/api/integrations/tokens',{method:'POST',body:{accountID:c.accountID,...body}})).status,422);
 const registry=new IntegrationTokens(c.server.runtime),user=c.server.runtime.users.find(u=>u.id===c.user.id),state=await (await c.server.runtime.stateStoreFor(user)).load();user.sharedRole='read';await assert.rejects(()=>registry.create(user,{accountID:c.accountID},state),/只读/);user.sharedRole='';
 for(let i=0;i<9;i++)await registry.create(user,{accountID:c.accountID},state);await assert.rejects(()=>registry.create(user,{accountID:c.accountID},state),/最多/);
});

const cardPurchase='淘宝买了厨房纸巾，花了19.6，使用的农业银行信用卡4826';
const cardPurchaseRequest=(c,text,messageId)=>c.api('/api/integrations/assistant',{method:'POST',body:{
  text,messageId,conversationId:'online-shopping',messageAt:'2026-12-01T13:20:00+08:00'}});
const exampleCard=(id,bankName,lastFour,kind='creditCard')=>({id,name:bankName==='中国农业银行'?'农行':'别名',bankName,lastFour,kind,currency:'CNY',openingBalance:0});

test('recognizes an online purchase, remembers the confirmed card once and excludes other banks and debit cards',async t=>{
  const c=await context(t),store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(s=>({...s,logs:[],accounts:[...s.accounts,exampleCard('ag-1','中国农业银行',''),exampleCard('ag-2','中国农业银行',''),
    exampleCard('other','招商银行','4826'),exampleCard('debit','中国农业银行','4826','cash')]}));
  const send=(text,id)=>cardPurchaseRequest(c,text,id);
  const pending=(await send(cardPurchase,'first')).data;
  assert.equal(pending.status,'pending_confirmation');
  assert.equal(pending.reason,'cardUnmatched');
  const p=pending.preview;
  assert.deepEqual([p.amount,p.title,p.category,p.merchant,p.cardRef.suffix],[19.6,'厨房纸巾','日用','淘宝','4826']);
  assert.equal((await store.load()).logs.length,0);
  const second=(await send(cardPurchase,'repeated-before-confirmation')).data;
  const confirm=(id,accountID,rememberCard)=>c.api('/api/integrations/message-log/'+id,{method:'POST',body:{action:'confirm',accountID,rememberCard}});
  assert.equal((await confirm(pending.confirmationId,'other',true)).status,422);
  assert.equal((await confirm(pending.confirmationId,'debit',true)).status,422);
  const booked=(await confirm(pending.confirmationId,'ag-2',true)).data;
  assert.equal(booked.status,'recorded');
  assert.equal((await send(cardPurchase,'first')).data.id,booked.id);
  assert.equal((await confirm(second.confirmationId,'ag-2',false)).data.reason,'duplicate');
  const nextText='昨天在京东买了洗衣液，实付35元，用农行信用卡4826支付';
  const receipts=await Promise.all([send(nextText,'second'),send(nextText,'second')]);
  assert.equal(receipts[0].data.operation,'auto');
  assert.equal(receipts[0].data.id,receipts[1].data.id);
  assert.equal((await send(nextText,'separate-same-purchase')).data.reason,'duplicate');
  const s=await store.load();
  assert.equal(s.accounts.find(a=>a.id==='ag-2').lastFour,'4826');
  assert.equal(s.accounts.find(a=>a.id==='ag-1').lastFour,'');
  assert.equal(s.logs.length,2);
  assert.ok(s.logs.every(l=>l.entries[0].accountID==='ag-2'));
  assert.equal(s.logs.find(l=>l.id===booked.id).memo,'淘宝');
  assert.equal(s.chatCaptures.find(r=>r.recordId===booked.id).rememberedCardSuffix,'4826');
  assert.equal(currentBalance(s,'ag-2'),54.6);
});

test('card digits cannot become an amount and unrelated amounts are not discarded',async()=>{
 const run=async(text,amountText)=>{
   const interpret=createChatInterpreter({ERP_CHAT_OLLAMA_MODEL:'fixture'},async()=>Response.json({message:{content:JSON.stringify({
     verdict:'single',kind:'expense',title:'厨房纸巾',amountText,accountText:'农业银行信用卡4826',dateText:'',category:'日用'})}}));
   return interpret(text,'2026-12-01T13:20:00+08:00',{allowAccountReview:true});
 };
 assert.equal((await run(cardPurchase,'19.6')).draft.amount,19.6);
 assert.equal((await run(cardPurchase,'4826')).field,'amount');
 assert.equal((await run('淘宝买了2包厨房纸巾，花了19.6，用农行信用卡4826','2')).field,'amount');
 assert.equal((await run('农行信用卡4826支付了19.6元，又买了一瓶15元','19.6元')).field,'amount');
 assert.equal((await run('农行信用卡支付4826元','4826元')).draft.amount,4826);
});

test('natural language purchases use the selected model across card word orders and identify it on receipts',async t=>{
  const variants=['招行7643信用卡','招商银行信用卡7643','招行尾号7643的信用卡','尾号7643的招行信用卡'];
  const calls=[];
  let unavailable=false;
  const c=await context(t,{model:'fixture:7b',chatFetch:async(url,options)=>{
    assert.equal(new URL(url).pathname,'/api/chat');
    const text=JSON.parse(options.body).messages.at(-1).content;
    calls.push(text);
    if(unavailable)throw new Error('unavailable');
    return Response.json({message:{content:JSON.stringify({verdict:'single',kind:'expense',title:'收纳盒',
      amountText:'22.80元',category:'日用',merchant:'杂货铺',dateText:'2026-12-01',accountText:'招商银行信用卡'})}});
  }});
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(s=>({...s,logs:[],accounts:[exampleCard('fixture-card','招商银行','7643')]}));
  for(const [index,ref] of variants.entries()){
    const text='今天在杂货铺挑了一个收纳盒，花了22.8，用的'+ref+'支付的';
    const result=(await cardPurchaseRequest(c,text,'spoken-'+index)).data;
    assert.equal(calls.at(-1),text.normalize('NFKC'));
    assert.equal(result.status,index?'pending_confirmation':'recorded');
    if(index)assert.equal(result.reason,'duplicate');
    assert.deepEqual([result.preview.parser,result.preview.model,result.preview.merchant,result.preview.cardRef.suffix,result.preview.amount],
      ['ollama','fixture:7b','杂货铺','7643',22.8]);
  }
  unavailable=true;
  const down=(await cardPurchaseRequest(c,'淘宝买了收纳盒，花了22.8，使用的招商银行信用卡7643','no-model')).data;
  assert.equal(down.field,'model');
  assert.equal(down.recognition.inference,'unavailable');
  assert.equal(calls.length,5);
  assert.equal((await store.load()).logs.length,1);
});

test('receipt evidence separates SKU, quantity, reference price, final price and independent payments',async()=>{
  const at='2026-12-01T13:20:00+08:00';
  async function interpret(text,amountText){
    const parse=createChatInterpreter({ERP_CHAT_OLLAMA_MODEL:'fixture:7b'},async()=>Response.json({message:{content:JSON.stringify({
      verdict:'single',kind:'expense',title:'A5方格本',amountText,category:'日用',dateText:'',accountText:'',merchant:''})}}));
    return parse(text,at,{allowAccountReview:true});
  }
  const purchase='文具店买了2本A5方格本，原价39.9元，实付25.8元，用建行尾号7643的信用卡';
  assert.equal((await interpret(purchase,'25.8')).draft.amount,25.8);
  for(const amount of ['39.9','7643','2','5'])assert.equal((await interpret(purchase,amount)).field,'amount');
  assert.equal((await interpret(purchase+'，另付运费8元','25.8')).field,'amount');
  assert.equal((await interpret('买了A5方格本，25.8，刷建行7643信用卡','25.80元')).draft.amount,25.8);
  assert.equal((await interpret('建行信用卡支付7643元买方格本','7643元')).draft.amount,7643);
});

test('model history retains the actual exchange and its independent ledger outcome, scoped to the caller',async t=>{
  let mode='valid',wireRequest,wireResponse,entered,release;
  const c=await context(t,{model:'journal-fixture:7b',chatFetch:async(_url,opts)=>{
    wireRequest=opts.body;
    if(mode==='wait'){entered();await new Promise(r=>{release=r;});}
    if(mode==='offline')throw Error('network offline');
    if(mode==='broken')return new Response('<temporary failure>',{status:503});
    const fields={verdict:'single',kind:'expense',title:'晾衣夹',amountText:mode==='badAmount'?'918':'18',category:'日用',dateText:'',accountText:'农行信用卡4826'};
    wireResponse='  '+JSON.stringify({model:'journal-fixture:7b',message:{content:JSON.stringify(fields)},eval_count:65})+'\n';
    return new Response(wireResponse);
  }});
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(s=>({...s,accounts:[exampleCard('test-card','中国农业银行','4826')],logs:[]}));
  const path='/api/integrations/model-history',text='买了晾衣夹，实付18元，用农行信用卡4826';
  const entries=async suffix=>(await c.api(path+(suffix||''))).data.items;
  await cardPurchaseRequest(c,'这个月花了多少','query');
  assert.deepEqual(await entries(),[]);
  const posted=(await cardPurchaseRequest(c,text,'initial')).data;
  const [first]=await entries();
  assert.equal(first.outcome,'recorded');assert.equal(first.transport,'ok');assert.equal(first.request,undefined);
  const detail=(await c.api(path+'/'+first.id)).data;
  assert.equal(detail.request,wireRequest);assert.equal(detail.response,wireResponse);
  assert.deepEqual([detail.channel,detail.stage,detail.original,detail.messageId,detail.reference,detail.endpoint],['web','capture',text,'initial',posted.id,'POST /api/chat']);
  const other=await fetch(c.base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'journal_other',password:'isolated-test-2026'})});
  const headers={cookie:other.headers.get('set-cookie').split(';')[0]};
  assert.deepEqual((await c.api(path,{headers})).data.items,[]);
  assert.equal((await c.api(path+'/'+first.id,{headers})).status,404);
  assert.equal((await c.api(path,{headers:{cookie:'',authorization:'Bearer '+c.token.token}})).status,401);
  for(const m of ['badAmount','broken','offline']){mode=m;await cardPurchaseRequest(c,text,m);}
  const problems=await entries('?status=problem');
  assert.deepEqual(problems.map(e=>[e.transport,e.http,e.outcome]),[['error',null,'needs_input'],['error',503,'needs_input'],['ok',200,'needs_input']]);
  assert.equal((await c.api(path+'/'+problems[1].id)).data.response,'<temporary failure>');
  assert.match((await c.api(path+'/'+problems[2].id)).data.reason,/金额/);
  assert.equal((await c.api(path,{method:'PUT',body:{enabled:false,days:7}})).status,200);
  mode='offline';await cardPurchaseRequest(c,text,'paused');assert.equal((await entries()).length,4);
  assert.equal((await c.api(path,{method:'PUT',body:{enabled:true,days:7}})).status,200);
  mode='wait';const started=new Promise(r=>{entered=r;});
  const pending=cardPurchaseRequest(c,text,'concurrent-clear');await started;
  assert.equal((await entries())[0].transport,'pending');
  await c.api(path,{method:'DELETE'});release();await pending;
  assert.deepEqual(await entries(),[]);
  assert.equal((await store.load()).logs.length,1);
});

test('model history survives reopening, redacts the configured key, pages, truncates and expires',async t=>{
  const {ModelJournal}=await import('../server/model-journal.js');
  const directory=await mkdtemp(join(tmpdir(),'model-history-'));
  let history=new ModelJournal(directory);
  t.after(async()=>{history.close();await rm(directory,{recursive:true,force:true});});
  const key='example-private-key',owner='fixture';
  for(let i=0;i<22;i++){
    history.begin(owner,{provider:'compat',model:'fixture',stage:'test',text:'test',body:'{"prompt":"'+key+'"}',key,endpoint:'POST /chat/completions'})(200,'Bearer other-test-token '+key+' '+'x'.repeat(67000),'');
  }
  history.close();history=new ModelJournal(directory);
  const first=history.list(owner,new URLSearchParams());
  assert.equal(first.items.length,20);assert.ok(first.next);
  const rest=history.list(owner,new URLSearchParams({before:first.next}));
  assert.equal(rest.items.length,2);assert.equal(rest.next,null);
  const detail=history.detail(owner,first.items[0].id);
  assert.equal(detail.responseCut,1);
  assert.equal(detail.request.includes(key),false);assert.equal(detail.response.includes(key),false);assert.equal(detail.response.includes('other-test-token'),false);
  history.database().prepare('UPDATE calls SET started=? WHERE id=?').run(Date.now()-10*86400000,detail.id);
  history.settings(owner,{enabled:true,days:7});
  assert.throws(()=>history.detail(owner,detail.id),{statusCode:404});
});

test('full card numbers require a secure origin and password and stay outside ledger responses', async t=>{
  const c=await context(t);
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(s=>({...s,accounts:[...s.accounts,exampleCard('vault-test','中国农业银行','4826'),exampleCard('debit-test','中国农业银行','4826','cash')]}));
  const path='/api/payment-cards/access',headers={origin:c.base,'sec-fetch-site':'same-origin'};
  const synthetic='1111222233334826';
  const save=(data,options={})=>c.api(path,{method:'POST',headers,body:{action:'save',accountID:'vault-test',password:'test-secret-2026',number:synthetic,...data},...options});
  const status=()=>c.api(path,{method:'POST',headers,body:{action:'status',accountID:'vault-test'}});
  assert.deepEqual((await status()).data,{stored:false});
  assert.equal((await save({}, {headers:{origin:'http://192.168.1.20'}})).status,403);
  assert.equal((await save({password:'wrong-password'})).status,403);
  assert.equal((await save({number:'1111222233334827'})).status,422);
  assert.equal((await save({})).data.saved,true);
  assert.deepEqual((await status()).data,{stored:true});
  assert.equal((await save({action:'reveal',password:'',number:undefined})).status,403);
  const reveal=await save({action:'reveal',number:undefined});
  assert.equal(reveal.data.number,synthetic);
  assert.equal(JSON.stringify((await c.api('/api/state')).data).includes(synthetic),false);
  const files=await readdir(join(c.directory,'card-vault'));
  assert.equal(files.filter(file=>file.endsWith('.enc')).length,1);
  const encrypted=await readFile(join(c.directory,'card-vault',files.find(file=>file.endsWith('.enc'))));
  assert.equal(encrypted.includes(Buffer.from(synthetic)),false);
  assert.equal((await save({action:'reveal'},{headers:{...headers,cookie:''}})).status,401);
  const other=await fetch(c.base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'vault_other',password:'synthetic-test-2026'})});
  const otherCookie=other.headers.get('set-cookie').split(';')[0];
  assert.equal((await save({accountID:'debit-test'})).data.saved,true);
  assert.equal((await save({accountID:'debit-test',action:'reveal'})).data.number,synthetic);
  assert.equal((await save({action:'reveal',password:'synthetic-test-2026'},{headers:{...headers,cookie:otherCookie}})).status,404);
});

test('bot console tracks relay proofs, isolates message tests and rotates or pauses existing tokens',async t=>{
  const c=await context(t);
  const body={channel:'telegram',senderId:'10021',conversationId:'bot-fixture-10021',chatType:'private'};
  const token=(await c.api('/api/integrations/tokens',{method:'POST',body:{channel:body.channel,senderId:body.senderId,
    accountMode:'auto',captureMode:'confirm',scope:'expense',name:'回调测试'}})).data;
  const store=await c.server.runtime.stateStoreFor(c.user);
  const before=await store.load(), path='/api/integrations/bots/'+token.id;
  const relay=(secret,event)=>c.api('/api/integrations/messages',{method:'POST',headers:{cookie:'',authorization:'Bearer '+secret},body:{...body,...event}});
  const testReply=await c.api(path+'/test',{method:'POST',body:{text:'午饭 38 元'}});
  assert.equal(testReply.data.simulated,true);
  assert.equal(testReply.data.status,'pending_confirmation');
  assert.equal(testReply.data.confirmationId,undefined);
  assert.deepEqual(await store.load(),before);
  assert.equal((await relay(token.token,{action:'probe',senderId:'forged'})).status,403);
  assert.equal((await relay(token.token,{action:'probe'})).data.status,'probe_ok');
  const query={action:'chat',messageId:'robot-query-test',messageAt:new Date().toISOString(),text:'本月花了多少？'};
  assert.equal((await relay(token.token,query)).data.status,'permission_required');
  const inbox='/api/integrations/bots/activity';
  const {items}= (await c.api(inbox)).data;
  assert.deepEqual(items.map(e=>[e.status,e.http]),[['permission_required',200],['probe_ok',200],['rejected',403]]);
  assert.ok(items.every(e=>e.token===token.id&&!e.senderId&&!e.original&&!e.reply));
  assert.deepEqual(items.map(e=>e.hasDetail),[1,0,0]);
  const hit=await c.api(inbox+'/search',{method:'POST',body:{query:'本月花'}});
  assert.equal(hit.status,200);assert.deepEqual(hit.data.items,[items[0]]);
  assert.deepEqual((await c.api(inbox+'/search',{method:'POST',body:{query:'%'}})).data.items,[]);
  assert.equal((await c.api(inbox+'/search',{method:'POST',body:{query:'大'.repeat(97)}})).status,422);
  const details=await c.api(inbox+'/'+items[0].id);
  assert.equal(details.data.original,query.text);
  assert.match(details.data.reply,/权限|查询/);
  assert.equal(details.data.messageId,query.messageId);
  const privateText='别保存 Bearer synthetic-token-one 和 sk-test-value-12345';
  await relay(token.token,{...query,text:privateText,senderId:'forged'});
  assert.equal((await c.api(inbox)).data.items[0].hasDetail,0);
  await relay(token.token,{...query,text:privateText,messageId:'redaction'});
  const redacted=(await c.api(inbox)).data.items[0];
  assert.equal((await c.api(inbox+'/'+redacted.id)).data.original,'别保存 [已隐藏的密钥] 和 [已隐藏的密钥]');
  const user=await fetch(c.base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'other_relay',password:'synthetic-test-2026'})});
  const headers={cookie:user.headers.get('set-cookie').split(';')[0]};
  assert.deepEqual((await c.api(inbox,{headers})).data.items,[]);
  assert.equal((await c.api(inbox+'/'+items[0].id,{headers})).status,404);
  assert.equal((await c.api(path+'/config',{headers,method:'POST',body:{action:'pause'}})).status,404);
  const change=action=>c.api(path+'/config',{method:'POST',body:{action}});
  assert.ok((await change('pause')).data.pausedAt);
  assert.equal((await relay(token.token,{action:'probe'})).status,403);
  assert.equal((await change('resume')).status,200);
  const replacement=(await change('rotate')).data;
  assert.equal(replacement.id,token.id);
  assert.notEqual(replacement.token,token.token);
  assert.equal((await relay(token.token,{action:'probe'})).status,401);
  assert.equal((await relay(replacement.token,{action:'probe'})).data.status,'probe_ok');
  const reader=(await c.api('/api/integrations/tokens',{method:'POST',body:{channel:body.channel,senderId:body.senderId,scope:'chat-read'}})).data;
  const readTest=await c.api('/api/integrations/bots/'+reader.id+'/test',{method:'POST',body:{text:query.text}});
  assert.equal(readTest.data.status,'answered');
  assert.equal((await relay(reader.token,query)).data.status,'answered');
  assert.equal((await c.api('/api/auth/password',{method:'PUT',body:{currentPassword:'test-secret-2026',newPassword:'updated-secret-2026'}})).status,200);
  const list=await c.api('/api/integrations/tokens');
  assert.equal(list.data.tokens.find(row=>row.id===token.id).invalidReason,'password_changed');
  const renewed=(await change('rotate')).data;
  assert.equal((await relay(renewed.token,{action:'probe'})).data.status,'probe_ok');
  assert.deepEqual(await store.load(),before);
});

test('DingTalk uses the explicit Yu’e Bao account in the original bread message',async t=>{
 const text='昨天花了10.9元买了个面包，用的支付宝余额宝';
 const c=await context(t,{model:'fixture-local',chatFetch:async(url,options)=>{
  assert.equal(JSON.parse(options.body).messages.at(-1).content,text.normalize('NFKC'));
  return Response.json({message:{content:JSON.stringify({
   verdict:'single',kind:'expense',title:'面包',amountText:'10.9元',category:'餐饮',dateText:'昨天',accountText:'支付宝余额宝',
  })}});
 }});
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(s=>({...s,accounts:[...s.accounts,
  {id:'yuebao-test',name:'余额宝',kind:'cash',openingBalance:100,currency:'人民币'},
  {id:'alipay-balance-test',name:'支付宝余额',kind:'restrictedAsset',openingBalance:60,currency:'人民币'}]}));
 const credentials=await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'dingtalk',senderId:'fixture_staff',
   scope:'income-expense',accountMode:'auto',captureMode:'auto'}});
 assert.equal(credentials.status,201);
 const message={action:'chat',channel:'dingtalk',senderId:'fixture_staff',conversationId:'receipt-tested',chatType:'private',
   messageId:'fixture-bread',messageAt:'2026-12-06T15:38:00+08:00',text};
 const reply=await c.api('/api/integrations/messages',{method:'POST',headers:{cookie:'',authorization:'Bearer '+credentials.data.token},body:message});
 assert.equal(reply.data.status,'recorded',JSON.stringify(reply.data));
 assert.equal(reply.data.preview.account,'余额宝');
 const logged=(await store.load()).logs.find(row=>row.id===reply.data.id);
 assert.deepEqual(logged.entries.map(e=>e.accountID),['yuebao-test']);
});

test('DingTalk splits swimming pass use and overtime into a linked visit and one expense',async t=>{
 const text='今天去游泳了，用了一次次卡，你核销一下吧，然后我出门的时候因为超时付了5块钱。';
 let calls=0;
 const c=await context(t,{model:'fixture-local',chatFetch:async(url,options)=>{
  const body=JSON.parse(options.body);
  assert.equal(body.messages.at(-1).content,text.normalize('NFKC'));
  assert.ok(body.format.properties.costType);
  calls++;
  return Response.json({message:{content:JSON.stringify({hobby:'游泳',feeTitle:'超时',costType:'venue'})}});
 }});
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(s=>({...s,hobbies:[{id:'swim',name:'游泳',status:'active',passes:[{id:'swim-pass',name:'泳池10次卡',total:10,used:2}]}],
   accounts:[...s.accounts,{id:'wallet',name:'微信余额',kind:'cash',openingBalance:100,currency:'人民币'}]}));
 const {data:credentials}=await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'dingtalk',senderId:'swim-staff',
   scope:'income-expense',accountMode:'auto',captureMode:'auto'}});
 assert.ok(credentials.token);
 const now=new Date().toISOString(),before=(await store.load()).logs.length;
 const send=(id,text,overrides={})=>c.api('/api/integrations/messages',{
  method:'POST',headers:{cookie:'',authorization:'Bearer '+credentials.token},
  body:{channel:'dingtalk',senderId:'swim-staff',conversationId:'swim-conversation',chatType:'private',
    action:'chat',messageId:id,messageAt:now,text,...overrides},
 });
 const first=(await send('swim-initial',text)).data;
 assert.equal(first.status,'pending_confirmation',JSON.stringify(first));
 assert.equal(first.preview.title,'游泳超时费');
 assert.equal(first.preview.amount,5);
 assert.equal(first.preview.category,'娱乐');
 assert.deepEqual(first.workflow.receipt,{count:1,remaining:7});
 assert.equal(first.requiresAccount,true);
 assert.equal(calls,0);
 const resent=(await send('swim-initial',text)).data;
 assert.equal(resent.confirmationId,first.confirmationId);
 const repeated=(await send('swim-retyped',text)).data;
 assert.equal(repeated.confirmationId,first.confirmationId);
 let state=await store.load();
 assert.equal(state.hobbies[0].passes[0].used,3);
 assert.equal(state.logs.length,before);
 const missing=await send('card-click','卡片点击确认',{action:'confirm',conversationId:'dingtalk-card',confirmationId:first.confirmationId});
 assert.equal(missing.status,200);
 assert.equal(missing.data.status,'pending_confirmation');
 assert.ok(missing.data.accountChoices.length);
 assert.equal((await store.load()).logs.length,before);
 const settled=(await send('swim-pay',first.confirmationId+' 微信余额')).data;
 assert.equal(settled.status,'recorded',JSON.stringify(settled));
 state=await store.load();
 assert.equal(state.hobbies[0].passes[0].used,3);
 assert.equal(state.logs.length,before+1);
 const log=state.logs.find(log=>log.id===settled.id);
 assert.equal(log.hobbyID,'swim');
 assert.equal(log.hobbyCostType,'venue');
 assert.equal(hobbySpendingReport(state,'swim').categories.find(row=>row.id==='venue').amount,5);
 assert.equal(currentBalance(state,'wallet'),95);
 const cardRetry=(await send('card-retry','卡片点击确认',{action:'confirm',conversationId:'dingtalk-card',confirmationId:first.confirmationId})).data;
 assert.equal(cardRetry.status,'recorded');
 assert.equal(cardRetry.duplicate,true);
 assert.equal((await store.load()).logs.length,before+1);
});

test('DingTalk completes yesterday’s swimming expense from the original message or a revised copy',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(s=>({...s,hobbies:[{id:'swim',name:'游泳',passes:[{id:'swim-pass',name:'泳池次卡',total:2,used:0}]}],
   accounts:[...s.accounts,{id:'visit-yuebao',name:'余额宝',kind:'cash',openingBalance:50,currency:'人民币'},
    {id:'visit-alipay',name:'支付宝余额',kind:'cash',openingBalance:80,currency:'人民币'}]}));
 const {data:credentials}=await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'dingtalk',senderId:'swim-staff',
   scope:'income-expense',accountMode:'auto',captureMode:'auto'}});
 const now=new Date().toISOString(),before=(await store.load()).logs.length;
 const send=(id,text)=>c.api('/api/integrations/messages',{method:'POST',headers:{cookie:'',authorization:'Bearer '+credentials.token},
  body:{channel:'dingtalk',senderId:'swim-staff',conversationId:'swim-visit',chatType:'private',action:'chat',messageId:id,messageAt:now,text}});
 const original='昨天去游泳了，用了一次次卡，你核销一下吧，然后我出门的时候因为超时付了5块钱，使用的余额宝。';
 const first=(await send('complete-visit',original)).data;
 assert.equal(first.status,'recorded',JSON.stringify(first));
 assert.equal(first.preview.account,'余额宝');
 assert.equal(first.preview.date,quickDate('昨天',now));
 assert.deepEqual(first.workflow.receipt,{count:1,remaining:1});
 const pending=(await send('no-source',original.replace('昨天','今天').replace('，使用的余额宝',''))).data;
 assert.equal(pending.status,'pending_confirmation');
 assert.deepEqual(pending.workflow.receipt,{count:1,remaining:0});
 const completed=(await send('add-source',original.replace('昨天','今天'))).data;
 assert.equal(completed.status,'recorded',JSON.stringify(completed));
 assert.equal(completed.preview.account,'余额宝');
 const retry=(await send('again',original.replace('昨天','今天'))).data;
 assert.equal(retry.duplicate,true);
 const latest=await store.load();
 assert.equal(latest.hobbies[0].passes[0].used,2);
 assert.equal(latest.logs.length,before+2);
 assert.equal(currentBalance(latest,'visit-yuebao'),40);
 assert.equal(currentBalance(latest,'visit-alipay'),80);
 assert.equal(latest.logs.find(log=>log.id===completed.id).hobbyID,'swim');
});

test('Business API catalog, named resources and atomic hobby visit obey read/write permissions',async t=>{
 const c=await context(t);
 const {data:read}=await c.api('/api/integrations/tokens',{method:'POST',body:{scope:'read'}});
 const authorization='Bearer '+read.token;
 const catalogue=await c.api('/api/v1/catalog',{headers:{cookie:'',authorization}});
 assert.equal(catalogue.status,200);
 assert.ok(catalogue.data.domains.some(d=>d.resources.some(record=>record.id==='hobbies')));
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(s=>({...s,hobbies:[{id:'swim',name:'游泳',passes:[{id:'pass',name:'次卡',total:10,used:2}]}]}));
 assert.equal((await c.api('/api/v1/records/hobbies/swim',{headers:{cookie:'',authorization}})).data.item.name,'游泳');
 const input={id:'clinic-visit',hobbyID:'swim',passID:'pass',count:1,day:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'}).format(new Date()),
  expense:{title:'超时费',amount:5,accountID:c.accountID}};
 const write=(body,options={})=>c.api('/api/v1/commands/hobby-visit',{method:'POST',body,...options});
 assert.equal((await write(input,{headers:{cookie:'',authorization}})).status,403);
 assert.equal((await write({...input,expense:{...input.expense,accountID:'missing'}})).status,422);
 assert.equal((await store.load()).hobbies[0].passes[0].used,2);
 const first=await write(input);
 assert.equal(first.status,201,JSON.stringify(first.data));
 assert.equal(first.data.redemption.remaining,7);
 assert.equal((await write(input)).data.duplicate,true);
 assert.equal((await write({...input,expense:{...input.expense,amount:6}})).status,409);
 assert.equal((await store.load()).hobbies[0].passes[0].used,3);
 assert.equal((await c.api('/api/v1/records/hobby-pass-uses')).data.items.length,1);
 const book=await c.api('/api/v1/records/books',{method:'POST',body:{id:'my-book',title:'接口测试',status:'planned'}});
 assert.equal(book.status,201,JSON.stringify(book.data));
 assert.equal((await c.api('/api/v1/records/books/my-book')).data.item.title,'接口测试');
});

test('rules skip both models, validated primary skips fallback, invalid amount escalates once',async t=>{
 const primary='fixture-small:7b',fallback='fixture-big:vision',attempts=[];
 const c=await context(t,{model:primary,chatFetch:async(url,options)=>{
  const request=JSON.parse(options.body),text=request.messages.at(-1).content;
  attempts.push({model:request.model,keepAlive:request.keep_alive});
  const amountText=text.includes('56元')?'56元':'39元';
  const response={verdict:'single',kind:'expense',title:'咖啡',amountText:text.includes('56元')&&request.model===primary?'66元':amountText,
    category:'餐饮',dateText:'',accountText:'微信余额'};
  return Response.json({message:{content:JSON.stringify(response)}});
 }});
 const store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(s=>({...s,accounts:[...s.accounts,{id:'wallet-fallback',name:'微信余额',kind:'cash',openingBalance:250}]}));
 const saved=await c.api('/api/integrations/ai-models/fallback',{method:'PUT',body:{model:fallback,enabled:true,vision:true}});
 assert.equal(saved.status,200);assert.equal(saved.data.model,primary);
 const actor={channel:'dingtalk',senderId:'fixture-hybrid',scope:'income-expense',accountMode:'auto',captureMode:'auto'};
 const token=(await c.api('/api/integrations/tokens',{method:'POST',body:actor})).data.token;
 const send=(text,messageId)=>c.api('/api/integrations/messages',{method:'POST',headers:{cookie:'',authorization:'Bearer '+token},
  body:{action:'chat',channel:actor.channel,senderId:actor.senderId,conversationId:'demo',chatType:'private',messageId,messageAt:new Date().toISOString(),text}});
 assert.equal((await send('今天交了电费20元，用微信余额','rule-case')).data.status,'recorded');
 assert.equal(attempts.length,0);
 const first=(await send('今天喝咖啡花了39元，用的是微信余额','normal-case')).data;
 assert.equal(first.status,'recorded');
 assert.deepEqual(attempts.map(row=>row.model),[primary]);
 const quick=(await send('今天买咖啡花了56元，用的是微信余额','quick-case')).data;
 assert.equal(quick.status,'recorded');
 assert.equal(quick.preview.parser,'template');
 assert.equal(attempts.length,1);
 const second=(await send('昨天喝咖啡花了56元，用的是微信余额','fallback-case')).data;
 assert.equal(second.status,'recorded',JSON.stringify(second));
 assert.equal(second.preview.amount,56);
 assert.match(second.preview.model,/备用/);
 assert.deepEqual(attempts.map(row=>row.model),[primary,primary,fallback]);
 // 备用模型保持常驻：卸载会让下一次调用付出几十秒的冷启动。
 assert.equal(attempts.at(-1).keepAlive,'5m');
 assert.equal((await c.api('/api/integrations/model-history?stage=fallback')).data.items[0].model,fallback);
 const historySearch=await c.api('/api/integrations/model-history/search',{method:'POST',body:{query:fallback.toUpperCase(),stage:'fallback'}});
 assert.equal(historySearch.status,200);assert.equal(historySearch.data.items[0].model,fallback);
 assert.ok(!('request' in historySearch.data.items[0]));
});

test('product codes inside a sentence do not count as a second amount',async()=>{
 const {structuredChatInterpreter}=await import('../server/chat-ollama.js');
 const now=new Date('2026-12-11T12:00:00+08:00');
 const answer=(patch)=>({verdict:'single',kind:'expense',merchant:'拼多多',purchaseKind:'none',purchaseName:'',dateText:'',accountText:'微信余额',...patch});
 const cases=[
  ['拼多多买了个HiFi双头3.5MM音频线，使用微信余额花费17.12元。',answer({title:'HiFi双头3.5MM音频线',amountText:'17.12元',category:'数码'}),17.12],
  ['买了个UV-K5对讲机花了168元，用的微信余额',answer({title:'UV-K5对讲机',amountText:'168元',category:'数码'}),168],
 ];
 for(const [text,fields,amount] of cases){
  const parsed=await structuredChatInterpreter(async()=>fields)(text,now,{allowAccountReview:true});
  assert.equal(parsed.ok,true,text);
  assert.equal(parsed.draft.amount,amount,text);
 }
 // 真正多出来的金额仍然要被拦下
 const conflict=await structuredChatInterpreter(async()=>answer({title:'咖啡',amountText:'39元',category:'餐饮'}))('咖啡39元，顺带买了本书45元，用的微信余额',now,{allowAccountReview:true});
 assert.equal(conflict.ok,false);
 assert.equal(conflict.field,'amount');
});

test('DingTalk screenshot saves one pending purchase, archives original privately and permits removing only the photo',async t=>{
 const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0ioAAAAASUVORK5CYII=';
 const model='fixture-multimodal:vision';
 let calls=0,result={decision:'identified',name:'读取灯 LX-32',category:'办公',price:''};
 const c=await context(t,{model:'fixture-primary:7b',chatFetch:async(url,options)=>{
  const request=JSON.parse(options.body);
  assert.equal(request.model,model);
  assert.equal(request.keep_alive,'5m');
  assert.equal(request.think,false);
  assert.ok(request.messages.at(-1).images[0].startsWith('iVBORw'));
  calls++;
  return Response.json({message:{content:JSON.stringify(result)}});
 }});
 await c.api('/api/integrations/ai-models/fallback',{method:'PUT',body:{model,enabled:true,vision:true}});
 const token=(await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'dingtalk',senderId:'fixture-screen',scope:'income-expense',captureMode:'auto',accountMode:'auto'}})).data.token;
 const payload={channel:'dingtalk',senderId:'fixture-screen',conversationId:'test-photo',chatType:'private',messageId:'picture-one',messageAt:new Date().toISOString(),image};
 const post=(body)=>c.api('/api/integrations/purchase-screenshots',{method:'POST',headers:{cookie:'',authorization:'Bearer '+token},body});
 assert.equal((await post({...payload,senderId:'stranger'})).status,403);
 assert.equal((await post({...payload,image:Buffer.from('HTML').toString('base64')})).status,422);
 const first=await post(payload);
 assert.equal(first.status,201,JSON.stringify(first.data));
 assert.equal(first.data.status,'saved');
 const path='/api/v1/possession-screenshots/'+first.data.id;
 const second=await post({...payload,messageId:'picture-two'});
 assert.ok(second.data.duplicate);
 assert.equal(second.data.id,first.data.id);
 assert.equal(calls,1);
 const list=await c.api('/api/v1/possession-screenshots');
 assert.match(list.data.items[0].name,/LX-32/);
 const photo=await fetch(c.base+path,{headers:{cookie:c.cookie}});
 assert.equal(photo.status,200);
 assert.equal(photo.headers.get('content-type'),'image/png');
 assert.equal(Buffer.from(await photo.arrayBuffer()).toString('base64'),image);
 const other=await fetch(c.base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'no_photos',password:'FixturePassword#123'})});
 const otherCookie=other.headers.get('set-cookie').split(';')[0];
 assert.equal((await fetch(c.base+path,{headers:{cookie:otherCookie}})).status,404);
 const visionHistory=await c.api('/api/integrations/model-history?stage=vision');
 const details=await c.api('/api/integrations/model-history/'+visionHistory.data.items[0].id);
 assert.match(details.data.request,/截图已单独留存/);
 assert.ok(!details.data.request.includes(image));
 const state=await c.api('/api/state');
 const item=state.data.possessions.find(row=>row.id===first.data.id);
 assert.equal(item.purchaseStatus,'planned');
 assert.equal(item.purchasePrice,null);
 assert.equal(item.screenshotSource,item.id);
 result={decision:'uncertain',name:'',category:'',price:''};
 // 另一张图来自同一个机器人，必须按选中的截图 ID 核对，不能误改上面的档案。
 const different=image.replace('AwMCAO','AwMCAQ');
 const pending=await post({...payload,image:different,messageId:'verify-on-web'});
 assert.equal(pending.data.status,'needs_input');
 const pendingPath='/api/v1/possession-screenshots/'+pending.data.id;
 const form={name:'露营灯',category:'工具',price:'88.30'};
 const preflight=(await c.api('/api/v1/possession-screenshots?status=pending')).data;
 assert.equal(preflight.total,2);assert.equal(preflight.pending,1);
 assert.equal(preflight.items[0].id,pending.data.id);
 assert.equal((await fetch(c.base+pendingPath,{method:'POST',headers:{cookie:otherCookie,'content-type':'application/json'},body:JSON.stringify(form)})).status,404);
 for(const patch of [{name:''},{category:'<script>'},{price:'-18'},{price:'88.302'}]){
   assert.equal((await c.api(pendingPath,{method:'POST',body:{...form,...patch}})).status,422);
 }
 const writes=await Promise.all([1,2].map(()=>c.api(pendingPath,{method:'POST',body:form})));
 assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
 const final=(await c.api('/api/state')).data;
 assert.equal(final.possessions.filter(r=>r.id===pending.data.id).length,1);
 const reviewed=final.possessions.find(r=>r.id===pending.data.id);
 assert.equal(reviewed.purchaseStatus,'planned');assert.equal(reviewed.purchasePrice,88.3);
 assert.equal(reviewed.screenshotSource,pending.data.id);
 assert.equal(reviewed.category,form.category);assert.equal(reviewed.name,form.name);
 assert.deepEqual(final.logs,state.data.logs);
 assert.equal((await c.api('/api/v1/possession-screenshots?status=pending')).data.items.length,0);
 assert.equal((await c.api(path,{method:'DELETE'})).status,200);
 assert.equal((await fetch(c.base+path,{headers:{cookie:c.cookie}})).status,404);
 assert.ok((await c.api('/api/state')).data.possessions.some(row=>row.id===item.id));
});

test('business grants share capabilities, receipts and lifecycle across HTTP and MCP',async t=>{
 const c=await context(t);
 const issue=async scope=>{
   const res=await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'api',scope,name:'合成客户端'}});
   assert.equal(res.status,201);return res.data;
 };
 const api=(token,path,method='GET',body)=>c.api(path,{method,headers:{cookie:'',authorization:'Bearer '+token},body});
 const tools=(token,method,params)=>api(token,'/mcp','POST',{jsonrpc:'2.0',id:1,method,params});
 const call=async(token,name,args)=>{
   const {data}=await tools(token,'tools/call',{name,arguments:args});
   assert.ok(!data.error && !data.result.isError,data.result?.content?.[0]?.text);
   return JSON.parse(data.result.content[0].text);
 };
 const {token:reader}=await issue('read'),{token:writer}=await issue('api-write'),owner=await issue('api-manage');
 const root='/api/v1/records/',catalog='/api/v1/catalog';
 const book={id:'shared-book',title:'测试书目',status:'planned'};
 assert.equal((await api(reader,root+'books','POST',book)).status,403);
 assert.equal((await api(c.token.token,catalog)).status,403);
 assert.equal((await api(writer,root+'books','POST',book)).status,201);
 assert.equal((await call(reader,'get_business_record',{resource:'books',id:book.id})).item.title,book.title);
 const scoped=await call(writer,'get_business_catalog',{resource:'books'});
 assert.deepEqual(scoped.domains[0].resources[0].allowed,['read','save']);
 assert.equal((await api(writer,root+'books/'+book.id+'/archive','POST')).status,403);
 assert.equal((await call(owner.token,'manage_business_record',{resource:'books',id:book.id,action:'archive'})).item.status,'archived');
 assert.equal((await api(owner.token,root+'books/'+book.id+'/restore','POST')).data.item.status,'planned');
 const log={id:'test-unified-expense',kind:'expense',amount:5,accountID:c.accountID,title:'合成消费'};
 assert.equal((await call(writer,'save_business_record',{resource:'transactions',data:log})).item.id,log.id);
 assert.equal((await api(writer,root+'transactions','POST',log)).data.duplicate,true);
 assert.equal((await api(writer,root+'transactions','POST',{...log,amount:7})).status,409);
 assert.equal((await api(writer,root+'transactions/'+log.id,'PATCH',{title:'更正标题'})).status,200);
 assert.equal((await api(writer,root+'transactions/'+log.id,'DELETE')).status,403);
 assert.equal((await tools(writer,'tools/call',{name:'manage_business_record',arguments:{resource:'transactions',action:'delete',id:log.id}})).data.error.code,-32602);
 assert.equal((await call(owner.token,'manage_business_record',{resource:'transactions',action:'delete',id:log.id})).deleted,true);
 assert.equal((await api(reader,root+'transactions/'+log.id)).status,404);
 assert.equal((await api(writer,root+'budgets','POST',{id:'client-budget',month:'2026-10',totalBudget:200})).data.item.id,'budget-2026-10');
 const fromRest=(await api(owner.token,catalog)).data;
 assert.equal(fromRest.domains.flatMap(domain=>domain.resources).length,43);
 assert.equal(fromRest.commands.length,18);
 assert.ok(fromRest.commands.some(c=>c.id==='steam-history'&&c.allowed));
 const steamPath='/api/v1/commands/steam-history',steam={id:'order-demo',orders:[['2026-01-01','测试收藏','购买\n支付宝','¥ 9.99']]};
 assert.equal((await api(reader,steamPath,'POST',steam)).status,403);
 assert.equal((await api(writer,root+'games','POST',{id:'steam-test',title:'测试收藏',platform:'steam'})).status,201);
 assert.equal((await api(writer,steamPath,'POST',steam)).data.added,1);
 assert.equal((await api(writer,steamPath,'POST',steam)).data.added,0);
 assert.equal((await api(reader,root+'game-costs')).data.items.find(row=>row.gameID==='steam-test').amount,9.99);
 assert.ok(['trip-ticket','trip-ticket-delete'].every(id=>fromRest.commands.some(c=>c.id===id&&c.allowed)));
 assert.equal((await api(writer,root+'financial-goal','POST',{id:'current',netWorth:100000})).data.item.netWorth,100000);
 assert.equal((await call(reader,'get_business_record',{resource:'financial-goal',id:'current'})).item.netWorth,100000);
 assert.ok(Array.isArray((await api(reader,root+'monthly-confirmations')).data.items));
 assert.equal((await tools(reader,'tools/call',{name:'get_business_record',arguments:{resource:'books',id:''}})).data.result.isError,true);
 const fromMcp=(await tools(owner.token,'tools/list')).data.result.tools;
 assert.deepEqual(fromRest.mcpTools,fromMcp);
 assert.equal((await c.api('/api/integrations/tokens/'+owner.id,{method:'DELETE'})).status,200);
 assert.equal((await api(owner.token,catalog)).status,401);
 assert.equal((await tools(owner.token,'tools/list')).status,401);
 const user=c.server.runtime.users.find(row=>row.id===c.user.id);user.sharedRole='read';
 assert.equal((await api(writer,catalog)).status,403);
 assert.equal((await api(reader,catalog)).status,200);
 assert.equal((await c.api('/api/integrations/tokens',{method:'POST',body:{scope:'api-manage',channel:'api'}})).status,403);
});

test('DingTalk meal transfer, consumption, account button selection, confirmation and callback replay',async t=>{
 // integrations/ 是私有目录，公开仓库不包含它；缺失时跳过，内部照常跑
 const dingtalk=await import('../integrations/dingtalk/action-card.mjs').catch(error=>{if(error?.code==='ERR_MODULE_NOT_FOUND')return null;throw error;});
 if(!dingtalk){t.skip('integrations/ 未包含在当前仓库');return;}
 const {createActionCards}=dingtalk;
 const {applyRecord,mealCardSummary}=await import('../Web/model.js');
 const c=await context(t),store=await c.server.runtime.stateStoreFor(c.user);
 await store.update(state=>applyRecord({...state,logs:[],accounts:[
  {id:'cash',kind:'cash',name:'现金',openingBalance:400},
  {id:'huabei',kind:'creditCard',name:'花呗',openingBalance:0,creditLimit:1000}
 ]},{recordType:'mealCard',id:'meal',name:'单位饭卡'}));
 const token=(await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'dingtalk',scope:'income-expense',senderId:'test',accountMode:'auto',captureMode:'auto'}})).data;
 const path='/api/integrations/messages',actor={channel:'dingtalk',senderId:'test',conversationId:'bot:1',chatType:'private'};
 const send=async(messageId,text)=> (await c.api(path,{method:'POST',headers:{authorization:'Bearer '+token.token,cookie:''},
  body:{...actor,action:'chat',messageId,messageAt:'2026-10-14T12:31:50.400Z',text}})).data;
 const topUp=await send('test-1','充了180块钱饭卡，使用的是支付宝花呗');
 assert.equal(topUp.status,'recorded',JSON.stringify(topUp));
 assert.equal(topUp.preview.mealCharge,true);
 const expense=await send('test-2','刷饭卡午餐 15 元');
 assert.equal(expense.status,'recorded',JSON.stringify(expense));
 const state=await store.load(),card=state.accounts.find(a=>a.id==='meal');
 assert.equal(currentBalance(state,'huabei'),180);
 assert.equal(mealCardSummary(state,card,'2026-10').spent,15);
 assert.equal(mealCardSummary(state,card,'2026-10').available,165);
 const draft=await send('test-3','饭卡充值 80 元');
 assert.equal(draft.status,'pending_confirmation',JSON.stringify(draft));
 assert.equal(draft.accountChoices?.length,2,JSON.stringify(draft));
 const cards=[];
 const bot=createActionCards({cardMode:'legacy',clientId:'robot',corpId:'corp',staffId:'test',erpToken:token.token,erpEndpoint:c.base+path},{
  sendReply:async()=>assert.fail("unexpected external call"),
  api:async (path,body)=>{if(path.endsWith('createAndDeliver'))cards.push(body);return {success:true,result:true};}
 });
 const pick=await bot.send(draft,'');
 const press=(id,key)=>bot.handle({data:JSON.stringify({type:'actionCallback',userId:'test',corpId:'corp',outTrackId:id,content:{cardPrivateData:{actionIds:[key]}}})});
 assert.equal((await press(pick,'confirm_cancel')).status,'selecting');
 assert.equal((await press(pick,'confirm_ok')).status,'selected');
 assert.equal((await store.load()).logs.length,2);
 assert.ok(cards[1].cardData.cardParamMap.markdown.includes(draft.accountChoices[1].label));
 assert.equal((await press(cards[1].outTrackId,'confirm_ok')).status,'recorded');
 assert.equal((await press(cards[1].outTrackId,'confirm_ok')).status,'recorded');
 assert.equal((await store.load()).logs.length,3);
 assert.equal(mealCardSummary(await store.load(),card).available,245);
 const cancel=await bot.send(await send('test-4','饭卡充值 70 元'),'');
 await press(cancel,'confirm_ok');
 assert.equal((await press(cards.at(-1).outTrackId,'confirm_cancel')).status,'cancelled');
 assert.equal((await store.load()).logs.length,3);
});

test('Apple daily summaries merge narrowly and the device credential cannot log an expense',async t=>{
 const c=await context(t);
 const token=await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'apple-health',scope:'health-write',days:365}});
 assert.equal(token.status,201);
 const write=(body,key=token.data.token)=>c.api('/api/integrations/apple/health',{method:'POST',headers:{cookie:'',authorization:'Bearer '+key},body});
 const date='2026-09-11';
 assert.equal((await write({date,steps:1300},c.token.token)).status,403);
 assert.equal((await write({date,steps:1300,tempHigh:24})).status,422);
 assert.equal((await write({date,sleepMinutes:1800})).status,422);
 assert.deepEqual((await write({date,steps:1300})).data,{ok:true,date});
 assert.equal((await write({date,sleepMinutes:421})).status,200);
 assert.deepEqual((await c.api('/api/daily-metrics')).data.dailyMetrics[date],{steps:1300,sleepMinutes:421});
 assert.equal((await c.ingest(c.input,token.data.token)).status,403);
});

test('Apple only binds to a unique existing writable reminder list and never searches again after pinning',async t=>{
 const apple=await import('../integrations/apple/native.mjs').catch(error=>{if(error?.code==='ERR_MODULE_NOT_FOUND')return null;throw error;});
 if(!apple){t.skip('integrations/ 未包含在当前仓库');return;}
 const {reminderBinding}=apple,dir=await mkdtemp(join(tmpdir(),'erp-pin-')),file=join(dir,'apple','pin');
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const list={id:'abababab-1234-5678-abcd-111111111111',writable:true};
 for(const rows of [[],[list,list],[{...list,writable:false}],[{id:'bad',writable:true}],null]){
   await assert.rejects(reminderBinding(async()=>rows,file),e=>e.inbox);
   assert.deepEqual(await readdir(dir),[]);
 }
 assert.equal(await reminderBinding(async()=>[list],file),list.id);
 assert.equal(await readFile(file,'utf8'),list.id);
 assert.equal(await reminderBinding(()=>assert.fail('must not find another list'),file),list.id);
 await writeFile(file,'invalid');
 await assert.rejects(reminderBinding(()=>assert.fail('must not replace a broken pin'),file),e=>e.inbox);
});

test('Apple bridge pins a single destination, retries safely, keeps the snapshot on failures and respects pauses',async t=>{
 const c=await context(t);
 const {data:{token}}=await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'dingtalk',senderId:'mac-test',scope:'income-expense',accountMode:'auto',captureMode:'auto'}});
 const route='/api/integrations/apple',app=body=>c.api(route,{method:'POST',body});
 const bridge=body=>c.api(route+'/bridge',{method:'POST',headers:{cookie:'',authorization:'Bearer '+token},body});
 const read=async()=>(await c.api(route)).data;
 assert.equal((await bridge({action:'pull'})).status,403);
 await writeFile(join(c.directory,'apple-bridge.sha256'),createHash('sha256').update(token).digest('hex'));
 const job={kind:'reminder',externalId:'test-1',title:'样例'};
 const first=await app(job),again=await app(job);
 assert.equal(again.data.id,first.data.id);
 const {data:{jobs}}=await bridge({action:'pull',inboxVersion:1});
 assert.equal(jobs.length,1);
 await bridge({action:'ack',id:jobs[0].id,ok:true});
 assert.equal((await app(job)).data.status,'sent');
 assert.equal((await bridge({action:'pull'})).data.jobs.length,0);
 const snapshot={action:'snapshot',kind:'reminder',binding:'000001',complete:true,systemDefault:true,
   rows:[{id:'old',title:'已完成',done:true},{id:'new',title:'无截止时间',done:false,due:''}]};
 assert.equal((await bridge(snapshot)).status,200);
 const current=await read();
 assert.equal(current.systemDefault,true);
 assert.equal(current.items.length,2);
 assert.deepEqual(current.items.map(r=>r.done).sort(),[0,1]);
 await bridge({...snapshot,error:'读取失败',rows:[]});
 assert.deepEqual((await read()).items,current.items);
 await app({action:'pause',kind:'reminder',paused:true});
 assert.equal((await app({...job,externalId:'blocked'})).status,409);
 assert.equal((await bridge({...snapshot,rows:[]})).data.paused,true);
 assert.deepEqual((await read()).items,current.items);
 await app({action:'pause',kind:'reminder',paused:false});
 await bridge({...snapshot,systemDefault:false,rows:[]});
 assert.equal((await read()).items.length,0);
 assert.equal((await read()).systemDefault,false);
});

test('SKU dimensions and counts stay in the product name and never authorize an extra amount',async()=>{
  const {structuredChatInterpreter,simplePurchase}=await import('../server/chat-ollama.js');
  const {quickAmount,parseQuickEntry}=await import('../Web/quick-entry.js');
  const when='2026-12-01T21:00:00+08:00';
  for(const sku of ['M5*16','M 5 × 16mm','M5x16','10×20×3厘米','35mm','100颗','8.5mm','A5','400ml']){
    const item=sku+'螺栓';
    const text='在淘宝买了'+item+'，实付12块钱。';
    const interpret=amountText=>structuredChatInterpreter(async()=>({verdict:'single',kind:'expense',title:item,
      amountText,category:'数码',dateText:'',accountText:'',merchant:'淘宝'}))(text,when,{allowAccountReview:true});
    assert.equal((await interpret('12块钱')).draft?.amount,12,text);
    assert.equal((await interpret('16元')).field,'amount',text);
    assert.equal(simplePurchase(text,when)?.draft?.category,'日用',text);
    assert.equal(simplePurchase(text.replace('，实付12块钱',''),when).field,'amount');
    assert.equal(parseQuickEntry(item+' 12元钱',{now:when}).draft.title,item);
  }
  assert.equal(quickAmount('11元钱'),11);
  const parse=structuredChatInterpreter(async()=>({verdict:'single',kind:'expense',title:'螺栓',amountText:'12',category:'',dateText:'',accountText:''}));
  for(const text of ['买了M5*16螺栓实付12元，另付快递4元','螺栓12元和零件35','螺栓3×12元','螺栓大概12元','螺栓12元到20元','螺栓12.09元','买了M5×12螺栓']){
    assert.equal((await parse(text,when)).ok,false,text);
    assert.ok(!simplePurchase(text,when)?.ok,text);
  }
});

async function botConversation(t,{auto=true}={}){
  let calls=0;
  const c=await context(t,{model:'fixture:local',chatFetch:async()=>{calls++;throw Error('No model required');}});
  const store=await c.server.runtime.stateStoreFor(c.user);
  await store.update(s=>({...s,logs:[],accounts:[
    {id:'cash',name:'现金',kind:'cash',openingBalance:500},
    {id:'wechat',name:'微信余额',kind:'cash',openingBalance:500},
    {id:'wallet',name:'余额宝',kind:'cash',openingBalance:500},
  ]}));
  const senderId='fixture-turns',path='/api/integrations/messages';
  const {data:token}=await c.api('/api/integrations/tokens',{method:'POST',body:{channel:'dingtalk',senderId,accountMode:'auto',scope:'income-expense',captureMode:auto?'auto':'confirm'}});
  const send=async(messageId,text,conversationId='store',messageAt='2026-12-01T23:59:51+08:00')=>
    (await c.api(path,{method:'POST',headers:{authorization:'Bearer '+token.token,cookie:''},
      body:{channel:'dingtalk',senderId,conversationId,chatType:'private',action:'chat',messageId,messageAt,text}})).data;
  return {send,store,calls:()=>calls,config:{clientId:'robot',corpId:'corp',staffId:senderId,erpToken:token.token,erpEndpoint:c.base+path}};
}

test('DingTalk uses one receipt across a repeated amount, a short payment source and a retry',async t=>{
  const {send,store,calls}=await botConversation(t);
  const sentence='拼多多买了M4*16的圆头螺丝，花了13块钱。';
  const first=await send('original',sentence);
  assert.equal(first.status,'pending_confirmation',JSON.stringify(first));
  assert.ok(first.offerPayment&&first.requiresAccount);
  assert.deepEqual([first.preview.title,first.preview.amount,first.preview.category,first.preview.merchant],['M4*16的圆头螺丝',13,'日用','拼多多']);
  assert.equal((await send('echo','13元钱')).confirmationId,first.confirmationId);
  assert.equal((await send('wrong-thread','13元钱','other')).status,'needs_input');
  assert.equal((await store.load()).logs.length,0);
  const result=await send('source','微信零钱');
  assert.equal(result.status,'recorded',JSON.stringify(result));
  assert.equal(result.preview.account,'微信余额');
  assert.equal((await send('echo2','13元钱')).duplicate,true);
  assert.equal((await send('original',sentence)).duplicate,true);
  assert.equal((await store.load()).logs.length,1);
  assert.equal((await store.load()).chatCaptures.length,1);
  assert.equal(calls(),0);
});

test('missing price across midnight keeps the original day, isolates conversations and expires',async t=>{
  const {send,store,calls}=await botConversation(t);
  const item='昨天在京东买了2盒M3×15mm螺母';
  const question=await send('item',item);
  assert.equal(question.field,'amount');
  assert.match(question.text,/螺母/);
  assert.equal((await send('other','15元钱','elsewhere')).status,'needs_input');
  const reply=await send('price','15元钱，使用的微信余额','store','2026-12-02T00:00:03+08:00');
  assert.equal(reply.status,'recorded',JSON.stringify(reply));
  assert.equal(reply.preview.date,'2026-11-30');
  assert.equal(reply.preview.amount,15);
  await send('next','买了螺丝，用余额宝','next');
  const second=await send('value','12块5','next');
  assert.equal(second.status,'recorded',JSON.stringify(second));
  assert.equal(second.preview.account,'余额宝');
  await send('timeout',item,'timeout');
  assert.equal((await send('late','14.8元','timeout','2026-12-02T00:20:00+08:00')).status,'needs_input');
  await send('cancel-test',item,'cancel');
  assert.equal((await send('cancel','取消','cancel')).status,'cancelled');
  assert.equal((await send('after','14元','cancel')).status,'needs_input');
  assert.equal((await send('amount-first','19元钱','reverse')).status,'needs_input');
  const reverse=await send('purpose','买了双面胶','reverse');
  assert.equal(reverse.preview.amount,19);
  assert.equal(reverse.status,'pending_confirmation');
  assert.equal((await store.load()).logs.length,2);
  assert.equal(calls(),0);
});

test('confirmation-only bot never treats an account name as permission to post',async t=>{
  const {send,store}=await botConversation(t,{auto:false});
  const draft=await send('create','今天拼多多买了M8*15螺丝，花了16块钱');
  assert.ok(!draft.offerPayment);
  const update=await send('account','余额宝');
  assert.equal(update.status,'pending_confirmation');
  assert.equal(update.accountUpdated,true);
  assert.equal((await store.load()).logs.length,0);
  assert.equal((await send('confirmed','确认')).status,'recorded');
});

test('Legacy DingTalk quick account confirmation binds only the displayed choice and switching cannot post',async t=>{
  const dingtalk=await import('../integrations/dingtalk/action-card.mjs').catch(err=>{if(err.code!=='ERR_MODULE_NOT_FOUND')throw err;});
  if(!dingtalk)return t.skip('private bridge unavailable');
  const {send,store,config}=await botConversation(t);
  const cards=[];
  const bot=dingtalk.createActionCards({...config,cardMode:'legacy'},{sendReply:async()=>assert.fail('unexpected external call'),
    api:async (path,body)=>{cards.push(body);return {success:true,result:true};}});
  const press=(id,button)=>bot.handle({data:JSON.stringify({type:'actionCallback',userId:config.staffId,corpId:config.corpId,
    outTrackId:id,content:{cardPrivateData:{actionIds:[button]}}})});
  const first=await send('first','淘宝买了M5*12螺丝，花了16块钱。');
  const id=await bot.send(first,'');
  assert.ok(id.length<=100);
  assert.equal(cards.at(-1).cardData.cardParamMap.btn_primary,'用此账户入账');
  assert.equal(await press(id.replace(first.accountChoices[0].key,first.accountChoices[1].key),'confirm_ok'),null);
  assert.equal((await press(id,'confirm_ok')).status,'recorded');
  await press(id,'confirm_ok');
  assert.equal((await store.load()).logs.length,1);
  const next=await send('second','淘宝买了M8*16螺丝，花了26块钱。');
  const picker=await bot.send(next,'');
  assert.equal((await press(picker,'confirm_cancel')).status,'selecting');
  assert.equal((await press(picker,'confirm_ok')).status,'selected');
  assert.equal((await store.load()).logs.length,1);
  const confirm=cards.findLast(c=>c.cardTemplateId).outTrackId;
  assert.ok(confirm.length<=100);
  assert.equal((await press(confirm,'confirm_ok')).status,'recorded');
  assert.equal((await store.load()).logs.length,2);
});

test('everyday shopping handles price before item, omitted particles, groceries and merchant-only payments without AI',async t=>{
 const {send,store,calls}=await botConversation(t);
 const samples=[
   ['昨天花了12.2元买了个面包，用的支付宝余额宝','面包','餐饮',12.2],
   ['今天去盒马买菜花了37.40元，用的支付宝余额宝','买菜','生鲜买菜',37.4],
   ['今天买水花了2.50元，微信余额','水','餐饮',2.5],
   ['拼多多买了个鞋垫花了80.72元，用的微信余额','鞋垫','服饰',80.72],
   ['昨天盒马消费88.3元，使用的支付宝余额宝','盒马购物','购物',88.3],
   ['淘宝买EVA鞋垫花了30.1元，支付宝余额宝','EVA鞋垫','服饰',30.1]
 ];
 for(const [i,[text,title,category,amount]] of samples.entries()){
   const reply=await send('purchase'+i,text);
   assert.equal(reply.status,'recorded',JSON.stringify(reply));
   assert.deepEqual([reply.preview.title,reply.preview.category,reply.preview.amount],[title,category,amount]);
 }
 const shoe='淘宝花了22.31元买了鞋后跟贴';
 const pending=await send('accessory',shoe);
 assert.equal(pending.status,'pending_confirmation');
 assert.equal(pending.preview.category,'服饰');
 assert.equal((await send('repeat-accessory',shoe)).confirmationId,pending.confirmationId);
 const choices=await send('confirm','确认'+pending.confirmationId);
 assert.equal(choices.confirmationId,pending.confirmationId);
 assert.ok(choices.accountChoices.length>=2);
 assert.equal((await send('pay',pending.confirmationId+' 支付宝余额宝')).status,'recorded');
 assert.equal((await send('retry','确认'+pending.confirmationId)).duplicate,true);
 assert.equal((await store.load()).logs.length,samples.length+1);
 assert.equal(calls(),0);
});

test('DingTalk dates follow the pending expense and pass receipt without a second deduction',async t=>{
 const {store,send,calls}=await botConversation(t);
 await store.update(s=>({...s,hobbies:[{id:'swim',name:'游泳',status:'active',passes:[{id:'pool',name:'游泳次卡',used:0,total:4}]}]}));
 const message='今天去游泳了，用了一次次卡，超时费6块5。';
 const entry=await send('swim',message,'swim','2026-12-02T00:15:00+08:00');
 assert.equal(entry.preview.amount,6.5);
 const again=await send('repeat',message,'swim','2026-12-02T00:15:20+08:00');
 assert.equal(again.confirmationId,entry.confirmationId);
 const correction=await send('day','是昨天消费的','swim','2026-12-02T00:16:00+08:00');
 assert.equal(correction.preview.date,'2026-12-01',JSON.stringify(correction));
 assert.equal(correction.workflow.day,correction.preview.date);
 assert.equal(correction.status,'pending_confirmation');
 const record=await send('paid','支付宝余额宝','swim','2026-12-02T00:16:20+08:00');
 assert.equal(record.status,'recorded');
 const state=await store.load();
 assert.equal(state.hobbyPassUses.length,1);
 assert.equal(state.hobbyPassUses[0].day,'2026-12-01');
 assert.equal(state.hobbies[0].passes[0].used,1);
 assert.equal(state.logs.length,1);
 assert.equal(state.logs[0].hobbyID,'swim');
 assert.equal(state.logs[0].occurredAt.slice(0,10),'2026-12-01');
 const fixed=await send('wrong','是今天消费的','swim','2026-12-02T00:17:20+08:00');
 assert.match(fixed.text,/已入账/);
 assert.equal((await store.load()).logs[0].occurredAt.slice(0,10),'2026-12-01');
 assert.equal(calls(),0);
});

test('an identical visit repeated after midnight is not a second pass use; cancellation never revives an expense',async t=>{
 const {send,store,config}=await botConversation(t);
 await store.update(s=>({...s,hobbies:[{id:'swim',name:'游泳',status:'active',passes:[{id:'pool',name:'泳池',used:0,total:3}]}]}));
 const text='今天去游泳了，用了一次次卡，离开时超时付了9元。';
 const one=await send('one',text,'late','2026-12-01T23:55:00+08:00');
 const two=await send('two',text,'late','2026-12-02T00:01:00+08:00');
 assert.equal(one.confirmationId,two.confirmationId);
 assert.equal((await store.load()).hobbies[0].passes[0].used,1);
 const next=await send('three',text,'late','2026-12-04T00:01:10+08:00');
 const resp=await fetch(config.erpEndpoint,{method:'POST',headers:{authorization:'Bearer '+config.erpToken,'content-type':'application/json'},
   body:JSON.stringify({action:'cancel',channel:'dingtalk',senderId:config.staffId,chatType:'private',conversationId:'dingtalk-card',confirmationId:next.confirmationId})});
 assert.equal((await resp.json()).status,'cancelled');
 const corrected=await send('fix','是昨天消费的','late','2026-12-04T00:03:20+08:00');
 assert.match(corrected.text,/仍为已取消/);
 const ledger=await store.load();
 assert.equal(ledger.logs.length,0);
 assert.equal(ledger.hobbies[0].passes[0].used,2);
 assert.deepEqual(ledger.hobbyPassUses.map(v=>v.day),['2026-12-01','2026-12-03']);
});

test('unclassified shopping preserves an independent draft when the model is down',async t=>{
 const {send,calls,store}=await botConversation(t);
 const response=await send('unknown','淘宝买了一个三脚支架，花了63元，用的微信余额');
 assert.equal(response.status,'pending_confirmation');
 assert.equal(response.preview.title,'三脚支架');
 assert.equal(response.preview.amount,63);
 assert.equal((await store.load()).logs.length,0);
 assert.equal(calls(),1);
});

test('metered service credits retain their name, and a retry after a title change only asks for review',async t=>{
  const {simplePurchase,structuredChatInterpreter}=await import('../server/chat-ollama.js');
  const {send,store,calls}=await botConversation(t);
  const msg='Nova API平台充值62元，使用微信余额支付';
  const first=await send('api-credit',msg);
  assert.equal(first.status,'recorded',JSON.stringify(first));
  assert.deepEqual([first.preview.title,first.preview.merchant,first.preview.amount,first.preview.category],['Nova API平台充值','Nova API平台',62,'数码']);
  assert.equal(first.preview.purchase,undefined);
  assert.equal((await store.load()).logs[0].counterparty,'Nova API平台');
  assert.equal(first.text.match(/Nova/g)?.length,1);
  await store.update(s=>({...s,logs:s.logs.map(l=>({...l,title:'充值'}))}));
  const retry=await send('api-retry',msg);
  assert.equal(retry.status,'pending_confirmation');
  assert.equal(retry.reason,'duplicate');
  const second=await send('api-other','昨天给星辰 API 充值了 22.6 元，用的微信余额');
  assert.deepEqual([second.status,second.preview.title,second.preview.date],['recorded','星辰 API充值','2026-11-30']);
  const third=await send('cloud','腾讯云充了45块，使用的余额宝');
  assert.equal(third.preview.title,'腾讯云充值');
  const missing=await send('pick-source','OpenAI 充值 60元');
  assert.ok(missing.requiresAccount&&missing.accountChoices?.length);
  assert.equal((await store.load()).logs.length,3);
  assert.equal(calls(),0);
  const when=new Date('2026-12-01T23:59:51+08:00');
  for(const text of ['想给星辰API充值80元','请给星辰API充值80元','Nova API充值50美元','自己钱包充值200元','支付宝余额充值80元','给饭卡充值200元','星辰API充值20元，优惠5元','闪电云服务充值30元又付了10元','给API平台充值多少了？','腾讯云计划充值100元','公司报销腾讯云充值30元']){
    assert.ok(!simplePurchase(text,when)?.ok,text);
  }
  const model=structuredChatInterpreter(async()=>({verdict:'single',kind:'expense',title:'充值',amountText:'23元',category:'数码',merchant:'星河算力',dateText:'',accountText:'微信余额'}));
  assert.equal((await model('星河算力充值23元，微信余额支付',when)).draft.title,'星河算力充值');
});

test('Mac reminder scan tolerates Objective-C nil completion and due dates without losing neighboring items',async t=>{
 const path=new URL('../integrations/apple/reminders.jxa',import.meta.url);
 let code;
 try{code=await readFile(path,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;t.skip('未安装 Mac 连接器');return;}
 const {runInNewContext}=await import('node:vm');
 const nil={isNil:()=>true,js:undefined},date=seconds=>({isNil:()=>false,timeIntervalSince1970:seconds});
 const calendar={isNil:()=>false,calendarIdentifier:'test',allowsContentModifications:true,title:'家底册收件箱'};
 const rows=[
  {calendarItemIdentifier:'1',title:'待办',dueDateComponents:nil,completionDate:nil,isCompleted:false},
  {calendarItemIdentifier:'2',title:'完成',dueDateComponents:{isNil:()=>false,date:date(10)},completionDate:date(20),isCompleted:true},
  {calendarItemIdentifier:'3',title:'时间缺失',dueDateComponents:{isNil:()=>false,date:date(NaN)},completionDate:nil,isCompleted:true}
 ];
 const store={calendarWithIdentifier:()=>calendar,defaultCalendarForNewReminders:calendar,
   predicateForRemindersInCalendars:()=>({}),fetchRemindersMatchingPredicateCompletion:(_,cb)=>cb({isNil:()=>false,items:rows})};
 const $={EKEventStore:{authorizationStatusForEntityType:()=>3,alloc:{init:store}},
   NSString:{stringWithContentsOfFileEncodingError:()=>JSON.stringify({listID:'test',withContext:true})},
   NSArray:{arrayWithObject:x=>[x]}};
 const ObjC={import:()=>{},unwrap:v=>v?.items||v};
 const result=JSON.parse(runInNewContext(code+'\nrun(["request.json"])',{ObjC,$},{timeout:1000}));
 assert.equal(result.systemDefault,true);
 assert.deepEqual(result.rows.map(r=>[r.dueDate,r.completionDate]),[['',''],['1970-01-01T00:00:10.000Z','1970-01-01T00:00:20.000Z'],['','']]);
});

test('证书原件按账本隔离、同证书去重，预览与下载保留原始字节，移除需写权限',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 const state=await store.load();
 const doc={id:'paper01',title:'测试证明',docType:'qualification'};
 await store.save({...state,documents:[doc]});
 const path='/api/document-files';
 const bytes=Buffer.from('%PDF-1.6\n1 0 obj\nendobj\n%%EOF\n');
 const item={documentID:doc.id,name:'../成绩单.pdf',data:bytes.toString('base64')};
 const upload=(body,headers={})=>c.api(path,{method:'POST',body,headers});
 assert.equal((await c.api(path,{headers:{cookie:''}})).status,401);
 assert.equal((await upload({...item,documentID:'not here'})).status,404);
 assert.equal((await upload({...item,data:Buffer.from('not a PDF file').toString('base64')})).status,422);
 assert.equal((await upload(item,{origin:'https://example.invalid'})).status,403);
 const one=await upload(item);assert.equal(one.status,201);
 assert.equal(one.data.file.ext,'pdf');assert.ok(!one.data.file.name.includes('/'));
 const again=await upload(item);assert.equal(again.data.duplicate,true);
 assert.equal(one.data.file.id,again.data.file.id);
 const file=path+'/'+one.data.file.id;
 const list=await c.api(path);
 assert.equal(list.data.files.length,1);
 assert.equal(list.data.files[0].data,undefined);
 for(const action of ['view','download']){
   const r=await fetch(c.base+file+'/'+action,{headers:{cookie:c.cookie}});
   assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/pdf');
   assert.match(r.headers.get('cache-control'),/no-store/);
   assert.match(r.headers.get('content-disposition'),action==='download'?/^attachment/:/^inline/);
   assert.ok(Buffer.from(await r.arrayBuffer()).equals(bytes));
 }
 const other=await fetch(c.base+'/api/auth/register',{method:'POST',headers:{cookie:c.cookie,'content-type':'application/json'},body:JSON.stringify({username:'other_user',password:'test-secret-2026'})});
 const cookie=other.headers.get('set-cookie').split(';')[0],user=(await other.json()).user;
 const otherStore=await c.server.runtime.stateStoreFor(user);
 await otherStore.save({...state,documents:[doc]});
 assert.equal((await c.api(path,{headers:{cookie}})).data.files.length,0);
 assert.equal((await c.api(file+'/download',{headers:{cookie}})).status,404);
 assert.equal((await c.api(file+'/delete',{headers:{cookie},method:'DELETE'})).status,404);
 assert.equal((await c.api(file+'/delete')).status,405);
 assert.equal((await c.api('/api/admin/users/'+user.id,{method:'PATCH',body:{sharedRole:'read'}})).status,200);
 assert.equal((await upload(item,{cookie})).status,403);
 assert.equal((await c.api(file+'/delete',{headers:{cookie},method:'DELETE'})).status,403);
 assert.equal((await c.api(file+'/delete',{method:'DELETE'})).status,200);
 assert.equal((await c.api(path)).data.files.length,0);
 assert.deepEqual((await store.load()).logs,state.logs);
});

test('证书 ZIP 只包含所选原件和脱敏清单，档案重名也不覆盖，缺件仅列清单',async t=>{
 const c=await context(t);
 const store=await c.server.runtime.stateStoreFor(c.user);
 const before=await store.load();
 const docs=['one','two','three','missing'].map(id=>({id,title:id==='three'?'不应导出':'=重名/档案',number:'PRIVATE12345',notes:'PRIVATE-INFO',docType:'qualification',issuer:'测试,机构'}));
 await store.save({...before,documents:docs});
 const path='/api/document-files';
 for(const id of ['one','two','three']){
   const res=await c.api(path,{method:'POST',body:{documentID:id,name:'样例.pdf',data:Buffer.from('%PDF-1.4\n'+id+'\n%%EOF').toString('base64')}});
   assert.equal(res.status,201);
 }
 const bundle=(ids,language)=>fetch(c.base+path+'/export',{method:'POST',headers:{cookie:c.cookie,'content-type':'application/json'},body:JSON.stringify({ids,language})});
 assert.equal((await bundle([])).status,422);
 assert.equal((await bundle(['unknown'])).status,422);
 const r=await bundle(['one','two','one','missing']);
 assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/zip');
 const blob=Buffer.from(await r.arrayBuffer());
 assert.equal(blob.readUInt32LE(0),0x04034b50);
 assert.equal(blob.readUInt16LE(blob.length-12),3);
 const text=blob.toString();
 assert.match(text,/证书清单\.csv/);assert.match(text,/"'=重名\/档案"/);
 assert.match(text,/01 =重名_档案\/01 样例\.pdf/);assert.match(text,/02 =重名_档案\/01 样例\.pdf/);
 assert.doesNotMatch(text,/PRIVATE|不应导出|three/);
 const en=Buffer.from(await (await bundle(['one','missing'],'en')).arrayBuffer()).toString();
 assert.match(en,/Documents\.csv/);
 assert.match(en,/"Title","Type","Year"/);
 assert.match(en,/"Qualifications"/);
 assert.match(en,/"测试,机构"/);
 assert.match(en,/01 =重名_档案\/01 样例\.pdf/);
 assert.doesNotMatch(en,/PRIVATE|不应导出|three|证书清单/);
});

test('凭证库启动时修正 NAS 继承的宽松文件权限',async t=>{
 if(process.platform==='win32')return t.skip('Windows 使用 ACL');
 const {DocumentFiles}=await import('../server/document-files.js');
 const {chmod,stat}=await import('node:fs/promises');
 const dir=await mkdtemp(join(tmpdir(),'erp-file-mode-')),file=join(dir,'document-files.sqlite');
 const store=new DocumentFiles(dir);
 t.after(async()=>{store.db?.close();await rm(dir,{recursive:true,force:true});});
 await writeFile(file,'');await chmod(file,0o755);
 store.database();
 assert.equal((await stat(file)).mode&0o777,0o600);
});

test('公开基准汇率按小时合并请求，拒绝异常响应且不传送账本数据',async()=>{
  const {createReferenceRates}=await import('../server/reference-rates.js');
  let calls=0,now=1830000000000;
  const stub=async(url,options)=>{
    assert.equal(url,'https://open.er-api.com/v6/latest/CNY');
    assert.deepEqual(options.headers,{accept:'application/json'});
    assert.equal(options.body,undefined);assert.equal(options.redirect,'error');
    return {ok:true,json:async()=>({result:'success',base_code:++calls===2?'USD':'CNY',rates:{USD:.15,CNY:1,EUR:0,AUD:-7,CAD:'1',Other:.9},time_last_update_unix:now/1000})};
  };
  const request=createReferenceRates({fetchImpl:stub,clock:()=>now});
  const [one,two]=await Promise.all([request(),request()]);assert.equal(one,two);
  assert.deepEqual(one.rates,{USD:.15,CNY:1});assert.equal(one.asOf,new Date(now).toISOString());
  await request();assert.equal(calls,1);now+=3600001;
  await assert.rejects(request,/基准/);await request();assert.equal(calls,3);
});
