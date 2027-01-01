import { createBotConsole } from './bot-console.js?v=20270101.12';
import { botTime } from './activity-log.js?v=20270101.12';
import { CHAT_CHANNELS, isQuickAccount } from './quick-entry.js?v=20270101.12';

const CHAT_SETUP = {
  dingtalk: ['使用钉钉企业内部应用机器人，通过 Stream 接收单聊消息。', '填写接入程序收到的钉钉用户 ID。'],
  wecom: ['使用企业微信自建应用，由消息回调接入。', '填写企业微信回调里的成员 UserID。'],
  feishu: ['使用飞书应用机器人，订阅接收消息事件。', '填写同一应用收到的发送者 open_id。'],
  telegram: ['使用 Telegram Bot，通过长轮询或 Webhook 接收私聊。', '填写机器人收到的数字用户 ID。'],
};
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const tokenChannel = token => token.channel || 'shortcuts';
const valid = token => Date.parse(token.expiresAt) > Date.now();
const activeToken=token=>valid(token)&&!token.pausedAt&&!token.invalidReason;
function unavailableConnection(token){
  if(token.invalidReason==='ledger_changed')return '权限变更 · 请新建';
  if(token.invalidReason==='password_changed')return '密码变更 · 请轮换';
  if(!valid(token))return '令牌已过期';
  if(token.pausedAt)return '已暂停';
  return '';
}

function tokenManager(root, {getState,getUser,api,refresh,notify,context,bot,confirmAction}){
  const $ = selector => root.querySelector(selector);
  const form = $('[data-token-form]');
  const accountSelect = form.elements.accountID;
  const chat = root.dataset.tokenManager === 'chat';
  const setup = chat ? $('.bot-setup') : null;
  const create = $('button[type="submit"]');
  const error = $('[data-token-error]');
  const secret = $('[data-token-secret]');
  const secretBox = $('[data-token-secret-box]');
  let posting = false, setupInitialized = false;

  function syncAccounts(){
    const accounts = getState().accounts;
    const allowed = accounts.filter(account => isQuickAccount(account, form.elements.scope.value === 'income-expense' ? 'income' : 'expense'));
    if(accountSelect){
      const previous = accountSelect.value;
      accountSelect.innerHTML = allowed.map(account => `<option value="${esc(account.id)}">${esc(account.name)}${account.kind === 'creditCard' ? ' · 信用卡' : ''}</option>`).join('');
      if (allowed.some(account => account.id === previous)) accountSelect.value = previous;
    }
    const readOnly = getUser()?.sharedRole === 'read';
    const queryOnly = form.elements.scope.value === 'chat-read';
    if(chat){
      $('[data-capture-mode]').hidden=queryOnly;
      $('[data-account-policy]').hidden=queryOnly;
      form.elements.assistantRead.disabled=queryOnly;
      form.elements.assistantRead.closest('label').hidden=queryOnly;
    }
    create.disabled = posting || !chat&&!allowed.length || readOnly&&!queryOnly;
    const note = $('[data-permission-note]');
    if (note) note.textContent = readOnly&&!queryOnly ? (chat?'只读成员可选择「只查询账本」。':'只读成员无法创建写入令牌。') : !queryOnly&&!allowed.length ? '可在账户明细添加人民币账户，方便 AI 选账。' : '';
  }

  function clearSecret(){
    secret.value = '';
    secretBox.hidden = true;
  }
  function reset(){
    form.reset();
    setupInitialized = false;
    error.textContent = '';
    clearSecret();
  }
  function show(ready){
    $('[data-integration-unavailable]').hidden = ready;
    $('[data-integration-controls]').hidden = !ready;
    if (ready) syncAccounts();
  }
  function showList(tokens, status, events=[], loaded=false){
    if(setup&&loaded&&!setupInitialized){
      setup.open=!tokens.length;
      setupInitialized=true;
    }
    const {accounts} = getState();
    $('[data-token-list]').innerHTML = tokens.map(token => {
      const name = id => accounts.find(account => account.id === id)?.name || '账户已移除';
      const other = (token.accountIDs || []).filter(id => id !== token.accountID);
      const binding = token.scope==='chat-read'?[]:token.accountMode==='auto'?[token.captureMode==='auto'?'AI 自动入账':'AI 选账，每笔确认']:
        [`${chat?'原账户授权':'绑定账户'} ${name(token.accountID)}`, ...(other.length ? [`另授权 ${other.map(name).join('、')}`] : [])];
      const metadata = [token.senderId && `发送者 ${token.senderId}`, ...binding,
        token.scope==='chat-read'?'仅查询':token.scope==='expense'?'仅支出':'收支',
        token.assistantRead&&token.scope!=='chat-read'?'允许查询':null,valid(token) ? `有效至 ${token.expiresAt.slice(0,10)}` : '已过期'];
      const id=esc(token.id);
      if(!chat)return `<article class="integration-token"><div><strong>${esc(token.name)}</strong><small>${esc(metadata.filter(Boolean).join(' · '))}</small></div><button type="button" class="secondary-button" data-revoke-integration="${id}">撤销</button></article>`;
      const seen=events.find(event=>event.token===token.id&&event.at>=Date.parse(token.createdAt)&&event.http<400);
      const state=unavailableConnection(token)||(seen?(seen.status==='probe_ok'?'已验证接收':'已收到消息'):'已授权 · 待验证');
      return `<article class="bot-connection"><div class="bot-connection-info">
        <div class="bot-connection-title"><strong>${esc(token.name)}</strong><span class="bot-badge${activeToken(token)?'':' is-problem'}">${state}</span></div>
        <small>${esc(metadata.filter(Boolean).join(' · '))}</small>
        <small>${seen?'最近接收 '+botTime(seen.at):'暂无通过验证的接收记录'}</small></div>
        <div class="bot-connection-actions"><button type="button" class="secondary-button" data-bot-op="test" data-bot-id="${id}"${activeToken(token)?'':' disabled'}>试跑消息</button>
          <button type="button" class="link-button" data-bot-op="guide" data-bot-id="${id}">接入探测</button>
          <details class="row-menu"><summary class="link-button">管理 ▾</summary><div class="row-menu-items">
          <button type="button" class="link-button" data-bot-op="${token.pausedAt?'resume':'pause'}" data-bot-id="${id}"${valid(token)&&!token.invalidReason?'':' disabled'}>${token.pausedAt?'恢复':'暂停'}</button>
          <button type="button" class="link-button" data-bot-op="rotate" data-bot-id="${id}"${token.invalidReason==='ledger_changed'?' disabled':''}>轮换令牌</button>
          <button type="button" class="link-button danger-text" data-revoke-integration="${id}">撤销授权</button></div></details></div></article>`;

    }).join('');
    $('[data-token-status]').textContent = status || (tokens.length ? `${tokens.length} 个${chat?'连接':'写入令牌'}` : chat?'这个渠道还没有连接。':'还没有写入令牌。');
  }
  async function copy(field, message){
    try {
      await navigator.clipboard.writeText(field.value);
      notify(message);
    } catch {
      field.focus();
      field.select();
      notify('已选中文字，请手动复制');
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (create.disabled || !context().channel) return;
    const snapshot = context();
    const input = {...Object.fromEntries(new FormData(form)), channel: snapshot.channel};
    if (chat){input.accountMode='auto'; input.assistantRead=form.elements.assistantRead.checked;}
    posting = true;
    create.disabled = true;
    error.textContent = '';
    clearSecret();
    try {
      const created = await api('tokens',{method:'POST',body:JSON.stringify(input)});
      if (snapshot.version !== context().version) return;
      secret.value = created.token;
      secretBox.hidden = false;
      if(setup){
        form.reset();
        setup.open=false;
        secretBox.scrollIntoView({block:'nearest'});
      }
      notify('令牌已创建，请复制保存');
    } catch (e) {
      if (snapshot.version === context().version) error.textContent = e.message;
    } finally {
      posting = false;
      if (context().channel) syncAccounts();
      if (context().channel && snapshot.owner === context().owner) refresh();
    }
  });
  form.elements.scope.addEventListener('change',syncAccounts);
  accountSelect?.addEventListener('change',syncAccounts);
  $('[data-copy-token]').addEventListener('click',() => copy(secret,'令牌已复制'));
  $('[data-hide-token]').addEventListener('click',clearSecret);
  $('[data-refresh-tokens]').addEventListener('click',refresh);
  $('[data-token-list]').addEventListener('click',async event=>{
    const button=event.target.closest('[data-revoke-integration],[data-bot-op]');
    if(!button||button.disabled||!context().channel)return;
    const snapshot=context(),action=button.dataset.botOp||'revoke';
    const id=button.dataset.botId||button.dataset.revokeIntegration;
    if(action==='test')return bot.openTest(id);
    if(action==='guide')return bot.showGuide(id);
    const prompts={
      revoke:{title:'撤销机器人连接',text:'此令牌将立即失效。重新接入需要创建连接。',confirmLabel:'撤销连接',danger:true},
      rotate:{title:'轮换令牌',text:'旧令牌立即失效，请把新令牌更新到接入程序。',confirmLabel:'生成新令牌',danger:true},
    };
    button.disabled=true;
    try{
      if(chat&&prompts[action]&&!await confirmAction(prompts[action]))return;
      if(snapshot.version!==context().version)return;
      const data=action==='revoke'?await api('tokens/'+encodeURIComponent(id),{method:'DELETE'}):
        await api('bots/'+encodeURIComponent(id)+'/config',{method:'POST',body:JSON.stringify({action})});
      if(snapshot.version===context().version){
        clearSecret();
        if(data.token){secret.value=data.token;secretBox.hidden=false;secretBox.scrollIntoView({block:'nearest'});}
        notify({revoke:'连接令牌已撤销',rotate:'新令牌已生成，请复制保存',pause:'连接已暂停',resume:'连接已恢复'}[action]);
      }
      if(context().channel&&snapshot.owner===context().owner)refresh();
    }catch(error){if(snapshot.version===context().version)notify(error.message,'error');}
    finally{button.disabled=false;}
  });
  return {show,showList,clearSecret,reset,copy};
}

export function createConnectionsUI({getState,getUser,isReady,notify,onExpired,confirmAction}){
  const $ = selector => document.querySelector(selector);
  const widgets = [...document.querySelectorAll('[data-chat-channel]')];
  const endpoint = $('#integration-message-endpoint');
  const parser = $('#integration-chat-parser');
  let selected = 'dingtalk';
  let active = '', owner = '', ready = false, version = 0, requestId = 0;
  let tokens = [], listStatus = '', loaded = false, checking = false;
  let events=[];
  const managers = {};

  async function api(path, options={}){
    const response = await fetch('/api/integrations/'+path,{...options,headers:{'content-type':'application/json',...options.headers}});
    const payload = await response.json().catch(() => ({}));
    if (response.status === 401){ onExpired(); throw new Error('登录已过期'); }
    if (!response.ok) throw new Error(payload.error || '连接服务失败');
    return payload;
  }
  const bot=createBotConsole({api,notify,getContext:()=>({channel:active==='chat'&&ready?selected:''})});
  for (const root of document.querySelectorAll('[data-token-manager]')){
    const type = root.dataset.tokenManager;
    managers[type] = tokenManager(root,{getState,getUser,api,refresh,notify,bot,confirmAction,
      context: () => ({version,owner,channel: ready && active === type ? (type === 'chat' ? selected : 'shortcuts') : ''}),
    });
  }

  function display(){
    const channel=active==='chat'?selected:'shortcuts';
    const channelTokens=tokens.filter(token=>tokenChannel(token)===channel);
    managers[active]?.showList(channelTokens,listStatus,events,loaded);
    if (active !== 'chat') return;
    for (const button of widgets){
      const channel = button.dataset.chatChannel;
      const matching = tokens.filter(token => tokenChannel(token) === channel);
      const received=events.find(event=>event.channel===channel&&event.http<400&&matching.some(row=>row.id===event.token&&event.at>=Date.parse(row.createdAt)&&activeToken(row)));
      const authorized = matching.some(activeToken);
      button.setAttribute('aria-pressed',String(channel === selected));
      button.dataset.authorized = String(authorized);
      button.querySelector('[data-chat-status]').textContent = loaded
        ? received ? received.action==='probe'?'已验证接收':'已收到消息' : authorized ? '已授权 · 待验证' : matching.some(row=>row.invalidReason) ? '需要重新授权' : matching.some(row=>row.pausedAt&&valid(row)) ? '已暂停' : matching.length ? '令牌已过期' : '待授权'
        : checking ? '读取中…' : ready ? '状态未读取' : '待登录';
    }
    $('#chat-channel-title').textContent = CHAT_CHANNELS[selected]+'配置';
    $('#chat-channel-description').textContent = CHAT_SETUP[selected][0];
    $('#chat-sender-hint').textContent = CHAT_SETUP[selected][1];
    $('#bot-history-link').href='#activity?tab=bots&channel='+selected;
    bot.display({channel:selected,tokens:channelTokens});
  }

  async function refresh(){
    if (!active || !ready) return;
    const request = ++requestId, type = active;
    checking = true;
    if (!loaded) listStatus = '正在加载令牌…';
    display();
    try {
      const {tokens: rows} = await api('tokens');
      if (request !== requestId) return;
      tokens = rows.filter(token => token.scope !== 'read'&&token.channel!=='apple-health');
      listStatus = '';
      loaded = true;
    } catch (e) {
      if (request === requestId) listStatus = e.message;
    } finally {
      if (request === requestId){
        checking = false;
        display();
      }
    }
    if (type !== 'chat' || request !== requestId) return;
    const [settings,activity]=await Promise.allSettled([api('message-settings'),api('bots/activity')]);
    if(request!==requestId)return;
    parser.textContent=settings.status==='fulfilled'
      ? settings.value.model?`${settings.value.parser==='cloud'?'云端模型':'Ollama'} · ${settings.value.model}`:'使用规则解析'
      : '暂时无法读取模型配置。';
    if(activity.status==='fulfilled')events=activity.value.items;
    display();
  }

  function clear(){
    active = ''; owner = ''; ready = false; version++; requestId++;
    tokens = []; events=[];listStatus = ''; loaded = false; checking = false;
    bot.clear();
    for (const manager of Object.values(managers)){
      manager.reset();
      manager.show(false);
      manager.showList([],'');
    }
    parser.textContent = '连接服务器并登录后即可查看。';
  }

  function render(tab){
    const next = tab === 'tokens' ? 'shortcuts' : tab === 'bots' ? 'chat' : '';
    const nextOwner = getUser()?.id || '';
    const connected = Boolean(nextOwner && isReady());
    if (owner !== nextOwner) clear();
    if (active === next && ready === connected && owner === nextOwner){
      managers[active]?.show(ready);
      return;
    }
    managers[active]?.clearSecret();
    active = next; owner = nextOwner; ready = connected; version++; requestId++;
    tokens = []; events=[];listStatus = ''; loaded = false; checking = false;
    bot.clear();
    if (!active) return;
    managers[active].show(ready);
    const httpOrigin = /^https?:$/.test(location.protocol) ? location.origin : '';
    if (active === 'chat'){
      endpoint.value = httpOrigin ? httpOrigin+'/api/integrations/messages' : '';
      $('#copy-chat-endpoint').disabled = !httpOrigin;
      parser.textContent = ready ? '正在读取本地模型配置…' : '连接服务器并登录后即可查看。';
    } else {
      $('#integration-endpoint').value = httpOrigin ? httpOrigin+'/api/integrations/transactions' : '';
      $('#integration-network').textContent = location.protocol === 'https:' ? '请在快捷指令中使用本服务的 HTTPS 地址。' : 'HTTP 地址适用于可信内网。公网接入请配置 HTTPS。';
    }
    display();
    refresh();
  }

  for (const button of widgets) button.addEventListener('click',() => {
    if (selected === button.dataset.chatChannel) return;
    selected = button.dataset.chatChannel;
    bot.clear();
    version++;
    managers.chat.reset();
    managers.chat.show(ready);
    display();
  });
  $('#bot-events-refresh').addEventListener('click',refresh);
  $('#copy-chat-endpoint').addEventListener('click',() => managers.chat.copy(endpoint,'消息接口已复制'));

  return {render,clear};
}
