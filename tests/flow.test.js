import test from 'node:test';
import assert from 'node:assert/strict';
import {monotone} from '../Web/water.js';
import {riverModel,riverLayout,riverHTML,categorySlot} from '../Web/river.js';
import {rulerDays,rulerHTML} from '../Web/day-ruler.js';
import {stackCards} from '../Web/payment-views.js';
import {cardStackHTML} from '../Web/card-stack.js';
import {seededState} from '../Web/model.js';

const sum=rows=>Math.round(rows.reduce((total,row)=>total+row.value,0)*100)/100;
const money=value=>'¥'+value;

test('水面曲线经过每一天的真实值，也不会越过相邻两天',()=>{
  const values=[5,5,9,9.5,2,2,40,-3],at=monotone(values);
  values.forEach((value,i)=>assert.ok(Math.abs(at(i)-value)<1e-9));
  for(let x=0;x<values.length-1;x+=.05){const i=Math.floor(x),low=Math.min(values[i],values[i+1]),high=Math.max(values[i],values[i+1]);assert.ok(at(x)>=low-1e-9&&at(x)<=high+1e-9,`${x} 越界`);}
  assert.equal(monotone([7])(0),7);assert.equal(monotone([])(0),0);
});

test('河流两岸总额相等：有结余记作留下来，透支记作动用存款',()=>{
  const cases=[
    {income:[{label:'工资',value:18700}],categories:[{label:'居住',value:1200},{label:'餐饮',value:88.8}]},
    {income:[{label:'利息',value:12.34}],categories:[{label:'旅行',value:5000},{label:'购物',value:.1},{label:'医疗',value:.2}]},
    {income:[],categories:[{label:'餐饮',value:30},{label:'数码',value:-200}]},
    {income:Array.from({length:7},(_,i)=>({label:'来源'+i,value:i+1})),categories:Array.from({length:9},(_,i)=>({label:'分类'+i,value:10*(i+1)}))},
  ];
  for(const row of cases){const flow=riverModel(row);assert.equal(sum(flow.sources),sum(flow.sinks));assert.equal(sum(flow.sources),Math.round(flow.total*100)/100);}
  assert.equal(riverModel(cases[0]).sinks[0].label,'留下来');
  assert.equal(riverModel(cases[1]).sources.at(-1).label,'动用存款');
  assert.equal(riverModel(cases[2]).sources[0].label,'退款');
  assert.equal(riverModel(cases[3]).sinks.at(-1).label,'其余 4 类');
});

test('分类颜色只跟名字走，与金额名次无关',()=>{
  const a=riverModel({income:[],categories:[{label:'餐饮',value:9},{label:'交通',value:1}]}),b=riverModel({income:[],categories:[{label:'餐饮',value:1},{label:'交通',value:9}]});
  const slot=(flow,label)=>flow.sinks.find(row=>row.label===label).slot;
  for(const label of ['餐饮','交通'])assert.equal(slot(a,label),slot(b,label));
  for(const label of ['餐饮','没见过的分类','',undefined])assert.ok(categorySlot(label)>=1&&categorySlot(label)<=6);
});

test('河流里的名称会转义',()=>{
  const flow=riverModel({income:[{label:'<img src=x onerror=1>',value:10}],categories:[{label:'"><script>',value:4}]});
  const html=riverHTML(flow,riverLayout(flow,{width:600}),{format:money});
  assert.ok(!html.includes('<img')&&!html.includes('<script'));
});

test('同一页的两条河各用各的渐变，不会串色',()=>{
  const flow=riverModel({income:[{label:'工资',value:900}],categories:[{label:'餐饮',value:300}]}),draw=uid=>riverHTML(flow,riverLayout(flow,{width:600}),{format:money,uid});
  const ids=html=>[...html.matchAll(/ id="([^"]+)"/g)].map(match=>match[1]),refs=html=>[...html.matchAll(/url\(#([^)]+)\)/g)].map(match=>match[1]);
  const a=draw('one'),b=draw('two');
  assert.equal(ids(a).filter(id=>ids(b).includes(id)).length,0);
  for(const html of [a,b])assert.ok(refs(html).length&&refs(html).every(id=>ids(html).includes(id)));
});

test('时间尺每天一格，没有记录的日子也占位，最多保留设定天数',()=>{
  const days=rulerDays([{day:'2026-12-03',expense:20,income:0},{day:'2026-11-29',expense:-5,income:8}]);
  assert.deepEqual(days.map(row=>row.day),['2026-11-29','2026-11-30','2026-12-01','2026-12-02','2026-12-03']);
  assert.deepEqual(days.map(row=>row.has),[true,false,false,false,true]);
  assert.equal(days[0].expense,0);
  assert.equal(rulerDays([{day:'2020-01-01'},{day:'2026-12-03'}],{limit:30}).length,30);
  assert.deepEqual(rulerDays([]),[]);assert.equal(typeof rulerHTML(days),'string');
});

test('卡包只展示、不改账本；只读账本没有还款按钮',()=>{
  const state=seededState(),before=JSON.stringify(state);
  state.accounts.find(row=>row.kind==='creditCard').name='<b>卡</b>';const named=JSON.stringify(state);
  const cards=stackCards(state,{writable:true}),readonly=stackCards(state,{writable:false});
  assert.ok(cards.length&&cards.length<=8);assert.notEqual(before,named);assert.equal(JSON.stringify(state),named);
  assert.ok(cards.some(card=>card.actions.some(([label])=>label==='去还款')));
  assert.ok(!readonly.some(card=>card.actions.some(([label])=>label==='去还款')));
  assert.ok(!cardStackHTML(cards).includes('<b>卡'));
});
