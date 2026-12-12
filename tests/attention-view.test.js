import test from 'node:test';
import assert from 'node:assert/strict';
import {attentionPeriod,normalizeAttentionPolicy} from '../Web/attention-model.js';
import {attentionBoardView,attentionEventView,attentionRangeLabel,attentionSchedule,attentionTime,safeAttentionPolicy} from '../Web/attention-view.js';
import {seededState} from '../Web/model.js';
const now=new Date('2026-11-05T12:00:00+08:00');
const event=(patch={})=>({id:'repay',eventType:'repayment',title:'卡片',day:'2026-11-04',amount:100,direction:'out',certainty:'confirmed',note:'实际账单待还',...patch});
const snapshot=events=>({range:attentionPeriod('month','2026-11-05'),events,count:events.length,knownAmount:events.filter(e=>e.direction==='out'&&e.amount!==null&&e.certainty!=='estimated').reduce((s,e)=>s+e.amount,0),benefitCount:events.filter(e=>e.eventType==='benefit').length});
test('confirmed overdue debts have explicit danger, future unknown bills and planned income do not assert unpaid debt',()=>{
 const due=attentionEventView(event(),now);assert.equal(due.timing,'账单已逾期');assert.equal(due.tone,'danger');assert.equal(due.action,'核对还款');
 const unknown=attentionEventView(event({amount:null,certainty:'unknown'}),now);assert.equal(unknown.tone,'neutral');assert.equal(unknown.value,'待出账');assert.match(unknown.timing,/金额待核对/);
 const income=attentionEventView(event({eventType:'recurringIncome',direction:'in',certainty:'planned'}),now);assert.equal(income.tone,'neutral');assert.equal(income.timing,'计划日已过');
});
test('unknown-only money displays pending while explicit zero remains a known amount',()=>{
 const unknown=attentionBoardView(snapshot([event({amount:null,certainty:'unknown'})]),'all',now);assert.equal(unknown.moneyValue,'待确认');assert.equal(unknown.unknownCount,1);
 const zero=attentionBoardView(snapshot([event({amount:0})]),'all',now);assert.match(zero.moneyValue,/0\.00/);assert.equal(zero.unknownCount,0);
});
test('category filters preserve period totals and separate optional expiring benefits from financial priorities',()=>{
 const rows=[event({day:'2026-11-07'}),event({id:'b',eventType:'benefit',day:'2026-11-06',remaining:2,amount:null,direction:'none'}),event({id:'d',eventType:'document',day:'2026-11-25',amount:null,direction:'none'})];
 const view=attentionBoardView(snapshot(rows),'benefits',now);assert.equal(view.visibleCount,1);assert.equal(view.counts.all,3);assert.equal(view.counts.money,1);assert.equal(view.counts.benefits,1);assert.equal(view.groups[0].id,'soon');assert.equal(view.groups[0].rows[0].event.id,'b');
 assert.deepEqual(attentionBoardView(snapshot(rows),'all',now).groups[0].rows.map(row=>row.event.id),['b','repay']);
});
test('historical months are explicitly labelled and cross-year weeks retain both years',()=>{
 assert.equal(attentionRangeLabel(attentionPeriod('month','2026-11-01'),now).title,'本月');
 const past=attentionRangeLabel(attentionPeriod('month','2026-10-01'),now);assert.equal(past.title,'2026年10月');assert.equal(past.past,true);
 const week=attentionRangeLabel(attentionPeriod('week','2027-01-01'),now);assert.match(week.dates,/2026年12月28日/);assert.match(week.dates,/2027年1月3日/);
 const data={...snapshot([event()]),range:attentionPeriod('month','2026-10-01')};assert.equal(attentionBoardView(data,'all',now).groups[0].id,'past');
});
test('disabled event policy never advertises an active advance reminder, and next month/week use Shanghai time',()=>{
 const state={...seededState(),accounts:[],logs:[],commitments:[],benefits:[],memberships:[],trips:[],documents:[],insurancePolicies:[]};
 const policy=normalizeAttentionPolicy({enabled:true,event:false,enabledAt:'2026-10-01T00:00:00Z',time:'09:00',categories:['membership']});
 const rows=attentionSchedule(state,policy,now);assert.equal(rows.find(r=>r.kind==='event').text,'已关闭');assert.equal(rows.find(r=>r.kind==='event').active,false);assert.match(rows.find(r=>r.kind==='month').text,/12.*1.*09:00/);assert.match(rows.find(r=>r.kind==='week').text,/11.*9.*09:00/);
 const disabled=attentionSchedule(state,{...policy,enabled:false},now);assert.ok(disabled.every(r=>!r.active));
});
test('individual next planned reminder tracks lead-day settings and skips a closed booking window',()=>{
 const state={...seededState(),accounts:[],logs:[],commitments:[],benefits:[],trips:[],documents:[],insurancePolicies:[],memberships:[{id:'m',name:'会员',status:'active',autoRenew:true,price:30,nextBillingDate:'2026-11-10'}]};
 const policy=normalizeAttentionPolicy({enabled:true,time:'09:00',leadDays:2,enabledAt:'2026-11-01T00:00:00Z',categories:['membership']});
 assert.match(attentionSchedule(state,policy,now).find(r=>r.kind==='event').text,/11.*8.*09:00/);
 assert.match(attentionSchedule(state,{...policy,leadDays:3},now).find(r=>r.kind==='event').text,/11.*7.*09:00/);
});
test('malformed saved settings and timestamps do not crash the workspace or imply active delivery',()=>{
 const result=safeAttentionPolicy({enabled:true,time:'bad'},now);assert.equal(result.invalid,true);assert.equal(result.policy.enabled,false);
 for(const value of [undefined,null,'','not-a-date'])assert.equal(attentionTime(value),'时间待核对');
 assert.match(attentionTime('2026-11-05T01:30:00Z'),/11.*5.*09:30/);
});

test('the board separates calendar urgency, historical schedules and amount certainty',()=>{
 const data=snapshot([
   event({id:'late',day:'2026-11-04',amount:125}),
   event({id:'today',day:'2026-11-05',amount:51,certainty:'planned'}),
   event({id:'tomorrow',day:'2026-11-06',amount:89,certainty:'estimated'}),
   event({id:'later',day:'2026-11-20',amount:null,certainty:'unknown'}),
 ]);
 const view=attentionBoardView(data,'all',now);
 assert.deepEqual(view.groups.map(group=>group.id),['overdue','today','soon','later']);
 assert.equal(view.todayCount,1);
 assert.equal(view.overdueCount,1);
 assert.match(view.moneyValue,/125/);
 assert.match(view.plannedValue,/140/);
 assert.equal(view.unknownCount,1);
 const single=attentionBoardView(data,'all',now,'2026-11-06');
 assert.equal(single.counts.all,1);
 assert.equal(single.groups[0].rows[0].event.id,'tomorrow');
 assert.equal(single.confirmedCount,1);
});
