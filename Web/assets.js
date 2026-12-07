import { workspaceHash } from './workspace.js?v=20261207.4';
import { digitalSnapshot } from './digital-model.js?v=20261207.4';
import { financeDay, addFinanceDays } from "./recurrence.js?v=20261207.4";
import { inventoryArt } from './inventory-art.js?v=20261207.4';
import { inventoryIcon } from './inventory-icons.js?v=20261207.4';
import { uiIcon } from './icons.js?v=20261207.4';
import { benefitQuantity, formatCompact as money, formatMoney, possessionSavingsSnapshot } from './model.js?v=20261207.4';

const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const kindLabels = {cash:'可动用资金', restrictedAsset:'受限资产', liability:'负债账户', creditCard:'信用卡'};
const kindIcons = {cash:'wallet', restrictedAsset:'shield', liability:'home', creditCard:'card'};
const kindTones = {cash:'cash', restrictedAsset:'restricted', liability:'debt', creditCard:'credit'};
const cards = (rows) => rows.map(([label, value, note, tone='']) => `<article class="overview-item ${tone ? `overview-${tone}` : ''}"><div><small>${esc(label)}</small><strong>${value}</strong><p>${esc(note)}</p></div></article>`).join('');
const blank = (title, note) => `<div class="asset-no-results"><span>⌕</span><h3>${esc(title)}</h3><p>${esc(note)}</p><button class="secondary-button" data-reset-asset-filters>清除筛选</button></div>`;
const sectionHead = (title, detail) => `<div class="asset-list-heading"><h3>${esc(title)}</h3><small>${esc(detail)}</small></div>`;

export function assetOverviewHTML(state, report) {
  const components = [
    {title:'可动用资金', value:report.liquidAssets, count:report.accounts.filter(row=>row.item.kind==='cash').length, unit:'个账户', icon:'wallet', tone:'liquid', tab:'accounts', kind:'cash'},
    {title:'受限资产', value:report.restrictedAssets, count:report.accounts.filter(row=>row.item.kind==='restrictedAsset').length, unit:'个账户', icon:'shield', tone:'restricted', tab:'accounts', kind:'restrictedAsset'},
    {title:'实物资产', value:report.fixedAssets, count:report.possessions.length, unit:'项资产', icon:'box', tone:'fixed', tab:'possessions', kind:'owned'},
  ];
  const chartTotal = components.reduce((sum,row)=>sum+Math.max(0,row.value),0);
  const negativeCash = report.accounts.filter(row=>!row.isDebt && row.cny<0);
  const planned = state.possessions.filter(row=>row.purchaseStatus==='planned');
  const usableBenefits = state.benefits.filter(row=>benefitQuantity(state,row.id)>0 && (!row.expiresAt || new Date(row.expiresAt)>=new Date(new Date().setHours(0,0,0,0))));
  const stale = report.possessions.filter(row=>row.hasValuation && (new Date()-new Date(row.date))/864e5>180);
  const missingInstitution = report.accounts.filter(row=>!row.item.institution && !row.item.bankName);
  const reminders = [];
  if(negativeCash.length) reminders.push(['现金账户出现负余额',`${negativeCash.length} 个账户需要核对余额与流水`,'accounts','red']);
  if(report.unvaluedCount) reminders.push(['实物资产仍按原值统计',`${report.unvaluedCount} 项可补充当前参考估值`,'possessions','amber']);
  if(stale.length) reminders.push(['部分估值已超过半年',`${stale.length} 项可按实际情况重新评估`,'possessions','amber']);
  if(missingInstitution.length) reminders.push(['补全账户所属机构',`${missingInstitution.length} 个账户尚未填写机构`,'accounts','']);
  if(planned.length) reminders.push(['跟进计划购买',`${planned.length} 个愿望，余额按单件判断`,'possessions','']);
  const modules = [
    ['accounts','wallet','账户余额',`${state.accounts.length} 个账户`,'余额、币种与收支流水'],
    ['possessions','box','实物资产',`${report.possessions.length} 项持有 · ${planned.length} 项愿望`,'已有资产补录、估值与购买计划'],
    ['commitments','calendar','固定支出',`${money(report.fixedMonthly)} / 月`,'房租、月供和分期进度'],
    ['security','shield','社保公积金',`${new Set(state.socialSecurity.map(row=>row.month)).size} 个月记录`,'个人、单位缴费与保障明细'],
    ['benefits','ticket','生活权益',`${usableBenefits.length} 项可用`,'优惠券、服务次数与到期核销'],
    ['digital','cloud','虚拟资产',`${money(digitalSnapshot(state).monthly)} / 月均订阅`,'会员续费、授权与预付余额'],
  ];
  return `<div class="asset-center-hero"><article class="asset-net-card ${report.trueNetWorth<0?'negative':''}"><div><p>当前净资产 · 人民币</p><strong>${formatMoney(report.trueNetWorth)}</strong><span>总资产 − 待还负债</span></div><div class="asset-net-breakdown"><span>总资产<b>${formatMoney(report.grossAssets)}</b></span><span>待还负债<b>${formatMoney(report.totalLiabilities)}</b></span></div><footer>实物按已填估值 / 未估值原值计算</footer></article><div class="asset-capital-grid">${components.map(row=>`<button class="card asset-capital-card" data-asset-jump="${row.tab}" data-asset-kind="${row.kind}"><span class="asset-capital-icon ${row.tone}">${uiIcon(row.icon)}</span><small>${row.title}<b>↗</b></small><strong>${formatMoney(row.value)}</strong><p>${row.count} ${row.unit}</p></button>`).join('')}</div></div>
  <div class="asset-dashboard-grid"><article class="card asset-distribution"><div class="panel-heading"><div><h3>资产与负债</h3><p>把资金结构和偿付责任放在一起看</p></div><span class="asset-cny-tag">折合 CNY</span></div><div class="asset-composition-bar" role="img" aria-label="资产构成：${components.map(row=>`${row.title}${money(row.value)}`).join('，')}">${components.map(row=>`<span class="${row.tone}" style="width:${chartTotal?Math.max(0,row.value)/chartTotal*100:0}%"></span>`).join('')}</div><div class="asset-composition-legend">${components.map(row=>`<button data-asset-jump="${row.tab}" data-asset-kind="${row.kind}"><i class="${row.tone}"></i><span>${row.title}</span><b>${chartTotal?Math.round(Math.max(0,row.value)/chartTotal*100):0}%</b><strong>${money(row.value)}</strong></button>`).join('')}</div><div class="asset-debt-line"><span>待还负债 <b>${formatMoney(report.totalLiabilities)}</b></span><button class="link-button" data-asset-jump="accounts" data-asset-kind="debt">查看负债 →</button></div><div class="asset-debt-track"><span style="width:${Math.min(100,Math.max(0,report.totalDebtRatio*100))}%"></span></div><p class="asset-basis-note">${report.grossAssets>0?`负债 / 总资产 ${(report.totalDebtRatio*100).toFixed(1)}%`:'总资产尚不足以计算负债率'}${negativeCash.length?'；构成比例按各类正值绘制，负余额仍计入净资产。':'。'}权益、订阅和待购愿望不计入净资产。${report.prepaidAssets?`债务账户预存 ${formatMoney(report.prepaidAssets)} 归入受限资产。`:""}</p></article><article class="card asset-review-panel"><div class="panel-heading"><div><h3>资产待办</h3><p>逐步把家底补充完整</p></div><span class="asset-cny-tag">${reminders.length} 项</span></div>${reminders.length?`<div class="asset-attention-list">${reminders.slice(0,4).map(([title,note,tab,tone])=>`<button data-asset-jump="${tab}"><i class="${tone}">${tone==='red'?'!':'↗'}</i><span><strong>${esc(title)}</strong><small>${esc(note)}</small></span><b>›</b></button>`).join('')}</div>`:`<div class="asset-review-clear"><span>✓</span><strong>${state.accounts.length||report.possessions.length?'资产资料已就绪':'从第一个账户开始'}</strong><p>${state.accounts.length||report.possessions.length?'日常记账会更新余额，实物估值由你按需维护。':'添加现金或银行卡余额，再补充已有的实物资产。'}</p><button class="secondary-button" data-create-record="account">${state.accounts.length?'新增账户':'添加账户'}</button></div>`}</article></div>
  <div class="asset-modules-heading"><h3>管理我的资产</h3><p>账户、实物与生活责任，各有清楚的归属</p></div><div class="asset-module-grid">${modules.map(([tab,icon,title,value,note])=>`<button class="card asset-module-tile" ${tab==='digital'?'data-view="digital"':`data-asset-jump="${tab}"`}><span>${uiIcon(icon)}</span><div><h4>${title}</h4><strong>${value}</strong><p>${note}</p></div><b>›</b></button>`).join('')}</div>`;
}

export function assetAccountsHTML(state, report, filters) {
  const query=filters.query.trim().toLocaleLowerCase();
  const loans=new Map((state.loans||[]).map(loan=>[loan.accountID,loan]));
  const rows=report.accounts.filter(({item,balance,isDebt})=>(!query||[item.name,item.institution,item.bankName,item.lastFour,item.currency].join(' ').toLocaleLowerCase().includes(query)) && (filters.kind==='all'||(filters.kind==='debt'?isDebt:item.kind===filters.kind)) && (!filters.nonzero||Math.abs(balance)>0.005));
  rows.sort((a,b)=>filters.sort==='name'?a.item.name.localeCompare(b.item.name,'zh-CN'):Math.abs(b.cny)-Math.abs(a.cny));
  const content=['cash','restrictedAsset','liability','creditCard'].map(kind=>{
    const group=rows.filter(row=>row.item.kind===kind);
    if(!group.length)return '';
    return `<section class="asset-account-group">${sectionHead(kindLabels[kind],`${group.length} 个 · ${formatMoney(group.reduce((sum,row)=>sum+(row.isDebt?Math.max(0,row.cny):row.cny),0))}`)}${group.map(({item,balance,cny,isDebt})=>{
      const currency=item.currency||'人民币',isCNY=['人民币','CNY'].includes(currency);
      const edit=item.kind==='creditCard'?`data-edit-card="${esc(item.id)}"`:`data-edit-record="${esc(item.id)}" data-record-type="account"`;
      const institution=item.institution||item.bankName||'未设置机构';
      const loan=loans.get(item.id);
      const loanEntry=kind!=='liability'?'':loan?`<a class="asset-action secondary-action asset-loan-link" href="${esc(workspaceHash('loans',{loan:loan.id}))}">贷款档案</a>`:
        `<button type="button" class="asset-action secondary-action" data-life-add="loan" data-loan-account="${esc(item.id)}">关联贷款</button>`;

      const amount=isCNY?formatMoney(Math.abs(balance)):new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Math.abs(balance));
      const status=isDebt&&balance<0?'溢缴 / 多还':!isDebt&&balance<0?'负余额':isDebt?'待还金额':'当前余额';
      return `<div class="asset-row account-asset-row"><span class="asset-icon ${kindTones[kind]}">${uiIcon(kindIcons[kind])}</span><div class="asset-copy"><div class="asset-name">${esc(item.name)}${balance<0?`<span class="status-tag ${isDebt?'ready':'expired'}">${isDebt?'溢缴':'需核对'}</span>`:''}</div><div class="asset-detail">${esc(institution)}${item.lastFour?` · 尾号 ${esc(item.lastFour)}`:''} · ${esc(currency)}${loan?` · ${esc(loan.title)}`:''}${kind==='creditCard'&&item.dueDay?` · ${item.dueDay} 日还款`:''}</div></div><span class="asset-value ${isDebt&&balance>0||!isDebt&&balance<0?'tone-red':''}"><small>${status}</small>${!isDebt&&balance<0?'−':''}${amount}${!isCNY?`<em>≈ ${formatMoney(Math.abs(cny))} CNY</em>`:''}</span><span class="asset-actions"><button class="asset-action secondary-action" data-account-ledger="${esc(item.id)}">流水</button><button class="asset-action secondary-action" ${edit}>编辑</button>${loanEntry}</span></div>`;
    }).join('')}</section>`;
  }).join('');
  return {content:content||blank('没有符合条件的账户','试试账户名、机构、尾号，或清除筛选。'),caption:`显示 ${rows.length} / ${state.accounts.length} 个账户 · 汇总始终包含全部账户`,overview:cards([
    ['可动用资金',formatMoney(report.liquidAssets),'现金与储蓄账户','green'],['受限资产',formatMoney(report.restrictedAssets),report.prepaidAssets?`含账户预存 ${formatMoney(report.prepaidAssets)}`:'公积金、医保等账户'],['长期负债',formatMoney(report.longDebt),'按账户余额折合人民币','red'],['信用卡待还',formatMoney(report.creditDebt),'溢缴部分不计入待还','red']
  ])};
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
    ${illustrated ? inventoryArt(icon) : ''}
    <span class="inventory-item">${illustrated ? '' : `<span class="inventory-item-icon" data-inventory-icon="${icon}">${uiIcon(icon)}</span>`}<span><strong>${esc(item.name)}</strong><small>${esc(item.category || '未分类')}${item.storageLocation ? ' · ' + esc(item.storageLocation) : ''}</small></span></span>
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
    ['box','当前持有',`${report.possessions.length} 项`,`${planned} 项购买计划`,'owned'],
    ['wallet','参考总值',formatMoney(report.fixedAssets),`购入原值 ${formatMoney(report.originalFixedAssets)}`,''],
    ['chart','持有实物合计日均',costRows.length ? `${formatMoney(dailyTotal)} / 天` : '—',`${costRows.length} 项参与${missing ? ' · '+missing+' 项缺购入日期' : ''}`,missing ? 'missing-date' : ''],
    ['shield','保修临期',`${soon} 项`,`${unchecked} 项待盘点 · 保修期 30 天内`,'warranty-soon'],
  ].map(([icon,label,amount,note,filter]) => {
    const tag = filter ? 'button' : 'div';
    return `<${tag} class="card inventory-metric"${filter ? ` type="button" data-inventory-filter="${filter}" aria-pressed="${filter === filters.kind}"` : ''}>
      <span class="inventory-metric-icon">${uiIcon(icon)}</span><span><small>${label}</small><strong>${amount}</strong><em>${note}</em></span></${tag}>`;
  }).join('');
  const headings = layout === 'list' ? '<div class="inventory-table-head" aria-hidden="true"><span>物品</span><span>日期</span><span>状态</span><span>日均成本</span><span>参考金额</span><span></span></div>' : '';
  const content = list ? `<div class="inventory-directory inventory-directory--${layout}">${headings}${list}</div>`
    : items.length ? blank('没有符合条件的物品','试试其他分类、位置或关键词。')
      : `<div class="inventory-empty">${uiIcon('box')}<h3>还没有实物档案</h3><p>使用「添加物品」登记已有物品、新购或购买计划。</p></div>`;
  return {content, overview, caption:`显示 ${matches.length} / ${items.length} 项`};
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
    ${/^shot-[a-f0-9]{48}$/.test(item.screenshotSource||'')?`<section class="inventory-detail-note"><h3>来源截图</h3><a class="source-screenshot" href="/api/v1/possession-screenshots/${esc(item.screenshotSource)}" target="_blank" rel="noopener"><img src="/api/v1/possession-screenshots/${esc(item.screenshotSource)}" alt="物品的原始截图" loading="lazy"> 查看原图 ↗</a></section>`:''}
    <div class="inventory-detail-actions"><button class="primary-button" type="button" data-edit-record="${id}" data-record-type="possession">${planned?'编辑计划':'编辑档案'}</button>
      ${source?`<button class="secondary-button" type="button" data-open-possession-purchase="${esc(source.id)}">查看消费原单</button>`:''}
      ${hobby?`<button class="secondary-button" type="button" data-related-target="hobbies" data-related-record="${esc(hobby.id)}">查看兴趣投入</button>`:''}
      ${savings?.fundingAccount?`<button class="secondary-button" type="button" data-account-ledger="${esc(savings.fundingAccount.id)}">查看储蓄账户流水</button>`:''}
      ${item.warrantyUntil?`<a class="secondary-button" href="${esc(workspaceHash('calendar',{month:item.warrantyUntil.slice(0,7),day:item.warrantyUntil}))}">查看保修日历</a>`:''}
      ${value?`<button class="secondary-button" type="button" data-value-possession="${id}">更新估值</button><button class="secondary-button" type="button" data-check-possession="${id}" ${item.checkedOn===today?'disabled':''}>${item.checkedOn===today?'今日已盘点':'标记已盘点'}</button>`:''}</div>`;
}
