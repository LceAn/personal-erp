import { isMealCard, EXPENSE_CATEGORIES, INCOME_CATEGORIES, isWalletBalanceAccount } from './record-options.js?v=20270101.12';
import { BANK_REGISTRY } from './model.js?v=20270101.12';
import { addFinanceDays, financeDay } from './recurrence.js?v=20270101.12';

export const CHAT_CHANNELS = Object.freeze({dingtalk:'钉钉', wecom:'企业微信', feishu:'飞书', telegram:'Telegram'});
export { EXPENSE_CATEGORIES, INCOME_CATEGORIES };
const EXPENSE_RULES = [
  ['服饰', /鞋垫|鞋后跟贴|后跟贴|鞋带|鞋撑|鞋套|运动鞋|跑鞋|拖鞋|皮鞋|休闲鞋|袜子|内衣|衬衫|短袖|牛仔裤|羽绒服|围巾|手套/],
  ['生鲜买菜', /买菜|蔬菜|青菜|生鲜|水果|猪肉|牛肉|鸡蛋|鱼虾/],
  ['餐饮', /^(?:水|矿泉水|纯净水|饮用水|气泡水|瓶装水|茶饮|饮料|牛奶|酸奶|面包|三明治|蛋糕|包子|米饭|面条|零食)$/],
  ['日用', /螺丝|螺栓|螺母|垫圈|膨胀管|扎带|双面胶|砂纸|五金配件|洗衣液|洗衣凝珠|干洗(?:慕斯|喷雾|剂)|清洁剂|洗洁精|洗发水|卫生纸|纸巾|牙膏/],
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

// Keep indices aligned with the original title. A screw size, a screen resolution
// or a package quantity is not a payment. Never discard a currency-marked factor.
const dimensions=/(?<![¥\d.])(?:[a-z]{1,8}[- ]?)?\d+(?:\.\d+)?(?:\s*(?:mm|cm|米|毫米|厘米)?\s*[*×x]\s*\d+(?:\.\d+)?){1,3}(?:\s*(?:mm|cm|毫米|厘米))?(?![.\d]|\s*(?:元|块|万|千|百|角|毛|人民币|rmb|cny|[*×x]))/giu;
const units=/(?<![¥\d.])\d+(?:\.\d+)?\s*(?:(?:mm|cm|ml|kg|gb|tb|mah|ghz|mhz|hz|gbps|inch)(?![a-z])|毫米|厘米|英寸|毫升|毫安时|公斤|千克|英尺|寸|升|米(?!金)|件|盒|箱|个|颗|枚|只|支|袋|瓶|卷|根|包|套|本|杯|份|张|斤|双|条|片|台)(?!\s*(?:元|块钱))/giu;
const sku=/(?<![¥A-Za-z\d.])(?:[A-Za-z]+[-_]?)\d+(?:\.\d+)?(?:[A-Za-z]+[A-Za-z\d]*)?(?![\d.]|\s*(?:元|块|万|千|百|角|毛))/gu;
export function maskReceiptSpecs(text){
  const blank=s=>' '.repeat(s.length);
  return text.replace(dimensions,blank).replace(units,blank).replace(sku,s=>/^(?:RMB|CNY)\d/iu.test(s)?s:blank(s));
}

export function quickAmount(source){
  const text=normalize(source).replace(/\s/gu,'').replace(/^(?:人民币|RMB|CNY|¥)/iu,'').replace(/−/u,'-');
  const match=text.match(/^[+-]?(\d+|\d{1,3}(?:,\d{3})+)(\.\d{1,2})?([万千百]元?|元钱?|块钱?|CNY|RMB)?([0-9](?:角|毛)?)?$/iu);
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
  const amounts=[...maskReceiptSpecs(text).matchAll(/(?:[¥]\s*)?[+\-−]?\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:元钱?|块钱?))?/gu)];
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

const shopPrefix=/^(?:帮我记(?:一笔)?[,\s]*)?(?:我\s*)?(?:刚刚?\s*)?(?:(?:在|去|到)\s*)?(拼多多|天猫|淘宝|京东|美团|抖音商城|小红书|盒马(?:鲜生)?|超市|山姆|叮咚买菜|永辉(?:超市)?|全家|罗森|便利店)?\s*(?:上|里)?\s*/u;
const bought=/^(?:购买了?|买入了?|买了?|购入了?|下单了|入手了)\s*/u;
const beforeProduct=/^(?:实付(?:了)?|花了|花费了?|付了|支付了?)\s*((?:¥\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?\s*(?:元钱?|块钱?|[万千百]元?)?(?:\d[角毛]?)?)\s*[,，]?\s*(?=购买|买|购入|下单|入手)/u;
const finalPrice=/(?:[,。\s]*(?:实际支付|实付(?:了)?|一共花了|花费了?|花了|花|总共付了|支付了?|付了|共计|共花(?:了)?|消费了?)\s*:?\s*((?:¥\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?\s*(?:元钱?|块钱?|[万千百]元?)?(?:\d[角毛]?)?)|[,。\s]+((?:¥\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?\s*(?:元钱?|块钱?)))$/u;
const walletEnd=/[,。\s]*(?:(?:使用(?:的(?:是)?|了)?|用(?:的(?:是)?)?|从|通过|走)\s*(?:我的)?)?(微信(?:零钱|钱包|余额)|支付宝余额(?:宝)?|余额宝|现金)\s*(?:支付(?:的)?|付款|扣款|结账)?$/u;
// Only accept named, metered services here. Personal wallets, stored-value
// cards and subscriptions have different accounting rules.
const serviceCredit=/^(?:给|向|为)?\s*((?:(?:[a-z][a-z0-9.-]{0,29}|[\p{Script=Han}]{2,5})\s*(?:API(?:\s*(?:开放平台|平台|服务))?|云服务|云平台)|阿里云|腾讯云|华为云|火山引擎|百度智能云|OpenAI|DeepSeek|OpenRouter|硅基流动))\s*(?:充值了?|充了)\s*((?:¥\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?\s*(?:元钱?|块钱?)?)$/iu;
// Pure segmentation shared by the form and the assistant. The caller still
// validates amount, date, account, mode and permission independently.
export function purchaseFields(text){
  const datePattern=new RegExp(QUICK_DATE_SOURCE,'gu');
  const dates=[...text.matchAll(datePattern)];
  if(dates.length>1)return null;
  const base=text.replace(datePattern,'').replace(/^[,\s]+|[,。!\s]+$/gu,'');
  const prefix=base.match(shopPrefix),merchant=prefix[1]||'';
  let item=base.slice(prefix[0].length);
  const payment=item.match(walletEnd);
  if(payment)item=item.slice(0,payment.index).trim();
  const credit=!merchant&&item.match(serviceCredit);
  if(credit){
    const [,service,amountText]=credit;
    if(/想|不|未|没|别|查|要|能|需|应|是否|给|再|试试|帮|请|为什么|打算|替|代|计划|准备|考虑|下周|改天|将|钱包|饭卡|账户|余额|信用卡|付款|支付|微信|现金|充值|退|订阅|会员/u.test(service)||quickAccountMentions(service).length)return null;
    return {title:service+'充值',amountText,
      merchant:service,category:'数码',dateText:dates[0]?.[0]||'',accountText:payment?.[1]||''};
  }
  const first=item.match(beforeProduct);
  if(first)item=item.slice(first[0].length);
  const price=item.match(finalPrice);
  if(first&&price)return null;
  if(price)item=item.slice(0,price.index);
  const amountText=first?.[1]||price?.[1]||price?.[2];
  const purchase=item.match(bought);
  // A merchant-only payment identifies a shop, not the goods purchased.
  const storeOnly=!item&&merchant&&price;
  if(!purchase&&!storeOnly)return null;
  const title=storeOnly?merchant+'购物':item==='买菜'?'买菜':item.slice(purchase[0].length).trim()
    .replace(/^(?:一个|一件|一份|一盒|一盆|个)(?=.{2})/u,'');
  if(!amountText&&purchase?.[0].trim()==='买'&&!merchant)return null;
  if(!amountText&&/(?:买过|买没|买什么|买的|买哪|买多少)/u.test(text))return null;
  if(!title||title.length>80||!/\p{Script=Han}/u.test(title)||/[,;。!、]|花了|付款|付了|支付|扣款|使用|银行卡|现金|信用卡|储蓄卡|钱包|尾号|零钱|余额|还有|以及|[¥元块]\s*\d/u.test(title)
    ||/(?:预计|合计|总共|总价|买了|收款|人民币|账户|扫码|应付|刚才花|支出|已付|预估|或者|不确定|信用付|转入)/u.test(title)||quickAccountMentions(title).length||/\d|¥/u.test(maskReceiptSpecs(title)))return null;
  if(!amountText)return {ok:false,field:'amount',item:title,stem:[dates[0]?.[0],prefix[1],'买了',title].filter(Boolean).join(''),...(payment?{payment:payment[1]}:{}),error:'「'+title+'」实付多少？直接回金额即可，也可以带上付款账户。'};
  return {title,amountText,
    merchant,category:storeOnly?'购物':quickExpenseCategory(title)||'',dateText:dates[0]?.[0]||'',accountText:payment?.[1]||''};
}


const vagueTitle=/^(?:支出|收入|消费|支付|付款|收款|购物|充值|交易|转入|转出|缴费|其他|其他收入|即时支出|日常支出|日常消费|未分类|无)$/u;
export function informativeTitle(value,merchant,kind){
  const purpose=value.trim(),shop=(merchant||'').trim();
  if(!vagueTitle.test(purpose))return purpose;
  if(!shop||vagueTitle.test(shop))return '';
  const suffix=kind==='income'?'收入':/^(充值|缴费|购物)$/u.test(purpose)?purpose:'消费';
  return shop.includes(suffix)?shop:shop+suffix;
}
export function entryTitle({kind='expense',title='',category='',merchant='',meal=false}){
  const purpose=title.trim(),shop=merchant.trim(),group=category.trim();
  if(!['expense','income'].includes(kind))return purpose;
  if(purpose&&!vagueTitle.test(purpose))return purpose;
  if(meal)return '食堂用餐';
  const direction=kind==='expense'?'支出':'收入';
  if(shop&&!vagueTitle.test(shop)){
    if(purpose&&/^(充值|缴费)$/u.test(purpose))return informativeTitle(purpose,shop,kind);
    const action=group&&group!=='其他'&&group!=='其他收入'?group:direction;
    return shop.includes(action)?shop:shop+(action==='购物'?'':' · ')+action;
  }
  if(!group||group==='其他'||group==='其他收入')return '';
  return group+(purpose&&['充值','缴费'].includes(purpose)&&!group.includes(purpose)?purpose:'');
}

export function titleCategory(title,kind='expense'){
  const name=normalize(title);
  if(!name)return '';
  if(kind==='income')return INCOME_RULES.find(([,test])=>test(name))?.[0]||'';
  if(/(?:API(?:\s*平台)?|云服务|阿里云|腾讯云|华为云|火山引擎|DeepSeek|OpenAI)\s*充值/iu.test(name))return '数码';
  if(/话费|流量包|宽带费/u.test(name))return '通讯网络';
  if(/会员|订阅|续费|\bVIP\b/iu.test(name))return '订阅会员';
  if(/购物$/u.test(name))return '购物';
  return quickExpenseCategory(name)||'';
}

const suggestedUses={餐饮:['早餐','午餐','晚餐','咖啡'],交通:['地铁','打车','公交','高铁票'],服饰:['鞋垫','运动鞋','短袖'],日用:['纸巾','洗衣液','清洁用品'],
  生鲜买菜:['买菜','水果','蔬菜'],购物:['超市购物','网购'],居住:['房租','物业费','电费'],通讯网络:['话费','宽带费'],数码:['软件授权','云存储','API 充值'],
  订阅会员:['视频会员','音乐会员'],运动健身:['游泳','健身房'],其他收入:['工资','奖金','报销','兼职']};
export function recentEntryTitles(logs,{kind,category='',query='',presetLabel=name=>name}){
  const list=new Map(),key=normalize(query).toLowerCase();
  const add=(title,group)=>{
    if(!title||title.length>24||vagueTitle.test(title)||title===group&&kind==='expense'||
      /[\p{C}<>]|[\d -]{7,}|https?:|号订单|扣款成功|扫码支付|^(?:微信支付|支付宝|财付通)$/iu.test(title)||
      key&&(!title.toLowerCase().includes(key)||title.toLowerCase()===key)||list.has(title))return;
    list.set(title,{title,category:group});
  };
  for(const row of logs.slice(0,300)){
    if(row.kind!==kind||row.refundOfID||category&&row.category!==category)continue;
    add(String(row.title||'').trim(),row.category);
    if(list.size>=4)break;
  }
  const preset=category|| (kind==='income'?'其他收入':'餐饮');
  for(const name of suggestedUses[preset]||[])add(presetLabel(name),category||titleCategory(name,kind));
  return [...list.values()].slice(0,4);
}

// Browser drafts never post a transaction. For natural purchases, share the
// assistant's merchant and product extraction, then validate against the form.
export function parseEntrySentence(value,options={}){
  let text=normalize(value).replace(/[。！!]+$/u,'').trim();
  if(!text||text.length>240||/[\p{C}]/u.test(text))return fail('text','请一次填写一笔收支');
  if(/(?:计划|预计|预算|打算|明天|下周|暂未|没买|不要记|别记|还没|未付|没付|不记|取消|尚未|如果|准备|可能|大概|大约|左右|估计|[?？]|分别|组合支付|又买|另付|分期|退款|转账|还款|饭卡充值|给(?:微信|支付宝).*充值|美元|欧元|港币|日元|[$€£])/u.test(text))
    return fail('text','请填写一笔已发生、金额明确的普通收支，其他类型可直接用表单。');
  const parts=!/[@#]/u.test(text)?purchaseFields(text):null;
  if(parts?.amountText){
    const amount=quickAmount(parts.amountText),date=quickDate(parts.dateText,options.now||new Date(),options.defaultDate);
    if(!date||!amount)return fail('amount','请核对日期和实付金额');
    return {ok:true,draft:{kind:'expense',amount,date,title:parts.title,merchant:parts.merchant,
      category:parts.category||'其他',categorySource:parts.category?'suggested':'default',accountName:parts.accountText}};
  }
  const payment=text.match(walletEnd);
  if(payment&&!/[@#]/u.test(text))text=text.slice(0,payment.index).trim();
  if(/^收到(?:了)?/u.test(text))text=text.replace(/^收到(?:了)?/u,'收入 ');
  const result=parseQuickEntry(text,options);
  if(!result.ok)return result;
  const d=result.draft;
  if(payment&&!/[@#]/u.test(text))d.accountName=payment[1];
  if(quickAccountMentions(d.title).length||/信用卡|储蓄卡|还了|尾号|[，,。]|\s用的|付款账户/u.test(d.title))
    return fail('account','付款方式没有识别清楚，请用 @ 指定账户或在下方选择。');
  const store=d.title.match(shopPrefix)?.[1];
  let title=d.title.replace(/^(?:(?:我)?(?:今天|昨天)?(?:花了|实付|付了|支付了|收到|收到了|买了|购买了)\s*)+/u,'')
    .replace(/\s*(?:花了|支付了|实付|付了|到账|入账|花费了?)$/u,'').trim();
  if(store&&d.kind==='expense'){
    d.merchant=store;
    const withoutStore=title.replace(shopPrefix,'').trim();
    title=withoutStore==='买菜'?'买菜':withoutStore.replace(bought,'').trim();
    if(!title||vagueTitle.test(title))title=store+'购物';
  }
  if(!title||vagueTitle.test(title)||/^(?:买了?|花了?|用了?|付了?)$/u.test(title))return fail('title','请补充具体用途或商户，例如「午餐 26」');
  d.title=title;
  if(d.categorySource!=='explicit')d.category=titleCategory(title,d.kind)||d.category;
  return result;
}

export function entryParties(logs,kind){
  const result=new Set();
  for(const row of logs.slice(0,500)){
    const party=String(row.counterparty||'').trim();
    if(row.kind!==kind||!party||party===row.title||party.length>40||vagueTitle.test(party)||/[\d -]{7,}|[\p{C}<>]|https?:/iu.test(party))continue;
    result.add(party);
    if(result.size>=30)break;
  }
  return [...result];
}

export function suggestedLogName(item){
  const {kind,title='',category='',counterparty=''}=item;
  if(!['expense','income'].includes(kind))return '';
  if(title&&!vagueTitle.test(title)&&title!==category)return '';
  const merchant=counterparty!==title?counterparty:'';
  if(!merchant||vagueTitle.test(merchant)||/[\d -]{7,}|[\p{C}<>]|https?:/iu.test(merchant))return '';
  const suggestion=entryTitle({kind,title:title===category?'':title,category,merchant});
  return suggestion!==title&&suggestion.length<=120?suggestion:'';
}
