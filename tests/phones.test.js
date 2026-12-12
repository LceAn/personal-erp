import test from 'node:test';
import assert from 'node:assert/strict';
import { seededState, applyRecord, upgradeState, SCHEMA_VERSION } from '../Web/model.js';
import { phonesHTML } from '../Web/phones.js';
import { lifeFormHTML } from '../Web/life.js';

const base = () => ({ ...seededState(), logs: [], phones: [] });

test('phone records keep carrier, kind, status and iccid', () => {
  const next = applyRecord(base(), {
    recordType: 'phone',
    number: '+852 96539402',
    country: '香港',
    carrier: 'ClubSIM',
    kind: 'physical',
    status: 'active',
    iccid: '8944 1256 2662 0038 938',
    monthlyCost: 12,
  });
  assert.equal(next.phones.length, 1);
  const row = next.phones[0];
  assert.equal(row.number, '+852 96539402');
  assert.equal(row.country, '香港');
  assert.equal(row.carrier, 'ClubSIM');
  // ICCID 存库前去掉空格，方便按卡号搜索/核对
  assert.equal(row.iccid, '8944125626620038938');
  assert.equal(row.title, '+852 96539402', '没填标签时用号码当标题');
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
