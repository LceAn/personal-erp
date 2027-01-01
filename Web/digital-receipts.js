import {renewalButton} from './renewal-check.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';
import { aiSpending } from './ai-spending.js?v=20270101.12';
import { softwareReceipts } from './software-receipts.js?v=20270101.12';
import { purchaseSnapshot, linkedProfile } from './purchase-links.js?v=20270101.12';
import { paymentReview } from './game-payments.js?v=20270101.12';
import { financeDay } from './recurrence.js?v=20270101.12';
import { formatMoney, refundAmount, spendingAmount } from './model.js?v=20270101.12';
import { paymentAccountLabel } from './record-options.js?v=20270101.12';
import { recordIntro } from './record-start.js?v=20270101.12';
import { recordCSV } from './record-tools.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { esc } from './life.js?v=20270101.12';

const kinds={membership:'会员与订阅',digital:'软件与授权',ai:'AI 服务',game:'游戏与内购'};
const symbols={membership:'ticket',digital:'chip',ai:'sparkles',game:'game',review:'info',other:'file'};
const perPage=16;
const fold=s=>String(s??'').normalize('NFKC').toLocaleLowerCase().trim();
const cents=n=>Math.round(n*100);
const money=n=>formatMoney(n/100);
const cache=new WeakMap();

// 只把原始付款计入一次。软件、游戏和 AI 报表是识别线索，档案标价和未来续费没有现金影响。
export function digitalReceipts(state,today=financeDay()){
  const saved=cache.get(state);
  if(saved?.today===today)return saved;
  const {byLog}=purchaseSnapshot(state);
  const ai=new Map(),software=new Map(),ambiguous=new Map();
  const game=new Map(),refunds=new Map(),accounts=new Map(),seen=new Set();
  for(const a of state.accounts||[])accounts.set(a.id,paymentAccountLabel(a));
  for(const service of aiSpending(state,today).all.groups){
    for(const row of service.rows)if(!row.refund)ai.set(row.id,service.service);
  }
  const hints=softwareReceipts(state);
  for(const item of hints.groups)for(const row of item.receipts)software.set(row.id,item.name);
  for(const row of hints.unresolved)ambiguous.set(row.id,'品名或分摊待核对');
  for(const row of paymentReview(state.games?state:{...state,games:[]},spendingAmount)){
    if(['linked','ready'].includes(row.group))game.set(row.log.id,row.title||row.platform);
    else if(row.group==='review')ambiguous.set(row.log.id,row.reason);
  }
  const plans=new Map((state.commitments||[]).map(p=>[p.id,p]));
  const members=new Map((state.memberships||[]).map(m=>[m.id,m]));
  const linked=new Map();
  for(const [list,kind] of [[state.memberships,'membership'],[state.digitalAssets,'digital']]){
    for(const row of list||[]){
      for(const id of new Set([...(row.sourceLogIDs||[]),row.sourceLogID])){
        if(id)linked.set(id,{kind,name:row.name||row.title});
      }
    }
  }
  for(const log of state.logs||[]){
    if(!log.id||seen.has(log.id)||log.kind!=='purchaseRefund'||!log.refundOfID||financeDay(log.occurredAt)>today)continue;
    seen.add(log.id);
    refunds.set(log.refundOfID,(refunds.get(log.refundOfID)||0)+cents(refundAmount(state,log)));
  }
  const rows=[],reviews=[],other=[];
  for(const log of state.logs||[]){
    const {id,kind,occurredAt,purchaseLink:manual,purchaseAutomation:auto}=log;
    if(!id||seen.has(id)||!occurredAt||!['expense','fixedAssetPurchase','commitmentTrigger'].includes(kind))continue;
    const plan=plans.get(log.commitmentID);
    if(kind==='commitmentTrigger'&&(['income','debtService'].includes(plan?.kind)||log.tags?.includes('debtService')))continue;
    const day=financeDay(occurredAt);
    if(!day||day>today)continue;
    const paid=cents(spendingAmount(state,log));
    if(!(paid>0))continue;
    seen.add(id);
    const refunded=Math.min(paid,refunds.get(id)||0);
    const group=byLog.get(id);
    const account=accounts.get(log.entries[0]?.accountID)||'';
    const details=[log.title,log.statementMemo,log.memo,log.counterparty,account].filter(Boolean).join(' ');
    const subscription=members.get(log.renewalReceipt?.memberID);
    const member=subscription||auto?.kind==='membership'&&members.get(auto.profileID);
    const profile=member?{kind:'membership',name:member.name}:linked.get(id);
    const row={id,day,time:new Date(occurredAt).getTime(),title:log.title||'未命名支出',account,paid,refunded,net:paid-refunded};
    const add=(list,type,name,source)=>{
      list.push({...row,type,name,source,group,search:fold([name,details,day].join(' '))});
    };
    // 自动建立会员档案时也有 purchaseLink，不能把它误标为手工选择。
    const inferred=auto&&auto.kind===manual?.kind&&auto.name===manual?.name;
    const composite=/等多件|合并支付|组合订单/.test(details);
    if(subscription){
      row.renewalReceipt=log.renewalReceipt;
      add(rows,ai.has(id)?'ai':'membership',subscription.name,say('订阅扣费','Subscription payment'));
    }else if(manual?.kind==='ignore'||group?.kind==='movie'){
      add(other,'other',row.title,manual?.kind==='ignore'?'已排除':'电影票');
    }else if(manual&&!inferred&&kinds[manual.kind]){
      add(rows,manual.kind,manual.name,'账单归类');
    }else if(composite&&(group||ai.has(id)||game.has(id)||ambiguous.has(id)||profile)){
      add(reviews,'review',row.title,'合并付款，需核对分摊');
    }else if(game.has(id)){
      add(rows,'game',game.get(id),'游戏账单');
    }else if(profile?.name){
      add(rows,ai.has(id)?'ai':profile.kind,ai.get(id)||profile.name,'档案关联');
    }else if(ambiguous.has(id)&&!ai.has(id)&&!software.has(id)&&!group){
      add(reviews,'review',row.title,ambiguous.get(id));
    }else if(ai.has(id)){
      add(rows,'ai',ai.get(id),'AI 开销');
    }else if(group){
      add(rows,group.kind,group.name,'账单识别');
    }else if(software.has(id)){
      add(rows,'digital',software.get(id),'软件识别');
    }else{
      add(other,'other',row.title,'未归类');
    }
  }
  for(const list of [rows,reviews,other])list.sort((a,b)=>b.time-a.time||a.id.localeCompare(b.id));
  const result={rows,reviews,other,today};
  cache.set(state,result);
  return result;
}

export function receiptSelection(report,options={}){
  const mode=['reviews','other'].includes(options.mode)?options.mode:'rows';
  const source=report[mode],year=String(options.year||''),type=mode==='rows'?options.type:'';
  const terms=fold(options.query).split(/\s+/).filter(Boolean);
  const years=[...new Set(source.map(item=>item.day.slice(0,4)))].sort().reverse();
  const filtered=source.filter(item=>(!year||item.day.startsWith(year))&&(!type||type===item.type)
    &&terms.every(term=>item.search.includes(term)));
  if(options.sort==='high')filtered.sort((a,b)=>b.net-a.net||b.time-a.time);
  if(options.sort==='old')filtered.reverse();
  const paid=filtered.reduce((n,r)=>n+r.paid,0);
  const refunded=filtered.reduce((n,r)=>n+r.refunded,0);
  return {mode,source,years,filtered,paid,refunded,net:paid-refunded};
}

export function receiptCSV(selection){
  const amount=n=>(n/100).toFixed(2);
  return recordCSV({
    columns:['支付日期','服务或商品','类型','原始标题','支付方式','原付（元）','已退（元）','净实付（元）','识别来源'],
    rows:selection.filtered,
    cell:r=>[r.day,r.name,kinds[r.type],r.title,r.account,amount(r.paid),amount(r.refunded),amount(r.net),r.source],
  });
}

function profileAction(state,row){
  if(!row.group||!row.net||row.type==='game')return '';
  const group=row.group;
  let type=group.kind==='membership'&&group.billing!=='perpetual'?'membership':'digitalAsset';
  let profile=linkedProfile(state,group,type);
  if(!profile&&group.kind==='membership'){
    const alternate=type==='membership'?'digitalAsset':'membership';
    profile=linkedProfile(state,group,alternate);
    if(profile)type=alternate;
  }
  return `<button class="link-button" type="button" data-purchase-profile="${type}" data-group-log="${esc(row.id)}">${profile?'打开档案':'补充档案'}</button>`;
}
const billLink='<a class="secondary-button" href="#settings?tab=integrations&amp;section=access">导入账单</a>';
const recordButton=`<button type="button" class="secondary-button" data-open-log>${uiIcon('plus')}记支出</button>`;
const lookup=`<button class="secondary-button" type="button" data-drc-mode="other">${uiIcon('search')}从账本补关联</button>`;
function renderList(state,report,selection,options,readOnly){
  const {mode,source,filtered,net,paid,refunded}=selection;
  const main=mode==='rows',canLookup=!readOnly&&report.other.length;
  if(!source.length){
    const empty=main?'从一笔真实付款开始':mode==='reviews'?'需要核对的账单已处理完':'没有其他消费可关联';
    const note=main?'导入账单或记录付款，会员、软件、AI 和游戏支出会按原始流水归集。':'返回实付明细查看归类后的流水。';
    return `<div class="rd-start drc-empty">${recordIntro('receipts',empty,note)}
      <div>${main?`${canLookup?lookup:''}${readOnly?'<a href="#logs" class="secondary-button">查看收支账本</a>':billLink+recordButton}
      ${report.reviews.length?`<button class="secondary-button" data-drc-mode="reviews">核对 ${report.reviews.length} 笔</button>`:''}`:
      '<button class="secondary-button" data-drc-mode="rows">返回实付明细</button>'}</div></div>`;
  }
  if(!filtered.length)return '<div class="drc-miss" role="status">没有匹配的付款<button class="link-button" type="button" data-drc-reset>清空筛选</button></div>';
  const pages=Math.ceil(filtered.length/perPage);
  const page=Math.min(pages,Math.max(1,Number(options.page)||1));
  const list=filtered.slice((page-1)*perPage,page*perPage);
  const result=main?`<div class="drc-sums" aria-live="polite">
    <span><small>筛选实付 · ${filtered.length} 笔</small><strong>${money(net)}</strong></span>
    <span><small>原付款</small><b>${money(paid)}</b></span>
    <span><small>关联退款</small><b>${money(refunded)}</b></span></div>`:
    `<p class="drc-notice">${mode==='other'?'选中原始支出调整归类，保留金额和付款账户。':'品名、归属或分摊不确定，核对前不计入实付。'} · ${filtered.length} 笔</p>`;
  return `${result}<ul class="drc-list">${list.map(r=>{
    const sub=[r.day,r.account].filter(Boolean).join(' · ');
    const title=r.name!==r.title?r.title:'';
    return `<li><button type="button" class="purchase-source drc-row" data-log-id="${esc(r.id)}">
      <span class="drc-icon">${uiIcon(symbols[r.type])}</span>
      <span class="drc-what"><strong>${esc(r.name)}</strong><small>${esc(sub)}</small>${title?`<small class="drc-original">${esc(title)}</small>`:''}</span>
      <span class="drc-source">${kinds[r.type]||''}<small>${esc(r.source)}</small></span>
      <span class="drc-pay"><b>${money(r.net)}</b>${r.refunded?`<small>已退 ${money(r.refunded)}</small>`:''}</span>
    </button>${r.renewalReceipt?`<div class="drc-actions">${renewalButton(r.renewalReceipt.memberID,r.renewalReceipt.day,say('扣费记录','Payments'))}</div>`:readOnly?'':`<div class="drc-actions">${main?profileAction(state,r):''}
      <button type="button" class="link-button" data-drc-edit="${esc(r.id)}">${main?'归类':'核对归类'}</button></div>`}</li>`;
  }).join('')}</ul>
  ${pages<=1?'':`<footer class="drc-pages"><button type="button" data-drc-page="${page-1}" ${page===1?'disabled':''}>上一页</button>
    <span>${page} / ${pages}</span><button type="button" data-drc-page="${page+1}" ${page===pages?'disabled':''}>下一页</button></footer>`}`;
}

export function receiptLocation(state,id){
  const report=digitalReceipts(state);
  for(const mode of ['rows','reviews','other']){
    const index=report[mode].findIndex(row=>row.id===id);
    if(index>=0)return {mode,page:1+Math.floor(index/perPage)};
  }
  return {};
}

export function receiptCenterHTML(state,options={},readOnly=false){
  const report=digitalReceipts(state);
  const data=receiptSelection(report,options);
  const {mode,source,years}=data;
  const pick=(key,label,entries)=>`<select data-drc-pick="${key}" aria-label="${label}">${entries.map(([v,text])=>
    `<option value="${v}"${options[key]===v?' selected':''}>${text}</option>`).join('')}</select>`;
  const tab=(key,title,count)=>`<button type="button" data-drc-mode="${key}" aria-pressed="${mode===key}">${title} <small>${count}</small></button>`;
  return `<section class="drc" data-drc data-mode="${mode}" aria-label="账单实付">
    ${report.rows.length||mode!=='rows'?`<header class="drc-head"><div>${tab('rows','实付明细',report.rows.length)}
      ${report.reviews.length||mode==='reviews'?tab('reviews','待核对',report.reviews.length):''}
      ${!readOnly&&(report.other.length||mode==='other')?`<button class="link-button" type="button" data-drc-mode="other" aria-pressed="${mode==='other'}">从账本补关联</button>`:''}</div>
      ${mode==='rows'?`<button type="button" class="secondary-button" data-drc-export ${!data.filtered.length?'disabled':''}>${uiIcon('file')}导出 CSV</button>`:''}</header>`:''}
    ${source.length?`<div class="drc-tools">
      <label>${uiIcon('search')}<input data-drc-search type="search" maxlength="96" value="${esc(options.query||'')}" placeholder="搜名称、商户、日期或账户" aria-label="搜索付款"></label>
      ${pick('year','支付年份',[['','全部年份'],...years.map(y=>[y,y+' 年'])])}
      ${mode==='rows'?pick('type','购买类型',[['','全部类型'],...Object.entries(kinds)]):''}
      ${pick('sort','金额或时间排序',[['','最近付款'],['old','最早付款'],['high','实付从高到低']])}
    </div>`:''}
    <div data-drc-result>${renderList(state,report,data,options,readOnly)}</div>
    ${mode==='rows'&&source.length?'<p class="drc-note">按原付款日期归集，扣除已关联退款。档案标价和待续费不计入。</p>':''}
  </section>`;
}

export function bindReceiptCenter(host,state,options,{readOnly,exportCSV,onEdit}){
  const root=host.querySelector('[data-drc]');
  if(!root)return;
  const report=digitalReceipts(state);
  function update(){
    const data=receiptSelection(report,options);
    root.querySelector('[data-drc-result]').innerHTML=renderList(state,report,data,options,readOnly);
    const download=root.querySelector('[data-drc-export]');
    if(download)download.disabled=!data.filtered.length;
  }
  function refresh(mode){
    Object.assign(options,{mode,query:'',sort:'',year:'',type:'',page:1});
    root.outerHTML=receiptCenterHTML(state,options,readOnly);
    bindReceiptCenter(host,state,options,{readOnly,exportCSV,onEdit});
    host.querySelector('[data-drc-search]')?.focus({preventScroll:true});
  }
  root.addEventListener('input',event=>{
    if(!event.target.matches('[data-drc-search]'))return;
    options.query=event.target.value;options.page=1;update();
  });
  root.addEventListener('change',event=>{
    const key=event.target.dataset.drcPick;
    if(!['year','sort','type'].includes(key))return;
    options[key]=event.target.value;options.page=1;update();
  });
  root.addEventListener('click',event=>{
    const btn=event.target.closest('button');
    if(!btn)return;
    if(btn.hasAttribute('data-drc-reset'))return refresh(root.dataset.mode);
    if(btn.dataset.drcMode)return refresh(btn.dataset.drcMode);
    if(btn.dataset.drcPage){
      options.page=Number(btn.dataset.drcPage);update();
      root.scrollIntoView({block:'start'});root.querySelector('.drc-row')?.focus({preventScroll:true});return;
    }
    if(btn.hasAttribute('data-drc-export')&&!btn.disabled)exportCSV(receiptCSV(receiptSelection(report,options)));
    if(btn.dataset.drcEdit&&!readOnly)onEdit(btn.dataset.drcEdit);
  });
}
