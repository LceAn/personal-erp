import test from 'node:test';import assert from 'node:assert/strict';
import {applyRecord} from '../Web/model.js';import {starterState} from '../server/persistence.js';
import {currentOccurrence,nextOccurrence,taskOccurrences} from '../Web/tasks.js';
import {attentionEvents,attentionReminderGroups} from '../Web/attention-model.js';
import {notificationChannels,REMINDER_TYPES} from '../Web/reminder-options.js';
const at=day=>new Date(day+'T12:00:00+08:00');
const make=(state,row)=>applyRecord(state,{recordType:'task',...row});

test('a personal task never touches the ledger and can be done, undone and removed',()=>{
  const start=starterState();let s=make(start,{id:'t1',title:' 交电费 ',due:'2026-12-28',time:'10:30'});
  assert.deepEqual(s.logs,start.logs);assert.deepEqual(s.accounts,start.accounts);assert.equal(s.tasks[0].title,'交电费');
  s=applyRecord(s,{recordType:'taskDone',id:'t1'});assert.equal(s.tasks[0].status,'done');assert.ok(s.tasks[0].doneAt);
  assert.equal(attentionEvents(s,{from:'2026-12-27',to:'2026-12-31',reference:at('2026-12-27')}).filter(e=>e.eventType==='task').length,0);
  s=applyRecord(s,{recordType:'taskDone',id:'t1',done:false});assert.equal(s.tasks[0].status,'open');
  assert.equal(applyRecord(s,{recordType:'taskDelete',id:'t1'}).tasks.length,0);
  assert.throws(()=>make(s,{title:''}),/要做什么/);assert.throws(()=>make(s,{title:'x',time:'09:00'}),/先选日期/);assert.throws(()=>make(s,{title:'x',repeat:'weekly'}),/开始日期/);
});
test('repeating tasks roll forward without piling up missed days',()=>{
  const row={status:'open',due:'2026-01-31',repeat:'monthly'};
  assert.equal(nextOccurrence(row,'2026-01-31'),'2026-02-28');assert.equal(nextOccurrence(row,'2026-02-28'),'2026-03-31');
  assert.equal(currentOccurrence(row,'2026-06-15'),'2026-05-31');
  assert.deepEqual(taskOccurrences({...row,repeat:'weekdays',due:'2026-12-25'},'2026-12-25','2026-12-30','2026-12-25'),['2026-12-25','2026-12-28','2026-12-29','2026-12-30']);
  let s=make(starterState(),{id:'w',title:'浇花',due:'2026-12-20',repeat:'weekly'});
  s=applyRecord(s,{recordType:'taskDone',id:'w',day:'2026-12-27'});
  assert.deepEqual(taskOccurrences(s.tasks[0],'2026-12-20','2027-01-10','2026-12-27'),['2027-01-03','2027-01-10']);
  assert.equal(s.tasks[0].status,'open');
});
test('snoozing hides an event until the chosen day and money can never be waved away',()=>{
  let s=make(starterState(),{id:'a',title:'取快递',due:'2099-01-04'});
  s.notificationSettings={attention:{enabled:true,enabledAt:'2098-12-01T00:00:00Z',time:'09:00',categories:[]}};
  const id='task:a:2099-01-04',titles=day=>attentionReminderGroups(s,at(day)).filter(g=>/^(task|snooze)/.test(g.id)&&g.events.length).map(g=>g.id);
  assert.deepEqual(titles('2099-01-04'),['task:'+id]);
  s=applyRecord(s,{recordType:'eventMark',eventID:id,action:'snooze',until:'2099-01-06'});
  assert.deepEqual(titles('2099-01-04'),[]);assert.deepEqual(titles('2099-01-06'),['snooze:'+id+':2099-01-06']);
  s=applyRecord(s,{recordType:'eventMark',eventID:id,action:'clear'});assert.deepEqual(titles('2099-01-04'),['task:'+id]);
  assert.throws(()=>applyRecord(s,{recordType:'eventMark',eventID:id,action:'snooze',until:'2020-01-01'}),/今天之后/);
});
test('channels that had every type selected also receive personal tasks',()=>{
  const all=Object.keys(REMINDER_TYPES).filter(t=>t!=='task'),pick=(eventTypes,typesRevision)=>notificationChannels({channels:[{id:'c',eventTypes,typesRevision}]})[0].eventTypes;
  assert.ok(pick(all,2).includes('task'));assert.ok(!pick(all,3).includes('task'));assert.ok(!pick(['repayment'],2).includes('task'));
  assert.ok(pick(all.filter(t=>t!=='hobbyCard'),undefined).includes('hobbyCard'));
});
