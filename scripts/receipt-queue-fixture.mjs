// A household with six separate bills on the same day, no automatic matches.
import {applyLog,seededState} from '../Web/model.js';
import {addFinanceDays} from '../Web/recurrence.js';

export function queueFixture(day='2026-12-03'){
  const payer='cmb_debit',dueDay=Number(day.slice(-2));
  const plan={id:'internet',name:'家庭宽带',isActive:true,kind:'fixedCost',amount:66,category:'通讯网络',
    cashAccountID:payer,startDate:day,dueDay,autoTrigger:true};
  const income={...plan,id:'rent',name:'车位租金',amount:500,kind:'income',category:'租金'};
  const membership={id:'video',status:'active',autoRenew:true,name:'云岭影院',price:35,billingCycle:'monthly',
    paymentAccountID:payer,nextBillingDate:day,renewalDate:addFinanceDays(day,148)};
  const group={id:'group',title:'畅享合家套餐',billingCycle:'monthly',billingAmount:59,billingCurrency:'CNY',
    paymentAccountID:payer,nextBillingDate:day,carrier:'合成通信',mainNumberID:'sim'};
  const line={id:'line',number:'13800000001',title:'随行旅行号',billingCycle:'quarterly',billingAmount:22,
    billingCurrency:'CNY',paymentAccountID:payer,nextBillingDate:day,carrier:'合成通信',status:'active'};
  const policy={id:'policy',title:'长青医保计划',status:'active',paymentAccountID:payer,nextDueDate:day,insType:'medical',
    premium:200,coverage:100000,insured:'本人',cycle:'yearly',expiresAt:'2099-12-31'};
  const start={...seededState(),commitments:[plan,income],logs:[],memberships:[membership],digitalAssets:[],phonePlans:[group],
    phones:[line,{id:'sim',status:'active',number:'13800000000',planID:group.id}],insurancePolicies:[policy]};
  const raw=[plan,income,membership,group,line,policy].map((item,i)=>({
    id:'charge-'+i,kind:i===1?'income':'expense',title:item.name||item.title,amount:item.amount||item.price||item.billingAmount||item.premium,
    transactionCategory:['通讯网络','租金','文化娱乐','通讯网络','通讯网络','保险'][i],incomeCategory:'租金',accountID:payer,occurredAt:day+'T00:00:00+08:00'
  }));
  const state=raw.reduce((s,entry)=>applyLog(s,entry),start);
  return {state,start,payer,day,raw,plan,income,membership,group,line,policy};
}
