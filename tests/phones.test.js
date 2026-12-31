import test from 'node:test';
import assert from 'node:assert/strict';
import { seededState, applyRecord, upgradeState, SCHEMA_VERSION } from '../Web/model.js';
import { phoneSnapshot, phonesHTML } from '../Web/phones.js';
import { digitalCenterHTML } from '../Web/digital-center.js';
import { workspaceHash,workspaceRoute,workspacePage } from '../Web/workspace.js';
import { navigationSelection, navigationDestinations, NAVIGATION_GROUPS } from '../Web/navigation.js';
import { lifeFormHTML } from '../Web/life.js';

const base = () => ({ ...seededState(), logs: [], phones: [] });

test('phone records keep carrier, kind, status and iccid', () => {
  const next = applyRecord(base(), {
    recordType: 'phone',
    number: '+852 50000001',
    country: '香港',
    carrier: 'ClubSIM',
    kind: 'physical',
    status: 'active',
    iccid: '8900 0000 0000 0000 001',
    monthlyCost: 12,
  });
  assert.equal(next.phones.length, 1);
  const row = next.phones[0];
  assert.equal(row.number, '+852 50000001');
  assert.equal(row.country, '香港');
  assert.equal(row.carrier, 'ClubSIM');
  // ICCID 存库前去掉空格，方便按卡号搜索/核对
  assert.equal(row.iccid, '8900000000000000001');
  assert.equal(row.title, '+852 50000001', '没填标签时用号码当标题');
});

test('phone validation rejects short numbers and malformed iccid', () => {
  assert.throws(() => applyRecord(base(), { recordType: 'phone', number: '', country: '中国' }), /请填写手机号/);
  assert.throws(() => applyRecord(base(), { recordType: 'phone', number: '123', country: '中国' }), /至少要 6 位数字/);
  assert.throws(
    () => applyRecord(base(), { recordType: 'phone', number: '+86 13800000000', country: '中国', iccid: '12345' }),
    /ICCID 应为 18–22 位数字/,
  );
  assert.throws(() => applyRecord(base(), { recordType: 'phone', number: '+86 13800000000', kind: 'paper' }), /卡类型/);
  assert.throws(() => applyRecord(base(), { recordType: 'phone', number: '+86 13800000000', status: 'burned' }), /状态/);
});

test('phone record updates in place instead of duplicating', () => {
  let state = applyRecord(base(), { recordType: 'phone', number: '+86 13800000000', country: '中国', status: 'active' });
  const id = state.phones[0].id;
  state = applyRecord(state, { recordType: 'phone', id, number: '+86 13800000000', country: '中国', status: 'idle' });
  assert.equal(state.phones.length, 1);
  assert.equal(state.phones[0].status, 'idle');
});

test('older states get an empty phones array on upgrade', () => {
  const legacy = base();
  delete legacy.phones;
  legacy.schemaVersion = SCHEMA_VERSION;
  const upgraded = upgradeState(legacy);
  assert.ok(Array.isArray(upgraded.phones), '升级后应补空数组，视图才不会拿到 undefined');
});

test('phone directory combines region, status, and formatting-independent number search', () => {
  const state = {phones:[
    {id:'current', number:'+86 138 0000 0011', country:'中国', status:'active', carrier:'示例运营商', monthlyCost:59},
    {id:'today', number:'+44 7700 900123', country:'英国', status:'active', expiresAt:'2026-12-01'},
    {id:'unpaid', number:'+44 7700 900124', country:'英国', status:'unpaid', monthlyCost:20},
    {id:'sold', number:'+44 7700 900125', country:'英国', status:'sold', expiresAt:'2026-12-02'},
  ]};
  const today='2026-12-01';
  const filtered = phonesHTML(state,'attention','',{region:'英国',today});
  assert.match(filtered,/data-phone-row="today"/);
  assert.match(filtered,/今天到期/);
  assert.match(filtered,/data-phone-row="unpaid"/);
  assert.doesNotMatch(filtered,/data-phone-row="sold"|data-phone-row="current"/);
  assert.match(filtered,/¥59\.00/);
  const all = phonesHTML(state,'all','１３８００００００１１',{today});
  assert.match(all,/data-phone-row="current"/);
  assert.doesNotMatch(all,/data-phone-row="today"/);
});

test('phone editor keeps pre-existing numbers and makes saved labels optional', () => {
  const item={id:'x',number:'+44 7700 900123',title:'+44 7700 900123'};
  const form=lifeFormHTML('phone',item,base());
  assert.match(form,/号码信息.*计费与套餐.*SIM 资料与备注/s);
  assert.match(form,/id="life-number" required type="tel"/);
  assert.match(form,/id="life-title"[^>]*value=""/);
});

test('legacy phone plans keep shared fees and can be edited, rebound and deleted without losing numbers',async()=>{
  const {phonePlanRows,phonePlanID,phonePrice}=await import('../Web/phone-plans.js');
  let s={...base(),phones:[
    {id:'a',number:'+86 138 0000 0011',country:'中国',region:'合肥',status:'active',planGroup:'共享套餐',planCost:59},
    {id:'b',number:'+86 138 0000 0012',country:'中国',region:'重庆',status:'active',planGroup:'共享套餐',planCost:59},
    {id:'c',number:'+1 202 555 0144',country:'美国',status:'active',carrier:'T-Mobile',monthlyCost:30}
  ]};
  const [legacy]=phonePlanRows(s);
  assert.equal(legacy.members.length,2);assert.equal(phonePrice(legacy).amount,59);
  const edited=applyRecord(s,{recordType:'phonePlan',id:legacy.id,title:'家庭共享',billingCycle:'yearly',billingAmount:600,
    mainNumberID:'b',memberIDs:['b'],dataAllowance:'40 GB',voiceAllowance:'100 分钟',smsAllowance:'50 条'});
  assert.equal(phonePlanRows(edited)[0].members.length,1);
  assert.equal(phonePlanRows(edited)[0].mainNumberID,'b');assert.equal(phonePlanID(edited.phones[0]),'');
  assert.equal(s.phones[0].planGroup,'共享套餐');
  assert.match(phonesHTML(edited,'all','',{tab:'plans'}),/家庭共享.*40 GB.*100 分钟.*50 条/s);
  assert.match(phonesHTML(edited,'all','',{region:'中国',city:'重庆'}),/data-phone-row="b"/);
  assert.doesNotMatch(phonesHTML(edited),/data-phone-country="合肥"|data-phone-country="重庆"/);
  const deleted=applyRecord(edited,{recordType:'phonePlanDelete',id:legacy.id});
  assert.equal(phonePlanRows(deleted).length,0);assert.equal(deleted.phones.length,3);assert.equal(phonePlanID(deleted.phones[1]),'');
  s=applyRecord(deleted,{recordType:'phone',id:'c',number:s.phones[2].number,country:'美国',billingCycle:'quarterly',billingCurrency:'USD',billingAmount:90});
  assert.deepEqual(phonePrice(s.phones[2]),{cycle:'quarterly',currency:'USD',amount:90});
});

test('phone plan rejects rebinding a number already covered by another plan',()=>{
  const s={...base(),phones:[{id:'a',planID:'plan',number:'12345678'}],phonePlans:[{id:'plan',title:'原套餐'}]};
  assert.throws(()=>applyRecord(s,{recordType:'phonePlan',title:'新套餐',memberIDs:['a']}),/已绑定其他套餐/);
});

test('carrier hints respect country and dialing prefix and remain secondary to an entered carrier',async()=>{
  const {inferCarrier}=await import('../Web/phone-carrier.js');
  assert.equal(inferCarrier('13800000000','中国'),'中国移动');
  assert.equal(inferCarrier('0086 192 0000 0000'),'中国广电');
  assert.equal(inferCarrier('13800000000','美国'),'');
  assert.equal(inferCarrier('+1 380 000 0000'),'');
  assert.equal(inferCarrier('+852 5555 0000'),'');
  const s={phones:[{id:'fixture',number:'13800000000',country:'中国',status:'active',carrier:'已登记网络'}]};
  const readonly=phonesHTML(s,'all','',{writable:false});
  assert.match(readonly,/已登记网络/);
  assert.doesNotMatch(readonly,/data-life-edit="phone"|号段推测/);
});

test('手机号与套餐收在虚拟资产，旧链接、搜索与隐藏偏好一致',()=>{
  assert.equal(NAVIGATION_GROUPS.flatMap(g=>g.items).filter(i=>i.id==='phones').length,0);
  assert.deepEqual(navigationSelection('phones'),navigationSelection('digital'));
  assert.equal(workspacePage('phones').title,workspacePage('digital').title);
  for(const [legacy,canonical] of [['#phones','#digital?tab=phones'],['#phones?tab=plans','#digital?tab=phones&section=plans']]){
    const {view,context}=workspaceRoute(legacy);
    assert.deepEqual(workspaceRoute(canonical),{view,context});
    assert.equal(workspaceHash(view,context),canonical);
  }
  assert.equal(navigationDestinations().find(d=>d.id==='phones').route,'#digital?tab=phones');
  assert.ok(!navigationDestinations({hidden:['digital']}).some(d=>d.id==='phones'));
  const s={...base(),phones:[{id:'one',number:'55550101',billingAmount:37,status:'active'}]};
  const home=digitalCenterHTML(s);
  assert.match(home,/class="dc-sim-main" href="#digital\?tab=phones"/);
  assert.match(home,/¥37\.00/);
  assert.doesNotMatch(home,/55550101/);
  const page=digitalCenterHTML(s,'phones',{readOnly:true});
  assert.match(page,/aria-label="手机号" aria-current="page"/);
  assert.doesNotMatch(page,/data-life-add|data-life-edit|data-phone-new-plan/);
});

test('通信费按原币折算，停用、空套餐、一次性购买不摊入月均，付款日整组仅一项',()=>{
  const state={phones:[
    {id:'a',status:'active',planID:'p',billingAmount:91,nextBillingDate:'2026-10-01'},
    {id:'b',status:'idle',planID:'p',billingAmount:50,expiresAt:'2026-10-31'},
    {id:'c',status:'active',billingAmount:72,billingCycle:'quarterly',billingCurrency:'USD',nextBillingDate:'2026-10-02'},
    {id:'d',status:'active',billingAmount:210,billingCycle:'yearly',nextBillingDate:'2026-11-01'},
    {id:'e',status:'retired',planID:'i',expiresAt:'2026-10-01'},
    {id:'f',status:'active',billingAmount:100,billingCycle:'once'},
    {id:'g',status:'active'},{id:'h',status:'unpaid',billingAmount:100}
  ],phonePlans:[
    {id:'p',title:'共享',billingAmount:46,nextBillingDate:'2026-09-30'},
    {id:'empty',title:'空套餐',billingAmount:90},{id:'i',title:'停用',billingAmount:90,nextBillingDate:'2026-10-02'}
  ]};
  const before=structuredClone(state);
  const snap=phoneSnapshot(state,'2026-10-01');
  assert.deepEqual(snap.billing.totals,[['CNY',63.5],['USD',24]]);
  assert.equal(snap.missing,1);
  assert.deepEqual(snap.schedule.map(e=>[e.kind,e.id]),[['欠费','h'],['付款','p'],['付款','c'],['到期','b']]);
  assert.match(phonesHTML(state,'all','',{today:'2026-10-01'}),/待核对/);
  assert.deepEqual(state,before);
});

test('仅对显式关联且号码相符的订阅去重，标出费用差异，保留原始档案',()=>{
  const row={id:'primary',status:'active',membershipID:'m',billingAmount:120,billingCycle:'yearly',number:'+86 138 0000 0123'};
  const state={phones:[row,{...row,id:'second',number:'13900000124',billingAmount:0}],
    memberships:[{id:'m',name:'年卡',price:240,billingCycle:'yearly',linkedNumbers:['13800000123','13900000124'],status:'active'}]};
  const snap=phoneSnapshot(state);
  assert.deepEqual(snap.billing.totals,[['CNY',20]]);
  assert.equal(snap.mismatches,1);
  assert.equal(row.billingAmount,120);
  assert.match(phonesHTML(state,'attention'),/号码档案 ¥120\.00/);
  assert.doesNotMatch(phonesHTML(state,'attention','',{writable:false}),/data-edit-record/);
  assert.equal(phoneSnapshot({...state,memberships:[{...state.memberships[0],linkedNumbers:[]}]}).billing.charges.length,0);
});

test('隐藏号码同时遮住复制标签、卡号提示、费用明细与主副卡列表',()=>{
  const row={id:'one',status:'active',number:'13800000432',title:'13800000432',iccid:'8900000000000000002'};
  const s={phones:[{...row,billingAmount:30},{...row,id:'two',number:'13800000433',planID:'plan'}],phonePlans:[{id:'plan',title:'共享'}]};
  for(const tab of ['numbers','plans']){
    const html=phonesHTML(s,'all','',{mask:true,tab});
    assert.doesNotMatch(html,/1380000043[23]|8900000000000000002/);
    assert.match(html,/•••• 043[23]/);
  }
});
