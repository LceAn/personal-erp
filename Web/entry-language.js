// The localized examples open a browser draft. Keep dates, validation and actual
// category IDs in the same parser as the Chinese form. Never rewrite an account.
import {parseEntrySentence,EXPENSE_CATEGORIES,INCOME_CATEGORIES} from './quick-entry.js?v=20270101.12';
import {toEnglish} from './ui-copy.js?v=20270101.12';

const common=[
  [/\b(groceries|grocery|vegetables|fruit)\b/i,'生鲜买菜'],
  [/\b(lunch|dinner|breakfast|meal|brunch|coffee|tea|snack|restaurant)\b/i,'餐饮'],
  [/\b(taxi|uber|lyft|metro|train|bus|subway|transit)\b/i,'交通'],
  [/\b(rent|housing)\b/i,'居住'],[/\b(gas bill|electricity|utilities|water bill)\b/i,'水电燃气'],
  [/\b(subscription|membership)\b/i,'订阅会员'],[/\b(pharmacy|doctor|dentist|medicine)\b/i,'医疗'],
  [/\b(phone bill|internet)\b/i,'通讯网络'],[/\b(books?|stationery)\b/i,'图书文具'],
  [/\b(shoes|clothes|clothing)\b/i,'服饰'],[/\b(gym|swimming|fitness)\b/i,'运动健身']
];
const earnings=[[/\b(salary|paycheck|wages|payroll)\b/i,'工资'],[/\bbonus\b/i,'奖金'],[/\binterest\b/i,'利息'],[/\bfreelance\b/i,'兼职'],[/\brent\b/i,'租金'],[/\breimbursement\b/i,'报销']];
export function parseFormEntry(value,options={}){
  const raw=String(value??'').trim();
  if(!/[a-z]/i.test(raw)||raw.length>240||/[\r\n]/.test(raw))return parseEntrySentence(value,options);
  const expenses=options.expenseCategories||EXPENSE_CATEGORIES;
  const known=[...expenses,...INCOME_CATEGORIES];
  const conflict={ok:false,field:'text',error:'请填写一笔已发生、金额明确的普通收支，其他类型可直接用表单。'};
  // Keep qualifiers separate while parsing dates and direction.
  const fields=[];
  let translatedCategory=false;
  let text=raw.replace(/(^|\s)([@#])(?:"([^"]+)"|([^\s"@#]+))(?=\s|$)/gu,(match,space,marker,quoted,plain)=>{
    const term=quoted||plain;
    const key=marker==='#'&&!known.includes(term)?known.find(name=>toEnglish(name).toLowerCase()===term.toLowerCase()):'';
    if(key)translatedCategory=true;
    fields.push(key?'#"'+key+'"':match.trim());
    return space;
  }).trim();
  // A product with an English model name still belongs to the original parser.
  if(!translatedCategory&&/[\u3400-\u9fff]/u.test(text)&&!(/^(?:income|earned|received|expense|spent|paid)\s+|\b(?:yesterday|today|tomorrow)\b/i.test(text)))return parseEntrySentence(value,options);
  if(/\b(?:tomorrow|next (?:week|month|year)|plan(?:ned)?|cancel(?:led|ed)?|future|forecast|budget|estimate[d]?|maybe|about|not|never|didn['’]?t|don['’]?t|refund(?:ed)?|repay(?:ment)?|instal{1,2}ments?|transfer(?:red)?|unpaid|owe|paid back)\b/i.test(text))return conflict;
  const days=text.match(/\b(?:yesterday|today)\b/gi)||[];
  if(days.length>1)return conflict;
  const date=days.length?(/^yesterday$/i.test(days[0])?'昨天 ':'今天 '):'';
  if(date)text=text.replace(/\b(?:yesterday|today)\b/i,'').trim();
  const income=/^(?:income|earned|received)\s+/i.test(text)||/^(?:salary|paycheck|wages|bonus)\s+\+?[¥\d]/i.test(text);
  const expense=/^(?:expense|spent|paid)\s+/i.test(text);
  if(income||expense)text=text.replace(/^(?:income|earned|received|expense|spent|paid)\s+/i,'');
  if(expense)text=text.replace(/^([¥￥]?\d+(?:\.\d{1,2})?)\s+(?:on|for)\s+/i,'$1 ');
  const result=parseEntrySentence(date+(income?'收入 ':expense?'支出 ':'')+[text,...fields].join(' '),options);
  if(result.ok&&result.draft.categorySource==='default'){
    const d=result.draft;
    const suggestion=(d.kind==='income'?earnings:common).find(([rule])=>rule.test(d.title))?.[1];
    if(suggestion&&(d.kind==='income'?INCOME_CATEGORIES:expenses).includes(suggestion)){
      d.category=suggestion;
      d.categorySource='suggested';
    }
  }
  return result;
}
