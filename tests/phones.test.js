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
  assert.match(form,/号码信息.*月租与到期.*SIM 资料与备注/s);
  assert.match(form,/id="life-number" required type="tel"/);
  assert.match(form,/id="life-title"[^>]*value=""/);
});
