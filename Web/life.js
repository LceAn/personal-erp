import {workspaceHash} from './workspace.js?v=20270101.12';
import {ticketBanner} from './trip-check.js?v=20270101.12';
import {tripLedger,tripLedgerIndex} from './trip-ledger.js?v=20270101.12';
import {billingJournal} from './billing-journal.js?v=20270101.12';
import {localText as policyText} from './locale.js?v=20270101.12';
import {addFinanceDays,financeDay} from './recurrence.js?v=20270101.12';
import {billingAccount,currencyCode,policyKey,isPolicyBill} from './billing-sources.js?v=20270101.12';
import {paymentAccountLabel} from './record-options.js?v=20270101.12';
import {boardHTML} from './travel-board.js?v=20270101.12';
import {loanCardHTML} from './loan-view.js?v=20270101.12';
import {travelArt} from './travel-art.js?v=20270101.12';
import {sortTickets,ticketHTML} from './tickets.js?v=20270101.12';
import {LIFE_FIELDS} from './life-fields.js?v=20270101.12';
import {editorGroups,EDIT_SECTIONS} from './record-editor.js?v=20270101.12';
export {LIFE_FIELDS};
import {phonePlanRows, phonePlanID, phonePrice, phoneSubscriptionPrice} from './phone-plans.js?v=20270101.12';
import {recordSelection,recordToolbar,VISION_KINDS,VISION_PRIORITY} from './record-tools.js?v=20270101.12';
import { nativeAmount } from "./record-options.js?v=20270101.12";
import {tripAdviceHTML} from './attention.js?v=20270101.12';
import { summarizeLogs, incomeYearSummary, formatMoney, formatCompact, currentBalance, logDisplayAmount, rateFor } from './model.js?v=20270101.12';
import { calendarDate } from './calendar.js?v=20270101.12';
import {BOOK_STATES, MOVIE_STATES, TRIP_STATES, VISION_STATES, POLICY_TYPES, POLICY_STATUS, POLICY_CYCLES, HOLDING_TYPES, HEALTH_TYPES, LOAN_TYPES, PET_COST_TYPES, DONATION_CAUSES, MEDICATION_STATES, MEDICATION_TYPES, MEDICATION_FORMS, MEDICATION_FREQUENCIES, MEDICATION_UNITS, MEDICATION_LOW_STOCK_DAYS, MEDICATION_EXPIRY_SOON_DAYS, insuranceCoverageMatrix, hasPremiumDue, medicationStockDays, networkSiteNames, networkParentCandidates, networkLocation} from './life-model.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import {posterVersion} from './movie-library.js?v=20270101.12';
export {moviesHTML,movieMetricsHTML,bumpPosterVersion} from './movie-library.js?v=20270101.12';
import { bookshelfHTML } from './bookshelf.js?v=20270101.12';
import { daysBetween, addDays, ageLabel, allocationBlocksHTML, blisterHTML, coverGridHTML, docCardHTML, elapsedMonths, gainBarHTML, heroHTML, horizonHTML, monthOffset, monthWallHTML, nudgeHTML, petLifelineHTML, petTagHTML, premiumStripHTML, presetAttrs, receiptHTML, shareBarHTML, spanLabel, sproutsHTML, starterHTML, tagHTML, validityRailHTML, wallColumns, yearBarsHTML } from './record-scenes.js?v=20270101.12';
import { travelCoverage } from './geo-places.js?v=20270101.12';
import { formatTravelStops, travelRoute } from './travel-route.js?v=20270101.12';
import {VEHICLE_PLATE_STYLES} from './vehicle-plates.js?v=20270101.12';
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={book:'书籍',movie:'电影',trip:'旅行',vision:'愿景'};
const states={book:BOOK_STATES,movie:MOVIE_STATES,trip:TRIP_STATES,vision:VISION_STATES};
export function networkParentOptions(state, id, location, parentID, includeOther=false) {
  const candidates=networkParentCandidates(state,id);
  const selected=(state.networkDevices||[]).find(row=>row.id===parentID);
  const option=(row)=>`<option value="${esc(row.id)}"${row.id===parentID?' selected':''}>${esc(row.title)}（${esc(networkLocation(row))}）</option>`;
  const groups=new Map();
  for (const row of candidates) {
    const area=networkLocation(row);
    if (area!==location && !includeOther) continue;
    if (!groups.has(area)) groups.set(area,[]);
    groups.get(area).push(row);
  }
  const group=(name)=>`<optgroup label="${name===location?'本区 · ':'跨区 · '}${esc(name)}">${groups.get(name).map(option).join('')}</optgroup>`;
  const legacy=parentID && !candidates.some(row=>row.id===parentID) ? `<option value="${esc(parentID)}" selected>${esc(selected?.title||'原上级未找到')}（当前上级，需核对）</option>`:'';
  return '<option value="">无上级（顶层设备）</option>'+legacy+[...groups.keys()].sort((a,b)=>a===b?0:a===location?-1:b===location?1:a.localeCompare(b,'zh')).map(group).join('');
}

import {documentFormHTML} from './document-editor.js?v=20270101.12';
export function lifeFormHTML(type,item={},state={}) {
 if(type==='document')return documentFormHTML(item);
 // 动态选项：贷款账户、车辆与宠物选择器需要当前账本；旧调用不传 state 时退化为文本输入。
 const dynamic={account:(state.accounts||[]).filter(a=>a.kind==='liability'&&!(state.loans||[]).some(loan=>loan.id!==item.id&&loan.accountID===a.id))
   .map(a=>[a.id,`${a.name}（余额 ${nativeAmount(Math.max(0,currentBalance(state,a.id)),a.currency)}）`]),vehicle:(state.vehicles||[]).map(v=>[v.id,v.title]),pet:(state.pets||[]).map(v=>[v.id,v.title])};
 const siteNames=type==='networkDevice'?networkSiteNames(state):[];
 const location=item.location?.trim() || (type==='networkDevice' && item.id?networkLocation(item):siteNames.length===1?siteNames[0]:'');
 if (location && !siteNames.includes(location)) siteNames.push(location);
 const currentParent=type==='networkDevice' && (state.networkDevices||[]).find(row=>row.id===item.parentID);
 const crossArea=Boolean(currentParent && networkLocation(currentParent)!==location);
 if(type==='phone'||type==='phonePlan'){
   const price=phonePrice(item);
   item={...item,planID:phonePlanID(item),billingAmount:price.amount||'',billingCurrency:price.currency,billingCycle:price.cycle};
 }
 const renderField=([key,label,kind])=>{
  if(key==='routeStops'&&item.id)return '';
  let value=item[key]??(key==='travelers'?1:key==='travelMode'?'unknown':'');
  if(type==='networkDevice'&&key==='status'&&!value)value='unknown';
  if(key==='plateStyle'&&!Object.hasOwn(VEHICLE_PLATE_STYLES,value))value='auto';
  if(type==='phone'&&key==='title'&&value===item.number)value='';
  if(key==='status'&&value==='archived')value=item.archivedFrom||Object.keys(states[type])[0];
  const attrs=`name="${key}" id="life-${key}"`;
  if(kind==='phoneMember'){
    const eligible=(state.memberships||[]).filter(m=>phoneSubscriptionPrice({...item,membershipID:m.id},m));
    if(!value&&!eligible.length)return '';
    const invalid=value&&!eligible.some(m=>m.id===value);
    return `<label class="span-two">${label}<select ${attrs}><option value="">独立核对话费</option>
      ${invalid?`<option selected value="${esc(value)}">原订阅与号码不符，请核对</option>`:''}
      ${eligible.map(m=>`<option value="${esc(m.id)}" ${m.id===value?'selected':''}>${esc(m.name)}</option>`).join('')}</select></label>`;
  }
  if(kind==='billPayer'){
    const eligible=(state.accounts||[]).filter(billingAccount);
    const missing=value&&!eligible.some(a=>a.id===value);
    return `<label class="span-two">${label}<select ${attrs}><option value="">扣费时核对</option>
      ${missing?`<option selected value="${esc(value)}">原账户不可用</option>`:''}
      ${eligible.map(a=>`<option value="${esc(a.id)}" ${a.id===value?'selected':''}>${esc(paymentAccountLabel(a))} · ${esc(currencyCode(a.currency))}</option>`).join('')}
      </select><small class="ph-rule-note">填写付款日期后可在日历核对。自动关联需单独开启。</small></label>`;
  }
  if(kind==='check'){
    const caption=key==='travelConditionsConfirmed'?'已核对本次行程符合权益的额外条件（如支付卡、票种、身份）':label;
    return `<label class="life-check span-two"><input ${attrs} type="checkbox" value="true" ${value===true||value==='true'?'checked':''} /><span>${esc(caption)}</span></label>`;
  }
  const field=typeof kind==='object'?`<select ${attrs}>${Object.entries(kind).filter(([v])=>v!=='archived').map(([v,l])=>`<option value="${v}" ${String(value)===v?'selected':''}>${l}</option>`).join('')}</select>`
   :kind==='site'?(siteNames.length?`<select ${attrs} required><option value="">选择所属区域</option>${siteNames.map(name=>`<option value="${esc(name)}"${name===location?' selected':''}>${esc(name)}</option>`).join('')}</select>`:`<input ${attrs} required maxlength="200" placeholder="例如家里、公司或房间号" value="${esc(location)}">`)
   :kind==='device'?`<select ${attrs}>${networkParentOptions(state,item.id,location,item.parentID,crossArea)}</select>`
   :kind==='phonePlan'?`<select ${attrs}><option value="">独立计费 / 未加入套餐</option>${phonePlanRows(state).map(plan=>`<option value="${esc(plan.id)}" ${value===plan.id?'selected':''}>${esc(plan.title)}</option>`).join('')}</select>`
   :kind==='holdingAccount'?`<select ${attrs}><option value="">暂不关联</option>${(state.accounts||[]).map(account=>`<option value="${esc(account.id)}" ${value===account.id?'selected':''}>${esc(account.name)}</option>`).join('')}</select>`
   :dynamic[kind]?`<select ${attrs} ${key==='parentID'?'':'required'}>${key==='parentID'?'<option value="">（无上级：作为出口 / 顶层设备）</option>':['vehicle','pet'].includes(kind)&&!value&&dynamic[kind].length>1?`<option value="" selected disabled>选择${kind==='pet'?'宠物':'车辆'}</option>`:''}${dynamic[kind].length?dynamic[kind].map(([v,l])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(l)}</option>`).join(''):(key==='parentID'?'':'<option value="">（暂无可选项，请先建档）</option>')}</select>`
   :kind==='routeStops'?`<textarea ${attrs} rows="4" maxlength="4000" placeholder="上海&#10;苏州&#10;杭州">${esc(formatTravelStops(Array.isArray(value)?value:[]))}</textarea><small class="life-meta">按顺序每行填一站。需要精确标记时可写「地点 | 经度, 纬度」。留空时沿用档案里的行程地名。</small>`
   :kind==='tel'?`<input ${attrs} required type="tel" maxlength="40" autocomplete="off" placeholder="可带国际区号，如 +86" value="${esc(value)}" />`
   :kind==='plate'?`<input ${attrs} type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(value)}" />`
   :kind==='textarea'?`<textarea ${attrs} rows="${type==='phone'?3:4}" maxlength="${type==='phone'?1000:6000}">${esc(value)}</textarea>`
   :`<input ${attrs} type="${['money','rating','number'].includes(kind)?'number':kind}" value="${esc(value)}" ${key==='title'?(type==='phone'?'maxlength="200"':'required maxlength="200"'):''} ${['money','rating','number'].includes(kind)?`min="0" max="${kind==='rating'?5:kind==='money'?1e9:key==='year'?9999:key==='mileageKm'?1e7:100000}" step="${kind==='number'?(key==='year'||key.endsWith('Km')||key.endsWith('Months')?1:.01):kind==='rating'?.5:.01}"`:''} ${kind==='date'?'min="1900-01-01"':''} ${kind==='text'?'maxlength="200"':''} />`;
  return `<label class="${kind==='textarea'||kind==='routeStops'||type==='trip'&&['title','places','travelConditionsConfirmed'].includes(key)||(['vehicle','vehicleCost','networkDevice','networkSite'].includes(type)||Object.hasOwn(EDIT_SECTIONS,type))&&key==='title'?'span-two':''}">${label}${field}</label>`;
 };
 const sections={loan:[
  ['wallet','贷款合同',['title','accountID','loanType','location','principal','termMonths','startDate','firstDue']],
  ['calendar','等额本息测算',['pricing','resetDay','rate','monthlyPayment']],
  ['file','余额核对',['checkpointDate','checkpointBalance','notes']],
 ],trip:[
  ['calendar','基本信息',['title','destination','status','startDate','endDate','places','budget','routeStops']],
  ['travel','出行与权益',['travelMode','travelers','departureLocation','departureTime','travelConditionsConfirmed']],
  ['file','安排与笔记',['itinerary','notes']],
 ],phone:[
  ['chip','号码信息',['number','title','country','region','carrier','kind','status']],
  ['wallet','计费与套餐',['planID','membershipID','billingCycle','billingAmount','billingCurrency','nextBillingDate','expiresAt','paymentAccountID']],
  ['file','SIM 资料与备注',['iccid','notes']],
 ],phonePlan:[
  ['wallet','套餐与计费',['title','carrier','billingCycle','billingAmount','billingCurrency','nextBillingDate','paymentAccountID']],
  ['chip','套餐内容',['dataAllowance','voiceAllowance','smsAllowance','notes']],
 ],vehicle:[
  ['car','车辆资料',['title','energy','plate','plateStyle']],['wallet','购入与里程',['purchaseDate','purchasePrice','mileageKm']],['file','其他信息',['notes']],
 ],vehicleCost:[
  ['wallet','费用信息',['title','vehicleID','date','costType','amount']],['file','其他信息',['notes']],
 ],networkDevice:[
  ['chip','设备信息',['title','kind','status','vendor','model']],
  ['grid','连接关系',['location','parentID','linkType']],
  ['globe','网络地址',['ip','mac']],
  ['file','备注',['notes']],
 ],networkSite:[
  ['home','区域信息',['title','kind','address','network']],
  ['file','备注',['notes']],
 ]}[type];
 if(!sections&& !Object.hasOwn(EDIT_SECTIONS,type))return LIFE_FIELDS[type].map(renderField).join('');
 const fields=Object.fromEntries(LIFE_FIELDS[type].map(field=>[field[0],renderField(field)]));
 if(Object.hasOwn(EDIT_SECTIONS,type))return editorGroups(type,item,fields);
 if(type==='loan'){
   fields.rate=fields.rate.replace('type="number"', 'type="number" placeholder="浮动利率可留空反推"');
   fields.firstDue+='<small class="span-two">首期留空时按放款满一个月计算。首次扣款日决定此后每月的还款日。</small>';
   fields.monthlyPayment+='<small class="span-two">首套方案按全国下限，假设符合两次批量调息。初始利率留空或填 0 时，按银行余额反推，需填写下方两项。固定利率需填写合同利率才能测算。</small>';
   fields.checkpointBalance+='<small class="span-two">请填写当期还款后的银行余额。这里只校准测算，不改负债账户和还款流水。</small>';
 }
 if(type==='phone')fields.planID+='<p class="ph-shared-billing" aria-live="polite" hidden></p>';
 if(type==='networkDevice'){
   const available=siteNames.length>1 || crossArea;
   fields.linkType += `<label class="nt-cross-toggle span-two" data-net-cross-field ${available?'':'hidden'}><input type="checkbox" data-net-cross ${crossArea?'checked':''}>允许选择其他区域的上级设备</label>`;
 }
 const sectionStyle=type==='trip'?'travel':['phone','phonePlan'].includes(type)?'phone':'garage';
 const markup=sections.map(([icon,title,keys])=>`<section class="${sectionStyle}-edit-section"><h3>${uiIcon(icon)}${title}</h3><div class="form-grid">${keys.map(key=>fields[key]).join('')}</div></section>`).join('');
 if(type!=='phonePlan')return markup;
 const eligible=(state.phones||[]).filter(row=>!phonePlanID(row)||phonePlanID(row)===item.id);
 const memberIDs=new Set((item.members||[]).map(row=>row.id));
 const describe=row=>[row.number,row.title!==row.number?row.title:'',row.carrier].filter(Boolean).join(' · ');
 return markup+`<section class="phone-edit-section"><h3>${uiIcon('chip')}绑定号码</h3>
   ${eligible.length?`<div class="phone-binding-list">${eligible.map(row=>`<label><input type="checkbox" name="memberIDs" value="${esc(row.id)}" ${memberIDs.has(row.id)?'checked':''}><span>${esc(describe(row))}</span></label>`).join('')}</div>
   <label class="phone-main-pick">套餐主号<select id="life-mainNumberID" name="mainNumberID"><option value="">未指定主号</option>${eligible.map(row=>`<option value="${esc(row.id)}" ${item.mainNumberID===row.id?'selected':''} ${memberIDs.has(row.id)?'':'disabled'}>${esc(describe(row))}</option>`).join('')}</select></label>`:'<p>暂无可绑定号码，可先保存套餐。</p>'}</section>`;
}
const chips=(list,active,attr)=>`<div class="life-tabs" role="group" aria-label="内容筛选">${list.map(([key,label])=>`<button ${attr}="${esc(key)}" class="${active===key?'active':''}" aria-pressed="${active===key}">${label}</button>`).join('')}</div>`;
const metrics=rows=>`<div class="life-metrics${rows.length===3&&rows.some(([,value])=>String(value).length>8)?' has-long-value':''}">${rows.map(([label,value,note])=>`<article><small>${label}</small><strong>${value}</strong><span>${note||''}</span></article>`).join('')}</div>`;
const SEARCH_LABELS={visions:['搜索愿景、分类或备注','搜索愿景、分类或备注'],books:['搜索书名、作者或分类','搜索书名、作者、分类'],trips:['搜索旅行、目的地或愿景','搜索名称、目的地、笔记']};
const search=(view,query)=>{const [aria,placeholder]=SEARCH_LABELS[view]||SEARCH_LABELS.trips;return `<label class="life-search">${uiIcon('search')}<input type="search" data-life-search="${view}" aria-label="${aria}" placeholder="${placeholder}" value="${esc(query)}" /></label>`;};
const isCompleted=row=>(row.status==='archived'?row.archivedFrom:row.status)==='completed';
const match=(row,q)=>!q||[row.title,row.author,row.destination,row.category,row.notes,row.number,row.carrier,row.country].join(' ').toLocaleLowerCase().includes(q.toLocaleLowerCase());
export const plannedBooks=(state,query)=>(state.books||[]).filter(b=>b.status==='planned'&&match(b,query));
export function booksHTML(state,filter='all',query='',opts={}) {
 const all=state.books||[];
 const rows=all.filter(r=>(filter==='archived'?r.status==='archived':r.status!=='archived'&&(filter==='all'||r.status===filter))&&match(r,query));
 const toolbar=`<div class="life-toolbar" data-topbar>${chips([['all','全部'],['reading','在读'],['planned','想读'],['completed','已读'],['paused','暂放'],['archived','归档']],filter,'data-life-filter')}${search('books',query)}<div class="mv-layout" role="group" aria-label="书架布局">${['shelf','list'].map(k=>`<button type="button" data-book-layout="${k}" aria-label="${k==='shelf'?'立体书架':'列表'}" aria-pressed="${(opts.layout||'shelf')===k}">${uiIcon(k==='shelf'?'book':'list')}</button>`).join('')}</div></div>`;
 if(!all.length)return starterHTML({tone:'books',title:'把第一本书放上书架',note:'保存读到的页数和笔记。读完后记下日期和评分，回顾里就能看到这本书。',
  options:[['reading','正在读','book','记下页数，随时更新进度'],['completed','读完了','archive','补上读完日期和评分'],['planned','想读','sparkles','加入想读清单']].map(([status,label,icon,hint])=>({icon,label,hint,attrs:presetAttrs('book',{status})})),fallback:`<button class="primary-button" data-life-add="book" data-primary-inline>＋ 新增书籍</button>`});
 return toolbar+(rows.length?bookshelfHTML(rows,{showCover:opts.posterSource!=='off',posterVersion:posterVersion||opts.cacheVersion,selected:opts.selected||'',edit:opts.edit!==false,list:opts.layout==='list',pages:opts.pages}):filterEmpty('book',query?'没有匹配的书':'这一格还空着',query?'换个书名、作者或分类试试。':'切回「全部」可以看到整个书架。'));
}
export function tripSpending(state,id){return summarizeLogs(state,tripLedger(state,id));}
function tripExpenseDays(state,logs){
 const days=new Map();
 for(const log of [...logs].sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt))){
  const day=financeDay(log.occurredAt);
  if(!days.has(day))days.set(day,[]);
  days.get(day).push(log);
 }
 return [...days].map(([day,rows])=>{
  const total=summarizeLogs(state,rows).expense;
  return `<section class="trip-day-group">
   <h4><time>${esc(day)}</time><span>${rows.length} 笔</span><b>${total<0?'净退款':'小计'} ${formatMoney(Math.abs(total))}</b></h4>
   ${rows.map(log=>`<div class="travel-detail-log">
    <button class="link-button" data-log-id="${esc(log.id)}">
     <span><strong>${esc(log.title)}</strong>${log.category?`<small>${esc(log.category)}</small>`:''}</span>
     <b class="${log.kind==='purchaseRefund'?'is-refund':''}">${log.kind==='purchaseRefund'?'已退 ':''}${formatMoney(Math.abs(logDisplayAmount(state,log)))}</b>${uiIcon('chevron')}
    </button>
    ${log.kind==='expense'?`<button class="link-button" data-trip-unlink="${esc(log.id)}" aria-label="取消关联 ${esc(log.title)}">取消关联</button>`:''}
   </div>`).join('')}
  </section>`;
 }).join('');
}
export function tripDetailHTML(state,trip,panel){
 const id=esc(trip.id);
 if(panel==='info'){
 const departure=[trip.departureLocation,trip.departureTime].filter(Boolean).join(' ');
 const plan=String(trip.itinerary||'').split(/\r?\n/).map(text=>text.trim()).filter(Boolean);
 return `<section class="travel-detail-facts" aria-label="基本资料">
  <div><small>目的地</small><strong>${esc(trip.destination||'待补充')}</strong></div>
  <div><small>旅行日期</small><strong>${esc(tripDateLabel(trip))}</strong></div>
  <div><small>状态</small><strong>${esc(TRIP_STATES[trip.status]||'待补充')}</strong></div></section>
  <div class="trip-journey-meta">${[departure&&departure+' 出发',tripTransport[trip.travelMode],trip.travelers&&trip.travelers+' 人出行'].filter(Boolean).map(label=>`<span>${esc(label)}</span>`).join('')}</div>
  ${plan.length?`<section class="travel-detail-note"><h3>行程安排</h3><ol class="trip-day-plan">${plan.map(text=>`<li>${esc(text)}</li>`).join('')}</ol></section>`:''}
  ${trip.notes?`<section class="travel-detail-note"><h3>准备事项与游记</h3><p>${esc(trip.notes)}</p></section>`:''}
  ${tripAdviceHTML(state,trip)}
  <div class="travel-detail-actions"><button class="link-button" data-life-archive="trip" data-life-id="${id}">${trip.status==='archived'?'恢复行程':'归档行程'}</button></div>`;
 }
 if(panel==='tickets'){
  const tickets=sortTickets(trip.tickets),ledger=tripLedgerIndex(state);
  const paidOf=ticket=>{
    const log=ledger.purchases.get(ticket.logID);
    return log?summarizeLogs(state,[log,...(ledger.refunds.get(log.id)||[])]).expense:null;
  };
  return `${ticketBanner(state,trip)}<div class="ticket-list">${tickets.length?tickets.map(ticket=>ticketHTML(ticket,{paid:paidOf(ticket),money:formatMoney})).join(''):'<div class="ticket-empty"><h3>把机票和车票放在一起</h3><p>登记班次和时间后，会出现在日历里，足迹大屏也能按先后回放这趟路线。花费关联已有账单，不会重复记账。</p></div>'}</div>
  <div class="travel-detail-actions"><button class="primary-button" type="button" data-ticket-add>添加票据</button>${tickets.length||trip.routeStops?.length?'<button class="secondary-button" type="button" data-ticket-play>在大屏回放</button>':''}</div>`;
 }
 const logs=tripLedger(state,trip.id);
 const spent=summarizeLogs(state,logs);
 const remaining=trip.budget-spent.expense;
 return `<section class="travel-expense-summary" aria-label="开销汇总">
  <div class="travel-detail-facts"><div><small>已记账开销</small><strong>${formatMoney(spent.expense)}</strong></div><div><small>计划预算</small><strong>${trip.budget?formatMoney(trip.budget):'未设置'}</strong></div><div><small>${trip.budget&&remaining<0?'超出预算':'预算剩余'}</small><strong>${trip.budget?formatMoney(Math.abs(remaining)):'—'}</strong></div></div>
  ${trip.budget?`<div class="life-progress ${remaining<0?'is-over':''}"><i style="width:${Math.max(0,Math.min(100,spent.expense/trip.budget*100))}%"></i></div>`:''}</section>
  ${ticketBanner(state,trip)}
  <section class="travel-detail-loglist"><h3>关联流水 <small>${spent.logCount} 笔${spent.refunded?' · 已扣除退款 '+formatMoney(spent.refunded):''}</small></h3>
  ${logs.length?`<a class="link-button tr-period-ledger" data-tr-ledger href="${esc(workspaceHash('logs',{trip:trip.id}))}">${policyText('在账本中查看','View in ledger')} ${uiIcon('chevron')}</a>`:''}
  ${logs.length?tripExpenseDays(state,logs):'<p class="life-meta">这趟行程还没有关联的支出。</p>'}</section>
  ${['cancelled','archived'].includes(trip.status)?'':`<div class="travel-detail-actions"><button class="primary-button" data-trip-expense="${id}">记旅行开销</button><button class="secondary-button" data-trip-link="${id}">关联已有支出</button></div>`}`;
}
// 按出发年份分组：旅行天然是时间轴，混在一起看不出节奏。
function tripYearGroups(rows){
 const groups=new Map();
 for(const row of rows){
  const year=(row.startDate||'').slice(0,4)||'日期待定';
  groups.set(year,[...(groups.get(year)||[]),row]);
 }
 for(const trips of groups.values())trips.sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||''));
 return [...groups.entries()].sort((a,b)=>a[0]==='日期待定'?1:b[0]==='日期待定'?-1:b[0].localeCompare(a[0]));
}
function tripDateLabel(trip){
 return [trip.startDate,trip.endDate!==trip.startDate&&trip.endDate].filter(Boolean).join(' – ')||'日期待定';
}

export function visibleTrips(state,filter='all',query=''){
 const term=query.trim().toLowerCase();
 return (state.trips||[]).filter(trip=>(filter==='all'?trip.status!=='archived':trip.status===filter)&&
   (match(trip,term)||[trip.places,trip.departureLocation,trip.itinerary,...(trip.routeStops||[]).map(stop=>stop.name)].some(name=>String(name||'').toLowerCase().includes(term))));
}

function tripPickerHTML(trips,selectedId){
 const options=trips.map(trip=>`<option value="${esc(trip.id)}" ${trip.id===selectedId?'selected':''}>${esc(trip.title)}</option>`);
 return `<label class="travel-mobile-picker">${uiIcon('list')}<span>切换行程</span><select aria-label="选择旅行" id="travel-trip-picker"><option value="">全部足迹</option>${options.join('')}</select>${uiIcon('expand')}</label>`;
}
function shortTripDate(t){
 const label=d=>d?.slice(5).replace('-','.');
 const start=label(t.startDate),end=label(t.endDate);
 if(t.startDate&&t.endDate&&t.startDate.slice(0,4)!==t.endDate.slice(0,4))return [start,t.endDate.replaceAll('-','.')].join(' – ');
 return [start,end!==start&&end].filter(Boolean).join(' – ')||'日期待定';
}
const tripDays=t=>t.startDate&&t.endDate?1+(Date.parse(t.endDate)-Date.parse(t.startDate))/86400000:0;
const tripTransport={flight:'飞机',rail:'高铁'};
export function travelListContent(state,filter,query,selected=''){
 const rows=visibleTrips(state,filter,query);
 return tripYearGroups(rows).map(([year,trips])=>`<section aria-label="${esc(year)}"><h3>${esc(year==='日期待定'?year:year+' 年')}<span>${trips.length}</span></h3>${trips.map(t=>{
   const planned=t.status==='planned'||t.status==='booked';
   return `<button class="travel-trip-button" type="button" data-map-trip="${esc(t.id)}" aria-pressed="${selected===t.id}" title="${esc(t.title)}">
     ${travelArt(t,true)}
     <span class="trip-row-text"><strong>${esc(t.title)}</strong><small><span class="trip-state is-${esc(t.status)}">${esc(TRIP_STATES[t.status])}</span>${esc(!t.startDate&&planned&&t.destination!==t.title?t.destination:shortTripDate(t))}</small></span>
     ${uiIcon('chevron')}</button>`;
 }).join('')}</section>`).join('')||`<div class="travel-no-results">${uiIcon('compass')}<strong>${filter==='all'&&!query?'还没有行程':'没有匹配的行程'}</strong>${filter==='all'&&!query?'<button class="secondary-button" data-life-add="trip">创建第一趟行程</button>':'<button class="link-button" data-travel-reset>清除筛选</button>'}</div>`;
}
function tripListHTML(state,filter,query,options,coverage){
 const selected=options.tripID||'';
 const count=(state.trips||[]).filter(t=>!['cancelled','archived'].includes(t.status)).length;
 return `<aside class="card travel-rail" aria-label="旅行档案">
  <div class="travel-rail-head"><h2>我的行程</h2><label class="travel-state-filter"><select aria-label="行程状态" data-travel-status><option value="all">全部状态</option>${Object.entries(TRIP_STATES).map(([value,label])=>`<option value="${value}" ${value===filter?'selected':''}>${label}</option>`).join('')}</select></label></div>
  <label class="trip-search">${uiIcon('search')}<input type="search" data-life-search="travel" aria-label="搜索行程" placeholder="搜索行程、城市或站点" value="${esc(query)}" /></label>
  <button class="travel-trip-button is-overview" type="button" data-map-trip="" aria-pressed="${!selected}">${uiIcon('globe')}<strong>全部足迹</strong><span>${count} 趟</span></button>
  <div class="travel-trip-list">${travelListContent(state,filter,query,selected)}</div>
  <details class="travel-place-index" ${options.mapRegion?'open':''}><summary>${uiIcon('target')}按地点查看${uiIcon('expand')}</summary><div id="travel-destinations">${travelMapDestinationsHTML(state,coverage,options)}</div></details>
 </aside>`;
}

export function tripMapHeadingHTML(trip,route,coverage,state){
 if(!trip){
   const visited=state?state.trips.filter(t=>t.status==='completed'||t.status==='travelling').length:new Set(coverage.visited.map(h=>h.tripID)).size;
   const countries=[...coverage.countries].filter(n=>n!=='中国').length;
   const stats=[[visited,'次出行'],[coverage.cities.size,'座城市'],[coverage.provinces.size,'省级地区'],...(countries?[[countries,'境外国家']]:[])];
   return `${travelArt(null)}<div class="trip-intro"><h2 tabindex="-1">旅行足迹</h2><div class="trip-map-numbers">${stats.map(([n,label])=>`<span><b>${n}</b>${label}</span>`).join('')}</div></div>
   <button type="button" class="secondary-button atlas-entry" data-open-atlas aria-haspopup="dialog">${uiIcon('device')}足迹大屏</button>`;
 }
 const days=tripDays(trip),spent=state?.logs?tripSpending(state,trip.id):null;
 const date=trip.startDate&&trip.endDate&&trip.startDate.slice(0,4)===trip.endDate.slice(0,4)?trip.startDate.slice(0,4)+'.'+shortTripDate(trip):tripDateLabel(trip);
 const meta=[date,days>0&&days+' 天',tripTransport[trip.travelMode],Number(trip.travelers)>1&&trip.travelers+' 人'].filter(Boolean);
 const cost=spent?.logCount?'开销 '+formatMoney(spent.expense):trip.budget?'预算 '+formatMoney(trip.budget):'旅行开销';
 const id=esc(trip.id);
 return `${travelArt(trip)}
  <button type="button" class="secondary-button trip-return" data-map-trip="" aria-label="返回全部足迹">${uiIcon('chevron')}全部足迹</button>
  <div class="trip-intro">
   <h2 tabindex="-1">${esc(trip.title)}</h2>
   <div class="trip-meta"><span class="trip-state is-${esc(trip.status)}">${esc(TRIP_STATES[trip.status])}</span>${esc(meta.join(' · '))}</div>
  </div>
  <div class="trip-head-actions" role="group" aria-label="行程明细">
   <button class="secondary-button" type="button" data-travel-detail="${id}" aria-haspopup="dialog">${uiIcon('file')}行程资料</button>
   <button class="secondary-button" type="button" data-travel-detail="${id}" data-trip-costs aria-haspopup="dialog" title="${esc(cost)}">${uiIcon('wallet')}<span>${esc(cost)}</span></button>
  </div>
  <button class="primary-button trip-edit" type="button" data-life-edit="trip" data-life-id="${id}" aria-haspopup="dialog">${uiIcon('edit')}编辑行程</button>`;
}

export function tripMapLegendHTML(route){
 if(!route)return '<span class="atlas-key"><i></i>已到访<i></i>计划中</span>';
 if(route.lines?.some(l=>l.road))return '<span class="tp-credit">绿色为道路预览 · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> · <a href="https://routing.openstreetmap.de/" target="_blank" rel="noreferrer">OSRM</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">反馈地图</a></span>';
 if(route.paths.length)return '<span class="travel-line-key"><i></i>站点连线示意</span>';
 return `<span>${route.located.length?'已定位站点':route.stops.length?'路线站点待定位':'当天尚未安排站点'}</span>`;
}

export function tripsHTML(state,filter='all',query='',options={}) {
 const all=state.trips||[];
 const rows=visibleTrips(state,filter,query);
 const trip=all.find(row=>row.id===options.tripID);
 const route=travelRoute(trip);
 const coverage=options.coverage||travelCoverage(all);
 const pickerRows=rows.some(row=>row.id===trip?.id)||!trip?rows:[trip,...rows];
 return `<div class="travel-workspace${trip?' tp-active':''}">
  ${tripListHTML(state,filter,query,options,coverage)}
  <article class="card travel-map">
   <div id="travel-map-heading">
    <div id="travel-map-summary" aria-live="polite">${tripMapHeadingHTML(trip,route,coverage,state)}</div>
    ${tripPickerHTML(pickerRows,trip?.id||'')}
   </div>
   ${travelMapHTML(options,route,coverage)}
   <div id="travel-route-content">${trip?boardHTML(state,trip,options):''}</div>
  </article></div>`;
}

export function travelMapDestinationsHTML(state, coverage, {mapMode='all', mapRegion=''}={}) {
 const visits=mapMode==='planned'?[]:coverage.visited;
 const plans=mapMode==='visited'?[]:coverage.planned;
 const regions=new Map();
 for(const [hits,status] of [[visits,'visited'],[plans,'planned']]){
  for(const hit of hits){
   const name=hit.province||(hit.country!=='中国'?hit.country:'');
   if(!name)continue;
   const row=regions.get(name)||{visited:new Set(),planned:new Set(),cities:new Set()};
   row[status].add(hit.tripID);
   if(hit.city)row.cities.add(hit.city);
   regions.set(name,row);
  }
 }
 if(mapRegion){
  const region=regions.get(mapRegion);
  const ids=new Set([...(region?.visited||[]),...(region?.planned||[])]);
  const trips=(state.trips||[]).filter(trip=>ids.has(trip.id)).sort((a,b)=>String(b.startDate||'').localeCompare(String(a.startDate||'')));
  return `<div class="travel-destination-head"><div><button type="button" class="link-button" data-map-region="">← 全部地点</button><h3 tabindex="-1">${esc(mapRegion)}</h3></div><span>${trips.length} 段行程</span></div>
   ${region?.cities.size?`<p class="travel-destination-cities">${esc([...region.cities].join(' · '))}</p>`:''}
   <div class="travel-destination-list">${trips.map(trip=>`<button type="button" class="travel-destination-row" data-map-trip="${esc(trip.id)}"><span class="geo-dot is-${region.visited.has(trip.id)?'visited':'planned'}"></span><span><strong>${esc(trip.title)}</strong><small>${esc([trip.startDate, TRIP_STATES[trip.status]].filter(Boolean).join(' · '))}</small></span><span aria-hidden="true">›</span></button>`).join('')||'<p class="travel-map-empty">当前图层里没有这里的行程。</p>'}</div>`;
 }
 const ordered=[...regions.entries()].sort(([a,x],[b,y])=>y.visited.size-x.visited.size||y.planned.size-x.planned.size||a.localeCompare(b,'zh-CN'));
 return `<div class="travel-destination-head"><h3 tabindex="-1">地点索引</h3><span>${regions.size} 个地区</span></div><div class="travel-destination-list">${ordered.map(([name,row])=>`<button type="button" class="travel-destination-row" data-map-region="${esc(name)}"><span class="geo-dot is-${row.visited.size?'visited':'planned'}"></span><span><strong>${esc(name)}</strong><small>${esc([...row.cities].slice(0,3).join(' · ')||'按地区记录')}</small></span><small class="travel-destination-count">${[row.visited.size?`到访 ${row.visited.size}`:'',row.planned.size?`计划 ${row.planned.size}`:''].filter(Boolean).join(' · ')}</small></button>`).join('')||'<p class="travel-map-empty">添加含目的地的行程后，这里会列出可查看的地点。</p>'}</div>`;
}

function travelMapHTML(options,route,coverage) {
 const street=options.mapSource==='street';
 const abroad=coverage.visited.concat(coverage.planned).some(p=>p.country&&p.country!=='中国');
 return `<div class="travel-map-frame">
  <div id="travel-map-canvas" class="travel-map-canvas${street?' is-street':''}" aria-label="旅行路线地图"><p class="travel-map-loading">正在加载地图…</p></div>
  <div class="atlas-toolbar">
   <div class="view-controls travel-map-layers" id="travel-map-layers" role="group" aria-label="地图图层" ${route?'hidden':''}>${[['all','全部'],['visited','到访'],['planned','计划']].map(([key,label])=>`<button type="button" data-map-mode="${key}" aria-pressed="${(options.mapMode||'all')===key}">${label}</button>`).join('')}</div>
   <button class="atlas-back" type="button" data-map-trip="" ${route?'':'hidden'}>${uiIcon('chevron')}全部足迹</button>
   <div class="view-controls travel-map-source" role="group" aria-label="地图底图"><button type="button" data-map-source="overview" aria-pressed="${!street}" title="离线地图">离线</button><button type="button" data-map-source="street" aria-pressed="${street}" title="街道地图">街道</button></div>
  </div>
  <div class="atlas-tools">
   ${abroad&&!street?`<button type="button" data-map-world class="atlas-world" ${route?'hidden':''} aria-label="世界地图" aria-pressed="${!!options.world}">${uiIcon('globe')}</button>`:''}
   <button type="button" data-map-maximize aria-label="展开地图" aria-pressed="false"><svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/></svg></button>
   <div class="view-controls travel-map-zoom" role="group" aria-label="地图缩放"><button type="button" data-map-zoom="in" aria-label="放大地图">＋</button><button type="button" data-map-zoom="out" aria-label="缩小地图">−</button><button type="button" data-map-zoom="reset" aria-label="定位当前路线">${uiIcon('target')}</button></div>
  </div>
  <div class="travel-map-footer" id="travel-map-legend">${tripMapLegendHTML(route)}</div>
  ${options.mapMessage?`<p class="travel-map-message" role="status">${esc(options.mapMessage)}</p>`:''}
 </div>`;
}


export function visionsHTML(state,filter='all',query='',options={}) {
 const today=calendarDate(new Date());
 const desk=recordSelection('visions',state,filter,{...options,query});
 const {all,active,planned,upcoming,late,rows}=desk;
 if(!all.length)return starterHTML({tone:'dusk',title:'把想要的生活写下来',note:'为想做的事定个日期。实物资产里的购买计划也会出现在时间线上。',
   heading:'选一个方向开始',
   options:[['goal','生活目标','target','想达成的状态，比如换个工作节奏'],['experience','想体验','sparkles','想去的地方、想试试的事'],['subscription','计划订阅','repeat','正在考虑的会员与服务']].map(([kind,label,icon,hint])=>({icon,label,hint,attrs:`data-life-add="vision" data-vision-kind="${kind}"`})).concat({icon:'box',label:'购物愿望',hint:'计划购买的物品与储蓄目标',attrs:'data-new-asset-plan'})});
 const icons={goal:'target',experience:'sparkles',subscription:'repeat',shopping:'box'};
 const days=date=>Math.round((Date.parse(date)-Date.parse(today))/86400000);
 const dated=active.filter(r=>r.targetDate);
 const horizon=dated.map(r=>({id:r.id,title:r.title,date:r.targetDate,kind:r.kind||'goal',
   attrs:`data-record-jump="${esc(r.id)}"`}));
 const completed=all.filter(r=>isCompleted(r)&&(!r.completedAt||r.completedAt<=today));
 const paused=all.filter(r=>r.status==='paused').length;
 const soon=upcoming?(days(upcoming.targetDate)===0?'今天':days(upcoming.targetDate)+' 天'):'—';
 const money0=value=>formatMoney(value).replace(/\.00$/,'');
 const card=r=>{
   const d=r.targetDate?days(r.targetDate):null,done=isCompleted(r),on=r.status==='active';
   const timing=done?(r.completedAt?`实现于 ${esc(r.completedAt)}`:'已实现'):!on?(r.targetDate?'原目标日 '+esc(r.targetDate):'日期待定'):
     d===null?'日期待定':(d>0?`还有 ${spanLabel(today,r.targetDate)}`:d===0?'就在今天':`已过 ${-d} 天`)+' · '+esc(r.targetDate);
   const tone=done?'is-done':on&&d!==null&&d<0?'is-overdue':on&&d!==null&&d<=30?'is-soon':'';
   const savings=r.savings,id=esc(r.id);
   const action=(next,label)=>`<button type="button" class="link-button" data-vision-status="${next}" data-life-id="${id}">${label}</button>`;
   const actions=savings?`<button type="button" class="link-button" data-edit-record="${id}" data-record-type="possession">编辑购买计划</button>`:
    `${on?action('completed','标记实现'):r.status==='paused'?action('active','继续推进'):''}
      ${r.status!=='archived'?`<button type="button" class="link-button" data-life-edit="vision" data-life-id="${id}">编辑</button>`:''}
      ${on?action('paused','暂缓'):''}
      <button type="button" class="link-button is-quiet" data-life-archive="vision" data-life-id="${id}">${r.status==='archived'?'恢复':'归档'}</button>`;
   return `<article class="vision-card kind-${esc(r.kind)}" data-record-card="${id}">
    <header class="vision-head"><span class="vision-kind">${uiIcon(icons[r.kind]||'target')}${VISION_KINDS[r.kind]||'愿景'}</span>
      ${on&&['high','low'].includes(r.priority)?`<span class="vision-priority prio-${r.priority}">${VISION_PRIORITY[r.priority]}</span>`:''}
      ${on?'':tagHTML(done?'green':'muted',VISION_STATES[r.status]||'进行中')}</header>
    <h3>${esc(r.title)}</h3>
    <p class="vision-when ${tone}">${timing}</p>
    ${r.targetAmount?`<div class="vision-money"><strong>${money0(r.targetAmount)}</strong><small>参考预算</small></div>`:''}
    ${savings?`<div class="life-progress"><i style="width:${Math.min(100,savings.progressPercent)}%"></i></div>
      <p class="vision-note">${savings.fundingAccount?esc(savings.fundingAccount.name)+' · '+(savings.remaining?'还差 '+money0(savings.remaining):'已达目标'):'尚未关联储蓄账户'}</p>`:''}
    ${r.notes?`<p class="vision-note" title="${esc(r.notes)}">${esc(r.notes)}</p>`:''}
    <div class="rc-card-foot">${actions}</div></article>`;
 };
 return (active.length?horizonHTML({items:horizon,undated:active.length-dated.length,today}):'')+strip([
   ['进行中',active.length,paused?`另有 ${paused} 项暂缓`:`含 ${planned.length} 项购买计划`],
   ['下个目标',soon,upcoming?esc(upcoming.title):'暂无后续日期'],
   ['已过目标日',late,late?'按进度筛选可改期或标记实现':'暂无逾期'],
   ['已实现',completed.length,'包含已归档的成果'],
 ])
 +`<div class="life-toolbar rd-filters">${chips([['all','全部'],...Object.entries(VISION_KINDS),['archived','归档']],filter,'data-life-filter')}
  <button type="button" class="secondary-button" data-new-asset-plan>${uiIcon('box')}新增购物愿望</button></div>`
 +recordToolbar(desk)
 +(rows.length?`<div class="vision-grid">${rows.map(card).join('')}</div>`:noFilterMatches());
}
export function yearReviewData(state,year,reference=new Date()) {
 const today=calendarDate(reference),end=`${year}-12-31`<today?`${year}-12-31`:today,start=`${year}-01-01`;
 const logs=state.logs.filter(l=>{const d=calendarDate(l.occurredAt);return d>=start&&d<=end;});
 const included=r=>{const s=r.status==='archived'?r.archivedFrom:r.status;return s==='completed';};
 const inYear=d=>d&&d>=start&&d<=end;
 const actualState={...state,logs,payrollStatements:(state.payrollStatements||[]).filter(r=>r.month<=end.slice(0,7)),socialSecurity:state.socialSecurity.filter(r=>r.month<=end.slice(0,7))};
 return {year,end,summary:summarizeLogs(state,logs),payroll:incomeYearSummary(actualState,year),months:Array.from({length:12},(_,i)=>{const key=`${year}-${String(i+1).padStart(2,'0')}`;return {month:key,...summarizeLogs(state,logs.filter(l=>calendarDate(l.occurredAt).startsWith(key)))};}),books:(state.books||[]).filter(r=>included(r)&&inYear(r.finishedAt)),trips:(state.trips||[]).filter(r=>included(r)&&inYear(r.endDate)),visions:(state.visions||[]).filter(r=>included(r)&&inYear(r.completedAt)),review:(state.annualReviews||[]).find(r=>(!r.period||r.period==='year')&&Number(r.year)===Number(year))||{}};
}
export function yearReviewHTML(state,year,reference=new Date()) {
 const d=yearReviewData(state,year,reference),s=d.summary,p=d.payroll;
 const max=Math.max(1,...d.months.flatMap(m=>[m.income,m.expense]));
 const unknown=v=>v===null?'未录入':formatMoney(v);
 const achievements=(title,rows,note)=>`<article class="card review-life-card"><h3>${title}<b>${rows.length}</b></h3>${rows.length?rows.map(r=>`<p>${esc(r.title)} <small>${esc(r.finishedAt||r.endDate||r.completedAt)}</small></p>`).join(''):`<p class="muted">${note}</p>`}</article>`;
 return `<div class="review-intro"><div><span>${year} / YEAR IN REVIEW</span><h2>留住这一年的积累</h2><p>${year>Number(calendarDate(reference).slice(0,4))?'未来年份，实际记录尚未发生':`按发生日期统计至 ${d.end}，未发生的未来流水不计入。`}</p></div><button class="secondary-button" data-export-review>导出年度回顾</button></div>`+metrics([['已记账收入',formatMoney(s.income),`${s.logCount} 条实际日期流水`],['已记账支出',formatMoney(s.expense),'转账与还款不重复计为消费'],['收支结余',formatMoney(s.net),'收入 − 支出']])+`<div class="review-financial"><article class="card review-chart"><div class="panel-heading"><div><h3>每个月的足迹</h3><p>已记账收入与支出 · 人民币</p></div><span class="review-chart-legend">收入 <i></i> 支出 <i></i></span></div><div class="review-months">${d.months.map(m=>`<div><span class="review-bars" title="${m.month} 收入 ${formatMoney(m.income)} / 支出 ${formatMoney(m.expense)}"><i style="height:${m.income/max*100}%"></i><i style="height:${m.expense/max*100}%"></i></span><small>${Number(m.month.slice(5))}月</small></div>`).join('')}</div><details class="life-notes"><summary>查看逐月金额</summary>${d.months.map(m=>`<div class="review-month-row"><span>${m.month}</span><strong class="tone-green">${formatMoney(m.income)}</strong><strong class="tone-red">${formatMoney(m.expense)}</strong></div>`).join('')}</details></article><article class="card review-payroll"><h3>收入与保障</h3>${[[p.estimatedNetMonths?'工资实发（含测算）':'工资实发',p.netSalary],['个人五险一金',p.personalBenefits],['单位五险一金',p.employerBenefits],['已扣 / 已缴个税',p.actualTax]].map(([label,value])=>`<div><span>${label}</span><strong>${unknown(value)}</strong></div>`).join('')}<p>工资单与缴费档案按已填月份汇总，未录入不视为零；保障金额不额外计入账本收入。${p.estimatedNetMonths?` ${p.estimatedNetMonths} 个月含工资测算，请补录真实工资单后核对。`:''}${p.incompleteNetMonths?' 工资资料存在缺项，当前为部分金额。':''}${p.hasUnknownBenefits?' 缴费档案存在缺项，合计仅含已填项目。':''}</p><button class="link-button" data-review-income>查看年度薪税</button></article></div><div class="review-life-grid">${achievements('读完的书',d.books,'补充读完日期后，会出现在对应年份。')}${achievements('完成的旅程',d.trips,'以返程日期归入相应年度。')}${achievements('实现的愿景',d.visions,'记录实现日期，留下这一年的成果。')}</div><article class="card review-writing"><div class="panel-heading"><div><h3>写给这一年的自己</h3><p>每年独立保存；未保存文字会保留在当前标签页中</p></div></div><form id="annual-review-form"><div class="form-grid"><label>这一年的收获<textarea name="wins" rows="4" maxlength="6000">${esc(d.review.wins)}</textarea></label><label>想记住的经验<textarea name="lessons" rows="4" maxlength="6000">${esc(d.review.lessons)}</textarea></label><label class="span-two">下一年的愿望<textarea name="nextYear" rows="3" maxlength="6000">${esc(d.review.nextYear)}</textarea></label></div><div class="review-save-row"><span id="review-save-status" role="status">${d.review.updatedAt?'已保存年度文字':'还没有保存年度文字'}</span><button type="submit" class="primary-button">保存年度回顾</button></div></form></article>`;
}
export function yearReviewMarkdown(state,year) {
 const d=yearReviewData(state,year),p=d.payroll;
 const money=v=>v===null?'未录入':formatMoney(v);
 return `# ${year} 年度回顾

统计截至 ${d.end}

收入：${formatMoney(d.summary.income)}
支出：${formatMoney(d.summary.expense)}
结余：${formatMoney(d.summary.net)}

## 收入与保障
工资实发${p.estimatedNetMonths?'（含测算）':''}：${money(p.netSalary)}
个人五险一金：${money(p.personalBenefits)}
单位五险一金：${money(p.employerBenefits)}
已扣 / 已缴个税：${money(p.actualTax)}

仅汇总已填金额；测算和缺项请到年度薪税核对，保障金额不重复计入账本收入。

## 逐月收支
| 月份 | 收入 | 支出 |
| --- | ---: | ---: |
${d.months.map(m=>`| ${m.month} | ${formatMoney(m.income)} | ${formatMoney(m.expense)} |`).join('\n')}

## 读完的书
${d.books.map(r=>'- '+r.title).join('\n')||'暂无记录'}

## 完成的旅行
${d.trips.map(r=>'- '+r.title).join('\n')||'暂无记录'}

## 实现的愿景
${d.visions.map(r=>'- '+r.title).join('\n')||'暂无记录'}

## 收获
${d.review.wins||''}

## 经验
${d.review.lessons||''}

## 下一年
${d.review.nextYear||''}
`;
}

// ── 人生保障四板块 ────────────────────────────────────────────
// 保险、投资、证件、健康：全部是只读档案与提醒，不生成账本流水、
// 不改动净资产——净资产仍以账户与统一日志为准。
// 空态按钮统一叫「＋ 新增X」：此前是笼统的「＋ 立即添加」，而工具栏按钮
// 各叫「车辆档案 / 录入保单 / 建立贷款档案 / 记一笔捐赠」，同一个动作五种说法。
// 命名约定：档案与资产类用「新增」，真正的流水用「记一笔 / 记X开销」。
// 整数金额去掉「.00」，有零头的照常显示。
const lifeEmpty=(icon,title,note,attr,actionLabel='新增')=>`<div class="life-empty">${uiIcon(icon)}<h3>${title}</h3><p>${note}</p><button class="primary-button" ${attr}>＋ ${actionLabel}</button></div>`;
// 默认标签别省：有三个调用点漏传 label，列表里直接渲染出「undefined」按钮。
const noFilterMatches=()=>`<div class="life-empty">${uiIcon('search')}<h3>当前筛选下没有记录</h3><button type="button" class="secondary-button" data-life-reset>清除筛选</button></div>`;
const plainMoney=value=>formatMoney(value).replace(/\.00$/,'');
const lead=text=>esc(text)+(/[A-Za-z0-9]$/.test(String(text))?' ':'');
const addButton=(type,label)=>`<button class="primary-button" data-life-add="${type}" data-primary-inline>＋ ${label}</button>`;
// 有档案、只是当前筛选没有结果：说清原因即可，不再重复引导新增。
const filterEmpty=(icon,title,note)=>nudgeHTML({icon,title,note,actions:'<button type="button" class="secondary-button" data-life-reset>查看全部</button>'});
const strip=rows=>metrics(rows).replace('class="life-metrics','class="rc-strip life-metrics');
// 默认标签别省：有三个调用点漏传 label，列表里直接渲染出「undefined」按钮。
const editAction=(type,label='编辑')=>row=>`<div class="rc-card-foot"><button type="button" class="link-button" data-life-edit="${type}" data-life-id="${esc(row.id)}">${label}</button></div>`;
const daysUntil=day=>{if(!day)return null;const today=calendarDate(new Date());return Math.round((new Date(day+'T12:00:00Z')-new Date(today+'T12:00:00Z'))/86400000);};

function policyActions(row,desk,today,readOnly){
 const {term,period,receipt}=row,selected=desk.periodDays.get(row.id),once=row.cycle==='single';
 const day=selected||period?.focus||receipt?.day||row.skippedRenewals?.at(-1);
 const review=period?.reviewDays.includes(day);
 const due=period&&day<=today&&row.status!=='lapsed';
 const canOpen=day&&row.id;
 const paid=receipt?.resolved&&receipt.day===day;
 const label=review?policyText('核对已有流水','Match receipt'):paid?policyText('查看缴费','View payment'):
   !period?policyText('缴费记录','Payments'):due?policyText('核对保费','Review premium'):policyText('缴费安排','Billing schedule');
 const expiry=term.changed?policyText('后续保单有变化','Check next policy'):term.linked?policyText('已关联续保','Renewal linked'):
   term.ended?policyText('本次不续保','Not renewing'):policyText('续保安排','Renewal options');
 const latest=receipt?`<button type="button" class="pc-last" data-log-id="${esc(receipt.log.id)}" aria-haspopup="dialog">
   <span>${receipt.refund?policyText('最近净额','Latest net'):policyText('最近实付','Latest payment')} · ${esc(receipt.actual)}</span>
   <b>${esc(nativeAmount(receipt.net,receipt.account.currency))}</b>${uiIcon('chevron')}</button>`:'';
 return `<div class="pc-actions">${latest}
   ${canOpen?`<button type="button" class="pc-line ${review||due?'is-open':''}" aria-haspopup="dialog" data-renewal-check="${esc(policyKey(row.id))}" data-renewal-day="${esc(day)}">
    ${uiIcon('wallet')}<span>${label}</span><small>${esc(day)}</small>${uiIcon('chevron')}</button>`:
     once&&!row.singlePaidOn&&!readOnly?`<button type="button" class="pc-line" data-life-edit="policy" data-life-id="${esc(row.id)}">
      ${uiIcon('calendar')}<span>${policyText('补充趸缴实付日','Add payment date')}</span>${uiIcon('chevron')}</button>`:''}
   ${row.expiresAt&&(term.open||term.next||term.ended)?`<button type="button" class="pc-line ${term.open&&(term.changed||row.expiresAt<=addFinanceDays(today,30))?'is-open':''}" aria-haspopup="dialog" data-policy-review="${esc(row.id)}" data-policy-day="${esc(row.expiresAt)}">
    ${uiIcon('shield')}<span>${expiry}</span><small>${esc(row.expiresAt)}</small>${uiIcon('chevron')}</button>`:''}
   ${term.prior?`<button type="button" class="pc-line" aria-haspopup="dialog" data-policy-review="${esc(term.prior.id)}" data-policy-day="${esc(term.prior.expiresAt)}">
     ${uiIcon('shield')}<span>${policyText('查看上期保单','Previous policy')}</span>${uiIcon('chevron')}</button>`:''}
  </div>`;
}

export function insuranceHTML(state,filter='all',opts={}) {
 const ref=opts.reference||new Date(),today=financeDay(ref),desk=recordSelection('insurance',state,filter,opts,ref);
 const {all,rows}=desk,active=all.filter(r=>r.status==='active');
 const {journal,totals}=billingJournal(state,isPolicyBill,today);
 const ytd=totals.map(([code,n])=>esc(nativeAmount(n,code)));
 const paymentLabel=policyText('查看缴费与退款','Payments and refunds');
 const value=ytd.length?ytd[0]+(ytd.length>1?' +'+(ytd.length-1):''):journal.length?policyText('历史缴费','Past bills'):'—';
 const actual=journal.length?`<button type="button" data-policy-history aria-haspopup="dialog" title="${paymentLabel}" aria-label="${paymentLabel} · ${value}">${value}${uiIcon('chevron')}</button>`:value;
 const reviewCount=all.filter(r=>r.checking).length;
 const decisions=all.filter(r=>r.term.open&&(r.term.changed||r.expiresAt<=addFinanceDays(today,90))).length;
 const openWork=(mode,label,count)=>count?`<button type="button" aria-pressed="${desk.mode===mode}" data-policy-mode="${mode}">${label} <b>${count}</b>${uiIcon('chevron')}</button>`:'';
 const annualCost=active.filter(r=>r.cycle!=='single').reduce((s,r)=>s+r.premium*(r.cycle==='monthly'?12:1),0);
 const singleCount=active.filter(r=>r.cycle==='single').length;
 const pending=all.filter(row=>hasPremiumDue(row,today)&&!row.period?.reviewDays.includes(row.nextDueDate));
 const overdue=pending.filter(row=>row.nextDueDate<today).length;
 const dueSoon=pending.filter(row=>row.nextDueDate>=today&&row.nextDueDate<=addFinanceDays(today,90)).length;
 const coverage=active.reduce((s,r)=>s+(r.coverage||0),0);
 const matrix=insuranceCoverageMatrix(state,today).map(row=>({...row,unnamed:row.name==='未填写被保人'}));
 const toolbar=`<div class="life-toolbar rd-filters">${chips([['all','全部'],['active','生效中'],...(all.some(row=>row.status==='pending')?[['pending','待生效']]:[]),['lapsed','停缴'],['expired','已到期']],filter,'data-life-filter')}<button class="primary-button" data-life-add="policy" data-primary-inline>＋ 新增保单</button></div>`;
 const fallback=addButton('policy','新增保单');
 if(!all.length)return starterHTML({tone:'cover',title:'先为家人登记一张保单',note:'按被保人查看保障范围，按月份核对下一笔保费。',
  options:[['life','寿险','家里的主要收入来源'],['critical','重疾险','确诊后一次性给付'],['medical','医疗险','报销住院和门诊'],['accident','意外险','保费低，每年续'],['vehicle','车险','到期前记得比价'],['property','家财险','房屋和室内财产']]
   .map(([type,label,hint])=>({icon:type==='vehicle'?'car':type==='property'?'home':type==='medical'?'health':'shield',label,hint,attrs:presetAttrs('policy',{insType:type,title:label})})),fallback})
  +`<p class="life-footnote">建档不会扣款。缴费后可关联已有流水，或直接登记实付。</p>`;
 return strip([
  ['年化保费',formatMoney(annualCost),singleCount?policyText(`另含趸缴保单 ${singleCount} 张`,`Plus ${singleCount} single-premium`):'按生效保单的缴费周期年化'],
  ['本年实付保费',actual,journal.length?paymentLabel:'暂无关联实付'],
  ['90 天内待缴',dueSoon,overdue?policyText(`另有 ${overdue} 张已过缴费日，待核对`,`Plus ${overdue} overdue`):dueSoon?'按下次缴费日统计':'近期没有缴费安排'],
  ['生效总保额',formatMoney(coverage),`${policyText('生效保单','Active policies')} ${active.length} / ${all.length}`],
 ])+`<dialog class="sim-dialog ph-actual-dialog" aria-labelledby="insurance-actual-title"></dialog>`
 +(reviewCount||decisions?`<div class="pc-inbox">
  ${openWork('checking',policyText('保费待核对','Review payments'),reviewCount)}
  ${openWork('expiring',policyText('保障待处理','Review coverage'),decisions)}</div>`:'')
 +(matrix.length?coverGridHTML(matrix,POLICY_TYPES,['life','critical','medical','accident']):'')
 +(desk.premiums.some(m=>m.total)?premiumStripHTML(desk.premiums,desk.month):'')+toolbar+recordToolbar(desk)
 +`<div class="life-grid">${rows.map(r=>{const date=desk.periodDays.get(r.id)||(r.cycle==='single'?r.singlePaidOn:hasPremiumDue(r,today)?r.nextDueDate:'');
 const due=date?daysBetween(today,date):null,urgent=r.cycle!=='single'&&due!==null&&due<=30&&!r.period?.reviewDays.includes(date);return `<article class="card life-record-card rc-policy" data-policy="${esc(r.insType)}"><div class="life-card-heading"><span class="rc-policy-type">${uiIcon(r.insType==='vehicle'?'car':r.insType==='property'?'home':r.insType==='medical'?'health':'shield')}${POLICY_TYPES[r.insType]||'其他'}</span>${r.status==='active'?'':tagHTML('muted',r.status==='pending'?'待生效':POLICY_STATUS[r.status]||'已停用')}</div><h3 translate="no">${esc(r.title)}</h3><p class="life-meta">${[r.insurer,r.insured&&policyText('被保人 ','Insured ')+r.insured].filter(Boolean).map(esc).join(' · ')||'保险公司与被保人待补'}</p>
 <div class="rc-policy-cover"><small>保障额度</small><strong>${r.coverage?plainMoney(r.coverage):'未填'}</strong></div>
 <div class="life-finance-row"><div><small>保费</small><strong>${r.premium?plainMoney(r.premium):'未填'}<small>${POLICY_CYCLES[r.cycle]||'年缴'}</small></strong></div><div><small>${desk.month?'所选缴费日':r.cycle==='single'?'趸缴实付日':r.period?.reviewDays.includes(date)?'保费待核对':'下次缴费'}</small><strong class="${urgent?'tone-red':''}">${date?esc(date):'—'}</strong>${urgent?`<small>${due<0?`已过 ${-due} 天`:due===0?'就在今天':`还有 ${due} 天`}</small>`:''}</div></div>
 ${r.effectiveAt||r.expiresAt?`<p class="life-meta">${policyText('保障期间','Coverage')} ${esc(r.effectiveAt||'—')} → ${esc(r.expiresAt||policyText('长期','Open-ended'))}</p>`:''}
 ${r.policyNumber?`<p class="life-meta">${policyText('保单号','Policy no.')} ${esc('•••• '+r.policyNumber.slice(-4))}</p>`:''}${r.notes?`<details class="life-notes"><summary>保障范围与备注</summary><p>${esc(r.notes)}</p></details>`:''}${policyActions(r,desk,today,opts.readOnly)}
 <div class="rc-card-foot"><small>${r.receiptMatching==='exact'&&r.period?policyText('已开启自动关联','Auto-match on'):''}</small>
 ${opts.readOnly?'':`<button type="button" class="link-button" data-life-edit="policy" data-life-id="${esc(r.id)}">编辑保单</button>`}</div></article>`;}).join('')}</div>
 ${rows.length?'':filterEmpty('shield','这个状态下没有保单','切回「全部」可以看到其他保单。')}
 <p class="life-footnote">建档不会扣款。缴费后可关联已有流水，或直接登记实付。</p>`;
}

export function investmentsHTML(state,filter='all',opts={}) {
 const desk=recordSelection('investments',state,filter,opts);
 const {snapshot,rows}=desk,all=state.investments||[];
 const assetTypes=Object.entries(HOLDING_TYPES).map(([id,label])=>[id,label,all.filter(item=>item.holdType===id).length]);
 const accountName=id=>state.accounts.find(account=>account.id===id)?.name||(id?'找不到关联账户':'未关联账户');
 const allocation=(label,items,name)=>`<section><h3>${label}</h3>${items.map(item=>`<div class="investment-allocation-row"><span>${esc(name(item.key))}</span><strong>${formatCompact(item.amount)}</strong><small>${(item.share*100).toFixed(1)}%</small><progress max="1" value="${Math.min(1,item.share)}" aria-label="${esc(name(item.key))}占比"></progress></div>`).join('')||'<p class="data-caption">暂无可汇总市值</p>'}</section>`;
 const toolbar=`<div class="life-toolbar rd-filters">${chips([['all','全部'],...assetTypes.filter(row=>row[2]).map(([id,label,count])=>[id,label+' '+count])],filter,'data-life-filter')}<button class="primary-button" data-life-add="holding" data-primary-inline>＋ 新增持仓</button></div>`;
 const footnote='<p class="life-footnote">成本与市值使用同一参考汇率折算。持仓看板独立于净资产，已入账资金在账户余额中查看。</p>';
 if(!all.length)return starterHTML({tone:'invest',title:'登记第一笔持仓',note:'只知道数量也可以建档。补齐成本和现价后，再比较各项盈亏。',
  options:[['fund','基金','trend','指数、债基、货基'],['stock','股票','chart','支持美元、港币计价'],['deposit','存款理财','bank','定期和银行理财'],['gold','黄金','box','按克数和金价'],['bond','债券','file','国债、可转债'],['crypto','数字资产','chip','按数量和单价']]
   .map(([type,label,icon,hint])=>({icon,label,hint,attrs:presetAttrs('holding',{holdType:type})})),fallback:addButton('holding','新增持仓')})+footnote;
 const rate=row=>row.gain!==null&&row.cost>0?row.gain/row.cost:null;
 const maxRate=Math.max(0,...snapshot.rows.map(row=>Math.abs(rate(row)??0)));
 const gainText=snapshot.gain==null?'待补成本或估值':`${snapshot.gain>=0?'浮盈':'浮亏'} ${formatCompact(Math.abs(snapshot.gain))}${snapshot.gainBasis?`，${snapshot.gain>=0?'+':''}${(snapshot.gain/snapshot.gainBasis*100).toFixed(1)}%`:''}`;
 return heroHTML({tone:'invest',label:'持仓市值，折合人民币',title:snapshot.valueCount?formatCompact(snapshot.value):'待补现价',note:gainText,
  facts:[['投入成本',snapshot.costCount?formatCompact(snapshot.cost):'—',snapshot.costCount<all.length?`${snapshot.costCount} / ${all.length} 项已填`:''],['有估值及汇率',`${snapshot.valueCount} / ${all.length} 项`],['估值待更新',`${snapshot.stale+snapshot.undated} 项`,snapshot.stale+snapshot.undated?`${snapshot.stale} 项超过 90 天，${snapshot.undated} 项没填日期`:'']],
  art:snapshot.byType.length?allocationBlocksHTML(snapshot.byType.map(part=>({...part,label:HOLDING_TYPES[part.key]||'其他'})),filter):''})+toolbar+recordToolbar(desk)+`
 <section class="card rc-holdings"><header class="rc-section-head"><h2>持仓明细</h2><p>原币展示，合计按已知汇率折算</p></header><div class="rc-holding rc-holding-head" aria-hidden="true"><span>名称</span><span>市值（原币）</span><span>浮动盈亏，相对成本</span><span>估值日与账户</span></div><div class="rc-holding-list">${rows.map(row=>{
  const r=row.item,linkedAccount=state.accounts.find(account=>account.id===r.accountID),display=value=>value==null?'—':esc(nativeAmount(value,row.currency));
  return `<article class="rc-holding"><div class="rc-holding-name"><h3>${esc(r.title)}</h3><p>${HOLDING_TYPES[r.holdType]||'其他'}，${row.quantity.toLocaleString('zh-CN',{maximumFractionDigits:4})} 份${row.currency==='CNY'?'':'，'+esc(row.currency)}</p></div>
  <div class="rc-holding-value"><small class="rc-only-narrow">市值（原币）</small><strong>${display(row.value)}</strong><small>成本 ${display(row.cost)}</small></div>
  <div class="rc-holding-gain"><small class="rc-only-narrow">浮动盈亏</small><strong class="${row.gain>0?'tone-green':row.gain<0?'tone-red':''}">${row.gain>0?'+':''}${display(row.gain)}</strong>${gainBarHTML(rate(row),maxRate)}</div>
  <div class="rc-holding-side"><small class="${row.valuationAge==='current'?'':'tone-amber'}">${r.valuedAt?'估值日 '+esc(r.valuedAt):'估值日期待填'}${row.valuationAge==='stale'?'，超过 90 天':''}${!row.rated?'，缺人民币汇率':''}</small>${r.accountID?`<small>${linkedAccount?`<button type="button" class="link-button" data-account-ledger="${esc(linkedAccount.id)}">${esc(linkedAccount.name)}</button>`:esc(accountName(r.accountID))}</small>`:''}<button type="button" class="link-button rc-card-edit" data-life-edit="holding" data-life-id="${esc(r.id)}">更新持仓</button></div>
  ${r.notes?`<details class="life-notes"><summary>持仓备注</summary><p>${esc(r.notes)}</p></details>`:''}</article>`;
 }).join('')}</div>${rows.length?'':filterEmpty('wallet','当前类别没有持仓','点上方色块或「全部」可以切换类别。')}</section>
 <article class="card investment-allocation"><div class="card-heading"><div><h2>币种与账户</h2><p>按全部持仓的已知市值统计${snapshot.unpriced||snapshot.unrated?`。缺少价格 ${snapshot.unpriced} 项，缺少汇率 ${snapshot.unrated} 项`:''}。</p></div><button class="secondary-button" data-view="assets" data-asset-target="accounts">核对账户与汇率</button></div><div class="investment-allocation-grid rc-two">
 ${allocation('按计价币种',snapshot.byCurrency,key=>key)}
 ${allocation('按关联账户',snapshot.byAccount,accountName)}
 </div></article>${footnote}`;
}

export {documentsHTML} from './document-archive.js?v=20270101.12';

export function healthHTML(state,filter='all',reference=new Date(),opts={}) {
 const now=calendarDate(reference),thisYear=now.slice(0,4);
 const all=(state.healthRecords||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 // 往年记录过去只计数、不能翻看；现在可以按年切换，历史年份按整年统计。
 const years=[...new Set([thisYear,...all.map(r=>String(r.date).slice(0,4)).filter(y=>/^\d{4}$/.test(y))])].sort().reverse();
 const year=years.includes(String(opts.year))?String(opts.year):thisYear;
 const today=year===thisYear?now:year+'-12-31';
 const current=all.filter(r=>String(r.date).startsWith(year));
 const actual=current.filter(r=>calendarDate(r.date)<=today&&calendarDate(r.date)<=now);
 const desk=recordSelection('health',state,filter,{...opts,year},reference),rows=desk.rows;
 const cost=value=>value==null||value===''||!Number.isFinite(Number(value))?null:Number(value);
 const amount=(value)=>value===null?'—':formatMoney(value);
 const sum=(rows,key)=>{
  const values=rows.map(row=>cost(row[key])).filter(value=>value!==null);
  return values.length?values.reduce((total,value)=>total+value,0):null;
 };
 const selfYear=sum(actual,'costSelf'),reimbYear=sum(actual,'costReimbursed');
 const total=selfYear===null&&reimbYear===null?null:(selfYear||0)+(reimbYear||0);
 const types=Object.entries(HEALTH_TYPES).map(([key,label])=>({key,label,count:current.filter(r=>r.healthType===key).length})).filter(r=>r.count||r.key===filter);
 const lastYear=String(Number(year)-1);
 const lastAll=all.filter(r=>String(r.date).startsWith(lastYear)&&calendarDate(r.date).slice(5)<=today.slice(5)&&calendarDate(r.date)<=now);
 const lastSelf=sum(lastAll,'costSelf');
 const toolbar=`<div class="life-toolbar rd-filters">${chips([['all','全部 '+current.length],...types.map(r=>[r.key,r.label+' '+r.count])],filter,'data-life-filter')}<button class="primary-button" data-life-add="healthRecord" data-primary-inline>＋ 新增健康记录</button></div>`;
 const footnote='<p class="life-footnote">健康档案独立汇总，不自动生成账本支出；如需计入月度预算，请同时在收支账本记账。</p>';
 const icons={visit:'health',checkup:'pulse',dental:'tooth',medicine:'pill',vaccine:'syringe',vision:'eye',other:'file'};
 const months=source=>Array.from({length:12},(_,i)=>{const key=`${year}-${String(i+1).padStart(2,'0')}`,own=source.filter(r=>String(r.date).startsWith(key));return {key,count:own.length,self:sum(own,'costSelf')||0,paid:sum(own,'costReimbursed')||0};});
 if(!all.length)return starterHTML({tone:'health',title:'建立第一份健康记录',note:'分开记录自付和报销金额，按年份、月份或就诊机构回看费用。',
  options:[['visit','门诊就诊','health','挂号、检查和诊断'],['checkup','体检','pulse','每年一次，留下报告日期'],['dental','牙科','tooth','洗牙、补牙、正畸'],['medicine','购药','pill','药店自费或医保支付'],['vaccine','疫苗','syringe','流感、HPV 等接种'],['vision','视力','eye','验光和配镜']]
   .map(([type,label,icon,hint])=>({icon,label,hint,attrs:presetAttrs('healthRecord',{healthType:type,title:label,date:now})})),fallback:addButton('healthRecord','新增健康记录')})+footnote;
 const grouped=[...new Set(rows.map(r=>String(r.date).slice(0,7)))];
 return heroHTML({tone:'health',label:`${year} 年自费医疗`,title:amount(selfYear),
  note:lastSelf!==null&&selfYear!==null?(selfYear<=lastSelf?`较同期少 ${formatMoney(lastSelf-selfYear)}`:`较同期多 ${formatMoney(selfYear-lastSelf)}`):`截至 ${today}，${actual.length} 条记录`,
  facts:[['医保 / 商保报销',amount(reimbYear),total>0&&reimbYear!==null&&selfYear!==null?`报销覆盖 ${Math.round(reimbYear/total*100)}%`:''],['医疗总花费',amount(total)],['上年同期自费',amount(lastSelf)]],
  art:yearBarsHTML(months(actual),{highlight:year===thisYear?now.slice(0,7):'',selected:desk.month})})+`<div class="rd-scope">${toolbar}`
 +(years.length>1?`<div class="rc-year-pick" role="group" aria-label="选择年份">${years.map(y=>`<button type="button" data-health-year="${y}" aria-pressed="${y===year}">${y} 年</button>`).join('')}</div>`:'')
 +'</div>'+recordToolbar(desk)+`<div class="rc-visits">${grouped.map(key=>`<section class="rc-visit-month"><h3>${Number(key.slice(5))} 月</h3><div>${rows.filter(r=>String(r.date).startsWith(key)).map(r=>`<article class="card rc-visit" data-health="${esc(r.healthType||'other')}"><span class="rc-visit-icon">${uiIcon(icons[r.healthType]||'file')}</span><div class="rc-visit-main"><strong>${esc(r.title)}</strong><small>${Number(String(r.date).slice(8,10))} 日，${HEALTH_TYPES[r.healthType]||'其他'}${r.institution?'，'+esc(r.institution):''}${calendarDate(r.date)>now?'（未来日期，不计入合计）':''}</small>${r.notes?`<p>${esc(r.notes)}</p>`:''}</div><div class="rc-visit-cost"><span>自费 <strong>${amount(cost(r.costSelf))}</strong></span>${r.costReimbursed?`<span>报销 <strong class="tone-green">${amount(cost(r.costReimbursed))}</strong></span>`:''}</div><button type="button" class="link-button rc-card-edit" data-life-edit="healthRecord" data-life-id="${esc(r.id)}">编辑记录</button></article>`).join('')}</div></section>`).join('')}</div>
 ${rows.length?'':filterEmpty('health',current.length?'没有符合筛选的健康记录':`${year} 年还没有健康记录`,years.length>1?'换个年份，或切回「全部」。':'记下第一条，年历就会亮起来。')}${footnote}`;
}

// ── 药物管理 ────────────────────────────────────────────────
// 只回答三个问题：还剩多少、还能吃几天、什么时候过期。
// 不做每日服药打卡——那会把「记录成本」压到药盒之上，坚持不下来。
export function medicationsHTML(state,filter='all',opts={}) {
 const all=state.medications||[],today=calendarDate();
 const desk=recordSelection('medications',state,filter,opts);
 const {snapshot:snap,rows}=desk;
 const lowIDs=new Set(snap.lowStockRows.map(r=>r.id)),expiredIDs=new Set(snap.expiredRows.map(r=>r.id));
 const unitOf=r=>MEDICATION_UNITS[r.stockUnit]||'片';
 const expiring=r=>{const d=daysUntil(r.expiresAt);return d===null?'':d<0?`已过期 ${Math.abs(d)} 天`:d===0?'今天到期':`${d} 天后到期`;};
 const toolbar=`<div class="life-toolbar rd-filters">${chips([['all','全部 '+all.length],['active','服用中 '+snap.active],['low','该补药了 '+snap.lowStock],['soon','临近过期 '+snap.expiringSoon],['expired','已过期 '+snap.expired],['finished','暂停或停用 '+(all.length-snap.active)]],filter,'data-life-filter')}<button class="primary-button" data-life-add="medication" data-primary-inline>＋ 新增药品</button></div>`;
 const footnote='<p class="life-footnote">剩余天数按「库存 ÷ 每日消耗」估算，只作补药参考；实际用量请遵医嘱。药品档案不产生账本支出，买药请在账本另记一笔。</p>';
 if(!all.length)return starterHTML({tone:'meds',title:'添加药箱里的第一种药品',note:'记录库存与效期。填写日均消耗后，可以估算剩余天数。',
  options:[['长期用药','pill','降压、降糖等每天要吃',{medType:'prescription',frequency:'daily1'}],['家庭常备','box','感冒、肠胃、退烧药',{medType:'otc',frequency:'asNeeded'}],['保健品','sparkles','维生素、钙片、鱼油',{medType:'supplement',frequency:'daily1'}],['外用药','health','药膏、贴剂、眼药水',{medType:'topical',dosageForm:'other',frequency:'asNeeded'}]]
   .map(([label,icon,hint,preset])=>({icon,label,hint,attrs:presetAttrs('medication',preset)})),fallback:addButton('medication','新增药品')})+footnote;
 // 最先吃完的那种：只看服用中、填了每日用量的药。
 const first=all.filter(r=>r.status==='active'&&!expiredIDs.has(r.id)&&medicationStockDays(r)!==null).map(r=>({r,days:medicationStockDays(r)})).sort((a,b)=>a.days-b.days)[0];
 const people=[...new Set(rows.map(r=>r.forWhom||''))];
 const card=r=>{
  const days=medicationStockDays(r),low=lowIDs.has(r.id),expired=expiredIDs.has(r.id);
  return `<article class="card life-record-card rc-med ${expired?'is-expired':''}"><div class="rc-med-main"><div class="life-card-heading"><h3>${esc(r.title)}</h3><span class="rc-tags">${expired?tagHTML('red','已过期'):low?tagHTML('red','该补了'):''}${r.status==='active'?'':tagHTML('muted',MEDICATION_STATES[r.status]||'已停用')}</span></div><p class="life-meta">${MEDICATION_TYPES[r.medType]||'其他'}，${MEDICATION_FORMS[r.dosageForm]||'其他'}${r.spec?'，'+esc(r.spec):''}${people.length<2&&r.forWhom?'，'+esc(r.forWhom):''}</p>${r.dosage||days!==null||r.frequency!=='asNeeded'?`<p class="life-meta">${[r.dosage&&'每次 '+esc(r.dosage),days===null&&r.frequency==='asNeeded'?'':MEDICATION_FREQUENCIES[r.frequency]||'每日一次'].filter(Boolean).join('，')}</p>`:''}
  <div class="med-stock"><div class="med-stock-head"><span>剩余 <strong>${Number(r.stock)||0}</strong> ${unitOf(r)}</span>${expired||r.status!=='active'?'':`<em class="${low?'tone-red':''}">${days===null?'未填日均用量':'约 '+days+' 天'}</em>`}</div></div>
  <p class="life-meta ${expired?'tone-red':''}">有效期 ${esc(r.expiresAt)}${expiring(r)?'，'+expiring(r):''}</p>${r.prescriber?`<p class="life-meta">${esc(r.prescriber)}</p>`:''}${r.notes?`<details class="life-notes"><summary>用法与注意事项</summary><p>${esc(r.notes)}</p></details>`:''}<button type="button" class="link-button rc-card-edit" data-life-edit="medication" data-life-id="${esc(r.id)}">编辑药品</button></div>
  ${blisterHTML({days,form:r.dosageForm,medType:r.medType,stock:r.stock,level:expired?'expired':low?'low':''})}</article>`;
 };
 return (first?heroHTML({tone:'meds',title:first.days<=0?`${lead(first.r.title)}不足一天用量`:`${lead(first.r.title)}库存约 ${first.days} 天`,
   note:first.days<=0?'按库存与日均消耗估算，请核对实际余量':`按每日用量推算，${addDays(today,first.days)} 前后吃完${first.r.expiresAt<addDays(today,first.days)?'，有效期更早，请先核对效期':''}`,
   art:blisterHTML({days:first.days,form:['tablet','capsule','patch','granule'].includes(first.r.dosageForm)?first.r.dosageForm:'tablet',medType:first.r.medType,level:lowIDs.has(first.r.id)?'low':'',legend:true})}):'')
 +strip([
  ['药品档案',snap.total+' 份','长期用药、常备药与保健品'],
  ['服用中',snap.active+' 种','剩余天数按每日用量推算'],
  ['低库存',snap.lowStock,snap.lowStock?'剩余不超过 '+MEDICATION_LOW_STOCK_DAYS+' 天' :'没有触发低库存提醒'],
  ['临近过期',snap.expiringSoon,'按各药品的提醒天数，默认 '+MEDICATION_EXPIRY_SOON_DAYS+' 天'],
  ['已过期',snap.expired,snap.expired?'请清理药箱，不要再服用':'药箱里没有过期药'],
  ['用药人',snap.people.length,snap.people.length?snap.people.slice(0,3).map(esc).join('、')+(snap.people.length>3?' 等':''):'填写后按人归类'],
 ])+toolbar+recordToolbar(desk)+people.map(person=>`<section class="rc-med-person">${people.length>1?`<h2>${esc(person||'未填用药人')}</h2>`:''}<div class="rc-med-grid med-grid">${rows.filter(r=>(r.forWhom||'')===person).map(card).join('')}</div></section>`).join('')
 +`${rows.length?'':filterEmpty('pill','这个范围内没有药品','切回「全部」可以看到整个药箱。')}${footnote}`;
}

// ── 贷款 / 车辆 / 宠物 / 公益 / 养老金 ─────────────────────────
// 贷款剩余以负债账户余额为准；车辆、宠物与公益成本独立汇总，不动账本。
export function loansHTML(state,filter='all',focus='',opts={}) {
 const desk=recordSelection('loans',state,filter,opts);
 const loans=state.loans||[],today=calendarDate(new Date());
 const balanceAccounts=new Map((state.accounts||[]).filter(account=>account.kind==='liability').map(account=>[account.id,account]));
 const current=loans.find(loan=>loan.id===focus);
 const rows=current?[current]:desk.rows;
 const balances=new Map([...balanceAccounts].map(([id,account])=>[id,Math.max(0,currentBalance(state,id)||0)*rateFor(state,account.currency)]));
 const linked=loans.filter(loan=>balanceAccounts.has(loan.accountID));
 const unlinked=[...balanceAccounts.values()].filter(account=>!linked.some(loan=>loan.accountID===account.id));
 const remaining=linked.reduce((sum,loan)=>sum+balances.get(loan.accountID),0);
 const principal=loans.reduce((sum,loan)=>sum+Number(loan.principal||0),0);
 const reduced=linked.reduce((sum,loan)=>sum+Math.max(0,Number(loan.principal||0)-balances.get(loan.accountID)),0);
 const setup=balanceAccounts.size===0?'data-setup-liability':unlinked.length?'data-life-add="loan"':'';
 const addLabel=balanceAccounts.size===0?'建立负债账户':'新增贷款档案';
 const loanCard=loan=>{
  const account=balanceAccounts.get(loan.accountID),balance=balances.get(loan.accountID);
  const schedules=account?(state.commitments||[]).filter(row=>row.kind==='debtService'&&row.liabilityAccountID===account.id&&row.isActive!==false):[];
  return loanCardHTML(loan,account,balances.get(loan.accountID),schedules.length===1?schedules[0]:null,current,esc);
 };
 const toolbar=`<div class="life-toolbar rd-filters"><div>${current?`<a class="link-button" href="#loans">← 全部贷款档案</a>`:chips([['all','全部'],...Object.entries(LOAN_TYPES).filter(([kind])=>loans.some(loan=>loan.loanType===kind))],filter,'data-life-filter')}</div>
 <div class="loan-toolbar-actions"><button class="secondary-button" data-asset-jump="accounts" data-asset-kind="liability">核对负债账户</button>${setup?`<button class="primary-button" ${setup}>＋ ${addLabel}</button>`:''}</div></div>`;
 const footnote=`<p class="life-footnote">贷款档案使用账户账面余额。房贷等按月偿还时，可在 <button class="link-button" data-asset-jump="commitments">周期收支</button> 登记月供和本期偿还本金。</p>`;
 if(!loans.length)return starterHTML({tone:'loan',title:'关联贷款与负债账户',note:'关联后，剩余本金取自账户余额。补充期限和利率，就能对照还款进度。',
  heading:balanceAccounts.size?'给这些负债账户补上贷款档案':'从负债账户开始',
  options:balanceAccounts.size?unlinked.slice(0,6).map(account=>({icon:'bank',label:account.name,hint:`账面余额 ${formatMoney(balances.get(account.id))}`,attrs:`data-life-add="loan" data-loan-account="${esc(account.id)}"`}))
   :[{icon:'wallet',label:'建立负债账户',hint:'先填目前还欠多少，再回来补本金、利率和期限',attrs:'data-setup-liability'}]})+footnote;
 // 只有一笔贷款时，汇总与卡片里的数字完全一样，不再重复一遍。
 return (loans.length===1||current?'':strip([
  ['剩余本金',linked.length?formatMoney(remaining):'—','已关联贷款的负债余额，折合人民币'],
  ['原始本金',formatMoney(principal),`${loans.length} 份贷款档案，折合人民币`],
  ['本金已减少',linked.length?formatMoney(reduced):'—','原始本金与账面余额的差额'],
 ]))+toolbar+(current?'':recordToolbar(desk))+`
 ${!current&&unlinked.length?`<details class="card loan-unlinked"><summary>${unlinked.length} 个负债账户可补充贷款档案</summary>${unlinked.map(account=>`<div class="loan-linked-account"><strong>${esc(account.name)}</strong><button class="link-button" data-life-add="loan" data-loan-account="${esc(account.id)}">关联此账户</button></div>`).join('')}</details>`:''}
 <div class="rc-loan-list">${rows.map(loanCard).join('')}</div>
 ${rows.length?'':filterEmpty('bank','这个类型没有贷款档案','切回「全部」可以看到其他贷款。')}${footnote}`;
}
const costBreakdown=(types,costs)=>Object.entries(types).map(([key,label])=>{const total=costs.filter(c=>c.costType===key).reduce((s,c)=>s+c.amount,0);return total?{label,total,count:costs.filter(c=>c.costType===key).length}:null;}).filter(Boolean);
export function petsHTML(state,filter='all',opts={}) {
 const desk=recordSelection('pets',state,filter,opts);
 const pets=state.pets||[],costs=state.petCosts||[],today=calendarDate(new Date());
 const month=today.slice(0,7),year=today.slice(0,4);
 const selected=filter==='all'?null:pets.find(v=>v.id===filter);
 const shown=selected?costs.filter(c=>c.petID===selected.id):costs;
 const total=list=>list.reduce((s,c)=>s+c.amount,0);
 const toolbar=`<div class="life-toolbar rd-filters">${chips([['all','全部'],...pets.map(v=>[v.id,esc(v.title)])],selected?filter:'all','data-life-filter')}<button class="secondary-button" data-life-add="pet" data-primary-inline>＋ 新增宠物</button>${pets.length?'<button class="primary-button" data-life-add="petCost">＋ 记宠物开销</button>':''}</div>`;
 const footnote='<p class="life-footnote">宠物开销独立汇总，不自动生成账本支出。</p>';
 if(!pets.length)return starterHTML({tone:'pet',title:'为家里的伙伴建档',note:'记下生日和到家日期，单独整理每只宠物的口粮、医疗和用品开销。',heading:'家里有谁',
  options:[['猫','猫','驱虫、疫苗、猫砂'],['狗','狗','遛弯装备、洗澡、寄养'],['兔','兔子','牧草和笼具'],['鸟','鸟','鹦鹉、文鸟'],['鱼','鱼','鱼缸和耗材']].map(([species,label,hint])=>({icon:'paw',label,hint,attrs:presetAttrs('pet',{species})})),fallback:addButton('pet','新增宠物')})+footnote;
 const card=v=>{
  const own=costs.filter(c=>c.petID===v.id),parts=costBreakdown(PET_COST_TYPES,own).sort((a,b)=>b.total-a.total),age=ageLabel(v.birthday,today);
  const recent=desk.rows.filter(c=>c.petID===v.id);
  return `<article class="card rc-pet"><header>${petTagHTML(v.species,v.title)}<div><h2>${esc(v.title)}</h2><p>${[v.breed||v.species,age].filter(Boolean).map(esc).join('，')||'品种和生日待补'}</p>${petLifelineHTML(v,today)}</div><button type="button" class="link-button rc-card-edit" data-life-edit="pet" data-life-id="${esc(v.id)}">编辑档案</button></header>
  ${own.length?`<div class="life-finance-row"><div><small>累计开销</small><strong>${formatMoney(total(own))}</strong></div><div><small>本年开销</small><strong>${formatMoney(total(own.filter(c=>String(c.date).startsWith(year))))}</strong></div><div><small>记录数</small><strong>${own.length}</strong></div></div>`:''}
  ${parts.length?`<section><h3>花在哪里</h3>${shareBarHTML(parts,`${v.title}的开销构成`)}</section>`:''}
  <section class="rd-cost-history"><div class="rd-cost-head"><h3>费用明细 · ${recent.length} 笔</h3>
   ${own.length?`<button type="button" class="link-button" ${presetAttrs('petCost',{petID:v.id,date:today})}>记一笔费用</button>`:''}</div>${recent.length?`<ul class="rc-cost-list">${recent.map(c=>`<li><button type="button" data-life-edit="petCost" data-life-id="${esc(c.id)}" aria-label="编辑开销 ${esc(c.title)}"><time>${esc(c.date)}</time><span><strong>${esc(c.title)}</strong><small>${PET_COST_TYPES[c.costType]||esc(c.costType)}</small></span><b>${formatMoney(c.amount)}</b>${uiIcon('chevron')}</button></li>`).join('')}</ul>`:own.length?'<p class="rc-quiet">没有符合筛选的开销。</p>':`<p class="rc-quiet">还没有记过开销。口粮、疫苗、洗护都可以记在它名下。</p><button type="button" class="secondary-button" ${presetAttrs('petCost',{petID:v.id,date:today})}>给${/^[A-Za-z0-9]/.test(v.title)?' ':''}${lead(v.title)}记第一笔</button>`}</section>
  ${v.notes?`<details class="life-notes"><summary>备注</summary><p>${esc(v.notes)}</p></details>`:''}</article>`;
 };
 const cards=selected?[selected]:pets;
 return strip([
  ['当前范围',selected?esc(selected.title):'全部宠物',`家庭成员 ${pets.length} 只`],
  ['本月开销',formatMoney(total(shown.filter(c=>String(c.date).startsWith(month)))),'按当前月份汇总'],
  ['累计开销',formatMoney(total(shown)),`${shown.length} 条费用记录`],
  ['最大开销',(()=>{const parts=costBreakdown(PET_COST_TYPES,shown);return parts.length?parts.slice().sort((a,b)=>b.total-a.total)[0].label:'—';})(),'按费用类型'],
 ])+toolbar+recordToolbar(desk)+`<div class="rc-pet-grid${cards.length===1?' is-single':''}">${cards.map(card).join('')}</div>${footnote}`;
}
export function donationsHTML(state,filter='all',opts={}) {
 const desk=recordSelection('donations',state,filter,opts);
 const today=calendarDate(),year=desk.chartYear;
 const all=state.donations||[],actual=all.filter(row=>row.date<=today);
 const yearRows=actual.filter(row=>row.date.startsWith(year));
 const shown=desk.rows;
 const lastYear=String(Number(year)-1);
 const cutoff=year===today.slice(0,4)?today.slice(5):'12-31';
 const lastRows=actual.filter(row=>row.date.startsWith(lastYear)&&row.date.slice(5)<=cutoff);
 const sum=rows=>rows.reduce((s,row)=>s+Number(row.amount||0),0);
 const thisTotal=sum(yearRows),lastTotal=sum(lastRows),missing=yearRows.filter(r=>!r.receipt);
 const causes=Object.entries(DONATION_CAUSES).map(([key,label])=>({key,label,count:desk.current.filter(r=>r.cause===key).length})).filter(r=>r.count||r.key===filter);
 const toolbar=`<div class="life-toolbar rd-filters">${chips([['all','全部'],...causes.map(c=>[c.key,c.label+' '+c.count])],filter,'data-life-filter')}${addButton('donation','新增捐赠')}</div>`;
 const footnote='<p class="life-footnote">按实际捐赠日期汇总。票据状态由你登记，捐赠档案不会重复生成支出。</p>';
 const months=Array.from({length:12},(_,i)=>{const key=`${year}-${String(i+1).padStart(2,'0')}`;return {key,total:sum(yearRows.filter(r=>r.date.startsWith(key)))};});
 if(!all.length)return starterHTML({tone:'gift',title:'记录第一份捐赠',note:'按机构和领域整理捐赠，核对每年的捐赠金额与票据。',
  heading:'关心哪个领域',options:[['education','book','助学金、图书角'],['medical','health','个人或项目救助'],['disaster','bell','地震、洪水等应急'],['environment','globe','植树、护河'],['animal','paw','救助站、领养中心'],['community','home','身边的社区项目']]
   .map(([cause,icon,hint])=>({icon,label:DONATION_CAUSES[cause],hint,attrs:presetAttrs('donation',{cause,date:today})})),fallback:addButton('donation','新增捐赠')})+footnote;
 const groups=[...new Set(shown.map(r=>String(r.date).slice(0,4)))];
 const percent=lastTotal>0?Math.round((thisTotal/lastTotal-1)*100):null;
 const comparison=percent==null?'上年同期无记录':percent===0?'与上年同期持平':`较上年同期${percent>0?'增加':'减少'} ${Math.abs(percent)}%`;
 const list=groups.map(key=>{
   const own=shown.filter(r=>r.date.startsWith(key)),past=own.filter(r=>r.date<=today);
   return `<section class="rc-gift-year"><header class="rc-section-head"><h2>${key} 年</h2>
     <p>已发生 ${past.length} 笔 · ${formatMoney(sum(past))}${past.length<own.length?` · ${own.length-past.length} 笔未来记录未计入`:''}</p></header>
     <div class="rc-receipts">${own.map(r=>receiptHTML(r,{cause:DONATION_CAUSES[r.cause]||'其他',attrs:`data-life-edit="donation" data-life-id="${esc(r.id)}"`})).join('')}</div></section>`;
 }).join('');
 return heroHTML({tone:'gift',label:`${year} 年捐赠`,title:yearRows.length?formatMoney(thisTotal):'尚无捐赠',
   note:`${yearRows.length} 笔 · ${comparison}`,
   facts:[['已取得票据',formatMoney(sum(yearRows.filter(r=>r.receipt))),`${yearRows.length-missing.length} 笔`],
     ['待核对票据',formatMoney(sum(missing)),`${missing.length} 笔`],['历年累计',formatMoney(sum(actual)),`${actual.length} 笔`]],
   actions:missing.length?`<button type="button" class="rd-inspect" data-receipt-review="${year}">核对 ${missing.length} 笔票据 ${uiIcon('chevron')}</button>`:'',
   art:sproutsHTML(months,today.slice(0,7),desk.month)})+toolbar+recordToolbar(desk)
 + (shown.length?list:filterEmpty('heart','没有符合筛选的捐赠','清除筛选可以查看历年记录。'))+footnote;
}
export function pensionSnapshot(state,year){
  const rows=(state.pensions||[]).slice().sort((a,b)=>Number(b.year)-Number(a.year));
  const current=rows.find(r=>Number(r.year)===year);
  const through=rows.filter(r=>Number(r.year)<=year);
  const sum=items=>Math.round(items.reduce((n,r)=>n+Math.round(Number(r.contribution||0)*100),0))/100;
  // 账户市值是时点余额。旧档案没有区分留空和 0，采用最近一笔有明确市值的记录。
  const latest=through.find(r=>Number(r.accountValue)>0);
  const basis=latest?sum(through.filter(r=>Number(r.year)<=Number(latest.year))):0;
  const difference=latest&&basis?Math.round((Number(latest.accountValue)-basis)*100)/100:null;
  return {rows,current,through,latest,total:sum(through),basis,difference};
}
export function pensionCardHTML(state,year=Number(calendarDate(new Date()).slice(0,4))) {
  const {rows,current,through,latest,total,basis,difference}=pensionSnapshot(state,year);
  const button=r=>`<button class="link-button" data-life-edit="pensionRecord" data-life-id="${esc(r.id)}">编辑</button>`;
  const add=`<button class="secondary-button" data-life-add="pensionRecord" data-life-preset='{"year":${year}}'>录入 ${year} 年</button>`;
  const update=`<button class="secondary-button" data-life-edit="pensionRecord" data-life-id="${esc(current?.id)}">更新 ${year} 年</button>`;
  const values=[
    [year+' 年缴存',current?formatMoney(current.contribution):'未录入','单独记录，不计入五险一金'],
    ['累计缴存',through.length?formatMoney(total):'—',`截至 ${year} 年 · ${through.length} 份记录`],
    ['最近账户市值',latest?formatMoney(latest.accountValue):'—',latest?latest.year+' 年末':'待录入账户市值'],
    ['市值与缴存差额',difference===null?'—':formatMoney(difference),difference===null?'需同时有市值和缴存记录':`截至 ${latest.year} 年，已记缴存 ${formatMoney(basis)}`]
  ];
  return `<article id="pension-card"><div class="security-panel-heading"><h2>个人养老金</h2>${current?update:add}</div>
   ${rows.length?`<div class="sc-pension-metrics">${values.map(([title,amount,note])=>`<div><span>${title}</span><strong>${amount}</strong><small>${note}</small></div>`).join('')}</div>
   <details><summary>历年缴存 · ${rows.length} 份</summary>${rows.map(r=>`<div class="sc-pension-row"><strong>${Number(r.year)} 年</strong><p>缴存 ${formatMoney(r.contribution)}${r.accountValue?' · 年末市值 '+formatMoney(r.accountValue):''}${r.note?`<br>${esc(r.note)}`:''}</p>${button(r)}</div>`).join('')}</details>`:
   '<p class="security-panel-caption">按年记录自愿缴存和年末市值，独立于五险一金汇总。</p>'}</article>`;
}

export { networkHTML, networkDetailHTML } from './network-view.js?v=20270101.12';