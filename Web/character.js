import { objectImg, objectFor, rarityOf, rarityName, RARITIES } from './objects.js?v=20270101.12';
import { flyObject } from './motion.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {inventoryIcon} from './inventory-icons.js?v=20270101.12';
import {possessionValuation} from './model.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/gu,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const SLOTS=[
  {id:'hat',label:'帽子',hint:'遮阳帽、冷帽、头盔',art:'<path d="M3 15h18M6 15v-3a6 6 0 0 1 12 0v3M5 15l-2 2h18l-2-2"/>'},
  {id:'watch',label:'手表',hint:'机械表、手环',art:'<rect x="7" y="7" width="10" height="10" rx="3"/><path d="M9 7V3h6v4m-6 10v4h6v-4m-3-7v2l1.5 1"/>'},
  {id:'top',label:'上衣',hint:'外套、衬衫、冲锋衣',art:'<path d="m8 4-5 3 1.5 5 3.5-1v9h8v-9l3.5 1L21 7l-5-3-4 2zM12 6v14"/>'},
  {id:'pants',label:'下装',hint:'长裤、短裤',art:'<path d="M6 4h12l1.5 16H14l-2-9-2 9H4.5zM6 8h12M12 8v3"/>'},
  {id:'shoes',label:'鞋子',hint:'跑鞋、皮鞋、徒步鞋',art:'<path d="M3 17V9l4 2 2-1 5 4h4a3 3 0 0 1 3 3v2H3zM3 16h18M9 12l2-1m.5 2.5 2-1"/>'},
  {id:'bag',label:'背包',hint:'通勤包、登山包',art:'<rect x="5" y="6" width="14" height="15" rx="3"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5 11h14m-10 5h6m-6 2h6"/>'},
];
export const LEVEL_LABELS=['','入门','会用','熟练','精通','专家'];

export function emptyCharacter(){
  return {equipment:{},skills:[]};
}
export function characterOf(state){
  const raw=state?.character;
  return {
    equipment:raw?.equipment&&typeof raw.equipment==='object'?raw.equipment:{},
    skills:Array.isArray(raw?.skills)?raw.skills:[],
  };
}

const equipmentArt=slot=>`<svg viewBox="0 0 24 24" aria-hidden="true">${slot.art}</svg>`;
const slotById=id=>SLOTS.find(slot=>slot.id===id);
const normalize=value=>String(value??'').normalize('NFKC').trim().toLowerCase();
const slotPatterns=[
  ['hat',/遮阳帽|防风帽|冷帽|头盔|帽子|棒球帽|渔夫帽|毛线帽|鸭舌帽|帽盔|\b(?:hat|helmet|beanie)\b/i],
  ['watch',/手表|手环|腕表|仪表带|\b(?:apple\s?watch|smartwatch|watch)\b/i],
  ['top',/上衣|外套|羽绒服|冲锋衣|衬衫|夹克|卫衣|背心|毛衣|短袖|\b(?:jacket|shirt|hoodie)\b/i],
  ['pants',/下装|裤|\b(?:jeans|pants|trousers|shorts)\b/i],
  ['shoes',/鞋|长靴|短靴|\b(?:sneakers?|boots?|shoes?)\b/i],
  ['bag',/背包|双肩包|书包|登山包|通勤包|挎包|腰包|皮包|单肩包|\b(?:backpack|daypack|bag)\b/i],
];
function suggestedSlot(item){
  const exact=slotPatterns.find(([,pattern])=>pattern.test(item.name))?.[0];
  return exact||slotPatterns.find(([,pattern])=>pattern.test(item.category||''))?.[0]||
    (inventoryIcon(item)==='watch'?'watch':'');
}

function renderSlot(slot,item,possessions,current){
  const linked=possessions.get(item?.possessionID),name=linked?.name||item?.name;
  return `<button type="button" class="ch-slot${name?' is-equipped':''}" data-character-slot="${slot.id}" aria-pressed="${current===slot.id}">
    <span class="ch-slot-icon">${name?objectImg(objectFor(linked||{name})):equipmentArt(slot)}</span>
    <span class="ch-slot-copy">
      <span class="ch-slot-label">${slot.label}</span>
      <strong title="${esc(name||'待穿戴')}">${esc(name||'待穿戴')}</strong>
    </span>
    ${name?'<i class="ch-equipped-marker" aria-hidden="true"></i>':''}
  </button>`;
}

function renderSkill({skill,index,milestones,hobby},editable){
  const level=Math.max(1,Math.min(5,Math.round(Number(skill.level)||1)));
  const done=milestones.filter(row=>Number(row.level)>0).length;
  const rating=Array.from({length:5},(_,i)=>`<i${i<level?' class="is-on"':''}></i>`).join('');
  return `<article class="ch-skill">
    <div class="ch-skill-head">
      <div class="ch-skill-icon">${uiIcon(hobby?'heart':'target')}</div>
      <div><h3>${esc(skill.name||'未命名技能')}</h3><small>${hobby?'来自兴趣档案':milestones.length?'自定义里程碑':'个人技能'}</small></div>
      ${editable?`<button class="ch-skill-edit" type="button" data-character-skill="${index}" aria-label="编辑${esc(skill.name)}">编辑</button>`:''}
    </div>
    <div class="ch-skill-rating">
      <span><strong>${LEVEL_LABELS[level]}</strong><small>${level} / 5</small></span>
      <span class="ch-skill-meter" aria-hidden="true">${rating}</span>
    </div>
    ${milestones.length?`<div class="ch-milestones">
      <div class="ch-milestone-label"><strong>里程碑</strong><span>${done} / ${milestones.length} 已点亮</span></div>
      <div class="ch-skill-chips">${milestones.map((item,i)=>{
        const active=Number(item.level)>0;
        const action=hobby?`data-hobby-skill="${esc(hobby.id)}:${i}"`:`data-skill-child="${index}:${i}"`;
        return editable?`<button type="button" class="ch-chip${active?' is-on':''}" aria-pressed="${active}" ${action}>${esc(item.name)}</button>`:
          `<span class="ch-chip${active?' is-on':''}">${esc(item.name)}</span>`;
      }).join('')}</div>
    </div>`:''}
  </article>`;
}

function characterSkills(state,editable){
  const {skills}=characterOf(state);
  const hobbySkills=(state.hobbies||[]).filter(row=>Array.isArray(row.skills)&&row.skills.length);
  const hobbies=new Map(hobbySkills.map(row=>[String(row.name||'').trim(),row]));
  const roster=skills.map((skill,index)=>{
    const hobby=hobbies.get(String(skill.name||'').trim());
    return {skill,index,hobby,milestones:hobby?.skills||(Array.isArray(skill.children)?skill.children:[])};
  });
  const active=hobbySkills.flatMap(hobby=>hobby.skills.filter(row=>Number(row.level)>0).map(row=>[hobby.name,row.name]));
  for(const {skill,hobby,milestones} of roster){
    if(hobby)continue;
    if(milestones.length)active.push(...milestones.filter(row=>Number(row.level)>0).map(row=>[skill.name,row.name]));
    else if(Number(skill.level)>0)active.push([LEVEL_LABELS[Math.min(5,Math.round(Number(skill.level)))],skill.name]);
  }
  return `<section class="ch-armory-skills" aria-labelledby="ch-skills-title">
    <header class="ch-panel-head"><h3 id="ch-skills-title">${uiIcon('sparkles')}已点亮技能 <small>${active.length}</small></h3>
      ${editable?`<button class="secondary-button" type="button" data-character-add-skill>${uiIcon('plus')}添加技能</button>`:''}
    </header>
    ${active.length?`<ul class="ch-earned">${active.map(([group,name])=>`<li><span>${uiIcon('sparkles')}</span><div><strong>${esc(name)}</strong><small>${esc(group)}</small></div></li>`).join('')}</ul>`:
      '<div class="ch-skills-empty"><strong>还没有点亮的技能</strong><a href="#hobbies">查看兴趣档案</a></div>'}
    ${(state.documents||[]).some(d=>d.status!=='archived'&&['qualification','competition','honor','appointment'].includes(d.docType))?'<a class="ch-archive-link" href="#documents">查看证书与获奖档案</a>':''}
    ${roster.length?`<details class="ch-manage-skills"><summary>管理技能与里程碑</summary><div class="ch-skills">${roster.map(row=>renderSkill(row,editable)).join('')}</div></details>`:''}
  </section>`;
}

const ownedItems=state=>(state.possessions||[]).filter(row=>possessionValuation(row).owned);
const equippedAt=(equipment,id)=>SLOTS.find(slot=>equipment[slot.id]?.possessionID===id);
const byName=(a,b)=>String(a.name).localeCompare(String(b.name),'zh-CN');

function visibleItems(items,equipment,view){
  const query=normalize(view.query);
  return items.filter(item=>(view.mode==='worn'?equippedAt(equipment,item.id):view.mode==='gear'?suggestedSlot(item)||equippedAt(equipment,item.id):true)
    &&(!view.category||item.category===view.category)
    &&(!query||normalize([item.name,item.category,item.storageLocation].filter(Boolean).join(' ')).includes(query)));
}
const RANK=Object.fromEntries(RARITIES.map(([id],index)=>[id,index]));
const daysOwned=item=>item.purchaseDate?Math.max(1,Math.round((Date.now()-Date.parse(item.purchaseDate+'T12:00:00+08:00'))/86400000)):0;
const ORDER={quality:(a,b)=>RANK[rarityOf(b)]-RANK[rarityOf(a)]||(Number(b.purchasePrice)||0)-(Number(a.purchasePrice)||0),recent:(a,b)=>String(b.purchaseDate||'').localeCompare(String(a.purchaseDate||'')),name:()=>0};
function bagItems(items,equipment,view){
  const visible=visibleItems(items,equipment,view),worn=item=>equippedAt(equipment,item.id);
  if(!visible.length)return `<div class="ch-bag-empty">${uiIcon('box')}<strong>${items.length?'没有符合条件的物品':'背包还是空的'}</strong>${items.length?'<button type="button" class="link-button" data-character-reset>显示全部物品</button>':'<a class="link-button" href="#assets?tab=possessions">去登记第一件</a>'}</div>`;
  const rows=[...visible].sort((a,b)=>(ORDER[view.sort]||ORDER.quality)(a,b)||byName(a,b)),blanks=view.layout==='list'?0:Math.max(24,Math.ceil(rows.length/12)*12)-rows.length;
  return `<div class="ch-inventory" data-layout="${view.layout||'cards'}">${rows.map((item,index)=>{
    const slot=worn(item),quality=rarityOf(item);
    return `<button type="button" data-character-item="${esc(item.id)}" class="ch-item" data-rarity="${quality}" aria-pressed="${view.item===item.id}" style="--i:${Math.min(index,24)}" title="${esc(item.name)}">
      <span class="ch-item-art">${objectImg(objectFor(item))}${slot?'<i class="ch-on-item">已穿戴</i>':''}</span>
      <span class="ch-item-copy"><strong>${esc(item.name)}</strong><small>${slot?'已穿戴 · '+esc(slot.label):`${rarityName(quality)} · ${esc(item.category||'未分类')}`}</small></span></button>`;
  }).join('')}${'<span class="ch-item is-blank" aria-hidden="true"></span>'.repeat(blanks)}</div>`;
}

function bagSelection(items,equipment,view,editable){
  const item=items.find(row=>row.id===view.item);
  if(!item)return '';
  const worn=equippedAt(equipment,item.id),target=slotById(view.slot),previous=equipment[view.slot],quality=rarityOf(item),days=daysOwned(item),price=Number(item.purchasePrice)||0,fits=suggestedSlot(item)||worn||target;
  const action=worn?.id===view.slot?'已穿戴':worn?'移动到'+target?.label:previous?.name?'替换'+target?.label:'穿戴';
  const money=value=>'¥'+value.toLocaleString('zh-CN',{maximumFractionDigits:value<100?2:0});
  const facts=[['购入',price?money(price):''],['陪了你',days?days+' 天':''],['平均一天',price&&days?money(price/days):''],['放在',item.storageLocation],['保修到',item.warrantyUntil]].filter(([,value])=>value);
  return `<div class="ch-card" data-rarity="${quality}"><div class="ch-card-stage"><i></i>${objectImg(objectFor(item))}</div>
    <div class="ch-card-copy"><p><b>${rarityName(quality)}</b>${esc(item.category||'未分类')}${worn?`<span>已穿戴 · ${esc(worn.label)}</span>`:''}</p><h3>${esc(item.name)}</h3>
      ${facts.length?`<dl>${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:''}
      <div class="ch-wear-controls">${editable&&fits?`<label><span class="sr-only">装备位</span><select data-character-target><option value="">选择装备位</option>${SLOTS.map(slot=>`<option value="${slot.id}"${view.slot===slot.id?' selected':''}>${slot.label}</option>`).join('')}</select></label>
        <button class="primary-button" type="button" data-character-wear${!target||worn?.id===view.slot?' disabled':''}>${target?esc(action):'穿戴'}</button>`:''}<button class="secondary-button" type="button" data-character-show="${esc(item.id)}">打开档案</button></div></div>
    <button type="button" class="ch-selection-close" data-character-dismiss aria-label="关闭物品详情">×</button></div>`;
}

function slotDetail(equipment,possessions,view,editable){
  const slot=slotById(view.slot);
  if(!slot)return `<p>点选装备位查看或更换物品</p><div class="ch-stage-actions"><button class="secondary-button" type="button" data-character-find>打开背包</button></div>`;
  const item=equipment[slot.id],asset=possessions.get(item?.possessionID);
  return `<div><strong>${esc(slot.label)} · ${esc(asset?.name||item?.name||'待穿戴')}</strong>
    ${item?.note?`<small>${esc(item.note)}</small>`:''}</div>
    ${editable?`<div class="ch-stage-actions"><button class="secondary-button" type="button" data-character-find>选背包物品</button>
    <button class="link-button" type="button" data-character-manual>${item?.name?'编辑':'手动登记'}</button>
    ${item?.name?'<button class="link-button" type="button" data-character-unequip>卸下</button>':''}</div>`:''}`;
}

export function characterHTML(state,{displayName='',editable=true,view={}}={}){
  const {equipment}=characterOf(state),items=ownedItems(state);
  const possessions=new Map((state.possessions||[]).map(row=>[row.id,row]));
  const equipped=SLOTS.filter(slot=>equipment[slot.id]?.name).length;
  const meter=SLOTS.map((_,index)=>`<i class="${index<equipped?'is-on':''}"></i>`).join('');
  const categories=[...new Set(items.map(item=>item.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
  const column=ids=>ids.map(id=>renderSlot(slotById(id),equipment[id],possessions,view.slot)).join('');
  return `<div class="ch-profile" data-pane="${view.pane||'armory'}">
    <nav class="ch-mobile-nav" aria-label="档案分区"><button type="button" data-character-pane="armory" aria-pressed="${view.pane!=='bag'}">${uiIcon('person')}人物与技能</button><button type="button" data-character-pane="bag" aria-pressed="${view.pane==='bag'}">${uiIcon('box')}物品背包 · ${items.length}</button></nav>
    <section class="ch-armory" aria-labelledby="ch-gear-title">
      <div class="ch-studio" data-depth><svg class="ch-contours" viewBox="0 0 480 440" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="currentColor"><defs><path id="ch-isoline" d="M-165 -120C-87 -160,-22 -146,28 -113S119 -91,136 -39S143 25,184 65S225 160,163 173S26 129,-15 148S-136 206,-174 149S-147 71,-177 23S-238 -81,-165 -120Z"/></defs>${Array.from({length:18},(_,i)=>`<use href="#ch-isoline" transform="translate(345 133) rotate(-18) scale(${(.28+i*.115).toFixed(3)})"/>`).join('')}</svg>
      <header class="ch-armory-head"><div><p><i></i>角色装备</p><h2 id="ch-gear-title">${esc(displayName||'我的角色')}</h2></div>
        <div class="ch-capacity"><span><strong>${equipped}</strong> / ${SLOTS.length} 已穿戴</span><span class="ch-capacity-meter" aria-hidden="true">${meter}</span></div></header>
      <div class="ch-stage">
        <div class="ch-slot-column">${column(['hat','top','pants'])}</div>
        <div class="ch-model">
          <img class="ch-portrait" src="./character-portrait.webp?v=20270101.12" width="640" height="960" alt="">
        </div>
        <div class="ch-slot-column">${column(['watch','bag','shoes'])}</div>
      </div>
      <div class="ch-slot-detail" aria-live="polite">${slotDetail(equipment,possessions,view,editable)}</div>
      </div>${characterSkills(state,editable)}
    </section>
    <section class="card ch-backpack" aria-labelledby="ch-bag-title">
      <header class="ch-panel-head ch-bag-head"><h2 id="ch-bag-title">物品背包 <small>${items.length} 件</small></h2>
        <a href="#assets?tab=possessions" class="ch-panel-link">实物资产 ${uiIcon('outgoing')}</a></header>
      <div class="ch-bag-filter">
        <label class="ch-bag-search">${uiIcon('search')}<span class="sr-only">搜索背包</span><input data-character-query type="search" placeholder="搜索物品" value="${esc(view.query)}"></label>
        <label><span class="sr-only">背包分类</span><select data-character-category><option value="">全部分类</option>
          ${categories.map(category=>`<option value="${esc(category)}"${category===view.category?' selected':''}>${esc(category)}</option>`).join('')}</select></label>
      </div>
      <div class="ch-bag-bar"><div class="ch-bag-modes" aria-label="物品范围">
        ${[['all','全部物品'],['gear','可穿戴'],['worn','已穿戴']].map(([id,label])=>`<button type="button" data-character-mode="${id}" aria-pressed="${(view.mode||'all')===id}">${label}</button>`).join('')}
      </div><label class="ch-sort"><span class="sr-only">排序</span><select data-character-sort>${[['quality','按品质'],['recent','最近添置'],['name','按名字']].map(([id,label])=>`<option value="${id}"${(view.sort||'quality')===id?' selected':''}>${label}</option>`).join('')}</select></label><div class="ch-layout-picker" aria-label="背包布局">
        <button type="button" data-character-layout="cards" aria-label="卡片布局" title="卡片布局" aria-pressed="${view.layout!=='list'}">${uiIcon('grid')}</button>
        <button type="button" data-character-layout="list" aria-label="清单布局" title="清单布局" aria-pressed="${view.layout==='list'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h2M3 12h2M3 18h2"/></svg></button>
      </div></div>
      <div class="ch-bag-selection" aria-live="polite">${bagSelection(items,equipment,view,editable)}</div>
      <div class="ch-bag-list" aria-label="物品列表">${bagItems(items,equipment,view)}</div>
      <footer class="ch-bag-footer"><span data-character-count role="status">${visibleItems(items,equipment,view).length} / ${items.length} 件物品</span><span>${categories.length} 个分类</span></footer>
    </section>
  </div>`;
}

export function createCharacterUI({root,getState,getUser,isReady,defaults=()=>({}),changeEquipment,editSlot,showItem,notify}){
  const view={slot:'',item:'',query:'',category:'',mode:'all',layout:'cards',sort:'quality',pane:'armory',pinned:false};
  function reset(){
    const {mode='all',sort='quality'}=defaults();
    Object.assign(view,{slot:'',item:'',query:'',category:'',mode,sort,pane:'armory',pinned:false});
  }
  let owner,saving=false;
  const prefKey=()=> 'erp.character.display.'+owner;
  const saveDisplay=()=>{if(owner)try{localStorage.setItem(prefKey(),JSON.stringify({layout:view.layout}));}catch{}};
  const restoreDisplay=()=>{if(owner)try{
    const saved=JSON.parse(localStorage.getItem(prefKey())||'{}');
    if(['list','cards'].includes(saved.layout))view.layout=saved.layout;
  }catch{}};
  const canEdit=()=>isReady()&&getUser()?.sharedRole!=='read';
  function refresh(){
    const state=getState(),{equipment}=characterOf(state),items=ownedItems(state);
    const bag=root.querySelector('.ch-bag-list'),scroll=bag.scrollTop;
    if(view.item&&!visibleItems(items,equipment,view).some(row=>row.id===view.item))view.item='';
    bag.innerHTML=bagItems(items,equipment,view);
    bag.scrollTop=scroll;
    root.querySelector('.ch-bag-selection').innerHTML=bagSelection(items,equipment,view,canEdit()&&!saving);
    root.querySelector('.ch-slot-detail').innerHTML=slotDetail(equipment,new Map((state.possessions||[]).map(row=>[row.id,row])),view,canEdit()&&!saving);
    for(const button of root.querySelectorAll('[data-character-slot]'))button.setAttribute('aria-pressed',String(button.dataset.characterSlot===view.slot));
    root.querySelector('[data-character-count]').textContent=visibleItems(items,equipment,view).length+' / '+items.length+' 件物品';
    for(const button of root.querySelectorAll('[data-character-layout]'))button.setAttribute('aria-pressed',String(button.dataset.characterLayout===view.layout));
    for(const button of root.querySelectorAll('[data-character-mode]'))button.setAttribute('aria-pressed',String(button.dataset.characterMode===view.mode));
  }
  function pane(value){
    view.pane=value;
    root.querySelector('.ch-profile').dataset.pane=value;
    for(const el of root.querySelectorAll('[data-character-pane]'))el.setAttribute('aria-pressed',String(el.dataset.characterPane===value));
  }
  function render(){
    const activeOwner=getUser()?.id||'',sameOwner=owner===activeOwner;
    const managing=sameOwner&&root.querySelector('.ch-manage-skills')?.open;
    if(owner!==activeOwner){
      owner=activeOwner;
      Object.assign(view,{slot:'',item:'',query:'',category:'',mode:'all',layout:'cards',pane:'armory',pinned:false});
      reset();restoreDisplay();
    }
    const state=getState(),scroll=root.querySelector('.ch-bag-list')?.scrollTop||0;
    root.innerHTML=characterHTML(state,{displayName:getUser()?.displayName,editable:canEdit(),view});
    root.querySelector('.ch-bag-list').scrollTop=sameOwner?scroll:0;
    if(managing&&root.querySelector('.ch-manage-skills'))root.querySelector('.ch-manage-skills').open=true;
  }
  async function wear(item){
    if(saving||!view.slot||!canEdit())return;
    const selected=view.slot,current=characterOf(getState()).equipment[selected]||null;
    saving=true;
    refresh();
    try{
      // 先记下它在背包里的位置，换装成功后从那里飞到身上。
      const from=item&&root.querySelector(`[data-character-item="${CSS.escape(item.id)}"] .object`),spot=from?.getBoundingClientRect(),src=from?.src;
      await changeEquipment(selected,item,current);
      if(spot)requestAnimationFrame(()=>flyObject({getBoundingClientRect:()=>spot},root.querySelector(`[data-character-slot="${selected}"] .ch-slot-icon`),{src,spin:360}));
      render();pane('armory');
      root.querySelector(`[data-character-slot="${selected}"]`)?.focus({preventScroll:true});
    }catch(error){notify(error.message||'装备变更失败','error');refresh();}
    finally{saving=false;refresh();}
  }
  root.addEventListener('input',event=>{
    if(!event.target.matches('[data-character-query]'))return;
    view.query=event.target.value;
    root.querySelector('.ch-bag-list').scrollTop=0;
    refresh();
  });
  root.addEventListener('change',event=>{
    if(event.target.matches('[data-character-category]'))view.category=event.target.value;
    else if(event.target.matches('[data-character-sort]'))view.sort=event.target.value;
    else if(event.target.matches('[data-character-target]')){view.slot=event.target.value;view.pinned=!!view.slot;}
    else return;
    refresh();
  });
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled)return;
    const data=button.dataset;
    if(data.characterPane){pane(data.characterPane);return;}
    if(data.characterLayout){view.layout=data.characterLayout;saveDisplay();refresh();return;}
    if('characterReset' in data){
      Object.assign(view,{query:'',category:'',mode:'all',item:''});
      root.querySelector('[data-character-category]').value='';
      root.querySelector('[data-character-query]').value='';
      refresh();root.querySelector('[data-character-query]').focus();return;
    }
    if('characterDismiss' in data){
      const old=view.item;view.item='';refresh();
      Array.from(root.querySelectorAll('[data-character-item]')).find(b=>b.dataset.characterItem===old)?.focus();return;
    }
    if(data.characterSlot){
      view.slot=data.characterSlot;view.pinned=true;
      refresh();
    }else if(data.characterMode){
      view.mode=data.characterMode;root.querySelector('.ch-bag-list').scrollTop=0;
      refresh();
    }else if(data.characterItem){
      const item=ownedItems(getState()).find(row=>row.id===data.characterItem);
      if(!item)return;
      const equipment=characterOf(getState()).equipment;
      view.item=item.id;
      if(!view.pinned)view.slot=equippedAt(equipment,item.id)?.id||suggestedSlot(item);
      refresh();
      root.querySelectorAll('[data-character-item]').forEach(row=>{if(row.dataset.characterItem===view.item)row.focus({preventScroll:true});});
    }else if(data.characterShow)showItem(data.characterShow);
    else if('characterFind'in data){
      pane('bag');root.querySelector('[data-character-query]').focus();
    }else if('characterManual'in data)editSlot(view.slot);
    else if('characterUnequip'in data)wear(null);
    else if('characterWear'in data&&view.item)wear({possessionID:view.item});
  });
  return {render,hide(){},reset};
}
