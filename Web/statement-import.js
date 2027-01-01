import {billingSources} from './billing-sources.js?v=20270101.12';
import { financeDay } from './recurrence.js?v=20270101.12';
import { workspaceHash } from './workspace.js?v=20270101.12';

export const STATEMENT_SOURCES = Object.freeze({ wechat: '微信支付', alipay: '支付宝', table:'通用表格' });

export function statementSource(log) {
  const match = /^(wechat|alipay|table):/.exec(log.importKey || '');
  return match?.[1] || '';
}

export function statementDuplicates(logs, rows) {
  const seen = new Set(logs.map(log => log.importKey).filter(Boolean));
  return rows.map(row => {
    const duplicate = seen.has(row.importKey);
    seen.add(row.importKey);
    return duplicate;
  });
}

export function statementArchive(logs) {
  const archive = new Map();
  for (const log of logs) {
    const source = statementSource(log);
    if (!source) continue;
    const month = financeDay(log.occurredAt || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(month) || month < '1900-01') continue;
    const year = month.slice(0, 4);
    if (!archive.has(year)) archive.set(year, { wechat: new Map(), alipay: new Map(), table:new Map() });
    const counts = archive.get(year)[source];
    counts.set(month, (counts.get(month) || 0) + 1);
  }
  return archive;
}

export function statementMonthsHTML(year, sources) {
  const thisMonth=financeDay().slice(0,7);
  return Object.entries(STATEMENT_SOURCES).filter(([source])=>source!=='table'||sources?.table?.size).map(([source, name]) => {
    const counts = sources?.[source] || new Map();
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    const months = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const key = year + '-' + String(month).padStart(2, '0');
      const count = counts.get(key);
      return count
        ? `<a class="statement-month has-records" href="${workspaceHash('logs', { month: key, source }).replaceAll('&', '&amp;')}" aria-label="${name} ${year} 年 ${month} 月，${count} 笔已入账"><span>${month}月</span><strong>${count} 笔</strong></a>`
        : key>thisMonth
          ? `<span class="statement-month future"><span>${month}月</span>—</span>`
          : `<button type="button" data-fill-month="${key}" data-fill-source="${source}" class="statement-month" aria-label="补录${name} ${key}"><span>${month}月</span><span>＋</span></button>`;
    });
    return `<section class="statement-source" data-source="${source}" aria-label="${name}">
      <header><span class="statement-platform-mark" aria-hidden="true">${name[0]}</span>
        <div><h3>${name}</h3><p>${total ? `${total} 笔 · 分布在 ${counts.size} 个月` : '本年暂无导入记录'}</p></div>
      </header>
      <div class="statement-month-grid">${months.join('')}</div>
    </section>`;
  }).join('');
}

import {mealFundingAccount,bankCardSuffix,paymentType} from './record-options.js?v=20270101.12';
import {logDisplayAmount,statementConflicts} from './model.js?v=20270101.12';

const clean=value=>String(value||'').normalize('NFKC').replace(/\s/g,'').toLowerCase();
export const fundingKey=(source,method)=>source+'|'+clean(method);
export function suggestedAccount(accounts,source,method,previous){
  const eligible=accounts.filter(mealFundingAccount);
  const label=clean(method),one=list=>list.length===1?list[0].id:'';
  const history=previous?.get(fundingKey(source,label));
  if(history?.size===1&&label&&label!=='/')return one(eligible.filter(a=>history.has(a.id)));
  if(!label||/[+&,、和]/.test(label))return '';
  const suffix=label.match(/(?:^|\D)(\d{4})\)?$/)?.[1];
  if(suffix){
    const cards=eligible.filter(a=>bankCardSuffix(a)===suffix&&
      (/信用|贷记/.test(label)?a.kind==='creditCard':/储蓄|借记/.test(label)?a.kind==='cash':true));
    const bank=label.split(/储蓄卡|借记卡|信用卡|贷记卡|银行卡|\(|尾号/)[0].replace(/银行$/,'');
    return one(cards.filter(a=>!bank||bank.length<2||[a.bankName,a.name,a.institution].some(s=>clean(s).includes(bank))));
  }
  const wallet=({'零钱':'微信','微信零钱':'微信','支付宝余额':'支付宝','余额':source==='alipay'?'支付宝':'','余额宝':'余额宝','零钱通':'零钱通','花呗':'花呗'})[label];
  if(!wallet)return one(eligible.filter(a=>label.length>=2&&clean(a.name)===label));
  return one(eligible.filter(a=>{
    const name=clean(a.name);
    if(wallet==='花呗')return a.kind==='creditCard'&&name.includes(wallet);
    if(paymentType(a)!=='virtual'&&!(name===wallet&&a.kind==='cash'))return false;
    return wallet==='微信'?/^微信(零钱|支付|钱包|余额)?$/.test(name):wallet==='支付宝'?/^支付宝(余额)?$/.test(name):name===wallet;
  }));
}

const amountKey=(day,direction,amount)=>day+'|'+direction+'|'+Math.round(amount*100);
// A prior manual capture with the same amount is a question, never a hard duplicate.
// Distinct order numbers on the same platform remain distinct, even on the same day.
export function planStatement(state,rows){
  const history=new Map(),keys=new Map(),amounts=new Map(),groups=new Map();
  for(const log of state.logs){
    const source=statementSource(log);
    if(log.importKey)keys.set(log.importKey,log);
    const n=logDisplayAmount(state,log);
    if(!n)continue;
    const key=amountKey(financeDay(log.occurredAt),n>0?'收入':'支出',Math.abs(n));
    // One representative per merchant and platform suffices for a warning.
    // Avoid rescanning every same-day payment on each row of a large import.
    if(!amounts.has(key))amounts.set(key,{merchants:new Map()});
    const bucket=amounts.get(key);
    if(!source)bucket.manual??=log;
    else{
      const merchant=clean(log.counterparty||log.title);
      if(merchant){
        if(!bucket.merchants.has(merchant))bucket.merchants.set(merchant,new Map());
        const platforms=bucket.merchants.get(merchant);
        if(!platforms.has(source))platforms.set(source,log);
      }
    }
    const method=log.statementMethod||log.memo?.match(/支付方式 ([^·]+)$/)?.[1];
    if(!source||!method||log.entries?.length!==1)continue;
    const k=fundingKey(source,method);
    if(!history.has(k))history.set(k,new Set());
    history.get(k).add(log.entries[0].accountID);
  }
  const seen=new Set(),entries=[],candidates=new Map(),conflicts=statementConflicts(rows);
  for(const [index,row] of rows.entries()){
    const source=statementSource(row),day=financeDay(row.occurredAt),group=fundingKey(source,row.payMethod);
    const item={row,index,day,source,group,selected:false};
    entries.push(item);
    if(conflicts.has(row.importKey)){
      item.status='conflict';item.note='本批同单号金额或方向冲突';
      continue;
    }
    const old=keys.get(row.importKey);
    if(old||seen.has(row.importKey)){
      if(old&&Math.round(logDisplayAmount(state,old)*100)!==Math.round(row.amount*100)*(row.direction==='收入'?1:-1)){
        item.status='conflict';item.note='与已入账的同单号金额或方向冲突';
      }else{item.status='duplicate';item.note=old?'已在账本':'文件中重复';}
      continue;
    }
    seen.add(row.importKey);
    if(!groups.has(group))groups.set(group,{source,method:row.payMethod||'未注明',id:suggestedAccount(state.accounts,source,row.payMethod,history)});
    const key=amountKey(day,row.direction,row.amount),merchant=clean(row.counterparty);
    const bucket=amounts.get(key);
    let maybe=bucket?.manual;
    if(!maybe&&merchant){
      for(const [platform,log] of bucket?.merchants.get(merchant)||[]){
        if(platform!==source){maybe=log;break;}
      }
    }
    item.status=maybe?'suspect':'ready';
    item.note=maybe?'同日同额 · '+maybe.title:'';
    item.selected=!maybe;
    if(source&&merchant){
      const match=key+'|'+merchant;
      if(!candidates.has(match))candidates.set(match,{sources:new Set(),items:[]});
      const possible=candidates.get(match);
      possible.sources.add(source);
      possible.items.push(item);
    }
  }
  // A match between two new files is ambiguous. Never pick a winner by file order.
  for(const {sources,items} of candidates.values()){
    if(sources.size<2)continue;
    for(const item of items){
      item.status='suspect';
      item.note='本批跨平台同日同额同商户，请核对';
      item.crossPlatform=true;
      item.selected=false;
    }
  }
  return {entries,groups};
}

export function statementSelection(plan,{start='',end='',source='',preserve=false}={}){
  const visible=[],selected=[],groups=new Map(),changes=new Map();
  let duplicate=0,suspect=0,conflict=0,income=0,expense=0;
  for(const item of plan.entries){
    if((source&&source!==item.source)||(start&&start>item.day)||(end&&end<item.day))continue;
    visible.push(item);
    if(item.status==='duplicate'){duplicate++;continue;}
    if(item.status==='conflict'){conflict++;continue;}
    if(item.status==='suspect'&&!item.selected)suspect++;
    if(!item.selected)continue;
    const group=plan.groups.get(item.group),row=item.row,amount=Math.round(row.amount*100);
    if(!groups.has(item.group))groups.set(item.group,{...group,key:item.group,count:0,income:0,expense:0});
    const count=groups.get(item.group);count.count++;
    if(!changes.has(group.id))changes.set(group.id,{income:0,expense:0});
    const bucket=changes.get(group.id);
    if(row.direction==='收入'){income+=amount;count.income+=amount;bucket.income+=amount;}
    else{expense+=amount;count.expense+=amount;bucket.expense+=amount;}
    selected.push({...row,accountID:group.id});
  }
  return {visible,selected,groups:[...groups.values()],changes,duplicate,suspect,conflict,income:income/100,expense:expense/100,preserve};
}

// Offer a draft only for a recent, sustained monthly pattern. No plan is saved
// without the standard commitment form, and existing schedules take precedence.
export function monthlyCandidates(state,today=financeDay()){
  const [year,month]=today.split('-').map(Number);
  const now=year*12+month;
  const cash=new Set(state.accounts.filter(a=>a.kind==='cash'&&mealFundingAccount(a)).map(a=>a.id));
  const groups=new Map();
  for(const log of state.logs){
    if(!['expense','income'].includes(log.kind)||log.commitmentID||log.renewalReceipt||log.entries.length!==1||!cash.has(log.entries[0].accountID))continue;
    const label=log.counterparty||log.title;
    if(!label||/工资|薪资|代发|转账|红包|退款|账单收入|账单支出|个人收款/.test(label))continue;
    const date=financeDay(log.occurredAt),[y,m,d]=date.split('-').map(Number),period=y*12+m;
    if(date>today||period<now-3)continue;
    const id=log.entries[0].accountID,amount=Math.abs(log.entries[0].monetaryDelta);
    const key=JSON.stringify([id,log.kind,clean(label),amount]);
    if(!groups.has(key))groups.set(key,{name:label,kind:log.kind==='income'?'income':'fixedCost',amount,id,months:new Map(),category:log.category});
    const months=groups.get(key).months;
    months.set(period,months.has(period)?0:d);
  }
  const suggestions=[];
  const knownServices=new Set([...billingSources(state).values()].map(b=>clean(b.name)));
  for(const g of groups.values()){
    const latest=Math.max(...g.months.keys());
    const days=[0,1,2].map(k=>g.months.get(latest-k));
    if(latest<now-1||!days.every(Boolean)||Math.max(...days)-Math.min(...days)>2)continue;
    if(state.commitments.some(c=>clean(c.name)===clean(g.name)||c.cashAccountID===g.id&&Number(c.amount)===g.amount))continue;
    if(g.kind==='fixedCost'&&knownServices.has(clean(g.name)))continue;
    const day=days.sort((a,b)=>a-b)[1],start=new Date(Date.UTC(year,month,1)).toISOString().slice(0,10);
    suggestions.push({name:g.name,kind:g.kind,amount:g.amount,accountID:g.id,category:g.category,day,start});
  }
  return suggestions.sort((a,b)=>b.amount-a.amount);
}
