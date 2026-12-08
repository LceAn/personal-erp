import test from 'node:test';
import assert from 'node:assert/strict';
import {assetCenterSnapshot,seededState} from '../Web/model.js';
import {moneyViewHTML,cashPosition} from '../Web/money-view.js';
import {assetAccountsHTML} from '../Web/assets.js';
import {navigationDestinations,sidebarNavigationHTML,mobileNavigationHTML} from '../Web/navigation.js';

const now=new Date('2026-12-08T12:00:00+08:00');
function fixture(){
 const account=(id,kind,openingBalance,extra={})=>({id,name:id,kind,openingBalance,currency:'CNY',...extra});
 const state={...seededState(),accounts:[account('余额','cash',1000),account('负数','cash',-500),
   account('公积金','restrictedAsset',2000),account('主卡','creditCard',300,{sharedLimitGroup:'bank',creditLimit:5000}),
   account('附卡','creditCard',-80,{sharedLimitGroup:'bank',creditLimit:5000}),
   account('住房','liability',10000),account('车贷','liability',2000)],
   loans:[{id:'loan',title:'住房贷款',accountID:'住房',principal:20000,monthlyPayment:300}],
   possessions:[],commitments:[],logs:[{id:'tomorrow',kind:'income',title:'未来',occurredAt:'2026-12-09T12:00:00+08:00',entries:[{accountID:'余额',monetaryDelta:8000}]}]};
 return {state,report:assetCenterSnapshot(state,now)};
}

test('old page names lead to one dashboard and one account directory across navigation surfaces',()=>{
 const items=navigationDestinations();
 assert.equal(items.filter(x=>['财务总览','账户明细'].includes(x.label)).length,2);
 for(const html of [sidebarNavigationHTML(),mobileNavigationHTML()]){
  assert.doesNotMatch(html,/data-asset-target="(money|overview)"/);
  assert.equal(html.match(/data-asset-target="accounts"/g).length,1);
 }
});
test('negative balances reduce cash, overpayment increases restricted assets and future income stays excluded',()=>{
 const {report,state}=fixture();
 assert.equal(report.liquidAssets,500);assert.equal(report.restrictedAssets,2080);
 assert.equal(report.trueNetWorth,500+2080-12000-300);
 const html=moneyViewHTML(state,report);
 assert.doesNotMatch(html,/自有净资产|我的钱/);
 assert.match(html,/负余额 <b>1/);assert.match(html,/溢缴 <b>1/);
 assert.match(html,/住房贷款 · 已还 50.0%/);
});
test('three-month reserve excludes restricted assets, counts all cash accounts, and is unknown without recurring expenses',()=>{
 const {state,report}=fixture();
 assert.equal(cashPosition(state,report).remaining,null);
 assert.equal(cashPosition(state,{...report,fixedMonthly:500}).remaining,-1300);
 assert.equal(cashPosition(state,{...report,fixedMonthly:1000,liquidAssets:8000}).remaining,4700);
});
test('shared credit limit is counted once and overpayments do not add to available credit',()=>{
 const {state,report}=fixture();
 const figures=cashPosition(state,report);
 assert.equal(figures.limit,5000);assert.equal(figures.available,4700);
});
test('account filters match dashboard contribution to each total and separate debts from prepaid amounts',()=>{
 const {state,report}=fixture();
 const rows=kind=>assetAccountsHTML(state,report,{kind,query:'',sort:'value'}).content;
 assert.match(rows('negative'),/负数/);assert.doesNotMatch(rows('negative'),/附卡/);
 assert.match(rows('prepaid'),/溢缴 ¥80.00/);assert.doesNotMatch(rows('prepaid'),/负数/);
 assert.match(rows('restrictedAsset'),/附卡/);assert.match(rows('restrictedAsset'),/公积金/);
 assert.doesNotMatch(rows('debt'),/附卡/);assert.match(rows('debt'),/主卡/);
 assert.match(rows('all'),/data-account-ledger/);
});
