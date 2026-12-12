import test from 'node:test';
import assert from 'node:assert/strict';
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
