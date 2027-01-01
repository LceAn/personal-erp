import {english,localText as say} from './locale.js?v=20270101.12';
import {membershipOccurrence} from './recurrence.js?v=20270101.12';
import {policyKey} from './billing-sources.js?v=20270101.12';
import {resolvedRenewal} from './renewal-match.js?v=20270101.12';
import {hasPremiumDue} from './life-model.js?v=20270101.12';
import {recordIntro} from './record-start.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { formatMoney, formatCompact } from './model.js?v=20270101.12';

// 档案类页面的主视觉。每一页对应一件真实的东西：证件、药板、就诊年历、宠物牌、
// 捐赠票据、保障格、持仓色块、还款格子墙、书脊、愿景时间线。
// 这里只负责画：传进来的都是各页面已经算好的数字，不读账本，也不写账本。
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const noon=day=>Date.parse(String(day).slice(0,10)+'T12:00:00Z')/864e5;
export const daysBetween=(from,to)=>Math.round(noon(to)-noon(from));
export const addDays=(day,count)=>new Date((noon(day)+count)*864e5).toISOString().slice(0,10);
export const monthOffset=(day,offset)=>{const [y,m]=String(day).split('-').map(Number),n=y*12+m-1+offset;return `${Math.floor(n/12)}-${String(n%12+1).padStart(2,'0')}`;};
// 放款日到今天走满了几个月；不足一个月不算。
export const elapsedMonths=(start,today)=>{const [a,b,c]=start.split('-').map(Number),[y,m,d]=today.split('-').map(Number);return Math.max(0,(y-a)*12+m-b-(d<c?1:0));};
const hash=text=>[...String(text)].reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,7);
const money0=value=>formatMoney(value).replace(/\.00$/,'');
// 保障格只有七八十像素宽：按「万 / 亿」取短，完整金额放在悬停提示里。
export const shortAmount=value=>{
  const n=Math.abs(Number(value)||0),trim=(x,digits)=>Number(x.toFixed(digits)).toLocaleString('zh-CN');
  if(english())return n>=1e9?trim(n/1e9,2)+'B':n>=1e6?trim(n/1e6,2)+'M':n>=1e3?trim(n/1e3,1)+'K':trim(n,0);
  return n>=1e8?trim(n/1e8,2)+' 亿':n>=1e4?trim(n/1e4,n>=1e7?0:n>=1e6?1:2)+' 万':trim(n,0);
};
// 一年以内说天数，更久说年月：「还有 1050 天」没人能心算。
export const spanLabel=(from,to)=>{
  const days=daysBetween(from,to);if(days<=365)return `${days} 天`;
  const months=elapsedMonths(from,to),rest=months%12;return `${Math.floor(months/12)} 年${rest?` ${rest} 个月`:''}`;
};
// 正常状态不打标签，只标例外；颜色只用来区分轻重。
export const tagHTML=(tone,label)=>`<span class="rc-tag" data-tone="${tone}">${esc(label)}</span>`;

// 「新增」按钮带上类型预设：只影响表单里先填好什么，保存仍由用户确认。
export const presetAttrs=(type,preset={})=>`data-life-add="${type}" data-life-preset="${esc(JSON.stringify(preset))}"`;

export function heroHTML({tone,label='',title,note='',facts=[],art='',actions='',tag='section'}){
  return `<${tag} class="rc-hero" data-tone="${tone}"><div class="rc-hero-copy">${label?`<p class="rc-hero-label">${label}</p>`:''}<h2>${title}</h2>${note?`<p class="rc-hero-note">${note}</p>`:''}
    ${facts.length?`<dl class="rc-facts">${facts.map(([name,value,detail])=>`<div><dt>${name}</dt><dd>${value}</dd>${detail?`<dd class="rc-fact-note">${detail}</dd>`:''}</div>`).join('')}</dl>`:''}${actions}</div>${art?`<div class="rc-hero-art">${art}</div>`:''}</${tag}>`;
}

export const templatesHTML=(heading,options,fallback='')=>`<div class="rc-starter-body"><h3>${heading}</h3><div class="rc-templates">${options.map(item=>`<button type="button" class="rc-template" ${item.attrs}><span class="rc-template-icon">${uiIcon(item.icon)}</span><span><strong>${esc(item.label)}</strong><small>${esc(item.hint)}</small></span></button>`).join('')}</div>${fallback}</div>`;
export function starterHTML({tone,title,note,heading='选择一种开始',options,fallback=''}){
  return `<div class="life-empty rc-starter rd-start" data-starter="${esc(tone)}">
    ${recordIntro(tone,esc(title),esc(note))}
    ${templatesHTML(heading,options,fallback)}
    <p class="rd-readonly">当前账本为只读，暂无记录可查看。</p>
  </div>`;
}

// 时间轴上的标签排布：标签从针的顶端向右伸出（靠近右边缘的向左伸）。
// 从右往左放，挡在标签前面的针一定更矮，所以针不会穿过别人的文字。
export function railLanes(lefts,{width,endAt}){
  const span=left=>left>endAt?[left-width,left]:[left,left+width];
  const lanes=new Array(lefts.length).fill(0),placed=[];
  const order=lefts.map((left,i)=>({left,i})).sort((a,b)=>b.left-a.left||b.i-a.i);
  for(const {left,i} of order){
    const [from,to]=span(left);let lane=0;
    for(const other of placed){
      const [a,b]=span(other.left);
      if(from<b&&a<to)lane=Math.max(lane,other.lane+1);
    }
    lanes[i]=lane;placed.push({left,lane});
  }
  return lanes;
}

// 日期扎堆时把相邻的合并成一根针，保证最多叠 maxLanes 层。items 需按位置排好序。
export function clusterPins(items,place,{width,endAt,maxLanes=4}){
  for(let gap=0;;gap+=1.5){
    const groups=[];
    for(const item of items){const left=place(item),last=groups.at(-1);if(last&&left-last.left<gap)last.items.push(item);else groups.push({left,items:[item]});}
    const lanes=railLanes(groups.map(group=>group.left),{width,endAt});
    if(gap>width||Math.max(0,...lanes)<maxLanes)return groups.map((group,i)=>({...group,lane:lanes[i]}));
  }
}

/* ── 证件 ─────────────────────────────────────────── */
const DOC_ART={
  passport:'<circle cx="32" cy="32" r="21"/><ellipse cx="32" cy="32" rx="9" ry="21"/><path d="M11 32h42M14.5 21h35M14.5 43h35"/>',
  visa:'<circle cx="32" cy="32" r="22" stroke-dasharray="3 3"/><circle cx="32" cy="32" r="15"/><path d="M20 32h24M24 26h16M24 38h16"/>',
  idcard:'<circle cx="32" cy="23" r="10"/><path d="M13 54c1-13 8-19 19-19s18 6 19 19"/>',
  license:'<circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="6"/><path d="M11 27c13-5 29-5 42 0M27 36l-7 14M37 36l7 14"/>',
  vehicle:'<path d="M9 40V30l7-3 6-11h20l7 11 7 3v10M9 40h46M19 27h27"/><circle cx="19" cy="41" r="5.5"/><circle cx="45" cy="41" r="5.5"/>',
  policy:'<path d="M32 8 52 15v16c0 13-9 21-20 25C21 52 12 44 12 31V15Z"/><path d="m23 32 7 7 12-14"/>',
  contract:'<path d="M16 8h24l9 9v39H16ZM39 8v10h10M23 27h19M23 34h19M23 41h9"/><path d="M31 49c3-6 5-5 4-1s2 3 4 0 3-2 5 0"/>',
  other:'<path d="M9 18h17l5 6h24v28H9ZM9 28h46"/>',
};
export const docArt=type=>`<svg viewBox="0 0 64 64" aria-hidden="true">${DOC_ART[type]||DOC_ART.other}</svg>`;
export const docCoverHTML=({type,label,title='',number='',ghost=false})=>`<div class="rc-doc-cover${ghost?' is-ghost':''}" data-doc="${DOC_ART[type]?type:'other'}">${label&&label!==title?`<span class="rc-doc-kind">${esc(label)}</span>`:''}${docArt(type)}${title?`<strong title="${esc(title)}">${esc(title)}</strong>`:''}${number?`<small>${esc(number)}</small>`:''}</div>`;

// 未来 24 个月的到期时间轴。每个证件一根针，靠得太近就往下错一行。
export function validityRailHTML(rows,today,months=24){
  const end=monthOffset(today,months)+'-01',span=daysBetween(today,end);
  let shownYear=today.slice(0,4);
  const ticks=Array.from({length:months},(_,i)=>{
    const key=monthOffset(today,i+1),left=daysBetween(today,key+'-01')/span*100,m=Number(key.slice(5)),year=key.slice(0,4);
    if(m%3!==1||left<5)return '';
    const turned=year!==shownYear;shownYear=year;
    return `<li style="left:${left.toFixed(2)}%"${turned?' class="is-year"':''}>${turned?year+' 年'+(m===1?'':` ${m} 月`):m+' 月'}</li>`;
  }).join('');
  const due=rows.filter(row=>row.days>=0&&row.days<span),groups=clusterPins(due,row=>row.days/span*100,{width:15.5,endAt:82});
  const away=row=>row.days===0?'今天':spanLabel(today,addDays(today,row.days));
  const pins=groups.map(({left,items,lane})=>{
    const row=items[0],many=items.length>1;
    return `<button type="button" class="rc-rail-pin${left>82?' is-end':''}" data-level="${row.level}" style="left:${left.toFixed(2)}%;--lane:${lane}" ${many?`data-record-jump="${esc(row.id)}" title="${esc(items.map(item=>item.title).join('、'))}"`:`data-life-edit="document" data-life-id="${esc(row.id)}" title="${esc(row.title)}"`}><i></i><span><strong>${esc(row.title)}</strong><small>${away(row)}${many?`起，共 ${items.length} 份`:''}</small></span></button>`;
  });
  const later=rows.filter(row=>row.days>=span).length,past=rows.filter(row=>row.days<0).length;
  return `<section class="card rc-rail-card"><header class="rc-section-head"><h2>有效期时间轴</h2><p>${due.length?`未来两年有 ${due.length} 份到期`:'未来两年没有证件到期'}${later?`，另有 ${later} 份在两年以后`:''}${past?`，${past} 份已过期`:''}</p></header>
    <div class="rc-rail" tabindex="0" role="group" aria-label="未来 24 个月到期的证件"><div class="rc-rail-track" style="--lanes:${Math.max(0,...groups.map(group=>group.lane))+1}"><span class="rc-rail-today">今天</span><ol aria-hidden="true">${ticks}</ol>${pins.join('')}</div></div></section>`;
}
export function docCardHTML({row,label,number,days,level,remain,attrs=''}){
  const total=row.issuedAt?daysBetween(row.issuedAt,row.expiresAt):0,left=total>0?clamp(days/total*100,0,100):null;
  return `<article class="card rc-doc" data-level="${level}" data-record-card="${esc(row.id)}">${docCoverHTML({type:row.docType,label,title:row.title,number})}
    <div class="rc-doc-body"><div class="rc-doc-remain"><strong>${remain}</strong><span>${esc(row.expiresAt)}</span></div>
    ${left===null?'':`<div class="rc-meter" role="img" aria-label="有效期还剩 ${Math.round(left)}%"><i style="width:${left.toFixed(1)}%"></i></div>`}
    <p class="rc-doc-meta">${row.issuedAt?`<span>${esc(row.issuedAt)} 签发</span>`:''}${row.issuer?`<span>${esc(row.issuer)}</span>`:''}${!row.issuedAt&&!row.issuer?'<span>补上签发日期，可以看到有效期进度</span>':''}</p>
    ${row.notes?`<details class="life-notes"><summary>备注</summary><p>${esc(row.notes)}</p></details>`:''}
    <button type="button" class="link-button rc-card-edit" ${attrs}>编辑证件</button></div></article>`;
}

/* ── 药板 ─────────────────────────────────────────── */
// 一格一天，一行一周，最多画四周；已经不够的格子留成空泡，像真的药板一样。
export function blisterHTML({days,form='tablet',medType='other',stock=0,level='',legend=false}){
  const bottle=['liquid','spray','injection'].includes(form);
  if(days===null||bottle){
    const fill=days===null?(Number(stock)>0?62:0):clamp(days/28*100,0,100);
    return `<div class="rc-bottle" data-med="${medType}" data-level="${level}" aria-hidden="true"><svg viewBox="0 0 60 78"><path class="rc-bottle-cap" d="M20 3h20v12H20z"/><path class="rc-bottle-glass" d="M17 17h26v5c8 4 11 9 11 17v27a9 9 0 0 1-9 9H15a9 9 0 0 1-9-9V39c0-8 3-13 11-17Z"/><clipPath id="rc-b-${medType}"><path d="M17 17h26v5c8 4 11 9 11 17v27a9 9 0 0 1-9 9H15a9 9 0 0 1-9-9V39c0-8 3-13 11-17Z"/></clipPath><rect class="rc-bottle-fill" clip-path="url(#rc-b-${medType})" x="0" y="${(75-fill*.52).toFixed(1)}" width="60" height="60"/><path class="rc-bottle-label" d="M12 44h36v18H12z"/></svg></div>`;
  }
  const full=clamp(days,0,28),more=days-28;
  return `<div class="rc-blister" data-form="${form}" data-med="${medType}" data-level="${level}" role="img" aria-label="还够 ${days} 天"><div class="rc-blister-foil">${Array.from({length:28},(_,i)=>`<i${i<full?' class="is-full"':''}></i>`).join('')}</div>${more>0?`<small>另有 ${more} 天的量</small>`:legend?'<small>一格一天，一行一周</small>':''}</div>`;
}

/* ── 就诊年历 ─────────────────────────────────────── */
function monthPick(month,label,selected){
  return `<button type="button" class="rd-month-pick" data-desk-month="${esc(month)}" aria-pressed="${selected===month}" aria-label="${esc(month+' '+label)}"></button>`;
}
export function yearBarsHTML(months,{highlight='',selected=''}={}){
  const sums=months.map(m=>(m.self||0)+(m.paid||0)),max=Math.max(1,...sums),peak=Math.max(...sums)>0?sums.indexOf(Math.max(...sums)):-1;
  return `<figure class="rc-year"><ol>${months.map((m,i)=>{const total=(m.self||0)+(m.paid||0);return `<li${m.key===highlight?' class="is-now"':''}${total||m.count?` title="${m.key} ${m.count} 条，自费 ${formatMoney(m.self||0)}，报销 ${formatMoney(m.paid||0)}"`:''}><span class="rc-year-bar" aria-hidden="true">${i===peak?`<em>${formatCompact(total)}</em>`:''}${m.paid?`<i class="is-paid" style="height:${(m.paid/max*100).toFixed(1)}%"></i>`:''}${m.self?`<i style="height:${(m.self/max*100).toFixed(1)}%"></i>`:''}</span><span class="rc-year-dots" aria-hidden="true">${'<b></b>'.repeat(Math.min(4,m.count||0))}</span><small>${i+1}<span class="rc-sr">月 ${m.count||0} 条记录，${formatMoney(total)}</span></small>${m.count?monthPick(m.key,`${m.count} 条，自费 ${formatMoney(m.self||0)}，报销 ${formatMoney(m.paid||0)}`,selected):''}</li>`;}).join('')}</ol><figcaption><span>自费</span><span class="is-paid">报销</span></figcaption></figure>`;
}

/* ── 宠物牌 ───────────────────────────────────────── */
const PET_ART={
  cat:'<path d="M13 28 11 10l13 9h16l13-9-2 18c2 4 3 8 3 11 0 10-9 16-22 16S10 49 10 39c0-3 1-7 3-11Z"/><path d="M23 35v3M41 35v3M29 43h6l-3 3Zm3 3c-1 3-4 3-6 2m6-2c1 3 4 3 6 2M5 38l9 1M5 46l9-2M59 38l-9 1M59 46l-9-2"/>',
  dog:'<path d="M19 16c4-4 22-4 26 0 6 0 11 4 12 12 1 7-1 13-5 14-2 9-10 14-20 14S14 51 12 42c-4-1-6-7-5-14 1-8 6-12 12-12Z"/><path d="M19 16c-4 7-4 17-7 26M45 16c4 7 4 17 7 26M24 31v3M40 31v3M27 41c0-3 10-3 10 0 0 2-3 4-5 4s-5-2-5-4Zm5 4v4m0 0c-2 2-5 2-6 0m6 0c2 2 5 2 6 0"/>',
  rabbit:'<path d="M22 30C16 20 15 5 21 5s9 13 9 21h4c0-8 3-21 9-21s5 15-1 25c5 3 8 8 8 14 0 9-8 14-18 14S14 53 14 44c0-6 3-11 8-14Z"/><path d="M25 40v3M39 40v3M30 47h4l-2 2Zm2 2v4"/>',
  bird:'<path d="M12 36c0-14 9-24 21-24 9 0 15 6 15 14l9 4-9 3c0 13-8 21-19 21H9l8-8c-3-3-5-6-5-10Z"/><path d="M40 23h.5M20 36c6 7 15 7 19-3"/>',
  fish:'<path d="M7 32c7-12 17-16 26-16 8 0 14 5 17 12l9-9c-2 9-2 17 0 26l-9-9c-3 7-9 12-17 12-9 0-19-4-26-16Z"/><path d="M19 29v1M29 20c4 7 4 17 0 24"/>',
  other:'<ellipse cx="13" cy="27" rx="5" ry="7"/><ellipse cx="25" cy="16" rx="5" ry="7"/><ellipse cx="39" cy="16" rx="5" ry="7"/><ellipse cx="51" cy="27" rx="5" ry="7"/><path d="M20 40c5-5 6-10 12-10s7 5 12 10c6 7 2 14-4 13-3-1-5-2-8-2s-5 1-8 2c-6 1-10-6-4-13Z"/>',
};
export const petKind=species=>/猫|喵|cat/i.test(species||'')?'cat':/狗|犬|汪|dog/i.test(species||'')?'dog':/兔|rabbit/i.test(species||'')?'rabbit':/鸟|鹦鹉|雀|bird/i.test(species||'')?'bird':/鱼|fish/i.test(species||'')?'fish':'other';
export const petTagHTML=(species,name='')=>`<div class="rc-pet-tag" aria-hidden="true"><i></i><svg viewBox="0 0 64 64">${PET_ART[petKind(species)]}</svg>${name?`<span>${esc(name)}</span>`:''}</div>`;
export function ageLabel(birthday,today){
  if(!birthday||birthday>today)return '';
  const months=elapsedMonths(birthday,today),years=Math.floor(months/12),rest=months%12;
  return years?`${years} 岁${rest?` ${rest} 个月`:''}`:months?`${months} 个月大`:`${daysBetween(birthday,today)} 天大`;
}
// 从出生到今天的一条线，到家那天立一面小旗。
export function petLifelineHTML({birthday,adoptedAt},today){
  const start=[birthday,adoptedAt].filter(day=>day&&day<=today).sort()[0];
  if(!start)return '<p class="rc-quiet">填上生日或到家日期，这里会画出它的成长线。</p>';
  const span=Math.max(1,daysBetween(start,today)),home=adoptedAt&&adoptedAt<=today?clamp(daysBetween(start,adoptedAt)/span*100,0,100):null;
  return `<div class="rc-lifeline"><div class="rc-lifeline-track"${home===null?'':` style="--home:${home.toFixed(1)}%"`}>${home===null?'':'<i></i>'}</div><div class="rc-lifeline-labels"><span>${birthday===start?`${esc(birthday)} 出生`:`${esc(adoptedAt)} 到家`}</span>${home!==null&&birthday===start?`<span class="is-home">到家 ${spanLabel(adoptedAt,today)}</span>`:''}<span>今天</span></div></div>`;
}
export function shareBarHTML(parts,label){
  const total=parts.reduce((sum,part)=>sum+part.total,0);
  if(!(total>0))return '';
  return `<div class="rc-share" role="group" aria-label="${esc(label)}"><div class="rc-share-bar" aria-hidden="true">${parts.map((part,i)=>`<i data-slot="${i%7}" style="flex-grow:${(part.total/total*1000).toFixed(0)}"></i>`).join('')}</div><ul>${parts.map((part,i)=>`<li data-slot="${i%7}"><span>${esc(part.label)}</span><strong>${formatMoney(part.total)}</strong><small>${part.total/total<.005?'&lt;1':Math.round(part.total/total*100)}%</small></li>`).join('')}</ul></div>`;
}

/* ── 捐赠：十二个月的小苗与票据 ───────────────────── */
export function sproutsHTML(months,highlight='',selected=''){
  const max=Math.max(1,...months.map(m=>m.total));
  return `<ol class="rc-sprouts">${months.map((m,i)=>{const grown=m.total>0,h=grown?16+Math.round(m.total/max*24):0;return `<li class="${grown?'is-grown':''}${m.key===highlight?' is-now':''}"${grown?` title="${m.key} 捐赠 ${formatMoney(m.total)}"`:''}><svg viewBox="0 0 28 56" aria-hidden="true">${grown?`<path class="rc-stem" d="M14 50V${50-h}"/><path class="rc-leaf" d="M14 ${56-h}c-9 1-12-5-12-11 8-1 12 4 12 11Z"/><path class="rc-leaf" d="M14 ${52-h}c0-8 5-12 12-11 0 7-4 11-12 11Z"/>`:'<circle class="rc-seed" cx="14" cy="49" r="2.2"/>'}<path class="rc-soil" d="M4 52.5h20"/></svg><small>${i+1}<span class="rc-sr">月${grown?'捐赠 '+formatMoney(m.total):'没有捐赠'}</span></small>${grown?monthPick(m.key,'捐赠 '+formatMoney(m.total),selected):''}</li>`;}).join('')}</ol>`;
}
export const receiptHTML=(row,{cause,attrs})=>`<article class="rc-receipt${row.receipt?' has-stamp':''}"><div class="rc-receipt-stub"><strong>${esc(String(row.date).slice(8,10))}</strong><span>${esc(String(row.date).slice(0,7).replace('-','.'))}</span></div><div class="rc-receipt-body"><h3>${esc(row.title)}</h3><p>${esc(row.organization||'机构未填')}，${esc(cause)}</p><strong class="rc-receipt-amount">${formatMoney(row.amount)}</strong>${row.notes?`<details class="life-notes"><summary>备注</summary><p>${esc(row.notes)}</p></details>`:''}<button type="button" class="link-button rc-card-edit" ${attrs}>编辑捐赠</button></div>${row.receipt?'<span class="rc-stamp">票据<br>已取得</span>':'<span class="rc-stamp is-missing">票据<br>待补</span>'}</article>`;

/* ── 保障格 ───────────────────────────────────────── */
export function coverGridHTML(people,types,core){
  const columns=Object.entries(types).filter(([type])=>core.includes(type)||people.some(row=>Object.hasOwn(row.byType,type)));
  const cell=(row,type,label)=>{
    if(Object.hasOwn(row.byType,type)){
      const amount=row.byType[type],labelText=amount>0?formatMoney(amount):'保额未填';
      return `<td class="is-covered" title="${labelText}"><button type="button" data-policy-type="${type}" data-policy-member="${esc(row.name)}" aria-label="查看${esc(row.name)}的${label} · ${labelText}"><small>${label}</small><strong>${amount>0?shortAmount(amount):labelText}</strong></button></td>`;
    }
    // 没写名字的保单混在家人里时，谈不上缺口：先把名字补上。
    if(!core.includes(type)||row.unnamed&&people.length>1)return '<td class="is-none"><span class="rc-sr">未投保</span></td>';
    return `<td class="is-gap"><button type="button" ${presetAttrs('policy',{insType:type,insured:row.unnamed?'':row.name})} aria-label="给${esc(row.name)}补一份${label}"><small>${label}</small><span>未登记</span></button></td>`;
  };
  return `<section class="rc-cover"><header><h2>家庭保障格</h2><p>点击保额查看对应的保单，未登记的险种可以直接建档。</p></header><div class="rc-cover-scroll" tabindex="0" role="group" aria-label="家庭保障格"><table style="--cols:${columns.length+1}"><thead><tr><th scope="col">被保人</th>${columns.map(([,label])=>`<th scope="col">${label}</th>`).join('')}<th scope="col">合计</th></tr></thead><tbody>${people.map(row=>`<tr><th scope="row"><strong>${esc(row.name)}</strong><small><span>${say(`${row.policies} 张保单，`,`${row.policies} ${row.policies===1?'policy':'policies'} · `)}</span><span>${row.unnamed&&people.length>1?'先补被保人':row.annualPremium>0?say(`每年 ${money0(row.annualPremium)}`,`${money0(row.annualPremium)}/yr`):'不用再缴费'}</span></small></th>${columns.map(([type,label])=>cell(row,type,label)).join('')}<td class="is-total" title="${formatMoney(row.totalCoverage)}"><small>合计</small><strong>${shortAmount(row.totalCoverage)}</strong></td></tr>`).join('')}</tbody></table></div></section>`;
}
// 按缴费周期推算未来 12 个月每月要缴多少；只看生效中的保单，保障到期后不再计。
export function premiumMonths(policies,today,book){
  const months=Array.from({length:12},(_,i)=>({key:monthOffset(today,i),total:0,names:[],ids:[],occurrences:[]}));
  for(const row of policies){
    if(!hasPremiumDue(row,today)||!(row.premium>0))continue;
    const first=row.nextDueDate<today?today.slice(0,7):row.nextDueDate.slice(0,7);
    const item=row.id&&book?.get(policyKey(row.id));
    const schedule={nextBillingDate:row.nextDueDate,billingAnchor:row.billingAnchor,
      billingCycle:row.cycle,coverageThrough:row.expiresAt,autoRenew:true};
    for(const month of months){
      if(month.key<first||row.cycle!=='monthly'&&month.key!==first)continue;
      // Overdue entries appear once, in the current month. Keep the original
      // scheduled day so selecting the bar never opens another period.
      const day=month.key===first?row.nextDueDate:membershipOccurrence(schedule,month.key);
      if(!day||resolvedRenewal(item,day)||item?.reviews.has(day))continue;
      if(day<today)month.overdue=true;
      month.total=(Math.round(month.total*100)+Math.round(row.premium*100))/100;
      month.names.push(row.title);month.ids.push(row.id);
      month.occurrences.push({id:row.id,day});
    }
  }
  return months;
}
export function premiumStripHTML(months,selected=''){
  const max=Math.max(1,...months.map(m=>m.total)),total=months.reduce((sum,m)=>sum+m.total,0);
  const overdue=months.some(m=>m.overdue);
  const summary=total?say(`预计 ${money0(total)}${overdue?'，含待核对的逾期保费':''}`,
    `Estimated ${money0(total)}${overdue?', including overdue premiums':''}`):say('没有待缴的保费','No premiums due');
  const label=(m,i)=>english()?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m.key.slice(5))-1]:
    i===0?'本月':Number(m.key.slice(5))+' 月';
  return `<section class="card rc-premium"><header class="rc-section-head"><h2>未来 12 个月缴费</h2><p>${summary}</p></header>
    <ol>${months.map((m,i)=>`<li class="${m.total?'is-due':''}"${m.total?` title="${esc(m.names.join('、'))}"`:''}>
      <span class="rc-premium-bar" aria-hidden="true"><i style="height:${m.total?Math.max(10,m.total/max*100).toFixed(0):0}%"></i></span>
      <strong>${m.total?formatCompact(m.total):''}</strong><small>${label(m,i)}</small>
      ${m.total?monthPick(m.key,say('预计缴费 ','Premiums due ')+formatMoney(m.total),selected):''}</li>`).join('')}</ol></section>`;
}

/* ── 持仓色块 ─────────────────────────────────────── */
export function allocationBlocksHTML(parts,active){
  return `<div class="rc-blocks" role="group" aria-label="按资产类别筛选">${parts.map((part,i)=>`<button type="button" data-life-filter="${active===part.key?'all':part.key}" aria-pressed="${active===part.key}" title="${esc(part.label)} ${formatMoney(part.amount)}" data-slot="${i%7}" style="flex-grow:${Math.max(1,Math.round(part.share*1000))}"><strong>${part.share<.01?'&lt;1':Math.round(part.share*100)}%</strong><span>${esc(part.label)}</span><small>${shortAmount(part.amount)}</small></button>`).join('')}</div>`;
}
export function gainBarHTML(rate,max){
  if(rate===null)return '<div class="rc-gain is-empty"><span>待补成本或估值</span></div>';
  const scale=Math.min(max,1),width=scale>0?clamp(Math.abs(rate)/scale*50,rate?1.5:0,50):0;
  return `<div class="rc-gain" data-sign="${rate>0?'up':rate<0?'down':'flat'}"><span class="rc-gain-axis" aria-hidden="true"><i style="width:${width.toFixed(1)}%"></i></span><span>${rate>0?'+':''}${(rate*100).toFixed(Math.abs(rate)>=1?0:1)}%</span></div>`;
}

/* ── 还款格子墙 ───────────────────────────────────── */
// 一格一个月。深色主图里填满的是已经走过的月份，描边那格是当前这一期。
export const wallColumns=term=>term>360?36:term>120?24:12;
export function monthWallHTML({term,elapsed}){
  const perRow=wallColumns(term),size=10,gap=3,step=size+gap,rows=Math.ceil(term/perRow);
  const cell=i=>`M${(i%perRow)*step} ${Math.floor(i/perRow)*step}h${size}v${size}h-${size}z`;
  const path=(from,to)=>Array.from({length:Math.max(0,to-from)},(_,i)=>cell(from+i)).join('');
  const done=Math.min(term,elapsed),now=done<term?done:-1;
  return `<svg class="rc-wall" viewBox="-1 -1 ${perRow*step-gap+2} ${rows*step-gap+2}" role="img" aria-label="共 ${term} 个月，已过 ${done} 个月"><path class="is-left" d="${path(done,term)}"/><path class="is-done" d="${path(0,done)}"/>${now<0?'':`<path class="is-now" d="${cell(now)}"/>`}</svg>`;
}

/* ── 书架 ─────────────────────────────────────────── */

/* ── 愿景时间线 ───────────────────────────────────── */
// 越靠右越远：一年以内按天数比例排，更远的都落在地平线尽头。
export function horizonHTML({items,undated,today}){
  const span=365,ordered=items.map(item=>({...item,days:daysBetween(today,item.date)})).sort((a,b)=>a.days-b.days);
  const place=item=>item.days>span?93:4+clamp(item.days,0,span)/span*74;
  const groups=clusterPins(ordered,place,{width:18,endAt:74});
  const pins=groups.map(({left,items:near,lane})=>{
    const item=near[0],many=near.length>1;
    const when=item.days<0?`过了 ${-item.days} 天`:item.days===0?'就在今天':item.days>span?item.date.slice(0,7):`${item.days} 天`;
    return `<button type="button" class="rc-flag${left>74?' is-end':''}" data-kind="${esc(item.kind)}" data-late="${item.days<0}" style="left:${left.toFixed(1)}%;--lane:${lane}" ${many?`data-record-jump="${esc(item.id)}" title="${esc(near.map(row=>row.title).join('、'))}"`:`${item.attrs} title="${esc(item.title)}"`}><span><strong>${esc(item.title)}</strong><small>${when}${many?`，共 ${near.length} 个`:''}</small></span><i></i></button>`;
  }).join('');
  const late=ordered.filter(item=>item.days<0).length,next=ordered.find(item=>item.days>=0);
  const title=next?(next.days===0?`${esc(next.title)}，就在今天`:`离「${esc(next.title)}」还有 ${spanLabel(today,next.date)}`):ordered.length?'有愿景过了目标日':'还没有给愿景定日期';
  return `<section class="rc-horizon"><header><h2>${title}</h2><p>${[late?`${late} 个过了目标日`:'',undated?`${undated} 个还没定日期`:''].filter(Boolean).join('，')||'每个愿景都有了日期'}</p></header><div class="rc-horizon-scroll" tabindex="0" role="group" aria-label="愿景时间线"><div class="rc-horizon-stage" style="--lanes:${Math.max(0,...groups.map(group=>group.lane))+1}">${pins}<ol aria-hidden="true">${[['现在',4],['三个月',22.5],['半年',41],['九个月',59.5],['一年',78],['更远',93]].map(([label,left])=>`<li style="left:${left}%">${label}</li>`).join('')}</ol></div></div></section>`;
}

/* ── 网络拓扑示意 ─────────────────────────────────── */

/* ── 通用小空态 ───────────────────────────────────── */
// 列表里某一块没有内容时使用：说清这里会出现什么，并给出下一步。
export const nudgeHTML=({icon,title,note,actions=''})=>`<div class="rc-nudge"><span class="rc-nudge-icon">${uiIcon(icon)}</span><div><strong>${title}</strong><p>${note}</p></div>${actions?`<div class="rc-nudge-actions">${actions}</div>`:''}</div>`;
