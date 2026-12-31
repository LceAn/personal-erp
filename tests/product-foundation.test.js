import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebPlatform,installationState} from '../Web/platform.js';
import {navigationDestinations,navigationMatches,navigationSearchScore,NAVIGATION_GROUPS} from '../Web/navigation.js';
import {WORKSPACE_VIEWS,workspacePage,workspaceRoute,workspaceSectionKey} from '../Web/workspace.js';
import {characterHTML} from '../Web/character.js';
import {applyRecord,seededState,upgradeState} from '../Web/model.js';

test('character equipment moves one owned asset without overwriting skills or ledger entries',()=>{
  const possessions=[
    {id:'fixture-pack',name:'通勤背包',purchaseStatus:'purchased'},
    {id:'fixture-plan',name:'待买的帽子',purchaseStatus:'planned'},
  ];
  const base=upgradeState({...seededState(),possessions,character:{equipment:{},skills:[{name:'游泳',level:3}]}});
  const equip=(state,slot,item,expected=null)=>applyRecord(state,{recordType:'character',equipmentChange:{slot,item,expected}});
  const first=equip(base,'bag',{possessionID:'fixture-pack'});
  assert.equal(first.character.equipment.bag.name,'通勤背包');
  assert.deepEqual(equip(first,'bag',{possessionID:'fixture-pack'}).character,first.character);
  assert.throws(()=>equip(first,'bag',null),/装备位已在其他设备更新/);
  assert.throws(()=>equip(first,'hat',{possessionID:'fixture-plan'}),/已拥有的实物/);
  const moved=equip(first,'top',{possessionID:'fixture-pack'});
  assert.deepEqual(Object.keys(moved.character.equipment),['top']);
  const removed=equip(moved,'top',null,moved.character.equipment.top);
  assert.deepEqual(removed.character.equipment,{});
  assert.deepEqual(removed.character.skills,base.character.skills);
  assert.deepEqual(removed.logs,base.logs);
  assert.deepEqual(removed.possessions,base.possessions);
});

test('every product destination restores its exact view and asset subpage',()=>{
  const items=navigationDestinations({admin:true});
  assert.equal(new Set(items.map(item=>item.id)).size,items.length);
  assert.deepEqual(new Set(items.map(item=>item.view)),new Set(Object.keys(WORKSPACE_VIEWS)));
  for(const item of items){const route=workspaceRoute(item.route);assert.equal(route.view,item.view);if(item.tab)assert.equal(route.context.tab,item.tab);}
  for(const tab of ['accounts','benefits','possessions','commitments','security'])assert.equal(items.filter(item=>item.view==='assets'&&item.tab===tab).length,1);
  assert.ok(!navigationDestinations().some(item=>item.view==='admin'));
});
test('feature search finds finance synonyms and requires all query words',()=>{
  const items=navigationDestinations();
  for(const [query,id] of [['资产总览','dashboard'],['我的钱','dashboard'],['账户余额','accounts'],['五险一金','security'],['固定收入','recurring'],['订阅会员','digital'],['微信','payments'],['steam','games'],['ＥＰＩＣ','games'],['公积金 比例','security']])assert.ok(items.filter(item=>navigationMatches(item,query)).some(item=>item.id===id),query);
  assert.ok(!items.some(item=>navigationMatches(item,'公积金 不存在的词')));
  const ranked=items.filter(item=>navigationMatches(item,'五险一金')).sort((a,b)=>navigationSearchScore(b,'五险一金')-navigationSearchScore(a,'五险一金'));
  assert.equal(ranked[0].id,'security','specific social contributions outrank the broader income description');
  assert.ok(navigationMatches({label:'导出 JSON 备份',keywords:'导出 备份'},'导出 JSON'));
  assert.equal(NAVIGATION_GROUPS.length,5,'收支、账户、资产、兴趣和家庭');
});
test('subpage identity distinguishes reading position from date filters',()=>{
  assert.equal(workspacePage('assets',{tab:'memberships'}).title,'虚拟资产');
  assert.equal(workspacePage('assets',{tab:'commitments'}).group,'收支与复盘');
  assert.deepEqual(workspaceRoute('#settings?tab=api'),{view:'settings',context:{tab:'integrations',section:'api'}});
  assert.deepEqual(workspaceRoute('#settings?tab=chat'),{view:'assistant',context:{}});
  assert.equal(workspacePage('settings',{tab:'integrations'}).title,'连接与自动化');
  assert.equal(workspacePage('settings',{tab:'models'}).title,'AI 模型');
  assert.deepEqual(workspaceRoute('#settings?tab=rules').context,{tab:'integrations',section:'rules'});
  assert.deepEqual(workspaceRoute('#settings?tab=models').context,{tab:'integrations',section:'models'});
  assert.deepEqual(workspaceRoute('#settings?tab=runtime').context,{tab:'data',section:'runtime'});
  assert.deepEqual(workspaceRoute('#settings?tab=data&section=statement').context,{tab:'integrations',section:'access'});
  assert.deepEqual(workspaceRoute('#settings?tab=notifications&section=channels').context,{tab:'notifications',section:'channels'});
  assert.equal(workspacePage('about',{tab:'changelog'}).title,'更新记录');
  assert.equal(workspacePage('assets',{tab:'bad'}).title,'账户明细');
  assert.notEqual(workspaceSectionKey('assets',{tab:'security'}),workspaceSectionKey('assets',{tab:'accounts'}));
  assert.equal(workspaceSectionKey('assets',{tab:'security',month:'2026-10'}),workspaceSectionKey('assets',{tab:'security',month:'2026-11'}));
});
test('HTTP access does not claim secure clipboard, offline shell or installation',async()=>{
  let copied=false;
  const platform=createWebPlatform({window:{isSecureContext:false},navigator:{clipboard:{writeText:async()=>{copied=true;}},serviceWorker:{}}});
  assert.equal(platform.capabilities().clipboard,false);
  assert.equal(platform.capabilities().offlineShell,false);
  await assert.rejects(platform.copyText('private'),/手动选择复制/);
  assert.equal(copied,false);
  const view=installationState(platform.capabilities(),{promptAvailable:true});
  assert.equal(view.canInstall,false);assert.match(view.hint,/HTTPS/);
});
test('installation state changes cleanly between browser, iOS and standalone',()=>{
  assert.equal(installationState({secure:true,standalone:false,ios:false},{promptAvailable:true}).canInstall,true);
  assert.equal(installationState({secure:true,standalone:false,ios:false}).canInstall,false);
  assert.equal(installationState({secure:true,standalone:false,ios:true}).iosSteps,true);
  const installed=installationState({secure:true,standalone:true,ios:true},{promptAvailable:true});
  assert.equal(installed.canInstall,false);assert.equal(installed.iosSteps,false);
  assert.equal(installed.status,'应用窗口');
});
test('clipboard adapter propagates permission errors to its caller',async()=>{
  const platform=createWebPlatform({window:{isSecureContext:true},navigator:{clipboard:{writeText:async()=>{throw new Error('permission denied');}}}});
  assert.equal(platform.capabilities().clipboard,true);
  await assert.rejects(platform.copyText('test'),/permission denied/);
});
test('file adapter defers object URL cleanup and removes temporary links',()=>{
  const events=[],timers=[];let link;
  const win={Blob,URL:{createObjectURL:()=>{events.push('create');return 'blob:test';},revokeObjectURL:url=>events.push('revoke '+url)},setTimeout:(fn,delay)=>{timers.push({fn,delay});}};
  const doc={createElement:()=>link={click(){events.push('click');},remove(){events.push('remove');}},body:{append:()=>events.push('append')}};
  createWebPlatform({window:win,document:doc,navigator:{}}).downloadFile({content:'test',name:'backup.json',type:'application/json'});
  assert.equal(link.download,'backup.json');assert.equal(link.href,'blob:test');
  assert.deepEqual(events,['create','append','click','remove']);assert.ok(timers[0].delay>=1000);
  timers[0].fn();assert.equal(events.at(-1),'revoke blob:test');
});
test('unsupported file export fails explicitly',()=>{
  assert.throws(()=>createWebPlatform({window:{}}).downloadFile({content:'a',name:'a'}),/不支持文件导出/);
});

test('every business view opens a real preferences panel and old values survive a reload',async()=>{
  const {VIEW_SETTING_IDS,settingsForView,readViewSettings,viewSetting,setViewSetting} = await import('../Web/view-settings.js');
  for(const id of Object.keys(WORKSPACE_VIEWS).filter(k=>!['settings','about','admin','activity'].includes(k))){
    const section=settingsForView(id);
    assert.ok(VIEW_SETTING_IDS.includes(section),id);
    assert.deepEqual(workspaceRoute('#settings?tab=views&section='+section).context,{tab:'views',section});
  }
  const old={viewSettings:{books:{defaultFilter:'wishlist'},travel:{mapSource:'route'},movies:{showDoubanRating:false},logs:{sort:'bad'}}};
  const prefs={viewSettings:readViewSettings(old),weekStart:0};
  assert.equal(viewSetting(prefs,'books','defaultFilter'),'planned');
  assert.equal(viewSetting(prefs,'travel','mapSource'),'street');
  assert.equal(viewSetting(prefs,'movies','showDoubanRating'),false);
  assert.equal(viewSetting(prefs,'logs','sort'),'newest');
  setViewSetting(prefs,'calendar','dateStyle','chinese');
  assert.equal(viewSetting({viewSettings:readViewSettings(prefs)},'calendar','dateStyle'),'chinese');
  assert.equal(viewSetting(prefs,'calendar','weekStart'),'0');
  const hidden=navigationDestinations({hidden:['payments','games','network']});
  assert.ok(!hidden.some(i=>['games','network','payment-debit','cards-manage','payments'].includes(i.view)));
});

// Asset icons interpret legacy free-form names without changing the original record.
test('inventory recognises different computer parts, peripherals and broader legacy categories',async()=>{
 const {inventoryIcon}=await import('../Web/inventory-icons.js');
 const {uiIcon}=await import('../Web/icons.js');
 const kinds=[
  ['MacBook Pro','数码','laptop'],['Mac mini M4','电子设备','desktop'],['ThinkPad 键盘','电脑','keyboard'],
  ['笔记本电脑 DDR5 内存条','电脑','memory'],['PCIe ＮＶＭＥ 固态硬盘','电脑','solidDrive'],
  ['西部数据 机械硬盘','数码','hardDrive'],['硬盘盒','数码','accessory'],['RTX 4060','数码','graphics'],
  ['Intel Core i5-12400F','配件','chip'],['群晖 DS923+','网络','server'],['小米路由器','网络','router'],
  ['AirPods Pro','数码','headphones'],['水月雨 MM3A 音箱','设备','speaker'],
  ['物品 A','家具','home'],['物品 B','无分类','box'],
 ];
 for(const [name,category,icon] of kinds)assert.equal(inventoryIcon({name,category}),icon,name);
 assert.equal(inventoryIcon({name:'SSD',purchaseStatus:'planned'}),'solidDrive');
 assert.equal(inventoryIcon({name:'未命名',purchaseStatus:'planned'}),'target');
 assert.equal(new Set(kinds.map(([, ,icon])=>uiIcon(icon))).size,new Set(kinds.map(([, ,icon])=>icon)).size);
});

test('backpack displays only owned items, combines category, status and search, and preserves read-only access',()=>{
  const s={possessions:[
    {id:'w',name:'机械表',category:'通勤',storageLocation:'书房'},
    {id:'l',name:'笔记本电脑',category:'数码'},
    {id:'p',name:'计划头盔',purchaseStatus:'planned'}
  ],character:{equipment:{watch:{name:'机械表',possessionID:'w'}},skills:[{name:'摄影',level:3}]}};
  const html=view=>characterHTML(s,{view,editable:false,displayName:'<角色>'});
  assert.match(html({}),/&lt;角色&gt;/);
  assert.match(html({}),/data-character-item="l"/);
  assert.doesNotMatch(html({}),/data-character-item="p"/);
  assert.doesNotMatch(html({mode:'worn'}),/data-character-item="l"/);
  assert.match(html({query:'书房',category:'通勤',mode:'gear',layout:'list'}),/data-layout="list"/);
  assert.match(html({category:'数码',mode:'worn'}),/没有符合条件的物品/);
  assert.match(html({item:'w',slot:'watch'}),/data-character-show="w"/);
  assert.doesNotMatch(html({item:'w',slot:'watch'}),/data-character-(wear|manual|unequip|add-skill)/);
  assert.doesNotMatch(html({}),/data-character-(scene|turn)|<canvas/);
  assert.match(html({}),/<img class="object [^>]*src="\.\/props\/[a-zA-Z0-9]+\.webp/);
});

test('全景日历显示设置继承旧天气与健康偏好，恢复默认值后重新显示',async()=>{
 const {viewSettingsHTML,readViewSettings,viewSetting,VIEW_SETTING_GROUPS,resetViewSettings}=await import('../Web/view-settings.js');
 const prefs={viewSettings:readViewSettings({showWeather:false,showVitals:false,viewSettings:{calendar:{showChinaHolidays:true}}})};
 for(const key of ['showWeather','showVitals'])assert.equal(viewSetting(prefs,'calendar',key),false);
 assert.equal(viewSetting(prefs,'calendar','showChinaHolidays'),true);
 assert.match(viewSettingsHTML(prefs),/data-vitals-open/);
 resetViewSettings(prefs,VIEW_SETTING_GROUPS.find(row=>row.id==='calendar'));
 for(const key of ['showWeather','showVitals'])assert.equal(viewSetting(prefs,'calendar',key),true);
 assert.equal(viewSetting(prefs,'calendar','showChinaHolidays'),false);
});
