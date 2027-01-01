import {phonePayments} from './phone-payments.js?v=20270101.12';
import {renewalButton} from './renewal-check.js?v=20270101.12';
import {isPhoneBill,phoneBillName} from './billing-sources.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';
import { calm, installSwipe } from './motion.js?v=20270101.12';
import { digitalSnapshot, membershipMonthlyCost } from './digital-model.js?v=20270101.12';
import { calendarDate } from './calendar.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { PHONE_KINDS, PHONE_STATUS } from './life-model.js?v=20270101.12';
import { esc } from './life.js?v=20270101.12';
import { nativeAmount } from './record-options.js?v=20270101.12';
import { presetAttrs, starterHTML } from './record-scenes.js?v=20270101.12';
import { inferCarrier } from './phone-carrier.js?v=20270101.12';
import { PHONE_PERIODS,phoneCountry,phoneCity,phonePrice,phonePlanID,phonePlanRows,phoneIsUsable,phoneSubscriptionPrice,planRole } from './phone-plans.js?v=20270101.12';

const filters=[['all','全部'],['active','在用'],['idle','闲置'],['attention','待处理'],['missing','待补充'],['inactive','已停用']];
const inactive=new Set(['expired','unpaid','sold','retired']);
const ended=new Set(['sold','retired']);
const statusOrder={active:0,idle:1,unpaid:2,expired:3,sold:4,retired:5};
const dateValue=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?Date.parse(value):NaN;
export const phoneRegionName=phoneCountry;
export function phoneFee(row){
  const {amount,cycle,currency}=phonePrice(row);
  return amount>0?nativeAmount(amount,currency)+' / '+(PHONE_PERIODS[cycle]||'期'):'';
}

function phoneDeadline(row,today){
  const date=String(row.expiresAt||'').slice(0,10);
  const days=(dateValue(date)-dateValue(today))/86400000;
  if(!Number.isFinite(days))return {text:'',attention:false};
  if(ended.has(row.status))return {text:`原到期日 ${date}`,attention:false};
  if(days<0)return {text:`${date} 已到期`,attention:true};
  if(days===0)return {text:'今天到期',attention:true};
  if(days<=30)return {text:`${days} 天后到期`,attention:true};
  return {text:`${date} 到期`,attention:false};
}

function phoneMatches(row,plan,query){
  if(!query)return true;
  const carrier=row.carrier||inferCarrier(row.number,phoneCountry(row));
  const text=[row.number,row.title,carrier,phoneCountry(row),phoneCity(row),row.notes,row.iccid,PHONE_KINDS[row.kind],plan?.title,plan?.carrier,plan&&planRole(row,plan)].join(' ').normalize('NFKC').toLowerCase();
  if(text.includes(query))return true;
  const digits=query.replace(/\D/g,'');
  return Boolean(digits&&/^[+\d()\s.-]+$/.test(query)&&String(row.number||'').replace(/\D/g,'').includes(digits));
}

const joined=parts=>parts.filter(Boolean).join(' · ');
const monthsPerCycle={monthly:1,quarterly:3,yearly:12};


function billingSummary(independent,plans,subscriptions){
  const charges=[];
  const totals=new Map();
  function include(row,title,context,number,subscription){
    const {amount,cycle,currency}=phonePrice(row),months=monthsPerCycle[cycle];
    if(!(amount>0)||!months)return;
    const monthly=subscription?membershipMonthlyCost(subscription):amount/months;
    totals.set(currency,(totals.get(currency)||0)+monthly);
    charges.push({title,context,number,linked:Boolean(subscription),fee:phoneFee(row),currency,monthly});
  }
  for(const p of plans)include(p,phoneBillName(p,'phonePlan'),'共享套餐 · '+p.members.length+' 个号码');
  for(const row of independent)include(row,'',joined(['独立计费',row.carrier]),row);
  for(const {sub,row,price} of subscriptions)include(price,'','关联订阅 · 已计入订阅预算',row,sub.member);
  return {charges,totals:[...totals].sort(([a],[b])=>Number(b==='CNY')-Number(a==='CNY')||a.localeCompare(b))};
}
// Display-only estimates. A shared plan is one charge, regardless of member count.
// A past billing date is still awaiting review. Never infer that it was paid.
export function phoneSnapshot(state,today=calendarDate(),report=digitalSnapshot(state,today)){
  const subscriptions=new Map(report.subscriptions.filter(s=>s.member).map(s=>[s.member.id,s]));
  const linked=new Map(),payments=phonePayments(state,today);
  const plans=phonePlanRows(state),planByID=new Map(plans.map(p=>[p.id,p]));
  const groups=new Map(),schedule=[];
  for(const plan of plans)plan.bill=payments.plan(plan);
  function add(kind,target,id,date,label,amount='',bill=null){
    const days=(dateValue(date)-dateValue(today))/86400000;
    if(date&&(!Number.isFinite(days)||days>30))return;
    schedule.push({kind,target,id,date,label,amount,days,urgent:!date||days<=0,
      ...(bill?.period?{billingID:bill.subject.id,review:Boolean(bill.period.period?.candidates.length)}:{})});
  }
  const records=(state.phones||[]).map(row=>{
    const deadline=phoneDeadline(row,today),country=phoneCountry(row);
    if(!groups.has(country))groups.set(country,[]);
    groups.get(country).push(row);
    const label=shortName(row);
    if(row.status==='unpaid')add('欠费','number',row.id,'',label);
    if(deadline.attention||row.status==='expired')add('到期','number',row.id,row.status==='expired'&&!deadline.attention?'':row.expiresAt?.slice(0,10)||'',label);
    const plan=planByID.get(phonePlanID(row));
    const bill=payments.line(row);
    const sub=bill?.subject&&!isPhoneBill(bill.subject)?subscriptions.get(bill.subject.id):null;
    const price=plan&&sub?{billingAmount:sub.member.price,billingCycle:sub.member.billingCycle,billingCurrency:'CNY'}:phoneSubscriptionPrice(row,sub?.member);
    const mismatch=Boolean(bill?.conflict||price&&phoneFee(plan||row)&&phoneFee(price)&&phoneFee(plan||row)!==phoneFee(price));
    if(price&&sub.active&&phoneIsUsable(row)&&!linked.has(sub.member.id))linked.set(sub.member.id,{sub,row,price,bill});
    const missing=phoneIsUsable(row)&&!sub&&phonePrice(plan||row).amount<=0;
    return {row,plan,sub,bill,price,mismatch,missing,region:country,deadline,attention:['unpaid','expired'].includes(row.status)||deadline.attention||mismatch||
      Boolean(bill?.due&&phoneIsUsable(row)&&(!plan||row.id===(plan.mainNumberID||plan.members.find(phoneIsUsable)?.id)))};
  });
  const independent=records.filter(({row,plan,sub,bill})=>phoneIsUsable(row)&&!plan&&!sub&&!bill?.conflict).map(r=>r.row);
  const billedPlans=plans.filter(p=>p.members.some(phoneIsUsable)&&!p.bill?.row.alias&&!p.bill?.conflict);
  for(const row of [...billedPlans,...independent]){
    if(!row.nextBillingDate)continue;
    const {amount,currency}=phonePrice(row),bill=row.members?row.bill:payments.line(row);
    add('付款',row.members?'plan':'number',row.id,bill?.period?.focus||row.nextBillingDate.slice(0,10),
      row.members?phoneBillName(row,'phonePlan'):shortName(row),amount>0?nativeAmount(amount,currency):'',bill);
  }
  for(const {sub,row,price,bill} of linked.values()){
    const date=bill?.period?.focus||sub.date||row.nextBillingDate,expiry=!bill?.period&&sub.date&&sub.dateLabel==='有效期至';
    if(date&&(!expiry||date!==row.expiresAt))add(expiry?'到期':'续费','number',row.id,date,shortName(row),
      sub.price>0&&!expiry?nativeAmount(price.billingAmount):'',expiry?null:bill);
  }
  schedule.sort((a,b)=>a.date.localeCompare(b.date)||a.label.localeCompare(b.label,'zh'));
  return {records,groups,plans,payments,billing:billingSummary(independent,billedPlans,linked.values()),schedule,
    missing:records.filter(r=>r.missing).length,mismatches:records.filter(r=>r.mismatch).length,
    active:records.filter(r=>r.row.status==='active').length,attention:records.filter(r=>r.attention).length};
}
function shortName(row){
  const suffix=String(row.number||'').replace(/\D/g,'').slice(-4);
  return joined([row.carrier||'号码',suffix&&'尾号 '+suffix]);
}
function displayNumber(row,mask){
  return mask?'•••• '+String(row.number||'').replace(/\D/g,'').slice(-4):row.number;
}
function datesHTML(entries,full=false){
  return entries.map(item=>{
    const {days,kind,amount,date}=item;
    const kindLabel=({付款:say('付款','Due'),到期:say('到期','Expiry'),续费:say('续费','Renew'),欠费:say('欠费','Past due')})[kind]||kind;
    const when=!date?'待处理':days<0?(kind==='付款'||kind==='续费'?'待核对':'已到期'):days===0?'今天':days===1?'明天':date.slice(5).replace('-','/');
    return `<button type="button" class="sim-event" ${item.billingID?`data-renewal-check="${esc(item.billingID)}" data-renewal-day="${esc(date)}"`:`data-phone-target="${item.target}" data-phone-id="${esc(item.id)}"`}>
      <span class="sim-when${item.urgent?' urgent':''}" title="${esc(date)}">${when}</span><span>${esc(item.label)}${full&&date?`<small>${esc(date)}</small>`:''}</span><b>${item.review?say('核对流水','Review'):kindLabel}${amount&&!item.review?' '+esc(amount):''}</b>${uiIcon('chevron')}</button>`;
  }).join('');
}
const dialogHeader=(id,title)=>`<header><h2 id="${id}">${title}</h2><form method="dialog"><button type="submit" aria-label="关闭${title}">关闭</button></form></header>`;

// Only the visible stack is drawn. Its order follows the filtered directory;
// navigating the stack never needs another copy of a number or SIM identifier.
const contacts=`<i class="sim-contacts" aria-hidden="true">
  <svg viewBox="0 0 66 52" fill="none" preserveAspectRatio="none">
    <path d="M21 0v10l7 7h10l7-7V0M0 13h16l6 6v14l-6 6H0M66 13H50l-6 6v14l6 6h16M21 52V42l7-7h10l7 7v10M0 26h22m22 0h22M33 0v17m0 18v17M22 19l6-2m10 0 6 2M22 33l6 2m10 0 6-2" stroke="currentColor" stroke-width="1.35"/>
  </svg></i>`;
const signal=`<i class="sim-signal" aria-hidden="true"><i></i><i></i><i></i><i></i></i>`;
function stackMarkup(){
  return `<div class="sim-deck" data-depth role="group" aria-label="浏览卡片">
    <div class="sim-stage"></div>
    <div class="sim-pager"><button type="button" data-deck-step="-1" aria-label="上一张">${uiIcon('chevron')}</button>
      <span aria-live="polite" aria-atomic="true"></span><button type="button" data-deck-step="1" aria-label="下一张">${uiIcon('chevron')}</button></div>
  </div>`;
}

export function bindPhoneDeck(root,selected){
  const deck=root.querySelector('.sim-deck');
  if(!deck)return;
  const stage=deck.querySelector('.sim-stage'),pager=deck.querySelector('.sim-pager');
  const lines=[...root.querySelectorAll('[data-phone-row],[data-phone-plan-card]')];
  const n=lines.length;
  if(!n){deck.hidden=true;return;}
  const key=el=>el.dataset.phoneRow??el.dataset.phonePlanCard;
  let current=Math.max(0,lines.findIndex(row=>key(row)===selected));
  const wrap=i=>(i+n)%n;
  const faces=new Map();
  const draw=()=>{
    const chosen=lines[current];
    deck.dataset.current=key(chosen);
    const positions=n===1?[0]:n===2?[0,1]:[-1,0,1];
    const indices=new Set(positions.map(side=>wrap(current+side)));
    for(const [index,btn] of faces)if(!indices.has(index)){btn.remove();faces.delete(index);}
    for(const side of positions){
      const index=wrap(current+side),item=lines[index];
      const {deckCarrier:carrier,deckCode:code,deckType:type}=item.dataset;
      let btn=faces.get(index);
      if(!btn){
        btn=document.createElement('button');
        btn.type='button';btn.className='sim-object';
        btn.dataset.finish=index===0?'carbon':n===2?'ember':index===n-1?'silver':['carbon','ember','silver'][index%3];
        btn.innerHTML=`<span class="sim-plate" aria-hidden="true"><span class="sim-surface">
          <span class="sim-stamp">${signal}${esc(type)}</span>${contacts}
          <span class="sim-brand">${esc(carrier)}</span><bdi>${esc(code)}</bdi></span></span>`;
        btn.addEventListener('click',()=>{
          if(index!==current){current=index;draw();return;}
          const details=item.closest('details');
          if(details)details.open=true;
          item.focus({preventScroll:true});
          item.scrollIntoView({block:'center',behavior:calm()?'instant':'smooth'});
        });
        faces.set(index,btn);stage.append(btn);
      }
      btn.dataset.side=String(side);
      btn.tabIndex=side? -1:0;
      btn.setAttribute('aria-label',(side?'切换至':'定位到')+joined([carrier,code]));
      btn.title=side?'切换卡片':'在下方查看';
    }
    const label=joined([chosen.dataset.deckCarrier,chosen.dataset.deckCode]);
    pager.querySelector('span').textContent=`${current+1} / ${n}`;
    pager.querySelector('span').setAttribute('aria-label',`第 ${current+1} 张，共 ${n} 张，${label}`);
    pager.hidden=n<2;
    stage.dataset.size=String(positions.length);
  };
  function step(delta){
    const focus=stage.contains(document.activeElement);
    current=wrap(current+delta);draw();
    if(focus)faces.get(current)?.focus({preventScroll:true});
  }
  if(n>1){
    installSwipe(stage,step);
    for(const btn of pager.querySelectorAll('button'))btn.onclick=()=>step(Number(btn.dataset.deckStep));
    deck.onkeydown=event=>{
      if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();step(event.key==='ArrowLeft'?-1:1);
    };
  }
  draw();
}

function overview({records,groups,billing,schedule,active,attention,missing,mismatches,payments},mask){
  const ytd=payments.totals.map(([code,value])=>nativeAmount(value,code));
  const {charges,totals}=billing;
  const amounts=totals.map(([currency,sum])=>nativeAmount(sum,currency));
  const sums=totals.map(([currency,sum])=>`<span>${esc(currency)}<b>${esc(nativeAmount(sum,currency))}</b>年估算 ${esc(nativeAmount(sum*12,currency))}</span>`).join('');
  const annual=totals.map(([currency,sum])=>nativeAmount(sum*12,currency)).join(' · ');
  const issueCount=records.filter(r=>r.attention&&!r.bill?.due||r.mismatch).length;
  const openIssues=issueCount?`<button type="button" class="sim-task" data-phone-attention><i></i>${mismatches===issueCount?'费用不一致':'待处理号码'}<b>${issueCount}</b>${uiIcon('chevron')}</button>`:'';
  const openMissing=missing?`<button type="button" class="sim-task" data-phone-missing><i></i>费用待补充<b>${missing}</b>${uiIcon('chevron')}</button>`:'';
  return `<section class="phone-overview" aria-label="号码概览">
    <div class="sim-summary">
      <button class="sim-spend" type="button" title="查看每月与全年费用明细" data-phone-fees aria-haspopup="dialog">
        <span>月均通信费 ${uiIcon('chevron')}</span>
        <strong>${esc(amounts[0]||'待补充')}</strong>
        ${amounts.length>1?`<b>${esc(amounts.slice(1,3).join(' · '))}${amounts.length>3?' 等':''}</b>`:''}
        <small>${amounts.length>1?'各币种明细与年估算':annual?'全年预估 '+esc(annual):'查看费用明细'}</small>
      </button>
      ${payments.journal.length?`<button type="button" class="ph-history-trigger" data-phone-history title="${say('只统计已关联的缴费与退款','Linked payments and refunds only')}" aria-haspopup="dialog">
        <span>${ytd.length?say('本年实付','Linked YTD'):say('历史缴费','Past bills')}</span>
        <strong>${ytd.length?esc(ytd[0])+(ytd.length>1?' +'+(ytd.length-1):''):payments.journal.length}</strong>${uiIcon('chevron')}</button>`:''}
      <div class="sim-counts"><span>在用 <b>${active}</b><small> / ${records.length}</small></span><span>地区 <b>${groups.size}</b></span></div>
    </div>
    ${stackMarkup()}
    <section class="sim-agenda"><header><h2>${schedule.length?'近期事项':'号码状态'}</h2>${schedule.length?`<button type="button" data-phone-schedule aria-haspopup="dialog">查看全部 ${schedule.length} ${uiIcon('chevron')}</button>`:''}</header>
      ${datesHTML(schedule.slice(0,2))}
      ${openIssues}${openMissing}
      ${!schedule.length?'<p>未来 30 天暂无付款或到期安排</p>':''}
    </section>
  </section>
  <dialog class="sim-dialog ph-actual-dialog" aria-labelledby="phone-actual-title"></dialog>
  <dialog class="sim-dialog sim-schedule" aria-labelledby="phone-schedule-title">${dialogHeader('phone-schedule-title','近期事项')}
    <p>近 30 天的缴费与到期安排。点选缴费可直接核对账本。</p>
    ${datesHTML(schedule,true)}</dialog>
  <dialog class="sim-dialog ph-fee-dialog" aria-labelledby="phone-fee-title">${dialogHeader('phone-fee-title','通信费用明细')}
  ${charges.length?`<div class="ph-fee-totals">${sums}</div><p>按在用和闲置号码的周期费用折算，按币种分列。共享套餐整组计一次，单次付款除外。${charges.some(r=>r.linked)?'关联话费已包含在订阅预算中，请勿相加。':''}实际支出以账本为准。</p>${mismatches?`<p class="sim-diff">${mismatches} 个号码与订阅的费用不同，可在「待处理」中核对。</p>`:''}${missing?`<p>另有 ${missing} 个号码未填费用，未计入估算。</p>`:''}
    <ul>${charges.map(r=>`<li><div><b>${esc(r.number?displayNumber(r.number,mask):r.title)}</b><small>${esc(r.context)}</small></div><div><b>${esc(nativeAmount(r.monthly,r.currency))} / 月</b><small>${esc(r.fee)}</small></div></li>`).join('')}</ul>`:'<p>为在用或闲置号码、关联套餐登记周期费用后，可在这里核对。</p>'}</dialog>`;
}
function paymentAction(bill,wide=false){
  if(!bill)return '';
  if(bill.conflict)return `<small class="sim-diff">${say('核对订阅绑定','Check subscription link')}</small>`;
  const {subject,period,last,day,due}=bill;
  if(!day)return '';
  const evidence=period?.period?.candidates||[];
  const label=due?(evidence.length?say('核对流水','Review receipt'):say('核对缴费','Review bill')):
    last?say('缴费记录','Payments'):say('缴费设置','Billing settings');
  const actual=evidence.length===1?evidence[0]:!due?last:null;
  const detail=actual?nativeAmount(actual.net,actual.account.currency):'';
  const hint=due?period.focus:last?last.actual:period?.first;
  const text=wide?`<span>${esc(hint)} · ${evidence.length?say('找到付款记录','Payment found'):
    last&&!due?say('最近实付','Last payment'):subject.receiptMatching==='exact'?say('自动关联已开启','Auto-match on'):say('手动核对','Manual review')} ${esc(detail)}</span><b>${label}</b>`:
    `<span>${label}${detail?' '+esc(detail):''}</span>`;
  return renewalButton(subject.id,day,text+uiIcon('chevron'),'ph-bill'+(wide?' ph-bill-wide':'')+(due?' is-due':''));
}
function phoneRowHTML({row,plan,bill,deadline,attention,sub,price,mismatch},writable,mask){
  const number=displayNumber(row,mask);
  const label=row.title&&row.title!==row.number&&(!mask||!/[0-9]{4}/.test(row.title))?row.title:'';
  const carrier=row.carrier||inferCarrier(row.number,phoneCountry(row));
  const iccid=mask?'':String(row.iccid||'');
  const fee=phoneFee(row);
  let charge='<span class="ph-muted">费用待补</span>';
  if(plan){
    charge=`<button type="button" class="ph-plan-link" data-phone-view-plan="${esc(plan.id)}"><span>${esc(mask?phoneBillName(plan,'phonePlan'):plan.title)}</span>${uiIcon('chevron')}</button><small>${esc(joined([planRole(row,plan),price?'关联订阅 '+phoneFee(price):phoneFee(plan)&&'全组 '+phoneFee(plan)]))}</small>`;
  }else if(sub){
    const label=price&&phoneFee(price)?phoneFee(price):'含在会员内';
    const detail=joined([sub.active?'关联订阅':'订阅已停用',mismatch?'号码档案 '+fee:'']);
    charge=writable?`<button type="button" class="ph-plan-link" data-edit-record="${esc(sub.member.id)}" data-record-type="membership">${esc(label)} ${uiIcon('chevron')}</button>`:`<strong>${esc(label)}</strong>`;
    charge+=`<small class="${mismatch?'sim-diff':''}">${esc(detail)}</small>`;
  }
  else if(fee||row.nextBillingDate)charge=`<strong>${esc(fee||'费用待补')}</strong>${row.nextBillingDate?`<small>${esc(row.nextBillingDate)} ${say('付款','Due')}</small>`:''}`;
  return `<div class="phone-row${attention?' is-attention':''}" tabindex="-1" data-phone-row="${esc(row.id)}"
    data-deck-carrier="${esc(carrier||'手机号码')}" data-deck-code="${esc(displayNumber(row,true))}" data-deck-type="${row.kind==='esim'?'eSIM':row.kind==='virtual'?'虚拟卡':'SIM'}">
    <div class="phone-main"><span class="phone-sim" data-sim-kind="${esc(row.kind||'physical')}">${row.kind==='physical'||!row.kind?contacts:uiIcon(row.kind==='esim'?'wifi':'cloud')}</span>
    <div><button class="ph-copy" type="button" data-phone-copy="${esc(row.id)}" title="复制号码" aria-label="复制号码 ${esc(number)}"><bdi class="phone-number">${esc(number)}</bdi>${uiIcon('copy')}</button>
    ${label||phoneCity(row)?`<small class="phone-line-label">${esc(joined([label,phoneCity(row)]))}</small>`:''}</div></div>
    <div class="phone-plan"><strong>${esc(carrier||'运营商待补')}</strong><small>${esc(PHONE_KINDS[row.kind]||'实体卡')}${!row.carrier&&carrier?' · 号段推测':''}${iccid?` · <span class="phone-iccid" title="ICCID ${esc(iccid)}">尾号 ${esc(iccid.slice(-4))}</span>`:''}</small></div>
    <div class="phone-cost">${charge}${phoneIsUsable(row)&&(!plan||row.id===(plan.mainNumberID||plan.members.find(phoneIsUsable)?.id))?paymentAction(bill):''}</div>
    <div class="phone-status"><span class="phone-badge" data-phone-tone="${esc(row.status||'idle')}">${esc(PHONE_STATUS[row.status]||'状态待补')}</span>${deadline.text?`<small class="${deadline.attention?'is-due':''}" title="${esc(row.expiresAt)}">${esc(deadline.text)}</small>`:''}</div>
    ${writable?`<button type="button" class="phone-edit" aria-label="编辑号码 ${esc(number)}" data-life-edit="phone" data-life-id="${esc(row.id)}" title="编辑号码">${uiIcon('edit')}</button>`:''}
  </div>`;
}
function planCard(plan,writable,mask){
  const label=mask?phoneBillName(plan,'phonePlan'):plan.title;
  const linked=plan.bill?.row.alias&&plan.bill?.subject;
  const date=linked?linked.nextBillingDate:plan.nextBillingDate;
  const linkedFee=linked?phoneFee({billingAmount:linked.price,billingCycle:linked.billingCycle}):'';
  const fee=linkedFee||phoneFee(plan);
  const mismatch=linkedFee&&phoneFee(plan)&&linkedFee!==phoneFee(plan);
  const members=plan.members.slice().sort((a,b)=>Number(b.id===plan.mainNumberID)-Number(a.id===plan.mainNumberID));
  const included=[['流量',plan.dataAllowance],['通话',plan.voiceAllowance],['短信',plan.smsAllowance]].filter(([,value])=>value);
  const content=members.map(row=>{
    const body=`<bdi>${esc(displayNumber(row,mask))}</bdi><small>${planRole(row,plan)}</small>`;
    return writable?`<button type="button" data-life-edit="phone" data-life-id="${esc(row.id)}">${body}${uiIcon('chevron')}</button>`:`<span>${body}</span>`;
  }).join('');
  return `<article class="phone-plan-card" data-phone-plan-card="${esc(plan.id)}" tabindex="-1" data-deck-carrier="${esc(label)}" data-deck-type="套餐" data-deck-code="${esc(fee||'待补充')}">
    <header><span class="ph-plan-emblem">${signal}</span><div><small>${esc(plan.carrier||'运营商待补')}</small><h3>${esc(label)}</h3></div></header>
    <div class="ph-plan-price"><strong>${esc(fee||'费用待补')}</strong>${linked?`<small>${say('由订阅计费','Billed via subscription')} · ${esc(linked.name)}</small>`:date&&!plan.bill?.due?`<small>${say('下次付款','Next due')} ${esc(date)}</small>`:''}</div>
    ${mismatch?`<small class="sim-diff">${say('套餐原价','Plan price')} ${esc(phoneFee(plan))} · ${say('按订阅计算','Using subscription price')}</small>`:''}
    ${paymentAction(plan.bill,true)}
    ${included.length?`<dl>${included.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:''}
    ${plan.notes&&!mask?`<p class="phone-plan-notes">${esc(plan.notes)}</p>`:''}
    <div class="ph-members-label">绑定号码 <b>${members.length}</b></div><div class="phone-plan-members">${content||'<small>尚未绑定号码</small>'}</div>
    ${writable?`<footer><button type="button" class="ph-danger" data-phone-delete-plan="${esc(plan.id)}">删除套餐</button><button type="button" class="ph-manage" data-phone-edit-plan="${esc(plan.id)}">编辑套餐与绑定${uiIcon('chevron')}</button></footer>`:''}
  </article>`;
}
const tabsHTML=(tab,numbers,plans,mask)=>`<div class="sim-directory-bar">
  <nav class="sim-switch segmented" aria-label="手机号视图">${[['numbers','phone','号码目录',numbers],['plans','wifi','套餐管理',plans]].map(([id,icon,title,n])=>`<button type="button" data-phone-tab="${id}" aria-pressed="${tab===id}">${uiIcon(icon)}${title}<small>${n}</small></button>`).join('')}</nav>
  <button type="button" class="sim-mask" data-phone-mask aria-pressed="${mask}" aria-label="隐藏完整号码" title="${mask?'显示完整号码':'隐藏完整号码'}">${uiIcon('eye')}<span>${mask?'显示号码':'隐藏号码'}</span></button></div>`;
export function phonesHTML(state,filter='all',query='',{region='',city='',tab='numbers',collapsed=new Set(),today=calendarDate(),writable=true,mask=false}={}){
  const snapshot=phoneSnapshot(state,today);
  const {plans,records,groups}=snapshot;
  if(!records.length&&!plans.length&&tab==='numbers'&&writable)return tabsHTML(tab,0,0,mask)+starterHTML({tone:'sim',title:'添加第一张手机卡',note:'登记号码、运营商和每期费用。在这里查看月均通信费和近期付款、到期日。',
    heading:'手上有哪种卡',
    options:[['physical','实体卡','phone','插在手机或平板里的卡'],['esim','eSIM','chip','写进设备的电子卡'],['virtual','虚拟卡','globe','海外号码、接码或副号']].map(([kind,label,icon,hint])=>({icon,label,hint,attrs:presetAttrs('phone',{kind})}))});
  const regionList=[...groups].sort(([a,as],[b,bs])=>Number(b==='中国')-Number(a==='中国')||bs.length-as.length||a.localeCompare(b,'zh'));
  const summary=overview(snapshot,mask);
  const tabs=tabsHTML(tab,records.length,plans.length,mask);
  if(tab==='plans')return summary+tabs+`<section class="phone-plans-wrap">${writable?'<button type="button" class="primary-button phone-add" data-phone-new-plan data-primary-inline>新增套餐</button>':''}
    ${plans.length?`<div class="phone-plans">${plans.map(p=>planCard(p,writable,mask)).join('')}</div>`:'<div class="phone-empty"><h3>还没有手机套餐</h3><p>添加套餐后，可登记费用、流量和主副卡关系。</p></div>'}</section>`;
  const term=String(query||'').trim().normalize('NFKC').toLowerCase();
  const visible=new Map();
  let count=0;
  for(const r of records){
    if((region&&region!==r.region)||(city&&city!==phoneCity(r.row))||!phoneMatches(r.row,r.plan,term))continue;
    if(filter==='missing'&&!r.missing||filter==='attention'&&!r.attention||filter==='inactive'&&!inactive.has(r.row.status)||
      (filter==='active'||filter==='idle')&&r.row.status!==filter)continue;
    if(!visible.has(r.region))visible.set(r.region,[]);
    visible.get(r.region).push(r);
    count++;
  }
  const cities=[...new Set((groups.get(region)||[]).map(phoneCity).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));
  const cityFilter=cities.length?`<select id="phone-city-filter" aria-label="城市或省份"><option value="">全部城市</option>${cities.map(name=>`<option value="${esc(name)}" ${city===name?'selected':''}>${esc(name)}</option>`).join('')}</select>`:'';
  const toolbar=`${writable?'<button class="primary-button phone-add" type="button" data-life-add="phone" data-primary-inline>添加号码</button>':''}
    <div class="sim-controls"><div class="phone-tools"><label class="phone-search">${uiIcon('search')}<input type="search" data-life-search="phones" aria-label="搜索号码、标签或运营商" placeholder="搜索号码、运营商或套餐" value="${esc(query)}"></label>
    <div class="ph-location"><select id="phone-country-filter" aria-label="国家或地区"><option value="">全部国家或地区</option>${regionList.map(([name,rows])=>`<option value="${esc(name)}" ${name===region?'selected':''}>${esc(name)}（${rows.length}）</option>`).join('')}</select>${cityFilter}</div></div>
    <div class="sim-filters segmented" role="group" aria-label="号码状态">${filters.map(([key,label])=>`<button type="button" data-phone-filter="${key}" aria-pressed="${key===filter}">${label}</button>`).join('')}</div></div>`;
  const rows=regionList.filter(([name])=>visible.has(name)).map(([name])=>{
    const list=visible.get(name),open=term||filter!=='all'||region||!collapsed.has(name);
    list.sort((a,b)=>Number(b.attention)-Number(a.attention)||(statusOrder[a.row.status]??9)-(statusOrder[b.row.status]??9)||phoneCity(a.row).localeCompare(phoneCity(b.row),'zh')||String(a.row.number).localeCompare(String(b.row.number)));
    return `<section class="phone-group" data-phone-country="${esc(name)}"><details ${open?'open':''}><summary class="phone-group-head">${uiIcon('globe')}<strong>${esc(name)}</strong><small>${list.length} 个号码</small>${uiIcon('expand')}</summary>
      <div class="phone-list">${list.map(r=>phoneRowHTML(r,writable,mask)).join('')}</div></details></section>`;
  }).join('');
  return summary+tabs+`<section class="sim-book">${toolbar}${count?`<div class="phone-column-head" aria-hidden="true"><span>手机号码</span><span>运营商</span><span>费用与套餐</span><span>状态与有效期</span></div><div class="phone-groups">${rows}</div>`:
    `<div class="phone-empty">${uiIcon('search')}<h3>${records.length?'没有匹配的号码':'还没有手机号档案'}</h3>${records.length?'<button type="button" class="secondary-button" data-phone-reset>清除筛选</button>':''}</div>`}</section>`;
}

// Details are created only when requested. The overview never renders a
// second ledger or a separate action for each line of a shared payment.
export function openPhoneJournal(root,state){
  return openBillingJournal(root,phonePayments(state).journal,say('通信缴费记录','Phone payments'));
}
export function openBillingJournal(root,journal,title){
  const dialog=root.querySelector('.ph-actual-dialog');
  if(!dialog)return;
  const years=[...new Set(journal.map(r=>r.when.slice(0,4)))];
  if(!years.length)return;
  dialog.innerHTML=dialogHeader(dialog.getAttribute('aria-labelledby'),title)+
    `<label class="ph-year">${say('入账年份','Year posted')}
      <select>${years.map(year=>`<option>${esc(year)}</option>`).join('')}</select></label>
      <div class="ph-fee-totals" aria-live="polite"></div>
      <p>${say('只计入关联流水，退款按实际退回日抵扣。','Linked entries only. Refunds reduce the total on the date received.')}</p>
      <div class="ph-actual-lines"></div>
      <button type="button" data-ph-more>${say('显示更多','Show more')}</button>`;
  const filter=dialog.querySelector('select'),more=dialog.querySelector('[data-ph-more]');
  const list=dialog.querySelector('.ph-actual-lines');
  let offset=0,rows=[];
  function page(){
    const data=rows.slice(offset,offset+20);
    list.insertAdjacentHTML('beforeend',data.map(r=>`<button type="button" data-log-id="${esc(r.id)}">
      <span><strong translate="no">${esc(r.title)}</strong>
      <small>${esc(r.when)} · ${r.refund?say('退款','Refund'):say('实付','Paid')}</small></span>
      <b>${esc(nativeAmount(r.value,r.currency))}</b>${uiIcon('chevron')}</button>`).join(''));
    if(offset)list.children[offset]?.focus();
    offset+=data.length;more.hidden=offset>=rows.length;
  }
  function update(){
    rows=journal.filter(r=>r.when.startsWith(filter.value));
    const totals=new Map();
    for(const r of rows)totals.set(r.currency,(totals.get(r.currency)||0)+Math.round(r.value*100));
    dialog.querySelector('.ph-fee-totals').innerHTML=[...totals].map(([code,cents])=>
      `<span>${esc(code)} <b>${esc(nativeAmount(cents/100,code))}</b></span>`).join('');
    list.replaceChildren();offset=0;page();
  }
  more.onclick=page;filter.onchange=update;update();dialog.showModal();
}
