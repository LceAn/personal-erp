import {resolvePlace,coordsOf} from './geo-places.js?v=20270101.12';

// 行程里的机票、车票。时间是票面上的当地时间；花费只关联已有流水，不另记一笔。
export const TICKET_MODES={flight:'飞机',rail:'火车',bus:'汽车',ship:'轮船',car:'自驾'};
export const MAX_TICKETS=60;
const CITY_OF_AIRPORT={PEK:'北京',PKX:'北京',SHA:'上海',PVG:'上海',CAN:'广州',SZX:'深圳',CTU:'成都',TFU:'成都',HGH:'杭州',XIY:'西安',CKG:'重庆',KMG:'昆明',NKG:'南京',WUH:'武汉',CSX:'长沙',TAO:'青岛',XMN:'厦门',HAK:'海口',SYX:'三亚',URC:'乌鲁木齐',HRB:'哈尔滨',SHE:'沈阳',DLC:'大连',TSN:'天津',CGO:'郑州',TNA:'济南',LHW:'兰州',XNN:'西宁',LXA:'拉萨',HKG:'香港',MFM:'澳门',TPE:'台北',NRT:'东京',HND:'东京',KIX:'大阪',ITM:'大阪',CTS:'札幌',FUK:'福冈',OKA:'冲绳',ICN:'首尔',GMP:'首尔',CJU:'济州',BKK:'曼谷',DMK:'曼谷',CNX:'清迈',HKT:'普吉',SIN:'新加坡',KUL:'吉隆坡',DPS:'巴厘岛',CDG:'巴黎',ORY:'巴黎',NCE:'尼斯',LHR:'伦敦',LGW:'伦敦',FRA:'法兰克福',MUC:'慕尼黑',FCO:'罗马',MXP:'米兰',BCN:'巴塞罗那',MAD:'马德里',AMS:'阿姆斯特丹',ZRH:'苏黎世',VIE:'维也纳',IST:'伊斯坦布尔',DXB:'迪拜',DOH:'多哈',JFK:'纽约',EWR:'纽约',LAX:'洛杉矶',SFO:'旧金山',SEA:'西雅图',LAS:'拉斯维加斯',ORD:'芝加哥',YVR:'温哥华',YYZ:'多伦多',SYD:'悉尼',MEL:'墨尔本',AKL:'奥克兰',KEF:'雷克雅未克'};
const CITY_OF_HUB={首都:'北京',大兴:'北京',虹桥:'上海',浦东:'上海',白云:'广州',宝安:'深圳',双流:'成都',天府:'成都',萧山:'杭州',咸阳:'西安',江北:'重庆',长水:'昆明',禄口:'南京',天河:'武汉',黄花:'长沙',胶东:'青岛',高崎:'厦门',美兰:'海口',凤凰:'三亚',地窝堡:'乌鲁木齐',太平:'哈尔滨',桃仙:'沈阳',周水子:'大连',滨海:'天津',新郑:'郑州',遥墙:'济南',中川:'兰州',曹家堡:'西宁',贡嘎:'拉萨',桃园:'台北',成田:'东京',羽田:'东京',关西:'大阪',新千岁:'札幌',仁川:'首尔',金浦:'首尔',素万那普:'曼谷',廊曼:'曼谷',樟宜:'新加坡',戴高乐:'巴黎',希思罗:'伦敦'};

/** 车站、机场或城市名 → 所在城市。认不出时返回 null，票据照样可以保存。 */
export function stationPlace(name){
  const raw=String(name||'').normalize('NFKC').trim();if(!raw)return null;
  const code=raw.toUpperCase().match(/^[A-Z]{3}$/)?.[0];
  if(code&&CITY_OF_AIRPORT[code])return resolvePlace(CITY_OF_AIRPORT[code]);
  const plain=raw.replace(/\s*(?:T\d[A-Z]?|\d号航站楼)$/iu,'').replace(/(?:国际机场|机场|火车站|高铁站|汽车站|客运站|码头|站)$/u,'').trim();
  const known=hit=>hit&&hit.kind!=='unknown'?hit:null;
  const direct=known(resolvePlace(plain));if(direct)return direct;
  const hub=Object.keys(CITY_OF_HUB).find(key=>plain===key||plain.endsWith(key));if(hub)return resolvePlace(CITY_OF_HUB[hub]);
  return known(resolvePlace(plain.replace(/[东南西北]$/u,'')));
}
export const stationPoint=name=>{const point=coordsOf(stationPlace(name));return point?[point.lng,point.lat]:null;};

const MOMENT=/^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d$/;
const clock=value=>Date.parse(value+':00Z');
export function normalizeTicket(input,{fail=message=>{throw new Error(message);}}={}){
  const text=(key,max)=>String(input[key]??'').normalize('NFKC').replace(/[\p{Cc}]/gu,'').trim().slice(0,max),mode=text('mode',10)||'flight';
  if(!Object.hasOwn(TICKET_MODES,mode))fail('请选择出行方式');
  const from=text('from',60),to=text('to',60);if(!from||!to)fail('请填写出发地和到达地');
  const moment=key=>{const value=text(key,16);if(!value)return '';if(!MOMENT.test(value)||new Date(clock(value)).toISOString().slice(0,10)!==value.slice(0,10))fail('请填写有效的出发和到达时间');return value;};
  const departAt=moment('departAt'),arriveAt=moment('arriveAt');
  if(arriveAt&&!departAt)fail('请先填写出发时间');
  // 跨日界线的航班，当地到达时间可以早于出发时间。
  if(arriveAt&&clock(arriveAt)-clock(departAt)<(['flight','ship'].includes(mode)?-864e5:0))fail('到达时间不能早于出发时间');
  const price=input.price===''||input.price===null||input.price===undefined?0:Number(input.price);
  if(!Number.isFinite(price)||price<0||price>1e7)fail('票价需为有效金额');
  return {mode,code:text('code',20).toUpperCase(),from,to,departAt,arriveAt,seat:text('seat',40),price:Math.round(price*100)/100,logID:text('logID',120),notes:text('notes',300)};
}
export const sortTickets=(tickets=[])=>[...tickets].sort((a,b)=>(a.departAt||'9').localeCompare(b.departAt||'9'));
export const ticketDay=value=>value?`${Number(value.slice(5,7))}月${Number(value.slice(8,10))}日`:'';
export const ticketTime=value=>value?value.slice(11,16):'';
export const dayShift=ticket=>ticket.departAt&&ticket.arriveAt?Math.round((Date.parse(ticket.arriveAt.slice(0,10))-Date.parse(ticket.departAt.slice(0,10)))/864e5):0;

/** 从订票短信里认出班次、站点和时间。只负责预填，保存前由用户核对。 */
export function parseTicketText(source,{year=new Date().getFullYear()}={}){
  const text=String(source||'').normalize('NFKC'),found={};
  const rail=text.match(/(?:^|[^A-Z\d])([GDCZTKSLY]\d{1,4})(?=次|[^A-Z\d]|$)/i),flight=text.match(/(?:^|[^A-Z\d])((?:[A-Z]{2}|\d[A-Z]|[A-Z]\d)\d{3,4})(?![A-Z\d])/i);
  if(flight){found.mode='flight';found.code=flight[1].toUpperCase();}else if(rail){found.mode='rail';found.code=rail[1].toUpperCase();}
  const place='([\\p{Script=Han}]{2,10}(?:\\s?T\\d)?)',pair=text.match(new RegExp(place+'\\s*(?:-+|—+|–|→|~|至|到|飞往|飞)\\s*'+place,'u'));
  if(pair){const trim=value=>value.replace(/^.*(?:日|次|乘坐|搭乘|从|由|车票|机票|航班|出发)(?=[\p{Script=Han}]{2})/u,'').replace(/(?:站)?(?:开|出发|起飞|的).*$/u,'').trim();found.from=trim(pair[1]);found.to=trim(pair[2]);}
  const date=text.match(/(?:(\d{4})\s*[-/.年]\s*)?(\d{1,2})\s*[-/.月]\s*(\d{1,2})(?=\s*日|\s|[^\d:]|$)/),times=[...text.matchAll(/([01]?\d|2[0-3])\s*[:时]\s*([0-5]\d)/g)].map(hit=>hit[1].padStart(2,'0')+':'+hit[2]);
  if(date&&Number(date[2])<=12&&Number(date[3])<=31&&times.length){
    const day=`${date[1]||year}-${date[2].padStart(2,'0')}-${date[3].padStart(2,'0')}`;found.departAt=day+'T'+times[0];
    if(times[1])found.arriveAt=(times[1]<times[0]?new Date(Date.parse(day)+864e5).toISOString().slice(0,10):day)+'T'+times[1];
  }
  const seat=text.match(/\d{1,2}\s*车厢?\s*\d{1,3}\s*[A-F]?\s*号?/i)||text.match(/座位号?\s*[:：]?\s*(\d{1,3}[A-K])/i);if(seat)found.seat=(seat[1]||seat[0]).replace(/\s+/g,'');
  const price=text.match(/(?:票价|¥|￥)\s*(\d+(?:\.\d{1,2})?)/);if(price)found.price=price[1];
  return found;
}

/** 一趟旅行的移动轨迹。有票据用票据；没有票据就用路线站点，只示意先后，不给时间。 */
export function tripMoves(trip,paths=[]){
  const tickets=sortTickets(trip.tickets).map(ticket=>({ticket,mode:ticket.mode,from:stationPoint(ticket.from),to:stationPoint(ticket.to),fromName:ticket.from,toName:ticket.to})).filter(move=>move.from&&move.to&&(move.from[0]!==move.to[0]||move.from[1]!==move.to[1]));
  return tickets.length?tickets:paths.flatMap(path=>path.slice(1).map((to,i)=>({ticket:null,mode:'',from:path[i],to,fromName:'',toName:''})));
}
export function distanceKm([a,b],[c,d]){const r=Math.PI/180,h=Math.sin((d-b)*r/2)**2+Math.cos(b*r)*Math.cos(d*r)*Math.sin((c-a)*r/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(h)));}
export const MODE_PATHS={
  flight:'M21 15.5v-2l-8-5V3.6a1.5 1.5 0 0 0-3 0v4.9l-8 5v2l8-2.5v4.9L8 19.6V21l3.5-1 3.5 1v-1.4l-2-1.7V13Z',
  rail:'M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3l2 3h-2.4l-1.9-3H9.3l-1.9 3H5l2-3a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-1 4v4h12V7Zm2 6.4a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm8 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z',
  bus:'M5 4h14a2 2 0 0 1 2 2v11h-1.5v2.5H17V17H7v2.5H4.500V17H3V6a2 2 0 0 1 2-2Zm0 3v5h14V7Zm1.500 6.700a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400Zm11 0a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400Z',
  ship:'M11 2h2v3h4v5l4 1.500L18.500 18c-1.200 0-2-.8-3.200-.8S13.200 18 12 18s-2-.8-3.300-.8S6.700 18 5.500 18L3 11.500 7 10V5h4Zm-2 5v2.300l3-1 3 1V7ZM3 20c1.500 0 1.700-.8 3-.8s1.700.8 3 .8 1.700-.8 3-.8 1.700.8 3 .8 1.700-.8 3-.8 1.500.8 3 .8v1.700c-1.500 0-1.700-.7-3-.7s-1.700.7-3 .7-1.700-.7-3-.7-1.700.7-3 .7-1.700-.7-3-.7-1.500.7-3 .7Z',
  car:'M6.500 5h11l2.500 6 1 1.500V19h-2.500v-2h-13v2H3v-6.500L4 11Zm1.300 2-1.600 4h11.600l-1.600-4ZM6.500 12.900a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600Zm11 0a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600Z',
};
export const DOT='M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z';
export const modeIcon=mode=>`<svg class="ticket-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${MODE_PATHS[mode]||DOT}"/></svg>`;

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function ticketHTML(ticket,{paid=null,editable=true,money=String}={}){
  const shift=dayShift(ticket),side=(name,at,label)=>`<div class="ticket-end"><time>${ticketTime(at)||'--:--'}${label==='到达'&&shift?`<sup>${shift>0?'+':''}${shift}天</sup>`:''}</time><strong>${esc(name)}</strong><small>${ticketDay(at)||'时间待补'}</small></div>`;
  return `<article class="ticket is-${ticket.mode}"><div class="ticket-main">${side(ticket.from,ticket.departAt,'出发')}<div class="ticket-way"><b>${esc(ticket.code)||TICKET_MODES[ticket.mode]}</b><span>${modeIcon(ticket.mode)}</span><small>${ticket.code?TICKET_MODES[ticket.mode]:''}</small></div>${side(ticket.to,ticket.arriveAt,'到达')}</div>
  <div class="ticket-stub"><small>${ticket.seat?esc(ticket.seat):'座位未填'}</small><strong>${paid!==null?money(paid):ticket.price?money(ticket.price):'—'}</strong><small>${paid!==null?'已记账':ticket.price?'未关联账单':'票价未填'}</small>${editable?`<button type="button" class="link-button" data-ticket-edit="${esc(ticket.id)}">修改</button>`:''}</div>${ticket.notes?`<p>${esc(ticket.notes)}</p>`:''}</article>`;
}

// 编号由页面生成：断网重试时服务器才认得出是同一张票。
const newTicketID=()=>globalThis.crypto?.randomUUID?.()||`ticket-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const FORM=`<form><div class="dialog-heading"><div><h2 id="ticket-editor-title" tabindex="-1">添加票据</h2><p data-ticket-trip></p></div><button class="close-button" type="button" data-ticket-close aria-label="关闭">×</button></div>
<fieldset><legend class="sr-only">票据信息</legend>
<details class="ticket-paste"><summary>粘贴订票短信自动填写</summary><textarea rows="3" maxlength="600" aria-label="订票短信" placeholder="例如：G7次 北京南-上海虹桥 12月25日08:00开，05车12F号"></textarea><button type="button" class="secondary-button" data-ticket-parse>识别</button><small role="status"></small></details>
<div class="ticket-modes" role="radiogroup" aria-label="出行方式">${Object.entries(TICKET_MODES).map(([key,label])=>`<label><input type="radio" name="mode" value="${key}"><span>${modeIcon(key)}${label}</span></label>`).join('')}</div>
<div class="form-grid"><label>出发地<input name="from" maxlength="60" required placeholder="城市、车站或机场"></label><label>到达地<input name="to" maxlength="60" required placeholder="城市、车站或机场"></label>
<label>出发时间<input name="departAt" type="datetime-local"></label><label>到达时间（当地）<input name="arriveAt" type="datetime-local"></label>
<label>班次<input name="code" maxlength="20" placeholder="如 G7、CA1501"></label><label>座位<input name="seat" maxlength="40" placeholder="如 05车12F"></label>
<label>票价（人民币）<input name="price" type="number" min="0" step="0.01" inputmode="decimal"></label><label>关联账单<select name="logID"></select></label>
<label class="span-two">备注<input name="notes" maxlength="300" placeholder="订单号、登机口等"></label></div><small class="ticket-hint" role="status"></small></fieldset>
<p class="form-error" role="alert"></p><div class="dialog-actions"><button class="secondary-button is-danger" type="button" data-ticket-delete hidden>删除</button><button class="secondary-button" type="button" data-ticket-close>取消</button><button class="primary-button" type="submit">保存票据</button></div></form>`;
export function createTicketEditor({save,choices,onSaved}){
  const dialog=document.createElement('dialog');dialog.className='record-dialog ticket-editor';dialog.id='ticket-editor';dialog.setAttribute('aria-labelledby','ticket-editor-title');dialog.innerHTML=FORM;document.body.append(dialog);
  const form=dialog.querySelector('form'),field=name=>form.elements[name],error=form.querySelector('.form-error'),submit=form.querySelector('[type=submit]'),remove=form.querySelector('[data-ticket-delete]'),hint=form.querySelector('.ticket-hint'),paste=form.querySelector('.ticket-paste');
  let trip=null,ticket=null,draftID='',busy=false;
  const check=()=>{const missing=['from','to'].filter(key=>field(key).value.trim()&&!stationPoint(field(key).value)).map(key=>field(key).value.trim());hint.textContent=missing.length?`地图上还认不出「${missing.join('」「')}」，可以保存，但不会出现在路线动画里。填城市名更容易识别。`:'';};
  const fill=values=>{for(const [key,value] of Object.entries(values))if(field(key))field(key).value=value??'';check();};
  const run=async(record,message)=>{
    if(busy)return;busy=true;submit.disabled=remove.disabled=true;error.textContent='';
    try{await save(record,trip);dialog.close();onSaved(message);}catch(e){error.textContent=e.message||'保存失败，请稍后再试';}finally{busy=false;submit.disabled=remove.disabled=false;}
  };
  form.addEventListener('input',check);
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-ticket-close]'))return busy||dialog.close();
    if(event.target.closest('[data-ticket-delete]')){if(!remove.dataset.sure){remove.dataset.sure='1';remove.textContent='确认删除';return;}return run({recordType:'tripTicketDelete',id:trip.id,ticketID:ticket.id},'票据已删除，账单保留');}
    if(event.target.closest('[data-ticket-parse]')){const found=parseTicketText(paste.querySelector('textarea').value,{year:Number((trip.startDate||'').slice(0,4))||undefined}),count=Object.keys(found).length;fill(found);paste.querySelector('small').textContent=count?`认出 ${count} 项，请核对后保存。`:'没有认出班次或时间，请手动填写。';}
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    try{const row=normalizeTicket(Object.fromEntries(new FormData(form)));run({recordType:'tripTicket',id:trip.id,ticketID:draftID,...row},'票据已保存');}catch(e){error.textContent=e.message;}
  });
  return {open(nextTrip,current=null){
    trip=nextTrip;ticket=current;draftID=ticket?.id||newTicketID();form.reset();error.textContent='';paste.open=false;paste.querySelector('small').textContent='';delete remove.dataset.sure;remove.textContent='删除';remove.hidden=!ticket;
    dialog.querySelector('h2').textContent=ticket?'修改票据':'添加票据';dialog.querySelector('[data-ticket-trip]').textContent=trip.title;
    field('logID').innerHTML=choices(trip,ticket);
    const last=sortTickets(trip.tickets).at(-1);
    fill(ticket||{mode:last?.mode||(trip.travelMode==='rail'?'rail':'flight'),from:last?.to||trip.departureLocation||'',departAt:!last&&trip.startDate?`${trip.startDate.slice(0,10)}T${trip.departureTime||'09:00'}`:''});
    dialog.showModal();dialog.scrollTop=0;dialog.querySelector('h2').focus({preventScroll:true});
  }};
}
