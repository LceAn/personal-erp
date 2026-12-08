import { CHAT_CHANNELS } from './quick-entry.js?v=20261208.12';

const actions={screenshot:'购物截图',probe:'到达探测',chat:'私聊消息',capture:'登记收支',preview:'生成草稿',confirm:'确认草稿',cancel:'取消草稿',invalid:'无效请求'};
const labels={saved:'已保存',probe_ok:'身份校验通过',recorded:'已入账',pending_confirmation:'待确认',needs_input:'需要补充',answered:'已生成回复',help:'使用提示',permission_required:'权限限制',cancelled:'已取消',rejected:'处理失败',not_found:'未找到',empty:'暂无数据',handled:'已处理'};
const stamp=new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const botTime=ms=>Number.isFinite(ms)?stamp.format(ms):'';
const problem=row=>row.http>=400||['permission_required','needs_input'].includes(row.status);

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
  const photo=/^shot-[a-f0-9]{48}$/.test(row.reference||'')?`<a class="link-button" href="/api/v1/possession-screenshots/${esc(row.reference)}" target="_blank" rel="noopener">查看原始截图 ↗</a>`:'';
  return `${photo}${text('收到的消息',row.original)}${text('ERP 回复',row.reply)}
    ${facts.length?`<dl class="history-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:''}`;
}

export function deliveryHistoryHTML(rows){
  if(!rows.length)return '<p class="activity-empty">暂无通知发送记录。</p>';
  return `<div class="history-list">${rows.map(row=>{
    const pending=row.status==='unknown'||/超时/.test(row.error||'');
    const status=row.status==='success'?'服务商已接收':row.status==='skipped'?'无需发送':pending?'结果待确认':'发送失败';
    return `<article class="history-row"><div class="activity-summary"><span class="history-desc"><b>${esc(row.channelName||'通知渠道')}${row.schedule==='test'?' · 测试':''}${row.messageTitle?' · '+esc(row.messageTitle):''}</b>
      <small>${botTime(Date.parse(row.at))} · ${Number(row.count)||0} 项${row.error?' · '+esc(row.error):''}</small></span>
      <span class="history-result${row.status==='failed'||pending?' is-error':''}">${status}</span></div></article>`;
  }).join('')}</div>`;
}

export function createBotHistory({getUser,isReady,onExpired}){
  const $=selector=>document.querySelector(selector);
  const list=$('#bot-events'),note=$('#bot-events-note'),more=$('#bot-events-more'),refresh=$('#bot-events-refresh');
  const channel=$('#bot-event-channel'),filter=$('#bot-event-filter');
  let owner='',requestId=0,rows=[],limit=20;

  async function request(suffix=''){
    const response=await fetch('/api/integrations/bots/activity'+suffix,{cache:'no-store'});
    if(response.status===401)onExpired();
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'读取机器人日志失败');
    return data;
  }
  function draw(){
    const matches=rows.filter(row=>(!channel.value||row.channel===channel.value)
      && ({probe:()=>row.action==='probe',messages:()=>row.action!=='probe',issues:()=>problem(row)}[filter.value]?.()??true));
    list.innerHTML=matches.slice(0,limit).map(botRow).join('');
    more.hidden=matches.length<=limit;
    note.textContent=matches.length?`已显示 ${Math.min(limit,matches.length)} / ${matches.length} 条`:rows.length?'没有符合筛选条件的记录。':'还没有机器人交互记录。';
  }
  async function load(){
    const id=++requestId;
    refresh.disabled=true;note.textContent='正在读取…';
    try{
      const data=await request();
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
    channel.value=selected;filter.value='';more.hidden=true;list.replaceChildren();
    refresh.disabled=!owner;
    if(owner)load();else note.textContent=active?'登录并连接服务器后即可查看。':'';
  }
  refresh.onclick=()=>{if(owner)load();};
  more.onclick=()=>{limit+=20;draw();};
  channel.onchange=filter.onchange=()=>{limit=20;draw();};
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
