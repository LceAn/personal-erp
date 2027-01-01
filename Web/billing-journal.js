import {currencyCode} from './billing-sources.js?v=20270101.12';
import {renewalBook} from './renewal-match.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';

// Journals are projections, never a second store of payments. The date of
// each debit or credit determines its year, even across the end of a term.
export function billingJournal(state,include,today=financeDay()){
  const book=renewalBook(state);
  const year=today.slice(0,4),receipts=new Map(),journal=[],totals=new Map();
  function append(id,row,when,currency,value,refund){
    if(!when||when>today)return;
    const cents=Math.round(value*100);
    journal.push({id,source:row.id,title:row.name,when,currency,value:cents/100,refund});
    if(when.startsWith(year))totals.set(currency,(totals.get(currency)||0)+cents);
  }
  let refunds=false;
  for(const {row,payments} of book.values()){
    if(!include(row))continue;
    for(const payment of payments){
      if(receipts.has(payment.log.id))continue;
      const currency=currencyCode(payment.account.currency);
      receipts.set(payment.log.id,{row,currency});
      append(payment.log.id,row,payment.actual,currency,payment.amount,false);
      if(payment.refund)refunds=true;
    }
  }
  if(refunds)for(const log of state.logs||[]){
    if(log.kind!=='purchaseRefund')continue;
    const original=receipts.get(log.refundOfID);
    if(original)append(log.id,original.row,financeDay(log.occurredAt),original.currency,-Math.abs(log.entries[0].monetaryDelta),true);
  }
  journal.sort((a,b)=>b.when.localeCompare(a.when)||b.id.localeCompare(a.id));
  return {year,journal,totals:[...totals].map(([key,value])=>[key,value/100])};
}
