import {purchaseSnapshot,linkedProfile,purchaseKinds} from './purchase-links.js?v=20270101.12';
import { describePurchase } from './purchase-automation.js?v=20270101.12';
import {formatMoney,spendingAmount} from './model.js?v=20270101.12';
import {esc} from './life.js?v=20270101.12';

const labels={digital:'账单中的数字购买',membership:'账单中的会员购买',game:'游戏平台付款',movie:'购票记录'};

export function purchasePanel(state,view,filter='all'){
  const groups=purchaseSnapshot(state).groups.filter(group=>{
    if(view==='digital'){
      return group.kind!=='movie' && (filter==='all'||group.billing===filter);
    }
    return group.kind===view;
  });
  if(!groups.length)return '';
  // 电影的购票记录按「观影年份」倒序排，同年再按最近日期排——和电影库的年份筛选对齐。
  const yearOf=group=>String((group.rows[0]||{}).day||'').slice(0,4);
  const dayOf=group=>String((group.rows[0]||{}).day||'');
  if(view==='movie')groups.sort((a,b)=>yearOf(b).localeCompare(yearOf(a))||dayOf(b).localeCompare(dayOf(a)));
  const net=groups.reduce((sum,g)=>sum+g.net,0);
  const renderGroup=group=>{
      const latest=group.rows[0];
      const canManage=view==='membership'||view==='digital';
      let type=group.kind==='membership' && group.billing!=='perpetual'?'membership':'digitalAsset';
      let profile=canManage?linkedProfile(state,group,type):null;
      if(canManage && !profile && group.kind==='membership'){
        const alternate=type==='membership'?'digitalAsset':'membership';
        profile=linkedProfile(state,group,alternate);
        if(profile)type=alternate;
      }
      const action=profile?`<button type="button" class="link-button" data-purchase-profile="${type}" data-group-log="${esc(latest.id)}">打开档案</button>`:
        canManage && group.net>0 && group.kind!=='game'?`<button type="button" class="link-button" data-purchase-profile="${type}" data-group-log="${esc(latest.id)}">补充档案</button>`:'';
      return `<details class="purchase-group"><summary><span><b>${esc(group.name)}</b><small>${purchaseKinds[group.kind]}${view==='movie'&&yearOf(group)?' · '+yearOf(group)+' 年':''} · ${group.rows.length} 笔 · 最近 ${esc(latest.day)}</small></span><strong>${formatMoney(group.net)}</strong></summary><div class="purchase-history">${action}
      ${group.rows.map(row=>`<button type="button" class="purchase-source" data-log-id="${esc(row.id)}"><span><b>${esc(row.title)}</b><small>${esc(row.day)}${row.refunded?' · 已退款 '+formatMoney(row.refunded):''}</small></span><span>${formatMoney(row.net)}</span></button>`).join('')}</div></details>`;
  };
  return `<section class="purchase-panel" aria-label="${labels[view]}"><header><div><h3>${labels[view]}</h3><small>按原始流水汇总，已扣关联退款</small></div><div><small>累计实付</small><strong>${formatMoney(net)}</strong></div></header>
    ${groups.slice(0,5).map(renderGroup).join('')}
    ${groups.length>5?`<details class="purchase-more"><summary>查看其余 ${groups.length-5} 项</summary>${groups.slice(5).map(renderGroup).join('')}</details>`:''}</section>`;
}

export function purchaseLogControls(state,log){
  if(log.renewalReceipt||!(spendingAmount(state,log)>0))return '';
  const group=purchaseSnapshot(state).byLog.get(log.id);
  const titles={membership:'订阅会员',digital:'虚拟资产',movie:'电影',game:'游戏库'};
  const mode=log.purchaseLink?.kind||'auto';
  const automation=log.purchaseAutomation;
  const possession=state.possessions.find(row=>row.sourceLogID===log.id);
  const membership=automation?.kind==='membership'&&state.memberships.find(row=>row.id===automation.profileID);
  const profile=possession||membership;
  const links=[
    log.cardInstallmentTerms?`<button type="button" class="link-button" data-open-purchase-installments="${esc(log.id)}">${Number(log.cardInstallmentTerms)} 期 · 查看分期</button>`:'',
    profile?`<button type="button" class="link-button" data-open-linked-purchase="${possession?'possession':'membership'}" data-linked-profile-id="${esc(profile.id)}">${possession?'实物档案':'订阅档案'}</button>`:'',
    automation?.status==='review'?'<small>多个档案符合，待核对</small>':'',
    !profile&&!automation&&log.kind==='expense'&&describePurchase(log)?`<button type="button" class="link-button" data-sync-purchase-profile="${esc(log.id)}">补关联档案</button>`:'',
    group?`<button type="button" class="link-button" data-purchase-go="${group.kind}">${esc(group.name)} · ${titles[group.kind]}</button>`:'',
  ].filter(Boolean).join('');
  const choices={auto:'自动识别',...purchaseKinds,ignore:'不展示在关联视图'};
  return `<section class="purchase-log"><div><strong>购买与档案</strong> ${links||`<small>${mode==='ignore'?'已排除':'未关联资产或服务'}</small>`}</div>
    <details><summary>调整归类</summary><label>显示位置<select data-purchase-kind>${Object.entries(choices).map(([key,label])=>`<option value="${key}" ${key===mode?'selected':''}>${label}</option>`).join('')}</select></label>
    <label data-purchase-name-field ${['auto','ignore'].includes(mode)?'hidden':''}>服务或商品名称<input maxlength="80" data-purchase-name value="${esc(log.purchaseLink?.name||group?.name||log.title)}"></label>
    <button type="button" class="secondary-button" data-save-purchase="${esc(log.id)}">保存归类</button><small role="status"></small></details></section>`;
}
