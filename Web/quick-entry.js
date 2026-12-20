import { isMealCard, EXPENSE_CATEGORIES, INCOME_CATEGORIES, isWalletBalanceAccount } from './record-options.js?v=20261220.6';
import { BANK_REGISTRY } from './model.js?v=20261220.6';
import { addFinanceDays, financeDay } from './recurrence.js?v=20261220.6';

export const CHAT_CHANNELS = Object.freeze({dingtalk:'钉钉', wecom:'企业微信', feishu:'飞书', telegram:'Telegram'});
export { EXPENSE_CATEGORIES, INCOME_CATEGORIES };
const EXPENSE_RULES = [
  ['日用', /洗衣液|洗衣凝珠|干洗(?:慕斯|喷雾|剂)|清洁剂|洗洁精|洗发水|卫生纸|纸巾|牙膏/],
  ['餐饮', /咖啡|早餐|午餐|午饭|晚餐|晚饭|奶茶|外卖|吃饭|火锅/],
  ['交通', /地铁|打车|公交|高铁|停车|加油|车票/],
  ['居住', /房租|水费|电费|燃气|物业/],
  ['医疗', /挂号|药费|体检|看病/],
  ['教育', /学费|培训|课程/],
  ['数码', /音箱|耳机|远程(?:桌面|控制)|UU\s*远程|软件订阅|云存储|iCloud|有道云|网盘|软件授权/iu],
];
const INCOME_RULES = INCOME_CATEGORIES.slice(1).map(category => [category, title => title.includes(category)]);
const weekdaySource='(?:上|本|这|下)?(?:个)?(?:周|星期)[一二三四五六日天1-7]';
export const QUICK_DATE_SOURCE=String.raw`(?:\d{4}-\d{1,2}-\d{1,2}|(?:\d{4}年\s*)?\d{1,2}月\s*\d{1,2}[日号]|今天|今早|今晚|昨日|昨天|昨晚|昨早|前天|明天|后天|${weekdaySource})`;
const DAY_PREFIX = new RegExp('^('+QUICK_DATE_SOURCE+')(?=\\s|[\\p{Script=Han},，:：]|$)\\s*','u');
const DIR_PREFIX = /^(支出|收入)(?:\s|[:：])*\s*/u;
const BANKS = BANK_REGISTRY.map(({name,shortName,aliases}) => [...new Set([
  name,shortName,...aliases.filter(alias=>alias.endsWith('行')||['邮储','浦发'].includes(alias)),
  ...(name==='招商银行'?['招商储蓄']:[])
])]);
// A bare four-digit number belongs to a card only when attached to a card
// description. “信用卡支付1012元” still has a monetary amount of 1012.
const cardTypes = {信用卡:'creditCard',储蓄卡:'cash',借记卡:'cash'};
const bankNames = BANKS.flat().sort((a,b)=>b.length-a.length).join('|');
// Treat bank, card type and suffix as separate pieces of evidence. Speakers can
// put the suffix on either side of the card type and use the bank's short name.
const cardWord='信用卡|储蓄卡|借记卡|银行卡';
const suffixWord='尾号|尾数|后四位|末四位';
const suffixMarker=new RegExp('^(?:'+suffixWord+')$','u');
const cardPiece='(?:'+bankNames+'|'+cardWord+'|'+suffixWord+')';
const between='[\\s（(）):：]*(?:的[\\s（(）):：]*)?';
const beforeDigits=new RegExp('('+cardPiece+')'+between+'$','u');
const afterDigits=new RegExp('^'+between+'('+cardPiece+')','u');
export function paymentCardMentions(text) {
  const refs=[];
  for(const match of text.matchAll(/(?<![0-9.])\d{4}(?!\d|[.,]\d)/gu)){
    let start=match.index,end=start+4;
    const left=[],right=[];
    for(let part;(part=text.slice(0,start).match(beforeDigits));){
      left.unshift(part[1]);start-=part[0].length;
    }
    for(let part;(part=text.slice(end).match(afterDigits));){
      right.push(part[1]);end+=part[0].length;
    }
    const words=[...left,...right];
    const type=words.find(w=>Object.hasOwn(cardTypes,w)||w==='银行卡');
    const marker=words.some(w=>suffixMarker.test(w));
    if(!left.length || (!type&&!marker))continue;
    if(!right.length && /^\s*(?:[元块万千百角毛]|人民币|RMB|CNY|[a-zA-Z0-9])/iu.test(text.slice(end)))continue;
    let bank=words.find(w=>BANKS.some(names=>names.includes(w)))||'';
    if(!bank){
      const prefix=text.slice(0,start).split(/使用的(?:是)?|使用了?|用的是|用的?|刷的是|刷的?|通过|从/u).pop();
      const issuer=prefix.match(/([\p{Script=Han}]{1,14}银行)\s*$/u);
      if(issuer){bank=issuer[1];start-=issuer[0].length;}
    }
    refs.push({raw:text.slice(start,end),bank,kind:cardTypes[type]||'',suffix:match[0]});
  }
  return refs;
}

export function cardFitsReference(account,ref) {
  if (ref.kind && account.kind!==ref.kind) return false;
  if (!ref.kind && !['creditCard','cash'].includes(account.kind)) return false;
  if (!ref.bank) return true;
  const aliases=BANKS.find(names=>names.includes(ref.bank))||[ref.bank];
  return [account.bankName,account.institution,account.name].some(label=>typeof label==='string'&&aliases.some(name=>label.startsWith(name)));
}

const CREDIT_WALLETS=['花呗','京东白条','微信分付'];
const QUICK_ALIASES=[...BANKS.flat(),...CREDIT_WALLETS,'蚂蚁花呗','白条','分付','微信零钱','微信余额','微信钱包','微信支付','微信','支付宝余额宝','余额宝','支付宝余额','支付宝'];
export const quickAccountMentions=text=>[...new Set(text.match(new RegExp(QUICK_ALIASES.join('|'),'gu'))||[])];
const fail = (field,error) => ({ok:false,field,error});
const normalize = value => String(value ?? '').normalize('NFKC').trim();
export const validQuickDay = day => /^\d{4}-\d{2}-\d{2}$/.test(day) && financeDay(day+'T12:00:00+08:00')===day;
export const quickExpenseCategory = title => EXPENSE_RULES.find(([,pattern])=>pattern.test(title))?.[0];
const creditWalletLabel=value=>String(value||'').match(/(?:支付宝\s*|蚂蚁\s*)?花呗|(?:京东\s*)?白条|(?:微信\s*)?分付/u)?.[0]?.replace(/支付宝|蚂蚁|京东|微信|\s/gu,'')||'';
export const quickCreditWallet = text => creditWalletLabel(text);

export function quickAmount(source){
  const text=normalize(source).replace(/\s/gu,'').replace(/^(?:人民币|RMB|CNY|¥)/iu,'').replace(/−/u,'-');
  const match=text.match(/^[+-]?(\d+|\d{1,3}(?:,\d{3})+)(\.\d{1,2})?([万千百]元?|元|块钱?|CNY|RMB)?([0-9](?:角|毛)?)?$/iu);
  if(!match)return 0;
  const [,integer,decimal='',unit='',jiao='']=match;
  if(jiao&&(decimal||!['元','块','块钱'].includes(unit)))return 0;
  const cents=Math.round(Number(integer.replaceAll(',','')+decimal)*100*({万:10000,千:1000,百:100}[unit[0]]||1))
    +(jiao?Number(jiao[0])*10:0);
  return Number.isSafeInteger(cents)&&cents>0&&cents<=1e11?cents/100:0;
}

export function quickDate(source,now,defaultDate){
  const today=financeDay(now);
  if(!today)return '';
  const text=normalize(source).replace(/\s/gu,'');
  const offset={今天:0,今早:0,今晚:0,昨天:-1,昨日:-1,昨晚:-1,昨早:-1,前天:-2};
  let date=Object.hasOwn(offset,text)?addFinanceDays(today,offset[text]):text||defaultDate||today;
  const monthDay=text.match(/^(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]$/u) || text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/u);
  if(monthDay)date=[monthDay[1]||today.slice(0,4),monthDay[2].padStart(2,'0'),monthDay[3].padStart(2,'0')].join('-');
  const weekday=text.match(/^(上|本|这|下)?(?:个)?(?:周|星期)([一二三四五六日天1-7])$/u);
  if(weekday){
    const todayWeekday=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7;
    const target=/[1-7]/u.test(weekday[2])?Number(weekday[2])-1:'一二三四五六日'.indexOf(weekday[2]==='天'?'日':weekday[2]);
    const delta=target-todayWeekday;
    const weekOffset=weekday[1]==='下'?7:weekday[1]==='上'||!weekday[1]&&delta>0?-7:0;
    date=addFinanceDays(today,delta+weekOffset);
  }
  return validQuickDay(date)&&date>='1900-01-01'&&date<=today?date:'';
}

// Small, predictable syntax shared by the Web preview and the chat relay.
export function parseQuickEntry(value, {now=new Date(), defaultDate,expenseCategories=EXPENSE_CATEGORIES}={}) {
  const raw=normalize(value);
  if(!raw || raw.length>240)return fail('text','请输入一笔收支，最多 240 字');
  if(/[\r\n]+\S/u.test(raw))return fail('text','一条消息只记一笔，请把多笔支出分开发送');
  let text=raw.replace(/^\/(?:记账|book)(?=\s)\s+/u,'');
  let dateSpec='', direction='';
  for(let i=0;i<2;i++){
    const day=text.match(DAY_PREFIX), kind=text.match(DIR_PREFIX);
    if(day&&!dateSpec){dateSpec=day[1];text=text.slice(day[0].length).trim();}
    else if(kind&&!direction){direction=kind[1];text=text.slice(kind[0].length).trim();}
    else break;
  }
  if(/^(?:转账|还款|退款|余额校准)|信用卡\s*还款|还花呗|^收到退款/u.test(text)){
    return fail('kind','这类记录请在网页表单选择对应类型');
  }
  if(/^(?:明天|后天|预计|计划|预算)/u.test(text))return fail('date','请只记录已发生的收支');
  if(/(?:\b(?:USD|HKD|EUR|JPY|GBP|USDT|CNY)\b|[$€£]|美元|港币|欧元|日元|英镑)/iu.test(text))return fail('currency','一句话记账使用人民币，其他币种请用表单');

  const fields={};
  const qualifiers=[...text.matchAll(/(?:^|\s)([@#])(?:"([^"\r\n]+)"|([^\s"@#]+))(?=\s|$)/gu)];
  for(const [,prefix,quoted,plain] of qualifiers){
    if(fields[prefix])return fail(prefix==='@'?'account':'category','同一笔只能指定一个账户和一个分类');
    fields[prefix]=normalize(quoted??plain);
  }
  text=text.replace(/(?:^|\s)[@#](?:"[^"\r\n]+"|[^\s"@#]+)(?=\s|$)/gu,' ').trim();
  if(/(?:^|\s)[@#]/u.test(text))return fail('text','账户或分类前请加空格，带空格的账户名用双引号');
  if(/\d[\d.,]*\s*[万千百wW]/u.test(text))return fail('amount','请写完整金额，例如 15000');
  const amounts=[...text.matchAll(/(?:[¥]\s*)?[+\-−]?\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:元|块钱?))?/gu)];
  if(amounts.length!==1)return fail('amount',amounts.length?'发现多个数字，请只保留一个金额':'缺少金额，例如：午饭 38.50');
  const hit=amounts[0];
  const token=hit[0].replace(/[¥元块钱\s]+/gu,'').replace('−','-');
  if(!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/u.test(token))return fail('amount','金额需是数字，最多两位小数');
  const amount=Math.abs(Number(token.replaceAll(',','')));
  if(!Number.isFinite(amount)||amount<=0||amount>1e9)return fail('amount','金额需大于 0 且不超过 10 亿元');
  if(direction&&((direction==='支出'&&token.startsWith('+'))||(direction==='收入'&&token.startsWith('-'))))return fail('kind','金额正负号和收支方向冲突');
  const title=(text.slice(0,hit.index)+' '+text.slice(hit.index+hit[0].length)).replace(/\s+/gu,' ').trim().replace(/^[\s,，:：。]+|[\s,，:：。]+$/gu,'');
  if(!title || title.length>120 || /^[+*/.\s-]+$/u.test(title))return fail('title','请补充名称或用途，例如：午饭 38.50');
  const kind=direction ? (direction==='收入'?'income':'expense') : !token.startsWith('-')&&(token.startsWith('+')||/^(?:收到)?(?:工资|薪资|奖金)/u.test(title))?'income':'expense';
  const date=quickDate(dateSpec,now,defaultDate);
  if(!date)return fail('date','请输入有效的已发生日期，例如 2026-11-29');
  const options=kind==='income'?INCOME_CATEGORIES:expenseCategories;
  const fallback=kind==='income'?'其他收入':'其他';
  const requested=kind==='income'&&fields['#']==='其他'?fallback:fields['#'];
  if(requested&&!options.includes(requested))return fail('category',`可选分类：${options.join('、')}`);
  const suggested=kind==='income'?INCOME_RULES.find(([,test])=>test(title))?.[0]:quickExpenseCategory(title);
  return {ok:true,draft:{kind,amount,title,category:requested||suggested||fallback,date,accountName:fields['@']||'',categorySource:requested?'explicit':suggested?'suggested':'default'}};
}

export function isQuickAccount(account,kind) {
  return account && account.archived!==true && (account.kind==='cash'||kind==='expense'&&(account.kind==='creditCard'||isWalletBalanceAccount(account)||isMealCard(account)))
    && [undefined,'','人民币','CNY'].includes(account.currency);
}

export function matchesQuickAccount(account,name) {
  const input=normalize(name).toLowerCase(), saved=normalize(account?.name).toLowerCase();
  if(!input||!saved)return false;
  if(input===saved||input===String(account.id).toLowerCase())return true;
  const yuEBao=/^(?:支付宝\s*)?余额宝$/u;
  if(yuEBao.test(input)&&yuEBao.test(saved))return true;
  if(/^(?:(?:支付宝|蚂蚁)\s*)?花呗$|^(?:京东\s*)?白条$|^(?:微信\s*)?分付$/u.test(input)){
    return account.kind==='creditCard'&&creditWalletLabel(input)===creditWalletLabel(saved);
  }
  if((['支付宝','支付宝余额'].includes(input)&&['支付宝','支付宝余额'].includes(saved))
    || (['微信','微信支付','微信零钱','微信余额','微信钱包'].includes(input)&&['微信','微信支付','微信零钱','微信余额','微信钱包'].includes(saved)))return true;
  const type=input.match(/(信用卡|储蓄卡|借记卡)$/u)?.[1];
  if(type&&((type==='信用卡')!==(account.kind==='creditCard')))return false;
  const bank=input.replace(/(?:信用卡|储蓄卡|借记卡)$/u,'');
  return BANKS.some(names=>names.includes(bank)&&names.some(prefix=>saved.startsWith(prefix)));
}
