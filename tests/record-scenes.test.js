import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clusterPins,shortAmount,spanLabel,tagHTML,railLanes,premiumMonths,elapsedMonths,monthOffset,addDays,ageLabel,petKind,presetAttrs,monthWallHTML,blisterHTML,starterHTML,validityRailHTML,horizonHTML} from '../Web/record-scenes.js';
import {booksHTML,visionsHTML,insuranceHTML,investmentsHTML,documentsHTML,healthHTML,medicationsHTML,loansHTML,petsHTML,donationsHTML} from '../Web/life.js';
import {vehiclesHTML} from '../Web/vehicles.js';
import {phonesHTML} from '../Web/phones.js';
import {seededState} from '../Web/model.js';
import {applyLifeRecord,normalizeLifeState} from '../Web/life-model.js';

const views={documents:documentsHTML,health:healthHTML,medications:medicationsHTML,pets:petsHTML,donations:donationsHTML,insurance:insuranceHTML,investments:investmentsHTML,loans:loansHTML,books:booksHTML,visions:visionsHTML,vehicles:vehiclesHTML,phones:phonesHTML};
const blank=()=>normalizeLifeState({...seededState(),accounts:[],logs:[],commitments:[],possessions:[],memberships:[]});
const unescape=text=>text.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const day=offset=>addDays(new Date(Date.now()+8*3600e3).toISOString().slice(0,10),offset);
const save=(state,...rows)=>{for(const row of rows)assert.equal(applyLifeRecord(state,row),true);return state;};

test('时间轴上的针不会穿过左右任何一个标签',()=>{
  const cases=[[3,6,9,12],[1,1,1],[0,14,15,16,40],[70,80,83,90,99],[81,84,86],[50]];
  for(const lefts of cases){
    const width=15.5,endAt=82,lanes=railLanes(lefts,{width,endAt});
    const span=left=>left>endAt?[left-width,left]:[left,left+width];
    lefts.forEach((left,i)=>lefts.forEach((other,j)=>{
      if(i===j)return;
      const [a,b]=span(left),[c,d]=span(other);
      if(a<d&&c<b)assert.notEqual(lanes[i],lanes[j],`${lefts} 的标签 ${i} 与 ${j} 重叠`);
      // 右侧的针落在左侧标签范围内时必须更矮
      if(left<=endAt&&other>left&&other<b)assert.ok(lanes[j]<lanes[i],`${lefts} 的针 ${j} 穿过标签 ${i}`);
    }));
  }
});

test('日期扎堆时合并成少数几根针，一份都不漏',()=>{
  const items=Array.from({length:40},(_,i)=>({id:i,left:i*.4})),options={width:15.5,endAt:82};
  const groups=clusterPins(items,item=>item.left,{...options,maxLanes:4});
  assert.ok(Math.max(...groups.map(group=>group.lane))<4);
  assert.deepEqual(groups.flatMap(group=>group.items.map(item=>item.id)),items.map(item=>item.id));
  const sparse=clusterPins([{left:5},{left:40},{left:90}],item=>item.left,options);
  assert.equal(sparse.length,3,'不拥挤时各自独立');
  assert.deepEqual(clusterPins([],item=>item.left,options),[]);
  const same=clusterPins(Array.from({length:9},()=>({left:3})),item=>item.left,options);
  assert.equal(same.reduce((sum,group)=>sum+group.items.length,0),9);
});

test('短金额与时长写法',()=>{
  assert.deepEqual([0,8544,30000,5555555,11111110,123456789,370370367].map(shortAmount),['0','8,544','3 万','555.6 万','1,111 万','1.23 亿','3.7 亿']);
  assert.equal(spanLabel('2026-12-26','2027-01-19'),'24 天');
  assert.equal(spanLabel('2026-12-26','2027-12-26'),'365 天');
  assert.equal(spanLabel('2026-12-26','2028-01-30'),'1 年 1 个月');
  assert.equal(spanLabel('2026-12-26','2028-12-26'),'2 年');
  assert.match(tagHTML('red','<b>'),/&lt;b&gt;/);
});

test('正常状态不打标签，只标例外',()=>{
  const state=save(blank(),{recordType:'medication',title:'在吃的药',expiresAt:day(200),stock:90,dailyUse:1},{recordType:'medication',title:'过期的药',expiresAt:day(-5),stock:3,dailyUse:1},{recordType:'medication',title:'停掉的药',expiresAt:day(200),status:'finished'},
    {recordType:'policy',title:'寿险',insType:'life',status:'active',cycle:'yearly',premium:10,coverage:100,nextDueDate:day(20)},{recordType:'policy',title:'旧保单',insType:'life',status:'lapsed',cycle:'yearly',premium:10,coverage:100});
  const tags=html=>[...html.matchAll(/class="rc-tag" data-tone="(\w+)">([^<]+)</g)].map(match=>match.slice(1).join(' '));
  assert.deepEqual(tags(medicationsHTML(state)),['red 已过期','muted 已停用'],'过期的排最前，且不再催着补货');
  assert.deepEqual(tags(insuranceHTML(state)),['muted 停缴']);
});

test('捐赠与去年基本持平时不出现 -0%',()=>{
  const year=Number(day(0).slice(0,4)),state=save(blank(),{recordType:'donation',title:'a',cause:'other',date:`${year}-01-02`,amount:9999},{recordType:'donation',title:'b',cause:'other',date:`${year-1}-01-02`,amount:10000});
  assert.doesNotMatch(donationsHTML(state),/-0%/);
});

test('保费月历按缴费周期展开，不算停缴、趸缴和到期之后的月份',()=>{
  const row={status:'active',premium:100,title:'x'};
  const total=(rows,today='2026-12-26')=>premiumMonths(rows,today).map(month=>month.total);
  assert.deepEqual(total([{...row,cycle:'yearly',nextDueDate:'2027-03-06'}]),[0,0,0,100,0,0,0,0,0,0,0,0]);
  assert.equal(total([{...row,cycle:'monthly',nextDueDate:'2027-01-08'}]).filter(Boolean).length,11);
  assert.deepEqual(total([{...row,cycle:'monthly',nextDueDate:'2027-01-08',expiresAt:'2027-02-28'}]).slice(0,4),[0,100,100,0]);
  assert.equal(total([{...row,cycle:'yearly',nextDueDate:'2026-10-01'}])[0],100,'逾期未缴算在本月');
  assert.equal(total([{...row,cycle:'single',nextDueDate:'2027-01-01'},{...row,cycle:'yearly',status:'lapsed',nextDueDate:'2027-01-01'}]).reduce((a,b)=>a+b),0);
});

test('月份与年龄换算',()=>{
  assert.equal(elapsedMonths('2025-11-21','2026-12-26'),13);
  assert.equal(elapsedMonths('2025-11-27','2026-12-26'),12);
  assert.equal(elapsedMonths('2027-01-01','2026-12-26'),0);
  assert.equal(monthOffset('2026-12-26',1),'2027-01');
  assert.equal(monthOffset('2025-11-21',360),'2055-11');
  assert.equal(ageLabel('2024-07-09','2026-12-26'),'2 岁 5 个月');
  assert.equal(ageLabel('2026-12-20','2026-12-26'),'6 天大');
  assert.equal(ageLabel('2027-01-01','2026-12-26'),'');
  assert.deepEqual(['英短猫','柯基犬','垂耳兔','玄凤鹦鹉','锦鲤鱼','乌龟',''].map(petKind),['cat','dog','rabbit','bird','fish','other','other']);
});

test('药板和格子墙的数量与档案一致',()=>{
  const full=html=>(html.match(/is-full/g)||[]).length;
  assert.equal(full(blisterHTML({days:5})),5);
  assert.equal(full(blisterHTML({days:45})),28);
  assert.match(blisterHTML({days:45}),/另有 17 天的量/);
  assert.equal(full(blisterHTML({days:0})),0);
  const level=html=>Number(html.match(/rc-bottle-fill"[^>]* y="([\d.]+)"/)[1]);
  assert.ok(level(blisterHTML({days:28,form:'liquid'}))<level(blisterHTML({days:7,form:'liquid'})),'余量越多，瓶里的液面越高');
  const cells=(html,name)=>(html.match(new RegExp(`class="${name}" d="([^"]*)"`))?.[1].match(/M/g)||[]).length;
  const wall=monthWallHTML({term:360,elapsed:13});
  assert.equal(cells(wall,'is-done'),13);assert.equal(cells(wall,'is-left'),347);assert.equal(cells(wall,'is-now'),1);
  assert.doesNotMatch(monthWallHTML({term:12,elapsed:30}),/is-now/);
});

test('空账本的每个页面都给出能直接开始的模板，预设字段都是表单里真实存在的值',()=>{
  for(const [name,render] of Object.entries(views)){
    const html=render(blank());
    assert.match(html,/class="rc-template"/,`${name} 没有起步模板`);
    assert.doesNotMatch(html,/undefined|NaN|\[object/,name);
    for(const [,type,raw] of html.matchAll(/data-life-add="(\w+)" data-life-preset="([^"]*)"/g)){
      const preset=JSON.parse(unescape(raw)),state=blank();
      const base={document:{expiresAt:'2030-01-01'},policy:{status:'active',premium:1,nextDueDate:'2030-01-01'},holding:{title:'x',quantity:1},healthRecord:{costSelf:1},medication:{title:'x',stock:10,expiresAt:'2030-01-01'},pet:{title:'x'},donation:{title:'x',amount:1},book:{title:'x',finishedAt:'2026-01-01'},vehicle:{title:'x'},phone:{number:'13800138000'}}[type];
      assert.ok(base,`${name} 的模板类型 ${type} 未覆盖`);
      assert.doesNotThrow(()=>save(state,{...base,...preset,recordType:type}),`${name} ${raw}`);
    }
  }
});

test('用户填写的内容在新页面里全部转义',()=>{
  const evil='<img src=x onerror=alert(1)>"\'',state=blank();
  save(state,
    {recordType:'document',title:evil,docType:'passport',expiresAt:day(40),issuer:evil,notes:evil},
    {recordType:'healthRecord',title:evil,healthType:'visit',date:day(-3),costSelf:10,institution:evil,notes:evil},
    {recordType:'medication',title:evil,expiresAt:day(90),stock:5,dailyUse:1,forWhom:evil,spec:evil},
    {recordType:'pet',id:'p1',title:evil,species:evil,breed:evil,birthday:day(-400)},
    {recordType:'petCost',title:evil,petID:'p1',date:day(-2),costType:'food',amount:10},
    {recordType:'donation',title:evil,cause:'education',date:day(-9),amount:10,organization:evil,notes:evil},
    {recordType:'policy',title:evil,insType:'life',status:'active',cycle:'yearly',premium:10,coverage:100,nextDueDate:day(20),insured:evil,insurer:evil},
    {recordType:'holding',title:evil,holdType:'fund',quantity:1,costPrice:1,currentPrice:2,notes:evil},
    {recordType:'book',title:evil,author:evil,status:'reading',totalPages:10,currentPage:3},
    {recordType:'vision',title:evil,status:'active',kind:'goal',targetDate:day(30)});
  for(const [name,render] of Object.entries(views)){
    const html=render(state);
    assert.doesNotMatch(html,/<img src=x/,name);
    assert.doesNotMatch(html,/undefined|NaN|\[object/,name);
  }
  assert.doesNotMatch(presetAttrs('policy',{insured:evil}),/<img|"'"/);
});

test('只是打开页面不会改动账本',()=>{
  const state=save(blank(),{recordType:'document',title:'护照',docType:'passport',expiresAt:day(45)},{recordType:'pet',id:'p1',title:'团子'},{recordType:'book',title:'活着',status:'reading'});
  const before=JSON.stringify(state);
  for(const render of Object.values(views))render(state);
  assert.equal(JSON.stringify(state),before);
});

test('健康记录可以翻看往年，合计按所选年份',()=>{
  const now=new Date('2026-12-26T04:00:00Z'),state=blank();
  save(state,{recordType:'healthRecord',id:'a',title:'今年体检',healthType:'checkup',date:'2026-11-01',costSelf:480},
    {recordType:'healthRecord',id:'b',title:'去年看牙',healthType:'dental',date:'2025-12-30',costSelf:1500});
  const current=healthHTML(state,'all',now),past=healthHTML(state,'all',now,{year:'2025'});
  assert.match(current,/今年体检/);assert.doesNotMatch(current,/去年看牙/);
  assert.match(past,/去年看牙/);assert.match(past,/¥1,500\.00/);assert.doesNotMatch(past,/今年体检/);
  assert.match(healthHTML(state,'all',now,{year:'1999'}),/今年体检/,'无效年份退回今年');
});

test('保障缺口带着被保人和险种打开保单表单',()=>{
  const state=save(blank(),{recordType:'policy',title:'寿险',insType:'life',status:'active',cycle:'yearly',premium:10,coverage:100,nextDueDate:day(20),insured:'爸爸'});
  const presets=[...insuranceHTML(state).matchAll(/data-life-preset="([^"]*)"/g)].map(match=>JSON.parse(unescape(match[1])));
  assert.deepEqual(presets.map(item=>item.insType),['critical','medical','accident']);
  assert.ok(presets.every(item=>item.insured==='爸爸'));
});

test('时间线与样式表接入正常',()=>{
  assert.match(validityRailHTML([{id:'1',title:'护照',days:45,level:'soon'},{id:'2',title:'身份证',days:4000,level:'ok'}],'2026-12-26'),/未来两年有 1 份到期，另有 1 份在两年以后/);
  assert.match(horizonHTML({items:[{title:'极光',date:'2027-07-14',kind:'experience',attrs:''}],undated:2,today:'2026-12-26'}),/离「极光」还有 200 天/);
  assert.match(starterHTML({tone:'docs',title:'t',note:'n',options:[]}),/life-empty/);
  assert.match(readFileSync(new URL('../Web/index.html',import.meta.url),'utf8'),/records\.css/);
});
