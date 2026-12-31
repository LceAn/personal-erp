import {t} from './ui-copy.js?v=20261231.8';
import {language,localText as say} from './locale.js?v=20261231.8';
import {tableTemplate} from './statement-template.js?v=20261231.8';
import {financeDay,addFinanceDays,pendingOccurrences,recurrenceLabel} from './recurrence.js?v=20261231.8';
import {mealFundingAccount,paymentAccountLabel,nativeAmount} from './record-options.js?v=20261231.8';
import {applyImportRules,importStatementRows,currentBalance,statementCommitment} from './model.js?v=20261231.8';
import {statementArchive,statementMonthsHTML,STATEMENT_SOURCES as names,planStatement,statementSelection,monthlyCandidates} from './statement-import.js?v=20261231.8';
import {readStatementFile} from './statement-files.js?v=20261231.8';
import {categoryOptions} from './log-editor.js?v=20261231.8';
import {uiIcon} from './icons.js?v=20261231.8';

const $=id=>document.getElementById(id);
const txt=(id,value)=>{$(id).textContent=value;};
const hide=(id,flag=true)=>{$(id).hidden=flag;};
const money=n=>nativeAmount(n,'CNY');
const monthEnd=month=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10);
const pageSize=35;
function download(name,content){
  const url=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function csvField(value){
  const t=String(value??'').replaceAll('"','""');
  return '"'+(/^[\s]*[=+@-]/.test(t)?"'":'')+t+'"';
}
function nextDue(state,row){
  const today=financeDay(),from=row.frequency==='weekly'?addFinanceDays(today,-6):today.slice(0,7)+'-01';
  return pendingOccurrences(state,row,from,addFinanceDays(today,66))[0]||'';
}
export function createStatementCenter({context,esc,confirm,notify,expire,commit,record,card,savePlan,rules}){
  const dialog=$('statement-dialog'),file=$('import-statement-file'),scroll=dialog.querySelector('.statement-dialog-scroll');
  const root=document.querySelector('[data-settings-subpage-panel="access"]');
  let year='',version=0,draft=null,selection=null,page=0,review=false,busy=false,owner='',channelRequest=0;
  const channels=async()=>{
    const ticket=++channelRequest;
    const {user,online}=context();
    txt('im-chat','对话记账与确认');txt('im-shortcuts','iPhone 写入令牌');
    if(!user||!online)return;
    try{
      const response=await fetch('/api/integrations/tokens',{cache:'no-store'});
      if(!response.ok)return;
      const {tokens}=await response.json();
      if(ticket!==channelRequest||context().user?.id!==user.id)return;
      const active=tokens.filter(t=>Date.parse(t.expiresAt)>Date.now()&&!t.pausedAt&&!t.invalidReason&&!['read','chat-read'].includes(t.scope));
      const chat=active.filter(t=>['dingtalk','wecom','feishu','telegram'].includes(t.channel));
      const mobile=active.filter(t=>!t.channel||t.channel==='shortcuts');
      txt('im-chat',chat.length?chat.length+' 个授权 · '+chat.filter(t=>t.captureMode==='auto').length+' 个自动':'配置对话记账');
      txt('im-shortcuts',mobile.length?mobile.length+' 个写入授权':'配置 iPhone 自动化');
    }catch{/* Keep navigation available offline. */}
  };
  function history(state,user){
    const batches=state.statementBatches||[];
    const archive=statementArchive(state.logs),today=financeDay().slice(0,4);
    const years=[...new Set([today,...archive.keys(),...Array.from({length:5},(_,i)=>String(+today-i-1))])].sort().reverse();
    year=years.includes(year)?year:today;
    $('import-archive-year').innerHTML=years.map(y=>`<option value="${y}">${y} 年</option>`).join('');
    $('import-archive-year').value=year;
    $('import-archive-body').innerHTML=statementMonthsHTML(year,archive.get(year));
    $('im-history').innerHTML=!batches.length?'':`<details class="im-batches"><summary>导入记录 · ${batches.length} 批 <span>最近 ${esc(financeDay(batches[0].at))} · ${Number(batches[0].applied)} 笔${batches[0].undoneAt?' · 已撤销':''}</span></summary>
      ${batches.map((b,i)=>`<div class="im-row"><div><strong>${esc(b.sources.map(k=>names[k]).join('、'))} · ${Number(b.applied)} 笔</strong>
      <small>${esc(b.first)} 至 ${esc(b.last)} · ${b.preserve?'保留余额':'更新余额'} · ${esc(new Date(b.at).toLocaleString('zh-CN'))} 导入</small>
      <small>收入 ${money(b.income)} · 支出 ${money(b.expense)}${b.adjustments?' · 校准 '+Number(b.adjustments)+' 笔':''}</small></div>
      ${b.undoneAt?'已撤销':i===0&&user&&state.statementUndo?.user===user.id&&state.statementUndo.id===b.id&&user.sharedRole!=='read'?'<button class="link-button" data-im-undo>撤销本批</button>':''}</div>`).join('')}
      <small>保留最近 30 批摘要。仅操作人可在账本未变更时撤销最近一批。</small></details>`;
    const count=state.logs.filter(l=>/^(alipay|wechat|table):/.test(l.importKey||'')).length;
    txt('im-intro-note',count?'已收录 '+count.toLocaleString('zh-CN')+' 笔 · 支持多份 CSV 和 XLSX 一起导入':'微信支付、支付宝或通用表格 · CSV / XLSX');
    hide('im-first',!!count);
    const n=state.accounts.filter(mealFundingAccount).length;
    $('im-first').innerHTML=user?.sharedRole==='read'?'当前为只读账本。':`<b>首次导入</b><span>${n?'已有 '+n+' 个可用账户。已填好今天的余额？用「补录历史」避免重复扣款。':'先添加余额或银行卡，也可在预览时创建。'}</span><button type="button" class="link-button" data-im-new>＋ 添加账户</button>`;
  }
  function automations(state,user,online){
    const readonly=user?.sharedRole==='read';
    const rows=(state.commitments||[]).filter(c=>c.isActive!==false&&!(c.totalTerms>0&&c.paidTerms>=c.totalTerms))
      .map(c=>({c,due:nextDue(state,c)})).sort((a,b)=>Number(!!b.c.autoTrigger)-Number(!!a.c.autoTrigger)||(a.due||'z').localeCompare(b.due||'z'));
    const active=rows.filter(r=>r.c.autoTrigger).length;
    txt('im-auto-caption','云盘拉取与待核对文件');
    txt('im-auto-detail',online?'已开启 '+active+' / '+rows.length+' 项 · 服务端按计划登记，不发起真实扣款。':'连接服务器后可自动登记周期收支。');
    txt('im-rules',(state.importRules||[]).length+' 条自定义规则');
    $('im-create-plan').disabled=readonly;
    const rowHTML=({c,due})=>{
      const target=state.accounts.find(a=>a.id===c.cashAccountID);
      return `<div class="im-row"><i>${uiIcon(c.kind==='income'?'incoming':'outgoing')}</i>
      <div><button type="button" class="link-button" data-im-plan="${esc(c.id)}" ${readonly?'disabled':''}>${esc(c.name)}</button>
      <small>${esc(recurrenceLabel(c))} · ${esc(target?paymentAccountLabel(target):'缺少账户')} · ${due?(due<=financeDay()?'本期未记 '+due:'下次 '+due):'近期无待记'}</small></div>
      <strong>${c.kind==='income'?'+':'−'}${money(c.amount)}</strong>
      <button type="button" role="switch" class="im-switch" aria-label="${esc(c.name)}自动入账" data-im-toggle="${esc(c.id)}" aria-checked="${!!c.autoTrigger}" ${readonly||!online?'disabled':''}></button></div>`;
    };
    const ideas=readonly?[]:monthlyCandidates(state);
    const expanded=$('im-plans').querySelector('details:not(.im-suggestions)')?.open;
    $('im-plans').innerHTML=rows.length?rows.slice(0,3).map(rowHTML).join('')+(rows.length>3?`<details ${expanded?'open':''}><summary>其余 ${rows.length-3} 项周期计划</summary>${rows.slice(3).map(rowHTML).join('')}</details>`:''):'<p class="im-hint">可设置工资以外的固定收入、房租或话费，按周或按月自动登记。已在薪税中登记的工资无需重复设置。</p>';
    if(ideas.length){
      $('im-plans').insertAdjacentHTML('beforeend',`<details class="im-suggestions"><summary>发现 ${ideas.length} 项可能的周期收支</summary>
      <small>同一账户连续三个月出现的同名、同额流水。确认后从下月起使用，已有计划会自动排除。</small>
      ${ideas.map((c,i)=>`<div class="im-row"><div><strong>${esc(c.name)}</strong><small>每月 ${c.day} 日左右 · ${c.kind==='income'?'收入':'支出'} ${money(c.amount)}</small></div><button type="button" class="link-button" data-im-idea="${i}">核对计划</button></div>`).join('')}</details>`);
      for(const button of $('im-plans').querySelectorAll('[data-im-idea]')){
        button.onclick=()=>record('commitment','',{suggested:ideas[button.dataset.imIdea]});
      }
    }
  }
  function render(){
    const {user,state,online,ready}=context();
    if(!ready)return;
    const read=user?.sharedRole==='read';
    root.querySelectorAll('[data-import-statement],[data-im-history]').forEach(b=>b.disabled=read);
    history(state,user);automations(state,user,online);channels();
  }
  async function toggle(button){
    const {state,user}=context();
    const c=state.commitments.find(r=>r.id===button.dataset.imToggle);
    if(!c)return;
    const enabled=!c.autoTrigger,due=nextDue(state,c);
    const when=!due?'近期没有待记期次。':due<=financeDay()?'本期 '+due+' 尚未登记，开启后可能立即补记。':'下一次预计 '+due+'。';
    if(!await confirm({title:enabled?'开启自动入账':'暂停自动入账',text:c.name+' · '+recurrenceLabel(c)+' · '+money(c.amount)+'。'+(enabled?when+'请检查是否已经手动记过这笔。':'保留历史流水和计划，以后需要手动登记。'),confirmLabel:enabled?'确认开启':'确认暂停'}))return;
    if(user?.id!==context().user?.id||busy)return;
    button.disabled=true;
    try{await savePlan({recordType:'commitmentAutomation',commitmentID:c.id,enabled});notify(context().online?(enabled?'已开启自动入账':'已暂停自动入账'):'操作待联网同步');}
    catch(e){notify(e.message,'error');}
    finally{button.disabled=false;}
  }
  function writable(){
    const {ready,queued,online,user,signed}=context();
    if(!ready||queued||(!online&&(user||signed)))throw Error('请先恢复连接并完成账本同步，再提交。');
    if(user?.sharedRole==='read')throw Error('当前账本为只读。');
  }
  async function submit(payload){
    writable();
    const {state,online}=context();
    if(!online){
      if(payload.action)throw Error('请先恢复连接。');
      return importStatementRows(state,payload.rows,null,payload);
    }
    const res=await fetch('/api/import/transactions',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
    const result=await res.json().catch(()=>null);
    if(res.status===401){expire();throw Error('请重新登录');}
    if(!res.ok||!result?.state)throw Error(result?.error||'未收到入账结果，请先刷新账本再重试。');
    return result;
  }
  async function undo(button){
    const {state,user}=context(),last=state.statementBatches[0];
    if(!await confirm({title:'撤销最近一次导入',text:'移除本批 '+last.applied+' 笔收支和 '+last.adjustments+' 笔余额校准，同时撤销本批自动生成的游戏记录。',confirmLabel:'确认撤销',danger:true}))return;
    if(busy||user?.id!==context().user?.id)return;
    button.disabled=busy=true;
    try{
      const result=await submit({action:'undo',batchID:last.id});
      if(user.id===context().user?.id){commit(result.state);if(dialog.open)dialog.close();notify('已撤销本批导入');}
    }catch(e){notify(e.message,'error');}
    finally{button.disabled=busy=false;}
  }
  function scrollToSection(id){
    const el=$(id);if(!el)return;el.focus({preventScroll:true});el.scrollIntoView({block:'center'});
  }
  $('import-archive-year').onchange=e=>{year=e.target.value;history(context().state,context().user);};
  $('statement-guide-link').onclick=()=>scrollToSection('statement-guides-title');
  $('im-create-plan').onclick=()=>{
    if(!context().state.accounts.some(a=>!a.archived&&a.kind==='cash')){notify('请先创建一个收付账户');record('account');return;}
    record('commitment');$('record-commitment-auto').checked=true;
  };
  root.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-im-auto'))scrollToSection('im-auto-title');
    if(b.hasAttribute('data-im-new'))record('account');
    if(b.dataset.imPlan)record('commitment',b.dataset.imPlan);
    if(b.dataset.imToggle)toggle(b);
    if(b.hasAttribute('data-im-undo'))undo(b);
    if(b.hasAttribute('data-im-history')||b.dataset.fillMonth)open({history:true,month:b.dataset.fillMonth,source:b.dataset.fillSource});
  };
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-import-statement]'))open();
    if(e.target.closest('[data-im-template]'))download(t('通用收支导入模板.csv'),tableTemplate(language()));
  });

  function reset(){
    version++;draft=selection=null;page=0;review=false;file.value='';
    for(const id of ['statement-counts','statement-issues','statement-preview','im-mapping','im-review','statement-result','statement-error'])txt(id,'');
    for(const id of ['statement-body','statement-confirm','statement-reselect','im-back','im-review'])hide(id);
    for(const id of ['im-options','statement-drop','im-empty-tools','statement-rules-settings'])hide(id,false);
    $('im-search').value='';$('im-filter').value='all';
    $('im-group-search').value='';$('im-only-missing').checked=false;
    $('im-group-account').replaceChildren();
    for(const id of ['im-apply-many','im-omit-many','im-group-search','im-group-account','im-only-missing']){
      $(id).oninput=$(id).onchange=$(id).onclick=null;
    }
    txt('statement-summary','1 / 3　选择来源与账期，留空日期可导入全部。');
    scroll.scrollTop=0;
  }
  function clear(){
    year='';channelRequest++;owner='';
    if(dialog.open)dialog.close();
    reset();
    for(const id of ['im-history','im-plans','import-archive-body','im-first'])txt(id,'');
  }
  function effect(){
    const keep=$('im-mode').value==='history';
    txt('statement-title',keep?'补录历史账单':'导入收支流水');
    txt('im-effect',keep?'每个账户在本批首笔之前自动生成一笔差额校准，保留当前余额和信用卡待还金额。':'按交易增减账户余额或信用卡待还额。已经录入当前余额时，建议选择历史补录。');
  }
  function open({history=false,month='',source=''}={}){
    const {user,state,ready}=context();
    if(busy||dialog.open)return;
    if(!ready||user?.sharedRole==='read'){notify(ready?'当前账本为只读':'正在读取账本','error');return;}
    reset();owner=user?.id||'';
    $('im-start').value=month?month+'-01':'';
    $('im-end').value=month?monthEnd(month):'';
    $('im-source').value=source;
    $('im-mode').value=history?'history':'append';
    $('statement-category').innerHTML=categoryOptions('expense','其他',state);
    effect();dialog.showModal();$('statement-drop').focus({preventScroll:true});
  }
  function issues(){
    const rows=draft.issues;
    const reviewCount=rows.filter(r=>r.review).length;
    $('statement-issues').innerHTML=rows.length?`<details class="statement-issue-list" ${!draft.entries.length?'open':''}>
      <summary>未参与入账 · ${rows.length} 行　异常 ${draft.errors} / 待核对 ${reviewCount} / 其他 ${rows.length-draft.errors-reviewCount}</summary>
      <div class="im-heading"><small>按原文件统计，含日期范围外的行。</small><button type="button" class="link-button" id="im-export">下载全部明细</button></div>
      <ul>${rows.slice(0,60).map(r=>`<li translate="no">${esc(r.file)} ${r.row?t('第 '+r.row+' 行'):''} · ${esc([r.date,r.party,r.amount,t(r.reason)].filter(Boolean).join(' · '))}</li>`).join('')}</ul>
      ${rows.length>60?'仅预览前 60 行，下载可查看全部。':''}</details>`:'';
    if($('im-export'))$('im-export').onclick=()=>download(t('账单核对清单.csv'),[['文件','行','日期','交易对方','金额','类型','未导入原因'].map(t),...rows.map(r=>[r.file,r.row,r.date,r.party,r.amount,t(r.type),t(r.reason)])].map(r=>r.map(csvField).join(',')).join('\r\n'));
  }
  async function read(files){
    if(!files.length||!dialog.open||busy)return;
    reset();effect();txt('statement-reselect','重选文件');
    const ticket=version,rows=[],errors=[],ignored=[],sources=new Set();
    try{
      if(files.length>20||files.reduce((n,f)=>n+f.size,0)>40*1024*1024)throw Error('每批最多 20 个文件，合计不超过 40 MB。');
      for(const [i,f] of files.entries()){
        txt('statement-summary',say('正在读取 ','Reading ')+(i+1)+' / '+files.length+' · '+f.name);
        let parsed;
        try{parsed=await readStatementFile(f);}
        catch(e){if(ticket!==version)return;errors.push({file:f.name,reason:e.message});continue;}
        if(ticket!==version)return;
        sources.add(parsed.kind);
        for(const row of parsed.rows)rows.push({...row,file:f.name});
        for(const issue of parsed.errors)errors.push({...issue,file:f.name});
        for(const issue of parsed.ignored)ignored.push({...issue,file:f.name});
        if(rows.length>12000||errors.length+ignored.length>50000)throw Error('超出单批上限，请分批选择文件。');
      }
      if(ticket!==version)return;
      const plan=planStatement(context().state,rows);
      const dates=plan.entries.map(e=>e.day).sort();
      draft={...plan,issues:[...errors,...ignored.sort((a,b)=>Number(b.review)-Number(a.review))],errors:errors.length,
        summary:[[...sources].map(s=>t(names[s])).join(say('、',', ')),t(files.length+' 份文件'),t(rows.length+' 行可核对'),dates.length?dates[0]+say(' 至 ',' – ')+dates.at(-1):''].filter(Boolean).join(' · ')};
      issues();
      txt('statement-summary','2 / 3　'+draft.summary);
      if(!rows.length)throw Error(errors[0]?.reason||'未找到可入账的收支，请查看跳过原因。');
      for(const id of ['statement-drop','im-empty-tools'])hide(id);
      for(const id of ['statement-body','statement-confirm','statement-reselect'])hide(id,false);
      update();
    }catch(e){
      if(ticket!==version)return;
      txt('statement-error',e.message);txt('statement-summary','请选择有效的明细文件');
    }
  }
  function mapping(){
    const accounts=context().state.accounts.filter(mealFundingAccount);
    const {groups}=selection;
    hide('im-bulk',groups.length<5);
    $('im-mapping').classList.toggle('im-scrollable',groups.length>=5);
    $('im-mapping').innerHTML=groups.map((g,i)=>{
      const valid=accounts.filter(a=>!g.income||a.kind==='cash');
      const choices=valid.map(a=>`<option value="${esc(a.id)}" ${a.id===g.id?'selected':''}>${esc(paymentAccountLabel(a))}</option>`).join('');
      const label=t(names[g.source])+' · '+g.method;
      return `<div class="im-row im-funding"><div><strong translate="no">${esc(label)}</strong>
        <small>${[t(g.count+' 笔'),g.income?t('收入')+' '+money(g.income/100):'',g.expense?t('支出')+' '+money(g.expense/100):''].filter(Boolean).join('　')}</small></div>
        <select ${i===0?'id="statement-account"':''} data-im-match="${i}" aria-label="${esc(say(label+'入账账户','Account for '+label))}">
          <option value="">${valid.length?(g.income?'选择收款账户':'选择付款账户'):'请先添加可用账户'}</option>${choices}
          <optgroup label="保留导入进度并新建">
            <option value="@new:virtual">＋ 余额账户</option><option value="@new:debit">＋ 储蓄卡</option>
            ${g.income?'':'<option value="@new:credit">＋ 信用卡</option>'}
          </optgroup></select>
        <button type="button" class="link-button" data-im-omit="${i}" aria-label="${esc(say('跳过','Skip ')+label)}">跳过</button></div>`;
    }).join('');
    if(groups.length>1)$('im-mapping').insertAdjacentHTML('afterbegin','<p class="im-hint">按支付方式分别匹配，可修改建议账户。收入需选择现金类账户，跳过后可在下方重新勾选。</p>');
    if(groups.length<5)return;
    const host=$('im-mapping');
    const query=$('im-group-search'),pending=$('im-only-missing'),select=$('im-group-account');
    const nodes=[...host.querySelectorAll('[data-im-match]')];
    const validList=accounts.map(a=>`<option value="${esc(a.id)}">${esc(paymentAccountLabel(a))}</option>`).join('');
    select.innerHTML='<option value="">批量指定账户</option>'+validList;
    function filterGroups(){
      const term=query.value.trim().toLowerCase();
      const available=[];
      for(const el of nodes){
        const g=groups[Number(el.dataset.imMatch)];
        const show=(!pending.checked||!el.value)&&[names[g.source],g.method].join(' ').toLowerCase().includes(term);
        el.closest('.im-funding').hidden=!show;
        if(show&&!el.value)available.push(g);
      }
      const target=accounts.find(a=>a.id===select.value);
      const matched=available.filter(g=>!g.income||target?.kind==='cash');
      txt('im-group-tip','筛选内待匹配 '+available.length+' 组 · '+available.reduce((total,g)=>total+g.count,0)+' 笔');
      $('im-apply-many').disabled=!target||!matched.length;
      $('im-omit-many').disabled=!available.length;
      return {available,matched,target};
    }
    query.oninput=() => {filterGroups();host.scrollTop=0;};
    pending.onchange=query.oninput;select.onchange=filterGroups;
    filterGroups();
    const ticket=version;
    async function multi(skip){
      const {available,matched,target}=filterGroups();
      const toChange=skip?available:matched;
      const count=toChange.reduce((sum,g)=>sum+g.count,0);
      const ok=await confirm({title:skip?'跳过未分配的流水':'核对批量分配',text:'共 '+toChange.length+' 组、'+count+' 笔。'+
        (skip?'仅取消当前筛选范围内未匹配流水的勾选。仍可逐笔重新选择。':
         '未匹配的流水将分配至「'+paymentAccountLabel(target)+'」，不覆盖已有选择。请确认这些流水都使用同一个账户。'+
         (matched.length<available.length?'包含收入的组仍需单独选择收款账户。':'')),
        confirmLabel:skip?'跳过这些流水':'应用账户'});
      if(!ok||ticket!==version||!dialog.open)return;
      if(skip){
        const keys=new Set(toChange.map(g=>g.key));
        for(const item of selection.visible)if(keys.has(item.group))item.selected=false;
      }else for(const g of toChange)draft.groups.get(g.key).id=target.id;
      query.value='';pending.checked=false;host.scrollTop=0;update();
    }
    $('im-apply-many').onclick=()=>multi(false);
    $('im-omit-many').onclick=()=>multi(true);
  }
  function preview(){
    const scope=$('im-filter').value,q=$('im-search').value.trim().toLowerCase();
    const rows=selection.visible.filter(item=>{
      const r=item.row;
      if(scope==='pending'?(!item.selected||draft.groups.get(item.group)?.id):scope==='selected'?!item.selected:scope!=='all'&&scope!==item.status)return false;
      return !q||[r.counterparty,r.memo,r.payMethod,r.importKey,r.amount].some(s=>String(s).toLowerCase().includes(q));
    });
    const pages=Math.max(1,Math.ceil(rows.length/pageSize));
    page=Math.min(page,pages-1);
    const shown=rows.slice(page*pageSize,(page+1)*pageSize);
    const flagged=rows.filter(e=>e.status==='conflict'||e.status==='suspect');
    const eligible=shown.filter(e=>e.status==='ready');
    const all=eligible.length&&eligible.every(e=>e.selected);
    const state=context().state;
    $('statement-preview').innerHTML=`<div class="im-heading"><strong>交易明细 · ${rows.length} 笔</strong>
      ${flagged.length?`<button type="button" class="link-button" data-im-review-export>${t('下载筛选内待核对 '+flagged.length+' 笔')}</button>`:''}
      ${eligible.length?`<button type="button" class="link-button" data-im-page-check>${all?'取消勾选':'勾选'}本页常规流水</button>`:''}</div>
      <div class="statement-table"><div class="statement-tr statement-th"><span>选择</span><span>交易时间</span><span>交易对方 / 商品</span><span>分类</span><span>金额</span></div>
      ${shown.map(({row:r,day,index,status,selected,note,source})=>{
        const date=new Date(Date.parse(r.occurredAt)+8*3600000).toISOString();
        const category=r.direction==='收入'?(source==='table'&&r.category||'收入'):applyImportRules(state,{...r,category:r.category||$('statement-category').value});
        return `<label class="statement-tr im-${status}"><input type="checkbox" data-im-row="${index}" ${selected?'checked':''} ${['duplicate','conflict'].includes(status)?'disabled':''}>
        <span>${day}<small>${date.slice(11,19)} · 第 ${Number(r.sourceRow)} 行</small></span>
        <span title="${esc(r.file)}" data-user-title><strong translate="no">${esc(r.counterparty||t(r.direction))}</strong>
        <small translate="no">${esc([t(names[source]),r.payMethod,r.memo].filter(Boolean).join(' · '))}</small>${note?`<em translate="no">${esc(t(note))}</em>`:''}</span>
        <span>${esc(category)}</span><b>${r.direction==='收入'?'+':'−'}${money(r.amount)}</b></label>`;
      }).join('')}${!shown.length?'<p class="im-hint">所选范围没有对应流水。</p>':''}</div>
      <div class="im-pages" ${pages===1?'hidden':''}><button type="button" class="link-button" data-im-page="-1" ${page?'':'disabled'}>上一页</button>
      ${page+1} / ${pages}<button type="button" class="link-button" data-im-page="1" ${page===pages-1?'disabled':''}>下一页</button></div>`;
    const report=$('statement-preview').querySelector('[data-im-review-export]');
    if(report)report.onclick=()=>{
      const lines=[say(
        ['文件','原始行号','来源','交易日期','流水编号（含来源）','交易对方','收支','金额','核对状态','勾选状态','原因'],
        ['File','Source row','Source','Transaction date','Source and order ID','Counterparty','Direction','Amount (CNY)','Status','Selection','Reason'])];
      for(const {row:r,source,day,status,selected,note} of flagged){
        lines.push([r.file,r.sourceRow,t(names[source]),day,r.importKey,r.counterparty,t(r.direction),Number(r.amount).toFixed(2),
          t(status==='conflict'?'单号冲突':'疑似重复'),selected?say('已勾选','Selected'):say('未勾选','Unchecked'),t(note)]);
      }
      download(say('账单待核对.csv','statement-review.csv'),lines.map(line=>line.map(csvField).join(',')).join('\r\n'));
    };
    const toggle=$('statement-preview').querySelector('[data-im-page-check]');
    if(toggle)toggle.onclick=()=>{for(const e of eligible)e.selected=!all;update();};
  }
  function update(){
    effect();
    if(!draft?.entries.length)return;
    const start=$('im-start').value,end=$('im-end').value,source=$('im-source').value;
    selection=statementSelection(draft,{start,end,source,preserve:$('im-mode').value==='history'});
    const {visible,selected,duplicate,suspect,conflict,groups,income,expense}=selection;
    const unassigned=groups.filter(g=>!context().state.accounts.some(a=>a.id===g.id&&mealFundingAccount(a)&&(!g.income||a.kind==='cash')));
    const stats=[['已选',selected.length+' 笔'],['收入',money(income)],['支出',money(expense)],['重复跳过',duplicate+' 笔']];
    const warnings=[suspect?'同日同额 '+suspect+' 笔未勾选，请用「疑似重复」筛选核对':'',conflict?'单号冲突 '+conflict+' 笔已拦截':'',draft.errors?'文件或行异常 '+draft.errors+' 项，请查看底部清单':'',draft.issues.length-draft.errors?'另有 '+(draft.issues.length-draft.errors)+' 行不参与入账':''].filter(Boolean);
    $('statement-counts').innerHTML=stats.map(([label,value],i)=>`<div data-tone="${i===0?'new':''}"><span>${label}</span><strong>${value}</strong></div>`).join('')+(warnings.length?`<p class="im-caution">${warnings.join(' · ')}</p>`:'');
    mapping();preview();
    const error=start&&end&&start>end?'开始日期不能晚于结束日期。':!visible.length?'当前来源或日期没有流水，请调整范围。':
      !selected.length?'暂无可入账的勾选项。':unassigned.length?'还有 '+unassigned.length+' 组支付方式需要选择账户或跳过。':'';
    txt('statement-error',error);$('statement-confirm').disabled=!!error;
    txt('statement-confirm',unassigned.length?'待匹配 '+unassigned.length+' 组账户':selected.length?'核对入账 · '+selected.length+' 笔':'未选择流水');
  }
  function reviewStep(show){
    review=show;
    for(const id of ['statement-body','im-options','statement-reselect','statement-rules-settings'])hide(id,show);
    for(const id of ['im-review','im-back'])hide(id,!show);
    scroll.scrollTop=0;
    if(!show){txt('statement-summary','2 / 3　'+draft.summary);update();return;}
    const {state}=context(),{selected,changes,preserve}=selection;
    txt('statement-summary','3 / 3　最后核对 · '+selected.length+' 笔计入收支');
    const entries=[...changes].map(([id,b])=>{
      const a=state.accounts.find(a=>a.id===id),card=a.kind==='creditCard',before=currentBalance(state,id);
      const delta=(card?b.expense:b.income-b.expense)/100;
      return `<div class="im-row"><div><strong>${esc(paymentAccountLabel(a))}</strong>
        <small>${card?'信用卡待还':'账户余额'} · ${money(before)} → ${money(before+(preserve?0:delta))}</small></div>
        <strong>${preserve?'校准 '+money(-delta):'变化 '+money(delta)}</strong></div>`;
    });
    const matches=selected.map((r,i)=>({r,i,plan:statementCommitment(state,r)})).filter(m=>m.plan);
    const links=!matches.length?'':`<div class="im-link-plans"><h3>核对周期收支</h3>
      <p class="im-hint">发现日期、方向、金额和账户都相同的计划。勾选后，这条流水将核销本期，避免再次自动登记。</p>
      ${matches.map(({r,i,plan})=>`<label><input type="checkbox" data-im-plan-link="${i}" value="${esc(plan.id)}">
      <span>${esc(financeDay(r.occurredAt))} · ${esc(r.counterparty||r.direction)} · ${money(r.amount)} → ${esc(plan.name)}${plan.autoTrigger?'（已开启自动入账）':''}</span></label>`).join('')}</div>`;
    $('im-review').innerHTML=`<h3>${preserve?'历史补录 · 保留余额':'追加流水 · 更新余额'}</h3>
      <p class="im-hint">${esc($('im-effect').textContent)}</p>${entries.join('')}${links}
      <p class="im-hint">${say(
        `只写入勾选的 ${selected.length} 笔。其余 ${draft.entries.length-selected.length} 笔及清单内 ${draft.issues.length} 行不会写入。原始文件保留在本机。`,
        `Only ${t(selected.length+' 笔')} will be posted. Unselected: ${draft.entries.length-selected.length}. Excluded: ${draft.issues.length}. Original files stay on this device.`)}</p>`;
    txt('statement-confirm','确认入账 · '+selected.length+' 笔');
  }

  async function finish(){
    if(busy||!draft||!selection||$('statement-confirm').disabled)return;
    if(!review){reviewStep(true);return;}
    const ticket=version;
    if(owner!==(context().user?.id||'')){clear();return;}
    busy=true;
    const controls=[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')];
    controls.forEach(el=>{el.disabled=true;});
    txt('statement-error','');txt('statement-confirm','正在入账…');
    try{
      const rows=selection.selected.map(({file,...r})=>({...r,category:r.category||(r.direction==='支出'?$('statement-category').value:'')}));
      for(const b of $('im-review').querySelectorAll('[data-im-plan-link]:checked'))rows[b.dataset.imPlanLink].linkPlan=b.value;
      const result=await submit({rows,batch:true,preserve:selection.preserve});
      if(ticket!==version||owner!==(context().user?.id||''))return;
      commit(result.state);
      for(const failure of result.failed){
        const r=selection.selected[failure.position-1];
        draft.issues.unshift({file:r?.file,row:r?.sourceRow,reason:failure.error});draft.errors++;
      }
      issues();
      txt('statement-summary','导入完成 · '+(selection.preserve?'保留当前余额':'更新账户余额'));
      txt('statement-result',say(result.applied+' 笔入账，'+(selection.duplicate+result.skipped)+' 笔重复跳过。其余 '+(draft.entries.length-rows.length-selection.duplicate)+' 笔未选中或不在范围，'+draft.issues.length+' 行见核对清单。',
        `Posted ${t(result.applied+' 笔')} · Duplicates skipped ${selection.duplicate+result.skipped} · Unselected or out of range ${draft.entries.length-rows.length-selection.duplicate} · Review ${t(draft.issues.length+' 行')}`));
      for(const id of ['statement-confirm','im-back','im-review','statement-counts'])hide(id);
      hide('statement-reselect',false);txt('statement-reselect','继续导入');
      const area=$('im-review');
      if(result.applied&&context().online){
        const source=result.state.statementBatches[0].sources;
        const b=result.state.statementBatches[0];
        area.innerHTML=`<div class="im-heading"><a href="#logs?month=${esc(b.last.slice(0,7))}${source.length===1?'&amp;source='+esc(source[0]):''}" data-im-done>查看 ${esc(b.last.slice(0,7))} 流水</a><button type="button" class="link-button" data-im-revert>撤销本批</button></div>`;
        area.querySelector('a').onclick=()=>dialog.close();
        const undoButton=area.querySelector('button');
        undoButton.onclick=()=>undo(undoButton);
        hide('im-review',false);
      }
      scroll.scrollTop=0;draft=selection=null;
    }catch(e){
      if(ticket!==version)return;
      txt('statement-error',e.message);txt('statement-confirm','重试入账');
    }finally{
      busy=false;controls.forEach(el=>{el.disabled=false;});
      if(!draft&&dialog.open)$('close-statement-dialog').focus();
    }
  }
  const drop=$('statement-drop');
  const pick=()=>{if(!busy){file.value='';file.click();}};
  drop.onclick=$('statement-reselect').onclick=pick;
  file.onchange=()=>read([...file.files]);
  for(const event of ['dragenter','dragover','dragleave','drop'])drop.addEventListener(event,e=>{
    e.preventDefault();drop.classList.toggle('is-drag',['dragenter','dragover'].includes(event));
    if(event==='drop')read([...e.dataTransfer.files]);
  });
  $('im-back').onclick=()=>reviewStep(false);
  $('statement-confirm').onclick=finish;
  $('statement-rules-settings').onclick=()=>{dialog.close();rules();};
  $('close-statement-dialog').onclick=()=>dialog.close();
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open)reset();});
  $('im-search').oninput=()=>{page=0;preview();};
  $('im-filter').onchange=()=>{page=0;preview();};
  for(const id of ['im-mode','im-start','im-end','im-source','statement-category'])$(id).onchange=()=>{page=0;update();};
  $('im-mapping').onchange=e=>{
    const g=selection.groups[e.target.dataset.imMatch];
    if(!g)return;
    if(e.target.value.startsWith('@new:')){
      const type=e.target.value.slice(5);
      e.target.value=g.id;
      addAccount(type,g);
    }else{draft.groups.get(g.key).id=e.target.value;update();}
  };
  $('im-mapping').onclick=e=>{
    const b=e.target.closest('[data-im-omit]');
    if(!b)return;
    const g=selection.groups[b.dataset.imOmit];
    for(const row of selection.visible)if(row.group===g.key)row.selected=false;
    update();
  };
  $('statement-preview').onchange=e=>{
    const item=draft.entries[e.target.dataset.imRow];
    if(item){item.selected=e.target.checked;update();}
  };
  $('statement-preview').onclick=e=>{
    const button=e.target.closest('[data-im-page]');
    if(button){page+=Number(button.dataset.imPage);preview();$('statement-preview').scrollIntoView({block:'start'});}
  };
  function addAccount(type,group){
    const before=new Set(context().state.accounts.map(a=>a.id)),ticket=version;
    const credit=type==='credit';
    if(credit)card();
    else {
      record('account');
      $('record-account-kind').value='cash';
      $('record-account-kind').closest('label').hidden=true;
      if(type)$('record-payment-type').value=type;
      if(type==='virtual'&&group){
        const defaults={零钱:'微信零钱',余额:'支付宝余额',余额宝:'余额宝',零钱通:'零钱通'};
        $('record-name').value=defaults[group.method]||'';
      }
    }
    $(credit?'card-dialog':'record-dialog').addEventListener('close',()=>{
      if(!draft||version!==ticket)return;
      const added=context().state.accounts.find(a=>!before.has(a.id)&&mealFundingAccount(a));
      const missing=selection.groups.filter(g=>!g.id);
      const target=group||(missing.length===1?missing[0]:null);
      if(added&&target&&(!target.income||added.kind==='cash'))draft.groups.get(target.key).id=added.id;
      update();
    },{once:true});
  }
  $('im-add-account').onclick=()=>addAccount();
  return {open,render,clear,review:file=>{if(!dialog.open){open();return read([file]);}}};
}
