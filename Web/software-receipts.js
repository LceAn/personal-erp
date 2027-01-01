import {spendingAmount,refundAmount} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
const software=[
  ['Bartender',/bartender\s*\d*\s*(?:pro|mega|版本|序列号|激活码)/i],
  ['CleanMyMac',/cleanmymac\s*\d*/i],['CloudDrive2',/cloud\s*drive\s*2/i],
  ['Xterminal',/xterminal/i],['Microsoft 365',/microsoft\s*365|微软\s*365/i],['uTools',/\butools\b/i],
  ['WPS 超级会员',/wps\s*超级会员/i],['拦截猫',/拦截猫/],
  ['Typora',/typora/i],['Downie',/\bdownie\b/i],['AdGuard',/\badguard\b/i],['Parallels Desktop',/parallels desktop/i],
];
const cache=new WeakMap();
export function softwareReceipts(state){
  if(cache.has(state))return cache.get(state);
  const groups=new Map(),unresolved=[],refunds=new Map();
  for(const row of state.logs||[])if(row.kind==='purchaseRefund'&&row.refundOfID)refunds.set(row.refundOfID,(refunds.get(row.refundOfID)||0)+refundAmount(state,row));
  for(const row of state.logs||[]){
    if(!['expense','fixedAssetPurchase','commitmentTrigger'].includes(row.kind)||row.purchaseLink?.kind==='ignore')continue;
    const text=[row.title,row.statementMemo||row.memo,row.counterparty].join(' ').normalize('NFKC');
    const found=software.find(([,pattern])=>pattern.test(text));
    if(!found&&!/app store\s*&\s*apple music|surge networks/i.test(text))continue;
    const net=Math.round(100*(spendingAmount(state,row)-(refunds.get(row.id)||0)))/100;
    if(!(net>0))continue;
    const receipt={id:row.id,title:row.title,day:financeDay(row.occurredAt),net};
    if(!found||/等多件|合并支付|组合订单/.test(text)){unresolved.push(receipt);continue;}
    const [brand]=found,cleanVersion=text.match(/cleanmymac\s*(\d+)/i),name=brand==='Bartender'?(text.match(/bartender\s*\d+(?:\s+Pro)?/i)?.[0]||brand):brand==='CleanMyMac'?(cleanVersion?brand+' '+cleanVersion[1]:brand):brand;
    const key=name.toLowerCase();const group=groups.get(key)||{name,billing:'unknown',receipts:[]};
    // A listing offering several terms cannot establish which one was bought.
    if(/(?:一次买断|永久免续费|核心终身版|永久会员)/.test(text)&&!/月卡|年卡|月费/.test(text))group.billing='perpetual';
    group.receipts.push(receipt);groups.set(key,group);
  }
  const result={groups:[...groups.values()].map(g=>({...g,receipts:g.receipts.sort((a,b)=>b.day.localeCompare(a.day)),net:g.receipts.reduce((sum,r)=>Math.round((sum+r.net)*100)/100,0)})),unresolved:unresolved.sort((a,b)=>b.day.localeCompare(a.day))};
  cache.set(state,result);return result;
}
