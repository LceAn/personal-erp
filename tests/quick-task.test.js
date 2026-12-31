import test from 'node:test';import assert from 'node:assert/strict';import {parseQuickTask,cnNumber} from '../Web/quick-task.js';
const T='2026-12-27'; // 周日
const p=text=>{const {title,due,time,repeat,important}=parseQuickTask(text,T);return [title,due,time,repeat,...(important?[true]:[])];};
test('one sentence becomes a dated task',()=>{
  assert.deepEqual(p('周五 10 点交电费'),['交电费','2027-01-01','10:00','none']);assert.deepEqual(p('明天下午三点半接孩子'),['接孩子','2026-12-28','15:30','none']);
  assert.deepEqual(p('提醒我后天买牛奶'),['买牛奶','2026-12-29','','none']);assert.deepEqual(p('下周三 14:05 体检'),['体检','2026-12-30','14:05','none'].map((v,i)=>i===1?'2026-12-30':v));
  assert.deepEqual(p('1月15号换驾照'),['换驾照','2027-01-15','','none']);assert.deepEqual(p('三天后取快递'),['取快递','2026-12-30','','none']);assert.deepEqual(p('月底对账'),['对账','2026-12-31','','none']);
  assert.deepEqual(p('今晚倒垃圾'),['倒垃圾','2026-12-27','20:00','none']);assert.deepEqual(p('晚上九点给妈妈打电话'),['给妈妈打电话','2026-12-27','21:00','none']);
});
test('repeats are recognised with their first day',()=>{
  assert.deepEqual(p('每月5号交房租'),['交房租','2027-01-05','','monthly']);assert.deepEqual(p('每周一浇花'),['浇花','2026-12-28','','weekly']);assert.deepEqual(p('每天晚上十点半吃药'),['吃药',T,'22:30','daily']);
  assert.deepEqual(p('每个工作日 9:00 打卡'),['打卡','2026-12-28','09:00','weekdays']);assert.deepEqual(p('每年3月8日体检'),['体检','2027-03-08','','yearly']);
});
test('ordinary words are left alone',()=>{
  assert.deepEqual(p('买 3 号电池'),['买 3 号电池','','','none']);assert.deepEqual(p('坐 10 号线去展览'),['坐 10 号线去展览','','','none']);assert.deepEqual(p('整理书房'),['整理书房','','','none']);assert.deepEqual(p('看《三体》第二部'),['看《三体》第二部','','','none']);
  assert.deepEqual(p('把一月的发票寄出去'),['把一月的发票寄出去','','','none']);assert.deepEqual(p('交物业费!'),['交物业费','','','none',true]);assert.equal(p('明天')[0],'明天');assert.equal(cnNumber('二十三'),23);assert.equal(cnNumber('十'),10);
});
