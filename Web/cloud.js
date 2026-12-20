import {uiIcon} from './icons.js?v=20261220.6';
import {financeDay,addFinanceDays,pendingOccurrences} from './recurrence.js?v=20261220.6';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const when=at=>at?new Date(at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'暂无记录';
const dest={icloud:'iCloud 云盘',google:'Google Drive',off:'关闭'};
const features={pull:'拉取账单',backup:'保存备份',calendar:'日历只读'};
const secure=()=>location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname);
const link=page=>'#settings?tab='+(page==='backup'?'data':'integrations')+'&amp;section='+page;
const icon=name=>`<i class="cx-mark cx-${name}">${uiIcon(name)}</i>`;
const pill=(text,on)=>`<span class="cx-pill ${on?'on':''}">${esc(text)}</span>`;
const button=(key,text,cls='secondary-button')=>`<button type="button" class="${cls}" data-cx="${key}">${text}</button>`;
const alert=text=>text?`<p class="cx-alert">${esc(text)}</p>`:'';
const check=(name,text,checked=false)=>`<label class="cx-check"><input type="checkbox" name="${name}" ${checked?'checked':''}><span>${text}</span></label>`;
const heading=(title,note,id='')=>`<header class="cx-line"><div><h2 ${id?'id="'+id+'" tabindex="-1"':''}>${title}</h2><p>${note}</p></div>${button('status','刷新','link-button')}</header>`;
const macStatus=c=>!c.paired?'未配对':Date.now()-Date.parse(c.heartbeat)<12*60000?'在线':'等待 Mac';
const secureLink=c=>secure()?'':`<p class="cx-alert">配对与 Google 授权需使用 HTTPS。${c.origin?'<a href="'+esc(c.origin)+'/'+link('apple')+'">在安全地址继续 ↗</a>':'请使用安全域名打开。'}</p>`;
function intake(c){
  const google=c.features?.includes('pull');
  const option=(name,source,key,available,detail)=>`<div class="cx-source">
    <div class="cx-line">${icon(key)}<div><h3>${name}</h3><p>${source}</p></div>
    ${available?check(key==='cloud'?'mac':'pull','收取',key==='cloud'?c.mac:c.pull):'<a href="'+link('apple')+'">去连接 ↗</a>'}</div>${detail}</div>`;
  const pending=c.entries.filter(r=>r.pending);
  return `<article class="card cx-card">
    ${heading('账单收件箱','支付宝、微信个人账单需先导出解压。将 CSV 或 XLSX 放入专用目录，关掉网页也能收取。','im-auto-title')}
    <form data-cx-form="intake">
      <div class="cx-grid">
      ${option('iCloud 云盘','由 Mac 每 5 分钟收取','cloud',c.paired,c.paired?'<small>家底册-'+c.folderTag+'/账单收件箱 · '+macStatus(c)+'</small>'+alert(c.macError):'')}
      ${option('Google Drive','服务器每 15 分钟拉取','database',google,google?`<label>账单文件夹 ID<input name="folder" placeholder="粘贴 Drive 文件夹网址或 ID" value="${esc(c.folder)}"></label>`:'')}
      </div>
      ${c.paired||google?`<div class="cx-policy"><label>收到新账单后<select name="mode"><option value="review">只收取，核对后入账</option><option value="auto" ${c.auto?'selected':''}>明确匹配的自动入账</option></select></label>
        <button type="submit" class="primary-button">保存收取设置</button></div>
        <p>自动入账仅处理${c.auto?' '+esc(c.since)+' ':'开启当天'}起成功且账户唯一匹配的微信、支付宝收支，将更新余额。历史、疑似重复和资金往来留待核对。请勿放入他人账单。</p>`:''}
      ${c.pull?`<div class="cx-line"><small>Google 上次成功检查 · ${when(c.lastScan)}</small>${button('scan','立即拉取')}</div>${alert(c.scanError)}`:''}
      ${c.mac?`<small>Mac 上次检查 · ${when(c.macChecked)}</small>`:''}
    </form>
    ${c.entries.length?`<details class="cx-log" ${pending.length?'open':''}><summary>待核对 ${pending.length} 份 · 最近收取 ${c.entries.length} 份</summary>
      <p>待核对原件保存 7 天。处理后可移除原件，目录中的文件与账本保持不变。</p>
      ${c.entries.map(r=>`<div class="cx-line"><div><strong>${esc(r.name)}</strong><small>${dest[r.source]} · ${when(r.at)} · ${r.invalid?'解析失败，请核对文件':`已入账 ${r.applied} 笔 · 重复 ${r.duplicate} 笔 · 需核对 ${r.review} 行`}${!r.pending&&(r.invalid||r.review)?' · 原件已移除':''}</small></div>
      ${r.pending?button('review/'+r.digest,'核对')+button('dismiss/'+r.digest,'移除','link-button'):''}</div>`).join('')}
    </details>`:'<p class="cx-hint">暂无收件 · 已入账的单号自动跳过。<a href="'+link('tokens')+'">配置 iPhone 消费触发 ↗</a></p>'}
  </article>`;
}
function accounts(c){
  return `<article class="card cx-card">
    ${heading('设备与云服务','每项服务单独授权。连接后，在数据导入或备份与恢复中启用任务。')}
    ${secureLink(c)}
    <div class="cx-grid">
      <section class="cx-source"><div class="cx-line">${icon('cloud')}<div><h3>iCloud 云盘</h3><p>Mac 桌面连接器</p></div>${pill(macStatus(c),macStatus(c)==='在线')}</div>
        <p>${c.paired?'上次连接 '+when(c.heartbeat)+' · 家底册-'+c.folderTag:'使用已登录 iCloud 的 Mac 读写专用目录，iPhone 可通过「文件」投递账单。'}</p>
        ${alert(c.macError)}
        ${c.paired?button('unlink','解除配对','link-button'):secure()?button('setup','配对 Mac'):''}
      </section>
      <section class="cx-source"><div class="cx-line">${icon('database')}<div><h3>Google</h3><p>${esc(c.email||'云端硬盘与日历')}</p></div>${pill(c.email?'已授权':'未连接',c.email)}</div>
        <p>${c.email?c.features.map(k=>features[k]).join(' · '):'按需授权日历、读取账单或写入备份。可随时断开。'}</p>
        ${secure()?button('auth',c.email?'更改授权':'连接 Google'):''}
        ${c.email?button('disconnect','断开','link-button'):''}
      </section>
    </div>
    ${alert(c.oauthError)}
    <section class="cx-config" data-cx-mac hidden>
      <h3>在 Mac 上安装连接器</h3>
      <ol><li>确认已启用 iCloud 云盘并安装 Node.js 22 或更高版本。<a href="/api/cloud/client" download>下载连接器</a></li>
      <li>在终端运行 <code>node $HOME/Downloads/jiadice-drive.mjs setup ${esc(location.origin)}</code> ${button('command','复制命令','link-button')}</li>
      <li>按提示输入配对码，再刷新本页。${button('code','生成配对码')}<output data-cx-code></output></li></ol>
      <p>配对后每 5 分钟检查一次任务。启用收件后可上传账单，启用备份后可下载账本。卸载命令 <code>node $HOME/Downloads/jiadice-drive.mjs remove</code></p>
    </section>
    <form data-cx-form="connect" class="cx-config" hidden>
      <h3>选择 Google 授权范围</h3>
      ${!c.configured?`<p>在 <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener noreferrer">Google Cloud ↗</a> 创建 Web 应用，启用所需的 Drive 或 Calendar API，将此地址登记为授权回调。</p>
        <div class="cx-line"><code>${esc(location.origin)}/api/cloud/callback</code>${button('callback','复制地址','link-button')}</div>
        <div class="cx-grid"><label>客户端 ID<input name="clientID" required autocomplete="off"></label><label>客户端密钥<input name="clientSecret" type="password" required autocomplete="off"></label></div>`:''}
      ${check('calendar','只读日历 · 按需查看主日历未来 30 天的日程',c.features?.includes('calendar'))}
      ${check('backup','备份 · 允许管理本应用创建或获准访问的云端文件',c.features?.includes('backup'))}
      ${check('pull','拉取账单 · 需授予整个 Drive 的只读权限，服务仅扫描指定目录。建议使用独立账号。',c.features?.includes('pull'))}
      <p>需要离线访问以执行定时任务。授权成功后需重新开启 Google 收取和备份计划。</p>
      <button class="primary-button" type="submit">前往 Google 授权</button>
    </form>
    <nav><a href="${link('access')}">配置账单收取 →</a><a href="${link('backup')}">设置自动备份 →</a></nav>
  </article>
  <article class="card cx-card">
    <div class="cx-line">${icon('calendar')}<div><h3>日历互通</h3><p>导出未来 90 天未核销的周期收支，仅含名称和日期。Apple、Google 日历均可导入，单次快照。</p></div>
      ${button('ics','导出 .ics')}${c.features?.includes('calendar')?button('calendar','查看 Google 日程'):''}</div>
    <div data-cx-events></div>
  </article>`;
}
function backup(c){
  const option=(key,detail,ok)=>`<label class="cx-source cx-target">
    <input type="radio" name="backup" value="${key}" ${c.backup===key?'checked':''} ${ok?'':'disabled'}>
    <span><strong>${dest[key]}</strong><small>${detail}</small></span></label>`;
  return `<article class="card cx-card">
    ${heading('每日云端备份','从服务器导出当前账本，保留独立 JSON 文件。可通过下方「从备份恢复」导入。')}
    <form data-cx-form="schedule">
      <div class="cx-options">
      ${option('off','仅手动导出',true)}
      ${option('icloud',c.paired?'Mac · '+macStatus(c):'需配对 Mac',c.paired)}
      ${option('google',c.features?.includes('backup')?esc(c.email):'需授权云盘',c.features?.includes('backup'))}
      </div>
      <div class="cx-policy">
        <label>执行时间（北京时间）<input type="time" name="time" required value="${esc(c.time)}"></label>
        <a href="${link('apple')}">管理连接 ↗</a>
        <button class="primary-button" type="submit">保存计划</button>
        ${c.backup!=='off'?button('backup','立即备份'):''}
      </div>
      <p>文件包含明文财务记录，不含登录凭据、通知配置、原始对话和截图。请使用私人云盘，自行管理历史文件。</p>
      <div class="cx-history"><strong>${c.backup==='off'?'自动备份已关闭':dest[c.backup]+' · 每天 '+esc(c.time)}</strong>
        ${c.backup==='icloud'?`<small>家底册-${c.folderTag}/账本备份 · Mac 离线时等待重新连接。仅验证本机写入，云端状态请在「文件」中查看。</small>`:''}
        ${c.backup==='google'?'<small>存入「我的云端硬盘」根目录。失败后每 30 分钟重试。</small>':''}
        ${c.pending?'<small>正在等待 Mac 接收任务</small>':''}
        ${c.lastBackup?`<small>最近成功 · ${when(c.lastBackup)} · ${dest[c.lastTarget]} · ${esc(c.lastFile)}</small>`:''}
      </div>
      ${alert(c.backupError||(c.backup==='icloud'&&c.macError))}
    </form></article>`;
}
export function calendarFile(state,start=financeDay()){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Jiadice//Calendar//CN','CALSCALE:GREGORIAN'];
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const clean=s=>String(s).replace(/[\\;,]/g,'\\$&').replace(/\r\n?|\n/g,'\\n');
  const date=s=>s.replaceAll('-','');
  for(const row of state.commitments||[]){
    for(const day of pendingOccurrences(state,row,start,addFinanceDays(start,89))){
      lines.push('BEGIN:VEVENT','UID:'+encodeURIComponent(row.id)+'-'+day+'@jiadice','DTSTAMP:'+stamp,
        'DTSTART;VALUE=DATE:'+date(day),'DTEND;VALUE=DATE:'+date(addFinanceDays(day,1)),
        'SUMMARY:'+clean(row.name),'TRANSP:TRANSPARENT','END:VEVENT');
    }
  }
  if(!lines.includes('BEGIN:VEVENT'))return '';
  const encoder=new TextEncoder();
  return [...lines,'END:VCALENDAR',''].map(line=>{
    let out='',n=0;
    for(const char of line){
      const len=encoder.encode(char).length;
      if(n+len>75){out+='\r\n ';n=1;}
      out+=char;n+=len;
    }
    return out;
  }).join('\r\n');
}
async function api(input){
  const res=await fetch('/api/cloud/manage',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input),cache:'no-store'});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'连接失败');
  return data;
}
export function createCloudPanel({context,copy,notify,confirm,sync,review}){
  let root,account='',generation=0,config;
  const templates={access:intake,apple:accounts,backup};
  const find=q=>root.querySelector(q);
  const ask=(title,text)=>confirm({title,text,confirmLabel:'确认',danger:true});
  async function action(key,form){
    const [action,digest]=key.split('/');
    const ticket=generation;
    if(!root||root.hasAttribute('aria-busy'))return;
    root.setAttribute('aria-busy','true');
    try{
      if(action==='setup'||action==='auth'){
        for(const panel of root.querySelectorAll('.cx-config'))panel.hidden=panel.matches(action==='setup'?'[data-cx-mac]':'form')?!panel.hidden:true;
        return;
      }
      if(['callback','command'].includes(action)){
        await copy(action==='callback'?location.origin+'/api/cloud/callback':'node $HOME/Downloads/jiadice-drive.mjs setup '+location.origin);
        notify('已复制');return;
      }
      if(action==='ics'){
        const file=calendarFile(context().state);
        if(!file)throw Error('未来 90 天没有待处理的周期收支。');
        const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([file],{type:'text/calendar;charset=utf-8'}));
        a.download='家底册-周期收支.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return;
      }
      const input={action,digest};
      if(form)for(const [k,v] of new FormData(form))input[k]=form.elements.namedItem(k)?.type==='checkbox'?true:v.trim();
      if(action==='intake'){
        input.auto=input.mode==='auto';
        if(input.auto&&!input.pull&&!input.mac)throw Error('请先启用一个账单目录。');
        input.folder=input.folder?.match(/\/folders\/([\w-]+)/)?.[1]||input.folder;
        if(input.auto&&(!config.auto||input.folder!==config.folder||!!input.mac!==config.mac||!!input.pull!==config.pull)&&
          !await ask('启用自动入账','专用目录内符合条件的收支将直接更新余额。请确认只有自己的账单。'))return;
      }
      if(action==='schedule'&&input.backup!=='off'&&input.backup!==config.backup&&
        !await ask('开启每日备份','账本明文 JSON 将保存到 '+dest[input.backup]+'。请确认这是你的私人目录。'))return;
      if(action==='disconnect'&&!await ask('断开 Google','停止此账号的拉取和云端备份，已保存的文件会保留。'))return;
      if(action==='unlink'&&!await ask('解除 Mac 配对','此设备的访问权限立即失效，文件保留在 iCloud。'))return;
      if(action==='dismiss'&&!await ask('移除待核对原件','只移除收件箱中的副本。相同的文件不会再次自动收取，可手动导入。'))return;
      if(ticket!==generation)return;
      const result=await api(input);
      if(ticket!==generation)return;
      if(action==='connect'){location.assign(result.url);return;}
      if(action==='code'){find('[data-cx-code]').textContent=result.code+' · 10 分钟内有效';return;}
      if(action==='review'){
        await sync();
        if(ticket===generation)await review(new File([Uint8Array.from(atob(result.data),c=>c.charCodeAt(0))],result.name));
        return;
      }
      if(action==='calendar'){
        find('[data-cx-events]').innerHTML='<h3>未来 30 天 · 主日历（最多 30 项）</h3>'+
          (result.events.map(e=>`<div class="cx-line"><small>${esc(e.time?.length===10?e.time:when(e.time))}</small><span>${esc(e.name)}</span></div>`).join('')||'<p>暂无日程</p>');
        return;
      }
      config=result;
      root.innerHTML=templates[root.dataset.cloud](result);
      if(['schedule','intake'].includes(action))notify('设置已保存');
      if(action==='scan'||action==='status'&&root.dataset.cloud==='access'&&result.entries.some(r=>r.applied))await sync();
    }catch(e){
      if(ticket!==generation)return;
      if(!config)root.innerHTML='<article class="card cx-card"><h2 id="im-auto-title">云服务暂不可用</h2>'+alert(e.message)+button('status','重试')+'</article>';
      else notify(e.message||'请求失败','error');
    }finally{if(ticket===generation)root.removeAttribute('aria-busy');}
  }
  for(const node of document.querySelectorAll('[data-cloud]')){
    node.addEventListener('click',e=>{const b=e.target.closest('[data-cx]');if(b&&node===root)action(b.dataset.cx);});
    node.addEventListener('submit',e=>{e.preventDefault();if(node===root)action(e.target.dataset.cxForm,e.target);});
  }
  return {render(page){
    const {user,online}=context(),id=[page,user?.id,user?.sharedRole,online].join('/');
    if(account===id)return;
    generation++;account=id;config=null;
    if(root){root.replaceChildren();root.removeAttribute('aria-busy');}
    root=page&&document.querySelector('[data-cloud="'+page+'"]');
    if(!root)return;
    if(!user||!online||user.sharedRole==='read'){
      root.innerHTML='<article class="card cx-card"><h2 id="im-auto-title" tabindex="-1">云服务</h2><p>'+(user?.sharedRole==='read'?'当前账本为只读，无法配置收取与备份。':'登录并连接服务器后可管理云端服务。')+'</p></article>';return;
    }
    root.innerHTML='<span id="im-auto-title" tabindex="-1">正在检查连接…</span>';action('status');
  }};
}
