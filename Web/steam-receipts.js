import {steamInfo,steamKinds,steamChannels,isRefund,isGift,steamReconcile,steamPrice,mergeSteamHistory} from './steam-history.js?v=20270101.12';
import {spendingAmount,incomeAmount} from './model.js?v=20270101.12';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const steamMatches=state=>steamReconcile(state,(s,l,k)=>k==='refund'?incomeAmount(s,l):spendingAmount(s,l));
export const licenseText={free:'免费领取',gift:'获赠 / 通行证',retail:'外部激活',store:'Steam 商店'};
export const sumText=map=>[...map].map(([c,n])=>steamPrice(n,c)).join(' · ');
const channel=o=>o.external>0&&o.external<o.minor?'钱包 + '+steamChannels[o.channel]:steamChannels[o.channel];
function rowHTML(o,links,conflicts){
 const id=links.get(o.id),money=n=>steamPrice(n,o.currency),remaining=o.minor-o.external;
 const paid=o.paid??o.external;
 const payment=[remaining&&o.external?'钱包 '+money(remaining):'',steamChannels[o.channel]+(o.external&&remaining||o.paid?' '+money(paid):''),o.paid?'差额 '+money(o.external-paid):''].filter(Boolean);
 const tags=[o.day,steamKinds[o.kind],channel(o)];
 const action=id?'已关联':conflicts.has(o.id)?'多笔候选':isRefund(o)&&!o.original?'退款待核对':(o.currency!=='CNY'?'原币':o.channel==='wallet'?'钱包支付':'仅订单');
 const title=o.items.map(i=>i.name).join(' / ');
 const details=o.items.map(i=>{
   const button=i.gameID?'<button class="link-button" data-game-detail="'+esc(i.gameID)+'">'+esc(i.name)+'</button>':'<span>'+esc(i.name)+'</span>';
   return '<div>'+button+'<b>'+(i.minor==null?'未拆分':money(i.minor))+'</b></div>';
 }).join('');
 return '<details class="receipt-row"><summary><span><strong>'+esc(title)+'</strong><small>'+tags.join(' · ')+'</small></span><span><b>'+(isRefund(o)?'−':'')+money(o.minor)+'</b><small class="'+(id?'receipt-ok':'')+'">'+action+'</small></span></summary>'+
 '<section>'+details+'<footer><span>'+payment.join(' · ')+'</span>'+(id?'<button class="link-button" data-game-view-log="'+esc(id)+'">查看原流水</button>':'')+'</footer></section></details>';
}
export function receiptPanel(state,writable){
 const report=steamMatches(state),{orders,links}=report;
 const open=writable?'<button type="button" class="secondary-button" data-open-receipts>同步购买记录</button>':'';
 if(!orders.length&&!state.steamHistory)return '<section class="card steam-board"><header><div><h3>Steam 购买记录</h3><p>批量读取成交价，匹配微信和支付宝流水。</p></div>'+open+'</header></section>';
 const {totals,gifts}=steamInfo(state);
 const used=new Set(links.values()),extras=report.candidates.filter(l=>!used.has(l.logID));
 const groups=[['all','全部',()=>true],['linked','已关联',o=>links.has(o.id)],['refund','退款',isRefund],['gifts','送礼',isGift],['foreign','外币',o=>o.currency!=='CNY'],['split','待拆分',o=>o.items.some(i=>i.minor==null)]];
 const counts=groups.map(([k,l,fn])=>[k,l,orders.filter(fn).length]);
 const filters=counts.filter(([k,l,n])=>n||k==='all').map(([k,l,n])=>'<option value="'+k+'">'+l+' · '+n+'</option>').join('');
 const matched=orders.filter(o=>links.has(o.id)), channels=['wechat','alipay'].map(k=>steamChannels[k]+' '+matched.filter(o=>o.channel===k).length+' 笔').join(' · ');
 const chips=[...totals].map(([unit,n])=>'<span>'+steamPrice(n,unit)+'</span>').join('');
 const unmatched=extras.length?'<details class="steam-extras"><summary>未匹配的微信和支付宝流水 · '+extras.length+' 笔</summary>'+extras.map(l=>'<button class="link-button" data-game-view-log="'+esc(l.logID)+'">'+l.day+' · '+steamChannels[l.channel]+' · '+steamPrice(l.minor,'CNY')+'</button>').join('')+'</details>':'';
 return '<section class="card steam-board"><header><div><h3>Steam 订单对账</h3><p>'+orders.length+' 条记录 · '+orders.filter(isRefund).length+' 笔退款 · 已关联 '+channels+'</p></div>'+open+'</header>'+
 '<div class="steam-units">'+chips+'</div><p>按 Steam 成交币种扣除退款，含钱包支付。送礼单列，渠道优惠见订单详情。</p>'+
 '<details class="receipt-list"><summary>查看全部订单与支付明细</summary><div class="receipt-controls"><input type="search" data-receipt-search placeholder="游戏名、日期或金额" aria-label="搜索 Steam 订单"><select data-receipt-filter aria-label="订单筛选">'+filters+'</select></div>'+
 '<p>送礼净额　'+(sumText(gifts)||'暂无')+'</p><div class="receipt-scroll">'+orders.map(o=>'<div data-order-group="'+groups.filter(([,l,fn])=>fn(o)).map(([k])=>k).join(' ')+'">'+rowHTML(o,links,report.conflicts)+'</div>').join('')+'</div><p data-no-receipt hidden>没有匹配的订单</p></details>'+unmatched+'</section>';
}
export function receiptGameInfo(g,links){
 const s=g.steam;
 if(!s)return '';
 const text=s.license?[licenseText[s.license.type],s.license.day,s.license.name].join(' · '):'';
 const orders=s.entries.map(({order:o,item:it})=>{
    const linked=links.get(o.id),split=o.items.length>1||it.bundle;
    const line=[o.day,it.costKind==='dlc'?'DLC':it.costKind==='topup'?'游戏内消费':'本体',channel(o),split?'合购总额 '+steamPrice(o.minor,o.currency):'',o.paid?'渠道实付 '+steamPrice(o.paid,'CNY'):'',o.external&&o.external<o.minor?'钱包 '+steamPrice(o.minor-o.external,o.currency):''].filter(Boolean);
    return '<div><span>'+esc(it.name)+'<small>'+line.join(' · ')+'</small></span><b>'+(it.bundle||it.minor==null?'套装内含':steamPrice(it.minor,o.currency))+'</b>'+(linked?'<button class="link-button" data-game-view-log="'+esc(linked)+'">查看流水</button>':'')+'</div>';
 }).join('');
 return '<section class="receipt-source"><h3>Steam 来源</h3>'+(text?'<p>'+esc(text)+'</p>':'')+orders+'</section>';
}


// Parse in an inert template. Only keep visible transaction columns, never page scripts,
// login identifiers, gift recipients, transaction numbers or balance columns.
export function readSteamTable(text,doc=document){
 if(!text||text.length>8000000)throw Error('请选择小于 8 MB 的 Steam 消费历史或许可表格');
 const orders=[],licenses=[];
 const add=(d,n,t,total)=>{
   if(!/^\d{4}\s*[-年/]/.test(d))return;
   if(['Steam 商店','零售','免费赠送','礼物/玩家通行证'].includes(t))licenses.push([d,n.replace(/^移除\s*/,''),t]);
   else if(/^(购买|退款|礼物购买|游戏内购买)(?:\s|$)/.test(t)){
     orders.push([d,n.replace(/礼物已发送给[^\n]*/g,'礼物已发送'),t.replace(/\*+\d+/g,''),total]);
   }
 };
 if(/<tr[\s>]/i.test(text)){
   const template=doc.createElement('template');
   template.innerHTML=/<table[\s>]/i.test(text)?text:'<table>'+text+'</table>';
   const tree=template.content;
   for(const el of tree.querySelectorAll('script,style,img,iframe,object,noscript,svg,[hidden]'))el.remove();
   for(const el of tree.querySelectorAll('br,div,p,li'))el.after('\n');
   const read=el=>(el?.textContent||'').split(/\r?\n/).map(v=>v.trim().replace(/\s+/g,' ')).filter(Boolean).join('\n');
   for(const tr of tree.querySelectorAll('tr')){
     const c=[...tr.cells];if(c.length<3)continue;
     add(read(tr.querySelector('.wht_date')||c[0]),read(tr.querySelector('.wht_items')||c[1]),read(tr.querySelector('.wht_type')||c[2]),read(tr.querySelector('.wht_total')||c[6]));
   }
 }else{
   for(const row of text.split(/\r?\n/)){
     const c=row.split('\t').map(s=>s.trim());
     if(c.length>=3)add(c[0],c[1],c[2],c[6]||c[3]);
   }
 }
 if(!orders.length&&!licenses.length)throw Error('未读到 Steam 表格，请在消费历史页加载更多，使用全选复制，或选择保存的 HTML。');
 return {recordType:'steamHistory',orders,licenses};
}
export function mountReceipts({confirmAction,getOwner,getState,writable,open,commitRecord,done,notify}){
 const $=s=>document.querySelector(s),dialog=$('#steam-history-dialog');
 const field=$('#steam-paste'),file=$('#steam-file'),summary=$('#steam-preview'),confirm=$('#steam-confirm');
 let draft=null;
 const reset=()=>{field.value='';file.value='';summary.textContent='';draft=null;confirm.disabled=true;};
 function preview(text){
   draft=null;confirm.disabled=true;
   try{
     const input=readSteamTable(text),state=getState();
     const {history,added,invalid}=mergeSteamHistory(state,input);
     const {links}=steamMatches({...state,steamHistory:history});
     const n=history.orders.filter(o=>o.items.some(i=>i.minor===null)).length;
     summary.textContent='新增 '+added+' 条，合计 '+history.orders.length+' 条订单记录 · 可关联 '+links.size+' 笔流水 · 已匹配 '+history.licenses.length+' 款许可'+(n?' · '+n+' 笔待拆分':'')+(invalid?' · '+invalid+' 条缺金额或格式异常，已跳过':'');
     draft=input;confirm.disabled=false;
   }catch(e){summary.textContent=e.message;}
 }
 field.addEventListener('paste',e=>{
   e.preventDefault();const data=e.clipboardData;
   field.value='';preview(data.getData('text/html')||data.getData('text/plain'));
 });
 field.addEventListener('input',()=>{confirm.disabled=true;draft=null;if(field.value)preview(field.value);});
 file.addEventListener('change',async()=>{
   const f=file.files[0];if(!f)return;
   if(f.size>8000000){reset();summary.textContent='文件超过 8 MB';return;}
   const t=await f.text();if(dialog.open&&file.files[0]===f)preview(t);
 });
 dialog.addEventListener('close',reset);
 async function save(input){
   if(!writable())return;
   confirm.disabled=true;
   try{await commitRecord(input);dialog.close();done();notify('已更新 Steam 对账，原流水保持不变');}
   catch(e){summary.textContent=e.message;confirm.disabled=!draft;}
 }
 confirm.addEventListener('click',()=>{if(draft)save(draft);});
 $('#steam-clear').addEventListener('click',async()=>{
   const scope=getOwner(), history=getState().steamHistory;
   if(!history||!writable()||!await confirmAction({title:'清除 Steam 购买记录？',text:'同步价格和许可匹配也会移除。手填信息和收支流水将保留。',confirmLabel:'确认清除',danger:true}))return;
   if(scope===getOwner()&&history===getState().steamHistory&&writable())save({recordType:'clearSteamHistory'});
 });
 function filter(e){
   if(!e.target.matches('[data-receipt-search],[data-receipt-filter]'))return;
   const q=$('[data-receipt-search]').value.toLowerCase().trim(),group=$('[data-receipt-filter]').value;
   let count=0;
   for(const row of document.querySelectorAll('[data-order-group]')){
     row.hidden=!row.dataset.orderGroup.split(' ').includes(group)||!row.textContent.toLowerCase().includes(q);
     if(!row.hidden)count++;
   }
   $('[data-no-receipt]').hidden=count>0;
 }
 document.addEventListener('input',filter);document.addEventListener('change',filter);
 document.addEventListener('click',e=>{
   if(e.target.closest('[data-open-receipts]')&&writable()){
     reset();$('#steam-clear').hidden=!getState().steamHistory;open('steam-history-dialog');
   }
 });
}
