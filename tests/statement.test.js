import test from 'node:test';
import assert from 'node:assert/strict';
import { aiSpending } from '../Web/ai-spending.js';
import { digitalCenterHTML } from '../Web/digital-center.js';
import { parseStatementCSV } from '../Web/model.js';

// 两个平台导出的原始文件都在明细表头前留了若干行说明（昵称、时间范围、汇总）。
// 这里用接近真实导出的样本：只要解析器认表头，就不该被上面的说明行干扰。
const WECHAT_OFFICIAL = `微信支付账单明细,,,,,,,,,,
微信昵称：[某某],,,,,,,,,,
起始时间：[2026-01-01 00:00:00] 终止时间：[2026-01-31 23:59:59],,,,,,,,,,
导出类型：[全部],,,,,,,,,,
导出时间：[2026-02-01 10:00:00],,,,,,,,,,
,,,,,,,,,,
共 3 笔记录,,,,,,,,,,
收入：1 笔 200.00 元,,,,,,,,,,
支出：2 笔 235.00 元,,,,,,,,,,
----------------------微信支付账单明细列表--------------------,,,,,,,,,,
交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注
2026-01-05 12:30:00,商户消费,某餐厅,午餐,支出,¥35.00,零钱,支付成功,4200001234202601051234567890,100012026010512345,/
2026-01-06 09:15:00,转账,张三,转账备注,收入,¥200.00,零钱,已存入零钱,1000050001202601061234567890,100012026010612345,/
2026-01-07 18:00:00,商户消费,某超市,日用品,支出,¥200.00,零钱,支付成功,4200001234202601071234567890,100012026010712345,/`;

const ALIPAY_OFFICIAL = `支付宝交易明细查询,,
账号：[某某@example.com],,
起始日期：[2026-01-01 00:00:00] 终止日期：[2026-01-31 23:59:59],,
导出时间：[2026-02-01 10:00:00],,
,,
交易时间,交易分类,交易对方,对方账号,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号,商家订单号,备注
2026-01-05 12:30:00,餐饮美食,某餐厅,xxx@example.com,午餐,支出,35.00,余额宝,交易成功,2026010522001234567890123456,2026010512345,/
2026-01-08 20:00:00,转账红包,某某,xxx,收到红包,收入,88.00,余额,交易成功,2026010822001234567890123457,2026010812346,/`;

test('wechat official export: header found after the preamble, transfer row parked for review', () => {
  const parsed = parseStatementCSV(WECHAT_OFFICIAL);
  assert.equal(parsed.kind, 'wechat');
  assert.equal(parsed.rows.length, 2, '两笔商户消费应可导入');
  assert.equal(parsed.needsReview, 1, '「转账」属于资金往来，先不计入，等用户核对');
  assert.equal(parsed.rows[0].amount, 35);
  assert.equal(parsed.rows[0].direction, '支出');
  // 交易单号做去重键，同一份账单重复导入不会翻倍
  assert.equal(parsed.rows[0].importKey, 'wechat:4200001234202601051234567890');
  // 时间统一成 ISO（+08:00），避免不同设备时区把日期算错一天
  assert.equal(parsed.rows[0].occurredAt, '2026-01-05T04:30:00.000Z');
});

test('alipay official export: extra columns (对方账号) do not break column mapping', () => {
  const parsed = parseStatementCSV(ALIPAY_OFFICIAL);
  assert.equal(parsed.kind, 'alipay');
  assert.equal(parsed.rows.length, 1, '「转账红包」属于资金往来，先不计入');
  assert.equal(parsed.needsReview, 1);
  assert.equal(parsed.rows[0].direction, '支出');
  assert.equal(parsed.rows[0].amount, 35);
  assert.equal(parsed.rows[0].importKey, 'alipay:2026010522001234567890123456');
});

test('time and amount variants from older exports', () => {
  const csv = '交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号\n2026/1/5 12:30,商户消费,店,货,支出,-35.00,零钱,支付成功,T1';
  const parsed = parseStatementCSV(csv);
  assert.equal(parsed.rows.length, 1, '负号金额应取绝对值，方向由「收/支」决定');
  assert.equal(parsed.rows[0].amount, 35);
  assert.ok(parsed.rows[0].occurredAt.startsWith('2026-01-05'), parsed.rows[0].occurredAt);
});

test('missing required column names the column instead of failing vaguely', () => {
  const csv = '交易时间,交易类型,交易对方,商品,收/支,金额(元)\n2026-01-05 12:30,商户消费,店,货,支出,35';
  assert.throws(() => parseStatementCSV(csv), /缺少必需的列：交易单号/);
});

test('summary-only export is rejected as not a detail statement', () => {
  assert.throws(() => parseStatementCSV('月份,收入,支出\n2026-01,1000,800'), /找不到表头行/);
});

test('imported purchases feed asset views once, including partial refunds and reversible classification',async()=>{
  const {seededState,applyLog,applyRecord,importStatementRows}=await import('../Web/model.js');
  const {purchaseSnapshot,linkedProfile}=await import('../Web/purchase-links.js');
  const initial={...seededState(),logs:[],memberships:[],digitalAssets:[]};
  const csv=WECHAT_OFFICIAL.split('2026-01-05 12:30:00')[0]+
    '2026-01-05 12:30:00,商户消费,某科技公司,UU远程 VIP 年费,支出,¥119.00,零钱,支付成功,EXAMPLE01,001,/\n'+
    '2026-01-06 12:30:00,商户消费,VIP影城,《春天》电影票,支出,¥35.00,零钱,支付成功,EXAMPLE02,002,/\n'+
    '2026-01-07 12:30:00,商户消费,山姆会员商店,日用品,支出,¥45.00,零钱,支付成功,EXAMPLE03,003,/';
  const imported=parseStatementCSV(csv).rows;
  let state=importStatementRows(initial,imported,'cmb_debit').state;
  const retry=importStatementRows(state,imported,'cmb_debit');
  assert.equal(retry.applied,0);
  state=retry.state;
  const id=state.logs.find(l=>l.importKey==='wechat:EXAMPLE01').id;
  const old={...state,logs:state.logs.map(row=>row.id===id?{...row,memo:'现金账户减少'}:row)};
  const recovered=importStatementRows(old,imported,'cmb_debit');
  assert.equal(recovered.recovered,1);
  assert.equal(recovered.applied,0);
  assert.equal(purchaseSnapshot(recovered.state).byLog.get(id).name,'UU远程');
  assert.equal(importStatementRows(recovered.state,imported,'cmb_debit').recovered,0);
  const groups=purchaseSnapshot(state).groups;
  assert.equal(groups.length,2);
  assert.ok(groups.some(g=>g.kind==='movie'&&g.name==='春天'));
  assert.equal(purchaseSnapshot(state).byLog.get(id).net,119);
  state=applyLog(state,{kind:'purchaseRefund',id:'returned',refundOfID:id,amount:19,occurredAt:'2026-01-09',title:'部分退款'});
  assert.equal(purchaseSnapshot(state).byLog.get(id).net,100);
  const previous=state;
  state=applyRecord(state,{recordType:'purchaseLink',logID:id,choice:'ignore'});
  assert.equal(purchaseSnapshot(state).byLog.has(id),false);
  assert.equal(purchaseSnapshot(previous).byLog.get(id).net,100);
  state=applyRecord(state,{recordType:'purchaseLink',logID:id,choice:'digital',name:'远程工具授权'});
  assert.equal(purchaseSnapshot(state).byLog.get(id).name,'远程工具授权');
  state=applyRecord(state,{recordType:'purchaseLink',logID:id,choice:'auto'});
  const group=purchaseSnapshot(state).byLog.get(id);
  state=applyRecord(state,{recordType:'membership',id:'member',name:'我的远程工具',purchaseGroupKey:group.key,price:119,billingCycle:'yearly'});
  assert.equal(linkedProfile(state,group,'membership').id,'member');
  assert.throws(()=>applyRecord(state,{recordType:'membership',id:'duplicate',name:'重复',purchaseGroupKey:group.key}),/已有档案/);
  assert.equal(state.logs.length,4);
  assert.equal(initial.logs.length,0);
});

test('unified digital archives count a membership once and retain both editable sources', async () => {
  const {digitalSnapshot} = await import('../Web/digital-model.js');
  const member = {id:'member',name:'云空间',price:120,billingCycle:'yearly',nextBillingDate:'2025-12-20T00:00:00.000Z',autoRenew:true,status:'active'};
  const asset = {id:'license',title:'云空间',billing:'subscription',renewCycle:'yearly',renewPrice:120,status:'active',expiresAt:'2026-12-08'};
  const prepaid = {id:'balance',title:'储值',billing:'prepaid',balance:60,marketValue:30,status:'active'};
  const report = digitalSnapshot({memberships:[member], digitalAssets:[asset,prepaid]},'2026-12-02');
  assert.deepEqual([report.monthly,report.annual,report.balance,report.valuation],[10,120,60,0]);
  assert.equal(report.subscriptions.length,1);
  assert.equal(report.subscriptions[0].member,member);
  assert.equal(report.subscriptions[0].asset,asset);
  assert.equal(report.subscriptions[0].date,'2026-12-20');
  assert.equal(report.due.length,1);
  assert.equal(report.due[0].date,'2026-12-08');
  const ambiguous = digitalSnapshot({memberships:[member,{...member,id:'other'}],digitalAssets:[asset]},'2026-12-02');
  assert.equal(ambiguous.subscriptions.length,3);
  const linked = digitalSnapshot({memberships:[{...member,purchaseGroupKey:'k',status:'paused'}],digitalAssets:[{...asset,title:'档案别名',purchaseGroupKey:'k'}]},'2026-12-02');
  assert.equal(linked.subscriptions.length,1);
  assert.equal(linked.monthly,0);
  const conflict = digitalSnapshot({memberships:[{...member,purchaseGroupKey:'a'}],digitalAssets:[{...asset,purchaseGroupKey:'b'}]},'2026-12-02');
  assert.equal(conflict.subscriptions.length,2);
  const empty = digitalSnapshot({},'2026-12-02');
  assert.equal(empty.monthly,0);
  assert.deepEqual(empty.due,[]);
});

test('membership schedule lists the actual debit and every approaching tier expiry once', async () => {
  const {digitalSnapshot} = await import('../Web/digital-model.js');
  const member = {id:'member',name:'影音会员',billingCycle:'yearly',price:120,status:'active',autoRenew:true,
    renewalDate:'2026-12-25',nextBillingDate:'2026-12-22',entitlements:[
      {name:'SVIP',end:'2026-12-21',time:'22:33'},{name:'VIP',end:'2026-12-25',time:''}
    ]};
  const asset = {id:'mirror',membershipID:member.id,title:member.name,billing:'subscription',status:'active',expiresAt:'2026-12-25'};
  const report=digitalSnapshot({memberships:[member],digitalAssets:[asset]},'2026-12-11');
  assert.deepEqual(report.schedule.map(row=>[row.date,row.dateLabel]),[
    ['2026-12-21','权益到期'],['2026-12-22','下次续费'],['2026-12-25','权益到期']
  ]);
  assert.equal(report.schedule[0].time,'22:33');
  const withoutDebit=digitalSnapshot({memberships:[{...member,nextBillingDate:''}],digitalAssets:[asset]},'2026-12-11');
  assert.equal(withoutDebit.subscriptions[0].date,'');
  assert.equal(withoutDebit.schedule.length,2);
});

test('editing either side of a legacy pair keeps the membership linked after renaming and repricing', async () => {
  const {applyRecord,seededState} = await import('../Web/model.js');
  const {digitalSnapshot} = await import('../Web/digital-model.js');
  const membership = {id:'member-a',name:'服务',price:99,billingCycle:'yearly',status:'active'};
  const asset = {id:'digital-a',title:'服务',kind:'cloud',billing:'subscription',renewCycle:'yearly',renewPrice:99,status:'active'};
  const state = {...seededState(),memberships:[membership],digitalAssets:[asset]};
  for (const input of [
    {...membership,recordType:'membership',name:'新套餐',price:120},
    {...asset,recordType:'digitalAsset',title:'新的授权名称',renewPrice:120}
  ]) {
    const updated = applyRecord(state,input);
    assert.equal(updated.digitalAssets[0].membershipID,membership.id);
    const report = digitalSnapshot(updated);
    assert.equal(report.subscriptions.length,1);
    assert.equal(report.annual,input.recordType==='membership'?120:99);
  }
  assert.equal(asset.membershipID,undefined);
});

import {currentBalance,applyLog,applyRecord,importStatementRows,seededState,dueCommitmentTriggers,statementCommitment} from '../Web/model.js';
import {monthlyCandidates,statementArchive,statementMonthsHTML,suggestedAccount,planStatement,statementSelection} from '../Web/statement-import.js';
import {readStatementFile,importTemplate} from '../Web/statement-files.js';
const bare=()=>({...seededState(),logs:[],commitments:[]});
const purchase=(key='A',data={})=>({importKey:'wechat:'+key,direction:'支出',counterparty:'书店',amount:24.99,occurredAt:'2026-06-05T04:30:00.000Z',payMethod:'零钱',accountID:'cmb_debit',...data});

test('template and raw bills validate physical lines, dates, identifiers, precision and parked rows', async()=>{
  const f=new Blob([importTemplate,
    '2026-02-10,支出,12.34,午餐,卡,餐饮,便当,P1\n',
    '2026-02-30,支出,12.34,午餐,卡,餐饮,便当,P2\n',
    '2026-02-12,支出,1.021,店,卡,购物,,P3\n',
    '2026-02-12,支出,1,店,卡,购物,,1.26E+07\n',
    '2026-02-12,支出,1,店,卡,购物,,\n',
    '2026-02-12,收入,1,店,卡,退款,,P4']);
  f.name='test.csv';
  const parsed=await readStatementFile(f);
  assert.equal(parsed.kind,'table');
  assert.deepEqual(parsed.rows.map(r=>r.importKey),['table:P1']);
  assert.deepEqual(parsed.errors.map(r=>r.row),[3,4,5,6]);
  assert.equal(parsed.ignored[0].review,true);
  assert.equal(parsed.rows[0].occurredAt,'2026-02-09T16:00:00.000Z');
  const zero=parseStatementCSV(WECHAT_OFFICIAL.replace('¥35.00','¥0.00'));
  assert.equal(zero.errors.length,0);
  assert.equal(zero.rows.length,1);
  assert.match(zero.ignored[0].reason,/零元/);
  assert.throws(()=>parseStatementCSV(WECHAT_OFFICIAL.replace('交易类型,','金额,交易类型,')),/重复列/);
});

test('two different order numbers count twice, earlier captures require review, conflicts block both copies',()=>{
  const s=applyLog(bare(),{kind:'expense',accountID:'cmb_debit',amount:17,title:'手工记录',occurredAt:'2026-06-05'});
  const plan=planStatement(s,[purchase(),purchase('B'),purchase(),purchase('C',{amount:17}),purchase('D'),purchase('D',{amount:5}),purchase('E',{occurredAt:'2026-06-30T16:00:00Z'})]);
  assert.deepEqual(plan.entries.map(r=>r.status),['ready','ready','duplicate','suspect','conflict','conflict','ready']);
  const month=statementSelection(plan,{source:'wechat',start:'2026-06-01',end:'2026-06-30'});
  assert.equal(month.selected.length,2);
  assert.equal(month.expense,49.98);
  assert.equal(month.suspect,1);
  assert.equal(month.conflict,2);
  assert.equal(statementSelection(plan,{source:'alipay'}).selected.length,0);
  plan.entries[3].selected=true;
  assert.equal(statementSelection(plan).selected.length,4);
});

test('payment suggestions require an unambiguous source, bank, suffix and account type',()=>{
  const accounts=[{id:'c',kind:'creditCard',name:'白金卡',bankName:'农业银行',lastFour:'1234'},
    {id:'d',kind:'cash',name:'农业银行',lastFour:'1234'},{id:'w',kind:'cash',name:'微信零钱'},
    {id:'a',kind:'cash',name:'支付宝余额'},{id:'a2',kind:'cash',name:'支付宝余额',archived:true}];
  assert.equal(suggestedAccount(accounts,'wechat','农业银行信用卡（1234）'),'c');
  assert.equal(suggestedAccount(accounts,'wechat','农业银行储蓄卡(1234)'),'d');
  assert.equal(suggestedAccount(accounts,'wechat','农业银行(1234)'),'');
  assert.equal(suggestedAccount(accounts,'wechat','中国银行信用卡(1234)'),'');
  assert.equal(suggestedAccount(accounts,'wechat','零钱'),'w');
  assert.equal(suggestedAccount(accounts,'alipay','余额'),'a');
  assert.equal(suggestedAccount(accounts,'alipay','余额+花呗'),'');
});

test('batch preserves opening entries and current cash and debt, retries never produce offsets',()=>{
  const state=bare(),card='cmb_credit_main';
  const rows=[purchase(),purchase('B',{accountID:card}),purchase('C',{direction:'收入',amount:50,importKey:'table:C'})];
  const result=importStatementRows(state,rows,null,{batch:true,preserve:true});
  const s=result.state;
  assert.equal(result.applied,3);
  assert.equal(s.statementBatches[0].adjustments,2);
  assert.equal(s.statementBatches[0].income,50);
  assert.equal(s.statementBatches[0].expense,49.98);
  assert.equal(s.logs.length,5);
  assert.equal(state.logs.length,0);
  assert.deepEqual(s.accounts,state.accounts);
  for(const id of ['cmb_debit',card])assert.equal(currentBalance(s,id),currentBalance(state,id));
  const again=importStatementRows(s,rows,null,{batch:true,preserve:true});
  assert.equal(again.state,s);
  assert.equal(again.skipped,3);
  const bad=importStatementRows(s,[purchase('A',{amount:30}),purchase('n',{direction:'收入',accountID:card}),purchase('m',{direction:'xxx'})],null,{batch:true});
  assert.equal(bad.failed.length,3);
  const html=statementMonthsHTML('2026',statementArchive(s.logs).get('2026'));
  assert.match(html,/source=table/);
  assert.match(html,/data-fill-month="2026-01"/);
});

test('statement acknowledgement and scheduler share one recurrence period, toggles preserve skipped periods',()=>{
  const fixed={id:'c1',kind:'fixedCost',isActive:true,name:'上网费',cashAccountID:'cmb_debit',amount:24.99,dueDay:5,skippedPeriods:['month:2026-05']};
  const state=applyRecord({...bare(),commitments:[fixed]},{recordType:'commitmentAutomation',commitmentID:'c1',enabled:true});
  assert.deepEqual(state.commitments[0].skippedPeriods,fixed.skippedPeriods);
  const item=purchase('A',{linkPlan:'c1'});
  assert.equal(statementCommitment(state,item).id,'c1');
  assert.equal(dueCommitmentTriggers(state,'2026-06-06').length,1);
  const result=importStatementRows(state,[item],null,{batch:true});
  assert.equal(result.applied,1);
  assert.equal(dueCommitmentTriggers(result.state,'2026-06-06').length,0);
  assert.equal(statementCommitment(result.state,item),null);
  assert.equal(importStatementRows(result.state,[purchase('other',{linkPlan:'c1'})],null,{batch:true}).failed.length,1);
  for(const overrides of [{totalTerms:3},{kind:'debtService'},{isActive:false},{amount:5}])
    assert.equal(statementCommitment({...state,commitments:[{...fixed,...overrides}]},item),null);
});
test('only consistent recent monthly bills can suggest a new plan',()=>{
  const rows=['04','05','06'].map(m=>purchase(m,{occurredAt:'2026-'+m+'-05T12:00:00Z'}));
  const s=importStatementRows(bare(),rows,'cmb_debit').state;
  const [draft]=monthlyCandidates(s,'2026-06-12');
  assert.equal(draft.start,'2026-07-01');assert.equal(draft.day,5);
  assert.equal(monthlyCandidates(s,'2026-09-12').length,0);
  assert.equal(monthlyCandidates({...s,commitments:[{name:draft.name}]},'2026-06-12').length,0);
});

function aiExpense(id, title, amount, fields={}) {
  return {id,title,kind:'expense',occurredAt:'2026-03-05T12:00:00+08:00',
    entries:[{accountID:'cash',monetaryDelta:-amount}],...fields};
}
function aiLedger(logs, fields={}) {
  return {accounts:[{id:'cash',kind:'cash'},{id:'card',kind:'creditCard',currency:'USD'}],
    exchangeRates:{USD:7.2},logs,...fields};
}

test('AI 开销只计实际扣款，同一账单关联会员和软件时保留两侧线索且只计一次',()=>{
  const app=aiExpense('app','应用商店',12.99);
  const state=aiLedger([app,app,aiExpense('plan','自动扣费',10,{kind:'commitmentTrigger',commitmentID:'billing'}),
    aiExpense('future','ChatGPT Plus',8,{occurredAt:'2026-04-05'})],{
    memberships:[{id:'m',name:'Claude Pro',price:299,sourceLogIDs:['app']},{id:'m2',name:'ChatGPT Plus',price:99}],
    digitalAssets:[{id:'d',name:'应用商店',sourceLogID:'app'}],
    commitments:[{id:'billing',kind:'fixedCost',name:'Cursor Pro',amount:199}]});
  const {all}=aiSpending(state,'2026-03-06');
  assert.equal(all.net,2299);
  assert.equal(all.count,2);
  assert.deepEqual(all.groups.map(g=>g.service),['Claude','Cursor']);
  assert.deepEqual(all.types,[{type:'订阅会员',net:2299}]);
});

test('AI 开销以北京时间分期，信用卡折算人民币，跨月退款按到账日扣减',()=>{
  const refund=aiExpense('r','部分退款',-4.25,{kind:'purchaseRefund',refundOfID:'app'});
  const {all,year,month}=aiSpending(aiLedger([refund,refund,
    aiExpense('app','AI 模型订阅',15,{occurredAt:'2025-12-31T15:59:00Z'}),
    aiExpense('api','DeepSeek API 充值',0,{occurredAt:'2025-12-31T16:00:00Z',entries:[{accountID:'card',monetaryDelta:2.1}]}),
    aiExpense('unlinked','退款',-15,{kind:'purchaseRefund',refundOfID:'unknown'})
  ]),'2026-03-05');
  assert.deepEqual([all.paid,all.refunds,all.net,all.count],[3012,425,2587,2]);
  assert.equal(year.net,1087);
  assert.deepEqual([month.net,month.count,month.groups[0].rows[0].refund],[-425,0,true]);
});

test('AI 开销不误计 AI 记账来源、非服务商品、还款、转账和手动排除的流水',()=>{
  const logs=[aiExpense('food','午餐',15,{tags:['AI记账']}),aiExpense('pc','AI 电脑 Copilot 笔记本电脑',99),
    aiExpense('book','ChatGPT 使用教程',8),aiExpense('mixed','Kimi 会员等多件',50),
    aiExpense('transfer','Claude',20,{kind:'transfer'}),aiExpense('debt','OpenAI',6,{kind:'commitmentTrigger',tags:['debtService']}),
    aiExpense('skip','Gemini',100,{tags:['AI开销','不计AI开销']}),aiExpense('empty','ChatGPT',0),
    aiExpense('tagged','应用商店',3.08,{tags:['AI开销']})];
  const {all}=aiSpending(aiLedger(logs),'2026-03-06');
  assert.deepEqual([all.net,all.count,all.groups[0].rows[0].manual],[308,1,true]);
});

test('AI 开销识别不同平台、导入备注和全角品牌，分开汇总订阅和用量',()=>{
  const {all}=aiSpending(aiLedger([
    aiExpense('sub','续费',10,{statementMemo:'ＣｈａｔＧＰＴ Plus'}),
    aiExpense('plan','阿里云百炼 Coding Plan',2.3),
    aiExpense('tokens','充值',0.1,{counterparty:'SiliconCloud'}),
    aiExpense('api','OpenRouter',0.2)
  ]),'2026-03-06');
  assert.deepEqual(all.types,[{type:'订阅会员',net:1230},{type:'API 与用量',net:30}]);
  assert.deepEqual(all.groups.map(g=>g.service),['ChatGPT','阿里云百炼','OpenRouter','硅基流动']);
});

test('虚拟资产总览和订阅会员提供 AI 卡片，只读共享隐藏新增，流水标题安全展示',async()=>{
  const {seededState}=await import('../Web/model.js');
  const state={...seededState(),...aiLedger([aiExpense('x','<script>ChatGPT Plus</script>',1)])};
  const ai=aiSpending(state,'2026-03-06');
  assert.match(digitalCenterHTML(state,'all',{ai}),/data-ai-toggle/);
  const html=digitalCenterHTML(state,'subscriptions',{ai,period:'month',readOnly:true});
  assert.match(html,/data-log-id="x"/);
  assert.doesNotMatch(html,/data-ai-add|<script>/);
  assert.doesNotMatch(digitalCenterHTML(state,'rights'),/data-ai-toggle/);
});

test('conflicting order groups never post a partial purchase, regardless of row order',()=>{
  const state=bare();
  for(const variant of [{amount:5},{direction:'收入'}]){
    const rows=[purchase('A',{sourceRow:8}),purchase('A',{sourceRow:11}),purchase('A',{sourceRow:33,...variant})];
    for(const order of [rows,[...rows].reverse(),[rows[1],rows[2],rows[0]]]){
      const plan=planStatement(state,order);
      assert.deepEqual(plan.entries.map(item=>item.status),['conflict','conflict','conflict']);
      assert.equal(statementSelection(plan).selected.length,0);
      const result=importStatementRows(state,order,null,{batch:true,preserve:true});
      assert.equal(result.state,state);
      assert.equal(result.applied,0);
      assert.equal(result.skipped,0);
      assert.deepEqual(result.failed.map(f=>f.row),order.map(r=>r.sourceRow));
      assert.deepEqual(result.failed.map(f=>f.position),[1,2,3]);
    }
  }
});

test('conflicts isolate only their own source and ID in batch and legacy imports',()=>{
  const state=bare();
  const rows=[purchase('A'),purchase('A',{amount:12}),purchase('A',{importKey:'alipay:A'}),purchase('B'),purchase('B')];
  for(const batch of [false,true]){
    const r=importStatementRows(state,rows,'cmb_debit',{batch});
    assert.deepEqual([r.applied,r.failed.length,r.skipped],[2,2,1]);
    assert.deepEqual(r.state.logs.map(l=>l.importKey).sort(),['alipay:A','wechat:B']);
    assert.equal(currentBalance(r.state,'cmb_debit'),Math.round((currentBalance(state,'cmb_debit')-49.98)*100)/100);
    const retry=importStatementRows(r.state,rows,'cmb_debit',{batch});
    assert.equal(retry.state,r.state);
    assert.equal(retry.applied,0);
  }
});

test('same-day same-merchant cross-source candidates go to review without changing same-platform orders',()=>{
  const rows=[purchase('A'),purchase('B'),purchase('C',{importKey:'alipay:C',counterparty:' 书 店 '}),purchase('D',{importKey:'table:D',counterparty:'水果店'})];
  const plan=planStatement(bare(),rows);
  assert.deepEqual(plan.entries.map(e=>e.status),['suspect','suspect','suspect','ready']);
  assert.equal(statementSelection(plan).suspect,3);
  assert.deepEqual(statementSelection(plan).selected.map(r=>r.importKey),['table:D']);
  plan.entries[0].selected=true;
  assert.equal(statementSelection(plan).selected.length,2);
});
