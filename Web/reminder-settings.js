import {REMINDER_TYPES,CHANNEL_TYPES,notificationChannels} from './reminder-options.js?v=20261208.12';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const descriptions={'dingtalk-direct':'发给已绑定的本账号钉钉私聊，由服务器提供机器人凭据。',dingtalk:'填写钉钉群自定义机器人地址。关键词需与机器人安全设置一致；开启加签时填写签名密钥。',wecom:'填写企业微信群机器人 Webhook 地址。',feishu:'填写飞书群自定义机器人地址；已开启签名校验时填写密钥。',bark:'填写 Bark App 中的完整推送地址（包含设备 Key）。',ntfy:'填写包含频道名的 ntfy 地址，例如 https://ntfy.sh/你的频道。',webhook:'向该地址 POST 标准 JSON：title 与 prompts 数组。'};
export function createReminderSettings({getState,getUser,onSave,notify,isReady}){
 let editing=null,owner='',dirty=false;
 const $=selector=>document.querySelector(selector),channels=()=>notificationChannels(getState().notificationSettings);
 function formHTML(channel={}){
  const selected=channel.eventTypes||['repayment','statement','membership','recurringIncome','recurringExpense'];
  return `<form id="channel-form" method="post"><div class="form-grid"><label>通知渠道<select name="type" id="channel-type">${Object.entries(CHANNEL_TYPES).map(([v,l])=>`<option value="${v}" ${v===(channel.type||'dingtalk')?'selected':''}>${l}</option>`).join('')}</select></label><label>渠道名称<input name="name" maxlength="64" value="${esc(channel.name||'')}" placeholder="例如：我的财务提醒" /></label><label class="span-two" data-channel-address>推送地址<input type="password" name="url" autocomplete="off" value="${esc(channel.url||'')}" required /></label><p class="span-two data-caption" id="channel-type-help">${descriptions[channel.type||'dingtalk']}</p><label data-channel-sign>签名密钥（可选）<input type="password" name="secret" autocomplete="new-password" placeholder="${channel.secret?'已保存；留空保留原值':'平台开启加签时填写'}" /></label><label data-channel-keyword>安全关键词<input name="keyword" value="${esc(channel.keyword||'Personal ERP')}" maxlength="50" /></label><label class="check-field" data-channel-sign><input type="checkbox" name="clearSecret" />清除原签名密钥</label></div><fieldset class="log-tag-options"><legend>接收哪些提醒</legend>${Object.entries(REMINDER_TYPES).map(([v,l])=>`<label><input type="checkbox" name="eventTypes" value="${v}" ${selected.includes(v)?'checked':''} /><span>${l}</span></label>`).join('')}</fieldset><label class="check-field"><input type="checkbox" name="enabled" ${channel.enabled!==false?'checked':''} />启用该渠道</label><p class="form-error" id="channel-error" role="alert"></p><div class="detail-actions"><button type="button" class="secondary-button" data-cancel-channel>取消</button><button type="submit" class="primary-button">保存渠道</button></div></form>`;
 }
 function syncType(){const type=$('#channel-type')?.value;if(!type)return;$('#channel-type-help').textContent=descriptions[type];
  const direct=type==='dingtalk-direct',address=$('[data-channel-address]'),url=address.querySelector('input');
  address.hidden=direct;url.disabled=direct;url.required=!direct;document.querySelectorAll('[data-channel-sign]').forEach(e=>e.hidden=!['dingtalk','feishu'].includes(type));$('[data-channel-keyword]').hidden=type!=='dingtalk';}
 function render(){
  const root=$('#notification-channels');if(!root)return;
  if(owner!==getUser()?.id){owner=getUser()?.id||'';dirty=false;editing=null;}
  if(dirty)return;
  if(!isReady()){root.innerHTML='<p class="muted">连接服务器后即可管理通知渠道。</p>';return;}
  const rows=channels();
  root.innerHTML=`<div class="notification-channel-heading"><div><h2>通知渠道</h2><p>${getState().notificationSettings?.attention!==undefined?'按「待办与提醒」中的月初、周初和临近策略发送；各渠道独立去重，失败重试。':'还款、出账、续费和固定收支按所选场景发送；每个渠道同一提醒按天去重，失败稍后重试。'}</p></div><div class="msg-links"><a class="secondary-button" href="#settings?tab=notifications&amp;section=templates">推送模板</a><button class="primary-button" data-new-channel>＋ 添加渠道</button></div></div><div class="channel-list">${rows.map(row=>`<article class="channel-row"><div><strong>${esc(row.name||CHANNEL_TYPES[row.type])}<span class="status-tag">${row.enabled?'已启用':'已暂停'}</span></strong><p>${CHANNEL_TYPES[row.type]||'Webhook'} · ${(row.eventTypes||[]).map(v=>REMINDER_TYPES[v]).filter(Boolean).join('、')}</p><small>${row.type==='dingtalk-direct'?'通过现有机器人发送私聊':'地址与密钥已隐藏'}</small></div><div class="channel-actions"><button class="secondary-button" data-edit-channel="${esc(row.id)}">编辑</button><button class="secondary-button" data-test-channel="${esc(row.id)}">发送测试</button><button class="link-button" data-toggle-channel="${esc(row.id)}">${row.enabled?'暂停':'启用'}</button><button class="link-button danger-text" data-remove-channel="${esc(row.id)}">移除</button></div></article>`).join('')||'<div class="channel-empty">还没有配置外部通知渠道。站内消息仍会正常生成。</div>'}</div><div id="channel-edit-slot"></div><a class="secondary-button reminder-history-link" href="#activity?tab=delivery">查看通知发送记录 ↗</a>`;
 }
 function edit(id){editing=id?channels().find(c=>c.id===id):null;$('#channel-edit-slot').innerHTML=formHTML(editing||{});syncType();dirty=true;$('#channel-edit-slot').scrollIntoView({behavior:'smooth',block:'nearest'});}
 $('#notification-channels').addEventListener('change',e=>{if(e.target.id==='channel-type')syncType();});
 $('#notification-channels').addEventListener('click',async e=>{
  if(e.target.closest('[data-new-channel]'))return edit();
  if(e.target.closest('[data-cancel-channel]')){dirty=false;editing=null;render();return;}
  const editButton=e.target.closest('[data-edit-channel]');if(editButton)return edit(editButton.dataset.editChannel);
  const toggle=e.target.closest('[data-toggle-channel]'),remove=e.target.closest('[data-remove-channel]'),test=e.target.closest('[data-test-channel]');
  if(toggle||remove){const button=toggle||remove,id=toggle?.dataset.toggleChannel||remove.dataset.removeChannel;button.disabled=true;
   try{const rows=channels().flatMap(row=>row.id!==id?[row]:remove?[]:[{...row,enabled:!row.enabled}]);const ok=await onSave({channels:rows});if(!ok)throw new Error('保存失败，请恢复连接重试');dirty=false;render();notify(remove?'渠道已移除':'渠道状态已更新');}catch(err){notify(err.message,'error');}finally{button.disabled=false;}return;}
  if(test){test.disabled=true;try{const channel=channels().find(c=>c.id===test.dataset.testChannel);const r=await fetch('/api/notifications/test',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({channel})});const p=await r.json();if(!r.ok)throw new Error(p.error||'发送失败');notify('平台已确认接收，请检查目标渠道');}catch(err){notify(err.message,'error');}finally{test.disabled=false;}}
 });
 $('#notification-channels').addEventListener('submit',async e=>{
  if(!e.target.matches('#channel-form'))return;e.preventDefault();const button=e.target.querySelector('[type="submit"]');button.disabled=true;
  const data=new FormData(e.target),row={id:editing?.id||('ch-'+(crypto.randomUUID?.()||Date.now().toString(36))),type:data.get('type'),name:data.get('name'),url:data.get('url'),secret:data.get('clearSecret')?'':data.get('secret')||editing?.secret||'',keyword:data.get('keyword'),eventTypes:data.getAll('eventTypes'),enabled:data.get('enabled')==='on'};
  try{const rows=[...channels().filter(c=>c.id!==row.id),row],ok=await onSave({channels:rows});if(!ok)throw new Error('服务器未保存，请检查地址和网络后重试');dirty=false;editing=null;render();notify('通知渠道已保存');}catch(err){$('#channel-error').textContent=err.message;}finally{button.disabled=false;}
 });
 return {render,clear(){dirty=false;editing=null;owner='';$('#notification-channels').innerHTML='';}};
}
