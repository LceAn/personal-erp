import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createApp} from '../server/index.js';
import {applyBotCommand, botListRequest} from '../server/bot-list.js';
import {planPurchases, restockNeeded, stockValue} from '../Web/bot-list-model.js';
import {navigationDestinations, navigationMatches} from '../Web/navigation.js';
import {workspaceRoute} from '../Web/workspace.js';

function fixture() {
  const part = {name:'10kΩ', model:'R10K', package:'0603', status:'待购'};
  return {
    revision:15, schema_version:1, source:'main', degraded:false, movements:[],
    inventory:[{...part, id:'wrong', quantity:18, package:'0805'},
      {...part, id:'a', quantity:2, unit:'颗', unitPrice:0.03, tags:['在用']},
      {...part, id:'b', quantity:3, unit:'颗', fromPack:'电阻包', packPrice:5, packSpecCount:10, origQty:10, consumed:7}],
    projects:[{id:'project', name:'PCB', bom:[{...part,id:'first',refDes:'R1-R4',quantity:4},
      {...part,id:'excluded',refDes:'R5',quantity:0,status:'排除'}]},
      {id:'other', name:'PCB 2', bom:[{...part,id:'second',refDes:'R6-R7',quantity:2}]}],
  };
}

test('plugin respects navigation visibility and has a stable settings route', () => {
  const item = navigationDestinations().find(entry => entry.id === 'bot-list');
  assert.ok(navigationMatches(item,'Bot_list BOM'));
  assert.equal(item.route, '#bot-list');
  assert.ok(!navigationDestinations({hidden:['bot-list']}).some(entry => entry.id === item.id));
  assert.deepEqual(workspaceRoute('#settings?tab=integrations&section=plugins').context, {tab:'integrations',section:'plugins'});
});

test('component values, restock thresholds and cross-project batch reservations', () => {
  const data = fixture();
  const [,a,b] = data.inventory;
  assert.equal(stockValue(a),0.06);
  assert.ok(Math.abs(stockValue(b)-0.15)<1e-9);
  assert.equal(restockNeeded(b),3);
  assert.equal(restockNeeded({...a,minStock:2,targetStock:10}),8);
  assert.equal(restockNeeded({...b, tags:['闲置']}),0);
  const plan = planPurchases(data);
  assert.deepEqual(plan.map(r => r.missing),[0,1]);
  assert.deepEqual(plan[0].lines.map(l => [l.itemId,l.quantity]),[['a',2],['b',2]]);
  assert.equal(plan[1].lines[0].quantity,1);
  assert.deepEqual(data,fixture());
});

test('a multi-batch allocation can only be reversed once and appends matching movements', () => {
  const command = {revision:15, projectId:'project', bomId:'first'};
  const picked = applyBotCommand(fixture(), {...command,action:'allocate'});
  assert.deepEqual(picked.inventory.map(i => i.quantity),[18,0,1]);
  assert.equal(picked.inventory[2].consumed,9);
  assert.equal(picked.projects[0].bom[0].status,'已有');
  assert.throws(() => applyBotCommand(picked,{...command,action:'status',status:'已购'}),/退回/);
  const restored = applyBotCommand(picked,{...command,action:'return'});
  assert.deepEqual(restored.projects,fixture().projects);
  assert.deepEqual(restored.inventory,fixture().inventory);
  assert.deepEqual(restored.movements.slice(2).map(row => row.reversalOf),picked.movements.map(row => row.id));
  assert.throws(() => applyBotCommand(restored,{...command,action:'return'}),/领用记录/);
  picked.movements[1].allocationId = 'another';
  assert.throws(() => applyBotCommand(picked,{...command,action:'return'}),/不一致/);
  assert.equal(picked.inventory[1].quantity,0);
});

test('rejects stale, degraded or invalid commands without changing input', () => {
  const data = fixture();
  const command = {action:'consume', revision:15, itemId:'a',quantity:1};
  for (const quantity of [0,-1,1.5,3,'2']) assert.throws(() => applyBotCommand(data,{...command,quantity}),{statusCode:422});
  assert.throws(() => applyBotCommand(data,{...command,revision:14,force:true}),{statusCode:409});
  assert.throws(() => applyBotCommand({...data,degraded:true},command),{statusCode:409});
  assert.throws(() => applyBotCommand(data,{action:'addPart',revision:15,projectId:'project',refDes:'r5'}),/已有/);
  assert.throws(() => applyBotCommand(data,{action:'allocate',revision:15,projectId:'other',bomId:'second'}),/完整领用/);
  assert.deepEqual(data,fixture());
});

test('unconfigured remote connections, disabled services and read-only writes fail before connecting', async () => {
  const admin = {role:'admin'};
  const req = {headers:{host:'localhost:4173'},socket:{remoteAddress:'192.0.2.23'},method:'GET'};
  await assert.rejects(botListRequest(req,admin,{}),{statusCode:403});
  await assert.rejects(botListRequest(req,admin,{ERP_BOTLIST_URL:'off'}),{statusCode:403});
  await assert.rejects(botListRequest({...req,method:'POST'},{...admin,sharedRole:'read'},{ERP_BOTLIST_URL:'http://localhost:8000'}),{statusCode:403});
});

async function listen(server) {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  return 'http://127.0.0.1:'+server.address().port;
}

test('session-only bridge preserves the ledger and uses the server token and revision lock', async t => {
  const directory = await mkdtemp(join(tmpdir(),'bot-list-test-'));
  const upstream = fixture();
  let requests = 0, writes = 0, mode = '';
  const bot = createServer(async (req,res) => {
    requests++;
    assert.equal(req.headers.cookie,undefined);
    assert.equal(req.headers['x-botlist-token'],'sample-test-token');
    assert.equal(req.url,'/api/data');
    if (mode === '401') { res.writeHead(401); return res.end('must not leak'); }
    if (req.method === 'GET') return res.end(JSON.stringify({...upstream,corrupt:['private-file']}));
    let body = '';
    for await (const chunk of req) body += chunk;
    const {base_revision,...changes} = JSON.parse(body);
    assert.deepEqual(Object.keys(changes).sort(),['inventory','movements','projects']);
    assert.equal(base_revision,upstream.revision);
    if (mode === 'race') { res.writeHead(409); return res.end('{}'); }
    writes++;
    Object.assign(upstream,changes);
    res.end(JSON.stringify({ok:true,revision:++upstream.revision}));
  });
  const env = {ERP_DATA_FILE:join(directory,'state.json'),ERP_BOTLIST_URL:await listen(bot),ERP_BOTLIST_TOKEN:'sample-test-token'};
  const app = await createApp({env,automation:false});
  const base = await listen(app);
  t.after(async () => {
    await Promise.all([bot,app].map(server => new Promise(resolve => server.close(resolve))));
    await app.runtime.close();
    await rm(directory,{recursive:true,force:true});
  });
  const url = base+'/api/plugins/bot-list';
  async function register(username) {
    const response = await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({username,password:'Testing-plugins-2026'})});
    assert.equal(response.status,200);
    await response.text();
    return response.headers.get('set-cookie').split(';')[0];
  }
  const cookie = await register('bot-admin');
  const member = await register('bot-member');
  const profile = async cookie => (await (await fetch(base+'/api/auth/me',{headers:{cookie}})).json()).user;
  const adminProfile = await profile(cookie);
  assert.equal(adminProfile.botListEnabled,true);
  assert.doesNotMatch(JSON.stringify(adminProfile),/sample-test-token|127\.0\.0\.1:/);
  assert.equal((await profile(member)).botListEnabled,undefined);
  const headers = {cookie,'content-type':'application/json'};
  const post = input => fetch(url,{method:'POST',headers,body:JSON.stringify(input)});
  const state = async () => (await fetch(base+'/api/state',{headers})).json();
  const before = await state();
  assert.equal((await fetch(url)).status,401);
  assert.equal((await fetch(url,{headers:{cookie:member}})).status,403);
  assert.equal(requests,0);
  const result = await fetch(url,{headers});
  assert.equal(result.headers.get('cache-control'),'no-store');
  assert.deepEqual(await result.json(),fixture());
  const command = {revision:15,action:'restock',itemId:'a',quantity:3,force:true,inventory:[],url:'http://example.invalid/'};
  const updated = await post(command);
  assert.equal(updated.status,200);
  assert.equal((await updated.json()).revision,16);
  assert.equal(upstream.inventory[1].quantity,5);
  assert.equal(upstream.movements[0].type,'restock');
  assert.equal((await post(command)).status,409);
  mode = 'race';
  assert.equal((await post({...command,revision:16})).status,409);
  mode = '401';
  const rejected = await fetch(url,{headers});
  assert.equal(rejected.status,502);
  assert.doesNotMatch(await rejected.text(),/sample-test-token|must not leak/);
  assert.equal(writes,1);
  assert.deepEqual(await state(),before);
});

test('editing a batch preserves quantities and pack pricing. Manual reversals are append-only', () => {
  const base = fixture();
  const edit = {action:'editItem',revision:15,itemId:'b',name:'10kΩ',model:'R10K',package:'0603',location:'柜 2',
    minStock:4,targetStock:8,quantity:88,unitPrice:55};
  assert.throws(() => applyBotCommand(base,{...edit,targetStock:4}), /目标库存/);
  const batch = applyBotCommand(base,edit).inventory[2];
  assert.equal(batch.location,'柜 2');
  assert.equal(batch.quantity,3);
  assert.equal(stockValue(batch),stockValue(base.inventory[2]));
  assert.equal(restockNeeded(batch),5);
  const removed = applyBotCommand(base,{action:'consume',revision:15,itemId:'a',quantity:2});
  const reverse = {action:'reverse',revision:15,movementId:removed.movements[0].id};
  const undone = applyBotCommand(removed,reverse);
  assert.deepEqual(undone.inventory,base.inventory);
  assert.equal(undone.movements[1].reversalOf,reverse.movementId);
  assert.throws(() => applyBotCommand(undone,reverse),/冲销/);
  const allocated = applyBotCommand(base,{action:'allocate',revision:15,projectId:'project',bomId:'first'});
  assert.throws(() => applyBotCommand(allocated,{...reverse,movementId:allocated.movements[0].id}),/项目领用/);
});

test('plugin center persists private credentials, verifies before saving, and enforces connection changes', async t => {
  const directory = await mkdtemp(join(tmpdir(),'plugins-test-'));
  const requests=[];
  const fake = createServer((req,res)=>{
    requests.push({path:req.url,bot:req.headers['x-botlist-token'],bearer:req.headers.authorization,cookie:req.headers.cookie});
    if (req.url==='/api/data') return res.end(JSON.stringify(fixture()));
    if (req.url==='/redirect') {res.writeHead(302,{location:'/metrics'});return res.end();}
    if (req.url==='/metrics') return res.end(JSON.stringify({metrics:[{label:'在线',value:8,unit:'台',extra:true}],private:'ignored'}));
    res.end('{}');
  });
  const upstream = await listen(fake);
  const alt = upstream.replace('127.0.0.1','localhost');
  const env={ERP_DATA_FILE:join(directory,'state.json'),ERP_BOTLIST_URL:upstream,ERP_BOTLIST_TOKEN:'env-secret',ERP_PLUGIN_ORIGINS:alt};
  const app=await createApp({env,automation:false});
  const base=await listen(app), url=base+'/api/plugins';
  t.after(async()=>{
    await Promise.all([fake,app].map(server=>new Promise(resolve=>server.close(resolve))));
    await app.runtime.close();
    await rm(directory,{recursive:true,force:true});
  });
  const signup=async username=>{
    const response=await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username,password:'Testing-plugins-2026'})});
    assert.equal(response.status,200);
    await response.text();
    return response.headers.get('set-cookie').split(';')[0];
  };
  const headers={cookie:await signup('plugin-owner'),'content-type':'application/json'};
  const member=await signup('plugin-member');
  assert.equal((await fetch(url)).status,401);
  assert.equal((await fetch(url,{headers:{cookie:member}})).status,403);
  const get=async (path='')=>(await fetch(url+path,{headers})).json();
  const post=async (input,status=200,path='')=>{
    const res=await fetch(url+path,{method:'POST',headers,body:JSON.stringify(input)});
    const data=await res.json();
    assert.equal(res.status,status,JSON.stringify(data));
    assert.doesNotMatch(JSON.stringify(data),/env-secret|new-secret|board-key/);
    return data;
  };
  const first=await get();
  assert.equal(first.bot.tokenSource,'environment');
  assert.equal(first.revision,0);
  const bot={id:'bot-list',revision:0};
  const preview=await post({...bot,action:'test'});
  assert.equal(preview.result.inventory,3);
  assert.equal(requests.at(-1).bot,'env-secret');
  await post({...bot,action:'save',url:alt},422);
  await post({...bot,action:'save',url:'http://127.0.0.1:3',token:'new-secret'},403);
  assert.equal(requests.length,1);
  const saved=await post({...bot,action:'save',url:alt,token:'new-secret',readOnly:true});
  assert.equal(requests.at(-1).bot,'new-secret');
  assert.equal(saved.bot.readOnly,true);
  assert.equal((await get('/bot-list')).readOnly,true);
  const command={action:'consume',itemId:'a',quantity:1,revision:15,connection:saved.bot.connection};
  await post(command,403,'/bot-list');
  await post({...bot,action:'toggle',enabled:false},409);
  const updated=await post({...bot,action:'save',revision:1,url:alt,readOnly:false});
  assert.equal(requests.at(-1).bot,'new-secret');
  assert.notEqual(saved.bot.connection,updated.bot.connection);
  await post(command,409,'/bot-list');
  const reset=await post({...bot,action:'reset',revision:2});
  assert.equal(reset.bot.tokenSource,'environment');
  assert.equal(requests.at(-1).bot,'env-secret');
  await post({...bot,action:'toggle',revision:3,enabled:false});
  assert.equal((await fetch(url+'/bot-list',{headers})).status,403);
  const web={action:'save',revision:4,kind:'web',name:'我的应用',url:'https://example.org/tool'};
  for (const url of ['javascript:alert(1)','file:///etc/','https://example.org/?key=value','https://me:pwd@example.org/'])
    await post({...web,url},422);
  const added=(await post(web)).apps[0];
  const edited=await post({...web,id:added.id,revision:5,pinned:false,name:'家庭工具'});
  assert.equal(edited.apps[0].pinned,false);
  await post({action:'remove',id:added.id,revision:6});
  const dashboard={kind:'dashboard',action:'save',revision:7,url:upstream+'/metrics',name:'设备',token:'board-key'};
  const count=requests.length;
  await post({...dashboard,url:upstream+'/redirect'},502);
  assert.equal(requests.length,count+1);
  await post({...dashboard,url:upstream+'/bad'},422);
  await post({...dashboard,url:'https://127.0.0.1/metrics'},403);
  assert.equal((await get()).revision,7);
  const board=await post(dashboard);
  assert.deepEqual(board.result.metrics,[{label:'在线',value:'8',unit:'台'}]);
  const {id}=board.apps[0], path='/dashboard/'+id;
  assert.deepEqual(await get(path),board.result);
  assert.equal(requests.at(-1).bearer,'Bearer board-key');
  assert.ok(requests.every(r=>!r.cookie));
  const {readdir,readFile}=await import('node:fs/promises');
  const dir=join(directory,'plugin-connections');
  const files=await readdir(dir);
  assert.equal(files.length,1);
  assert.doesNotMatch(await readFile(join(dir,files[0]),'utf8'),/board-key|new-secret|env-secret/);
  await post({action:'toggle',id,enabled:false,revision:8});
  assert.equal((await fetch(url+path,{headers})).status,403);
  assert.equal((await post({action:'remove',id,revision:9})).apps.length,0);
});

import {examples,validatePackage,makeReport,newer} from '../server/plugin-packages.js';

test('plugin kit validation rejects unsupported code, secrets, paths and invalid versions',()=>{
  const p=examples[2];
  for (const change of [{format:'something-else'},{kind:'bot-list'},{version:'1.00.0'},{source:'eval'},
    {token:'do-not-store'},{url:'https://example.org'},{script:'invalid'},{main:'file.js'},
    {report:{metrics:[{label:'x',path:'constructor.name'}]}},{report:{metrics:[{label:'x',path:'inventory',op:'execute'}]}}])
    assert.throws(()=>validatePackage({...p,...change}),{statusCode:422});
  for (const pkg of examples) assert.deepEqual(validatePackage(JSON.parse(JSON.stringify(pkg))),pkg);
  assert.ok(newer('1.10.0','1.9.99'));
  assert.ok(!newer('2.0.0','2.0.0'));
  assert.ok(!newer('1.99.0','2.0.0'));
});

test('custom reporting works with nested fields, aggregations, distribution and bounded rows',()=>{
  const data={items:[{n:2,group:'A'},{n:3,group:'B'},{n:4,group:'A'}]};
  const spec=validatePackage({...examples[4],report:{
    metrics:[{label:'first',path:'items.0.n'},...['sum','count','avg','min','max'].map(op=>({op,label:op,path:'items',field:'n'}))],
    groups:{title:'groups',field:'group',path:'items'},
    table:{title:'table',path:'items',limit:2,columns:[{label:'value',path:'n'}]},
  }}).report;
  const report=makeReport(spec,data);
  assert.deepEqual(report.metrics.map(x=>x.value),['2','9','3','3','2','4']);
  assert.deepEqual(report.groups.items,[['A',2],['B',1]]);
  assert.deepEqual(report.table.rows,[['2'],['3']]);
  assert.equal(report.table.total,3);
  assert.throws(()=>makeReport(spec,{}),{statusCode:422});
});

test('kit installs, updates, rollback and uninstall are isolated and preserve connection permissions',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'erp-kit-'));
  const requests=[];
  const service=createServer((req,res)=>{
    requests.push([req.method,req.url,req.headers.authorization,req.headers['x-botlist-token']]);
    res.end(JSON.stringify(req.url==='/api/data'?fixture():{summary:{total:23}}));
  });
  const root=await listen(service);
  const env={ERP_DATA_FILE:join(dir,'state.json'),ERP_BOTLIST_URL:root,ERP_BOTLIST_TOKEN:'default-private'};
  const app=await createApp({env,automation:false}), host=await listen(app);
  t.after(async()=>{
    await Promise.all([service,app].map(s=>new Promise(done=>s.close(done))));
    await app.runtime.close();await rm(dir,{recursive:true,force:true});
  });
  const signup=await fetch(host+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({username:'test-kits',password:'Testing-plugins-2026'})});
  assert.equal(signup.status,200);await signup.text();
  const headers={cookie:signup.headers.get('set-cookie').split(';')[0],'content-type':'application/json'};
  const url=host+'/api/plugins';
  const get=async (path='')=>(await fetch(url+path,{headers})).json();
  let revision=0;
  const post=async (input,status=200)=>{
    const response=await fetch(url,{method:'POST',headers,body:JSON.stringify({revision,...input})});
    const result=await response.json();
    assert.equal(response.status,status,JSON.stringify(result));
    assert.doesNotMatch(JSON.stringify(result),/default-private|custom-private/);
    if (response.ok && result.revision) revision=result.revision;
    return result;
  };
  const {examples:kits}=await get('/examples');
  assert.equal(kits.length,5);
  assert.equal((await get()).bot.package.version,'1.0.0');
  const inspect=p=>post({action:'inspect',package:p});
  const install=(p,extra={},status=200)=>post({action:'install',reviewedVersion:'',package:p,...extra},status);
  assert.equal((await inspect(kits[2])).version,undefined);
  assert.equal(requests.length,0);
  const added=await install(kits[2],{pinned:false,name:'自定义库存'});
  const id=added.affected;
  assert.equal(added.result.metrics[0].value,'3');
  assert.equal(requests[0][3],env.ERP_BOTLIST_TOKEN);
  await install(kits[2],{},409);
  await install({...kits[3],source:'http'},{reviewedVersion:'1.0.0'},422);
  await install(kits[3],{reviewedVersion:'0.9.0'},409);
  const upgraded=await install(kits[3],{reviewedVersion:'1.0.0',url:'https://invalid.example',name:'ignored'});
  assert.equal(upgraded.apps[0].pinned,false);
  assert.equal(upgraded.apps[0].name,'自定义库存');
  assert.equal(upgraded.apps[0].id,id);
  assert.equal(upgraded.apps[0].previousVersion,'1.0.0');
  assert.equal((await get('/dashboard/'+id)).table.total,3);
  await post({action:'rollback',id});
  assert.equal((await get('/dashboard/'+id)).table,undefined);
  await post({action:'rollback',id},422);
  const custom={...kits[4],report:{metrics:[{label:'总数',path:'summary.total'}]}};
  const remote=await install(custom,{url:root+'/summary',appURL:root+'/site',token:'custom-private'});
  const changed={...custom,version:'1.1.0'};
  const original=revision;
  await install({...changed,report:{metrics:[{label:'无效',path:'missing'}]}},{reviewedVersion:'1.0.0'},422);
  assert.equal((await get()).revision,original);
  const updated=await install(changed,{reviewedVersion:'1.0.0',token:'ignored',url:root+'/other'});
  assert.equal(updated.apps[1].id,remote.affected);
  assert.equal(updated.apps[1].appURL,root+'/site');
  assert.equal(updated.apps[1].url,root+'/summary');
  assert.deepEqual(requests.at(-1),['GET','/summary','Bearer custom-private',undefined]);
  await post({action:'save',id:'bot-list',readOnly:true,url:root});
  const inventory=await install(kits[1],{reviewedVersion:'1.0.0',readOnly:false});
  assert.equal(inventory.bot.readOnly,true);
  const stock=await get('/bot-list');
  assert.equal(stock.pageSize,50);
  assert.ok(stock.report.groups);
  assert.ok(stock.readOnly);
  await post({action:'uninstall',id:'bot-list'});
  assert.equal((await get()).bot.installed,false);
  assert.equal((await fetch(url+'/bot-list',{headers})).status,403);
  assert.equal((await fetch(url+'/dashboard/'+id,{headers})).status,403);
  await post({action:'toggle',id:'bot-list',enabled:true},403);
  const fresh=await install(kits[0]);
  assert.ok(fresh.bot.readOnly);
  assert.equal((await get('/dashboard/'+id)).metrics[0].value,'3');
  const web={format:'jiadice.plugin/v1',kind:'web',name:'网页',version:'1.0.0',id:'home.web'};
  await install(web,{url:'javascript:invalid'},422);
  const link=await install(web,{url:'https://example.org/'});
  assert.equal(link.apps.at(-1).kind,'web');
  assert.ok(requests.every(([method])=>method==='GET'));
});
