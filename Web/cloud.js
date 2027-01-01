import {managedPeriod} from './schedule-links.js?v=20270101.12';
import {renewalBook,resolvedRenewal} from './renewal-match.js?v=20270101.12';
import {duplicatePlan} from './schedule-index.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {financeDay,addFinanceDays,pendingOccurrences} from './recurrence.js?v=20270101.12';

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
const secureLink=c=>secure()?'':`<p class="cx-alert">配对与 Google 授权需使用 HTTPS。${c.origin?'<a href="'+esc(c.origin)+'/'+link('apple')+'">在安全地址继续</a>':'请使用安全域名打开。'}</p>`;
function sourceCard(c,source){
  const mac=source==='icloud',on=mac?c.mac:c.pull;
  const can=mac?c.paired||c.canRelay:c.features?.includes('pull');
  const ready=mac?!!c.macReady:!!c.folder;
  const path=mac?'家底册-'+c.folderTag+'/账单收件箱':c.folderName||'已选云端文件夹';
  const trouble=mac?c.macError:c.scanError;
  const status=on?(trouble?'需要处理':!ready?'等待 Mac 建目录':mac&&!(c.paired?macStatus(c)==='在线':c.canRelay)?'等待 Mac':'收取中'):can?'可开启':'未开启';
  return `<div class="cx-source">
    <div class="cx-line">${icon(mac?'cloud':'database')}<div><h3>${dest[source]}</h3>
    <p>${mac?'Mac 每 5 分钟检查':'服务器每 15 分钟检查'}</p></div>${pill(status,on&&status==='收取中')}</div>
    ${on?`<small>${mac?esc(path):`<a href="https://drive.google.com/drive/folders/${esc(c.folder)}" target="_blank" rel="noopener noreferrer">${esc(path)}</a>`}</small>
      <small>${ready?'最近检查 · '+when(mac?c.macChecked:c.lastScan):'Mac 上线后自动处理，收到回执后才显示收取中。'}</small>
      ${alert(trouble)}<div class="cx-line">${mac?button('status','检查状态'):button('scan','立即拉取')}
      ${button('pause/'+source,'暂停','link-button')}</div>`:
      `<div class="cx-line">${button('guide/'+source,'开启收取')}<small>${can?'已连接':'引导连接并建目录'}</small></div>`}
  </div>`;
}
function wizard(c,source){
  const mac=source==='icloud',can=mac?c.paired||c.canRelay:c.features?.includes('pull');
  const route=mac?'setup':'auth';
  const place=mac?'iCloud 云盘 / 家底册-'+c.folderTag+' / 账单收件箱':'我的云端硬盘 / 家底册-'+c.folderTag+' · 账单收件箱';
  return `<form class="cx-config cx-wizard" data-cx-form="enable">
    <input type="hidden" name="source" value="${source}">
    <div class="cx-line"><div><h3 tabindex="-1">开启 ${dest[source]} 收取</h3></div>${button('cancel','收起','link-button')}</div>
    <ol class="cx-steps">
    <li><b>连接${mac?' Mac':' Google'}</b>
    <p>${can?mac?(c.paired?'已配对 Mac 桌面连接器。':'已发现你的 Mac 收件箱服务。只授权账单目录，无需安装第二个连接器。'):esc(c.email):
      mac?'在已登录 iCloud 的 Mac 上配对连接器，然后返回这里继续。':'授权 Google 读取云盘与创建专用目录。'}</p>
    ${can?'':`<a href="${link('apple')}" data-cx-next="${route}">${mac?'配对 Mac':'授权 Google'}</a>`}</li>
    <li><b>自动创建专用文件夹</b><p>${esc(place)}</p>
    <p>已有应用目录会直接复用。不会删除云盘内的文件。</p>
    ${!mac&&can?`<details><summary>高级 · 使用已有目录</summary><label>文件夹网址或 ID<input name="folder" placeholder="留空时自动创建"></label></details>`:''}</li>
    <li><b>放入已解压的个人账单</b><p>仅收取此目录下的 CSV 与 XLSX，单份最多 12 MB。${c.auto?'当前开启了自动入账，新目录也将使用此策略。':'默认先核对再入账，不会直接改变余额。'}</p></li>
    </ol>
    ${can?`<button type="submit" class="primary-button">${mac?'创建文件夹并开启':c.features.includes('provision')?'创建或验证目录并开启':'验证已有目录并开启'}</button>`:''}
    ${!mac&&can&&!c.features.includes('provision')?`<a href="${link('apple')}" data-cx-next="auth">重新授权以自动创建文件夹</a>`:''}
    <p role="alert" data-cx-error></p>
  </form>`;
}
function intake(c){
  const pending=c.entries.filter(r=>r.pending);
  return `<article class="card cx-card">
    ${heading('账单收件箱','先选择云盘，按引导创建专用目录。支付宝和微信个人账单仍需从支付平台导出并解压。','im-auto-title')}
    <div class="cx-grid">${sourceCard(c,'icloud')}${sourceCard(c,'google')}</div>
    <div data-cx-wizard></div>
    ${c.pull||c.mac?`<form data-cx-form="policy">
      <div class="cx-policy"><label>收到新账单后<select name="mode"><option value="review">只收取，核对后入账</option><option value="auto" ${c.auto?'selected':''}>明确匹配的自动入账</option></select></label>
      <button type="submit" class="secondary-button">保存入账方式</button></div>
      <p>自动入账仅处理${c.auto?' '+esc(c.since)+' ':'开启当天'}起成功且账户唯一匹配的微信、支付宝收支。历史记录、疑似重复和资金往来留待核对。</p>
    </form>`:''}
    ${c.entries.length?`<details class="cx-log" ${pending.length?'open':''}><summary>待核对 ${pending.length} 份 · 最近收取 ${c.entries.length} 份</summary>
      <p>待核对原件保存 7 天。处理后可移除原件，目录中的文件与账本保持不变。</p>
      ${c.entries.map(r=>`<div class="cx-line"><div><strong>${esc(r.name)}</strong><small>${dest[r.source]} · ${when(r.at)} · ${r.invalid?'解析失败，请核对文件':`已入账 ${r.applied} 笔 · 重复 ${r.duplicate} 笔 · 需核对 ${r.review} 行`}${!r.pending&&(r.invalid||r.review)?' · 原件已移除':''}</small></div>
      ${r.pending?button('review/'+r.digest,'核对')+button('dismiss/'+r.digest,'移除','link-button'):''}</div>`).join('')}
    </details>`:'<p class="cx-hint">暂无收件 · 已入账的单号自动跳过。<a href="'+link('tokens')+'">配置 iPhone 消费触发</a></p>'}
  </article>`;
}
function accounts(c){
  return `<article class="card cx-card">
    ${heading('设备与云服务','备忘录和提醒事项通过 Mac 同步。云盘收取与备份需要分别开启。')}
    ${secureLink(c)}
    <div class="cx-grid">
      <section class="cx-source"><div class="cx-line">${icon('cloud')}<div><h3>iCloud 云盘</h3><p>Mac 桌面连接器</p></div>${pill(!c.paired&&c.canRelay?'Mac 已在线':macStatus(c),macStatus(c)==='在线'||!c.paired&&c.canRelay)}</div>
        <p>${c.paired?'上次连接 '+when(c.heartbeat)+' · 家底册-'+c.folderTag:c.canRelay?'Mac 上的收件服务已连接。开启收取后才会检查云盘目录，备份需要单独配对。':'使用已登录 iCloud 的 Mac 读写专用目录，iPhone 可通过「文件」投递账单。'}</p>
        ${c.canRelay||c.paired?`<a href="${link('access')}">管理账单收件箱</a>`:''}
        ${alert(c.macError)}
        ${c.paired?button('unlink','解除配对','link-button'):secure()?button('setup','配对 Mac'):''}
      </section>
      <section class="cx-source"><div class="cx-line">${icon('database')}<div><h3>Google</h3><p>${esc(c.email||'云端硬盘与日历')}</p></div>${pill(c.email?'已授权':c.configured?'待授权':'待配置',c.email)}</div>
        <p>${c.email?c.features.map(k=>features[k]).filter(Boolean).join(' · '):c.configured?'选择日历、账单或备份，按需授权。':'需要 Google Cloud 的 Web 应用凭据。可以先测试服务器能否访问 Google 登录服务。'}</p>
        <div class="cx-line">
          ${secure()?button('auth',c.email?'更改授权':c.configured?'连接 Google':'配置 Google'):''}
          ${button('checkGoogle','测试连接','link-button')}
          ${c.email?button('disconnect','断开','link-button'):''}
        </div>
        <small data-cx-probe role="status" hidden></small>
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
      ${!c.configured?`<p>在 <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener noreferrer">Google Cloud</a> 创建「Web 应用」客户端，启用所需的 Calendar 或 Drive API。将下方地址原样添加到「已获授权的重定向 URI」。</p>
        <div class="cx-line"><code>${esc(location.origin)}/api/cloud/callback</code>${button('callback','复制地址','link-button')}</div>
        <div class="cx-grid"><label>客户端 ID<input name="clientID" required autocomplete="off"></label><label>客户端密钥<input name="clientSecret" type="password" required autocomplete="off"></label></div>`:''}
      ${check('calendar','只读日历 · 按需查看主日历未来 30 天的日程',c.features?.includes('calendar'))}
      ${check('backup','备份 · 允许管理本应用创建或获准访问的云端文件',c.features?.includes('backup'))}
      ${check('pull','拉取账单 · 需授予整个 Drive 的只读权限与应用文件管理权限，用于建目录和收取其中的账单。建议使用独立账号。',c.features?.includes('pull'))}
      <p>需要离线访问以执行定时任务。授权成功后需重新开启 Google 收取和备份计划。</p>
      <small data-cx-error role="alert"></small>
      <button class="primary-button" type="submit">前往 Google 授权</button>
    </form>
    <nav><a href="${link('access')}">配置账单收取</a><a href="${link('backup')}">设置自动备份</a></nav>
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
    ${heading('每日云端备份','按北京时间生成独立的 JSON 备份，可从本页恢复。')}
    <form data-cx-form="schedule">
      <div class="cx-options">
      ${option('off','仅手动导出',true)}
      ${option('icloud',c.paired?'Mac · '+macStatus(c):'需配对 Mac',c.paired)}
      ${option('google',c.features?.includes('backup')?esc(c.email):'需授权云盘',c.features?.includes('backup'))}
      </div>
      ${check('includeFiles','同时备份凭证、流水图片、购物截图和待核对账单原件',c.includeFiles===true)}
      <div class="cx-policy">
        <label>执行时间（北京时间）<input type="time" name="time" required value="${esc(c.time)}"></label>
        <a href="${link('apple')}">管理连接</a>
        <button class="primary-button" type="submit">保存计划</button>
        ${c.backup!=='off'?button('backup','立即备份'):''}
      </div>
      <p>备份以明文保存，请使用私人云盘。登录凭据、通知配置和原始对话不会上传。</p>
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
  const end=addFinanceDays(start,89);
  const included=new Set();
  for(const row of state.commitments||[]){
    const entries=[];
    if(row.billingDelegate){
      const months=new Set([0,28,56,84,89].map(offset=>addFinanceDays(start,offset).slice(0,7)));
      for(const month of months){
        const managed=managedPeriod(state,row,month);
        if(managed&&managed.period.day>=start&&managed.period.day<=end)
          entries.push({day:managed.period.day,bill:managed.bill});
      }
    }else for(const day of pendingOccurrences(state,row,start,end))entries.push({day,bill:duplicatePlan(state,row,day)?.bill});
    for(const {day,bill} of entries){
      if(bill){
        const key=JSON.stringify([bill.id,day]);
        if(included.has(key)||resolvedRenewal(renewalBook(state).get(bill.id),day))continue;
        included.add(key);
      }
      lines.push('BEGIN:VEVENT','UID:'+encodeURIComponent(row.id)+'-'+day+'@jiadice','DTSTAMP:'+stamp,
        'DTSTART;VALUE=DATE:'+date(day),'DTEND;VALUE=DATE:'+date(addFinanceDays(day,1)),
        'SUMMARY:'+clean(bill?.name||row.name),'TRANSP:TRANSPARENT','END:VEVENT');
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
  let poll,guideKey;
  const actionRefresh=()=>action('status');
  const templates={access:intake,apple:accounts,backup};
  const find=q=>root.querySelector(q);
  const ask=(title,text)=>confirm({title,text,confirmLabel:'确认',danger:true});
  async function action(key,form){
    const [action,digest]=key.split('/');
    const ticket=generation;
    if(!root||root.hasAttribute('aria-busy'))return;
    root.setAttribute('aria-busy','true');
    try{
      if(action==='guide'||action==='cancel'){
        const box=find('[data-cx-wizard]');
        box.innerHTML=action==='cancel'?'':wizard(config,digest);
        box.querySelector('h3')?.focus();
        return;
      }
      if(action==='setup'||action==='auth'){
        for(const panel of root.querySelectorAll('.cx-config')){
          panel.hidden=panel.matches(action==='setup'?'[data-cx-mac]':'form')?!panel.hidden:true;
          if(panel.hidden&&panel.elements?.clientSecret)panel.elements.clientSecret.value='';
          if(!panel.hidden)panel.scrollIntoView?.({block:'nearest'});
        }
        return;
      }
      if(action==='checkGoogle'){
        const probe=find('[data-cx-probe]');
        probe.hidden=false;
        probe.textContent='正在从服务器检查 Google 登录服务…';
        const checked=await api({action});
        if(ticket!==generation)return;
        probe.textContent=checked.verified?'Google 账号验证成功。':!secure()?'服务可达。请从安全地址继续授权。':
          config.configured?'服务可达。请继续登录并授权。':'服务可达。尚未授权，请先配置 Web 应用凭据。';
        return;
      }
      if(action==='connect'){
        if(!form.querySelector('input[type=checkbox]:checked'))throw Error('请至少选择一项服务。只查看日程可单选「只读日历」。');
        form.querySelector('[data-cx-error]').textContent='';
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
      if(action==='enable'){
        input.folder=input.folder?.match(/\/folders\/([\w-]+)/)?.[1]||input.folder;
        if(config.auto){
          if(!await ask('确认目录用于自动入账','该目录内符合规则的账单将直接改变余额。'))return;
          input.confirmAuto=true;
        }
        form.querySelector('[data-cx-error]').textContent='正在检查目录…';
      }
      if(action==='pause'){
        input.source=digest;
        if(!await ask('暂停收取','暂停 '+dest[digest]+' 的账单收取。已有文件和流水会保留。'))return;
      }
      if(action==='policy'){
        input.auto=input.mode==='auto';
        if(input.auto&&!config.auto&&
          !await ask('启用自动入账','专用目录内符合条件的收支将直接更新余额。请确认只有自己的账单。'))return;
      }
      if(action==='schedule'&&input.backup!=='off'&&(input.backup!==config.backup||input.includeFiles&&!config.includeFiles)&&
        !await ask('开启每日备份',(input.includeFiles?'账本与附件原件':'账本')+'将以明文保存到 '+dest[input.backup]+'。请确认这是你的私人目录。'))return;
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
      if(['schedule','policy','pause'].includes(action))notify('设置已保存');
      if(action==='enable')notify(input.source==='icloud'?'已通知 Mac，请等待目录检查回执':'目录已验证，已开启收取');
      const waiting=result.mac&&!result.macReady&&!result.macError;
      if(root.dataset.cloud==='access'&&waiting){
        clearTimeout(poll);
        poll=setTimeout(()=>{if(ticket===generation&&!find('.cx-wizard')&&find('[name=mode]')?.value===(config.auto?'auto':'review'))actionRefresh();},12000);
      }
      if(root.dataset.cloud==='apple'&&sessionStorage.getItem(guideKey)){
        const route=sessionStorage.getItem(guideKey);
        const ready=route==='auth'?result.features?.includes('pull'):result.paired||result.canRelay;
        if(ready){
          find('.cx-card').insertAdjacentHTML('afterbegin','<a class="cx-return" href="'+link('access')+'">连接已就绪，继续创建账单文件夹</a>');
        }else{
          const panel=route==='auth'?find('form[data-cx-form=connect]'):find('[data-cx-mac]');
          if(secure()&&panel){panel.hidden=false;if(route==='auth')panel.elements.pull.checked=true;}
        }
      }
      if(root.dataset.cloud==='access'&&sessionStorage.getItem(guideKey)){
        const source=sessionStorage.getItem(guideKey)==='setup'?'icloud':'google';
        if(source==='icloud'?result.canRelay||result.paired:result.features?.includes('pull')){
          sessionStorage.removeItem(guideKey);find('[data-cx-wizard]').innerHTML=wizard(result,source);
        }
      }
      if(action==='scan'||action==='status'&&root.dataset.cloud==='access'&&result.entries.some(r=>r.applied))await sync();
    }catch(e){
      if(ticket!==generation)return;
      if(action==='checkGoogle')find('[data-cx-probe]').textContent=e.message;
      else if(form?.querySelector('[data-cx-error]'))form.querySelector('[data-cx-error]').textContent=e.message;
      else if(!config)root.innerHTML='<article class="card cx-card"><h2 id="im-auto-title">云服务暂不可用</h2>'+alert(e.message)+button('status','重试')+'</article>';
      else notify(e.message||'请求失败','error');
    }finally{if(ticket===generation)root.removeAttribute('aria-busy');}
  }
  for(const node of document.querySelectorAll('[data-cloud]')){
    node.addEventListener('click',e=>{const next=e.target.closest('[data-cx-next]');if(next)sessionStorage.setItem(guideKey,next.dataset.cxNext);const b=e.target.closest('[data-cx]');if(b&&node===root)action(b.dataset.cx);});
    node.addEventListener('submit',e=>{e.preventDefault();if(node===root)action(e.target.dataset.cxForm,e.target);});
  }
  return {render(page){
    const {user,online}=context(),id=[page,user?.id,user?.sharedRole,online].join('/');
    if(account===id)return;
    clearTimeout(poll);generation++;account=id;config=null;guideKey='erp.inbox-guide.'+user?.id;
    if(root){root.replaceChildren();root.removeAttribute('aria-busy');}
    root=page&&document.querySelector('[data-cloud="'+page+'"]');
    if(!root)return;
    if(!user||!online||user.sharedRole==='read'){
      root.innerHTML='<article class="card cx-card"><h2 id="im-auto-title" tabindex="-1">云服务</h2><p>'+(user?.sharedRole==='read'?'当前账本为只读，无法配置收取与备份。':'登录并连接服务器后可管理云端服务。')+'</p></article>';return;
    }
    root.innerHTML='<span id="im-auto-title" tabindex="-1">正在检查连接…</span>';action('status');
  }};
}
