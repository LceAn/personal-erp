import {loanCardHTML} from './loan-view.js?v=20261220.6';
import {travelArt} from './travel-art.js?v=20261220.6';
import {LIFE_FIELDS} from './life-fields.js?v=20261220.6';
export {LIFE_FIELDS};
import {phonePlanRows, phonePlanID, phonePrice} from './phone-plans.js?v=20261220.6';
import { investmentSnapshot } from "./investment-view.js?v=20261220.6";
import { nativeAmount } from "./record-options.js?v=20261220.6";
import {tripAdviceHTML} from './attention.js?v=20261220.6';
import { summarizeLogs, incomeYearSummary, formatMoney, formatCompact, possessionSavingsSnapshot, currentBalance, logDisplayAmount, rateFor } from './model.js?v=20261220.6';
import { calendarDate } from './calendar.js?v=20261220.6';
import {BOOK_STATES, MOVIE_STATES, MOVIE_KINDS, MOVIE_FORMATS, TRIP_STATES, VISION_STATES, POLICY_TYPES, POLICY_STATUS, POLICY_CYCLES, HOLDING_TYPES, DOCUMENT_TYPES, HEALTH_TYPES, LOAN_TYPES, PET_COST_TYPES, DONATION_CAUSES, MEDICATION_STATES, MEDICATION_TYPES, MEDICATION_FORMS, MEDICATION_FREQUENCIES, MEDICATION_UNITS, MEDICATION_LOW_STOCK_DAYS, MEDICATION_EXPIRY_SOON_DAYS, insuranceCoverageMatrix, medicationSnapshot, medicationStockDays, networkSiteNames, networkParentCandidates, networkLocation} from './life-model.js?v=20261220.6';
import { uiIcon } from './icons.js?v=20261220.6';
import { travelCoverage } from './geo-places.js?v=20261220.6';
import { formatTravelStops, travelRoute } from './travel-route.js?v=20261220.6';
import {VEHICLE_PLATE_STYLES} from './vehicle-plates.js?v=20261220.6';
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

export function lifeFormHTML(type,item={},state={}) {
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
  const field=typeof kind==='object'?`<select ${attrs}>${Object.entries(kind).filter(([v])=>v!=='archived').map(([v,l])=>`<option value="${v}" ${String(value)===v?'selected':''}>${l}</option>`).join('')}</select>`
   :kind==='check'?`<label class="life-check"><input ${attrs} type="checkbox" value="true" ${value===true||value==='true'?'checked':''} /><span>${key==='transferable'?'允许转让':key==='travelConditionsConfirmed'?'已核对本次行程符合权益的额外条件（如支付卡、票种、身份）':'是，已取得票据'}</span></label>`
   :kind==='site'?(siteNames.length?`<select ${attrs} required><option value="">选择所属区域</option>${siteNames.map(name=>`<option value="${esc(name)}"${name===location?' selected':''}>${esc(name)}</option>`).join('')}</select>`:`<input ${attrs} required maxlength="200" placeholder="例如家里、公司或房间号" value="${esc(location)}">`)
   :kind==='device'?`<select ${attrs}>${networkParentOptions(state,item.id,location,item.parentID,crossArea)}</select>`
   :kind==='phonePlan'?`<select ${attrs}><option value="">独立计费 / 未加入套餐</option>${phonePlanRows(state).map(plan=>`<option value="${esc(plan.id)}" ${value===plan.id?'selected':''}>${esc(plan.title)}</option>`).join('')}</select>`
   :kind==='holdingAccount'?`<select ${attrs}><option value="">暂不关联</option>${(state.accounts||[]).map(account=>`<option value="${esc(account.id)}" ${value===account.id?'selected':''}>${esc(account.name)}</option>`).join('')}</select>`
   :dynamic[kind]?`<select ${attrs} ${key==='parentID'?'':'required'}>${key==='parentID'?'<option value="">（无上级：作为出口 / 顶层设备）</option>':kind==='vehicle'&&!value&&dynamic.vehicle.length>1?'<option value="" selected disabled>选择车辆</option>':''}${dynamic[kind].length?dynamic[kind].map(([v,l])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(l)}</option>`).join(''):(key==='parentID'?'':'<option value="">（暂无可选项，请先建档）</option>')}</select>`
   :kind==='routeStops'?`<textarea ${attrs} rows="4" maxlength="4000" placeholder="上海&#10;苏州&#10;杭州">${esc(formatTravelStops(Array.isArray(value)?value:[]))}</textarea><small class="life-meta">按顺序每行填一站。需要精确标记时可写「地点 | 经度, 纬度」。留空时沿用档案里的行程地名。</small>`
   :kind==='tel'?`<input ${attrs} required type="tel" maxlength="40" autocomplete="off" placeholder="可带国际区号，如 +86" value="${esc(value)}" />`
   :kind==='plate'?`<input ${attrs} type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(value)}" />`
   :kind==='textarea'?`<textarea ${attrs} rows="${type==='phone'?3:4}" maxlength="${type==='phone'?1000:6000}">${esc(value)}</textarea>`
   :`<input ${attrs} type="${['money','rating','number'].includes(kind)?'number':kind}" value="${esc(value)}" ${key==='title'?(type==='phone'?'maxlength="200"':'required maxlength="200"'):''} ${['money','rating','number'].includes(kind)?`min="0" max="${kind==='rating'?5:kind==='money'?1e9:key==='year'?9999:key==='mileageKm'?1e7:100000}" step="${kind==='number'?(key==='year'||key.endsWith('Km')||key.endsWith('Months')?1:.01):kind==='rating'?.5:.01}"`:''} ${kind==='date'?'min="1900-01-01"':''} ${kind==='text'?'maxlength="200"':''} />`;
  return `<label class="${kind==='textarea'||kind==='routeStops'||type==='trip'&&['title','places','travelConditionsConfirmed'].includes(key)||['vehicle','vehicleCost','networkDevice','networkSite'].includes(type)&&key==='title'?'span-two':''}">${label}${field}</label>`;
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
  ['wallet','计费与套餐',['planID','billingCycle','billingAmount','billingCurrency','nextBillingDate','expiresAt']],
  ['file','SIM 资料与备注',['iccid','notes']],
 ],phonePlan:[
  ['wallet','套餐与计费',['title','carrier','billingCycle','billingAmount','billingCurrency','nextBillingDate']],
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
 if(!sections)return LIFE_FIELDS[type].map(renderField).join('');
 const fields=Object.fromEntries(LIFE_FIELDS[type].map(field=>[field[0],renderField(field)]));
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
const empty=(type,note)=>`<div class="life-empty">${uiIcon(type==='book'?'book':type==='trip'?'travel':'target')}<h3>${type==='book'?'留一格给下一本好书':type==='trip'?'下一次出发，从一个目的地开始':'把想实现的生活写下来'}</h3><p>${note}</p><button class="primary-button" data-life-add="${type}"${type==="book"?" data-primary-inline":""}>＋ 新增${names[type]}</button></div>`;
const chips=(list,active,attr)=>`<div class="life-tabs" role="group" aria-label="内容筛选">${list.map(([key,label])=>`<button ${attr}="${key}" class="${active===key?'active':''}" aria-pressed="${active===key}">${label}</button>`).join('')}</div>`;
const metrics=rows=>`<div class="life-metrics">${rows.map(([label,value,note])=>`<article><small>${label}</small><strong>${value}</strong><span>${note||''}</span></article>`).join('')}</div>`;
const actions=(type,row)=>`<div class="life-card-actions"><button class="secondary-button" data-life-edit="${type}" data-life-id="${esc(row.id)}">编辑${type==='book'?' / 更新进度':''}</button><button class="link-button" data-life-archive="${type}" data-life-id="${esc(row.id)}">${row.status==='archived'?'恢复':'归档'}</button></div>`;
const SEARCH_LABELS={books:['搜索书名、作者或分类','搜索书名、作者、分类'],trips:['搜索旅行、目的地或愿景','搜索名称、目的地、笔记']};
const search=(view,query)=>{const [aria,placeholder]=SEARCH_LABELS[view]||SEARCH_LABELS.trips;return `<label class="life-search">${uiIcon('sliders')}<input type="search" data-life-search="${view}" aria-label="${aria}" placeholder="${placeholder}" value="${esc(query)}" /></label>`;};
const isCompleted=row=>(row.status==='archived'?row.archivedFrom:row.status)==='completed';
const match=(row,q)=>!q||[row.title,row.author,row.destination,row.category,row.notes,row.number,row.carrier,row.country].join(' ').toLocaleLowerCase().includes(q.toLocaleLowerCase());
// 书籍封面同样走豆瓣；取不到时保留原来的色块封面。
function bookCoverImg(row,enabled=true){
  const title=String(row.title||'').trim();
  if(!enabled||!title)return '';
  return `<img src="/api/poster?type=book&title=${encodeURIComponent(title)}" alt="" loading="lazy" decoding="async" />`;
}
export function booksHTML(state,filter='all',query='',opts={}) {
 const all=state.books||[],active=all.filter(b=>b.status!=='archived');
 const rows=all.filter(r=>(filter==='archived'?r.status==='archived':r.status!=='archived'&&(filter==='all'||r.status===filter))&&match(r,query));
 return metrics([['在读',active.filter(r=>r.status==='reading').length,'把进度留在每一页'],['想读',active.filter(r=>r.status==='planned').length,'下一本的候选'],['已读',active.filter(r=>r.status==='completed').length,'读完的书与笔记']])+`<div class="life-toolbar" data-topbar>${chips([['all','全部'],['reading','在读'],['planned','想读'],['completed','已读'],['paused','暂放'],['archived','归档']],filter,'data-life-filter')}${search('books',query)}<button class="primary-button" data-life-add="book" data-primary-inline>＋ 新增书籍</button></div><div class="book-shelf">${rows.map((r,i)=>`<article class="card book-card"><div class="book-cover tone-${i%4}"><span>${esc(r.category||'我的书架')}</span><h3>${esc(r.title)}</h3><small>${esc(r.author||'作者未填')}</small>${uiIcon('book')}${bookCoverImg(r,opts.posterSource!=='off')}</div><div class="book-card-body"><div class="life-card-heading"><strong>${esc(r.title)}</strong><span class="status-tag">${BOOK_STATES[r.status]||'想读'}</span></div><p class="muted">${esc(r.author||'作者未填')}</p><div class="life-progress"><i style="width:${r.totalPages?Math.min(100,r.currentPage/r.totalPages*100):0}%"></i></div><p class="life-meta">${r.totalPages?`${r.currentPage} / ${r.totalPages} 页`:'尚未填写页数'}${isCompleted(r)&&r.finishedAt?` · ${esc(r.finishedAt)} 读完`:''}${r.rating?` · ${r.rating} / 5 分`:''}</p>${r.notes?`<details class="life-notes"><summary>阅读笔记</summary><p>${esc(r.notes)}</p></details>`:''}${actions('book',r)}</div></article>`).join('')}</div>${rows.length?'':empty('book',query?'没有匹配的书，试试其他关键词。':'收下想读的书，记录进度、评分和读后的想法。')}`;
}
// 电影：以「看过」为主视图——评分、观看日期、观后感都围绕"已经看完"这件事，
// 想看的片子进候选区，不参与观看统计。
const movieStars=rating=>{const value=Math.max(0,Math.min(5,Math.round(Number(rating)||0)));return value?`<span class="movie-stars" role="img" aria-label="评分 ${value} / 5"><b>${'★'.repeat(value)}</b><i>${'☆'.repeat(5-value)}</i></span>`:'<span class="movie-stars is-empty">未评分</span>';};
// 海报走本地接口现查现缓存：前端只写 src，不需要为补一张图改电影档案。
// 查不到时接口返回 404，app.js 的捕获监听会把 img 摘掉，露出底下的胶片图标。
// 自己没打分时退回豆瓣评分，避免整排卡片都是「未评分」。
function movieRatingCell(row,showDouban=true){
  if(Number(row.rating)>0)return movieStars(row.rating);
  const d=Number(row.doubanRating)||0;
  return showDouban&&d>0?`<span class="movie-stars is-douban" title="豆瓣评分">豆瓣 ${d.toFixed(1)}</span>`:movieStars(row.rating);
}
function moviePosterImg(row,enabled=true){
  const title=String(row.title||'').trim();
  if(!enabled||!title)return '';
  // 有豆瓣 ID 就按 ID 取：搜索接口被风控时这条路径仍然可用。
  const src=/^(https?:|\/)/.test(String(row.poster||''))?row.poster
    :(row.doubanID?`/api/poster?id=${encodeURIComponent(row.doubanID)}&type=movie${posterVersion?`&pv=${posterVersion}`:''}`
    :`/api/poster?title=${encodeURIComponent(title)}&year=${encodeURIComponent(row.year||'')}${posterVersion?`&pv=${posterVersion}`:''}`);
  return `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" />`;
}

// 电影统计：今年/累计的部数与时长、平均评分。指标卡与视图拆开，
// 这样页面能把指标铺满整行，下面再做「电影库 | 购票记录」两栏。
function movieStats(state){
 const all=state.movies||[];
 const watched=all.filter(row=>row.status==='watched');
 const year=calendarDate(new Date()).slice(0,4);
 const thisYear=watched.filter(row=>String(row.watchedAt||'').startsWith(year));
 const rated=all.filter(row=>Number(row.rating)>0);
 const avg=rated.length?rated.reduce((sum,row)=>sum+Number(row.rating),0)/rated.length:0;
 const sumMinutes=rows=>rows.reduce((sum,row)=>sum+Number(row.runtime||0),0);
 const asHours=m=>m?`${(m/60).toFixed(1)} 小时`:'—';
 const thisMinutes=sumMinutes(thisYear),allMinutes=sumMinutes(watched);
 return {all,watched,thisYear,rated,avg,thisMinutes,allMinutes,thisHours:asHours(thisMinutes),allHours:asHours(allMinutes)};
}

export function movieMetricsHTML(state,opts={}){
 const s=movieStats(state);
 const ticket=Number(opts.ticketTotal)||0;
 return metrics([
  ['今年看过',s.thisYear.length,`累计 ${s.watched.length} 部`],
  ['平均评分',s.avg?s.avg.toFixed(1):'—',s.rated.length?`${s.rated.length} 部有评分`:'还没有评分'],
  ['今年观影',s.thisHours,s.thisMinutes?`合计 ${s.thisMinutes} 分钟`:'补记片长后统计'],
  ['总观影时长',s.allHours,s.allMinutes?`${s.allMinutes} 分钟 · ${s.watched.length} 部`:'补记片长后统计'],
  ['累计票钱',ticket?formatMoney(ticket):'—','来自账单购票记录'],
 ]);
}

let posterVersion='';
/** 重拉海报后调用：给图片地址加时间戳，绕开浏览器缓存。 */
export function bumpPosterVersion(value){posterVersion=String(value||Date.now());}

export function moviesHTML(state,filter='all',query='',yearPick='all',opts={}){
 const all=state.movies||[];
 const q=String(query||'').trim().toLocaleLowerCase('zh-CN');
 const matched=row=>!q||[row.title,row.director,row.genre,row.notes].join(' ').toLocaleLowerCase('zh-CN').includes(q);
 // 年份维度按「观看时间」切，不是上映年份——想看的是「我哪年看的」。
 const watchYearOf=row=>String(row.watchedAt||'').slice(0,4)||'none';
 const countOf=status=>all.filter(row=>row.status===status).length;
 // 「全部」不再排除归档：归档只是标记，不该让人以为数据丢了。
 const byStatus=filter==='all'?all:all.filter(row=>row.status===filter);
 const kindPick=opts.kind||'all';
 const kindOf=row=>row.kind||'film';
 const kindCounts=id=>({all:all.length,film:all.filter(r=>kindOf(r)==='film').length,series:all.filter(r=>kindOf(r)==='series').length,documentary:all.filter(r=>kindOf(r)==='documentary').length}[id]);
 const rows=byStatus.filter(row=>(kindPick==='all'||kindOf(row)===kindPick)&&(yearPick==='all'||watchYearOf(row)===yearPick)&&matched(row))
  .sort((a,b)=>String(b.watchedAt||'').localeCompare(String(a.watchedAt||''))||String(b.id).localeCompare(String(a.id)));
 const filters=[['all',`全部 ${all.length}`],['watched',`看过 ${countOf('watched')}`],['wishlist',`想看 ${countOf('wishlist')}`],['archived',`已归档 ${countOf('archived')}`]];
 // 观影年份：只有真有「未记日期」的片子时才多一档，不制造空选项。
 const watchYears=[...new Set(all.map(watchYearOf).filter(y=>y!=='none'))].sort((a,b)=>String(b).localeCompare(String(a)));
 const hasUndated=all.some(row=>watchYearOf(row)==='none');
 const yearFilters=[['all','全部年份'],...watchYears.map(y=>[y,`${y} 年`]),...(hasUndated?[['none','未记日期']]:[])];
 return `<div class="life-toolbar"><div class="life-filter-stack">${chips(filters,filter,'data-life-filter')}<div class="life-year-tabs"><span>影视类型</span>${chips([['all',`全部 ${kindCounts('all')}`],['film',`电影 ${kindCounts('film')}`],['series',`剧集 ${kindCounts('series')}`],['documentary',`纪录片 ${kindCounts('documentary')}`]],kindPick,'data-life-kind')}</div>${yearFilters.length>1?`<div class="life-year-tabs"><span>观影年份</span>${chips(yearFilters,yearPick,'data-life-year')}</div>`:''}</div><label class="life-search">${uiIcon('search')}<input type="search" data-life-search="movies" aria-label="搜索电影" placeholder="搜索片名、导演或分类" value="${esc(query||'')}" /></label><button class="primary-button" data-life-add="movie" data-primary-inline>＋ 新增影视</button></div>`
 +`<div class="life-grid movie-grid">${rows.map(row=>`<article class="card movie-card"><div class="movie-poster">${uiIcon('film')}${moviePosterImg(row,opts.posterSource!=='off')}</div><div class="movie-body"><div class="life-card-heading"><strong>${esc(row.title)}</strong><span class="status-tag">${MOVIE_STATES[row.status]||'看过'}</span></div><p class="life-meta"><span class="movie-kind-tag kind-${kindOf(row)}">${MOVIE_KINDS[kindOf(row)]||'电影'}</span>${[row.year||'',row.genre||'',row.director?`导演 ${esc(row.director)}`:''].filter(Boolean).join(' · ')||'年份、类型与导演待补'}</p><div class="movie-facts">${row.status==='watched'?`${movieRatingCell(row,opts.showDoubanRating!==false)}<small>${row.watchedAt?esc(row.watchedAt):'未记日期'}</small><small>${MOVIE_FORMATS[row.format]||'—'}</small>${row.runtime?`<small>${row.runtime} 分钟</small>`:''}`:`<small>还没看${row.year?` · ${row.year} 年上映`:''}</small>`}</div><div class="movie-actions">${actions('movie',row)}</div></div></article>`).join('')}</div>`
 +(rows.length?'':`<div class="life-empty">${uiIcon('film')}<h3>${q?'没有匹配的电影':yearPick!=='all'?'这个年份还没有片':'把看过的片子记下来'}</h3><p>${q?'换个片名、导演或类型再试。':yearPick!=='all'?'换个年份，或者把这部电影的上映年份补上。':'记下评分、观看日期和一句话观后感，年终能回看这一年看了什么。'}</p><button class="primary-button" data-life-add="movie" data-primary-inline>＋ ${q||yearPick!=='all'?'新增电影':'记录第一部'}</button></div>`);
}
function tripLedger(state,id){
 const originals=new Set(state.logs.filter(r=>r.kind==='expense'&&r.tripID===id).map(r=>r.id));
 return state.logs.filter(r=>originals.has(r.id)||(r.kind==='purchaseRefund'&&originals.has(r.refundOfID)));
}
export function tripSpending(state,id){return summarizeLogs(state,tripLedger(state,id));}
function tripExpenseDays(state,logs){
 const days=new Map();
 for(const log of [...logs].sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt))){
  const day=calendarDate(log.occurredAt);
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
  <div class="travel-detail-actions"><button class="primary-button" data-life-edit="trip" data-life-id="${id}">编辑行程资料</button><button class="link-button" data-life-archive="trip" data-life-id="${id}">${trip.status==='archived'?'恢复行程':'归档行程'}</button></div>`;
 }
 const logs=tripLedger(state,trip.id);
 const spent=summarizeLogs(state,logs);
 const remaining=trip.budget-spent.expense;
 return `<section class="travel-expense-summary" aria-label="开销汇总">
  <div class="travel-detail-facts"><div><small>已记账开销</small><strong>${formatMoney(spent.expense)}</strong></div><div><small>计划预算</small><strong>${trip.budget?formatMoney(trip.budget):'未设置'}</strong></div><div><small>${trip.budget&&remaining<0?'超出预算':'预算剩余'}</small><strong>${trip.budget?formatMoney(Math.abs(remaining)):'—'}</strong></div></div>
  ${trip.budget?`<div class="life-progress ${remaining<0?'is-over':''}"><i style="width:${Math.max(0,Math.min(100,spent.expense/trip.budget*100))}%"></i></div>`:''}</section>
  <section class="travel-detail-loglist"><h3>关联流水 <small>${spent.logCount} 笔${spent.refunded?' · 已扣除退款 '+formatMoney(spent.refunded):''}</small></h3>
  ${logs.length?tripExpenseDays(state,logs):'<p class="life-meta">这趟行程还没有关联的支出。</p>'}</section>
  <div class="travel-detail-actions"><button class="primary-button" data-trip-expense="${id}">记旅行开销</button><button class="secondary-button" data-trip-link="${id}">关联已有支出</button></div>`;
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
  <div class="travel-rail-head"><h2>我的行程</h2><label class="travel-state-filter"><select aria-label="行程状态" data-travel-status><option value="all">全部状态</option>${Object.entries(TRIP_STATES).map(([value,label])=>`<option value="${value}" ${value===filter?'selected':''}>${label}</option>`).join('')}</select>${uiIcon('expand')}</label></div>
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
   return `${travelArt(null)}<div class="trip-intro"><h2>旅行足迹</h2><div class="trip-map-numbers">${stats.map(([n,label])=>`<span><b>${n}</b>${label}</span>`).join('')}</div></div>`;
 }
 const days=tripDays(trip),spent=state?.logs?tripSpending(state,trip.id):null;
 const date=trip.startDate&&trip.endDate&&trip.startDate.slice(0,4)===trip.endDate.slice(0,4)?trip.startDate.slice(0,4)+'.'+shortTripDate(trip):tripDateLabel(trip);
 const meta=[date,days>0&&days+' 天',tripTransport[trip.travelMode],Number(trip.travelers)>1&&trip.travelers+' 人'].filter(Boolean);
 return `${travelArt(trip)}<div class="trip-intro">
  <div class="trip-meta"><span class="trip-state is-${esc(trip.status)}">${esc(TRIP_STATES[trip.status])}</span>${esc(meta.join(' · '))}</div>
  <h2>${esc(trip.title)}</h2>
  <div class="trip-head-actions"><button type="button" data-travel-detail="${esc(trip.id)}" aria-haspopup="dialog">${uiIcon('file')}行程资料</button>
  <button type="button" data-travel-detail="${esc(trip.id)}" data-trip-costs aria-haspopup="dialog">${uiIcon('wallet')}${spent?.logCount?'开销 '+formatMoney(spent.expense):trip.budget?'预算 '+formatMoney(trip.budget):'旅行开销'}${uiIcon('chevron')}</button></div>
 </div>`;
}

export function tripRoutePanelHTML(trip,route,selectedStop){
 if(!trip)return '';
 const unlocated=route.stops.filter(stop=>!stop.point).length;
 const status=[route.stops.length+' 站',route.loop?'往返':'',unlocated?unlocated+' 站待定位':''].filter(Boolean).join(' · ');
 return `<section class="travel-route-panel" aria-label="选中行程的站点">
  <header><h3>行程路线 <small>${esc(status)}</small></h3><button class="link-button" type="button" data-edit-route="${esc(trip.id)}">${uiIcon('edit')}编辑路线</button></header>
  ${route.stops.length?`<ol class="travel-route-stops">${route.stops.map(stop=>{
    const last=stop.number===route.stops.length;
    const detail=!stop.point?'待定位':last&&route.loop?'返抵':stop.number===1?'出发':last?'抵达':stop.precision==='region'?'区域中心':stop.precision==='pin'?'手动定位':'';
    const content=`<i>${stop.number}</i><span>${esc(stop.name)}${detail?`<small>${detail}</small>`:''}</span>`;
    return `<li>${stop.point?`<button type="button" data-route-stop="${stop.number}" aria-pressed="${stop.number===selectedStop}">${content}</button>`:`<span class="travel-stop-unlocated">${content}</span>`}</li>`;
   }).join('')}</ol>`:'<p class="travel-map-empty">点击「编辑路线」添加站点。</p>'}
 </section>`;
}

export function tripMapLegendHTML(route){
 if(!route)return '<span class="atlas-key"><i></i>已到访<i></i>计划中</span>';
 if(route.paths.length)return '<span class="travel-line-key"><i></i>站点连线示意</span>';
 return `<span>${route.located.length?'已定位站点':'路线站点待补充'}</span>`;
}

export function tripsHTML(state,filter='all',query='',options={}) {
 const all=state.trips||[];
 const rows=visibleTrips(state,filter,query);
 const trip=all.find(row=>row.id===options.tripID);
 const route=travelRoute(trip);
 const coverage=options.coverage||travelCoverage(all);
 const pickerRows=rows.some(row=>row.id===trip?.id)||!trip?rows:[trip,...rows];
 return `<div class="travel-workspace">
  ${tripListHTML(state,filter,query,options,coverage)}
  <article class="card travel-map">
   <div id="travel-map-heading" aria-live="polite">${tripMapHeadingHTML(trip,route,coverage,state)}</div>
   ${tripPickerHTML(pickerRows,trip?.id||'')}
   ${travelMapHTML(options,route,coverage)}
   <div id="travel-route-content">${tripRoutePanelHTML(trip,route,options.stop||0)}</div>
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


export function visionsHTML(state,filter='all',query='') {
 const today=calendarDate(new Date());
 const possessions=(state.possessions||[]).filter(r=>r.purchaseStatus==='planned'&&match({...r,title:r.name},query));
 const visions=state.visions||[];
 const KIND_LABEL={goal:'生活目标',experience:'想体验',subscription:'计划订阅'};
 const KIND_ICON={goal:'target',experience:'sparkles',subscription:'repeat'};
 const PRIORITY={high:'优先安排',medium:'普通',low:'稍后考虑'};
 const days=date=>Math.round((new Date(date+'T00:00:00')-new Date(today+'T00:00:00'))/86400000);
 const active=visions.filter(r=>r.status==='active');
 const upcoming=active.filter(r=>r.targetDate).sort((a,b)=>String(a.targetDate).localeCompare(String(b.targetDate)))[0];
 // 最近的一个目标日期可能已经过去，直接显示负数读起来很怪，按逾期区间换个说法。
 const upcomingLabel=(()=>{if(!upcoming)return '—';const d=days(upcoming.targetDate);return d<0?`逾期 ${Math.abs(d)} 天`:d===0?'今天':`${d} 天`;})();
 const completed=visions.filter(r=>r.status==='completed');

 const pick=visions.filter(r=>{
   if(!match(r,query))return false;
   if(filter==='archived')return r.status==='archived';
   if(r.status==='archived')return false;
   if(['goal','experience','subscription'].includes(filter))return r.kind===filter;
   return true;
 });

 const money0=v=>formatMoney(v).replace(/\.00$/,'');
 const cardHTML=r=>{
   const d=r.targetDate?days(r.targetDate):null;
   const state=isCompleted(r)?(r.completedAt?`已于 ${esc(r.completedAt)} 实现`:'已实现')
     :d===null?'日期待定'
     :d>0?`还有 ${d} 天`
     :d===0?'就在今天'
     :`已逾期 ${Math.abs(d)} 天`;
   const tone=isCompleted(r)?'is-done':d!==null&&d<0?'is-overdue':d!==null&&d<=30?'is-soon':'';
   return `<article class="card vision-card kind-${r.kind}"><header class="vision-head"><span class="vision-kind">${uiIcon(KIND_ICON[r.kind]||'target')}${KIND_LABEL[r.kind]||'愿景'}</span><span class="vision-priority prio-${r.priority||'medium'}">${PRIORITY[r.priority||'medium']}</span><span class="status-tag">${VISION_STATES[r.status]||'进行中'}</span></header><h3>${esc(r.title)}</h3><p class="vision-when ${tone}">${r.targetDate?`目标 ${esc(r.targetDate)} · `:''}${state}</p>${r.targetAmount?`<div class="vision-money"><strong>${money0(r.targetAmount)}</strong><small>参考预算</small></div>`:''}${r.notes?`<p class="vision-note" title="${esc(r.notes)}">${esc(r.notes)}</p>`:''}<footer class="vision-actions">${actions('vision',r)}</footer></article>`;
 };

 const shopHTML=r=>{const p=possessionSavingsSnapshot(state,r);return `<article class="card vision-card kind-shopping"><header class="vision-head"><span class="vision-kind">${uiIcon('box')}购物愿望</span><span class="status-tag">购买计划</span></header><h3>${esc(r.name)}</h3><p class="vision-when">${p.targetDate?`目标 ${esc(p.targetDate)} · `:''}还差 ${money0(p.remaining)}</p><div class="vision-money"><strong>${money0(p.target)}</strong><small>${esc(p.fundingAccount?.name||'未关联储蓄账户')}</small></div><div class="life-progress"><i style="width:${Math.min(100,p.progressPercent)}%"></i></div><p class="vision-note">进度按单件目标计算，同一账户资金不能重复用于多个愿望。</p><footer class="vision-actions"><button class="secondary-button" data-edit-record="${esc(r.id)}" data-record-type="possession">编辑购买计划</button></footer></article>`;};

 // 全部视图按类型分组，切到某个类型时只剩一组，避免小标题冗余。
 const groups=[
   {id:'goal',label:'生活目标',hint:'想达成的状态',rows:pick.filter(r=>r.kind==='goal')},
   {id:'experience',label:'想体验',hint:'想亲眼看看的事',rows:pick.filter(r=>r.kind==='experience')},
   {id:'subscription',label:'计划订阅',hint:'还在考虑的会员与服务',rows:pick.filter(r=>r.kind==='subscription')},
 ];
 const showShop=filter==='all'||filter==='shopping';
 const shopBlock=showShop&&possessions.length?`<section class="vision-section"><header><h2>购物愿望</h2><p>来自实物资产的购买计划，进度按储蓄账户计算</p></header><div class="vision-grid">${possessions.map(shopHTML).join('')}</div></section>`:'';
 const goalBlocks=groups.filter(g=>g.rows.length&&(!['shopping'].includes(filter))).map(g=>`<section class="vision-section"><header><h2>${g.label}<b>${g.rows.length}</b></h2><p>${g.hint}</p></header><div class="vision-grid">${g.rows.map(cardHTML).join('')}</div></section>`).join('');
 const hasContent=Boolean(shopBlock||goalBlocks);
 const blank=!query&&!visions.length&&!possessions.length;
 const emptyHTML=`<div class="vision-empty"><div class="vision-empty-icons">${uiIcon('target')}${uiIcon('sparkles')}${uiIcon('repeat')}</div><h3>${query?'没有匹配的愿景':'把想要的生活写下来'}</h3><p>${query?'换个关键词试试。':'分成三类更容易推进：要达成的状态、想亲眼看看的事、还在犹豫的订阅。'}</p><div class="vision-empty-actions"><button class="primary-button" data-life-add="vision" data-vision-kind="goal">＋ 生活目标</button><button class="secondary-button" data-life-add="vision" data-vision-kind="experience">＋ 想体验</button><button class="secondary-button" data-life-add="vision" data-vision-kind="subscription">＋ 计划订阅</button></div></div>`;

 if(blank)return `<div class="vision-hero">${uiIcon('target')}<div><h2>还没有写下任何愿景</h2><p>愿景不是待办清单，它回答「我想过成什么样」。选一个方向开始，之后随时可以改。</p><div class="vision-empty-actions"><button class="primary-button" data-life-add="vision" data-vision-kind="goal">＋ 生活目标</button><button class="secondary-button" data-life-add="vision" data-vision-kind="experience">＋ 想体验</button><button class="secondary-button" data-life-add="vision" data-vision-kind="subscription">＋ 计划订阅</button></div></div></div>`;

 return metrics([
   ['进行中',active.length,visions.filter(r=>r.status==='paused').length?`另有 ${visions.filter(r=>r.status==='paused').length} 项暂缓`:'暂无暂缓项'],
   ['最近到期',upcomingLabel,upcoming?esc(upcoming.title):'还没有设日期的目标'],
   ['已实现',completed.length,'保存实现日期与过程'],
   ['购物愿望',(state.possessions||[]).filter(r=>r.purchaseStatus==='planned').length,'沿用实物资产的购买计划'],
 ])
 +`<div class="life-toolbar"><div class="life-filter-stack">${chips([['all','全部'],['goal','生活目标'],['experience','想体验'],['subscription','计划订阅'],['shopping','购物愿望'],['archived','归档']],filter,'data-life-filter')}</div>${search('visions',query)}<button class="primary-button" data-life-add="vision" data-vision-kind="goal">＋ 新建愿景</button></div>`
 +(hasContent?shopBlock+goalBlocks:emptyHTML);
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
 return `<div class="review-intro"><div><span>${year} / YEAR IN REVIEW</span><h2>留住这一年的积累</h2><p>${year>Number(calendarDate(reference).slice(0,4))?'未来年份，实际记录尚未发生':`按发生日期统计至 ${d.end}，未发生的未来流水不计入。`}</p></div><button class="secondary-button" data-export-review>导出年度回顾</button></div>`+metrics([['已记账收入',formatMoney(s.income),`${s.logCount} 条实际日期流水`],['已记账支出',formatMoney(s.expense),'转账与还款不重复计为消费'],['收支结余',formatMoney(s.net),'收入 − 支出']])+`<div class="review-financial"><article class="card review-chart"><div class="panel-heading"><div><h3>每个月的足迹</h3><p>已记账收入与支出 · 人民币</p></div><span class="review-chart-legend">收入 <i></i> 支出 <i></i></span></div><div class="review-months">${d.months.map(m=>`<div><span class="review-bars" title="${m.month} 收入 ${formatMoney(m.income)} / 支出 ${formatMoney(m.expense)}"><i style="height:${m.income/max*100}%"></i><i style="height:${m.expense/max*100}%"></i></span><small>${Number(m.month.slice(5))}月</small></div>`).join('')}</div><details class="life-notes"><summary>查看逐月金额</summary>${d.months.map(m=>`<div class="review-month-row"><span>${m.month}</span><strong class="tone-green">${formatMoney(m.income)}</strong><strong class="tone-red">${formatMoney(m.expense)}</strong></div>`).join('')}</details></article><article class="card review-payroll"><h3>收入与保障</h3>${[[p.estimatedNetMonths?'工资实发（含测算）':'工资实发',p.netSalary],['个人五险一金',p.personalBenefits],['单位五险一金',p.employerBenefits],['已扣 / 已缴个税',p.actualTax]].map(([label,value])=>`<div><span>${label}</span><strong>${unknown(value)}</strong></div>`).join('')}<p>工资单与缴费档案按已填月份汇总，未录入不视为零；保障金额不额外计入账本收入。${p.estimatedNetMonths?` ${p.estimatedNetMonths} 个月含工资测算，请补录真实工资单后核对。`:''}${p.incompleteNetMonths?' 工资资料存在缺项，当前为部分金额。':''}${p.hasUnknownBenefits?' 缴费档案存在缺项，合计仅含已填项目。':''}</p><button class="link-button" data-review-income>查看年度薪税 →</button></article></div><div class="review-life-grid">${achievements('读完的书',d.books,'补充读完日期后，会出现在对应年份。')}${achievements('完成的旅程',d.trips,'以返程日期归入相应年度。')}${achievements('实现的愿景',d.visions,'记录实现日期，留下这一年的成果。')}</div><article class="card review-writing"><div class="panel-heading"><div><h3>写给这一年的自己</h3><p>每年独立保存；未保存文字会保留在当前标签页中</p></div></div><form id="annual-review-form"><div class="form-grid"><label>这一年的收获<textarea name="wins" rows="4" maxlength="6000">${esc(d.review.wins)}</textarea></label><label>想记住的经验<textarea name="lessons" rows="4" maxlength="6000">${esc(d.review.lessons)}</textarea></label><label class="span-two">下一年的愿望<textarea name="nextYear" rows="3" maxlength="6000">${esc(d.review.nextYear)}</textarea></label></div><div class="review-save-row"><span id="review-save-status" role="status">${d.review.updatedAt?'已保存年度文字':'还没有保存年度文字'}</span><button type="submit" class="primary-button">保存年度回顾</button></div></form></article>`;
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
const lifeEmpty=(icon,title,note,attr,actionLabel='新增')=>`<div class="life-empty">${uiIcon(icon)}<h3>${title}</h3><p>${note}</p><button class="primary-button" ${attr}>＋ ${actionLabel}</button></div>`;
// 默认标签别省：有三个调用点漏传 label，列表里直接渲染出「undefined」按钮。
const editAction=(type,label='编辑')=>row=>`<div class="life-card-actions"><button class="secondary-button" data-life-edit="${type}" data-life-id="${esc(row.id)}">${label}</button></div>`;
const daysUntil=day=>{if(!day)return null;const today=calendarDate(new Date());return Math.round((new Date(day+'T12:00:00Z')-new Date(today+'T12:00:00Z'))/86400000);};

export function insuranceHTML(state,filter='all') {
 const all=state.insurancePolicies||[],active=all.filter(r=>r.status==='active');
 const rows=all.filter(r=>filter==='all'||r.status===filter);
 const annualCost=active.filter(r=>r.cycle!=='single').reduce((s,r)=>s+r.premium*(r.cycle==='monthly'?12:1),0);
 const singleCount=active.filter(r=>r.cycle==='single').length;
 const dueSoon=active.filter(r=>r.nextDueDate&&r.cycle!=='single'&&daysUntil(r.nextDueDate)<=90).length;
 const coverage=active.reduce((s,r)=>s+(r.coverage||0),0);
 const matrix=insuranceCoverageMatrix(state);
 const matrixHTML=matrix.length?`<article class="card settings-card" style="margin-top:13px"><div class="card-heading"><div><h2>家庭保障矩阵</h2><p>按被保人汇总各险种保额；核心人身险（寿险 / 重疾 / 医疗 / 意外）无保额时提示缺口。</p></div></div><div class="doc-list">${matrix.map(row=>`<article class="doc-row"><div class="doc-row-main"><strong>${esc(row.name)}</strong><small>${row.policies} 张生效保单 · 保额合计 ${formatMoney(row.totalCoverage)} · 年化保费 ${formatMoney(row.annualPremium)}</small></div><div class="doc-row-dates"><span>${Object.entries(POLICY_TYPES).filter(([t])=>row.byType[t]>0).map(([t,l])=>`${l} ${formatCompact(row.byType[t])}`).join(' · ')||'仅财产险'}</span>${row.gaps.length?`<span class="tone-red">缺 ${row.gaps.join(' / ')}</span>`:'<span class="tone-green">核心险种齐全</span>'}</div></article>`).join('')}</div></article>`:'';
 return `${matrixHTML}`+metrics([
  ['年化保费',formatMoney(annualCost),singleCount?`另含趸缴保单 ${singleCount} 张`:'按生效保单的缴费周期年化'],
  ['生效保单',active.length,`共 ${all.length} 张档案`],
  ['90 天内待续保',dueSoon,dueSoon?'续保日临近，留意扣款':'近期没有续保'],
  ['生效总保额',formatMoney(coverage),'保障额度合计，详见各保单条款'],
 ])+`<div class="life-toolbar" data-topbar>${chips([['all','全部'],['active','生效中'],['lapsed','停缴'],['expired','已到期']],filter,'data-life-filter')}<button class="primary-button" data-life-add="policy" data-primary-inline>＋ 新增保单</button></div>
 <div class="life-grid">${rows.map(r=>{const due=daysUntil(r.nextDueDate);return `<article class="card life-record-card"><div class="life-card-heading">${uiIcon('shield')}<span class="status-tag ${r.status==='active'?'':'is-muted'}">${POLICY_STATUS[r.status]||'生效中'}</span></div><h3>${esc(r.title)}</h3><p class="life-meta">${POLICY_TYPES[r.insType]||'其他'}${r.insurer?' · '+esc(r.insurer):''}${r.insured?' · 被保人 '+esc(r.insured):''}</p>
 <div class="life-finance-row"><div><small>保障额度</small><strong>${r.coverage?formatMoney(r.coverage):'未填'}</strong></div><div><small>保费</small><strong>${r.premium?formatMoney(r.premium):'未填'}<small> / ${POLICY_CYCLES[r.cycle]||'年缴'}</small></strong></div><div><small>下次缴费</small><strong class="${r.status==='active'&&r.cycle!=='single'&&due!==null&&due<=30?'tone-red':''}">${r.cycle==='single'?'趸缴':r.nextDueDate||'未填'}</strong></div></div>
 ${r.effectiveAt||r.expiresAt?`<p class="life-meta">保障期间 ${r.effectiveAt||'?'} → ${r.expiresAt||'长期'}</p>`:''}
 ${r.policyNumber?`<p class="life-meta">保单号 ${esc(r.policyNumber)}</p>`:''}${r.notes?`<details class="life-notes"><summary>保障范围与备注</summary><p>${esc(r.notes)}</p></details>`:''}${editAction('policy','编辑保单')(r)}</article>`;}).join('')}</div>
 ${rows.length?'':lifeEmpty('shield','把家庭的保障网记录下来','寿险、重疾、医疗、意外与车险保单集中管理；续保日前会出现在日历与提醒里。','data-life-add="policy" data-primary-inline','新增保单')}
 <p class="life-footnote">保单只是保障档案，不改变净资产；实际缴费请在收支账本记账。</p>`;
}

export function investmentsHTML(state,filter='all') {
 const snapshot=investmentSnapshot(state), all=state.investments||[];
 const rows=snapshot.rows.filter(row=>filter==='all'||row.item.holdType===filter);
 const assetTypes=Object.entries(HOLDING_TYPES).map(([id,label])=>[id,label,all.filter(item=>item.holdType===id).length]);
 const accountName=id=>state.accounts.find(account=>account.id===id)?.name||(id?'找不到关联账户':'未关联账户');
 const allocation=(label,items,name)=>`<section><h3>${label}</h3>${items.map(item=>`<div class="investment-allocation-row"><span>${esc(name(item.key))}</span><strong>${formatCompact(item.amount)}</strong><small>${(item.share*100).toFixed(1)}%</small><progress max="1" value="${Math.min(1,item.share)}" aria-label="${esc(name(item.key))}占比"></progress></div>`).join('')||'<p class="data-caption">暂无可汇总市值</p>'}</section>`;
 return metrics([
  ['持仓市值',snapshot.valueCount?formatCompact(snapshot.value):'—',`${snapshot.valueCount} / ${all.length} 项有估值及汇率 · 折合人民币`],
  ['投入成本',snapshot.costCount?formatCompact(snapshot.cost):'—',`${snapshot.costCount} / ${all.length} 项已填成本及汇率`],
  ['浮动盈亏',snapshot.gain==null?'—':formatCompact(snapshot.gain),snapshot.gainBasis?`${(snapshot.gain/snapshot.gainBasis*100).toFixed(1)}% · ${snapshot.gainCount} 项资料齐全`:'待补成本或估值'],
  ['估值待更新',snapshot.stale+snapshot.undated,`${snapshot.stale} 项超过 90 天 · ${snapshot.undated} 项日期待补`],
 ])+`<div class="life-toolbar" data-topbar>${chips([['all','全部'],...assetTypes.filter(row=>row[2]).map(([id,label,count])=>[id,label+' '+count])],filter,'data-life-filter')}<button class="primary-button" data-life-add="holding" data-primary-inline>＋ 新增持仓</button></div>
 ${all.length?`<article class="card investment-allocation"><div class="card-heading"><div><h2>市值分布</h2><p>按全部持仓的已知市值统计。缺少价格 ${snapshot.unpriced} 项，缺少汇率 ${snapshot.unrated} 项。</p></div><button class="secondary-button" data-view="assets" data-asset-target="accounts">核对账户与汇率</button></div><div class="investment-allocation-grid">
 ${allocation('按资产类别',snapshot.byType,key=>HOLDING_TYPES[key]||'其他')}
 ${allocation('按计价币种',snapshot.byCurrency,key=>key)}
 ${allocation('按关联账户',snapshot.byAccount,accountName)}
 </div></article>`:''}
 <div class="life-grid">${rows.map(row=>{
  const r=row.item,linkedAccount=state.accounts.find(account=>account.id===r.accountID),display=value=>value==null?'—':esc(nativeAmount(value,row.currency));
  return `<article class="card life-record-card"><div class="life-card-heading">${uiIcon('wallet')}<span class="status-tag">${HOLDING_TYPES[r.holdType]||'其他'}</span></div><h3>${esc(r.title)}</h3>
  <p class="life-meta">${row.quantity} 份 · ${esc(row.currency)} · ${r.valuedAt?'估值日 '+esc(r.valuedAt):'估值日期待填'}${row.valuationAge==='stale'?' · 估值超过 90 天':''}${!row.rated?' · 缺人民币汇率':''}</p>
  <div class="life-finance-row"><div><small>市值（原币）</small><strong>${display(row.value)}</strong></div><div><small>成本（原币）</small><strong>${display(row.cost)}</strong></div><div><small>浮动盈亏</small><strong class="${row.gain>0?'tone-green':row.gain<0?'tone-red':''}">${display(row.gain)}</strong></div></div>
  ${r.accountID?`<p class="life-meta">关联账户 ${linkedAccount?`<button type="button" class="link-button" data-account-ledger="${esc(linkedAccount.id)}">${esc(linkedAccount.name)} ↗</button>`:esc(accountName(r.accountID))}</p>`:''}${r.notes?`<details class="life-notes"><summary>持仓备注</summary><p>${esc(r.notes)}</p></details>`:''}${editAction('holding','更新持仓')(r)}</article>`;
 }).join('')}</div>
 ${rows.length?'':lifeEmpty('wallet',all.length?'当前类别没有持仓':'还没有持仓','维护数量、成本单价和估值日期，以便比较组合。','data-life-add="holding" data-primary-inline','新增持仓')}
 <p class="life-footnote">成本与市值使用同一参考汇率折算。持仓看板独立于净资产，已入账资金在账户余额中查看。</p>`;
}

export function documentsHTML(state,filter='all') {
 const all=(state.documents||[]).slice().sort((a,b)=>String(a.expiresAt).localeCompare(String(b.expiresAt)));
 const rows=all.filter(r=>{const d=daysUntil(r.expiresAt);return filter==='all'||filter==='expired'&&d<0||filter==='soon'&&d>=0&&d<=90||filter==='valid'&&d>90;});
 const expired=all.filter(r=>daysUntil(r.expiresAt)<0).length,soon=all.filter(r=>{const d=daysUntil(r.expiresAt);return d>=0&&d<=90;}).length;
 const mask=n=>n&&n.length>2?'••••'+n.slice(-2):(n||'未填号码');
 return metrics([
  ['证件与档案',all.length,'身份证、护照、驾照、保单与合同'],
  ['30 / 90 天内到期',all.filter(r=>{const d=daysUntil(r.expiresAt);return d>=0&&d<=30;}).length+' / '+soon,'到期前按提前量提醒'],
  ['已过期',expired,expired?'请尽快换发或更新档案':'全部在有效期内'],
  ['长期有效',all.filter(r=>daysUntil(r.expiresAt)>365).length,'一年内无需处理'],
 ])+`<div class="life-toolbar" data-topbar>${chips([['all','全部'],['soon','90 天内到期'],['expired','已过期'],['valid','长期有效']],filter,'data-life-filter')}<button class="primary-button" data-life-add="document" data-primary-inline>＋ 新增证件</button></div>
 <div class="doc-list">${rows.map(r=>{const d=daysUntil(r.expiresAt);return `<article class="doc-row ${d<0?'is-expired':d<=30?'is-soon':''}"><div class="doc-row-main"><strong>${esc(r.title)}</strong><small>${DOCUMENT_TYPES[r.docType]||'其他'}${r.issuer?' · '+esc(r.issuer):''} · ${mask(r.number)}</small></div><div class="doc-row-dates"><span>签发 ${r.issuedAt||'—'}</span><span>到期 ${esc(r.expiresAt)}</span></div><span class="status-tag ${d<0?'tone-red':d<=30?'':'is-muted'}">${d<0?'已过期 '+Math.abs(d)+' 天':d===0?'今天到期':d+' 天后到期'}</span>${editAction('document','编辑证件')({id:r.id}).replace('secondary-button','link-button')}</article>`;}).join('')}</div>
 ${rows.length?'':lifeEmpty('box','重要的证件，值得一张到期时间表','到期提醒会按每张证件的提前天数出现在日历与消息中心。','data-life-add="document" data-primary-inline','新增证件')}
 <p class="life-footnote">证件号码仅保存末两位预览；数据只存在你自己的服务器上。</p>`;
}

export function healthHTML(state,filter='all',reference=new Date()) {
 const today=calendarDate(reference),year=today.slice(0,4);
 const all=(state.healthRecords||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const current=all.filter(r=>String(r.date).startsWith(year));
 const actual=current.filter(r=>calendarDate(r.date)<=today);
 const rows=current.filter(r=>filter==='all'||r.healthType===filter);
 const cost=value=>value==null||value===''||!Number.isFinite(Number(value))?null:Number(value);
 const amount=(value)=>value===null?'—':formatMoney(value);
 const sum=(rows,key)=>{
  const values=rows.map(row=>cost(row[key])).filter(value=>value!==null);
  return values.length?values.reduce((total,value)=>total+value,0):null;
 };
 const selfYear=sum(actual,'costSelf'),reimbYear=sum(actual,'costReimbursed');
 const total=selfYear===null&&reimbYear===null?null:(selfYear||0)+(reimbYear||0);
 const types=Object.entries(HEALTH_TYPES).map(([key,label])=>({key,label,count:current.filter(r=>r.healthType===key).length})).filter(r=>r.count);
 const lastYear=String(Number(year)-1);
 const lastAll=all.filter(r=>String(r.date).startsWith(lastYear)&&calendarDate(r.date).slice(5)<=today.slice(5));
 const lastSelf=sum(lastAll,'costSelf');
 return metrics([
  [year+' 年自费医疗',amount(selfYear),`截至 ${today} · ${actual.length} 条记录`],
  ['上年同期自费',amount(lastSelf),lastSelf!==null&&selfYear!==null?(selfYear<=lastSelf?`较同期少 ${formatMoney(lastSelf-selfYear)}`:`较同期多 ${formatMoney(selfYear-lastSelf)}`):'同期金额待补录'],
  ['医保 / 商保报销',amount(reimbYear),total>0&&reimbYear!==null&&selfYear!==null?`报销覆盖 ${Math.round(reimbYear/total*100)}%`:'按已登记金额'],
  ['医疗总花费',amount(total),'汇总已登记的自费与报销'],
  ['全部年份记录',all.length,'历史记录保留在档案中'],
 ])+`<div class="life-toolbar" data-topbar>${chips([['all','全部 '+rows.length],...types.map(r=>[r.key,r.label+' '+r.count])],filter,'data-life-filter')}<button class="primary-button" data-life-add="healthRecord" data-primary-inline>＋ 新增健康记录</button></div>
 <div class="health-list">${rows.map(r=>`<article class="health-row"><div class="doc-row-main"><strong>${esc(r.title)}</strong><small>${HEALTH_TYPES[r.healthType]||'其他'}${r.institution?' · '+esc(r.institution):''} · ${esc(r.date)}</small>${r.notes?`<small>${esc(r.notes)}</small>`:''}</div><div class="health-amounts"><span>自费 <strong class="tone-red">${amount(cost(r.costSelf))}</strong></span>${r.costReimbursed?`<span>报销 <strong class="tone-green">${amount(cost(r.costReimbursed))}</strong></span>`:''}${editAction('healthRecord','编辑记录')({id:r.id}).replace('secondary-button','link-button')}</div></article>`).join('')}</div>
 ${rows.length?'':lifeEmpty('shield','健康是本金，也值得记账','就诊、体检、牙科、购药与疫苗：自费与报销分开记，年底看得清。','data-life-add="healthRecord" data-primary-inline','新增健康记录')}
 <p class="life-footnote">健康档案独立汇总，不自动生成账本支出；如需计入月度预算，请同时在收支账本记账。</p>`;
}

// ── 药物管理 ────────────────────────────────────────────────
// 只回答三个问题：还剩多少、还能吃几天、什么时候过期。
// 不做每日服药打卡——那会把「记录成本」压到药盒之上，坚持不下来。
export function medicationsHTML(state,filter='all') {
 const all=(state.medications||[]).slice().sort((a,b)=>String(a.expiresAt).localeCompare(String(b.expiresAt)));
 const snap=medicationSnapshot(state);
 const lowIDs=new Set(snap.lowStockRows.map(r=>r.id)),soonIDs=new Set(snap.expiringSoonRows.map(r=>r.id)),expiredIDs=new Set(snap.expiredRows.map(r=>r.id));
 const rows=all.filter(r=>{
  if(filter==='active')return r.status==='active';
  if(filter==='low')return lowIDs.has(r.id);
  if(filter==='soon')return soonIDs.has(r.id);
  if(filter==='expired')return expiredIDs.has(r.id);
  if(filter==='finished')return r.status!=='active';
  return true;
 });
 const unitOf=r=>MEDICATION_UNITS[r.stockUnit]||'片';
 const expiring=r=>{const d=daysUntil(r.expiresAt);return d===null?'':d<0?`已过期 ${Math.abs(d)} 天`:d===0?'今天到期':`${d} 天后到期`;};
 return metrics([
  ['药品档案',snap.total+' 份','长期用药、常备药与保健品'],
  ['服用中',snap.active+' 种','按库存 ÷ 每日用量推算剩余天数'],
  ['该补药了',snap.lowStock,snap.lowStock?'剩余不足 '+MEDICATION_LOW_STOCK_DAYS+' 天，可以安排复诊或下单':'库存都还够用'],
  [MEDICATION_EXPIRY_SOON_DAYS+' 天内过期',snap.expiringSoon,snap.expiringSoon?'服用前先核对效期':'暂无临期药品'],
  ['已过期',snap.expired,snap.expired?'请清理药箱，不要再服用':'药箱里没有过期药'],
  ['用药人',snap.people.length,snap.people.length?snap.people.slice(0,4).join(' / '):'填写用药人后按人归类'],
 ])+`<div class="life-toolbar" data-topbar>${chips([['all','全部 '+all.length],['active','服用中 '+snap.active],['low','该补药了 '+snap.lowStock],['soon','临近过期 '+snap.expiringSoon],['expired','已过期 '+snap.expired],['finished','已停用 '+(all.length-snap.active)]],filter,'data-life-filter')}<button class="primary-button" data-life-add="medication" data-primary-inline>＋ 新增药品</button></div>
 <div class="life-grid med-grid">${rows.map(r=>{
  const days=medicationStockDays(r),low=lowIDs.has(r.id),expired=expiredIDs.has(r.id);
  const bar=days===null?null:Math.max(0,Math.min(100,Math.round(days/30*100)));
  return `<article class="card life-record-card ${expired?'is-expired':''}"><div class="life-card-heading">${uiIcon('pill')}<span class="status-tag ${r.status==='active'?'':'is-muted'}">${MEDICATION_STATES[r.status]||'服用中'}</span>${low?'<span class="status-tag tone-red">该补了</span>':''}</div><h3>${esc(r.title)}</h3><p class="life-meta">${MEDICATION_TYPES[r.medType]||'其他'} · ${MEDICATION_FORMS[r.dosageForm]||'其他'}${r.spec?' · '+esc(r.spec):''}${r.forWhom?' · '+esc(r.forWhom):''}</p><p class="life-meta">${r.dosage?esc(r.dosage)+' · ':''}${MEDICATION_FREQUENCIES[r.frequency]||'每日一次'}</p>
  <div class="med-stock"><div class="med-stock-head"><span>剩余 <strong>${Number(r.stock)||0}</strong> ${unitOf(r)}</span><em class="${low?'tone-red':''}">${days===null?'按需服用':'约 '+days+' 天'}</em></div>${bar===null?'':`<div class="life-progress ${low?'is-over':''}"><i style="width:${bar}%"></i></div>`}</div>
  <p class="life-meta ${expired?'tone-red':''}">有效期 ${esc(r.expiresAt)}${expiring(r)?' · '+expiring(r):''}</p>${r.prescriber?`<p class="life-meta">${esc(r.prescriber)}</p>`:''}${r.notes?`<details class="life-notes"><summary>用法与注意事项</summary><p>${esc(r.notes)}</p></details>`:''}${editAction('medication','编辑药品')(r)}</article>`;
 }).join('')}</div>
 ${rows.length?'':lifeEmpty('pill','把家里的药，理成一张清单','慢性病长期用药、常备药和保健品：剩余量、可服天数和效期一次看清。','data-life-add="medication" data-primary-inline','新增药品')}
 <p class="life-footnote">剩余天数按「库存 ÷ 每日消耗」估算，只作补药参考；实际用量请遵医嘱。药品档案不产生账本支出，买药请在账本另记一笔。</p>`;
}

// ── 贷款 / 车辆 / 宠物 / 公益 / 养老金 ─────────────────────────
// 贷款剩余以负债账户余额为准；车辆、宠物与公益成本独立汇总，不动账本。
export function loansHTML(state,filter='all',focus='') {
 const loans=state.loans||[];
 const balanceAccounts=new Map((state.accounts||[]).filter(account=>account.kind==='liability').map(account=>[account.id,account]));
 const current=loans.find(loan=>loan.id===focus);
 const rows=current?[current]:loans.filter(row=>filter==='all'||row.loanType===filter);
 const balances=new Map([...balanceAccounts].map(([id,account])=>[id,Math.max(0,currentBalance(state,id)||0)*rateFor(state,account.currency)]));
 const linked=loans.filter(loan=>balanceAccounts.has(loan.accountID));
 const unlinked=[...balanceAccounts.values()].filter(account=>!linked.some(loan=>loan.accountID===account.id));
 const remaining=linked.reduce((sum,loan)=>sum+balances.get(loan.accountID),0);
 const principal=loans.reduce((sum,loan)=>sum+Number(loan.principal||0),0);
 const reduced=linked.reduce((sum,loan)=>sum+Math.max(0,Number(loan.principal||0)-balances.get(loan.accountID)),0);
 const setup=balanceAccounts.size===0?'data-setup-liability':unlinked.length?'data-life-add="loan"':'';
 const addLabel=balanceAccounts.size===0?'建立负债账户':'新增贷款档案';
 const loanCard=loan=>{
  const account=balanceAccounts.get(loan.accountID);
  const schedules=account?(state.commitments||[]).filter(row=>row.kind==='debtService'&&row.liabilityAccountID===account.id&&row.isActive!==false):[];
  return loanCardHTML(loan,account,balances.get(loan.accountID),schedules.length===1?schedules[0]:null,current,esc);
 };
 return (loans.length>1&&!current?metrics([
  ['剩余本金',linked.length?formatMoney(remaining):'—','已关联贷款的负债余额 · 折合人民币'],
  ['原始本金',formatMoney(principal),`${loans.length} 份贷款档案 · 折合人民币`],
  ['本金已减少',linked.length?formatMoney(reduced):'—','原始本金与账面余额的差额'],
 ]):'')+`<div class="life-toolbar" data-topbar><div>${current?`<a class="link-button" href="#loans">← 全部贷款档案</a>`:loans.length===1&&filter==='all'?'':chips([['all','全部'],...Object.entries(LOAN_TYPES).filter(([kind])=>loans.some(loan=>loan.loanType===kind))],filter,'data-life-filter')}</div>
 <div class="loan-toolbar-actions"><button class="secondary-button" data-asset-jump="accounts" data-asset-kind="liability">核对负债账户</button>${setup?`<button class="primary-button" ${setup}>＋ ${addLabel}</button>`:''}</div></div>
 <div class="lp-list">${rows.map(loanCard).join('')}</div>
 ${!current&&unlinked.length?`<details class="card loan-unlinked"><summary>${unlinked.length} 个负债账户可补充贷款档案</summary>${unlinked.map(account=>`<div class="loan-linked-account"><strong>${esc(account.name)}</strong><button class="link-button" data-life-add="loan" data-loan-account="${esc(account.id)}">关联此账户 →</button></div>`).join('')}</details>`:''}
 ${rows.length?'':lifeEmpty('wallet','贷款档案','先建立负债账户，再补充贷款本金、利率和还款期限。',setup||'data-asset-jump="accounts"',setup?addLabel:'核对账户余额')}
 <p class="life-footnote">贷款档案使用账户账面余额。房贷等按月偿还时，可在 <button class="link-button" data-asset-jump="commitments">周期收支</button> 登记月供和本期偿还本金。</p>`;
}
const costBreakdown=(types,costs)=>Object.entries(types).map(([key,label])=>{const total=costs.filter(c=>c.costType===key).reduce((s,c)=>s+c.amount,0);return total?{label,total,count:costs.filter(c=>c.costType===key).length}:null;}).filter(Boolean);
export function petsHTML(state,filter='all') {
 const pets=state.pets||[],costs=state.petCosts||[];
 const year=calendarDate(new Date()).slice(0,7);
 const selected=filter==='all'?null:pets.find(v=>v.id===filter);
 const shown=selected?costs.filter(c=>c.petID===selected.id):costs;
 const yearCost=costs.filter(c=>String(c.date).startsWith(year)).reduce((s,c)=>s+c.amount,0);
 return metrics([
  ['家庭成员',pets.length,pets.map(p=>p.title).join('、')||'还没有宠物档案'],
  ['本月开销',formatMoney(costs.filter(c=>String(c.date).startsWith(year)).reduce((s,c)=>s+c.amount,0)),'按当前月份汇总'],
  ['累计开销',formatMoney(shown.reduce((s,c)=>s+c.amount,0)),`${shown.length} 条费用记录`],
  ['最大开销',(()=>{const parts=costBreakdown(PET_COST_TYPES,shown);return parts.length?parts.slice().sort((a,b)=>b.total-a.total)[0].label:'—';})(),'按费用类型'],
 ])+`<div class="life-toolbar" data-topbar>${chips([['all','全部'],...pets.map(v=>[v.id,v.title])],filter,'data-life-filter')}<button class="secondary-button" data-life-add="pet" data-primary-inline>＋ 新增宠物</button><button class="primary-button" data-life-add="petCost">＋ 记宠物开销</button></div>
 <div class="life-grid">${pets.map(v=>{const own=costs.filter(c=>c.petID===v.id),parts=costBreakdown(PET_COST_TYPES,own);const age=v.birthday?Math.floor((Date.now()-new Date(v.birthday+'T12:00:00Z'))/3.15576e10):null;return `<article class="card life-record-card"><div class="life-card-heading">${uiIcon('shield')}<span class="status-tag">${esc(v.species||'宠物')}</span></div><h3>${esc(v.title)}</h3><p class="life-meta">${esc(v.breed||'品种未填')}${age!==null?` · ${age} 岁`:''}${v.adoptedAt?` · ${v.adoptedAt} 到家`:''}</p>
 <div class="life-finance-row"><div><small>累计开销</small><strong>${formatMoney(own.reduce((s,c)=>s+c.amount,0))}</strong></div><div><small>本年开销</small><strong>${formatMoney(own.filter(c=>String(c.date).startsWith(year.slice(0,4))).reduce((s,c)=>s+c.amount,0))}</strong></div><div><small>记录数</small><strong>${own.length}</strong></div></div>
 ${parts.length?`<div class="trip-log-link" style="flex-direction:column;align-items:stretch;gap:4px">${parts.map(p=>`<span>${p.label} ×${p.count} <strong>${formatMoney(p.total)}</strong></span>`).join('')}</div>`:''}
 ${own.length?`<details class="life-notes"><summary>最近 5 条开销</summary>${own.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5).map(c=>`<div class="trip-log-link"><span>${esc(c.date)} · ${PET_COST_TYPES[c.costType]||c.costType}</span><strong>${formatMoney(c.amount)}</strong></div>`).join('')}</details>`:''}
 <div class="life-card-actions"><button class="secondary-button" data-life-edit="pet" data-life-id="${esc(v.id)}">编辑档案</button></div></article>`;}).join('')}</div>
 ${pets.length?'':lifeEmpty('shield','它的一生，也值得一本账','食粮、医疗、美容与寄养：独立汇总，年底看得清。','data-life-add="pet" data-primary-inline','新增宠物')}
 <p class="life-footnote">宠物开销独立汇总，不自动生成账本支出。</p>`;
}
export function donationsHTML(state,filter='all') {
 const all=(state.donations||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const year=calendarDate(new Date()).slice(0,4);
 const yearRows=all.filter(r=>String(r.date).startsWith(year));
 const rows=(filter==='all'?all:all.filter(r=>r.cause===filter)).filter(r=>filter==='all'||true);
 const shown=filter==='all'?all:all.filter(r=>r.cause===filter);
 const causes=Object.entries(DONATION_CAUSES).map(([key,label])=>({key,label,count:all.filter(r=>r.cause===key).length,total:all.filter(r=>r.cause===key).reduce((s,r)=>s+r.amount,0)})).filter(r=>r.count);
 const lastYear=String(Number(year)-1),lastRows=all.filter(r=>String(r.date).startsWith(lastYear));
 const thisTotal=yearRows.reduce((s,r)=>s+r.amount,0),lastTotal=lastRows.reduce((s,r)=>s+r.amount,0);
 const withReceipt=yearRows.filter(r=>r.receipt).reduce((s,r)=>s+r.amount,0);
 const incomeTotal=Number(incomeYearSummary(state,year)?.cashIncome)||0;
 const taxCap=incomeTotal*0.3;
 return metrics([
  [year+' 年捐赠',formatMoney(yearRows.reduce((s,r)=>s+r.amount,0)),`${yearRows.length} 笔`],
  ['累计捐赠',formatMoney(all.reduce((s,r)=>s+r.amount,0)),`${all.length} 笔`],
  ['有票据',`${all.filter(r=>r.receipt).length} / ${all.length}`,'公益票据可在个税综合所得中扣除'],
  ['关注领域',causes.length,causes.slice().sort((a,b)=>b.total-a.total)[0]?.label||'—'],
 ])+`<div class="life-toolbar" data-topbar>${chips([['all','全部'],...causes.map(c=>[c.key,c.label+' '+c.count])],filter,'data-life-filter')}<button class="primary-button" data-life-add="donation" data-primary-inline>＋ 新增捐赠</button></div>
 <div class="health-list">${shown.map(r=>`<article class="health-row"><div class="doc-row-main"><strong>${esc(r.title)}</strong><small>${DONATION_CAUSES[r.cause]||'其他'}${r.organization?' · '+esc(r.organization):''} · ${esc(r.date)}${r.receipt?' · ✓ 有票据':''}</small></div><div class="health-amounts"><span><strong class="tone-green">${formatMoney(r.amount)}</strong></span>${editAction('donation','编辑捐赠')({id:r.id}).replace('secondary-button','link-button')}</div></article>`).join('')}</div>
 ${shown.length?'':lifeEmpty('incoming','善意也值得被认真记录','按领域与机构记录每一笔捐赠；保留票据，年度汇算可依法扣除。','data-life-add="donation" data-primary-inline','新增捐赠')}
 <article class="card settings-card" style="margin-top:13px"><div class="card-heading"><div><h2>年度对比与抵税</h2><p>抵税上限按已记账收入估算（实际以应纳税所得额为准）；只有取得捐赠票据的部分可以扣除。</p></div></div>
 <div class="life-metrics">${[[`${year} 年`,formatMoney(thisTotal),`${yearRows.length} 笔`],[`${lastYear} 年`,formatMoney(lastTotal),`${lastRows.length} 笔`],['同比',lastTotal>0?((thisTotal>=lastTotal?'+':'')+((thisTotal/lastTotal-1)*100).toFixed(0)+'%'):'—',lastTotal>0?(thisTotal>=lastTotal?'增加':'减少')+' '+formatMoney(Math.abs(thisTotal-lastTotal)):'上年无记录'],['可抵税',formatMoney(withReceipt),incomeTotal?`上限约 ${formatMoney(taxCap)}${withReceipt>taxCap?' · 超出部分不可扣':''}`:'录入收入后估算上限']].map(([l,v,n])=>`<article><small>${l}</small><strong>${v}</strong><span>${n}</span></article>`).join('')}</div></article>
 <p class="life-footnote">境内公益捐赠凭票据在综合所得应纳税所得额 30% 以内扣除；票据请与记录一并保存。</p>`;
}
export function pensionCardHTML(state) {
 const rows=(state.pensions||[]).slice().sort((a,b)=>Number(b.year)-Number(a.year));
 const year=Number(calendarDate(new Date()).slice(0,4));
 const current=rows.find(r=>Number(r.year)===year);
 const cap=12000;
 const totalContribution=rows.reduce((s,r)=>s+r.contribution,0);
 const totalValue=rows.reduce((s,r)=>s+r.accountValue,0);
 const latest=rows[0];
 const progress=current?Math.min(100,current.contribution/cap*100):0;
 return `<article class="card settings-card" id="pension-card" style="margin-top:14px"><div class="card-heading"><div><h2>个人养老金（第三支柱）</h2><p>每年缴存上限 ${formatMoney(cap)}，可享个税递延优惠；一年一条记录。</p></div><button class="secondary-button" data-life-add="pensionRecord">＋ ${current?'更新':'缴存'} ${year} 年</button></div>
 <div class="life-metrics">${[[`今年缴存`,current?formatMoney(current.contribution):'未缴存',current?`${(current.contribution/cap*100).toFixed(0)}% · 上限剩余 ${formatMoney(Math.max(0,cap-current.contribution))}`:`上限 ${formatMoney(cap)} · 税前工资的 6% 与 12000 取低`],['累计缴存',formatMoney(totalContribution),`${rows.length} 个年度`],['账户市值',latest?formatMoney(latest.accountValue):'待录入',latest?`最近更新 ${latest.year} 年末`:'按最近年末估值'],['累计收益',totalContribution?formatMoney(totalValue-totalContribution):'—',totalContribution?`${((totalValue-totalContribution)/totalContribution*100).toFixed(1)}%`:'补齐市值后计算']].map(([l,v,n])=>`<article><small>${l}</small><strong>${v}</strong><span>${n}</span></article>`).join('')}</div>
 ${current?`<div class="life-progress" style="margin:10px 0 4px"><i style="width:${progress}%"></i></div><p class="life-meta">${year} 年缴存进度 ${progress.toFixed(0)}%</p>`:''}
 ${rows.length>1?`<details class="life-notes" style="margin-top:8px"><summary>历年缴存</summary>${rows.map(r=>`<div class="trip-log-link"><span>${r.year} 年</span><strong>${formatMoney(r.contribution)}${r.accountValue?` · 市值 ${formatMoney(r.accountValue)}`:''}</strong></div>`).join('')}</details>`:''}
 <p class="life-footnote">缴存记录独立保存；实际资金请在账户明细中的受限账户反映，不重复计入净资产。</p></article>`;
}


export { networkHTML, networkDetailHTML } from './network-view.js?v=20261220.6';
