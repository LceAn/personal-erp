import {uiIcon} from './icons.js?v=20270101.12';
import {nudgeHTML} from './record-scenes.js?v=20270101.12';

const descriptions={
  bots:['chat','等待第一条机器人消息','接好一个渠道后，发送消息或测试连通性。这里会保留处理结果、耗时和可查看的原文。','机器人设置','#settings?tab=integrations&section=bots'],
  entries:['file','还没有助手记账记录','把支出发给工作台助手或已连接的机器人，回来核对入账结果或补全待确认记录。','打开助手','#assistant'],
  screenshots:['camera','还没有图片存档','连接钉钉后，可在这里核对收支凭证、待买物品和想去地点。','机器人设置','#settings?tab=integrations&section=bots'],
  models:['chip','还没有模型调用','在模型设置测试连接，或在助手中请求 AI 分析。直接查询账本时可能不会调用模型。','模型设置','#settings?tab=integrations&section=models'],
  delivery:['bell','还没有发送过通知','设置一个通知渠道后，这里会显示每次发送的时间、内容摘要和渠道反馈。','配置通知','#settings?tab=notifications&section=channels'],
};
export function activityEmpty(view,{filtered=false,paused=false}={}){
  if(filtered)return nudgeHTML({icon:'search',title:'没有符合条件的记录',note:'换个关键词试试，或清除筛选查看全部记录。',
    actions:'<button type="button" class="secondary-button" data-history-reset>清除筛选</button>'});
  const [icon,title,note,label,url]=descriptions[view];
  if(paused)return nudgeHTML({icon:'clock',title:'模型日志留存已暂停',note:'重新开启后，只记录新产生的模型调用。',actions:'<button type="button" class="secondary-button" data-log-retention>查看留存设置</button>'});
  return nudgeHTML({icon,title,note,actions:`<a href="${url}" class="secondary-button">${label}${uiIcon('chevron')}</a>`});
}

export function searchRequest(query,other={}){
  return {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query,...other})};
}

// 日志原文可能包含个人信息。主动提交后才查询，不在地址、浏览器历史或设置里存放关键词。
export function activitySearch(host,placeholder,onSearch){
  const form=document.createElement('form');
  form.className='history-search';form.role='search';form.autocomplete='off';
  form.innerHTML=`<label>${uiIcon('search')}<input type="search" maxlength="96" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <button type="button" class="history-clear" aria-label="清除关键词" hidden>×</button>
    <button type="submit">搜索</button>`;
  host.prepend(form);
  const input=form.querySelector('input'),clear=form.querySelector('.history-clear');
  input.placeholder=placeholder;input.setAttribute('aria-label',placeholder);
  let value='';
  const submit=()=>{
    value=input.value.trim();input.value=value;clear.hidden=!value;
    onSearch();
  };
  clear.onclick=()=>{input.value='';submit();input.focus();};
  form.onsubmit=event=>{event.preventDefault();submit();};
  input.oninput=()=>{if(!input.value&&value)submit();};
  return {get value(){return value;},reset(hidden=false){value='';input.value='';clear.hidden=true;form.hidden=hidden;}};
}
