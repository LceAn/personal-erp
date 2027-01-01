import {paydayBreakdown,comparePayday} from './payday.js?v=20270101.12';
import {templates,templateGroups,templateFor,validateTemplateChanges,formatReminder} from './message-templates.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {notificationChannels} from './reminder-options.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const examples={
  income:['项目收入',680,'请核对收入记录与实际到账凭证。'],
  repayment:['示例银行 · 1234',1268.50],loanRepayment:['住房贷款',3200],statement:['示例银行 · 1234'],
  recurringIncome:['每月津贴',500],recurringExpense:['家庭宽带',99],phoneBill:['家庭共享套餐',59,'整组计费，请按实际扣费核对。'],membership:['云存储会员',18,'自动续费计划，需核对实际扣费。'],
  hobbyCard:['游泳 · 次卡',null,'卡券有效期最后一天，可在兴趣档案里核对'],
  benefit:['高铁休息室',null,'本周期剩余 2 次，月底重置。'],insurance:['家庭保险',480],policyExpiry:['家庭保险',null,'核对后续保单或登记本次不续保。'],document:['驾驶证'],
  warranty:['笔记本电脑'],medication:['家庭药箱',null,'请查看药品包装上的有效期。'],annualFee:['示例银行 · 1234',null,'请核对年费减免条件。'],
  travel:['杭州之行 · 高铁休息室',null,'出发前请核对可用车站和预约要求。'],
  budget:['餐饮预算',null,'本月已使用 85% 的预算。'],profile:['账户信息',null,'请补充开户机构和账户尾号。'],
};
export function reminderPreviewHTML(message){
  return `<div class="msg-paper"><h3>${escape(message.title)}</h3>${message.subtitle?`<p>${escape(message.subtitle)}</p>`:''}
    ${message.items.map((item,index)=>`<section${item.payday?' class="msg-payday"':''}>${message.digest?`<strong>${index+1}. ${escape(item.title)}</strong>`:''}
      ${item.fields.map(([k,v])=>`<div class="msg-field"><b>${escape(k)}</b><span>${escape(v)}</span></div>`).join('')}
      ${item.body?`<blockquote>${escape(item.body)}</blockquote>`:''}</section>`).join('')}${message.keyword?'<small>'+escape(message.keyword)+'</small>':''}</div>`;
}

export function createMessageEditor({getState,getOwner,onSave,notify,isReady,canWrite}){
  const root=document.querySelector('#message-editor'), $=s=>root.querySelector(s);
  let selected='payday',mode='rich',owner='',drafts={},busy=false;
  const settings=()=>getState().notificationSettings||{};
  const saved=()=>settings().messageTemplates||{};
  const config=key=>Object.hasOwn(drafts,key)?{...templates[key],...drafts[key]}:templateFor(key,saved());
  function clear(){payroll=null;owner='';selected='payday';mode='rich';drafts={};busy=false;root.replaceChildren();}
  function sample(payroll){
    const today=financeDay(),payday=settings().attention?.payday;
    const event=(type,n)=>{
      const [title,amount=null,note='']=examples[type]||[templates[type].label];
      let day=addFinanceDays(today,n);
      if(type==='payday'&&payday?.day){
        const [year,month]=today.split('-').map(Number);
        const last=new Date(Date.UTC(year,month,0)).getUTCDate();
        day=today.slice(0,8)+String(Math.min(last,payday.day)).padStart(2,'0');
      }
      return {title,amount,note,day,eventType:type,certainty:type==='loanRepayment'?'estimated':'planned'};
    };
    const digest=['month','week','digest'].includes(selected);
    const rows=digest?[event('repayment',0),event('membership',2)]:[event(selected,0)];
    const overrides={...saved(),...drafts};
    return formatReminder(rows,{payroll,saved:overrides,today,kind:digest?selected:'digest'});
  }
  let payroll=null;
  function compare(){
    const input=$('#msg-deposit'),result=$('[data-msg-diff]');
    if(!input||!result)return;
    const text=input.value.trim().replace(/[¥￥,，]/g,'');
    result.textContent=!text?'仅供核对，不写入账本':!/^\d{1,10}(?:\.\d{1,2})?$/.test(text)?'请输入有效金额':comparePayday(Number(text),payroll.net);
  }
  function update(){
    const count=Object.keys(drafts).length;
    const data=config(selected),error=$('[data-msg-error]');
    let valid=true;
    try{validateTemplateChanges(drafts);error.textContent='';}
    catch(e){valid=false;const key=Object.keys(drafts).find(name=>{try{validateTemplateChanges({[name]:drafts[name]});return false;}catch{return true;}});
      error.textContent=templates[key].label+' · '+e.message;}
    const message=sample(payroll);
    $('[data-msg-preview]').innerHTML=!valid&&error.textContent.startsWith(data.label+' · ')?'<p class="msg-note">修正模板错误后将恢复预览。</p>':mode==='rich'?reminderPreviewHTML(message):`<pre>${escape(message.text)}</pre>`;
    $('[data-msg-count]').textContent=data.body.length+' / 220';
    $('[data-msg-state]').textContent=count?count+' 项未保存':saved()[selected]?'已自定义':'使用默认模板';
    $('[data-msg-save]').disabled=!count||!valid||busy||!canWrite()||!isReady();
    $('[data-msg-discard]').hidden=!Object.hasOwn(drafts,selected);
    $('[data-msg-reset]').disabled=busy||(!Object.hasOwn(drafts,selected)&&!saved()[selected]);
    for(const el of root.querySelectorAll('[data-msg-type]'))el.classList.toggle('has-draft',Object.hasOwn(drafts,el.dataset.msgType));
  }
  function render(){
    if(owner!==getOwner()){clear();owner=getOwner();}
    if(!isReady()){root.innerHTML='<p class="muted">连接服务器后可查看和编辑推送模板。</p>';return;}
    const category=templateGroups.findIndex(([,types])=>types.includes(selected));
    const data=config(selected),policy=settings().attention;
    const month=financeDay().slice(0,7);
    payroll=selected==='payday'?paydayBreakdown(getState(),month):null;
    const channels=notificationChannels(settings()).filter(c=>c.enabled&&c.type!=='webhook'&&(!c.eventTypes||c.eventTypes.includes(selected)||category===4));
    const timing=selected==='payday'&&policy?.payday?`每月 ${policy.payday.day} 日 · ${policy.payday.time}（北京时间）`:'';
    const disabled=!policy?['payday','month','week'].includes(selected):(!policy.enabled||selected==='payday'&&!policy.payday||category!==4&&!policy.categories?.includes(selected)&&Array.isArray(policy.categories)||selected==='week'&&!policy.weekly||selected==='month'&&!policy.monthly);
    root.innerHTML=`<div class="msg-header"><div><h2>定时提醒</h2><p>选择提醒，编辑标题和正文。预览不会发送消息。</p></div>
      <a class="secondary-button" href="#activity?tab=delivery">${uiIcon('clock')}发送记录</a></div>
      <div class="msg-types">${templateGroups.map(([name,types],i)=>`<button type="button" data-msg-group="${i}" aria-pressed="${category===i}">${name}<small>${types.length}</small></button>`).join('')}</div>
      <div class="msg-scenarios">${templateGroups[category][1].map(key=>`<button type="button" data-msg-type="${key}" aria-pressed="${key===selected}">${templates[key].label}</button>`).join('')}</div>
      <div class="msg-layout"><form id="msg-form"><fieldset ${busy||!canWrite()?'disabled':''}>
        <div class="msg-caption"><strong>${data.label}</strong><small data-msg-state></small></div>
        <label>消息标题<div class="msg-title"><span aria-hidden="true">${data.icon}</span><input id="msg-title" maxlength="36" required value="${escape(data.title)}" /></div></label>
        <label>提醒正文<textarea id="msg-body" rows="4" maxlength="220" required>${escape(data.body)}</textarea></label>
        <div class="msg-caption"><span>点击插入变量</span><small data-msg-count></small></div>
        <div class="msg-vars">${data.variables.map(key=>`<button type="button" data-msg-insert="${key}">{${key}}</button>`).join('')}</div>
        <p class="msg-note">${selected==='payday'?'系统自动列出应发、到卡、个税和五险一金。正文用于补充核对建议。':category===4?'数量按每条消息包含的事项计算。明细沿用各事项模板。':'系统自动补充已知日期、事项和金额。{说明} 会带入该事项的备注。'}</p>
        ${payroll?`<div class="msg-pay-check"><div class="msg-caption"><strong>到账核对</strong><a href="#income-monthly?month=${month}">月度薪税</a></div>
          ${payroll.net!=null?`<label for="msg-deposit">工资卡入账短信金额<input id="msg-deposit" autocomplete="off" inputmode="decimal" placeholder="输入实际到账金额" maxlength="20" /></label>
          <output for="msg-deposit" data-msg-diff>仅供核对，不写入账本</output>`:'<p class="msg-note">补充当月工资单后，可以在这里比对银行入账。</p>'}
          ${payroll.sourceMonth?'<p class="msg-note">按月度薪资及个人扣款累计预扣，单位缴费单列。测算不代表实际到账或实缴。</p>':''}
        </div>`:''}
        <p role="alert" data-msg-error></p>
        <div class="msg-actions"><button type="button" class="link-button" data-msg-reset>恢复默认</button><button type="button" class="link-button" data-msg-discard>撤销修改</button><button class="primary-button" type="submit" data-msg-save>${canWrite()?'保存模板':'只读账本'}</button></div>
      </fieldset></form>
      <aside class="msg-preview"><div class="msg-caption"><strong>实时预览</strong><div class="msg-switch">${[['rich','钉钉'],['plain','纯文本']].map(([key,label])=>`<button type="button" data-msg-mode="${key}" aria-pressed="${key===mode}">${label}</button>`).join('')}</div></div>
        <div class="msg-sender">${uiIcon('bell')} 家底册助手 <small>${payroll?month+' · 本账本私聊预览':'示例消息'}</small></div>
        <div data-msg-preview></div><p class="msg-note">${payroll?'薪税明细仅通过绑定的钉钉私聊推送。群聊和锁屏通知隐藏薪税金额。':'钉钉私聊和群机器人使用 Markdown，群消息附加安全关键词。飞书和企业微信使用纯文本。'}</p>
      </aside></div>
      <div class="msg-footer"><div><strong>${disabled?'当前计划未启用此提醒':escape(timing||'推送范围')}</strong>
      <p>${escape(channels.length?channels.map(c=>c.name||c.type).join('、')+' 已订阅相应类型':'暂无匹配的外部消息渠道')} · 保存模板不会开启推送</p></div>
      <div><a class="link-button" href="#settings?tab=notifications&section=channels">管理渠道</a><a class="link-button" href="#notifications">提醒计划</a></div></div>`;
    update();
  }
  function input(event){
    if(event?.target.id==='msg-deposit'){compare();return;}
    const value={title:$('#msg-title').value,body:$('#msg-body').value},stored=templateFor(selected,saved());
    if(value.title===stored.title&&value.body===stored.body)delete drafts[selected];
    else drafts[selected]=value;
    update();
  }
  root.addEventListener('input',input);
  root.addEventListener('keydown',event=>{if(event.target.id==='msg-deposit'&&event.key==='Enter'){event.preventDefault();compare();}});
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||busy)return;
    const d=button.dataset;
    if(d.msgGroup!==undefined){const group=templateGroups[Number(d.msgGroup)][1];if(!group.includes(selected))selected=group[0];}
    else if(d.msgType)selected=d.msgType;
    else if(d.msgMode)mode=d.msgMode;
    else if(d.msgReset!==undefined){if(saved()[selected])drafts[selected]=null;else delete drafts[selected];}
    else if(d.msgDiscard!==undefined)delete drafts[selected];
    else if(d.msgInsert){
      const field=$('#msg-body'),token='{'+d.msgInsert+'}';
      if(field.value.length+token.length-(field.selectionEnd-field.selectionStart)>220)return notify('正文已达字数上限','error');
      field.setRangeText(token,field.selectionStart,field.selectionEnd,'end');field.focus();input();return;
    }else return;
    render();
    const attr=button.getAttributeNames().find(name=>name.startsWith('data-msg-'));
    if(attr)$(`[${attr}="${button.getAttribute(attr)}"]`)?.focus({preventScroll:true});
  });
  root.addEventListener('submit',async event=>{
    event.preventDefault();if(document.activeElement?.id==='msg-deposit'){compare();return;}if(busy||!canWrite()||!isReady()||!Object.keys(drafts).length)return;
    const who=owner;
    try{
      const messageTemplates=validateTemplateChanges(drafts);
      busy=true;render();
      if(!await onSave({messageTemplates}))throw Error('未能保存，请检查网络');
      if(who!==getOwner())return;
      drafts={};notify('模板已保存，将用于下一次推送');
    }catch(error){if(who===getOwner())notify(error.message,'error');}
    finally{if(who===getOwner()){busy=false;render();}}
  });
  return {render,clear};
}
