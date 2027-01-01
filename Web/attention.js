import {reviewQueue} from './monthly-review.js?v=20270101.12';
import {paydayBreakdown} from './payday.js?v=20270101.12';
import {reminderBatch} from './message-templates.js?v=20270101.12';
import {reminderPreviewHTML} from './message-editor.js?v=20270101.12';
import {attentionCategory,attentionTime,safeAttentionPolicy} from './attention-view.js?v=20270101.12';
import {createTodoBoard} from './todo-board.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {notificationChannels} from './reminder-options.js?v=20270101.12';
import {attentionEvents,attentionReminderGroups,normalizeAttentionPolicy,tripBenefitAdvice,ATTENTION_TYPES,validAttentionDay} from './attention-model.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {formatMoney} from './model.js?v=20270101.12';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=v=>`${Number(v.slice(5,7))}月${Number(v.slice(8,10))}日`;
export function tripAdviceHTML(state,trip){
 if(['completed','cancelled','archived'].includes(trip.status))return '';
 const advice=tripBenefitAdvice(state,trip);
 return `<section class="trip-benefit-advice"><h4>出行权益建议 <small>${advice.filter(a=>a.eligible).length} 项匹配 · ${advice.filter(a=>!a.eligible).length} 项待核验</small></h4>${!trip.startDate?'<p>补充出发日期、交通方式及站点后，检查已有权益。</p>':advice.length?advice.map(a=>`<article><div><strong>${esc(a.title)}</strong><span class="status-tag ${a.eligible?'ready':'planned'}">${a.eligible?'符合已录入条件':'需要核验'}</span></div><p>${esc(a.cardName)}${a.quantity!==null?' · 当前余次 '+a.quantity:''}</p><p>${a.eligible?`${esc(a.location)} · ${date(a.date)} · ${a.needed} 人 · ${a.usageCost===0?'已录入免使用费':'每次费用 '+formatMoney(a.usageCost)}${a.deadline?' · 预约截止 '+esc(new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short'}).format(new Date(a.deadline))):' · 已录入无需提前预约'}`:'待补：'+esc(a.missing.join('、'))}</p>${a.ruleNotes?`<p>${esc(a.ruleNotes)}</p>`:''}<div class="attention-row-actions">${a.eligible?`<button class="secondary-button" data-trip-benefit-plan="${esc(a.benefitID)}" data-attention-trip="${esc(trip.id)}" data-plan-selected="${a.selected?'false':'true'}">${a.selected?'移出出行清单':'加入出行清单'}</button>`:''}<button class="link-button" data-attention-benefit="${esc(a.benefitID||'')}" data-attention-card="${esc(a.cardID||'')}">${a.benefitID?'查看 / 补充权益':'新增权益'}</button>${a.bookingURL&&/^https?:\/\//.test(a.bookingURL)?`<a class="link-button" href="${esc(a.bookingURL)}" target="_blank" rel="noopener noreferrer">打开预约入口</a>`:''}</div>${a.selected?'<p class="attention-note">已加入清单，尚未确认预约；未扣除权益次数。</p>':''}</article>`).join(''):'<p>暂无已匹配权益。可在生活权益中维护高铁／机场场景、适用站点和次数。</p>'}<p class="attention-note">建议依据已录入资料，实际余次、预约及服务可用性仍需向权益服务方核对。</p></section>`;
}
export function benefitRuleFormHTML(){
 return `<fieldset class="benefit-rule-form span-two" data-record-group="benefit"><legend>出行适用规则（可选）</legend><label>适用场景<select id="record-benefit-scene"><option value="none">普通生活权益</option><option value="rail">高铁贵宾厅</option><option value="flight">机场贵宾厅</option></select></label><div id="benefit-travel-fields" hidden><label>适用站点 / 机场<textarea id="record-benefit-locations" rows="2" placeholder="按权益说明填写，多个站点用逗号分隔"></textarea></label><div class="attention-form-grid"><label>每次使用费用（元）<input id="record-benefit-usage-cost" type="number" min="0" max="1000000000" step="0.01" placeholder="未知留空，免费填0" /></label><label>最多适用人数（含本人）<input id="record-benefit-travelers" type="number" min="0" max="20" step="1" placeholder="未知留空，仅本人填1" /></label><label>需提前预约（小时）<input id="record-benefit-booking-hours" type="number" min="0" max="720" step="1" placeholder="未知留空，无需提前填0" /></label><label>预约入口（可选）<input id="record-benefit-booking-url" type="url" placeholder="https://" /></label></div><label>其他适用条件<textarea id="record-benefit-rule-notes" rows="2" placeholder="如支付卡、身份证件、开放时段等；复杂条件未确认时不要勾选下方核验"></textarea></label><label class="check-field"><input id="record-benefit-rule-verified" type="checkbox" />已核对本权益的适用条件及额外限制</label><p class="attention-note">未核验的资料只作为候选，不会判定免费或保证可用；次数沿用该权益库存，不重复创建资产。</p></div></fieldset>`;
}
export function createAttentionUI({getState,getOwner,isReady=()=>true,canEdit=()=>true,onSave,commitRecord,onChange,openSource,openBenefit,onRouteChange,notify,onReview}){
 const root=document.querySelector('#attention-root'),workspace=root.closest('.view');
 const dialog=document.createElement('dialog');dialog.id='attention-workspace-dialog';dialog.className='attention-dialog';dialog.setAttribute('aria-labelledby','attention-dialog-title');document.body.append(dialog);
 let owner='',period='week',activeTab='tasks',mode=null,draft=null,saving=false,returnToSettings=false,previewKind='week',previewChannel='',opener=null;
 const inside=selector=>dialog.querySelector(selector);
 const currentPolicy=()=>safeAttentionPolicy(getState().notificationSettings?.attention).policy;
 const closeDialog=()=>{if(saving)return;if(dialog.open)dialog.close();else resetDialog();};
 function resetDialog(){mode=null;draft=null;returnToSettings=false;dialog.innerHTML='';}
 function readPolicy(){
  const form=inside('#attention-policy-form'),field=name=>form.elements.namedItem(name);
  if(!field('time').value)throw Error('请选择发送时间');
  const input={enabled:field('enabled').checked,monthly:field('monthly').checked,weekly:field('weekly').checked,event:field('event').checked,dueDay:field('dueDay').checked,leadDays:Number(field('leadDays').value),time:field('time').value,categories:[...form.querySelectorAll('[name=categories]:checked')].map(el=>el.value)};
  input.payday=field('paydayDay').value?{day:Number(field('paydayDay').value),time:field('paydayTime').value}:null;
  const policy=normalizeAttentionPolicy(input);
  if(policy.enabled&&!policy.categories.length)throw Error('请至少选择一类提醒，或关闭计划提醒');
  if(policy.enabled&&!policy.monthly&&!policy.weekly&&!policy.event&&!policy.categories.includes('income')&&!(policy.payday&&policy.categories.includes('payday')))throw Error('请开启一种提醒节奏，或选择收入已记账提醒');
  return policy;
 }
 function shell(title,subtitle,body,footer=''){
  dialog.innerHTML=`<header class="attention-dialog-header"><div><h2 id="attention-dialog-title">${title}</h2><p>${subtitle}</p></div><button type="button" class="close-button" data-attention-close-dialog aria-label="关闭${title}">×</button></header><div class="attention-dialog-body">${body}</div>${footer?`<footer class="attention-dialog-footer">${footer}</footer>`:''}`;
  if(!dialog.open)dialog.showModal();
 }
 function openSettings(button,{reuse=false}={}){
  if(!isReady())return;
  if(!reuse&&mode!=='preview')previewKind=period;
  opener=button||opener;const stored=getState().notificationSettings?.attention,checked=safeAttentionPolicy(stored||{enabled:true});
  if(!reuse||!draft)draft=checked.policy;
  mode='settings';returnToSettings=false;const p=draft;
  const cadence=(key,title,note)=>`<label class="attention-cadence-choice ${p[key]?'is-selected':''}"><span><strong>${title}</strong><small>${note}</small></span><input type="checkbox" name="${key}" ${p[key]?'checked':''}/></label>`;
  const typeGroups=[['money','财务与入账'],['benefits','权益与出行'],['info','资料提醒']];
  const categories=typeGroups.map(([group,label])=>`<div class="attention-category-group"><h4>${label}</h4><div>${Object.entries(ATTENTION_TYPES).filter(([key])=>key==='income'?group==='money':attentionCategory({eventType:key})===group).map(([key,name])=>`<label class="attention-category-option"><input type="checkbox" name="categories" value="${key}" ${p.categories.includes(key)?'checked':''}/><span>${name}</span></label>`).join('')}</div></div>`).join('');
  const body=`<form id="attention-policy-form"><label class="attention-master-switch"><span><strong>启用计划提醒</strong><small>由服务器检查，关闭页面后也能运行</small></span><input type="checkbox" name="enabled" ${p.enabled?'checked':''}/></label><section class="attention-editor-section"><div class="attention-editor-heading"><h3>提醒节奏</h3><span>北京时间</span></div><div class="attention-cadence-grid">${cadence('monthly','月初简报','每月1日，了解整月安排')}${cadence('weekly','周初简报','每周一，关注本周重点')}${cadence('event','临近提醒','具体事项到期前提醒')}</div><div class="attention-editor-fields"><label>统一发送时间<input type="time" name="time" value="${p.time}" required/></label><label>提前多久<select name="leadDays" ${p.event?'':'disabled'}>${[1,2,3,7].map(n=>`<option value="${n}" ${n===p.leadDays?'selected':''}>提前 ${n} 天</option>`).join('')}</select></label></div><label class="attention-inline-check"><input type="checkbox" name="dueDay" ${p.dueDay?'checked':''} ${p.event?'':'disabled'}/>到期当日仍未处理，再提醒一次</label></section><details class="attention-category-details"><summary>接收哪些内容 <span id="attention-category-count">已选 ${p.categories.length} 类</span></summary>${categories}<p class="attention-note">发薪日私聊会附上到卡金额、个税与五险一金。群聊和锁屏通知不展示薪税明细。</p></details><section class="attention-editor-section"><div class="attention-editor-heading"><h3>工资到账提醒</h3><span>北京时间</span></div><div class="attention-editor-fields"><label>每月发薪日<input name="paydayDay" type="number" min="1" max="31" value="${p.payday?.day||''}" placeholder="留空关闭"/></label><label>发送时间<input name="paydayTime" type="time" value="${p.payday?.time||p.time}"/></label></div></section><section class="attention-editor-section"><div class="attention-editor-heading"><h3>接收渠道</h3><button type="button" class="link-button" data-settings-tab="notifications" data-attention-manage-channels>管理渠道</button></div><div id="attention-editor-channels">${channelStatusHTML()}</div></section><div id="attention-live-preview" class="attention-live-summary" aria-live="polite"></div><p class="form-error" id="attention-policy-error" role="alert">${checked.invalid?'原设置存在无效字段，请核对后重新保存。':''}</p><p class="attention-note">保存后生效；首次启用从后续节点开始。同日内容合并，业务处理后停止本次提醒。</p></form>`;
  shell('提醒设置','先安排节奏，再选择接收内容和渠道',body,`<button type="button" class="secondary-button" data-attention-editor-preview>预览内容</button><span></span><button type="button" class="secondary-button" data-attention-close-dialog>取消</button><button type="submit" form="attention-policy-form" class="primary-button" id="attention-policy-save">保存设置</button>`);
  updateEditorSummary();
  if(!canEdit()){
   dialog.querySelectorAll('#attention-policy-form input,#attention-policy-form select,#attention-policy-save').forEach(control=>control.disabled=true);
   inside('#attention-policy-error').textContent='共享账本为只读，可查看当前设置。';
  }
  (canEdit()?inside('[name=enabled]'):inside('[data-attention-close-dialog]'))?.focus();
 }
 function channelStatusHTML(){
  const state=getState(),channels=notificationChannels(state.notificationSettings).filter(c=>c.enabled);
  return channels.length?`<div class="attention-channel-badges">${channels.map(c=>`<span>${uiIcon('shield')}${esc(c.name||c.type)}</span>`).join('')}</div><p class="attention-note">实际发送内容还需符合每个渠道所选的类型。</p>`:`<p class="attention-channel-empty">${uiIcon('calendar')}尚无启用的外部渠道</p><p class="attention-note">可先查看内容；定时外发需要添加渠道，浏览器后台推送需要设备授权。</p>`;
 }
 function updateEditorSummary(){
  try{
   draft=readPolicy();const form=inside('#attention-policy-form');
   form.elements.namedItem('leadDays').disabled=!draft.event;form.elements.namedItem('dueDay').disabled=!draft.event;
   form.querySelectorAll('.attention-cadence-choice').forEach(label=>label.classList.toggle('is-selected',label.querySelector('input').checked));
   inside('#attention-category-count').textContent=`已选 ${draft.categories.length} 类`;
   inside('#attention-live-preview').textContent=draft.enabled?`${draft.monthly?'每月1日；':''}${draft.weekly?'每周一；':''}${draft.event?'提前 '+draft.leadDays+' 天'+(draft.dueDay?'及当日；':'；'):''}${draft.categories.includes('income')?'新增收入记录；':''}其余提醒 ${draft.time} 检查。${draft.payday&&draft.categories.includes('payday')?' 工资每月 '+draft.payday.day+' 日 '+draft.payday.time+' 提醒。':''}${draft.event&&['document','medication'].some(type=>draft.categories.includes(type))?' 证件与药品另按各自的提前天数提醒一次。':''}`:'计划提醒处于关闭状态，保存后不会外发计划通知。';
   inside('#attention-policy-error').textContent='';
  }catch(error){inside('#attention-policy-error').textContent=error.message;}
 }
 function openPreview(button,{fromEditor=false}={}){
  if(!isReady())return;
  if(fromEditor){try{draft=readPolicy();}catch(error){inside('#attention-policy-error').textContent=error.message;return;}}
  else{opener=button||opener;draft=null;previewKind=period;previewChannel='';}
  returnToSettings=fromEditor||returnToSettings;mode='preview';
  shell('通知预览','只查看内容，不发送消息',`<div class="attention-preview-controls"><label>通知类型<select id="attention-preview-kind"><option value="month">月初简报</option><option value="week">周初简报</option><option value="event">临近事项</option><option value="income">入账记录</option><option value="payday">工资到账提醒</option></select></label><label>接收范围<select id="attention-preview-channel"></select></label></div><div id="attention-preview-slot" aria-live="polite"></div>`,`${returnToSettings?'<button type="button" class="secondary-button" data-attention-return-settings>‹ 返回设置</button>':'<button type="button" class="secondary-button" data-attention-preview-settings>调整提醒设置</button>'}<span></span><button type="button" class="primary-button" data-attention-close-dialog>完成预览</button>`);
  const state=getState(),channels=notificationChannels(state.notificationSettings).filter(c=>c.enabled);
  inside('#attention-preview-channel').innerHTML='<option value="">站内预览 · 所选全部类型</option>'+channels.map(c=>`<option value="${esc(c.id)}">${esc(c.name||c.type)}</option>`).join('')+(state.notificationSettings?.pushEnabled?'<option value="@browser">浏览器后台推送 · 需设备授权</option>':'');
  if(!channels.some(c=>c.id===previewChannel)&&previewChannel!=='@browser')previewChannel='';
  inside('#attention-preview-kind').value=previewKind;inside('#attention-preview-channel').value=previewChannel;renderPreview();inside('#attention-preview-kind').focus();
 }
 function renderPreview(){
  const state=getState(),reference=new Date(),policy=draft||currentPolicy(),today=financeDay(reference),channels=notificationChannels(state.notificationSettings).filter(c=>c.enabled),channel=channels.find(c=>c.id===previewChannel);
  const groups=attentionReminderGroups({...state,notificationSettings:{...state.notificationSettings,attention:policy}},reference,{preview:true}).filter(g=>g.id.startsWith(previewKind+':'));
  const all=[...new Map(groups.flatMap(g=>g.events).map(e=>[e.id,e])).values()],rows=channel?all.filter(e=>(channel.eventTypes||Object.keys(ATTENTION_TYPES)).includes(e.eventType)):all;
  const active=previewKind==='payday'?policy.payday&&policy.categories.includes('payday'):previewKind==='income'?policy.categories.includes('income'):previewKind==='event'?policy.event:previewKind==='month'?policy.monthly:policy.weekly;
  const title=previewKind==='month'?`${Number(today.slice(5,7))}月事项简报`:previewKind==='week'?'本周事项简报':previewKind==='income'?'入账记录提醒':previewKind==='payday'?'工资到账提醒':'临近事项提醒';
  const rowHTML=e=>`<article class="attention-preview-row"><span>${date(e.day)}</span><div><strong>${esc(e.title)}</strong><small>${ATTENTION_TYPES[e.eventType]}</small><p>${esc(e.note)}</p></div><b>${typeof e.amount==='number'&&Number.isFinite(e.amount)?formatMoney(e.amount):e.remaining!==undefined?e.remaining+' 次':'提醒'}</b></article>`;
  const empty=!active?'这类提醒当前已关闭':!all.length?(previewKind==='event'?'今天没有命中提前或当日提醒节点':'当前没有符合所选类型的事项'):!rows.length?'当前事项不在该渠道接收的类型中':'当前没有待发送内容';
  if(rows.length&&channel?.type!=='webhook'){
    const parts=[],rich=!previewChannel||channel?.type?.startsWith('dingtalk');
    const payroll=previewKind==='payday'&&(!previewChannel||channel?.type==='dingtalk-direct')?paydayBreakdown(state,today.slice(0,7),reference):null;
    for(let i=0;i<rows.length;){
      const {rows:batch,message}=reminderBatch(rows.slice(i),{payroll,saved:state.notificationSettings?.messageTemplates,today,
        kind:['month','week'].includes(previewKind)?previewKind:'digest',part:parts.length+1,
        keyword:channel?.type==='dingtalk'?channel.keyword||'Personal ERP':''});
      parts.push(rich?reminderPreviewHTML(message):'<pre>'+esc(message.text)+'</pre>');
      i+=batch.length;
    }
    inside('#attention-preview-slot').innerHTML=`<div class="attention-preview-context"><span>${draft?'使用未保存设置预览':policy.enabled?'依据已保存设置预览':'尚未启用，仅预览内容'}</span><time>${attentionTime(reference)} · 北京时间</time></div>
      <div class="msg-samples">${parts.join('')}</div>
      <p class="attention-preview-footnote">${esc(channel?.name||'内容预览')} · ${rows.length} 项 · ${parts.length} 条消息。实际推送时可能与同日其他提醒合并。预览不会发送消息。</p>`;
    return;
  }
  inside('#attention-preview-slot').innerHTML=`<div class="attention-preview-context"><span>${draft?'使用未保存设置预览':policy.enabled?'依据已保存设置预览':'尚未启用，仅预览内容'}</span><time>${attentionTime(reference)} · 北京时间</time></div><section class="attention-preview-paper"><header><span>${esc(channel?.name||'内容预览')}</span><h3>${title}</h3><p>${rows.length} 项${channel?'符合该渠道类型':'符合所选类型'} · 同日通知按后台规则合并</p></header>${rows.length?rows.slice(0,4).map(rowHTML).join(''):`<div class="attention-preview-empty">${uiIcon('calendar')}<strong>${empty}</strong><p>可以切换通知类型，或返回设置调整内容。</p></div>`}${rows.length>4?`<details class="attention-preview-more"><summary>展开其余 ${rows.length-4} 项</summary>${rows.slice(4).map(rowHTML).join('')}</details>`:''}</section><p class="attention-preview-footnote">${channel?`${all.length-rows.length} 项因渠道类型设置未纳入。`:!channels.length?'尚无启用的外部渠道，站内内容仍可查看。':'选择具体渠道，可核对实际接收范围。'} 入账已完成、待处理事项和权益次数分别展示；预览不会新增发送记录。</p>`;
 }
 const board=createTodoBoard({root,getState,canEdit,commitRecord:async input=>{await commitRecord(input);},openSource,notify,onChange:onRouteChange,
  // 工资已经进「待确认」流程的月份，不在这里再提一遍。
  skip:event=>{const state=getState();if(event.eventType!=='payday'||!state.monthlyReview?.enabled)return false;const month=event.day.slice(0,7);
   return state.monthlyReview.history?.[month]?.salary||reviewQueue(state,new Date()).some(row=>row.kind==='salary'&&row.month===month);}});
 function render(){
  if(owner!==getOwner()){owner=getOwner();board.reset();if(dialog.open)dialog.close();resetDialog();}
  for(const button of workspace.querySelectorAll('[data-attention-tab]'))button.setAttribute('aria-pressed',String(button.dataset.attentionTab===activeTab));
  for(const pane of workspace.querySelectorAll('[data-attention-pane]'))pane.hidden=pane.dataset.attentionPane!==activeTab;
  if(activeTab==='review')onReview?.();
  if(activeTab!=='tasks')return;
  if(!isReady()){root.innerHTML='<div class="attention-loading" role="status">正在载入待办…</div>';return;}
  board.render();
 }
 workspace.addEventListener('click',event=>{
  const tab=event.target.closest('[data-attention-tab]');
  if(tab){
    activeTab=tab.dataset.attentionTab;
    render();
    onRouteChange();
    return;
  }
  const settings=event.target.closest('[data-attention-policy]');
  if(settings){openSettings(settings);return;}
  const preview=event.target.closest('[data-attention-preview]');
  if(preview){openPreview(preview);return;}
  const trip=event.target.closest('[data-attention-trip-open]');
  if(trip)openSource({eventType:'travel',sourceID:trip.dataset.attentionTripOpen,target:'travel'});
 });
 dialog.addEventListener('click',event=>{
  if(event.target.closest('[data-attention-close-dialog]')){closeDialog();return;}
  if(event.target.closest('[data-attention-editor-preview]')){openPreview(null,{fromEditor:true});return;}
  if(event.target.closest('[data-attention-return-settings]')){openSettings(null,{reuse:true});return;}
  if(event.target.closest('[data-attention-preview-settings]')){openSettings(null);return;}
  if(event.target.closest('[data-attention-manage-channels]'))closeDialog();
 });
 dialog.addEventListener('input',event=>{if(event.target.closest('#attention-policy-form'))updateEditorSummary();});
 dialog.addEventListener('change',event=>{if(event.target.closest('#attention-policy-form'))updateEditorSummary();if(event.target.id==='attention-preview-kind'){previewKind=event.target.value;renderPreview();}if(event.target.id==='attention-preview-channel'){previewChannel=event.target.value;renderPreview();}});
 dialog.addEventListener('submit',async event=>{
  if(event.target.id!=='attention-policy-form')return;event.preventDefault();if(saving||!canEdit())return;
  let policy;try{policy=readPolicy();}catch(error){inside('#attention-policy-error').textContent=error.message;return;}
  saving=true;const saveOwner=getOwner(),button=inside('#attention-policy-save');button.disabled=true;dialog.querySelectorAll('[data-attention-close-dialog],[data-attention-editor-preview]').forEach(el=>el.disabled=true);
  try{const result=await onSave({attention:policy});if(result===false)throw Error('服务器尚未保存，请恢复连接后重试');if(saveOwner===getOwner()){saving=false;dialog.close();onChange();notify(policy.enabled?'提醒设置已保存':'计划提醒已暂停');}}
  catch(error){if(saveOwner===getOwner()&&inside('#attention-policy-error'))inside('#attention-policy-error').textContent=error.message;}
  finally{saving=false;button.disabled=false;dialog.querySelectorAll('[data-attention-close-dialog],[data-attention-editor-preview]').forEach(el=>el.disabled=false);}
 });
 dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
 dialog.addEventListener('close',()=>{resetDialog();if(root.closest('.view')?.classList.contains('active'))(opener?.isConnected?opener:workspace.querySelector('[data-attention-policy]'))?.focus();});
 document.addEventListener('click',async event=>{
  const edit=event.target.closest('[data-attention-benefit]');if(edit){openBenefit(edit.dataset.attentionBenefit,edit.dataset.attentionCard);return;}
  const plan=event.target.closest('[data-trip-benefit-plan]');if(!plan)return;plan.disabled=true;
  try{await commitRecord({recordType:'tripBenefitPlan',tripID:plan.dataset.attentionTrip,benefitID:plan.dataset.tripBenefitPlan,selected:plan.dataset.planSelected==='true'});onChange();notify('出行清单已更新，未扣除权益次数');}
  catch(error){notify(error.message,'error');}finally{plan.disabled=false;}
 });
 return {render,getContext:()=>({period,day:board.getDay(),tab:activeTab==='tasks'?'':activeTab}),
  restore(context={}){period=['week','month'].includes(context.period)?context.period:'week';activeTab=['review','messages'].includes(context.tab)?context.tab:'tasks';const day=validAttentionDay(context.day)?context.day:'';board.focusDay(day);},
  clear(){owner='';period='week';activeTab='tasks';board.reset();if(dialog.open)dialog.close();resetDialog();root.innerHTML='';}};
}
