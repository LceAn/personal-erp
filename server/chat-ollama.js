import { createModelRunner, ollamaEndpoint } from './ai-models.js';
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES, QUICK_DATE_SOURCE, purchaseFields, informativeTitle, maskReceiptSpecs, quickAccountMentions, paymentCardMentions, quickAmount, quickCreditWallet, quickDate, quickExpenseCategory } from '../Web/quick-entry.js';

const clarification = {
  text: '请只发送一笔已发生的人民币收入或支出。',
  kind: '请说明这是收入还是支出。转账、信用卡还款和退款请在网页处理。',
  amount: '没能确定实付总额。请核对金额，多笔付款请分开记。',
  date: '请给出已发生的日期，例如昨天或 11 月 28 日。',
  account: '请写出实际扣款或收款账户，或者用 @ 指定账户。',
  category: '请核对分类，可用 # 明确指定。',
  model: '所选模型暂时不可用。可重试这条消息，或检查 AI 模型连接。',
  title: '请补充商品、服务或用途名称，例如 UU 远程 VIP 会员。',
};
const ask = field => ({ok:false,field,error:clarification[field]});
const categories=[...new Set([...EXPENSE_CATEGORIES,...INCOME_CATEGORIES])];
const coreFields=['verdict','kind','title','amountText','category','dateText','accountText'];
const responseSchema={
  type:'object',additionalProperties:false,
  required:[...coreFields,'merchant'],
  properties:{
    verdict:{enum:['single','text','kind','amount','date','account']},
    kind:{enum:['expense','income','unknown']},title:{type:'string'},
    amountText:{type:'string'},category:{enum:['',...categories]},
    dateText:{type:'string'},accountText:{type:'string'},merchant:{type:'string'},
    purchaseKind:{enum:['none','physical','subscription']},purchaseName:{type:'string'},
  },
};
const instructions=[
  '你是人民币个人账本的单笔收支提取器。只返回 JSON。valid record 的 verdict 为 single，也就是原话描述的是一笔已发生、金额确定的人民币收支。',
  '只有闲聊、计划、预算、算账、非人民币、多笔交易才填 verdict=text。只有本人账户互转、信用卡还款、退款或分不清方向才填 verdict=kind。',
  '只有金额缺失、不确定、区间或有多个可能金额才填 verdict=amount，即使用户要求你猜也不能猜。',
  '原价、折扣与明确的最终实付并列时，只提取最终实付；两笔分别支付不能相加。商品规格、数量和型号里的数字都不是金额。保留完整规格，例如 M5×20、3.5mm、500ml。五金紧固件归日用。',
  'amountText 必须是原话中完整的金额片段，保留符号、逗号、所有小数和原话金额单位，例如 38.50元、1.5万 或 28块5。金额使用阿拉伯数字。',
  '只提取实际付款或收款账户，不把商户、交易对方或地点（家里、公司）当作资金账户。accountText 原样复制原话账户，例如 微信零钱、支付宝、招行信用卡、招行。只说招行就不能添加信用卡。没有明确说则填空。',
  'dateText 用原话中的日期，例如 昨天、11月28日 或 2026-11-28。没有则填空。日期不确定时 verdict=date。',
  'title 用简短名称说明用途，保留商品、服务、品牌和会员等级。不复述原句，不带金额、日期、支付方式或动作。根据收支方向选 category，未知填空。软件、远程桌面和云服务订阅归数码。日期或账户没提到仍可填 single。',
  '花呗、白条、分付是独立扣款账户。如果同时出现钱包渠道与信用支付工具，例如支付宝花呗，应保留花呗。支付宝支付但没描述实际扣款账户时，只写支付宝。',
  '区分给自己钱包充值与向商户充值缴费。给微信零钱、支付宝余额等本人的资金账户转入属于 transfer（verdict=kind）。实际支付电费、水费、燃气费或物业费属于居住支出。微信余额与微信零钱同类，但只说微信支付时无法推断资金来源。周几日期片段从原话照录。',
  '向第三方平台购买服务额度时，标题保留服务名称和用途，例如「某云 API 充值」。不要只写充值、付款、消费。购买按量使用的服务额度不代表开通订阅。',
  '商品分期已经付款时，保留商品名称和「分期」，核对实际付款账户。只偿还花呗或信用卡账单时，填 verdict=kind。',
  '银行卡信息的词序可变，如招行、尾号4826、信用卡可以前后互换。这四位数字属于账户，与金额无关。不要猜卡号。',
  'merchant 原样摘录成交平台或店名（无则留空）。title 只写买到的商品或服务，去掉“买了个”等口语，不要带商户和支付信息。区分商品与商户，例如电商平台可以买到任意类商品。',
  '同时判断交易是否应该建立档案。purchaseKind 为 physical 表示用户实际买来持有的耐用品，例如音箱或显示器；subscription 表示实际开通或续费的会员/订阅；其他填 none。维修、日用品、礼物、优惠购物、缴费和转账填 none。purchaseName 原样复制商品或服务名称，证据不足时留空。',
  '鞋、鞋垫、袜子、鞋后跟贴等穿戴用品和配件归服饰。生鲜蔬果和买菜归生鲜买菜。商品不明确时保留商户名，不要用「消费」做标题。',
  '按用途分类：家用消耗品、花草盆栽、家庭园艺用品归日用，电子设备和软件服务归数码，餐食归餐饮，交通出行归交通；用途无法判断填其他。',
  '例「昨天在街角花店挑了一盆薄荷，刷的是招行尾号4826的信用卡，实付16.8」：single, expense, title=薄荷, merchant=街角花店, amountText=16.8, category=日用, dateText=昨天, accountText=招行尾号4826的信用卡。',
  '例「今天给家里买了3杯奶茶，一共55元」：只记一笔55元餐饮，title=奶茶，merchant 和 accountText 填空。',
  '例「收到兼职报酬1500元」：income, title=兼职报酬, amountText=1500元, category=兼职。昨天午饭36元今天晚饭20元是两笔，verdict=text。',
].join('\n');
const unsupported=/(?:信用卡|花呗|白条|分付)\s*(?:账单\s*)?(?:还款|还了)|还\s*(?:花呗|白条|信用卡)|退款|(?:^|[，。；\s])(?:自己|本人)?.{0,10}互转|(?:^|[，。；\s])转账(?:$|[，。；:\s\d])/u;
const foreign=/(?:\b(?:USD|HKD|EUR|JPY|GBP|USDT|AUD|CAD|SGD)\b|[$€£]|美元|港币|港元|欧元|日元|英镑|新币)/iu;
const vague=/大概|大约|差不多|左右|约莫|(?:至少|最多|估计|约)\s*[¥\d]|\d\s*[~～至]\s*\d/u;
const datePattern=new RegExp(QUICK_DATE_SOURCE,'gu');
const mentionsMoney=/(?:(?:¥\s*)?[+-]?\d+(?:,\d{3})*(?:\.\d+)?\s*(?:[万千百]元?|元钱?|块钱?)(?:[0-9](?:角|毛)?(?![0-9]))?|¥\s*[+-]?\d+(?:,\d{3})*(?:\.\d+)?)/gu;
const nonMoneyNumbers=/\b\d{1,2}:\d{2}\b|(?:尾号|后四位)\s*\d{4}\b|\d+(?:\.\d+)?\s*(?:公里|公斤|小时|分钟|杯|份|本|件|张|人|盒|包|次|瓶|斤|个)/gu;
const nakedNumbers=/\d+(?:,\d{3})*(?:\.\d+)?/gu;
// 型号/编码里的数字（3.5MM、UV-K5、RTX4060）与金额无关，校验前先去掉。
const modelCode=/[A-Za-z][A-Za-z0-9._+-]*\d[A-Za-z0-9._+-]*|\d+(?:\.\d+)?[A-Za-z][A-Za-z0-9._+-]*/gu;
const qualifier=(text,mark)=>[...text.matchAll(mark==='@'?/(?:^|\s)@(?:"([^"]+)"|([^\s@#"]+))/gu:/(?:^|\s)#(?:"([^"]+)"|([^\s@#"]+))/gu)].map(match=>match[1]||match[2]);
const creditWalletPattern='(?:(?:支付宝\\s*|蚂蚁\\s*)?花呗|(?:京东\\s*)?白条|(?:微信\\s*)?分付)';
const purchasePrefix=new RegExp('^(?:用|从|通过)?\\s*('+creditWalletPattern+')\\s*(?:支?付(?:了|款)?|扣(?:了|款)?|消费(?:了)?)\\s*','u');
const unsafePaymentSource=/(?:(?:没|没有|不是|不用)\s*(?:用|从|拿)?\s*(?:支付宝|微信|京东|花呗|白条|信用卡)|还是|或者|不确定|不记得|余额不足|余额不够|各付|分别|一部分|一起付|混合|组合支付|换成|改用|实际从|和.{0,12}(?:卡|现金|微信|支付宝|花呗|白条))/u;
const notOccurred=/^(?:请帮我)?(?:计划|预算|预计)|明天|后天|(?:还没|未)\s*(?:付款|支付|到账)|(?:想|将|打算)(?:要|去)?\s*(?:用|买|购买|开通|付|支出)|预估|报价/u;
const completedPayment=/(?:还了|还完了?|付了|付完了?|已经(?:还|付|扣)|已(?:偿还|支付|还|付|扣)|还款成功|扣款成功)/u;
export const isInstallmentReport=text=>/分期/u.test(text)&&completedPayment.test(text);
export const normalizePaymentText=text=>text.normalize('NFKC').trim().replace(/^\*\*(.+)\*\*$/u,'$1').replace(/((?:支付宝\s*余额|微信\s*零钱))表(?=\s*(?:支)?付)/gu,'$1');

const balanceSource='(?:微信\\s*(?:零钱|余额|钱包)|支付宝\\s*余额|(?:支付宝\\s*)?余额宝)(?!通|宝|不足|不够)';
const balanceFunding=new RegExp('(?:使用(?:的(?:是)?)?|用(?:的(?:是)?)?|从|通过|走|扣自)\\s*(?:我的)?('+balanceSource+')|('+balanceSource+')\\s*(?:支?付|付款|扣款|扣了|交了|给)', 'gu');
const walletDestinations=/(?:往|给|向|把)(?:我的)?\s*(?:微信(?:零钱|余额|钱包)?|支付宝(?:余额)?|余额宝)(?:里|中)?\s*(?:充(?:值|钱)?|加值|转账|转入)|(?:充值|转了?|充了)\s*[^,，。；;]{0,30}?(?:到|进|至|给)\s*(?:我的)?(?:微信(?:零钱|余额|钱包)?|支付宝(?:余额)?|余额宝)|(?:转入|充入|充值到)\s*(?:我的)?(?:微信(?:零钱|余额|钱包)?|支付宝(?:余额)?|余额宝)|^(?:微信(?:零钱|余额|钱包)|支付宝余额|余额宝)\s*(?:充值|转入)/u;
const utilityPattern=/(?:水电费|电费|水费|燃气费|煤气费|物业费|供暖费|暖气费)(?!表|仪|券|卡|监|计算|预估)/gu;
export function utilityExpenseName(text){
  const services=[...new Set(String(text??'').match(utilityPattern)||[])];
  return services.length===1?services[0]:'';
}
export function isUtilityPayment(text){
  return Boolean(utilityExpenseName(text))&&/缴费|缴纳|缴(?:了|清)?|交(?:了|纳|过)?|充值|充(?:了|过)?\s*[¥\d]|消费|付款|支付|付了|扣了|扣款/u.test(text);
}
export const isWalletFunding=text=>walletDestinations.test(text)&&!isUtilityPayment(text);

export function explicitWalletBalance(text){
  if(unsafePaymentSource.test(text)||/(?:并未|未|不)\s*(?:使用|用|从|通过)\s*(?:微信|支付宝)/u.test(text))return '';
  const names=[...text.matchAll(balanceFunding)].map(match=>(match[1]||match[2]).replace(/\s/gu,''));
  const recognized=new Set(names.map(name=>name.startsWith('微信')?'微信余额':name.endsWith('余额宝')?'余额宝':name));
  return recognized.size===1?recognized.values().next().value:'';
}

export function parseWalletUtilityPayment(text,now){
  if(!isUtilityPayment(text)||/买了|购买|买入|入手|维修/u.test(text))return null;
  const wallet=explicitWalletBalance(text);
  if(!wallet)return null;
  if(notOccurred.test(text)||/没(?:有)?(?:交|缴|付|充)|未(?:交|缴|付|充)|准备|考虑|待缴|要交|要付|打算|预计|不要|别记|如果|退回|待充|[?？]/u.test(text))return ask('date');
  if(unsupported.test(text)||foreign.test(text)||paymentCardMentions(text).length||quickAccountMentions(text).some(name=>quickCreditWallet(name)))return ask('kind');
  if(/[\p{C}]|分别|各付|又交|另一笔|另付|分两次/u.test(text))return ask('text');
  const money=[...text.matchAll(mentionsMoney)];
  if(money.length!==1 || /^\s*[+-]/u.test(money[0][0].replace(/¥/gu,'')))return ask('amount');
  const rawAccount=[...text.matchAll(balanceFunding)].map(match=>match[1]||match[2])[0];
  const title=utilityExpenseName(text);
  return validatedDraft(text,{verdict:'single',kind:'expense',title,amountText:money[0][0],category:'居住',dateText:'',accountText:rawAccount},now,true);
}

const termPattern=/(?:分期(?:了|共)?|分(?:了|成|为|作)?|(?:做|办|办理|选择)(?:了)?)\s*([\d一二两三四五六七八九十]+)\s*期(?:\s*(?:免息分期|分期|免息))?|([\d一二两三四五六七八九十]+)\s*期\s*(?:免息分期|分期|免息)/gu;
export function isInstallmentPurchase(text){
  return /买了|购买|购入|买入|入手|下单/u.test(text)&&
    ([...text.matchAll(termPattern)].length>0||/分期/u.test(text)&&!/还款|还了|已还|本期|这期|第\s*\d+\s*期/u.test(text));
}

function termCount(value){
  if(/^\d+$/u.test(value))return Number(value);
  const digits='零一二三四五六七八九';
  const units=value.replace(/两/gu,'二');
  if(units.length===1)return units==='十'?10:digits.indexOf(units);
  if(!/^[一二三四五六七八九]?十[一二三四五六七八九]?$/u.test(units))return 0;
  const [tens,ones]=units.split('十');
  return (tens?digits.indexOf(tens):1)*10+(ones?digits.indexOf(ones):0);
}

export function installmentPurchaseDetails(text){
  if(notOccurred.test(text)||unsupported.test(text)||foreign.test(text)||
     /[?？]|别记|不要|未(?:付|分期|下单)|没(?:有)?(?:付|分期|下单)|如果|(?:准备|考虑|计划)(?:要|去)?\s*(?:买|购买|下单|支付|分期)/u.test(text))
    return {error:{ok:false,status:'needs_input',field:'text',error:'请确认这笔信用卡分期购买已完成。'}};
  const counts=new Set([...text.matchAll(termPattern)].map(hit=>termCount(hit[1]||hit[2])));
  const count=[...counts][0];
  if(counts.size!==1||!Number.isInteger(count)||count<2||count>60)
    return {error:{ok:false,status:'needs_input',field:'terms',error:'请写明商户订单总金额和确定的分期期数（2 至 60 期）。'}};
  const cards=paymentCardMentions(text);
  if(cards.length!==1||cards[0].kind!=='creditCard'||!cards[0].bank||unsafePaymentSource.test(text))
    return {error:{ok:false,status:'needs_input',field:'account',error:'请写明一张实际付款的信用卡及其银行、尾号。'}};
  const beforeCard=text.slice(0,text.indexOf(cards[0].raw));
  if(/(?:不是|没(?:有)?用|未(?:使用|用)|不用|没(?:有)?刷)\s*(?:用的?|刷的?)?\s*$/u.test(beforeCard))
    return {error:{ok:false,status:'needs_input',field:'account',error:'请指出实际付款的信用卡及其银行、尾号。'}};
  if(/每期|单期|本期|首期|首付|定金|订金|尾款|第\s*[\d一二三四五六七八九十]+\s*期/u.test(text))
    return {error:{ok:false,status:'needs_input',field:'amount',error:'请提供订单总额和期数，以便与单期金额区分。'}};
  return {terms:count,receipt:text.replace(termPattern,' ').replace(/分期付款|分期支付|分期|免息/gu,' ')};
}

export function parseInstallmentReport(value,at){
  const text=normalizePaymentText(value);
  if(!isInstallmentReport(text)||unsupported.test(text)||foreign.test(text)||vague.test(text)||notOccurred.test(text)||unsafePaymentSource.test(text)||/别记|不要|如果|\?|？|未还|没还/u.test(text))return null;
  const matches=[...text.matchAll(mentionsMoney)];
  if(matches.length!==1)return null;
  const [money]=matches;
  const dateText=text.match(datePattern)?.[0]||'';
  const hints=quickAccountMentions(text);
  if(hints.length!==1)return null;
  const accountText=hints[0];
  const subject=text.slice(0,money.index).replace(accountText,'').replace(datePattern,' ')
    .replace(/(?:帮我记(?:一笔)?|请记账|^我|刚刚?|已经|已经还了|还了|还完了?|还款|已还|已付|付了|付完了?|分期|本期|这一期|这期|的|用|从)/gu,' ')
    .replace(/[\s,，：:。；;]+/gu,' ').trim().replace(/^apple\s*watch$/iu,'Apple Watch');
  if(!subject||subject.length>55||!/[\p{L}]/u.test(subject))return null;
  const category=/apple\s*watch|iwatch|苹果手表/iu.test(subject)?'数码':quickExpenseCategory(subject)||'其他';
  const title=subject+(/[A-Za-z0-9]$/u.test(subject)?' 分期':'分期');
  const parsed=validatedDraft(text,{verdict:'single',kind:'expense',title,amountText:money[0],category,dateText,accountText},at,true);
  return parsed.ok?parsed:null;
}

export function explicitCreditWallet(text){
  if(unsafePaymentSource.test(text)||/(?:尾号|后四位)/u.test(text))return '';
  const mentions=quickAccountMentions(text);
  if(mentions.some(hint=>!quickCreditWallet(hint)&&!['支付宝','微信','微信支付'].includes(hint)))return '';
  const hints=mentions.map(quickCreditWallet).filter(Boolean);
  if(new Set(hints).size!==1)return '';
  const match=text.match(purchasePrefix)||text.match(new RegExp('(?:用(?:的(?:是)?)?|从|通过)\\s*(?:我的)?('+creditWalletPattern+')|('+creditWalletPattern+')\\s*(?:支付|付款|给|充值)','u'));
  const named=match?.[1]||match?.[2];
  return named?quickCreditWallet(named):'';
}

function titleFromPurchase(text,amountText){
  const prefix=text.match(purchasePrefix);
  if(!prefix)return '';
  const tail=text.slice(prefix[0].length).trim();
  if(!tail.startsWith(amountText))return '';
  const item=tail.slice(amountText.length).replace(/^\s*[，,：:]?\s*(?:会员\s*)?(?:购入|购买|买入|买了|开通|续费)?\s*/u,'')
    .replace(/[。！!；;]+$/u,'').trim();
  if(!item||item.length>80||/[，,。；;\r\n]|现金|支付宝|花呗|白条|分付/u.test(item))return '';
  let title=item.replace(/\buu\s*(?=远程)/iu,'UU ').replace(/\s*vip\b/iu,' VIP').trim();
  if(/会员|vip\b/iu.test(tail)&&!/会员/u.test(title))title+=' 会员';
  return title;
}

export function parseExplicitPurchase(text,now){
  text=text.normalize('NFKC').trim();
  if(!explicitCreditWallet(text)||unsupported.test(text)||foreign.test(text)||vague.test(text)||notOccurred.test(text)||text.length>240)return null;
  const prefix=text.match(purchasePrefix);
  if(!prefix)return null;
  const amountText=text.slice(prefix[0].length).match(/^(?:¥\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?(?:\s*(?:元钱?|块钱?))?/u)?.[0];
  if(!amountText)return null;
  const title=titleFromPurchase(text,amountText);
  if(!title)return null;
  return validatedDraft(text,{verdict:'single',kind:'expense',title,amountText,category:quickExpenseCategory(title)||'',dateText:'',accountText:explicitCreditWallet(text)},now,true);
}

// A single item and a final payment can be established without inference.
// Leave installments, card matching, unusual word order and unclear items to
// their specific interpreters. Missing prices are held outside the ledger.
export function simplePurchase(value,now){
  const text=normalizePaymentText(value);
  if(text.length>240||/[\p{C}@#?？]|不买|没打算|预算|估算|不想|下次|还要|要买|不要|没买|别记|不记|如果|还没|尚未|没花|没用|不用|没支付|未支付|不是|待付|未付|没付|可能|分期|代付|预付|订金|定金|单价|每[个件只套份斤]|另付|还买|还付|又买|还花|运费|原价|折扣|优惠|退款|报销|转账|取消|想买|准备|帮我查|帮我算|饭卡|餐卡/u.test(text)
    ||unsupported.test(text)||foreign.test(text)||vague.test(text)||notOccurred.test(text)||unsafePaymentSource.test(text)||paymentCardMentions(text).length)return null;
  const fields=purchaseFields(text);
  if(!fields||fields.item)return fields;
  const parsed=validatedDraft(text,{verdict:'single',kind:'expense',...fields},now,true);
  return parsed.ok||parsed.field==='date'?parsed:null;
}

// An exact receipt needs a purchase verb, a paid amount and one identified card.
export function parseCardPurchase(text,now,{allowOrderTotal=false}={}){
  if(text.length>240 || /[\p{C}@#?？]|不要|别记|如果|待付|未付|没付|打算|可能|分别|原价|优惠|退款|代付|帮我查|帮我算/u.test(text)
    || unsupported.test(text)||foreign.test(text)||vague.test(text)||notOccurred.test(text)||unsafePaymentSource.test(text))return null;
  const refs=paymentCardMentions(text);
  if(refs.length!==1 || !refs[0].kind || !refs[0].bank)return null;
  const ref=refs[0];
  const payer=/(?:使用的(?:是)?|使用了?|用的是|用的?|刷的是|刷的?|通过|从)?\s*\uFFFC\s*[)）]?\s*(?:(?:支付|付款|扣款|结账)(?:的|了)?)?/u;
  const rest=text.replace(ref.raw,'\uFFFC').replace(payer,' ').replace(datePattern,' ').trim();
  const paid=/(?:实际支付|实付|一共花了|花费了?|花了|支付了?|付了|总共付了|订单总额(?:为)?|总金额(?:为)?|共计)\s*[:：]?\s*((?:[¥￥]\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?(?:\s*(?:元钱?|块钱?))?)(?![\d.]|,\d)/gu;
  const hits=[...rest.matchAll(paid)];
  const paidAmount=hits.length===1?hits[0][1]:null;
  const [orderTotal,...otherMoney]=allowOrderTotal&&!hits.length&&!/单价|每件|每个|每份|每只|每套|每台/u.test(rest)?[...rest.matchAll(mentionsMoney)]:[];
  if(!paidAmount&&(!orderTotal||otherMoney.length))return null;
  const body=(paidAmount?rest.replace(paid,' '):rest.replace(orderTotal[0],' ')).replace(/^[,，。\s]+|[,，。\s]+$/gu,'').trim();
  const item=body.match(/^(?:帮我记(?:一笔)?[,，\s]*)?(?:我\s*)?(?:刚刚?\s*)?(?:在\s*)?(拼多多|天猫|淘宝|京东|美团|抖音商城|小红书|盒马|超市)?\s*(?:上|里)?\s*(?:购买了?|买了|购入了?|买入了?|下单了?|入手了?)\s*([^,，；;。!?？]{1,80})$/u);
  if(!item||/(?:又买|另付|还买|另买|没买|没用|不是|支付|付款|扣款|使用的|尾号)/u.test(item[2]))return null;
  const title=item[2].trim().replace(/^(?:一个|一件|一份|一盒|一盆|个)(?=.{2})/u,'');
  if(!title||!/[\p{L}]/u.test(title))return null;
  const parsed=validatedDraft(text,{verdict:'single',kind:'expense',title,amountText:paidAmount||orderTotal[0],category:quickExpenseCategory(title)||'',dateText:'',accountText:ref.raw},now,true);
  if(parsed.ok && item[1])parsed.draft.merchant=item[1];
  return parsed.ok?parsed:null;
}

function quotesAmount(text,raw){
  for(let start=text.indexOf(raw);start!==-1;start=text.indexOf(raw,start+raw.length)){
    const before=text.slice(0,start),after=text.slice(start+raw.length);
    // A model may omit the currency marker, but it must never drop digits, a sign or a scale.
    if(!/(?:[\d+\-−]|\d[.,])$/u.test(before)&&!/^\s*(?:\d|[.,]\d|[万千百]|[块元]\s*\d)/u.test(after))return true;
  }
  return false;
}

// Remove only information whose role is explicit in the user's message.
// Every remaining monetary candidate must agree with the model before writing.
function receiptAmountSource(text,cards,title){
  let source=text;
  for(const card of cards)source=source.replace(card.raw,' ');
  if(/(?:实付|实际支付|最终支付|最终付款)\s*[:：]?\s*[¥\d]/u.test(source)){
    source=source.replace(/(?:原价|标价|划线价|立减|优惠了?|券减)\s*[:：]?\s*[¥]?\s*\d+(?:,\d{3})*(?:\.\d+)?\s*(?:元钱?|块钱?)?(?![\d.]|,\d|\s*[万千百])/gu,' ');
  }
  return maskReceiptSpecs(source).replace(/\b[A-Z]+[ -]?\d+(?:\.\d+)?[A-Z]*\b/giu,(id,offset)=>{
    const currency=/^(?:RMB|CNY)\b|^(?:RMB|CNY)\d/iu.test(id)||/^\s*(?:元|块|万|千|百)/u.test(source.slice(offset+id.length));
    return !currency&&title.toLowerCase().includes(id.toLowerCase())?' ':id;
  });
}

function validatedDraft(text,result,now,allowAccountReview){
  if(!result||typeof result!=='object'||coreFields.some(key=>typeof result[key]!=='string'))return ask('model');
  if(result.verdict!=='single'&&!(allowAccountReview&&result.verdict==='account'))return ask(['text','kind','amount','date','account'].includes(result.verdict)?result.verdict:'model');
  if(!['expense','income'].includes(result.kind))return ask('kind');
  if(purchasePrefix.test(text)&&result.kind!=='expense')return ask('kind');
  const amountText=result.amountText.normalize('NFKC').trim();
  const amount=quickAmount(amountText);
  if(!amount||vague.test(text))return ask('amount');
  const cards=paymentCardMentions(text);
  if(cards.length && result.kind==='income' && /买了|购买了|花了|实付/u.test(text))return ask('kind');
  const amountSource=receiptAmountSource(text,cards,result.title);
  const money=[...amountSource.matchAll(mentionsMoney)];
  if(money.length>1||money.some(match=>!quotesAmount(amountSource,match[0])||quickAmount(match[0])!==amount))return ask('amount');
  // Structured output may expand 压缩 amounts such as 1.5万 to 15000元.
  // Only accept that conversion if the original sentence independently resolves to the same exact amount.

  const remainder=amountSource.replace(datePattern,' ').replace(mentionsMoney,' ').replace(nonMoneyNumbers,' ').replace(modelCode,' ');
  const numbers=remainder.match(nakedNumbers)||[];
  if(money.length ? numbers.length>0 : numbers.length!==1||!quotesAmount(remainder,numbers[0])||quickAmount(numbers[0])!==amount)return ask('amount');
  if(result.kind==='income'&&/^(?:(?:人民币|RMB|CNY|¥)\s*)?[-−]/iu.test(money[0]?.[0]||amountText))return ask('kind');
  const seenDates=[...new Set([...text.matchAll(datePattern)].map(match=>match[0]))];
  if(seenDates.length>1)return ask('date');
  const dateText=result.dateText.normalize('NFKC').trim();
  if(dateText&&!text.includes(dateText)&&(!seenDates.length||quickDate(dateText,now)!==quickDate(seenDates[0],now)))return ask('date');
  const date=quickDate(seenDates[0]||dateText,now);
  if(!date)return ask('date');
  const originalAmount=money[0]?.[0]||amountText;
  const merchant=typeof result.merchant==='string'?result.merchant.trim():'';
  const proposed=titleFromPurchase(text,originalAmount)||result.title.trim();
  const verifiedMerchant=merchant&&merchant!==result.accountText&&merchant.length<=40&&text.includes(merchant)&&!quickAccountMentions(merchant).length?merchant:'';
  const title=informativeTitle(proposed,verifiedMerchant,result.kind);
  if(!title||title.length>120||/[\p{C}]/u.test(title)||title===text||/[\d.,]+\s*(?:元钱?|块钱?)(?!素)|(?:支付宝|花呗|白条|微信|分付)\s*支付/u.test(title))return ask('title');
  const involved=qualifier(text,'@'),labels=qualifier(text,'#');
  let accountAmbiguous=involved.length>1||result.verdict==='account';
  if(labels.length>1)return ask('category');
  let accountText=result.accountText.normalize('NFKC').trim().replace(/^@/u,'').replace(/^"|"$/gu,'');
  if(!involved.length){
    const known=quickAccountMentions(text);
    if(!accountText&&known.length)accountAmbiguous=true;
    if(accountText&&!text.includes(accountText)){
      if(known.length===1&&accountText.startsWith(known[0]))accountText=known[0];
      else {accountText='';accountAmbiguous=true;}
    }
  }
  // The original card description is stronger evidence than a paraphrased
  // account name. The ledger still has to resolve a unique eligible account.
  if(cards.length===1 && cards[0].bank && cards[0].kind && !involved.length && result.verdict==='single' && !unsafePaymentSource.test(text)){
    accountText=cards[0].raw;
    accountAmbiguous=false;
  }
  if(accountAmbiguous&&!allowAccountReview)return ask('account');
  const options=result.kind==='income'?INCOME_CATEGORIES:EXPENSE_CATEGORIES;
  if(labels.length&&!options.includes(labels[0]))return ask('category');
  const suggested=(result.kind==='expense'?quickExpenseCategory(title):'')||(options.includes(result.category)?result.category:'');
  const name=typeof result.purchaseName==='string'?result.purchaseName.normalize('NFKC').trim():'';
  const purchaseHint=result.kind==='expense'&&name.length>1&&name.length<=80&&text.includes(name)&&['physical','subscription'].includes(result.purchaseKind)?
    {kind:result.purchaseKind,name}:undefined;
  return {ok:true,draft:{kind:result.kind,title,amount,date,...(merchant&&merchant.length<=60&&text.includes(merchant)&&merchant!==accountText?{merchant}:{}),category:labels[0]||suggested||(result.kind==='income'?'其他收入':'其他'),accountName:accountAmbiguous?'':involved[0]||accountText,accountExplicit:!accountAmbiguous&&involved.length===1,accountAmbiguous,categorySource:labels.length?'explicit':suggested?'suggested':'default',...(purchaseHint?{purchaseHint}:{})}};
}

export function createChatInterpreter(env, fetcher=fetch){
  const model=env.ERP_CHAT_OLLAMA_MODEL?.trim();
  return model?structuredChatInterpreter(createModelRunner({provider:'ollama',base:ollamaEndpoint(env),model},fetcher)):null;
}

export function structuredChatInterpreter(run){
  return async (value,now,{allowAccountReview=false,timeout=45000}={})=>{
    const text=value.normalize('NFKC').trim();
    if(!text||text.length>240||/[\p{C}]/u.test(text))return ask('text');
    if(unsupported.test(text))return ask('kind');
    if(foreign.test(text)||notOccurred.test(text)||/[吗么][呢呀啊]?\s*[。？！?!]?$/u.test(text))return ask('text');
    if(/(?:别|不要|不用|无需|取消|撤销)\s*(?:记账|登记|入账|记这笔)/u.test(text))return ask('text');
    try{
      const refs=paymentCardMentions(text);
      const evidence=refs.length?'\n已从原文定位银行卡片段 '+refs.map(r=>JSON.stringify(r.raw)).join('、')+'。其中四位数字为尾号，仅从其余原文提取实付金额。':'';
      const fields=await run({system:instructions+evidence,text,schema:responseSchema,timeout,context:8192});
      return {...validatedDraft(text,fields,now,allowAccountReview),inference:'returned'};
    }catch{
      return {...ask('model'),inference:'unavailable'};
    }
  };
}
