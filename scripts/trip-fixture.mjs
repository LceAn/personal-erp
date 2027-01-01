import {applyRecord,seededState} from '../Web/model.js';
import {addFinanceDays} from '../Web/recurrence.js';

export function tripFixture(day='2026-12-04'){
  const payer='cmb_debit',paid=addFinanceDays(day,-10),endDate=addFinanceDays(day,2);
  const base={...seededState(),logs:[],trips:[],commitments:[],memberships:[],games:[],gameCosts:[],possessions:[],hobbies:[]};
  const trip={recordType:'trip',id:'west',title:'西湖周末',destination:'杭州',startDate:day,endDate,
    status:'completed',budget:800,routeStops:[
      {visitID:'start',day,name:'上海虹桥站'},{visitID:'arrival',day,name:'杭州东站'},
      {visitID:'lake',day:addFinanceDays(day,1),name:'西湖'},{visitID:'back',day:endDate,name:'上海虹桥站'}
    ]};
  const ticket={recordType:'tripTicket',id:trip.id,ticketID:'outbound',mode:'rail',code:'G7311',from:'上海虹桥',to:'杭州东',
    price:73.5,departAt:day+'T09:30',arriveAt:day+'T10:30'};
  const entry={kind:'expense',id:'out-fare',title:'铁路车票 G7311 上海虹桥 → 杭州东',accountID:payer,
    amount:ticket.price,transactionCategory:'交通',occurredAt:paid+'T00:20:00+08:00'};
  const refund={kind:'purchaseRefund',id:'refund',refundOfID:entry.id,amount:25,occurredAt:addFinanceDays(day,5)+'T10:00:00+08:00'};
  const bare=applyRecord(base,trip),state=applyRecord(bare,ticket);
  const imported={direction:'支出',amount:entry.amount,counterparty:'中国铁路',occurredAt:entry.occurredAt,
    memo:entry.title,accountID:payer,category:entry.transactionCategory,importKey:'table:rail-1'};
  return {base,day,paid,payer,entry,trip,ticket,refund,bare,state,imported};
}
