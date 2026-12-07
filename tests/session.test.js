import test from 'node:test';
import assert from 'node:assert/strict';
import { blankLedger, readCachedLedger, LocalLedgerCache } from '../Web/session.js';
import { isValidState, totals } from '../Web/model.js';

function harness() {
  const data = new Map(), timers = new Map(); let counter = 0;
  const storage = { getItem:key=>data.get(key)??null, setItem:(key,value)=>data.set(key,value) };
  const writer = new LocalLedgerCache(storage,{setTimer:fn=>{timers.set(++counter,fn);return counter;},clearTimer:id=>timers.delete(id)});
  return {data,storage,writer,tick:()=>{for(const fn of [...timers.values()])fn();}};
}

test('missing and invalid local data never turn into a demo ledger',()=>{
  const {storage,data}=harness();
  assert.equal(readCachedLedger(storage,'user-a'),null);
  data.set('user-a','invalid json');assert.equal(readCachedLedger(storage,'user-a'),null);
  data.set('user-a',JSON.stringify({accounts:[]}));assert.equal(readCachedLedger(storage,'user-a'),null);
  const blank=blankLedger();assert.equal(isValidState(blank),true);assert.equal(blank.logs.length,0);assert.equal(blank.accounts.length,0);assert.equal(totals(blank).trueNetWorth,0);
  assert.equal(blank.possessions.length,0);assert.equal(blank.monthlyBudgets.length,0);
});

test('each blank ledger has independent collections and settings',()=>{
  const a=blankLedger(),b=blankLedger();a.accounts.push({id:'a'});a.exchangeRates.美元=9;
  assert.equal(b.accounts.length,0);assert.notEqual(b.exchangeRates.美元,9);
});

test('valid user caches are loaded only from the requested owner key',()=>{
  const {storage,data}=harness();const state=blankLedger();state.accounts.push({id:'cash',kind:'cash',openingBalance:123});
  data.set('owner-a',JSON.stringify(state));assert.equal(totals(readCachedLedger(storage,'owner-a')).trueNetWorth,123);assert.equal(readCachedLedger(storage,'owner-b'),null);
});

test('a delayed cache write captures its original owner during an account switch',()=>{
  const {writer,data,tick}=harness();
  writer.save('owner-a',{balance:100});writer.save('owner-b',{balance:200});
  assert.deepEqual(JSON.parse(data.get('owner-a')),{balance:100});assert.equal(data.has('owner-b'),false);
  tick();assert.deepEqual(JSON.parse(data.get('owner-b')),{balance:200});assert.deepEqual(JSON.parse(data.get('owner-a')),{balance:100});
});

test('same-owner writes coalesce and flush keeps the most recent state',()=>{
  const {writer,data,tick}=harness();writer.save('owner-a',{balance:100});writer.save('owner-a',{balance:80});writer.flush();tick();
  assert.deepEqual(JSON.parse(data.get('owner-a')),{balance:80});
});

test('canceling on sign-out prevents a delayed write from recreating cleared data',()=>{
  const {writer,data,tick}=harness();writer.save('owner-a',{secret:'ledger'});writer.cancel();tick();assert.equal(data.has('owner-a'),false);
});

test('offline caches write immediately and storage failures have an explicit handler',()=>{
  const {writer,data}=harness();writer.save('owner-a',{balance:50},true);assert.equal(JSON.parse(data.get('owner-a')).balance,50);
  let reported=null;const blocked=new LocalLedgerCache({setItem(){throw new Error('quota');}},{onError:error=>{reported=error.message;}});
  blocked.save('owner-a',{},true);assert.equal(reported,'quota');
});
