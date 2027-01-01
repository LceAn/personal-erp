import {companionBrief,EVENT_ROUTES} from './companion-model.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {formatMoney} from './model.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {objectImg,taskObject} from './objects.js?v=20270101.12';
import {calm} from './motion.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const href=route=>esc(workspaceHash(route.view,{tab:route.tab,from:route.from,to:route.to}));
const clock=at=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(at);
const dayOf=at=>financeDay(new Date(at));
const LOOKED={agenda:'日程',ledger:'流水',money:'账户',budget:'预算',records:'档案',memory:'记忆'};
const TONES={warm:'亲切',brief:'简短',strict:'直接'};
const TYPE_ICON={repayment:'card',loanRepayment:'wallet',membership:'repeat',insurance:'shield',document:'file',warranty:'shield',medication:'pill',benefit:'ticket',travel:'travel',hobbyCard:'ticket',task:'target',recurringExpense:'wallet',recurringIncome:'wallet',annualFee:'card',payday:'wallet'};
export const greeting=(hour)=>hour<5?'夜深了':hour<11?'早上好':hour<13?'中午好':hour<18?'下午好':'晚上好';

// ── 对话里的一条 ──
export function actHTML(act,{readOnly=false}={}){
  const state=act.status,done=state!=='pending';
  return `<article class="cp-act" data-act="${esc(act.id)}" data-state="${esc(state)}">
    <header><span>${esc(act.title)}</span><strong>${esc(act.subject)}</strong></header>
    ${act.rows?.length?`<dl>${act.rows.map(row=>`<div><dt>${esc(row.label)}</dt><dd>${row.from!==undefined?`<s>${esc(row.from)}</s>${uiIcon('chevron')}`:''}<b>${esc(row.to)}</b></dd></div>`).join('')}</dl>`:''}
    <footer>${done?`<span class="cp-act-state">${state==='done'?uiIcon('target')+'办好了':state==='dismissed'?'没有执行':'没办成：'+esc(act.error||'')}</span>`:readOnly?'<span class="cp-act-state">只读账本不能执行</span>':
      '<button type="button" class="primary-button" data-act-do="approve">同意</button><button type="button" class="secondary-button" data-act-do="dismiss">不用</button>'}</footer></article>`;
}
export function signalHTML(row,{actions=true,index=0}={}){
  const icon=row.kind==='todo'?taskObject(TYPE_ICON[row.event?.type]||''):null;
  const buttons=!actions?'':row.kind==='todo'
    ?`${row.event.money?'':`<button type="button" data-signal-do="done" aria-label="${row.event.type==='task'?'完成':'知道了'}：${esc(row.title)}">${row.event.type==='task'?'做完了':'知道了'}</button>`}<button type="button" data-signal-do="snooze">明天再说</button>`
    :'<button type="button" data-signal-do="later">过几天再提</button><button type="button" data-signal-do="mute">别再提这个</button>';
  return `<article class="cp-signal" data-signal="${esc(row.key)}" data-kind="${row.kind}" data-level="${row.level}" style="--i:${index}">
    ${icon?objectImg(icon):`<span class="cp-dot">${uiIcon('bell')}</span>`}
    <a href="${href(row.route)}"><strong>${esc(row.title)}</strong><small>${row.when?`<time${row.overdue?' class="is-late"':''}>${esc(row.when)}</time>`:''}${esc(row.why||row.label||'')}</small></a>
    ${row.amount?`<b>${esc(formatMoney(row.amount))}</b>`:''}${buttons?`<div class="cp-signal-do">${buttons}</div>`:''}</article>`;
}
export function turnHTML(turn,{acts=new Map(),readOnly=false}={}){
  const lines=esc(turn.text||'').split('\n').filter(Boolean).map(line=>`<p>${line}</p>`).join('');
  return `${turn.push?`<span class="cp-push">${uiIcon('bell')}${turn.push==='morning'?'晨报':turn.push==='evening'?'晚间回顾':'主动提醒'} ${clock(turn.at)}</span>`:''}
    <div class="cp-say${turn.failed?' is-failed':''}">${lines}</div>
    ${(turn.signals||[]).length?`<div class="cp-signals">${turn.signals.map((row,index)=>signalHTML(row,{actions:false,index})).join('')}</div>`:''}
    ${(turn.acts||[]).map(id=>acts.get(id)).filter(Boolean).map(act=>actHTML(act,{readOnly})).join('')}
    ${(turn.remembered||[]).map(note=>`<p class="cp-remembered" data-note="${esc(note.id)}">${uiIcon('sparkles')}记住了：${esc(note.text)}<button type="button" data-note-forget>忘掉</button></p>`).join('')}
    ${turn.needsConsent?'<button type="button" class="secondary-button cp-inline" data-desk-open="mind">去允许</button>':turn.needsModel?'<a class="secondary-button cp-inline" href="#settings?tab=integrations&amp;section=models">接上 AI 模型</a>':''}
    ${turn.unverified?'<p class="cp-caution">这句里有数字对不上查到的资料，请以页面为准。</p>':''}
    ${turn.looked?.length?`<p class="cp-looked">看了${turn.looked.map(key=>LOOKED[key]||'').filter(Boolean).join('、')}${turn.model?'，由 '+esc(turn.model)+' 回答':''}</p>`:''}
    ${turn.followUps?.length?`<div class="cp-follow">${turn.followUps.map(text=>`<button type="button" data-assistant-prompt="${esc(text)}">${esc(text)}</button>`).join('')}</div>`:''}`;
}

export function createCompanion({getState,getUser,isReady,onExpired,commit,notify,onTurns}){
  const brief=document.querySelector('#companion-brief'),desk=document.querySelector('#companion-desk'),title=document.querySelector('#finance-assistant-title');
  let owner='',data=null,tab='today',loading=false,editing='',composing=false;
  const readOnly=()=>getUser()?.sharedRole==='read';
  const actsMap=()=>new Map([...(data?.pending||[]),...(data?.history||[])].map(act=>[act.id,act]));
  const now=()=>companionBrief(getState(),{feedback:data?.feedback||{}});
  async function api(path,body){
    const response=await fetch('/api/integrations/companion'+path,body===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    if(response.status===401)onExpired();
    const value=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(value.error||'没有连上服务器');
    return value;
  }
  async function load({turns=true}={}){
    const id=getUser()?.id||'';
    if(owner!==id){owner=id;data=null;tab='today';editing='';}
    if(!id||!isReady()||loading){draw();return;}
    loading=true;
    try{const next=await api('');if(owner!==id)return;data=next;if(turns)onTurns(next.turns);draw();write();}
    catch{draw();}finally{loading=false;}
  }
  // 模型写的开场白当天只生成一次；没有模型就用规则写的那句。
  async function write(force=false){
    if(!data?.model.ready||composing||data.ai&&!force)return;
    composing=true;brief.classList.add('is-writing');
    try{const {ai}=await api('/brief',{});if(ai&&data){data.ai=ai;drawBrief();}}catch{/* 规则写的那句一直在 */}
    finally{composing=false;brief.classList.remove('is-writing');}
  }
  function drawBrief(){
    const view=now(),hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',hourCycle:'h23'}).format(new Date())),name=getUser()?.displayName||'';
    const top=[...view.todo.filter(r=>r.overdue||r.level>=2),...view.watch.filter(r=>r.level>=2)].sort((a,b)=>b.level-a.level).slice(0,4);
    const asks=[...(top[0]?[`「${top[0].title}」要怎么处理？`]:[]),'这周有哪些事要安排？','最近的开销有什么不对劲？','帮我看看哪些档案该更新了'];
    title.textContent=data?.prefs.name||'工作台助手';
    brief.innerHTML=`<header><h3>${greeting(hour)}${name?'，'+esc(name):''}</h3><p>${esc(data?.ai?.line||view.headline)}</p>${data?.ai?.tip?`<p class="cp-tip">${esc(data.ai.tip)}</p>`:''}</header>
      ${top.length?`<div class="cp-signals">${top.map((row,index)=>signalHTML(row,{index})).join('')}</div>`:''}
      <div class="cp-follow">${asks.slice(0,4).map(text=>`<button type="button" data-assistant-prompt="${esc(text)}">${esc(text)}</button>`).join('')}</div>`;
  }
  const empty=(text,more='')=>`<p class="cp-empty">${text}</p>${more}`;
  const panels={
    today(){
      const view=now();
      return `<section><h3>要办的<small>${view.todo.length||''}</small></h3>${view.todo.length?view.todo.slice(0,14).map((row,index)=>signalHTML(row,{index})).join(''):empty('接下来七天没有要办的事。')}</section>
        <section><h3>要留意的<small>${view.watch.length||''}</small></h3>${view.watch.length?view.watch.map((row,index)=>signalHTML(row,{index})).join(''):empty('没发现需要留意的。')}</section>`;
    },
    acts(){const rows=data?.pending||[];return `<section><h3>等你点头<small>${rows.length||''}</small></h3>${rows.length?rows.map(act=>actHTML(act,{readOnly:readOnly()})).join(''):empty('没有等着你决定的事。跟我说「每周一提醒我浇花」或者「三体读到 80 页了」，我会先把要改的列出来给你看。')}</section>`;},
    next(){
      const view=now(),groups=new Map();for(const row of view.coming)groups.set(row.day,[...(groups.get(row.day)||[]),row]);
      const p=data?.prefs,slot=(key,label,note)=>`<div class="cp-slot"><label><input type="checkbox" data-slot="${key}"${p[key].on?' checked':''}${readOnly()?' disabled':''}><span><strong>${label}</strong><small>${note}</small></span></label><input type="time" data-slot-time="${key}" value="${esc(p[key].time)}" aria-label="${label}时间"></div>`;
      const reach=data?.push.channels||data?.push.browser;
      return `<section><h3>接下来</h3>${groups.size?`<ol class="cp-days">${[...groups].slice(0,10).map(([day,rows])=>`<li><time datetime="${day}"><b>${Number(day.slice(8))}</b>${day.slice(0,7)===view.today.slice(0,7)?'':Number(day.slice(5,7))+'月 '}${/^\d/.test(rows[0].when)?'周'+'日一二三四五六'[new Date(day+'T12:00:00Z').getUTCDay()]:esc(rows[0].when)}</time><div>${rows.map(row=>`<a href="${href(row.route)}"><span>${esc(row.title)}</span>${row.amount?`<b>${esc(formatMoney(row.amount))}</b>`:''}</a>`).join('')}</div></li>`).join('')}</ol>`:empty('接下来一个月没有安排。')}</section>
        ${p?`<section><h3>我会主动找你</h3>${slot('morning','晨报','今天要办什么、要留意什么')}${slot('evening','晚间回顾','今天做了什么，明天有什么')}
          <div class="cp-slot"><label><input type="checkbox" data-nudge${p.nudge?' checked':''}${readOnly()?' disabled':''}><span><strong>要紧事临时提醒</strong><small>钱不够付、预算超了、药快没了，每天最多一次</small></span></label></div>
          <p class="cp-note">${reach?`会发到你开着的 ${[data.push.channels?data.push.channels+' 个通知渠道':'',data.push.browser?'浏览器推送':''].filter(Boolean).join('和')}，免打扰时段不发。`:'还没有开通知渠道，现在只会出现在这里。<a href="#settings?tab=notifications&amp;section=channels">去开通</a>'}</p></section>`:''}`;
    },
    done(){
      const view=now(),row=r=>`<a class="cp-did" href="${href(r.route)}"><span>${uiIcon(r.icon)}</span><strong>${esc(r.title)}</strong><small>${esc(r.note||'')}</small></a>`;
      const history=data?.history||[];
      return `<section><h3>你今天做了</h3>${view.done.length?view.done.map(row).join(''):empty('今天还没有记录。')}</section>${view.yesterday.length?`<section><h3>昨天</h3>${view.yesterday.map(row).join('')}</section>`:''}
        <section><h3>我替你办的</h3>${history.length?history.map(act=>`<div class="cp-log" data-state="${esc(act.status)}"><time>${dayOf(act.decided||act.at)===view.today?clock(act.decided||act.at):esc(dayOf(act.decided||act.at).slice(5).replace('-','/'))}</time><span>${esc(act.title)}「${esc(act.subject)}」</span><small>${act.status==='done'?'已办':act.status==='dismissed'?'没用上':'没办成'}</small></div>`).join(''):empty('还没有。每一次改动都会记在这里。')}</section>`;
    },
    mind(){
      if(!data)return empty('连接服务器后就能看到。');
      const {model,prefs:p,notes}=data,view=now();
      return `<section><h3>我记得的<small>${notes.length||''}</small></h3>
        <form class="cp-add" data-note-form><input name="text" maxlength="160" placeholder="想让我记住什么，比如「不吃辣」" autocomplete="off" aria-label="新的记忆"><button type="submit" class="secondary-button">记住</button></form>
        ${notes.map(note=>editing===note.id?`<form class="cp-add" data-note-form="${esc(note.id)}"><input name="text" maxlength="160" value="${esc(note.text)}" aria-label="修改记忆"><button type="submit" class="secondary-button">保存</button></form>`:
          `<div class="cp-memo" data-note="${esc(note.id)}"><span>${esc(note.text)}</span><small>${note.source==='learned'?'聊天时记下':'你告诉我的'}</small><button type="button" data-note-edit>改</button><button type="button" data-note-forget>忘掉</button></div>`).join('')}</section>
        <section><h3>从账本里看出来的</h3>${view.learned.length?view.learned.map(row=>`<div class="cp-habit"><strong>${esc(row.text)}</strong><small>${esc(row.why)}</small></div>`).join(''):empty('记录再多一些，我就能看出你的习惯。')}</section>
        <section><h3>助手设置</h3>
          <div class="cp-model"><div><strong>${model.id?esc(model.name):'还没有 AI 模型'}</strong><small>${!model.id?'接上之后才能真正对话和代办，提醒不受影响':model.cloud?(model.ready?`已允许把相关资料发给 ${esc(model.label)}`:`${esc(model.label)} 是云端模型，需要你先允许`):'在本地运行，资料不出这台服务器'}</small></div>
            ${model.id&&model.cloud?`<button type="button" class="${model.ready?'link-button':'primary-button'}" data-cloud="${model.ready?'':esc(model.id)}">${model.ready?'收回':'允许'}</button>`:''}<a class="link-button" href="#settings?tab=integrations&amp;section=models">${model.id?'更换':'去配置'}</a></div>
          ${model.id&&model.cloud&&!model.ready?'<p class="cp-note">会发送：你说的话、要办的事、问到的汇总和档案、我记得的内容。不会发送：密码、完整卡号、证件号码和地址。</p>':''}
          <label class="cp-field"><span>名字</span><input data-pref="name" maxlength="12" value="${esc(p.name)}"></label>
          <div class="cp-field"><span>说话方式</span><div class="segmented" role="group" aria-label="说话方式">${Object.entries(TONES).map(([key,label])=>`<button type="button" data-tone="${key}" aria-pressed="${p.tone===key}">${label}</button>`).join('')}</div></div>
          <div class="cp-more"><button type="button" class="link-button" data-settings-tab="integrations" data-settings-section="bots">接到钉钉等聊天软件</button><button type="button" class="link-button" data-settings-tab="integrations" data-settings-section="rules">记账和分类规则</button><button type="button" class="link-button cp-clear" data-clear-turns>清空对话</button></div></section>`;
    },
  };
  function drawDesk({keep=false}={}){
    const body=desk.querySelector('.cp-desk-body'),scroll=keep?body.scrollTop:0,view=now(),count={today:view.urgent,acts:data?.pending.length||0};
    for(const button of desk.querySelectorAll('[data-desk]')){
      const on=button.dataset.desk===tab;button.setAttribute('aria-selected',String(on));button.tabIndex=on?0:-1;
      const badge=button.querySelector('b'),n=count[button.dataset.desk]||0;if(badge){badge.textContent=n||'';badge.hidden=!n;}
    }
    body.innerHTML=panels[tab]();body.scrollTop=scroll;
  }
  function draw(){if(!brief||!desk||!getState()?.accounts)return;drawBrief();drawDesk({keep:true});}
  function open(name){
    if(!panels[name])return;tab=name;editing='';
    // 小窗里没有工作台，先打开完整页面。
    if(!desk.closest('.view.active')){location.hash='#assistant';requestAnimationFrame(()=>desk.classList.add('is-open'));}
    desk.classList.add('is-open');drawDesk();
    if(!calm())[...desk.querySelectorAll('.cp-desk-body > section')].forEach((node,i)=>node.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:360,delay:i*50,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
  }
  const leave=async node=>{if(node&&!calm())await node.animate([{opacity:1,transform:'none',height:node.offsetHeight+'px'},{opacity:0,transform:'translateX(28px)',height:node.offsetHeight+'px',offset:.55},{opacity:0,transform:'translateX(28px)',height:0,marginBlock:0,paddingBlock:0}],{duration:420,easing:'cubic-bezier(.4,0,.2,1)'}).finished.catch(()=>{});};
  async function signal(node,action){
    const key=node.dataset.signal,row=[...now().todo,...now().watch].find(r=>r.key===key);if(!row)return;
    node.querySelectorAll('button').forEach(b=>{b.disabled=true;});
    try{
      if(row.kind==='todo'){
        if(action==='done'&&row.event.type==='task')await commit({recordType:'taskDone',id:row.event.sourceID,day:row.day});
        else await commit({recordType:'eventMark',eventID:row.event.id,action:action==='done'?'seen':'snooze',...(action==='done'?{}:{until:addFinanceDays(financeDay(),1)})});
      }else{await api('/feedback',{key,action});if(data)data.feedback[key]={action,until:addFinanceDays(financeDay(),action==='mute'?3650:3)};}
      await leave(node);draw();
    }catch(error){notify(error.message);node.querySelectorAll('button').forEach(b=>{b.disabled=false;});}
  }
  async function decide(node,decision){
    const id=node.dataset.act,buttons=[...document.querySelectorAll(`[data-act="${CSS.escape(id)}"] button`)];buttons.forEach(b=>{b.disabled=true;});
    try{await api('/acts',{id,decision});await load({turns:false});if(decision==='approve')await commit(null);notify(decision==='approve'?'办好了':'好的，这件不做');}
    catch(error){notify(error.message);await load({turns:false});}
    const act=actsMap().get(id);if(act)for(const card of document.querySelectorAll(`.assistant-thread [data-act="${CSS.escape(id)}"]`))card.outerHTML=actHTML(act,{readOnly:readOnly()});
    draw();
  }
  async function savePrefs(patch){try{const {prefs}=await api('/prefs',patch);if(data)data.prefs=prefs;if('cloud' in patch)await load({turns:false});else draw();}catch(error){notify(error.message);draw();}}
  async function note(body){try{await api('/notes',body);editing='';await load({turns:false});}catch(error){notify(error.message);}}
  function click(event){
    const at=selector=>event.target.closest(selector);let node;
    if(node=at('[data-desk]')){open(node.dataset.desk);return;}
    if(node=at('[data-desk-open]')){open(node.dataset.deskOpen);return;}
    if(at('[data-desk-close]')){desk.classList.remove('is-open');return;}
    if(node=at('[data-signal-do]')){signal(node.closest('[data-signal]'),node.dataset.signalDo);return;}
    if(node=at('[data-act-do]')){decide(node.closest('[data-act]'),node.dataset.actDo);return;}
    if(node=at('[data-note-forget]')){const row=node.closest('[data-note]');note({forget:row.dataset.note}).then(()=>{if(row.classList.contains('cp-remembered'))row.remove();});return;}
    if(node=at('[data-note-edit]')){editing=node.closest('[data-note]').dataset.note;drawDesk({keep:true});desk.querySelector('[data-note-form]:not([data-note-form=""]) input')?.focus();return;}
    if(node=at('[data-tone]')){savePrefs({tone:node.dataset.tone});return;}
    if(node=at('[data-cloud]')){savePrefs({cloud:node.dataset.cloud});return;}
    if(at('[data-clear-turns]')){api('/clear',{}).then(()=>load()).catch(error=>notify(error.message));}
  }
  document.querySelector('.finance-assistant').addEventListener('click',click);desk.addEventListener('click',click);
  desk.addEventListener('submit',event=>{const form=event.target.closest('[data-note-form]');if(!form)return;event.preventDefault();const text=form.elements.text.value.trim();if(text)note({text,...(form.dataset.noteForm?{id:form.dataset.noteForm}:{})});});
  desk.addEventListener('change',event=>{
    const {target}=event,p=data?.prefs;if(!p)return;
    if(target.dataset.slot||target.dataset.slotTime){const key=target.dataset.slot||target.dataset.slotTime;savePrefs({[key]:{on:desk.querySelector(`[data-slot="${key}"]`).checked,time:desk.querySelector(`[data-slot-time="${key}"]`).value||p[key].time}});}
    else if('nudge' in target.dataset)savePrefs({nudge:target.checked});
    else if(target.dataset.pref==='name'&&target.value.trim())savePrefs({name:target.value.trim()});
  });
  desk.addEventListener('keydown',event=>{
    if(!event.target.matches('[data-desk]')||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    const tabs=[...desk.querySelectorAll('[data-desk]')],next=tabs[(tabs.indexOf(event.target)+(event.key==='ArrowRight'?1:tabs.length-1))%tabs.length];event.preventDefault();open(next.dataset.desk);next.focus();
  });
  return {load,draw,open,render:turn=>turnHTML(turn,{acts:actsMap(),readOnly:readOnly()}),refresh:()=>load({turns:false}),wrote:()=>write(true)};
}
