import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {applyRecord,applyLog} from '../Web/model.js';import {starterState} from '../server/persistence.js';
import {Companion,CompanionStore,lookup,proposal,unsupported,normalizePrefs} from '../server/companion.js';
import {FinanceAssistant} from '../server/finance-assistant.js';import {ChatCapture} from '../server/chat-capture.js';
import {companionBrief,learned} from '../Web/companion-model.js';import {financeDay,addFinanceDays} from '../Web/recurrence.js';
const today=financeDay();
const fresh=()=>applyRecord(applyRecord(starterState(),{recordType:'book',id:'b1',title:'三体',status:'reading',totalPages:300,currentPage:20}),{recordType:'document',id:'d1',title:'护照',docType:'passport',number:'E12345678',expiresAt:addFinanceDays(today,3)});
async function setup(t,replies,{cloud=false,state=fresh()}={}){
  const directory=await mkdtemp(join(tmpdir(),'erp-companion-')),sent=[];
  const client=replies&&{provider:cloud?'openai':'ollama',model:'m1',label:cloud?'OpenAI':'Ollama',cloud,run:async request=>{sent.push(request);const next=replies.shift();if(next instanceof Error)throw next;return next;}};
  const models={resolve:async()=>client||null,tryModels:async(id,work,accept)=>{if(!client)return {};try{const value=await work(client);return accept(value)?{value,client}:{value:undefined,client};}catch(error){return {error};}}};
  let live=state;const userStore={load:async()=>live,update:async change=>live=change(live)};
  const bot=new Companion({directory,models,finance:new FinanceAssistant({capture:new ChatCapture(models),models})});
  t.after(async()=>{bot.store.close();await rm(directory,{recursive:true,force:true});});
  const actor={id:'web:u',userID:'u',channel:'web',senderId:'u',scope:'income-expense',accountMode:'auto',captureMode:'confirm',assistantRead:true,analysisScope:'s'};
  const ask=text=>bot.chat({text,messageId:'m-'+Math.random(),conversationId:'c1',messageAt:new Date().toISOString(),channel:'web',senderId:'u',chatType:'private'},actor,userStore,async()=>{});
  return {bot,ask,sent,userStore,actor,state:()=>live};
}
const turn=(value={})=>({say:'',look:[],do:[],ask:[],...value});

test('the model looks things up before answering and never receives document numbers',async t=>{
  const {ask,sent}=await setup(t,[turn({look:[{what:'records',where:'documents',q:'护照'}]}),turn({say:'护照三天后到期，要不要我加个待办？',ask:['还有哪些要到期']})]);
  const {turn:reply}=await ask('护照还能用多久');
  assert.match(reply.text,/护照/);assert.deepEqual(reply.looked,['records']);assert.deepEqual(reply.followUps,['还有哪些要到期']);
  assert.equal(sent.length,2);assert.ok(sent[1].text.includes('护照'));assert.ok(!sent.some(r=>r.text.includes('E12345678')));
});
test('changes wait for approval, run once and refuse to overwrite a later edit',async t=>{
  const {ask,bot,userStore,state}=await setup(t,[turn({say:'要不要改到 80 页？',do:[{kind:'edit',where:'books',id:'b1',fields:{currentPage:80,id:'hack',createdAt:'x'}},{kind:'task',title:'读三体',day:addFinanceDays(today,1),time:'21:00',repeat:'daily'}]}),turn({say:'再改一次',do:[{kind:'edit',where:'books',id:'b1',fields:{currentPage:120}}]})]);
  await ask('三体我读到 80 页了，每天提醒我读');
  assert.equal(state().books[0].currentPage,20);assert.equal((state().tasks||[]).length,0);
  const pending=bot.store.acts('u','pending');assert.equal(pending.length,2);
  const book=pending.find(a=>a.op.resource==='books');assert.deepEqual(book.rows.map(r=>[r.from,r.to]),[['20','80']]);assert.deepEqual(Object.keys(book.op.fields),['currentPage']);
  await bot.decide('u',userStore,{id:book.id,decision:'approve'});assert.equal(state().books[0].currentPage,80);assert.equal(state().books[0].title,'三体');
  await assert.rejects(bot.decide('u',userStore,{id:book.id,decision:'approve'}),/处理过/);
  await bot.decide('u',userStore,{id:pending.find(a=>a.op.kind==='task').id,decision:'approve'});assert.equal(state().tasks[0].source,'assistant');assert.equal(state().tasks[0].repeat,'daily');
  await ask('改到 120');await userStore.update(s=>applyRecord(s,{...s.books[0],recordType:'book',currentPage:90}));
  await assert.rejects(bot.decide('u',userStore,{id:bot.store.acts('u','pending')[0].id,decision:'approve'}),/改过/);assert.equal(state().books[0].currentPage,90);
});
test('ledger, accounts and budgets are out of reach for proposals',()=>{
  const state=fresh();
  for(const where of ['transactions','accounts','budgets','loans','commitments','payslips','constructor'])assert.equal(proposal(state,{kind:'add',where,fields:{title:'x',amount:1}},today),null);
  assert.equal(proposal(state,{kind:'edit',where:'books',id:'missing',fields:{currentPage:2}},today),null);
  assert.match(proposal(state,{kind:'edit',where:'books',id:'b1',fields:{currentPage:900}},today).error,/不能超过/);
  assert.equal(state.books[0].currentPage,20);
});
test('spending sentences keep using the bookkeeping flow without the chat model',async t=>{
  const {ask,sent,bot}=await setup(t,[]);
  const {turn:reply}=await ask('午饭 38 元');assert.equal(reply.via,'ledger');assert.equal(sent.filter(r=>r.stage==='companion').length,0);
  assert.equal(bot.finance.isCapture('提醒我明天支付 200 元电费'),false);assert.equal(bot.finance.isCapture('本月花了多少'),false);
});
test('cloud models stay silent until the user agrees',async t=>{
  const {ask,bot,sent}=await setup(t,[null,turn({say:'好的，我在。'})],{cloud:true});
  const first=await ask('陪我聊聊读书');assert.equal(sent.filter(r=>r.stage==='companion').length,0);assert.equal(first.turn.needsConsent,true);
  bot.store.savePrefs('u',{cloud:'openai/m1'});const {turn:reply}=await ask('陪我聊聊读书');assert.equal(reply.text,'好的，我在。');
});
test('unsupported amounts are flagged instead of being passed off as facts',async t=>{
  const {ask}=await setup(t,[turn({say:'你这个月花了 8888 元。'})]);assert.equal((await ask('随便说说')).turn.unverified,true);
  assert.deepEqual(unsupported('共 1.2 万元，其中 ¥3,000','12000 3000.00'),[]);assert.deepEqual(unsupported('花了 50 块','49'),[50]);
});
test('a failed model call stays visible in the conversation',async t=>{
  const {ask,bot}=await setup(t,[Object.assign(new Error('模型请求超时。'),{statusCode:502})]);
  await assert.rejects(ask('你好呀'));const last=bot.store.turns('u').at(-1);assert.equal(last.failed,true);assert.equal(last.role,'bot');
});
test('memory belongs to its owner, can be edited and refuses secrets',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'erp-mind-')),mind=new CompanionStore(directory);t.after(async()=>{mind.close();await rm(directory,{recursive:true,force:true});});
  const note=mind.remember('a','不吃辣','learned');assert.equal(mind.notes('b').length,0);assert.equal(mind.remember('a','不吃辣').id,note.id);
  assert.equal(mind.remember('a','少吃辣','me',note.id).text,'少吃辣');assert.throws(()=>mind.remember('b','x y','me',note.id),/不在了/);
  assert.throws(()=>mind.remember('a','我的卡 6222 0212 3456 7890'),/不要放进/);mind.forget('b',note.id);assert.equal(mind.notes('a').length,1);mind.erase('a');assert.equal(mind.notes('a').length,0);
  assert.throws(()=>normalizePrefs({morning:{on:true,time:'25:00'}}),/有效/);
});
test('scheduled messages go out once, inside their window and outside quiet hours',async t=>{
  const {bot,userStore}=await setup(t,null);await userStore.update(s=>({...s,notificationSettings:{channels:[{id:'c',type:'bark',name:'手机',enabled:true,url:'https://api.day.app/KEY/'}]}}));
  const posts=[],fetchImpl=async(url,init)=>{posts.push(JSON.parse(init.body));return {ok:true,json:async()=>({code:200})};};
  const at=time=>new Date(today+'T'+time+':00+08:00');bot.store.savePrefs('u',{morning:{on:true,time:'08:30'}});
  assert.equal(await bot.tick('u',userStore,{reference:at('08:00'),fetchImpl}),null);
  assert.equal(await bot.tick('u',userStore,{reference:at('12:10'),fetchImpl}),null);
  assert.equal((await bot.tick('u',userStore,{reference:at('08:35'),fetchImpl})).reports[0].status,'success');
  assert.equal(await bot.tick('u',userStore,{reference:at('08:40'),fetchImpl}),null);assert.equal(posts.length,1);assert.match(posts[0].title,/晨报/);
  await userStore.update(s=>({...s,notificationSettings:{...s.notificationSettings,quietStart:21,quietEnd:7}}));bot.store.savePrefs('u',{evening:{on:true,time:'21:30'}});
  assert.equal(await bot.tick('u',userStore,{reference:at('21:35'),fetchImpl}),null);
});
test('signals explain themselves and can be put aside',()=>{
  let state=starterState();const account=state.accounts.find(a=>a.kind==='cash').id;
  for(let i=0;i<8;i++)state=applyLog(state,{kind:'expense',title:'午饭',amount:30+i,accountID:account,transactionCategory:'餐饮',occurredAt:addFinanceDays(today,-20-i*3)+'T12:00:00+08:00'});
  state=applyLog(state,{kind:'expense',id:'big',title:'聚餐',amount:600,accountID:account,transactionCategory:'餐饮',occurredAt:addFinanceDays(today,-1)+'T12:00:00+08:00'});
  const brief=companionBrief(state),row=brief.watch.find(r=>r.key==='large:big');assert.ok(row);assert.match(row.why,/一般/);assert.ok(row.route.view);
  assert.ok(!companionBrief(state,{feedback:{[row.key]:{until:addFinanceDays(today,2)}}}).watch.some(r=>r.key===row.key));
  assert.ok(learned(state,today).some(r=>r.key==='shop'&&/午饭/.test(r.text)));
});
test('ledger lookups are bounded and read only',()=>{
  const state=fresh(),before=JSON.stringify(state),result=lookup(state,{what:'ledger',from:today.slice(0,4)+'-01-01'});
  assert.ok(result.biggest.length<=12);assert.equal(JSON.stringify(state),before);assert.match(lookup(state,{what:'records',where:'accounts'}).error,/没有/);assert.ok(!JSON.stringify(lookup(state,{what:'records',where:'documents'})).includes('E12345678'));
});
