import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EDIT_SECTIONS} from '../Web/record-editor.js';
import {LIFE_FIELDS, lifeFormHTML, petsHTML, medicationsHTML} from '../Web/life.js';
import {DESK_VIEWS,recordCSV,csvCell,recordSelection,recordToolbar} from '../Web/record-tools.js';
import {premiumMonths,premiumStripHTML} from '../Web/record-scenes.js';
import {policyPhase,hasPremiumDue,medicationSnapshot} from '../Web/life-model.js';
import {seededState,applyRecord} from '../Web/model.js';

const today='2026-12-31',reference=new Date('2026-12-31T15:00:00Z');
const pick=(view,state,opts={},filter='all')=>recordSelection(view,state,filter,opts,reference);
const ids=list=>list.map(r=>(r.item||r).id);
const basePolicy={status:'active',cycle:'monthly',nextDueDate:today,premium:220,coverage:200000,insType:'medical',insured:'家人',title:'家庭互助'};
test('每一组录入项都有唯一且可提交的表单控件，编辑旧记录时能找到补充字段',()=>{
  const state=seededState();
  const count=Object.keys(EDIT_SECTIONS).length;
  assert.equal(count,12);
  for(const type of Object.keys(EDIT_SECTIONS)){
    const fields=LIFE_FIELDS[type].map(([key])=>key);
    const html=lifeFormHTML(type,{notes:'"<b>备注</b>'},state);
    const names=[...html.matchAll(/ name="([^"]+)"/gu)].map(([,key])=>key);
    assert.deepEqual(names.sort(),fields.sort(),type);
    assert.doesNotMatch(html,/<b>备注/);
    if(fields.includes('notes'))assert.match(html,/<details class="rd-edit-section" open>/);
  }
});
test('保单效期按财务日，生效前的缴款保留，过期与趸缴不继续提醒',()=>{
  const rows=[basePolicy,{...basePolicy,effectiveAt:'2027-01-01'},{...basePolicy,expiresAt:'2026-12-30'},
    {...basePolicy,cycle:'single'},{...basePolicy,expiresAt:today,nextDueDate:'2027-01-01'},{...basePolicy,status:'lapsed'}];
  assert.deepEqual(rows.map(r=>policyPhase(r,today)),['active','pending','expired','active','active','lapsed']);
  assert.deepEqual(rows.map(r=>hasPremiumDue(r,today)),[true,true,false,false,false,false]);
  const data=pick('insurance',{insurancePolicies:rows},{mode:'upcoming'});
  assert.equal(data.rows.length,2);
  assert.equal(data.premiums[0].total,440);
  assert.doesNotMatch(premiumStripHTML(data.premiums),/逾期保费/);
});
test('缴费月可回查到对应保单，月底遇短月和保障截止日不多收一期',()=>{
  const rows=[{...basePolicy,id:'m',expiresAt:'2027-02-27'},{...basePolicy,id:'y',cycle:'yearly',nextDueDate:'2026-10-01'},{...basePolicy,id:'n',expiresAt:'2027-02-28',insured:'其他'}];
  const months=premiumMonths(rows,today);
  assert.deepEqual(months.map(m=>m.total).slice(0,4),[660,440,220,0]);
  assert.match(premiumStripHTML(months),/逾期保费/);
  const data=pick('insurance',{insurancePolicies:rows},{month:'2027-01',member:'家人',insType:'medical'});
  assert.deepEqual(ids(data.rows),['m']);
  assert.match(data.summary,/220/);
});
test('筛选与下载只包含相同的医疗记录，跨年、月份、文字和报销条件同时生效',()=>{
  const healthRecords=[{id:'1',title:'复查 ABC',healthType:'visit',date:'2025-10-17',costSelf:20,costReimbursed:180,institution:'南区'},
    {id:'2',date:'2026-10-17',title:'今年'},{id:'3',date:'2025-11-15',title:'另一笔'}];
  const data=pick('health',{healthRecords},{month:'2025-10',year:'2025',mode:'paid',query:'南区 ＡｂＣ'},'visit');
  assert.deepEqual(ids(data.rows),['1']);
  assert.equal(data.current.length,2);
  assert.match(recordCSV(data),/复查 ABC/);
  assert.doesNotMatch(recordCSV(data),/今年|另一笔/);
  assert.deepEqual(ids(pick('health',{healthRecords}).rows),['2']);
});
test('公益按实际发生日与票据核对，计划捐款不进入已发生金额',()=>{
  const donations=[{id:'1',title:'月捐',date:'2026-12-31',amount:28,receipt:true},{id:'2',title:'下月',date:'2027-01-01',amount:60,receipt:false}];
  assert.match(pick('donations',{donations}).summary,/28/);
  const missing=pick('donations',{donations},{mode:'missing'});
  assert.deepEqual(ids(missing.rows),['2']);
  assert.equal(missing.actual.length,0);
  assert.equal(missing.summary,'');
});
test('用完药可以登记零库存，已过期只清理，临期使用每条的提前提醒设置',()=>{
  const row={recordType:'medication',id:'m',title:'常备药',stock:24,dailyUse:1,expiresAt:'2027-02-14',remindBefore:45};
  const state=applyRecord(seededState(),row);
  const used=applyRecord(state,{...row,stock:0});
  const more=[{...row,id:'old',status:'active',stock:1,expiresAt:'2026-12-30'},{...row,id:'later',status:'active',expiresAt:'2027-01-23',remindBefore:5}];
  const data={medications:[...used.medications,...more]};
  const snap=medicationSnapshot(data,reference);
  assert.deepEqual(ids(snap.lowStockRows),['m']);
  assert.deepEqual(ids(snap.expiringSoonRows),['m']);
  assert.deepEqual(ids(pick('medications',data,{},'expired').rows),['old']);
  assert.doesNotMatch(medicationsHTML({medications:[]}),/data-desk-export/);
});
test('未估值的零价格与真实零价格区分，外币缺少兑换率时不臆测人民币',()=>{
  const holding={title:'春风',quantity:2,holdType:'stock',costPrice:16,currentPrice:0,currency:'人民币'};
  const investments=[{...holding,id:'0'},{...holding,id:'1',valuedAt:today},{...holding,id:'2',currency:'USD',currentPrice:3,valuedAt:today}];
  const data=pick('investments',{investments});
  const cells=Object.fromEntries(data.rows.map(row=>[row.item.id,data.cell(row)]));
  assert.equal(cells['0'][5],'');
  assert.equal(cells['1'][5],0);
  assert.equal(cells['1'][8],-32);
  assert.equal(cells['2'][9],'');
  assert.deepEqual(ids(pick('investments',{investments},{mode:'incomplete'}).rows).sort(),['0','2']);
});
test('第六笔宠物开销可追溯，按成员和区间精确检索',()=>{
  const pets=[{id:'cat',title:'猫咪'},{id:'dog',title:'拉拉'}];
  const petCosts=Array.from({length:7},(_,i)=>({id:'p'+i,date:'2026-12-0'+(i+1),title:'采购'+i,amount:i+10,petID:i===3?'dog':'cat',costType:'food'}));
  const data={pets,petCosts};
  assert.match(petsHTML(data,'cat'),/采购0/);
  assert.deepEqual(ids(pick('pets',data,{period:'month',mode:'food',order:'amount',query:'猫咪'}).rows),['p6','p5','p4','p2','p1','p0']);
  assert.deepEqual(ids(pick('pets',data,{},'dog').rows),['p3']);
});
test('车辆类别、贷款关联账户可检索，不改数组顺序',()=>{
  const data={vehicles:[{title:'白色轿车',id:'car'}],vehicleCosts:[{title:'换油',costType:'maintenance',vehicleID:'car',date:'2026-12-23',id:'1'},{title:'洗车',date:'2026-11-23',vehicleID:'car',id:'2'}],
    accounts:[{id:'loan',name:'教育贷款'}],loans:[{id:'a',title:'助学',accountID:'loan',rate:1},{id:'b',title:'其他',rate:5}]};
  const before=structuredClone(data);
  assert.deepEqual(ids(pick('vehicles',data,{mode:'maintenance',query:'白色 维修',period:'month'}).rows),['1']);
  assert.deepEqual(ids(pick('loans',data,{query:'教育'}).rows),['a']);
  assert.deepEqual(ids(pick('loans',data,{order:'rate'}).rows),['b','a']);
  assert.deepEqual(data,before);
});
test('无结果禁止导出，筛选不注入 HTML，下载保留负数、换行和字面量',()=>{
  for(const view of DESK_VIEWS){
    const data=pick(view,{}, {query:'"><img onerror=alert(1)>'});
    assert.match(recordToolbar(data),/data-desk-export disabled/);
    assert.doesNotMatch(recordToolbar(data),/<img/);
  }
  assert.equal(csvCell(-1.2),'"-1.2"');
  assert.equal(csvCell(' -2+3'),'"\' -2+3"');
  assert.equal(csvCell('\t=SUM(1,1)'),'"\'\t=SUM(1,1)"');
  assert.equal(csvCell('第"一"\n笔'),'"第""一""\n笔"');
});
