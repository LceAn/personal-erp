import {attentionEvents,ATTENTION_TYPES,tripBenefitAdvice} from './attention-model.js?v=20270101.12';
import {attentionEventView,attentionSchedule,safeAttentionPolicy} from './attention-view.js?v=20270101.12';
import {eventMark,MONEY_EVENTS,TASK_REPEATS} from './tasks.js?v=20270101.12';
import {eventPhrase,dayName} from './companion-model.js?v=20270101.12';
import {parseQuickTask} from './quick-task.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {formatCompact,formatMoney,totals} from './model.js?v=20270101.12';
import {objectImg,taskObject} from './objects.js?v=20270101.12';
import {notificationChannels} from './reminder-options.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {calm} from './motion.js?v=20270101.12';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short=day=>`${Number(day.slice(5,7))} 月 ${Number(day.slice(8))} 日`;
const week=day=>'周'+'日一二三四五六'[new Date(day+'T12:00:00Z').getUTCDay()];
const PAY=new Set(['repayment','loanRepayment','recurringExpense','insurance','membership','phoneBill','annualFee']);
export const BUCKETS=[['late','晚了'],['today','今天'],['tomorrow','明天'],['week','这几天'],['later','再往后'],['someday','没定日子']];
const bucketOf=(day,today)=>!day?'someday':day<today?'late':day===today?'today':day===addFinanceDays(today,1)?'tomorrow':day<=addFinanceDays(today,7)?'week':'later';

// 页面和测试共用：把档案里的到期、要付的钱、自己写的待办排进同一张清单。
export function todoList(state,{filter='all',day='',reference=new Date(),skip=()=>false}={}){
  const today=financeDay(reference),other=Boolean(day)&&(day<today||day>addFinanceDays(today,45)),events=attentionEvents(state,other?{from:day,to:day,reference}:{from:today,to:addFinanceDays(today,45),reference,includeOverdue:true}).filter(e=>e.eventType!=='statement'&&!skip(e));
  const missed=new Map(other?[]:events.filter(e=>e.day<today&&!e.renewalDay&&!MONEY_EVENTS.has(e.eventType)).map(e=>[e.eventType+e.sourceID,e.id]));
  const rows=[],snoozed=[];
  for(const event of events){
    if(!event.renewalDay&&event.day<today&&missed.has(event.eventType+event.sourceID)&&missed.get(event.eventType+event.sourceID)!==event.id)continue;
    const mark=eventMark(state,event,today);if(mark==='seen')continue;
    const view=attentionEventView(event,reference),row={id:event.id,event,task:event.eventType==='task'?(state.tasks||[]).find(t=>t.id===event.sourceID):null,title:eventPhrase(event),day:event.day,time:event.time||'',amount:Number.isFinite(event.amount)?event.amount:null,
      money:Boolean(event.renewalDay)||MONEY_EVENTS.has(event.eventType),kind:event.eventType==='task'?'mine':PAY.has(event.eventType)?'pay':'due',icon:view.icon,action:view.action,note:event.schedulePlanID||event.needsReceiptReview||event.eventType==='phoneBill'||event.eventType==='task'?event.note:event.remaining!==undefined?`还剩 ${event.remaining} 次`:event.renewalDay?'核对实际扣费':'',late:event.day<today,debt:view.tone==='danger'};
    if(mark==='snooze')snoozed.push({...row,until:state.attentionMarks[event.id].until});else rows.push(row);
  }
  for(const task of state.tasks||[])if(task.status==='open'&&!task.due)rows.push({id:'task:'+task.id+':',event:{id:'task:'+task.id+':',eventType:'task',sourceID:task.id,target:'tasks'},task,title:task.title,day:'',time:'',amount:null,money:false,kind:'mine',icon:'target',note:task.note||'',late:false});
  const counts={all:rows.length,mine:rows.filter(r=>r.kind==='mine').length,pay:rows.filter(r=>r.kind==='pay').length,due:rows.filter(r=>r.kind==='due').length};
  const shown=rows.filter(r=>(filter==='all'||r.kind===filter)&&(!day||r.day===day));
  const groups=other?(shown.length?[{id:'other',title:short(day),rows:shown}]:[]):BUCKETS.map(([id,title])=>({id,title,rows:shown.filter(r=>bucketOf(r.day,today)===id).sort((a,b)=>Number(b.debt)-Number(a.debt)||a.day.localeCompare(b.day)||Number(Boolean(b.task?.important))-Number(Boolean(a.task?.important))||(a.time||'99').localeCompare(b.time||'99'))})).filter(g=>g.rows.length);
  const done=(state.tasks||[]).filter(t=>t.repeat&&t.repeat!=='none'?(t.doneDays||[]).includes(today):t.status==='done'&&financeDay(t.doneAt)===today);
  return {today,groups,counts,snoozed,done,total:shown.length,late:rows.filter(r=>r.late).length};
}
// 两周里每天要付多少、付完手头还剩多少。只算已知金额，不预测收入。
export function runway(state,reference=new Date(),days=14){
  const today=financeDay(reference),cash=totals(state).liquidAssets,rows=Array.from({length:days},(_,i)=>({day:addFinanceDays(today,i),out:0,names:[],count:0}));
  let unknown=0;
  for(const e of attentionEvents(state,{from:today,to:addFinanceDays(today,days-1),reference,includeOverdue:true})){
    if(e.eventType==='statement'||eventMark(state,e,today)==='seen')continue;
    const slot=rows[Math.max(0,rows.findIndex(r=>r.day===e.day))];if(e.day>=today||e.direction==='out')slot.count++;
    if(e.direction!=='out')continue;if(!(e.amount>0)){unknown++;continue;}slot.out+=e.amount;slot.names.push(eventPhrase(e));
  }
  let left=cash;for(const row of rows){left-=row.out;row.left=left;}
  return {today,cash,rows,out:cash-left,left,unknown,short:rows.find(r=>r.left<0)?.day||''};
}
function runwaySVG(data,picked){
  const W=296,H=112,pad=8,top=Math.max(data.cash,1),low=Math.min(0,data.left),y=v=>pad+(top-v)/(top-low||1)*(H-pad*2),step=W/data.rows.length;
  let line=`M0 ${y(data.cash)}`;data.rows.forEach((row,i)=>{const x=i*step+step/2;line+=` H${x.toFixed(1)} V${y(row.left).toFixed(1)}`;});line+=` H${W}`;
  return `<svg class="td-runway" viewBox="0 0 ${W} ${H}" role="img" aria-label="两周内每天付款后的手头余额"><path class="td-area" d="${line} V${H} H0Z"/>${low<0?`<path class="td-zero" d="M0 ${y(0)}H${W}"/>`:''}<path class="td-line" pathLength="1" d="${line}"/>${data.rows.map((row,i)=>row.out>0?`<circle class="td-drop" cx="${(i*step+step/2).toFixed(1)}" cy="${y(row.left).toFixed(1)}" r="${row.day===picked?5:3.4}"/>`:'').join('')}</svg>
    <div class="td-days" role="group" aria-label="按日期看">${data.rows.map((row,i)=>`<button type="button" data-td-day="${row.day}" aria-pressed="${row.day===picked}"${i===0?' aria-current="date"':''} aria-label="${short(row.day)}，${row.count} 件${row.out?'，要付 '+formatMoney(row.out):''}"><small>${week(row.day).slice(1)}</small><b>${Number(row.day.slice(8))}</b><i${row.count?` data-n="${Math.min(3,row.count)}"`:''}></i></button>`).join('')}</div>`;
}

export function createTodoBoard({root,getState,canEdit,commitRecord,openSource,notify,onChange,skip}){
  let filter='all',day='',editing='',moving='',showLater=false,showSnoozed=false,typed='';
  const chips=row=>[row.due?`${short(row.due)} ${week(row.due)}`:'',row.time,row.repeat!=='none'?TASK_REPEATS[row.repeat]:'',row.important?'重要':''].filter(Boolean);
  function editor(task){
    return `<form class="td-edit" data-td-edit="${esc(task.id)}"><input name="title" maxlength="160" value="${esc(task.title)}" aria-label="要做的事" required>
      <textarea name="note" rows="2" maxlength="2000" placeholder="备注" aria-label="备注">${esc(task.note||'')}</textarea>
      <div><label>日期<input type="date" name="due" value="${esc(task.due||'')}"></label><label>时间<input type="time" name="time" value="${esc(task.time||'')}"></label><label>重复<select name="repeat">${Object.entries(TASK_REPEATS).map(([key,label])=>`<option value="${key}"${(task.repeat||'none')===key?' selected':''}>${label}</option>`).join('')}</select></label><label class="td-flag"><input type="checkbox" name="important"${task.important?' checked':''}>重要</label></div>
      <footer><button type="submit" class="primary-button">保存</button><button type="button" class="secondary-button" data-td-close>取消</button><button type="button" class="link-button td-remove" data-td-remove="${esc(task.id)}">删除</button></footer></form>`;
  }
  function rowHTML(row,index){
    if(row.task&&editing===row.task.id)return editor(row.task);
    const edit=canEdit(),tick=!edit?'':row.money?`<span class="td-coin" title="登记流水后自动完成">¥</span>`:`<button type="button" class="td-tick" data-td-tick aria-label="${row.task?'完成':'知道了'}：${esc(row.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="m6.5 12.5 3.8 3.8L17.8 8.4"/></svg></button>`;
    const when=[row.day&&row.late?`${dayName(row.day,financeDay())}`:row.day&&!['today','tomorrow'].includes(bucketOf(row.day,financeDay()))?`${short(row.day)} ${week(row.day)}`:'',row.time].filter(Boolean).join(' ');
    return `<article class="td-row" data-td="${esc(row.id)}" data-kind="${row.kind}"${row.late?' data-late':''}${row.task?.important?' data-important':''} style="--i:${Math.min(index,12)}">${tick}
      <button type="button" class="td-main" data-td-open><strong>${esc(row.title)}</strong><small>${when?`<time>${esc(when)}</time>`:''}<span>${esc([row.task?(row.task.source==='assistant'?'助手加的':''):ATTENTION_TYPES[row.event.eventType],row.task?.repeat&&row.task.repeat!=='none'?TASK_REPEATS[row.task.repeat]:'',row.task?row.task.note:row.debt?'账单逾期':row.note].filter(Boolean).join('，'))}</span></small></button>
      ${row.amount?`<b class="td-amount">${formatMoney(row.amount)}</b>`:''}${row.task?'':objectImg(taskObject(row.icon),'td-object')}
      ${edit?`<div class="td-do${moving===row.id?' is-moving':''}">${moving===row.id?`<button type="button" data-td-snooze="1">明天</button><button type="button" data-td-snooze="3">三天后</button><button type="button" data-td-snooze="monday">下周一</button><label>挑一天<input type="date" data-td-date min="${addFinanceDays(financeDay(),1)}"></label><button type="button" class="link-button" data-td-cancel-move>取消</button>`:
        `${row.money?`<button type="button" class="is-main" data-td-open>${esc(row.action)}</button>`:''}<button type="button" data-td-move>${row.task?'改日子':'推迟'}</button>${row.task?'<button type="button" data-td-rework>编辑</button>':''}`}</div>`:''}</article>`;
  }
  function side(state,data){
    const stored=state.notificationSettings?.attention,{policy,invalid}=safeAttentionPolicy(stored),on=!invalid&&Boolean(stored)&&policy.enabled,channels=notificationChannels(state.notificationSettings).filter(c=>c.enabled).length,push=state.notificationSettings?.pushEnabled===true;
    const next=on?attentionSchedule(state,policy).filter(r=>r.active&&r.text&&!/暂无|等待/.test(r.text)).slice(0,3):[],today=financeDay();
    const trips=(state.trips||[]).filter(t=>!['completed','cancelled','archived'].includes(t.status)&&t.startDate>=today&&t.startDate<=addFinanceDays(today,45)).sort((a,b)=>a.startDate.localeCompare(b.startDate)).slice(0,2);
    return `<aside class="td-side"><section class="td-money"><h3>两周内要付</h3><p><strong>${formatCompact(data.out)}</strong><span class="${data.left<0?'is-short':''}">${data.short?`${short(data.short)}起不够，差 ${formatCompact(-data.left)}`:`付完手头还剩 ${formatCompact(data.left)}`}</span></p>${runwaySVG(data,day)}${data.unknown?`<small class="td-hint">另有 ${data.unknown} 笔还不知道金额，没算进去。</small>`:''}<div class="td-links"><a class="link-button" href="${esc(workspaceHash('calendar',{month:(day||data.today).slice(0,7),day:day||data.today}))}">在日历里看</a><a class="link-button" href="${esc(workspaceHash('logs',{from:day||data.today,to:day||data.today}))}">当天流水</a></div></section>
      <section><h3>怎么提醒你</h3>${on?`<dl>${next.map(r=>`<div><dt>${esc(r.label)}</dt><dd>${esc(r.text)}</dd></div>`).join('')||'<div><dt>已开启</dt><dd>近期没有要发的</dd></div>'}</dl>`:'<p class="td-hint">还没有打开提醒，现在只会显示在这里。</p>'}
        <p class="td-hint">${channels||push?`会发到${[channels?` ${channels} 个通知渠道`:'',push?'浏览器':''].filter(Boolean).join('和')}。`:'还没有通知渠道。'}</p><div class="td-links"><button type="button" class="link-button" data-attention-policy>提醒设置</button><button type="button" class="link-button" data-attention-preview>看看发什么</button><a class="link-button" href="#activity?tab=delivery">发送记录</a></div></section>
      ${trips.length?`<section><h3>快出发了</h3>${trips.map(t=>{const fit=tripBenefitAdvice(state,t).filter(r=>r.eligible).length;return `<button type="button" class="td-trip" data-attention-trip-open="${esc(t.id)}"><span>${esc(t.title)}</span><small>${dayName(t.startDate,today)}${fit?`，有 ${fit} 项权益能用上`:''}</small></button>`;}).join('')}</section>`:''}</aside>`;
  }
  function render(){
    const state=getState(),list=todoList(state,{filter,day,skip}),data=runway(state),edit=canEdit(),focus=document.activeElement?.id==='todo-quick',caret=focus?document.activeElement.selectionStart:0;
    const near=list.groups.filter(g=>g.id!=='later'||showLater||day),later=list.groups.find(g=>g.id==='later'),preview=typed?parseQuickTask(typed):null;let index=0;
    root.innerHTML=`<div class="td-board"><section class="td-list" aria-label="待办清单">
      ${edit?`<form class="td-quick" data-td-quick><span aria-hidden="true">${uiIcon('plus')}</span><input id="todo-quick" name="text" maxlength="200" autocomplete="off" placeholder="加一件事，比如「周五 10 点交电费」「每月 5 号交房租」" aria-label="加一件待办" value="${esc(typed)}"><button type="submit" class="primary-button"${typed?'':' hidden'}>加上</button><div class="td-chips" aria-live="polite">${preview?chips(preview).map(t=>`<span>${esc(t)}</span>`).join(''):''}</div></form>`:''}
      <div class="td-bar"><div class="segmented" role="group" aria-label="事项类型">${[['all','全部'],['mine','自己记的'],['pay','要付的'],['due','要到期的']].map(([id,label])=>`<button type="button" data-td-filter="${id}" aria-pressed="${filter===id}">${label}${list.counts[id]?`<small>${list.counts[id]}</small>`:''}</button>`).join('')}</div>${day?`<button type="button" class="td-clear" data-td-day="${day}">只看 ${short(day)}<i aria-hidden="true">×</i></button>`:''}</div>
      ${near.map(group=>`<section class="td-group" data-bucket="${group.id}"><h3>${group.title}<small>${group.id==='today'?`${short(list.today)} ${week(list.today)}`:group.id==='tomorrow'?week(addFinanceDays(list.today,1)):group.id==='other'?week(day):group.rows.length+' 件'}</small></h3>${group.rows.map(row=>rowHTML(row,index++)).join('')}</section>`).join('')}
      ${list.total?'':`<div class="td-none">${objectImg('calendar')}<strong>${day?short(day)+'没有事':filter==='mine'?'还没有自己记的事':'都清了'}</strong><p>${filter==='mine'&&!day?'在上面写一句就行，日期和时间会自动认出来。':'档案里快到期的、要付的，到时候会自己出现在这里。'}</p></div>`}
      ${later&&!showLater&&!day?`<button type="button" class="td-more" data-td-later>再往后还有 ${later.rows.length} 件，最近的是 ${short(later.rows[0].day)}的「${esc(later.rows[0].title)}」</button>`:''}
      ${list.snoozed.length?`<details class="td-fold"${showSnoozed?' open':''} data-td-snoozed><summary>推迟了 ${list.snoozed.length} 件</summary>${list.snoozed.map(row=>`<div class="td-past" data-td="${esc(row.id)}"><span>${esc(row.title)}</span><small>${short(row.until)}再提</small>${edit?'<button type="button" data-td-wake>现在就做</button>':''}</div>`).join('')}</details>`:''}
      ${list.done.length?`<section class="td-group td-finished"><h3>今天做完的<small>${list.done.length} 件</small></h3>${list.done.map(t=>`<div class="td-past" data-td-task="${esc(t.id)}"><span>${esc(t.title)}</span>${edit?'<button type="button" data-td-undo>还没做完</button>':''}</div>`).join('')}</section>`:''}
    </section>${side(state,data)}</div>`;
    if(focus){const input=root.querySelector('#todo-quick');input?.focus({preventScroll:true});input?.setSelectionRange(caret,caret);}
  }
  const find=id=>{const list=todoList(getState(),{skip,day});return [...list.groups.flatMap(g=>g.rows),...list.snoozed].find(r=>r.id===id);};
  async function save(input,message){
    try{await commitRecord(input);if(message)notify(message);return true;}
    catch(error){notify(error.message,'error');return false;}
  }
  async function leave(node){
    if(!node||calm())return;const height=node.offsetHeight;
    await node.animate([{height:height+'px',opacity:1},{height:height+'px',opacity:.35,offset:.45},{height:0,opacity:0,paddingBlock:0}],{duration:520,easing:'cubic-bezier(.4,0,.2,1)'}).finished.catch(()=>{});
  }
  root.addEventListener('click',async event=>{
    const at=s=>event.target.closest(s);let node;const card=at('[data-td]'),id=card?.dataset.td;
    if(node=at('[data-td-filter]')){filter=node.dataset.tdFilter;render();root.querySelector(`[data-td-filter="${filter}"]`)?.focus();return;}
    if(node=at('[data-td-day]')){const value=node.dataset.tdDay;day=day===value?'':value;render();onChange();return;}
    if(at('[data-td-later]')){showLater=true;render();return;}
    if(at('[data-td-close]')){editing='';render();return;}
    if(node=at('[data-td-remove]')){if(await save({recordType:'taskDelete',id:node.dataset.tdRemove},'删掉了')){editing='';render();}return;}
    if(node=at('[data-td-undo]')){const task=getState().tasks.find(t=>t.id===node.closest('[data-td-task]').dataset.tdTask);if(await save({recordType:'taskDone',id:task.id,day:financeDay(),done:false}))render();return;}
    if(!id)return;const row=find(id);if(!row)return;
    if(at('[data-td-tick]')){
      card.classList.add('is-done');card.querySelectorAll('button').forEach(b=>{b.disabled=true;});
      const ok=await save(row.task?{recordType:'taskDone',id:row.task.id,day:row.day}:{recordType:'eventMark',eventID:row.id,action:'seen'});
      if(!ok){render();return;}await leave(card);render();onChange();return;
    }
    if(at('[data-td-wake]')){if(await save({recordType:'eventMark',eventID:id,action:'clear'}))render();return;}
    if(at('[data-td-cancel-move]')){moving='';render();root.querySelector(`[data-td="${CSS.escape(id)}"] [data-td-move]`)?.focus({preventScroll:true});return;}
    if(at('[data-td-move]')){moving=id;render();root.querySelector(`[data-td="${CSS.escape(id)}"] .td-do button`)?.focus();return;}
    if(at('[data-td-rework]')||row.task&&at('[data-td-open]')){if(!canEdit())return;editing=row.task.id;render();root.querySelector('.td-edit input')?.focus();return;}
    if(node=at('[data-td-snooze]')){const pick=node.dataset.tdSnooze,today=financeDay();move(row,card,pick==='monday'?addFinanceDays(today,(8-new Date(today+'T12:00:00Z').getUTCDay())%7||7):addFinanceDays(today,Number(pick)));return;}
    if(at('[data-td-open]'))openSource(row.event);
  });
  async function move(row,card,until){
    const {task}=row,repeating=task?.repeat&&task.repeat!=='none';
    const ok=await save(task&&!repeating?{...task,recordType:'task',due:until}:{recordType:'eventMark',eventID:row.id,action:'snooze',until},`${dayName(until,financeDay())}再提`);
    if(!ok)return;moving='';await leave(card);render();onChange();
  }
  root.addEventListener('change',event=>{if(!event.target.matches('[data-td-date]')||!event.target.value)return;const card=event.target.closest('[data-td]'),row=find(card.dataset.td);if(row)move(row,card,event.target.value);});
  root.addEventListener('toggle',event=>{if(event.target.matches('[data-td-snoozed]'))showSnoozed=event.target.open;},true);
  root.addEventListener('input',event=>{
    if(event.target.id!=='todo-quick')return;typed=event.target.value;const form=event.target.closest('form'),row=typed.trim()?parseQuickTask(typed):null;
    form.querySelector('button').hidden=!typed.trim();form.querySelector('.td-chips').innerHTML=row?chips(row).map(t=>`<span>${esc(t)}</span>`).join(''):'';
  });
  root.addEventListener('submit',async event=>{
    const form=event.target;event.preventDefault();
    if(form.matches('[data-td-quick]')){
      const row=parseQuickTask(typed);if(!typed.trim())return;const id=crypto.randomUUID?.()||'task-'+Date.now().toString(36);
      if(!await save({recordType:'task',id,...row}))return;typed='';if(filter!=='all'&&filter!=='mine')filter='all';if(day&&row.due!==day)day='';if(row.due>addFinanceDays(financeDay(),7))showLater=true;
      render();onChange();root.querySelector('#todo-quick')?.focus();
      const added=root.querySelector(`[data-td^="${CSS.escape('task:'+id)}"]`);if(added){added.scrollIntoView({block:'nearest',behavior:calm()?'auto':'smooth'});if(!calm())added.animate([{opacity:0,transform:'translateY(-14px)'},{opacity:1,transform:'none'}],{duration:480,easing:'cubic-bezier(.16,1,.3,1)'});added.classList.add('is-new');}
      return;
    }
    if(form.matches('[data-td-edit]')){
      const task=getState().tasks.find(t=>t.id===form.dataset.tdEdit),field=form.elements;
      if(await save({...task,recordType:'task',title:field.title.value,note:field.note.value,due:field.due.value,time:field.time.value,repeat:field.repeat.value,important:field.important.checked},'改好了')){editing='';render();onChange();}
    }
  });
  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&(editing||moving)){event.stopPropagation();editing='';moving='';render();}});
  return {render,busy:()=>Boolean(editing||moving||typed),focusDay:value=>{day=value;},getDay:()=>day,reset(){filter='all';day='';editing='';moving='';typed='';showLater=false;}};
}
