import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,upgradeState,applyRecord,ValidationError} from '../Web/model.js';
import {networkGraph,networkSiteNames,networkSiteSummary,NETWORK_SITE_KINDS} from '../Web/life-model.js';
import {networkHTML} from '../Web/life.js';

const base=()=>({...seededState(),logs:[],networkDevices:[],networkSites:[]});
const device=(patch={})=>({recordType:'networkDevice',title:'设备',kind:'router',...patch});
const site=(patch={})=>({recordType:'networkSite',title:'家',kind:'home',...patch});

test('first network device can be saved without an upstream device',()=>{
  // 回归：parentID 曾被表单按「以 ID 结尾」一律加 required，
  // 而第一台设备没有任何上级可选，导致新增设备死锁。
  const s=base();
  const n=applyRecord(s,device({id:'d1',title:'电信光猫',kind:'internet',location:'家',ip:'192.168.1.1'}));
  assert.equal(n.networkDevices.length,1);
  assert.equal(n.networkDevices[0].parentID,'');
  assert.deepEqual(n.networkSites,[]);
});

test('network site keeps name, type and subnet, and rejects duplicates',()=>{
  let s=applyRecord(base(),site({id:'s1',title:'家',kind:'home',network:'192.168.1.0/24',address:'客厅弱电箱'}));
  assert.equal(s.networkSites[0].name,'家');
  assert.equal(s.networkSites[0].title,'家');            // 表单按 title 回填
  assert.equal(s.networkSites[0].network,'192.168.1.0/24');
  assert.ok(NETWORK_SITE_KINDS[s.networkSites[0].kind]);
  assert.throws(()=>applyRecord(s,site({title:'家'})),ValidationError,'同名环境应被拒绝');
  // 改名不改内容不算重复
  s=applyRecord(s,site({id:'s1',title:'家（新）',kind:'home'}));
  assert.equal(s.networkSites[0].name,'家（新）');
});

test('site rejects unknown kind and empty name',()=>{
  for(const patch of [{title:''},{kind:'moonbase'}]) {
    assert.throws(()=>applyRecord(base(),site(patch)),ValidationError,JSON.stringify(patch));
  }
});

test('site names merge archive and device locations without duplicates',()=>{
  const s={...base(),
    networkSites:[{id:'s1',name:'家',kind:'home'},{id:'s2',name:'公司',kind:'office'}],
    networkDevices:[
      {id:'d1',title:'光猫',kind:'internet',location:'家',status:'online'},
      {id:'d2',title:' NAS',kind:'nas',location:'老家',status:'online'},
      {id:'d3',title:'退役设备',kind:'pc',location:'机房',status:'retired'},
    ]};
  // 档案在前，设备里出现过但没建档的名字补在后面；退役设备不参与
  assert.deepEqual(networkSiteNames(s),['家','公司','老家']);
  assert.deepEqual(networkSiteSummary(s,'家'),{total:1,online:1});
  assert.deepEqual(networkSiteSummary(s,'老家'),{total:1,online:1});
  assert.deepEqual(networkSiteSummary(s,'公司'),{total:0,online:0});
});

test('graph folds each site into its own tree',()=>{
  const s={...base(),networkDevices:[
    {id:'a',title:'家光猫',kind:'internet',location:'家',status:'online'},
    {id:'b',title:'家路由',kind:'router',location:'家',status:'online',parentID:'a'},
    {id:'c',title:'公司防火墙',kind:'firewall',location:'公司',status:'online'},
  ]};
  const home=networkGraph({...s,networkDevices:s.networkDevices.filter(d=>d.location==='家')});
  const office=networkGraph({...s,networkDevices:s.networkDevices.filter(d=>d.location==='公司')});
  assert.equal(home.stats.total,2);
  assert.equal(home.stats.roots,1);
  assert.equal(home.edges.length,1);
  assert.equal(office.stats.total,1);
  assert.equal(office.stats.roots,1);
  assert.equal(office.edges.length,0);
});

test('old ledger gains empty network collections',()=>{
  const s=base();delete s.networkSites;delete s.networkDevices;
  const n=upgradeState(s);
  assert.deepEqual(n.networkSites,[]);
  assert.deepEqual(n.networkDevices,[]);
});

test('the topology includes legacy home devices with the actual offline count',()=>{
  const state={...base(),networkDevices:[
    {id:'a',title:'光猫',kind:'internet',status:'online'},
    {id:'b',title:'摄像头',kind:'camera',status:'offline',parentID:'a',linkType:'wifi'},
  ]};
  const html=networkHTML(state);
  assert.match(html,/data-net-site="家"/);
  assert.match(html,/离线 1/);
  assert.match(html,/data-net-from="a" data-net-to="b"/);
});

test('wide fan-out stays compact instead of one long row', () => {
  // 回归：旧布局把 14 个兄弟横排，画布 2500px+，用户在 1440 屏上要横向拖才能看完。
  // 新布局根居中、左右分列，宽度只随层级深度增长，不随孩子数量增长。
  const devices = [{ id: 'r', title: '路由器', kind: 'router', location: '家', status: 'online' }];
  for (let i = 0; i < 14; i += 1) {
    devices.push({ id: `d${i}`, title: `设备 ${i}`, kind: 'pc', location: '家', status: 'online', parentID: 'r' });
  }
  const graph = networkGraph({ networkDevices: devices });
  assert.equal(graph.nodes.length, 15);
  assert.ok(graph.width < 1200, `画布宽度 ${Math.round(graph.width)} 不该超过 1200`);
  // 根节点在画布中央附近
  const root = graph.nodes.find((node) => node.side === 'root');
  assert.ok(Math.abs(root.x + graph.nodeSize.width / 2 - graph.width / 2) < 40, '根节点应居中');
  // 任意两个节点不重叠
  for (let i = 0; i < graph.nodes.length; i += 1) {
    for (let j = i + 1; j < graph.nodes.length; j += 1) {
      const a = graph.nodes[i], b = graph.nodes[j];
      const overlapX = Math.abs(a.x - b.x) < graph.nodeSize.width;
      const overlapY = Math.abs(a.y - b.y) < graph.nodeSize.height;
      assert.ok(!(overlapX && overlapY), `节点重叠：${a.device.title} / ${b.device.title}`);
    }
  }
});

test('deep chain stays in one column per side', () => {
  const devices = [{ id: 'a', title: '光猫', kind: 'internet', location: '家', status: 'online' }];
  let parent = 'a';
  for (let i = 0; i < 4; i += 1) {
    devices.push({ id: `n${i}`, title: `第 ${i} 层`, kind: 'switch', location: '家', status: 'online', parentID: parent });
    parent = `n${i}`;
  }
  const graph = networkGraph({ networkDevices: devices });
  assert.equal(graph.nodes.length, 5);
  // 深链不横向扩张：每侧最多两列，第三层起在同一列往下排。
  assert.equal(graph.maxDepth, 4);
  assert.ok(graph.width < 900, `宽度 ${Math.round(graph.width)}`);
});
