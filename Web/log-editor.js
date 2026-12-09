import {recordTagChoices,isRecordTag,expenseCategoryGroups,EXPENSE_CATEGORIES,INCOME_CATEGORIES,ASSET_CATEGORIES} from './record-options.js?v=20261209.8';
import {HOBBY_COST_TYPES,LOG_KINDS} from './model.js?v=20261209.8';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function categoryOptions(type,current='',state){
 const rows=type==='fixedAssetPurchase'?ASSET_CATEGORIES:type==='income'?INCOME_CATEGORIES:state&&type==='expense'?Object.values(expenseCategoryGroups(state)).flat():EXPENSE_CATEGORIES;
 return [...new Set([...rows,...(current?[current]:[])])].map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(v)}</option>`).join('');
}
export function logEditorHTML(state,item){
 const types=['expense','fixedAssetPurchase'].includes(item.kind)?[['expense','普通支出'],['fixedAssetPurchase','固资购买']]:[[item.kind,LOG_KINDS.find(k=>k.id===item.kind)?.title||'记录']];
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(item.occurredAt)).map(p=>[p.type,p.value]));
 const date=`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
 const selected=(item.tags||[]).filter(isRecordTag);
 const choices=recordTagChoices(state.logs);
 const primary=[...new Set([...selected,...choices.slice(0,8)])];
 const rest=choices.filter(tag=>!primary.includes(tag));
 const tagBox=tag=>`<label><input type="checkbox" data-edit-tag value="${esc(tag)}" ${selected.includes(tag)?'checked':''} /><span>${esc(tag)}</span></label>`;
 const dateLocked=['balanceAdjustment','benefitRedemption'].includes(item.kind);
 return `<div class="log-editor-heading"><span class="detail-kind">编辑记录</span><h2>${esc(item.title)}</h2></div><div class="editor-form form-grid">
 <label class="span-two">名称 / 用途<input id="edit-title" value="${esc(item.title)}" maxlength="200" required /></label>
 <label>记录类型<select id="edit-kind">${types.map(([v,l])=>`<option value="${v}" ${v===item.kind?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
 <label>分类<select id="edit-category">${categoryOptions(item.kind,item.category||'其他',state)}</select></label>
 <label class="span-two">发生时间（北京时间）<input id="edit-occurred-at" type="datetime-local" step="1" min="1900-01-01T00:00" value="${date}" ${dateLocked?'disabled':''} /><small>${dateLocked?'该记录涉及历史余额或权益库存，需通过更正记录调整日期。':item.kind==='payroll'?'工资测算可修改同月日期，跨月请到薪税页面更正。':'修改后会移动到对应日期，账户金额保持原样。'}</small></label>
 <label class="span-two">往来对象<input id="edit-counterparty" list="edit-counterparties" value="${esc(item.counterparty||'')}" maxlength="80" placeholder="商户或往来对象，可从历史记录选择" /><datalist id="edit-counterparties">${[...new Set(state.logs.map(l=>l.counterparty).filter(Boolean))].slice(0,100).map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist></label>
 ${['expense','fixedAssetPurchase','commitmentTrigger'].includes(item.kind)?`<label>所属兴趣<select id="edit-hobby"><option value="">不关联兴趣</option>${(state.hobbies||[]).map(h=>`<option value="${esc(h.id)}" ${h.id===item.hobbyID?'selected':''}>${esc(h.name)}</option>`).join('')}</select></label><label>兴趣用途<select id="edit-hobby-cost-type">${Object.entries(HOBBY_COST_TYPES).map(([id,l])=>`<option value="${id}" ${id===(item.hobbyCostType||'other')?'selected':''}>${l}</option>`).join('')}</select></label>`:''}
 <fieldset class="span-two log-tag-options"><legend>标签（可多选）</legend><div class="log-tag-primary">${primary.map(tagBox).join('')}</div>${rest.length?`<details class="log-tag-more"><summary>更多标签 ${rest.length}</summary><div class="log-tag-secondary">${rest.map(tagBox).join('')}</div></details>`:''}<details class="new-log-tag"><summary>新增自定义标签</summary><div><input id="edit-new-tag" maxlength="24" placeholder="输入新标签名称" aria-label="自定义标签名称" /><button type="button" class="secondary-button" data-add-edit-tag>添加</button></div></details></fieldset>
 <label class="span-two">备注<textarea id="edit-memo" rows="3" maxlength="2000">${esc(item.memo||'')}</textarea></label>
 <p class="editor-hint span-two">普通支出与固资购买可切换。改为普通支出后，关联实物移出资产统计；资料随记录保留，改回可恢复。金额和账户更正请重新记账。</p>
 <p class="form-error span-two" id="edit-error" role="alert"></p>
 <div class="detail-actions span-two"><button class="secondary-button" id="cancel-log-edit">取消</button><button class="primary-button" id="save-log-edit" data-log-id="${esc(item.id)}">保存修改</button></div></div>`;
}
