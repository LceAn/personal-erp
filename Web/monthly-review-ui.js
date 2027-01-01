import {reviewQueue,reviewFor,reviewAccounts,suggestedReview,reviewSchedule} from './monthly-review.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {formatMoney} from './model.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n==null?'待核对':formatMoney(n);
const labels={salary:'工资与个税',security:'社保公积金'};
const localTime=stamp=>new Date(Date.parse(stamp)+8*3600000).toISOString().slice(5,16).replace('-',' 月 ').replace('T',' 日 ');
const due=row=>row.issue||(!row.deadline?'仅手动确认':localTime(row.deadline)+' 自动确认');
const $=q=>document.querySelector(q);

export function createMonthlyUI({getState,canEdit,isReady,write,edit,accounts,toast,payments=()=>0}){
  const bell=$('#monthly-bell'),panel=$('#monthly-inbox'),dialog=$('#monthly-settings');
  const key=r=>r.kind+':'+r.month;
  const settingsButton='<button type="button" class="link-button" data-monthly-plan>流程设置</button>';
  function actions(row){
    if(!canEdit())return '<small>只读</small>';
    return `<div class="mr-actions"><button class="secondary-button" type="button" data-review-edit="${key(row)}">${row.issue?'补充并确认':'修订'}</button>
      ${row.issue?'':`<button class="primary-button" type="button" data-review-confirm="${key(row)}">确认录入</button>`}</div>`;
  }
  function list(rows){
    return rows.map(row=>`<article class="mr-row"><span class="mr-symbol">${uiIcon(row.kind==='salary'?'wallet':'shield')}</span><div><strong>${row.month} · ${labels[row.kind]}</strong>
      <p>${row.kind==='salary'?'预计到卡':row.partial?'已知缴费合计':'个人和单位合计'} <b>${money(row.amount)}</b></p><small>${esc(due(row))}</small></div>${actions(row)}</article>`).join('');
  }
  function refresh(){
    const rows=isReady()?reviewQueue(getState()):[];
    const paymentsDue=payments(),count=rows.length+paymentsDue,badge=$('#monthly-count');
    badge.hidden=!count;badge.textContent=count>99?'99+':String(count);
    bell.setAttribute('aria-label',`待确认，${count} 项`);
    const html=list(rows);
    const inbox=$('#monthly-items');
    const content=html||(paymentsDue?'':'<p class="mr-clear">目前没有待确认的月度记录</p>');
    if(inbox.innerHTML!==content&&!panel.open)inbox.innerHTML=content;
    const tabBadge=$('#attention-review-count');
    tabBadge.hidden=!count;
    tabBadge.textContent=badge.textContent;
    const board=$('#monthly-board');
    const boardContent=rows.length?`<div class="mr-list">${html}</div>`:'<div class="attention-empty">'+uiIcon('shield')+'<strong>本月工资与缴费暂无待确认项</strong><p>到了设定的发薪日，工资与缴费草稿会出现在这里。</p></div>';
    if(board.innerHTML!==boardContent)board.innerHTML=boardContent;
    return rows;
  }
  function strip(month,kind){
    const s=getState(),plan=s.monthlyReview,row=reviewFor(s,month,kind);
    const receipt=plan?.history?.[month]?.[kind],open=row&&row.opens<=new Date().toISOString();
    const enabled=plan?.enabled;
    const status=receipt?(receipt.mode==='auto'?'已自动确认':'已手动确认'):!enabled?'设置每月流程':open?'待确认':row?'已预填':'每月流程';
    const schedule=enabled?reviewSchedule(s,month):null;
    const account=s.accounts.find(a=>a.id===plan?.accountID);
    const hint=receipt?localTime(receipt.at)+' · '+(receipt.mode==='auto'?'按测算记录，仍可修订':'可在下方编辑记录'):
      !enabled?'设置固定工资、发薪日和自动确认期限':row?
      (open?due(row):localTime(row.opens)+' 开始核对')+(kind==='salary'?(account?' · 入账至 '+account.name:' · 只保存工资单'):' · '+row.draft.source+(row.partial?'，仅确认已知项目':'')):
      '每月 '+Number(schedule.date.slice(-2))+' 日 '+schedule.time+(plan.delayDays?' · '+plan.delayDays+' 天后自动确认':' · 仅手动确认');
    return `<section class="mr-strip"><span class="mr-symbol">${uiIcon('clock')}</span><div class="mr-copy"><strong>${status}</strong><small>${esc(hint)}</small></div>
      <div class="mr-actions">${settingsButton}${open?actions(row):''}</div></section>`;
  }
  function openPlan(){
    const s=getState(),v=suggestedReview(s),policy=s.notificationSettings?.attention;
    const fields=[['grossSalary','每月税前工资'],['personalSocial','个人社保'],['providentFund','个人公积金'],['otherDeductions','其他扣款'],['extraDeduction','专项附加扣除 / 月']];
    const direct=s.notificationSettings?.channels?.some(c=>c.type==='dingtalk-direct'&&c.enabled&&(!c.eventTypes||c.eventTypes.includes('payday')));
    dialog.innerHTML=`<form id="monthly-config"><div class="mr-head"><h2>每月工资与缴费</h2><button type="button" class="close-button" data-mr-close aria-label="关闭">×</button></div>
    <fieldset ${canEdit()?'':'disabled'}>
      <label class="mr-toggle"><input type="checkbox" name="enabled" ${v.enabled?'checked':''}>按月生成工资单和社保缴费确认项</label>
      <div class="mr-grid"><label>发薪日<input type="number" name="day" required min="1" max="31" value="${v.day}"></label><label>北京时间<input type="time" name="time" required value="${v.time}"></label>
      <label>确认期限<select name="delayDays">${[1,3,5,7,14,0].map(d=>`<option value="${d}" ${d===v.delayDays?'selected':''}>${d?'发薪后 '+d+' 天':'只手动确认'}</option>`).join('')}</select></label>
      <label>工资入账账户<select name="accountID"><option value="">仅存工资单，不记流水</option>${accounts(reviewAccounts(s))}</select></label></div>
      <small>短月按月末发薪。到期自动记账会改变余额，并保留测算标记。已有工资流水时暂停，等待关联。</small>
      <h3>工资测算 <small>人民币 / 月</small></h3>
      <div class="mr-grid"><label>发薪单位<input name="employer" maxlength="120" value="${esc(v.employer)}" placeholder="可留空"></label>
      ${fields.map(([name,label])=>`<label>${label}<input type="number" name="${name}" min="0" max="1000000000" step="0.01" placeholder="未设置" value="${esc(v[name])}"></label>`).join('')}</div>
      <small>个税按年累计预扣。社保优先使用缴费设置，未配置时沿用前两个月相同的缴费项。未知项目保持空白。</small>
      <label class="mr-toggle"><input type="checkbox" name="notify" ${policy?.enabled&&policy.payday&&policy.categories?.includes('payday')?'checked':''}>发薪日推送工资明细</label>
      <small>${direct?'已连接钉钉私聊':'尚未启用接收工资提醒的钉钉私聊'} · 明细只发到绑定的私聊。推送与确认可独立开关。</small>
      <div class="mr-links"><a href="#settings?tab=notifications&section=templates">预览推送</a><a href="#settings?tab=notifications&section=channels">通知渠道</a><a href="#assets?tab=security">缴费设置</a></div>
      <p role="alert" id="monthly-error"></p><div class="mr-actions"><button type="button" class="secondary-button" data-mr-close>取消</button><button type="submit" class="primary-button">保存流程</button></div>
    </fieldset></form>`;
    dialog.querySelector('[name=accountID]').value=v.accountID;
    dialog.showModal();
  }
  function close(){if(panel.open)panel.close();if(dialog.open)dialog.close();$('#monthly-items').replaceChildren();dialog.replaceChildren();}
  bell.addEventListener('click',()=>{refresh();panel.showModal();});
  for(const d of [dialog,panel])d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-mr-close],a'))d.close();});
  dialog.addEventListener('submit',async e=>{
    e.preventDefault();
    const form=e.target,values=Object.fromEntries(new FormData(form)),button=form.querySelector('[type=submit]');
    if(button.disabled)return;
    button.disabled=true;
    try{
      await write({...values,day:Number(values.day),delayDays:Number(values.delayDays),enabled:!!values.enabled,notify:!!values.notify,action:'configure'});
      dialog.close();toast('每月流程已保存');
    }catch(err){$('#monthly-error').textContent=err.message;}
    finally{button.disabled=false;}
  });
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-monthly-plan],[data-review-confirm],[data-review-edit]');
    if(!b||b.disabled)return;
    if(b.hasAttribute('data-monthly-plan')){close();openPlan();return;}
    const [kind,month]=(b.dataset.reviewConfirm||b.dataset.reviewEdit).split(':');
    const row=reviewFor(getState(),month,kind);
    if(!row)return toast('记录已变化，请刷新后核对','error');
    if(b.dataset.reviewEdit){close();return edit(row);}
    b.disabled=true;
    try{
      await write({action:'confirm',kind,month,token:row.token});
      if(panel.open){
        const rows=reviewQueue(getState());
        if(rows.length||payments())$('#monthly-items').innerHTML=list(rows);else panel.close();
      }
      toast(labels[kind]+'已确认');
    }catch(err){toast(err.message,'error');}
    finally{b.disabled=false;}
  });
  return {refresh,strip,close};
}
