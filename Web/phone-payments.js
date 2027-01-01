import {billingJournal} from './billing-journal.js?v=20270101.12';
import {billingSources,effectiveBill,isPhoneBill,phoneBillKey} from './billing-sources.js?v=20270101.12';
import {renewalBook,renewalWindow} from './renewal-match.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';

// Project current billing subjects and actual receipts separately. Reassigning
// a line never moves a past receipt to the new group. Refunds use their own day.
export function phonePayments(state,today=financeDay()){
  const sources=billingSources(state),book=renewalBook(state),charges=new Map(),memberIDs=new Set();
  for(const [key,row] of sources){
    if(!isPhoneBill(row))continue;
    const subject=effectiveBill(sources,key),item=book.get(subject?.id);
    if(subject&&!isPhoneBill(subject))memberIDs.add(subject.id);
    const period=item?.row.status==='active'?renewalWindow(item,today):null;
    const last=item?.payments[0];
    const due=period?.pending;
    const day=due?period.focus:last?.day||period?.first;
    charges.set(key,{row,subject,item,period,last,day,due,conflict:row.conflict||Boolean(row.alias&&!subject)});
  }
  return {...billingJournal(state,row=>isPhoneBill(row)||memberIDs.has(row.id),today),
    line:row=>charges.get(phoneBillKey('phone',row.id)),plan:row=>charges.get(phoneBillKey('phonePlan',row.id))};
}
