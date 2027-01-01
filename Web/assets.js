import { objectImg, objectFor, accountObject } from './objects.js?v=20270101.12';
import { workspaceHash } from './workspace.js?v=20270101.12';
import { financeDay, addFinanceDays } from "./recurrence.js?v=20270101.12";
import { inventoryIcon } from './inventory-icons.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import {recordCSV} from './record-tools.js?v=20270101.12';
import {knownPaymentRate} from './account-activity.js?v=20270101.12';
import {starterHTML} from './record-scenes.js?v=20270101.12';
import { formatMoney, possessionSavingsSnapshot, roundMoney, ledgerCurrency } from './model.js?v=20270101.12';

const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const kindLabels = {cash:'可动用资金', restrictedAsset:'受限资产', liability:'负债账户', creditCard:'信用卡'};
const kindIcons = {cash:'wallet', restrictedAsset:'shield', liability:'home', creditCard:'card'};
const kindTones = {cash:'cash', restrictedAsset:'restricted', liability:'debt', creditCard:'credit'};
const blank = (title, note) => `<div class="asset-no-results"><span>⌕</span><h3>${esc(title)}</h3><p>${esc(note)}</p><button class="secondary-button" data-reset-asset-filters>清除筛选</button></div>`;
const sectionHead = (title, detail) => `<div class="asset-list-heading"><h3>${esc(title)}</h3><small>${esc(detail)}</small></div>`;

function matchesKind(row,kind){
  const {item,isDebt,cny}=row;
  switch(kind){
    case 'all':return true;
    case 'debt':return isDebt&&cny>0;
    case 'negative':return !isDebt&&cny<0;
    case 'prepaid':return isDebt&&cny<0;
    case 'restrictedAsset':return item.kind==='restrictedAsset'||(isDebt&&cny<0);
    case 'missing':return !item.institution&&!item.bankName;
    default:return item.kind===kind;
  }
}

export function accountChecksHTML(report,selected){
  const checks=[['all','全部账户'],['negative','负余额'],['prepaid','溢缴及多还'],['missing','缺少机构']];
  return `<div class="checks-heading"><h3>账户核对</h3><button class="link-button" data-view="dashboard">财务总览</button></div>
    <div class="check-list">${checks.map(([kind,label])=>`<button data-account-check="${kind}" aria-pressed="${selected===kind}"><span>${label}</span><b>${report.accounts.filter(r=>matchesKind(r,kind)).length}</b></button>`).join('')}</div>
    <p class="asset-basis-note">负余额已计入账本。溢缴及多还的部分计入受限资产，可查阅流水后校准。</p>
`;
}

export function assetAccountsHTML(state, report, filters) {
  const query=filters.query.trim().toLocaleLowerCase();
  const loans=new Map((state.loans||[]).map(loan=>[loan.accountID,loan]));
  const rows=report.accounts.filter(row=>{const {item,balance}=row;return (!query||[item.name,item.institution,item.bankName,item.lastFour,item.currency].join(' ').toLocaleLowerCase().includes(query)) && matchesKind(row,filters.kind) && (!filters.nonzero||Math.abs(balance)>0.005);});
  rows.sort((a,b)=>filters.sort==='name'?a.item.name.localeCompare(b.item.name,'zh-CN'):Math.abs(b.cny)-Math.abs(a.cny));
  const content=['cash','restrictedAsset','liability','creditCard'].map(kind=>{
    const group=rows.filter(row=>row.item.kind===kind);
    if(!group.length)return '';
    const isDebt=group[0].isDebt;
    const total=group.reduce((n,r)=>n+(isDebt?Math.max(0,r.cny):r.cny),0);
    const prepaid=isDebt?group.reduce((n,r)=>n+Math.max(0,-r.cny),0):0;
    const estimated=group.some(row=>row.balance!==0&&knownPaymentRate(state,row.item)==null);
    const detail=[group.length+' 个',estimated?'含暂估':'',(!isDebt||total||!prepaid)?(isDebt?'待还 ':'')+formatMoney(total):'',prepaid?'溢缴 '+formatMoney(prepaid):''].filter(Boolean).join(' · ');
    return `<section class="asset-account-group">${sectionHead(kindLabels[kind],detail)}${group.map(({item,balance,cny,isDebt})=>{
      const currency=item.currency||'人民币',isCNY=ledgerCurrency(item)==='人民币';
      const edit=item.kind==='creditCard'?`data-edit-card="${esc(item.id)}"`:`data-edit-record="${esc(item.id)}" data-record-type="account"`;
      const institution=item.institution||item.bankName||'未设置机构';
      const loan=loans.get(item.id);
      const loanEntry=kind!=='liability'?'':loan?`<a class="asset-action secondary-action asset-loan-link" href="${esc(workspaceHash('loans',{loan:loan.id}))}">贷款档案</a>`:
        `<button type="button" class="asset-action secondary-action" data-life-add="loan" data-loan-account="${esc(item.id)}">关联贷款</button>`;

      const amount=isCNY?formatMoney(Math.abs(balance)):new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Math.abs(balance));
      const status=isDebt&&balance<0?'溢缴 / 多还':!isDebt&&balance<0?'负余额':isDebt?'待还金额':'当前余额';
      return `<div class="asset-row account-asset-row"><span class="asset-icon ${kindTones[kind]}">${objectImg(accountObject(kind,item.name))}</span><div class="asset-copy"><div class="asset-name">${esc(item.name)}${balance<0?`<span class="status-tag ${isDebt?'ready':'expired'}">${isDebt?'溢缴':'需核对'}</span>`:''}</div><div class="asset-detail">${esc(institution)}${item.lastFour?` · 尾号 ${esc(item.lastFour)}`:''} · ${esc(currency)}${loan?` · ${esc(loan.title)}`:''}${kind==='creditCard'&&item.dueDay?` · ${item.dueDay} 日还款`:''}</div></div><span class="asset-value ${isDebt&&balance>0||!isDebt&&balance<0?'tone-red':''}"><small>${status}</small>${!isDebt&&balance<0?'−':''}${amount}${!isCNY?`<em>${knownPaymentRate(state,item)==null?'暂按 1:1 估算':'≈'} ${formatMoney(isDebt?Math.abs(cny):cny)} CNY</em>`:''}</span><span class="asset-actions"><button class="asset-action secondary-action" data-account-ledger="${esc(item.id)}">流水</button>${item.archived===true?'':`<button type="button" class="asset-action secondary-action" data-calibrate-id="${esc(item.id)}">校准</button>`}<button class="asset-action secondary-action" ${edit}>编辑</button>${loanEntry}</span></div>`;
    }).join('')}</section>`;
  }).join('');
  const listed=['cash','restrictedAsset','liability','creditCard'].flatMap(kind=>rows.filter(row=>row.item.kind===kind));
  return {ids:listed.map(row=>row.item.id),content:content||blank('没有符合条件的账户','试试账户名、机构、尾号，或清除筛选。'),caption:`显示 ${rows.length} / ${state.accounts.length} 个账户 · 分组金额按筛选结果折算成人民币`};
}

const isPlanned = item => item.purchaseStatus==='planned';
const warrantySoon = (item, today) => item.warrantyUntil && item.warrantyUntil>=today && item.warrantyUntil<=addFinanceDays(today,30);

const inventoryDate = item => financeDay((isPlanned(item) ? item.targetDate : item.purchaseDate) || '');
const costLabel = value => value?.dailyCost ? `${formatMoney(value.dailyCost.amount)} / 天` : '—';
function inventoryItemHTML(item, value, today, layout) {
  const planned = isPlanned(item);
  const status = item.purchaseVoided ? [item.purchaseVoided === 'refund' ? '已退款' : '原单已撤销', 'muted']
    : planned ? ['计划购入', 'plan'] : !value ? ['尚未持有', 'muted']
      : warrantySoon(item, today) ? ['保修临期', 'warn'] : item.checkedOn === today ? ['今日已盘点', 'checked'] : item.checkedOn ? ['已盘点', 'checked'] : ['待盘点', 'pending'];
  const date = inventoryDate(item);
  const amount = planned ? item.purchasePrice : value?.value;
  const icon = inventoryIcon(item);
  const illustrated = layout === 'cards';
  return `<button type="button" class="inventory-${illustrated ? 'tile' : 'row'}" data-open-possession="${esc(item.id)}" aria-haspopup="dialog">
    ${illustrated ? `<span class="inventory-stage">${objectImg(objectFor(item))}</span>` : ''}
    <span class="inventory-item">${illustrated ? '' : `<span class="inventory-item-icon" data-inventory-icon="${icon}">${objectImg(objectFor(item))}</span>`}<span><strong>${esc(item.name)}</strong><small>${esc(item.category || '未分类')}${item.storageLocation ? ' · ' + esc(item.storageLocation) : ''}</small></span></span>
    <span class="inventory-time"><small>${planned ? '目标日期' : '购入日期'}</small>${date ? `<time datetime="${esc(date)}">${esc(date)}</time>` : '日期待补'}${value?.dailyCost ? `<span class="inventory-age"> · ${value.dailyCost.days} 天</span>` : ''}</span>
    <span class="inventory-state" data-tone="${status[1]}">${status[0]}</span>
    <span class="inventory-cost"><small>日均成本</small><strong>${costLabel(value)}</strong></span>
    <span class="inventory-value"><small>${planned ? '目标金额' : '参考价值'}</small><strong>${amount != null ? formatMoney(amount) : planned?'价格待补':'—'}</strong></span>
    ${illustrated ? '' : uiIcon('chevron')}
  </button>`;
}

export function assetPossessionsHTML(state, report, filters, today=financeDay()) {
  const query = String(filters.query || '').trim().normalize('NFKC').toLowerCase();
  const values = new Map(report.possessions.map(row => [row.item.id, row]));
  const items = state.possessions;
  const unchecked = report.possessions.filter(({item}) => !item.checkedOn).length;
  const soon = report.possessions.filter(({item}) => warrantySoon(item, today)).length;
  const costRows = report.possessions.filter(row => row.dailyCost !== null);
  const dailyTotal = costRows.reduce((sum, row) => sum + row.dailyCost.amount, 0);
  const layout = filters.layout === 'cards' ? 'cards' : 'list';
  const matches = items.filter(item => {
    if (query && ![item.name, item.category, item.platform, item.memo, item.storageLocation, item.serialNumber].join(' ').normalize('NFKC').toLowerCase().includes(query)) return false;
    if (filters.category === 'none' && item.category) return false;
    if (filters.category?.startsWith('value:') && item.category !== filters.category.slice(6)) return false;
    if (filters.location === 'none' && item.storageLocation) return false;
    if (filters.location?.startsWith('place:') && item.storageLocation !== filters.location.slice(6)) return false;
    if (filters.kind === 'planned') return isPlanned(item);
    if (filters.kind === 'owned') return values.has(item.id);
    if (filters.kind === 'unchecked') return values.has(item.id) && !item.checkedOn;
    if (filters.kind === 'warranty-soon') return values.has(item.id) && warrantySoon(item, today);
    if (filters.kind === 'missing-date') return values.has(item.id) && !values.get(item.id).dailyCost;
    return true;
  });
  const byName = (a,b) => a.name.localeCompare(b.name,'zh-CN') || a.id.localeCompare(b.id);
  const warrantyDate = item => item.warrantyUntil >= today ? item.warrantyUntil : '';
  const byDate = (a,b,date,direction) => {
    const first = date(a), second = date(b);
    return first && second ? direction * first.localeCompare(second) : Number(!first) - Number(!second);
  };
  const key = filters.sort || 'recent';
  const comparators = {
    recent: (a,b) => byDate(a,b,inventoryDate,-1),
    oldest: (a,b) => byDate(a,b,inventoryDate,1),
    daily: (a,b) => (values.get(b.id)?.dailyCost?.amount ?? -1) - (values.get(a.id)?.dailyCost?.amount ?? -1),
    value: (a,b) => (values.get(b.id)?.value ?? b.purchasePrice ?? 0) - (values.get(a.id)?.value ?? a.purchasePrice ?? 0),
    warranty: (a,b) => byDate(a,b,warrantyDate,1),
    name: byName,
  };
  matches.sort((a,b) => (comparators[key] || comparators.recent)(a,b) || byName(a,b));
  const planned = items.filter(isPlanned).length;
  const groups = [
    ['已持有', matches.filter(item => values.has(item.id))],
    ['购买计划', matches.filter(isPlanned)],
    ['尚未持有或已撤销', matches.filter(item => !values.has(item.id) && !isPlanned(item))],
  ];
  const list = groups.filter(([,rows]) => rows.length).map(([title,rows]) => `<section class="inventory-group">
    <h3>${title}<small>${rows.length} 项</small></h3><div class="inventory-group-items">${rows.map(item => inventoryItemHTML(item, values.get(item.id), today, layout)).join('')}</div></section>`).join('');
  const missing = report.possessions.length - costRows.length;
  const overview = [
    ['box','当前持有',`${report.possessions.length} 项`,`${planned} 项购买计划 · ${unchecked} 项待盘点`,'owned'],
    ['wallet','参考总值',formatMoney(report.fixedAssets),`购入原值 ${formatMoney(report.originalFixedAssets)}`,''],
    ['chart','持有实物合计日均',costRows.length ? `${formatMoney(dailyTotal)} / 天` : '—',`${costRows.length} 项参与${missing ? ' · '+missing+' 项缺购入日期' : ''}`,missing ? 'missing-date' : ''],
    ['shield','保修临期',`${soon} 项`,`未来 30 天内到期`,'warranty-soon'],
  ].map(([icon,label,amount,note,filter]) => {
    const tag = filter ? 'button' : 'div';
    return `<${tag} class="card inventory-metric"${filter ? ` type="button" data-inventory-filter="${filter}" aria-pressed="${filter === filters.kind}"` : ''}>
      <span class="inventory-metric-icon">${uiIcon(icon)}</span><span><small>${label}</small><strong>${amount}</strong><em>${note}</em></span></${tag}>`;
  }).join('');
  const headings = layout === 'list' ? '<div class="inventory-table-head" aria-hidden="true"><span>物品</span><span>日期</span><span>状态</span><span>日均成本</span><span>参考金额</span><span></span></div>' : '';
  const content = list ? `<div class="inventory-directory inventory-directory--${layout}">${headings}${list}</div>`
    : items.length ? blank('没有符合条件的物品','试试其他分类、位置或关键词。')
      : starterHTML({tone:'inventory',title:'开始整理实物资产',note:'购入日期用于计算每天的持有成本，保修到期前会显示在待办里。',options:[
        {icon:'box',label:'补录已有物品',hint:'登记原值，不扣款',attrs:'data-add-existing-asset'},
        {icon:'bag',label:'登记新购',hint:'同时记录付款',attrs:'data-create-record="possession"'},
        {icon:'target',label:'计划购买',hint:'设定价格和目标日期',attrs:'data-new-asset-plan'}
      ]});
  return {ids:groups.flatMap(([,rows])=>rows.map(item=>item.id)), content, overview, caption:`显示 ${matches.length} / ${items.length} 项`};
}

export function assetPossessionDetailHTML(state, report, item, today=financeDay()){
  const value=report.possessions.find(row=>row.item.id===item.id);
  const planned=isPlanned(item);
  const savings=planned?possessionSavingsSnapshot(state,item):null;
  const total=planned?item.purchasePrice:value?.value;
  const hobby=state.hobbies?.find(row=>row.id===item.hobbyID);
  const source=state.logs.find(row=>row.id===item.sourceLogID);
  const field=(label,text)=>`<div><dt>${label}</dt><dd>${esc(text||'—')}</dd></div>`;
  const fields=planned?[
    ['储蓄账户',savings.fundingAccount?.name],['目标日期',savings.targetDate?financeDay(savings.targetDate):''],
    ['还差',total==null?'价格待补':formatMoney(savings.remaining)],['关联兴趣',hobby?.name],
  ]:[
    ['存放位置',item.storageLocation],['编号',item.serialNumber],
    ['保修至',item.warrantyUntil],['最近盘点',item.checkedOn],
    ['购入日期',item.purchaseDate?financeDay(item.purchaseDate):'待补录'],['购买渠道',item.platform],
    ['取得方式',item.purchaseOrigin==='expense'?'由消费原单登记':item.acquisitionMode==='opening'?'已有资产补录':'购入登记'],['关联兴趣',hobby?.name],
  ];
  const guidance=planned?(total==null?'可补充参考价格，补充后计算储蓄进度。':savings.affordable?'关联余额已覆盖这件物品的目标金额。':savings.overdue?'目标日期已过，可调整计划。':savings.requiredDailySaving!==null?`每天还需存 ${formatMoney(savings.requiredDailySaving)}。`:'关联储蓄账户及目标日期后，可查看每天需存金额。'):
    (item.purchaseVoided?(item.purchaseVoided==='refund'?'原消费已全额退款。':'原消费记录已撤销。'):
      value?.hasValuation?`${esc(value.date)} 更新估值`:value?'尚未估值，参考价值采用购入原值。':'购入登记尚未生效。');
  const id=esc(item.id);
  return `<section class="inventory-detail-summary"><div><small>${planned?'目标金额':'参考价值'}</small><strong>${total!=null?formatMoney(total):'—'}</strong></div>
      <div><small>${planned?'储蓄进度':'购入原值'}</small><strong>${planned?`${total==null?'待补价格':savings.progressPercent+'%'}`:formatMoney(item.purchasePrice)}</strong></div>
       ${value ? `<div><small>当前日均成本</small><strong>${costLabel(value)}</strong><small>${value.dailyCost ? `购入原值 ÷ ${value.dailyCost.days} 个自然日` : '补录购入日期后计算'} </small></div>` : ''}
      <p>${guidance}</p></section>
    ${value?.note?`<section class="inventory-detail-note"><h3>估值备注</h3><p>${esc(value.note)}</p></section>`:''}
    <dl class="inventory-detail-fields">${fields.map(([label,text])=>field(label,text)).join('')}</dl>
    ${item.memo?`<section class="inventory-detail-note"><h3>备注</h3><p>${esc(item.memo)}</p></section>`:''}
    ${/^shot-[a-f0-9]{48}$/.test(item.screenshotSource||'')?`<section class="inventory-detail-note"><h3>来源截图</h3><a class="source-screenshot" href="/api/v1/possession-screenshots/${esc(item.screenshotSource)}" target="_blank" rel="noopener"><img src="/api/v1/possession-screenshots/${esc(item.screenshotSource)}" alt="物品的原始截图" loading="lazy"> 查看原图</a></section>`:''}
    <div class="inventory-detail-actions"><button class="primary-button" type="button" data-edit-record="${id}" data-record-type="possession">${planned?'编辑计划':'编辑档案'}</button>
      ${source?`<button class="secondary-button" type="button" data-open-possession-purchase="${esc(source.id)}">查看消费原单</button>`:''}
      ${hobby?`<button class="secondary-button" type="button" data-related-target="hobbies" data-related-record="${esc(hobby.id)}">查看兴趣投入</button>`:''}
      ${savings?.fundingAccount?`<button class="secondary-button" type="button" data-account-ledger="${esc(savings.fundingAccount.id)}">查看储蓄账户流水</button>`:''}
      ${item.warrantyUntil?`<a class="secondary-button" href="${esc(workspaceHash('calendar',{month:item.warrantyUntil.slice(0,7),day:item.warrantyUntil}))}">查看保修日历</a>`:''}
      ${value?`<button class="secondary-button" type="button" data-value-possession="${id}">更新估值</button><button class="secondary-button" type="button" data-check-possession="${id}" ${item.checkedOn===today?'disabled':''}>${item.checkedOn===today?'今日已盘点':'标记已盘点'}</button>`:''}</div>`;
}

// 只导出当前可见分组，顺序与页面一致。卡片仅写入尾号，物品不导出编号或私人备注。
export function assetDirectoryCSV(state,report,tab,ids){
  if(tab==='accounts'){
    const byID=new Map(report.accounts.map(r=>[r.item.id,r]));
    return recordCSV({
      columns:['分类','账户名称','机构','尾号','币种','原币余额（负债正数为欠款）','折合人民币','折算状态'],
      rows:ids.map(id=>byID.get(id)).filter(Boolean),
      cell:({item,balance,cny})=>[kindLabels[item.kind],item.name,item.institution||item.bankName,item.lastFour?String(item.lastFour).slice(-4):'',item.currency||'人民币',roundMoney(balance),roundMoney(cny),knownPaymentRate(state,item)==null?'暂按 1:1 估算':'已折算']
    });
  }
  const items=new Map(state.possessions.map(item=>[item.id,item]));
  const values=new Map(report.possessions.map(r=>[r.item.id,r]));
  return recordCSV({
    columns:['物品','分类','状态','存放位置','购入日期','购入原值','参考金额','日均成本','最近盘点','保修至','计划购买日期','目标价格'],
    rows:ids.map(id=>items.get(id)).filter(Boolean),
    cell:item=>{
      const row=values.get(item.id),plan=isPlanned(item);
      return [item.name,item.category,row?'已持有':plan?'计划购买':item.purchaseVoided?'已撤销':'尚未持有',
        item.storageLocation,row?inventoryDate(item):'',row?item.purchasePrice:'',row?.value,row?.dailyCost?.amount,item.checkedOn,item.warrantyUntil,plan?inventoryDate(item):'',plan?item.purchasePrice:''];
    }
  });
}

export function conversionFields(state){
  const rates=state.exchangeRates||{};
  const missing=Array.from(new Set(state.accounts.filter(row=>knownPaymentRate(state,row)==null)
    .map(row=>String(row.currency||'').trim()).filter(Boolean)));
  const keys=Array.from(new Set([...missing,...Object.keys(rates)])).filter(key=>ledgerCurrency({currency:key})!=='人民币');
  const message=missing.length?`<p class="asset-rate-warning">${esc(missing.join('、'))} 缺少汇率，账户总额暂按 1:1 估算。请填写 1 单位外币对应的人民币金额。</p>`:'';
  return `<details class="asset-rates-details" ${missing.length?'open':''}><summary>汇率与折算</summary>${message||'<p class="muted">每单位外币折合人民币金额。修改后资产折算值将同步更新。</p>'}
    <div class="rates-editor"><button class="asset-action secondary-action" data-refresh-rates>预填最新汇率</button><a class="link-button" href="https://www.exchangerate-api.com/" target="_blank" rel="noopener noreferrer">汇率来源 · ExchangeRate-API</a>
    ${keys.map(key=>`<label class="rates-row"><span>${esc(key)}</span><input aria-label="${esc(key)}兑人民币汇率" type="number" step="any" min="0" inputmode="decimal" data-rate-key="${esc(key)}" placeholder="待填写" value="${Number(rates[key])>0?Number(rates[key]):''}" /></label>`).join('')}
    <p class="muted" data-rates-status role="status" hidden></p><button class="asset-action" data-save-rates>保存汇率</button></div></details>`;
}
