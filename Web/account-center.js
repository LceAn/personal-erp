import {uiIcon} from './icons.js?v=20270101.12';

export function clientLabel(agent=''){
  const os=/iPhone/.test(agent)?'iPhone':/iPad/.test(agent)?'iPad':/Android/.test(agent)?'Android':/Windows/.test(agent)?'Windows':/Macintosh|Mac OS/.test(agent)?'macOS':/Linux/.test(agent)?'Linux':'';
  const browser=/MicroMessenger/.test(agent)?'微信':/DingTalk/i.test(agent)?'钉钉':/Edg[A-Za-z]*\//.test(agent)?'Edge':/Firefox|FxiOS/.test(agent)?'Firefox':/Chrome|CriOS/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'';
  return [os,browser].filter(Boolean).join(' · ')||'其他客户端';
}
const when=stamp=>Number.isFinite(Date.parse(stamp))?new Date(stamp).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'时间未知';
const events={login:'登录成功',login_failed:'登录失败',mfa_failed:'验证码错误',login_blocked:'登录被拒',registered:'账号注册'};
const $=id=>document.getElementById(id);
const text=(id,v)=>{$(id).textContent=v};
const agentIcon=ua=>uiIcon(/iPhone|Android|iPad/.test(ua)?'phone':'device');

// Render locally. The provisioning URI never leaves the browser for encoding.
function drawCode(qrcode,uri){
  const qr=qrcode(0,'M');
  qr.addData(uri);
  qr.make();
  const canvas=$('totp-qr'),count=qr.getModuleCount(),scale=6;
  canvas.height=canvas.width=(count+8)*scale;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#101820';
  for(let i=0;i<count;i++)for(let j=0;j<count;j++){
    if(qr.isDark(i,j))ctx.fillRect((j+4)*scale,(i+4)*scale,scale,scale);
  }
}

export function createAccountCenter({getUser,setMfa,online,expire,notify,esc,confirm,copy}){
  let owner='',section='',generation=0,sessionRequest=0,busy=false,remaining=null;
  const active=()=>owner&&owner===getUser()?.id;
  async function request(path,method='GET',body){
    const response=await fetch('/api/auth/'+path,{method,cache:'no-store',...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
    const data=await response.json().catch(()=>null);
    if(response.status===401&&data?.error==='请先登录'&&active())expire();
    if(!response.ok||!data)throw Error(data?.error||'请求失败，请稍后重试');
    return data;
  }
  function edit(on){
    $('profile-display-form').hidden=!on;
    $('ac-edit').setAttribute('aria-expanded',String(on));
    $('profile-display-name').value=getUser()?.displayName||'';
    if(on)$('profile-display-name').focus();
  }
  $('ac-edit').onclick=()=>edit($('profile-display-form').hidden);
  $('ac-cancel').onclick=()=>edit(false);
  function dismiss(){
    for(const id of ['totp-setup','ac-verify','totp-backup'])$(id).hidden=true;
    $('ac-verify').reset();
    $('totp-setup').reset();
    $('totp-qr').width=0;
    $('totp-secret-display').value=$('totp-backup-codes').value='';
    $('totp-setup').querySelector('details').open=false;
    text('ac-mfa-error','');
    $('totp-toggle').hidden=false;
    $('ac-recovery').hidden=!getUser()?.totpEnabled;
  }
  function sync(){
    const on=!!getUser()?.totpEnabled;
    text('ac-mfa-state',on?'已开启':'未开启');
    $('ac-mfa-state').closest('button').classList.toggle('ac-attention',!on);
    const hint=remaining==null?'管理认证器和备份码':'剩余 '+remaining+' 个备份码';
    text('ac-mfa-hint',on?hint:'使用认证器保护登录');
    text('totp-state-text',on?'已开启，登录时需要动态验证码或备份码。':'开启后，登录时还需验证身份。');
    text('totp-toggle',on?'关闭验证':'开启两步验证');
    text('ac-remaining',remaining===0?'备份码已用完，请重新生成。':hint);
    $('ac-recovery').hidden=!on||!$('totp-backup').hidden||!$('ac-verify').hidden;
  }
  function clear(){
    generation++;sessionRequest++;owner=section='';remaining=null;
    $('ac-refresh').disabled=false;
    dismiss();
    $('password-form').reset();
    $('delete-account-form').reset();
    $('password-new').dispatchEvent(new Event('input'));
    $('profile-authed').querySelectorAll('[data-toggle-pwd]').forEach(b=>{if($(b.dataset.togglePwd).type==='text')b.click()});
    text('password-error','');text('delete-account-error','');
    $('delete-account-form').closest('details').open=false;
    edit(false);
    for(const id of ['ac-events','session-list','ac-display','profile-username','ac-count','ac-local','ac-device-count'])text(id,'');
    $('profile-display-name').value='';
    $('revoke-sessions').disabled=true;
  }
  function sessionRow(s){
    return `<div class="ac-row${s.current?' ac-current':''}"><i>${agentIcon(s.userAgent)}</i>
      <div><strong>${clientLabel(s.userAgent)}</strong>
      <small>登录于 ${when(s.createdAt)} · 到期 ${when(s.expiresAt)}</small></div>
      ${s.current?'<span class="ac-chip">当前设备</span>':`<button class="secondary-button" data-revoke-session="${esc(s.id)}">退出</button>`}</div>`;
  }
  async function sessions(){
    if(!active())return;
    const ticket=++sessionRequest;
    $('ac-refresh').disabled=true;
    $('revoke-sessions').disabled=true;
    try{
      if(!online())throw Error();
      const data=await request('sessions');
      if(!active()||ticket!==sessionRequest)return;
      const rows=data.sessions.sort((a,b)=>Number(b.current)-Number(a.current));
      const here=rows.find(s=>s.current);
      text('ac-count',rows.length+' 个会话');
      text('ac-device-count',rows.length);
      text('ac-local',here?'本机 · '+clientLabel(here.userAgent):'查看并管理登录设备');
      $('session-list').innerHTML=rows.map(sessionRow).join('')||'<p>暂无活跃会话</p>';
      $('revoke-sessions').disabled=!rows.some(s=>!s.current);
      if(typeof data.totpEnabled==='boolean'){
        if(data.totpEnabled!==!!getUser().totpEnabled)dismiss();
        setMfa(data.totpEnabled);remaining=data.backupCodesRemaining;sync();
      }
    }catch{
      if(!active()||ticket!==sessionRequest)return;
      text('ac-count','暂不可用');text('ac-local','重新连接后刷新');text('ac-device-count','');
      text('session-list','无法获取登录设备，请检查连接后刷新。');
    }finally{if(ticket===sessionRequest)$('ac-refresh').disabled=false;}
  }
  async function history(){
    const version=generation;
    try{
      if(!online())throw Error();
      const {events:rows}=await request('events?scope=login&pageSize=5');
      if(!active()||version!==generation)return;
      $('ac-events').innerHTML=rows.filter(r=>Object.hasOwn(events,r.event)).slice(0,3).map(r=>`<div class="ac-row"><i>${agentIcon(r.ua)}</i><div><strong>${clientLabel(r.ua)}</strong><small>${when(r.at)}${r.mfa==='backup'?' · 备份码':r.mfa==='totp'?' · 认证器':''}</small></div><span class="ac-chip${['login','registered'].includes(r.event)?'':' ac-warning'}">${events[r.event]}</span></div>`).join('')||'<p>暂无登录记录</p>';
    }catch{if(active()&&version===generation)$('ac-events').innerHTML='<button type="button" class="link-button" data-ac-retry>加载失败，点击重试</button>';}
  }
  $('ac-refresh').onclick=sessions;
  $('profile-authed').addEventListener('click',async e=>{
    const goto=e.target.closest('[data-ac-goto]');
    if(goto){$('settings-tab-account-'+goto.dataset.acGoto)?.click();return;}
    if(e.target.closest('[data-ac-retry]'))return history();
    if(e.target.closest('[data-ac-close]'))return dismiss();
    const revoke=e.target.closest('[data-revoke-session]');
    if(!revoke)return;
    const version=generation;
    const name=revoke.closest('.ac-row').querySelector('strong').textContent;
    if(!await confirm({title:'退出此会话',text:name+' 将需要重新登录。当前设备保持登录。',confirmLabel:'确认退出'})||version!==generation)return;
    revoke.disabled=true;
    try{
      await request('sessions/'+encodeURIComponent(revoke.dataset.revokeSession),'DELETE');
      if(active()&&version===generation)notify('该会话已退出');
    }catch(error){if(version===generation)notify(error.message,'error');}
    finally{if(active()&&version===generation)sessions();}
  });
  function verify(action){
    dismiss();
    const renew=action==='renew';
    $('ac-verify').dataset.action=action;
    $('ac-verify').hidden=false;$('totp-toggle').hidden=$('ac-recovery').hidden=true;
    text('ac-verify-title',renew?'重新生成备份码':'关闭两步验证');
    text('ac-verify-hint',renew?'确认后原备份码全部失效，请保存新的一组。':'确认后仅需密码即可登录，现有备份码将失效。');
    text('ac-verify-apply',renew?'确认重新生成':'确认关闭');
    $('ac-password').focus();
  }
  async function change(action,fields){
    if(busy||!active())return;
    const version=generation;
    const buttons=[...$('ac-mfa').querySelectorAll('button')];
    busy=true;buttons.forEach(b=>b.disabled=true);text('ac-mfa-error','');
    try{
      const data=await request('totp/'+action,'POST',fields);
      if(!active()||version!==generation)return;
      if(action==='setup'){
        $('totp-setup').hidden=false;$('totp-toggle').hidden=true;
        $('totp-secret-display').value=data.secret;
        try{
          const {default:qrcode}=await import('./qr-code.js?v=20270101.12');
          if(!active()||version!==generation)return;
          drawCode(qrcode,data.otpauth);
        }catch{$('totp-setup').querySelector('details').open=true;text('ac-mfa-error','二维码生成失败，请手动添加密钥。');}
        $('totp-confirm-code').focus();
        return;
      }
      sessionRequest++;
      setMfa(action!=='disable');
      remaining=data.backupCodes?.length??null;
      dismiss();
      if(data.backupCodes){
        $('totp-toggle').hidden=true;
        $('totp-backup').hidden=false;
        $('totp-backup-codes').value=data.backupCodes.join('\n');
        $('totp-backup-codes').focus();
      }
      sync();notify(action==='disable'?'已关闭两步验证':action==='renew'?'已更新备份码，请立即保存':'已开启两步验证，请保存备份码');
    }catch(e){if(active()&&version===generation)text('ac-mfa-error',e.message);}
    finally{busy=false;buttons.forEach(b=>b.disabled=false);}
  }
  $('totp-toggle').onclick=()=>getUser()?.totpEnabled?verify('disable'):change('setup');
  $('ac-renew').onclick=()=>verify('renew');
  $('totp-setup').onsubmit=e=>{e.preventDefault();change('enable',{code:$('totp-confirm-code').value.trim()});};
  $('ac-verify').onsubmit=e=>{e.preventDefault();change(e.target.dataset.action,{password:$('ac-password').value,code:$('ac-code').value.trim()});};
  $('totp-backup-done').onclick=dismiss;
  for(const [button,field] of [['totp-copy-secret','totp-secret-display'],['totp-backup-copy','totp-backup-codes']]){
    $(button).onclick=async()=>{
      try{await copy($(field).value);notify('已复制');}
      catch{$(field).select();notify('请手动复制选中的内容','error');}
    };
  }
  return {clear,sessions,edit,render(tab){
    const user=getUser();
    if(!user||!tab){if(owner)clear();return;}
    const changed=owner!==user.id||section!==tab;
    if(changed){clear();owner=user.id;section=tab;}
    text('ac-display',user.displayName||user.username);
    text('profile-username',user.username);
    if($('profile-display-form').hidden)$('profile-display-name').value=user.displayName||'';
    sync();
    if(changed){sessions();if(tab==='profile')history();}
  }};
}
