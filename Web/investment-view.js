import { roundMoney } from './model.js?v=20261208.12';
import { financeDay, addFinanceDays } from './recurrence.js?v=20261208.12';

const currencyNames={CNY:'人民币',USD:'美元',HKD:'港币',EUR:'欧元',JPY:'日元',GBP:'英镑'};
const currencyCodes=Object.fromEntries(Object.entries(currencyNames).map(([code,label])=>[label,code]));

function quoteAmount(quantity,price) {
  return price==null || Number(price)<0 || !Number.isFinite(Number(price)) ? null : roundMoney(quantity*Number(price));
}

export function investmentSnapshot(state,reference=new Date()) {
  const today=financeDay(reference), staleBefore=addFinanceDays(today,-90);
  const rows=(state.investments||[]).map(item=>{
    const originalCurrency=String(item.currency||'人民币').trim();
    const currency=currencyCodes[originalCurrency]||originalCurrency.toUpperCase();
    const rate=currency==='CNY'?1:Number(state.exchangeRates?.[currency]??state.exchangeRates?.[currencyNames[currency]]??state.exchangeRates?.[originalCurrency]);
    const rated=Number.isFinite(rate)&&rate>0;
    const quantity=Number(item.quantity)||0;
    const value=quoteAmount(quantity,item.currentPrice===0&&!item.valuedAt?null:item.currentPrice);
    const cost=quoteAmount(quantity,item.costPrice??null);
    const comparable=value!==null&&cost>0;
    const date=financeDay(item.valuedAt||'');
    return {
      item,currency,quantity,value,cost,rated,
      valueCNY:rated&&value!==null?value*rate:null,
      costCNY:rated&&cost!==null?cost*rate:null,
      gain:comparable?roundMoney(value-cost):null,
      gainCNY:rated&&comparable?(value-cost)*rate:null,
      gainBasisCNY:rated&&comparable?cost*rate:0,
      valuationAge:!date?'undated':date<staleBefore?'stale':'current',
    };
  });
  const fieldTotal=key=>roundMoney(rows.reduce((sum,row)=>sum+(row[key]??0),0));
  const value=fieldTotal('valueCNY');
  function allocation(key) {
    const grouped=new Map();
    for (const row of rows) {
      if (!(row.valueCNY>0)) continue;
      const name=key(row);
      grouped.set(name,(grouped.get(name)||0)+row.valueCNY);
    }
    return [...grouped].map(([key,amount])=>({key,amount:roundMoney(amount),share:value>0?amount/value:0})).sort((a,b)=>b.amount-a.amount);
  }
  const gainBasis=fieldTotal('gainBasisCNY');
  const gain=gainBasis?fieldTotal('gainCNY'):null;
  return {
    rows,value,cost:fieldTotal('costCNY'),gain,gainBasis,
    valueCount:rows.filter(row=>row.valueCNY!==null).length,
    costCount:rows.filter(row=>row.costCNY!==null).length,
    gainCount:rows.filter(row=>row.gainCNY!==null).length,
    unpriced:rows.filter(row=>row.value===null).length,
    unrated:rows.filter(row=>!row.rated).length,
    stale:rows.filter(row=>row.valuationAge==='stale').length,
    undated:rows.filter(row=>row.valuationAge==='undated').length,
    byType:allocation(row=>row.item.holdType||'other'),
    byCurrency:allocation(row=>row.currency),
    byAccount:allocation(row=>row.item.accountID||''),
  };
}
