import { CHAT_CHANNELS } from './quick-entry.js?v=20270101.12';
import { activityEmpty, activitySearch, searchRequest } from './activity-tools.js?v=20270101.12';

const actions={screenshot:'钉钉识图',menu:'快捷菜单',drafts:'待确认列表',inspect:'查看草稿',revise:'修改草稿',account:'选择账户',probe:'到达探测',chat:'私聊消息',capture:'登记收支',preview:'生成草稿',confirm:'确认草稿',cancel:'取消草稿',invalid:'无效请求'};
const labels={menu:'已打开菜单',drafts:'待确认列表',images:'待处理图片',image_review:'图片待核对',image_dismissed:'原图已移除',saved:'已保存',probe_ok:'身份校验通过',recorded:'已入账',pending_confirmation:'待确认',needs_input:'需要补充',answered:'已生成回复',help:'使用提示',permission_required:'权限限制',cancelled:'已取消',rejected:'处理失败',not_found:'未找到',empty:'暂无数据',handled:'已处理'};
const stamp=new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const botTime=ms=>Number.isFinite(ms)?stamp.format(ms):'';
const problem=row=>row.http>=400||['permission_required','needs_input','rejected','not_found','error','failed'].includes(row.status);

function botRow(row){
  const duration=row.duration>=1000?(row.duration/1000).toFixed(1)+' 秒':row.duration+' ms';
  const caption=[CHAT_CHANNELS[row.channel]||row.channel,row.connection,botTime(row.at)].filter(Boolean).map(esc).join(' · ');
  const headline=`<span class="history-desc"><b>${esc(actions[row.action]||'消息')}</b><small>${caption}</small></span><span class="activity-result"><span class="history-result${problem(row)?' is-error':''}">${esc(labels[row.status]||'已处理')}</span><small>HTTP ${Number(row.http)} · ${esc(duration)}</small></span>`;
  return row.hasDetail
    ? `<details class="history-row" data-bot-event="${esc(row.id)}"><summary>${headline}</summary><div class="history-detail"></div></details>`
    : `<article class="history-row"><div class="activity-summary">${headline}</div></article>`;
}

function detailHTML(row){
  const text=(label,value)=>value?`<section class="activity-body"><h3>${label}</h3><pre>${esc(value)}</pre></section>`:'';
  const facts=[['消息 ID',row.messageId],['关联记录',row.reference]].filter(([,value])=>value);
  const photo=/^shot-[a-f0-9]{48}$/.test(row.reference||'')?`<a class="link-button" href="/api/v1/possession-screenshots/${esc(row.reference)}" target="_blank" rel="noopener">查看原始截图</a>`:'';
  const entry=/^msg-[a-f0-9]{64}$/.test(row.reference||'')?`<a class="link-button" href="#activity?tab=entries&draft=${esc(row.reference)}">查看关联的记账记录</a>`:'';
  return `${photo}${entry}${text('收到的消息',row.original)}${text('ERP 回复',row.reply)}
    ${facts.length?`<dl class="history-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:''}`;
}

export function deliveryHistoryHTML(rows){
  if(!rows.length)return activityEmpty('delivery');
  return `<div class="history-list">${rows.map(row=>{
    const pending=deliveryStatus(row)==='unknown';
    const status=row.status==='success'?'服务商已接收':row.status==='skipped'?'无需发送':pending?'结果待确认':'发送失败';
    return `<article class="history-row"><div class="activity-summary"><span class="history-desc"><b>${esc(row.channelName||'通知渠道')}${row.schedule==='test'?' · 测试':''}${row.messageTitle?' · '+esc(row.messageTitle):''}</b>
      <small>${botTime(Date.parse(row.at))} · ${Number(row.count)||0} 项${row.error?' · '+esc(row.error):''}</small></span>
      <span class="history-result${deliveryStatus(row)==='failed'||pending?' is-error':''}">${status}</span></div></article>`;
  }).join('')}</div>`;
}

export function createBotHistory({getUser,isReady,onExpired}){
  const $=selector=>document.querySelector(selector);
  const list=$('#bot-events'),note=$('#bot-events-note'),more=$('#bot-events-more'),refresh=$('#bot-events-refresh');
  const channel=$('#bot-event-channel'),filter=$('#bot-event-filter');
  let owner='',requestId=0,rows=[],limit=20;
  const tools=filter.closest('.activity-controls');
  const period=$('#bot-event-days'),stats=$('#bot-event-stats');
  const search=activitySearch(tools,'搜索消息、回复或连接名称',()=>{limit=20;if(owner)load();});

  async function request(suffix='',options={}){
    const response=await fetch('/api/integrations/bots/activity'+suffix,{cache:'no-store',...options});
    if(response.status===401)onExpired();
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'读取机器人日志失败');
    return data;
  }
  function draw(){
    const since=period.value?Date.now()-Number(period.value)*86400000:0;
    const scope=rows.filter(r=>(!channel.value||r.channel===channel.value)&&r.at>=since);
    const filters={messages:row=>row.action!=='probe',probe:row=>row.action==='probe',issues:problem,
      pending:row=>row.status==='pending_confirmation',recorded:row=>row.status==='recorded'};
    const matches=filter.value?scope.filter(filters[filter.value]):scope;
    const counts=[['','交互记录'],['recorded','入账回复'],['pending','待确认回复'],['issues','失败或需补充']];
    stats.hidden=!scope.length;
    stats.innerHTML=counts.map(([id,label])=>`<button type="button" data-bot-scope="${id}" aria-pressed="${filter.value===id}">
      <small>${label}</small><strong>${id?scope.filter(filters[id]).length:scope.length}</strong></button>`).join('');
    list.innerHTML=matches.length?matches.slice(0,limit).map(botRow).join(''):activityEmpty('bots',{filtered:Boolean(rows.length||search.value||channel.value||period.value||filter.value)});
    more.hidden=matches.length<=limit;
    note.textContent=matches.length?`已显示 ${Math.min(limit,matches.length)} / ${matches.length} 条`:'';
  }
  async function load(){
    const id=++requestId;
    refresh.disabled=true;note.textContent='正在读取…';
    try{
      const data=search.value?await request('/search',searchRequest(search.value)):await request();
      if(id===requestId&&owner){rows=data.items;draw();}
    }catch(error){if(id===requestId)note.textContent=error.message;}
    finally{if(id===requestId)refresh.disabled=false;}
  }
  function render(active,selected=''){
    const current=active&&isReady()?getUser()?.id||'':'';
    if(owner===current){
      if(current&&selected&&channel.value!==selected){channel.value=selected;limit=20;draw();}
      if(active&&!current)note.textContent='登录并连接服务器后即可查看。';
      return;
    }
    owner=current;requestId++;rows=[];limit=20;
    channel.value=selected;filter.value='';period.value='';search.reset();stats.replaceChildren();stats.hidden=true;
    more.hidden=true;list.replaceChildren();
    refresh.disabled=!owner;
    if(owner)load();else note.textContent=active?'登录并连接服务器后即可查看。':'';
  }
  refresh.onclick=()=>{if(owner)load();};
  more.onclick=()=>{limit+=20;draw();};
  channel.onchange=filter.onchange=period.onchange=()=>{limit=20;draw();};
  stats.onclick=event=>{
    const button=event.target.closest('[data-bot-scope]');
    if(!button)return;
    filter.value=button.dataset.botScope;limit=20;draw();
    stats.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  };
  list.onclick=event=>{
    if(!event.target.closest('[data-history-reset]'))return;
    channel.value=filter.value=period.value='';search.reset();limit=20;load();
  };
  list.addEventListener('toggle',async event=>{
    const row=event.target;
    if(!row.matches('details[data-bot-event]')||!row.open||row.dataset.loaded)return;
    const detail=row.querySelector('.history-detail');
    row.dataset.loaded='true';detail.textContent='正在读取这条交互…';
    try{
      const data=await request('/'+row.dataset.botEvent);
      if(row.isConnected)detail.innerHTML=detailHTML(data);
    }catch(error){if(row.isConnected){detail.textContent=error.message;delete row.dataset.loaded;}}
  },true);
  return {render};
}

const deliveryStatus=row=>row.status==='success'?'success':row.status==='skipped'?'skipped':
  row.status==='unknown'||/超时/.test(row.error||'')?'unknown':'failed';
export function deliveryMatches(rows,query='',channel='',mode=''){
  const words=query.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(row=>{
    if(channel&&row.channelName!==channel)return false;
    if(mode&&mode!==deliveryStatus(row))return false;
    const text=[row.messageTitle,row.channelName,row.error,row.schedule==='test'?'测试':'',botTime(Date.parse(row.at))]
      .join(' ').normalize('NFKC').toLowerCase();
    return words.every(term=>text.includes(term));
  });
}
export function renderDelivery(root,rows){
  if(!rows.length){root.innerHTML=activityEmpty('delivery');return;}
  const channels=[...new Set(rows.map(row=>row.channelName).filter(Boolean))];
  root.innerHTML=`<div class="activity-controls"><label>通知渠道<select data-send-channel>
    <option value="">全部渠道</option>${channels.map(name=>`<option>${esc(name)}</option>`).join('')}</select></label></div>
    <div class="log-scope" data-send-summary aria-label="按发送结果筛选"></div>
    <div data-send-list></div>`;
  const channel=root.querySelector('[data-send-channel]'),stats=root.querySelector('[data-send-summary]');
  const list=root.querySelector('[data-send-list]');
  const search=activitySearch(root.querySelector('.activity-controls'),'搜索提醒标题、渠道或错误原因',draw);
  let mode='';
  function draw(){
    const pool=deliveryMatches(rows,search.value,channel.value);
    const matches=mode?pool.filter(row=>deliveryStatus(row)===mode):pool;
    stats.innerHTML=[['','全部'],['success','已接收'],['failed','发送失败'],['unknown','待确认'],['skipped','无需发送']]
      .map(([key,title])=>`<button type="button" aria-pressed="${key===mode}" data-send-match="${key}"><small>${title}</small>
        <strong>${key?pool.filter(row=>deliveryStatus(row)===key).length:pool.length}</strong></button>`).join('');
    list.innerHTML=matches.length?deliveryHistoryHTML(matches):activityEmpty('delivery',{filtered:true});
  }
  channel.onchange=draw;
  stats.onclick=event=>{
    const item=event.target.closest('[data-send-match]');
    if(item){mode=item.dataset.sendMatch;draw();stats.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});}
  };
  list.onclick=event=>{
    if(event.target.closest('[data-history-reset]')){mode='';channel.value='';search.reset();draw();}
  };
  draw();
}
