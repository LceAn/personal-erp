const guides={
  dingtalk:{step:'在钉钉开放平台创建企业内部应用机器人，使用 Stream 接收单聊和卡片回调。开通互动卡片权限后，私聊可直接选账户、确认或取消。',url:'https://github.com/open-dingtalk/dingtalk-stream-sdk-nodejs'},
  wecom:{step:'在企业微信建自建应用，配置接收消息并完成回调校验与解密。',url:'https://developer.work.weixin.qq.com/document/path/90930'},
  feishu:{step:'在飞书开放平台建应用机器人，添加「接收消息」事件并发布应用。',url:'https://open.feishu.cn/document/server-docs/im-v1/message/events/receive'},
  telegram:{step:'通过 BotFather 建立机器人。内网部署可使用长轮询接收私聊。',url:'https://core.telegram.org/bots/api#getupdates'},
};
const statusLabels={probe_ok:'身份校验通过',recorded:'已入账',pending_confirmation:'待确认',needs_input:'需要补充',answered:'已回复',help:'返回使用提示',permission_required:'权限限制',cancelled:'已取消',rejected:'未通过',not_found:'未找到',empty:'暂无数据',handled:'已处理'};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createBotConsole({api,notify,getContext}){
  const $=selector=>document.querySelector(selector);
  const dialog=$('#bot-test-dialog'),form=$('#bot-test-form'),result=$('#bot-test-result');
  const select=$('#bot-probe-token'),example=$('#bot-probe-example');
  let rows=[],channel='',testingId='',generation=0;
  function updateExample(){
    const row=rows.find(token=>token.id===select.value);
    example.textContent=JSON.stringify({action:'probe',channel,senderId:row?.senderId||'<平台发送者 ID>',
      conversationId:'<应用标识:会话ID>',chatType:'private'},null,2);
  }
  function display({channel:selected,tokens}){
    channel=selected;
    rows=tokens;
    $('#bot-platform-step').textContent=guides[channel].step;
    $('#chat-platform-doc').href=guides[channel].url;
    const prior=select.value;
    select.replaceChildren(...(rows.length?rows:[{name:'还没有连接',id:''}]).map(row=>{
      const option=document.createElement('option');option.value=row.id;option.textContent=row.name;return option;
    }));
    if(rows.some(row=>row.id===prior))select.value=prior;
    updateExample();
  }
  function openTest(id){
    const row=rows.find(token=>token.id===id);
    if(!row)return;
    testingId=id;generation++;
    form.reset();result.textContent='';
    form.elements.text.value=row.scope==='chat-read'?'本月花了多少？':'今天午饭 38 元';
    $('#bot-test-connection').textContent=row.name+' · '+row.senderId;
    form.querySelector('[type=submit]').disabled=false;
    dialog.showModal();
  }
  function showGuide(id){$('#bot-probe').open=true;select.value=id;updateExample();$('#bot-probe').scrollIntoView({block:'nearest'});}
  function clear(){
    testingId='';generation++;form.reset();result.textContent='';
    if(dialog.open)dialog.close();
  }
  select.addEventListener('change',updateExample);
  $('#bot-probe-copy').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(example.textContent);notify('探测请求已复制');}
    catch{const selection=window.getSelection();const range=document.createRange();range.selectNodeContents(example);selection.removeAllRanges();selection.addRange(range);notify('已选中请求，可手动复制');}
  });
  dialog.querySelector('[data-close-bot-test]').addEventListener('click',clear);
  dialog.addEventListener('close',()=>{if(!dialog.open){testingId='';generation++;result.textContent='';}});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=form.querySelector('[type=submit]');
    if(!testingId||!getContext().channel||submit.disabled)return;
    const version=generation;
    submit.disabled=true;result.textContent='正在模拟处理…';
    try{
      const data=await api('bots/'+encodeURIComponent(testingId)+'/test',{method:'POST',body:JSON.stringify({text:form.elements.text.value})});
      if(version!==generation||!dialog.open)return;
      const label=statusLabels[data.status]||data.status;
      result.innerHTML=`<strong>${esc(label)}</strong><p>${esc(data.text||data.error||'模拟处理已完成')}</p>`;
    }catch(error){if(version===generation)result.textContent=error.message;}
    finally{if(version===generation)submit.disabled=false;}
  });
  return {display,openTest,showGuide,clear};
}
