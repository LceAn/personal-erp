import { hobbyVisitRequested } from './hobby-workflow.js';
import { dingTalkFollowup, priceReply, ReceiptTurns } from './chat-followup.js';
import { receiptForTurn, reviewChat } from './chat-autonomy.js';
import { modelOperation } from './model-journal.js';
import { addFinanceDays, financeDay } from '../Web/recurrence.js';
import { validQuickDay, matchesQuickAccount, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../Web/quick-entry.js';
import { cardInstallmentAmounts, currentBalance, currentBalanceAt, logDisplayAmount, monthlyBudgetPlan, summarizeLogs, totals } from '../Web/model.js';
import { attentionEvents, ATTENTION_TYPES } from '../Web/attention-model.js';
import { assertChatActor, validMessageTime } from './chat-capture.js';
import { AssistantAnalysis } from './assistant-analysis.js';
import { isInstallmentPurchase, isInstallmentReport, isUtilityPayment, isWalletFunding, simplePurchase } from './chat-ollama.js';
import { workspaceInquiry, workspaceAnswer } from './workspace-assistant.js';

const fail=(message,statusCode=422)=>{throw Object.assign(new Error(message),{statusCode});};
const types=['flow','balance','transactions','budget','plans','trip','help','capture'];
const normalize=text=>String(text??'').normalize('NFKC').trim().toLowerCase();
const cny=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
const format=(amount,currency='CNY')=>currency==='CNY'?cny.format(amount):new Intl.NumberFormat('zh-CN',{style:'currency',currency:/^[A-Z]{3}$/.test(currency)?currency:'CNY'}).format(amount);
const categoryNames=[...new Set([...EXPENSE_CATEGORIES,...INCOME_CATEGORIES])].filter(name=>name!=='其他').sort((a,b)=>b.length-a.length);
const cnMonths=['一','二','三','四','五','六','七','八','九','十','十一','十二'];
const periodOptions={today:'今天',yesterday:'昨天',week:'本周',lastWeek:'上周',month:'本月',lastMonth:'上月',nextMonth:'下月',year:'本年',lastYear:'去年',recent:'近 30 天'};
const queryCue=/多少|哪几|哪些|有没有|还有|还剩|查|汇总|统计|明细|情况|排行|概览|怎样|怎么样|几笔|余额|预算|收支|净资产|记录列表|都花在|算一下|复盘|[?？]/u;
const nonRecord=/不要|别记|取消|撤销|删除|修改|改成|预算|计划|预计|如果|打算|要是|是不是|能不能|有没有|多少钱|[吗么][呢呀啊]?\s*[。？！?!]?$|[?？]/u;
const settlement=/还款|续费|到期|待办|要交|要还|提醒/u;
const noteSuffix=/\s*(?:了|呢|呀|吗|吧)*[。?!？！]*\s*$/u;
const travelCue=/旅行|旅游|出游|出门玩|出去玩|出去逛|这趟|那趟|这次(?:出行|行程|去)|那次(?:出行|行程|去)|行程|之行|一趟|去.{1,16}(?:那次|玩|逛)/u;
const spendingCue=/支出|花了|花销|花费|消费|开销|费用|用了多少/u;
const dayConnector=/^(?:\s+|\s*(?:和|跟|与|及|以及|、|,|到|至|~|—|–|-)\s*)$/u;
const rangeConnector=/^\s*(?:到|至|~|—|–|-)\s*$/u;

function explicitPeriod(text,today,previous){
  const datePattern=/\d{4}-\d{2}-\d{2}|(?:(\d{4})\s*年\s*)?(?<!\d)(\d{1,2})\s*月\s*(\d{1,2})(?:\s*[日号]|(?=\s*(?:和|跟|与|及|以及|、|,|到|至|~|—|–|-)\s*\d))|(?<!\d)(\d{1,2})\s*[日号]/gu;
  const matches=[...text.matchAll(datePattern)];
  if(!matches.length)return null;
  if(matches.length>31)return {invalid:true};
  const year=String(Number(today.slice(0,4))-(text.includes('去年')?1:0));
  const days=[];
  const joins=[];
  for(const [i,match] of matches.entries()){
    const gap=i?text.slice(matches[i-1].index+matches[i-1][0].length,match.index):'';
    if(i&&!dayConnector.test(gap))return {invalid:true};
    if(i)joins.push(rangeConnector.test(gap));
    const month=match[2]?[match[1]||year,match[2].padStart(2,'0')].join('-'):
      days.at(-1)?.slice(0,7)||previous?.from?.slice(0,7)||today.slice(0,7);
    const day=match[0].includes('-')?match[0]:month+'-'+(match[3]||match[4]).padStart(2,'0');
    if(!validQuickDay(day)||day<'1900-01-01')return {invalid:true};
    days.push(day);
  }
  if(joins.includes(true)){
    if(days.length!==2||days[0]>days[1])return {invalid:true};
    return {from:days[0],to:days[1],label:days.join(' 至 ')};
  }
  const unique=[...new Set(days)].sort();
  return {from:unique[0],to:unique.at(-1),days:unique,label:unique.join('、')};
}

function containsDay(range,day){
  return Boolean(day&&(range.days?range.days.includes(day):day>=range.from&&day<=range.to));
}

function monthRange(month,label){
  const [year,number]=month.split('-').map(Number);
  const last=new Date(Date.UTC(year,number,0)).toISOString().slice(0,10);
  return {from:month+'-01',to:last,label:label||month};
}
function period(text,at,previous){
  const today=financeDay(at), month=today.slice(0,7), year=Number(today.slice(0,4));
  const dated=explicitPeriod(text,today,previous);
  if(dated)return dated;
  const dateMonth=text.match(/(?<!\d)(?:(\d{4})[-年]\s*)?(\d{1,2}|十[一二]|[一二三四五六七八九十])\s*月/u)||text.match(/\b(\d{4})-(\d{2})\b/u);
  if(dateMonth){
    const number=Number(dateMonth[2])||cnMonths.indexOf(dateMonth[2])+1;
    if(number<1||number>12)return {invalid:true};
    return monthRange(`${dateMonth[1]||year}-${String(number).padStart(2,'0')}`);
  }
  const recentMonths=text.match(/(?:过去|最近|近)\s*(\d{1,2}|[一二两三四五六七八九十])\s*个?月/u);
  if(recentMonths){
    const count=Number(recentMonths[1])||cnMonths.indexOf(recentMonths[1]==='两'?'二':recentMonths[1])+1;
    if(count<1||count>24)return {invalid:true};
    const from=new Date(Date.UTC(year,Number(month.slice(5,7))-count,1)).toISOString().slice(0,10);
    return {from,to:today,label:'近 '+count+' 个自然月'};
  }
  const trailing=text.match(/(?:过去|最近|近)\s*(\d{1,3})\s*天/u);
  if(trailing){
    const days=Number(trailing[1]);
    if(days<1||days>366)return {invalid:true};
    return {from:addFinanceDays(today,1-days),to:today,label:`近 ${days} 天`};
  }
  if(/今天|今日/u.test(text))return {from:today,to:today,label:periodOptions.today};
  if(/昨天|昨日/u.test(text)){const day=addFinanceDays(today,-1);return {from:day,to:day,label:periodOptions.yesterday};}
  const weekend=text.match(/(上(?:个)?|这(?:个)?|本|下(?:个)?)周末/u);
  if(weekend){
    const monday=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7;
    const from=addFinanceDays(today,5-monday+(weekend[1].startsWith('上')?-7:weekend[1].startsWith('下')?7:0));
    return {from,to:addFinanceDays(from,1),label:weekend[0]};
  }
  if(/上周|上星期|这周|本周|这星期|这个星期|本星期|下周|下星期/u.test(text)){
    const monday=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7;
    const last=/上(?:周|星期)/u.test(text),next=/下(?:周|星期)/u.test(text),from=addFinanceDays(today,-monday+(last?-7:next?7:0));
    return {from,to:addFinanceDays(from,6),label:last?'上周':next?'下周':'本周'};
  }
  if(/上(?:个)?月|前一个月/u.test(text))return monthRange(addFinanceDays(month+'-01',-1).slice(0,7),periodOptions.lastMonth);
  if(/下(?:个)?月/u.test(text))return monthRange(addFinanceDays(monthRange(month).to,1).slice(0,7),periodOptions.nextMonth);
  if(/本月|这个月|月内|这月/u.test(text))return monthRange(month,periodOptions.month);
  const namedYear=text.match(/\b(19\d{2}|20\d{2})\s*年/u);
  if(namedYear||/今年|去年|本年|全年/u.test(text)){
    const n=Number(namedYear?.[1])||(text.includes('去年')?year-1:year);
    return {from:n+'-01-01',to:n+'-12-31',label:n+' 年'};
  }
  return null;
}
function queryInfo(text,at,previous){
  const followsTrip=previous?.type==='trip'&&!/余额|净资产|工资|预算|收入|还款|到期|记账/u.test(text)&&
    /^(?:那|只|不算|排除|去掉|哪些|哪[一几]笔|列出|明细|看明细|按|最贵|全部|(?:再)?算上|[0-9])/u.test(text);
  const range=period(text,at,followsTrip?previous.range:null);
  const spending=spendingCue.test(text), income=/收入|赚了|进账|到账/u.test(text);
  const direction=spending===income?'':spending?'expense':'income';
  const tail=text.match(/[“"]([^”"]{1,36})[”"]/u)?.[1]||'';
  const category=categoryNames.find(name=>text.includes(name))||(/吃饭|伙食/u.test(text)?'餐饮':/车费|车票/u.test(text)?'交通':'');
  const amount=text.match(/(?:^|[^-\d])(\d+(?:\.\d{1,2})?)\s*(?:元|块)(?=$|[^\d])/u)?.[1];
  const textLimit=text.match(/(?:最近|近|最后|前)\s*(\d{1,2}|[一二两三四五六七八九十])\s*笔/u)?.[1];
  const limit=Math.min(12, Number(textLimit)||({'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10}[textLimit]||5));
  if((travelCue.test(text)&&(spending||/算一下|复盘|多少钱|明细/u.test(text))||followsTrip)&&!/预算|计划|预计|打算/u.test(text)){
    const exclude=text.match(/(?:排除|去掉|不算|不含)\s*[“"]?([^“”"，,。；;？！?!\s]{1,18})/u)?.[1]?.replace(/这(?:一)?项$|这一笔$|的开销$|的费用$/u,'');
    const mode=/只算.{0,3}关联|只看.{0,3}关联/u.test(text)?'linked':/只算.{0,4}出行相关|只看.{0,4}出行相关/u.test(text)?'clues':
      /全部|算上其他/u.test(text)?'period':followsTrip?previous.mode:'';
    const costType=/只(?:算|看).{0,2}(?:住宿|酒店|民宿)/u.test(text)?'lodging':/只(?:算|看).{0,2}门票/u.test(text)?'tickets':'';
    // A trip name may itself contain a category (e.g. 杭州旅行). Only narrow
    // the trip when the message requests a category, or names a cost within it.
    const tripCategory=categoryNames.find(name=>name==='旅行'?/(?:只看|只算|分类[为是]?|类别[为是]?)旅行|旅行(?:分类|类别)/u.test(text):text.includes(name))||(/吃饭|伙食/u.test(text)?'餐饮':/车费|车票/u.test(text)?'交通':'');
    return {type:'trip',range:range||(followsTrip?previous.range:null),topic:followsTrip?previous.topic:text,
      category:exclude?(followsTrip?previous.category:''):costType?'':tripCategory||(followsTrip&&mode==='period'?'':followsTrip?previous.category:''),
      exclude:exclude|| (followsTrip&&mode!=='period'?previous.exclude:''),
      mode,costType:costType||(followsTrip&&mode!=='period'&&!category?previous.costType:''),
      limit:/明细|列出|哪几笔/u.test(text)?12:limit,largest:/最贵|最大|最高/u.test(text),
    };
  }
  const isFollow=previous&&(/^(?:那|再看|换成|查一下|看看|还有|然后|和)[，, ]?/u.test(text)||range&&/^(?:本|这|上|下|去|今|\d)/u.test(text));
  let type='';
  if(settlement.test(text)&&!direction&&queryCue.test(text))type='plans';
  else if(/预算/u.test(text)&&!/(设|调整|增加|改).*预算/u.test(text))type='budget';
  else if(/净资产|总资产|余额|存款|还有多少钱|卡还剩|还欠/u.test(text)&&!direction)type='balance';
  else if(/明细|哪几笔|最近.*笔|(?:找|查).*(?:流水|记录)|流水|哪些(?:支出|消费|收入)/u.test(text))type='transactions';
  else if(/多少钱|多少|收支|花销|开销|都花在|汇总|统计/u.test(text)&&(direction||category||range||previous))type='flow';
  else if(isFollow&&range)type=previous.type;
  const rest=text.replace(/.*?(?:查找|查一下|看看|找出|查|找)\s*/u,'').replace(/^(?:最近|最后|近)(?:\s*\d+\s*笔)?/u,'').replace(/(?:最近|这周|本周|上周|这月|本月|这个月|上个月|上月|今年|去年|\d{4}-\d{2}|\d{1,2}月|的|相关|消费|支付|交易|收支|流水|记录|明细|有哪几笔|有哪些|收入|支出|\d+(?:\.\d+)?\s*(?:元|块)|[。?？\s])/gu,'').trim();
  const subject=type==='flow'&&direction&&!category?text.split(/(?:花了|花费|支出|赚了|收入)(?:多少|了多少|总计|合计)/u)[0]
    .replace(/这个月|上个月|下个月|本月|这月|上月|最近|今年|去年|本年|本周|上周|这周|这几天|今天|昨天|\d{4}-\d{2}|\d{1,2}月|看下|帮我|请|我|一共|总共|咱们|[，,\s]/gu,'').trim():'';
  const candidate=type==='transactions'?rest.replace(/\d{1,2}\s*[日号]|(?:以及|和|到|至|跟|按日期|我|帮我|看看|列出)|[、，,]/gu,''):!range?.days&&subject!==text?subject:'';
  const keyword=tail||(!category&&candidate.length>=2&&candidate.length<=28?candidate:'');
  const planTypes=[/还款|要还/u.test(text)&&'repayment',/续费|会员/u.test(text)&&'membership',/权益|福利/u.test(text)&&'benefit',/账单日/u.test(text)&&'statement'].filter(Boolean);
  if(type&&isFollow)return {...previous,type,range:range||previous.range,direction:direction||previous.direction,category:category||previous.category,keyword:keyword||previous.keyword,topic:type==='balance'&&range?previous.topic:text,planTypes:planTypes.length?planTypes:previous.planTypes};
  return {type,range,direction,category,keyword,amount:amount===undefined?null:Number(amount),limit,topic:text,planTypes};
}

function answer(title,metrics,rows,source,note='',extra={}){
  const parts=[title,...metrics.map(row=>row.label+' '+row.value),
    ...(extra.breakdowns||[]).map(group=>group.label+' '+group.rows.map(row=>row.label+' '+row.value).join('、')),
    ...rows.slice(0,5).map(row=>[row.date,row.title,row.detail,row.value].filter(Boolean).join(' · ')),note];
  return {ok:true,status:'answered',title,metrics,rows,source,note,text:parts.filter(Boolean).join('\n'),...extra};
}
const suggest=(text,status='clarification')=>({ok:true,status,text});
const metric=(label,amount)=>({label,value:format(amount)});
const defaultRange=(today,type)=>type==='transactions'
  ?{from:addFinanceDays(today,-29),to:today,label:'近 30 天'}:monthRange(today.slice(0,7),'本月');
const summarySource=(range,view='logs',label='查看收支流水')=>({view,label,month:range.from.slice(0,7)===range.to.slice(0,7)?range.from.slice(0,7):''});
const logRangeSource=(range)=>({view:'logs',label:'查看所选日期的全部流水',from:range.from,to:range.to,days:range.days});

const travelCostClues={
  transport:/车票|火车|高铁|机票|航班|航空|地铁|打车|滴滴|过路费|高速费|租车|网约车/u,
  lodging:/酒店|宾馆|住宿|民宿|客栈|青旅/u,
  tickets:/门票|景区|乐园|游船|缆车|索道/u,
};
const logDescription=row=>[row.title,row.counterparty,row.memo,row.category,row.transactionCategory,...(row.tags||[])].filter(Boolean).join(' ').normalize('NFKC').toLowerCase();

function reportedTrip(state,query,today){
  const trips=(state.trips||[]).filter(trip=>trip.status!=='cancelled');
  const named=trips.filter(trip=>[trip.title,trip.destination].some(label=>normalize(label).length>=2&&query.topic.includes(normalize(label))));
  const requested=query.range;
  const covering=(requested?trips.filter(trip=>trip.startDate&&trip.startDate<=requested.from&&(trip.endDate||trip.startDate)>=requested.to):[]);
  const matches=named.length?(named.length>1&&covering.some(trip=>named.includes(trip))?named.filter(trip=>covering.includes(trip)):named):covering;
  if(matches.length>1)return suggest('找到多个可能的行程，请补充行程名或出发日期。'+matches.slice(0,5).map(trip=>trip.title).join('、'));
  const [trip]=matches;
  if(!requested&&!trip?.startDate)return suggest('请告诉我出行日期，或指定旅行档案里的行程名称。比如「11 月 21 号和 22 号出去玩了，帮我算一下这趟开销」。');
  if(query.mode==='linked'&&!trip)return suggest('所选日期没有匹配到旅行档案。可以告诉我行程名称，也可以按日期看已记账开销。');
  const range=requested||{from:trip.startDate,to:trip.endDate||trip.startDate,label:[trip.startDate,trip.endDate].filter(Boolean).join(' 至 ')};
  if(range.from>today&&(!trip||requested&&query.mode!=='linked'))return suggest('这段日期还没到。可以提供行程名称来查已关联的预付流水。');
  if(range.to>addFinanceDays(range.from,366))return suggest('请指定一年以内的出行日期。');

  const byId=new Map(state.logs.map(row=>[row.id,row]));
  const categories=row=>row.transactionCategory||row.category;
  const rows=state.logs.flatMap(row=>{
    const day=financeDay(row.occurredAt);
    const value=logDisplayAmount(state,row);
    if(!day||day>today||value===null||value===0||(value>0&&row.kind!=='purchaseRefund'))return [];
    const origin=row.kind==='purchaseRefund'?byId.get(row.refundOfID)||row:row;
    const description=logDescription(origin);
    if(query.category&&categories(origin)!==query.category||query.exclude&&description.includes(query.exclude)||
       query.costType&&!travelCostClues[query.costType].test(description))return [];
    const hint=categories(origin)==='交通'||Object.values(travelCostClues).some(pattern=>pattern.test(description));
    return [{row,day,value,linked:Boolean(trip&&origin.tripID===trip.id),hint}];
  });
  const dated=rows.filter(entry=>containsDay(range,entry.day));
  const linked=rows.filter(entry=>entry.linked);
  const clues=dated.filter(entry=>entry.hint);
  const mode=query.mode||(!requested&&trip&&linked.length?'linked':'period');
  const selected=mode==='linked'?linked:mode==='clues'?clues:dated;
  const summarize=items=>summarizeLogs(state,items.map(entry=>entry.row));
  const summary=summarize(selected);
  const metrics=[metric(mode==='linked'?'已关联行程净支出':mode==='clues'?'出行线索净支出':'所选日期净支出',summary.expense)];
  if(mode==='period'&&trip&&linked.length)metrics.push(metric('已关联行程净支出',summarize(linked).expense));
  if(mode==='period'&&!linked.length&&clues.length)metrics.push(metric('交通、住宿与门票线索',summarize(clues).expense));
  if(summary.refunded)metrics.push(metric('已扣除退款',summary.refunded));
  metrics.push({label:'支出及退款流水',value:selected.length+' 笔'});

  const days=new Map((mode==='linked'?[]:range.days||[range.from,range.to]).map(day=>[day,[]]));
  for(const entry of selected){
    if(!days.has(entry.day))days.set(entry.day,[]);
    days.get(entry.day).push(entry);
  }
  const byDay=[...days].sort(([a],[b])=>a.localeCompare(b)).map(([day,entries])=>metric(day,summarize(entries).expense));
  const breakdowns=[{label:'按日净支出',rows:byDay.slice(0,12)},{label:'按分类净支出',rows:summary.categories.slice(0,10).map(row=>metric(row.label,row.value))}].filter(group=>group.rows.length);
  const sorted=(query.largest?selected.filter(entry=>entry.value<0):[...selected])
    .sort((a,b)=>query.largest?a.value-b.value:b.day.localeCompare(a.day)||Date.parse(b.row.occurredAt)-Date.parse(a.row.occurredAt));
  const details=sorted.slice(0,query.largest?1:query.limit).map(({row,day,value,linked,hint})=>({id:row.id,title:row.title,date:day,
    detail:[row.kind==='purchaseRefund'?'退款':categories(row),linked?'已关联行程':hint?'出行线索':''].filter(Boolean).join(' · '),value:format(value)}));
  const desc=mode==='linked'?'已关联消费含预订和返程后退款，按整趟行程归集。':
    linked.length?'日历日期小计与行程关联小计可能重叠。已关联金额含日期外的预订与退款。':
      '账本没有确认归属的流水。日期合计可能含日常消费；交通、住宿和门票仅作核对线索。';
  return answer((trip?.title||'出行开销')+' · '+range.label,metrics,details,
    mode==='linked'?{view:'travel',label:'查看旅行档案'}:logRangeSource(range),
    desc+' 转账和信用卡还款不计消费，金额按账本汇率折合人民币。',
    {breakdowns,detailLabel:query.largest?'金额最大的支出':details.length<selected.length?`流水明细 · 显示 ${details.length} / ${selected.length} 笔`:'流水明细',
      followUps:query.mode==='period'||!trip?['只算交通','哪一笔金额最大？','列出明细']:['只算已关联','只算交通','列出明细']});
}

function reportedAccounts(state,query,today){
  const input=query.topic;
  const direct=state.accounts.filter(row=>normalize(row.name).length>=2&&input.includes(normalize(row.name))).sort((a,b)=>b.name.length-a.name.length);
  const topic=input.replace(/(?:上个月|上月|本月|这个月|昨天|截至|现在|目前|\d{4}-\d{2}(?:-\d{2})?)/gu,'')
    .replace(/^(?:帮我|麻烦|请)?(?:查一下|看看|查|告诉我|我的|我在)?\s*/u,'')
    .replace(/(?:账户)?(?:的)?(?:余额|还有多少钱|有多少钱|还欠多少|里有多少|有多少).*$/u,'').replace(noteSuffix,'').trim();
  const matches=direct.length?direct.filter(row=>row.name.length===direct[0].name.length):state.accounts.filter(row=>topic&&matchesQuickAccount(row,topic));
  if(matches.length>1)return suggest('匹配到多个账户，请带上账户全名，比如「招行储蓄卡余额」。');
  const day=query.range?.to&&query.range.to<today?query.range.to:today;
  const reference=day===today?null:new Date(day+'T23:59:59.999+08:00');
  if(matches.length===1){
    const [account]=matches;
    const raw=account.currency||'CNY';
    const currency=({人民币:'CNY',美元:'USD',港币:'HKD',欧元:'EUR',日元:'JPY',英镑:'GBP'})[raw]||raw;
    const balance=reference?currentBalanceAt(state,account.id,reference):currentBalance(state,account.id);
    return answer(account.name,[{label:['creditCard','liability'].includes(account.kind)?'账面负债':'账面余额',value:format(balance,currency)}],[],{view:'assets',label:'查看账户明细',tab:'accounts'},day+' · 以 ERP 已登记流水为准');
  }
  if(topic&&!/^(?:我的|我|所有|全部|现在|目前|今日|今天|账户|存款|总资产|净资产|账面|账本|总)$/u.test(topic)&&!/净资产|总资产|总余额|账户余额|全部账户/u.test(input))return suggest('没找到这个账户。可以用账本里的账户全名，或者问「我的净资产」。');
  const total=totals(state,reference);
  return answer('账本资产概况',[metric('可动用资金',total.liquidAssets),metric('总负债',total.totalLiabilities),metric('净资产',total.trueNetWorth)],[],{view:'dashboard',label:'查看财务总览'},day+' · 折算人民币');
}

function queryLedger(state,query,at){
  const today=financeDay(at);
  const range=query.range||defaultRange(today,query.type);
  if(range.invalid)return suggest('请给出有效的时间范围，例如「上个月」或「2026-11-01 到 2026-11-30」。');
  if(query.type==='trip')return reportedTrip(state,query,today);
  if(query.type==='balance')return reportedAccounts(state,query,today);
  if(query.type==='budget'){
    if(range.days&&range.days.length!==1)return suggest('可以按月份查询预算，例如「上月预算还剩多少」。');
    if(range.from.slice(0,7)!==range.to.slice(0,7))return suggest('可以按月份查询预算，例如「上月预算还剩多少」。');
    const month=range.from.slice(0,7),plan=monthlyBudgetPlan(state,month,null,{financeTime:true});
    const source={view:'budget',month,label:'查看月度预算'};
    if(!plan.exists)return answer(month+' 预算',[],[],source,'账本尚未设置这月预算。');
    return answer(month+' 预算',[metric('计划收入',plan.income),metric('已发生支出',plan.spent),metric('计划收入减已花金额',plan.balance)],
      plan.items.filter(item=>item.id!=='savings').map(item=>({title:item.label,detail:'预算 '+format(item.amount),value:'剩余 '+format(item.remaining)})),source,'支出归属和预算页面一致。');
  }
  if(query.type==='plans'){
    const from=query.range?range.from:today,to=query.range?range.to:addFinanceDays(today,29);
    if(to>addFinanceDays(from,366))return suggest('待办支持一年以内的时间范围。');
    const rows=attentionEvents(state,{from,to,reference:new Date(at)}).filter(row=>
      (!query.range||containsDay(range,row.day))&&
      (query.planTypes.length?query.planTypes:['repayment','membership','benefit','recurringExpense','recurringIncome','insurance','annualFee']).includes(row.eventType));
    return answer((query.range?range.label:'接下来 30 天')+'财务待办',[{label:'已登记事项',value:rows.length+' 项'}],rows.slice(0,query.limit).map(row=>({date:row.day,title:row.title,detail:ATTENTION_TYPES[row.eventType],value:row.amount==null?'':format(row.amount)})),{view:'notifications',label:'查看待办与提醒'},'按已有档案计算，计划金额以实际出账为准。');
  }
  const source=range.days?logRangeSource(range):summarySource(range);
  let logs=state.logs.filter(row=>{
    const day=financeDay(row.occurredAt);
    return containsDay(range,day)&&(!query.category||(row.transactionCategory||row.category)===query.category)
      &&(!query.keyword||[row.title,row.counterparty,row.category,row.memo].some(value=>normalize(value).includes(query.keyword)))
      &&(query.amount===null||query.amount===undefined||Math.abs(logDisplayAmount(state,row)||0)===query.amount);
  });
  if(query.direction)logs=logs.filter(row=>query.direction==='expense'?logDisplayAmount(state,row)<0||row.kind==='purchaseRefund':logDisplayAmount(state,row)>0&&row.kind!=='purchaseRefund');
  const titlePrefix=range.label+(query.category||query.keyword?' · '+(query.category||query.keyword):'');
  const rows=[...logs].sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt)).slice(0,query.limit).map(row=>{
    const amount=logDisplayAmount(state,row);
    return {id:row.id,title:row.title,date:financeDay(row.occurredAt),detail:row.category||'',value:amount==null?'内部变动':format(amount)};
  });
  if(query.type==='transactions')return answer(titlePrefix+'流水',[{label:'匹配记录',value:logs.length+' 笔'}],rows,source,logs.length?'按日期倒序展示。':'所选范围内没有匹配的流水。');
  const stats=summarizeLogs(state,logs);
  const metrics=query.direction==='expense'?[metric('净支出',stats.expense)]:query.direction==='income'?[metric('收入',stats.income)]
    :[metric('收入',stats.income),metric('净支出',stats.expense),metric('结余',stats.net)];
  const summaryRows=query.direction==='expense'?stats.categories.slice(0,query.limit).map(({label:title,value})=>({title,value:format(value)})):[];
  return answer(titlePrefix+(query.direction==='expense'?'支出':query.direction==='income'?'收入':'收支'),metrics,summaryRows,source,
    (logs.length?'以已登记流水汇总，转账和信用卡还款不计消费。':'所选范围内暂无符合条件的流水。')+' · '+range.label);
}

const routingSchema={type:'object',additionalProperties:false,required:['intent','keyword','direction'],
  properties:{intent:{enum:types},keyword:{type:'string'},direction:{enum:['expense','income','any']}}};
const routingInstructions='为个人财务助手判定用户意图。flow=统计已记账的收支，balance=查账户余额或资产，transactions=找明细，budget=查询月度预算，plans=查续费和还款等安排，trip=按出行日期或行程名称复盘旅行花费，capture=用户明确在报告已发生的一笔收支，help=闲聊、计划、投资建议、模糊或未支持的请求。keyword 只逐字摘录消息里的具体账户或要过滤的交易关键词，未提及时写空。不要回答问题或计算，只输出结构化结果。';

async function routeWithModel(client,text){
  if(!client)return null;
  try{return await client.run({stage:'route',system:routingInstructions,text,schema:routingSchema,timeout:13000,tokens:180,context:1536});}
  catch{return null;}
}

const help='可以问「11 月 21 和 22 日出去玩花了多少」「本月花了多少」「招行储蓄卡余额」「下周有哪些还款」，也可以说「昨天从微信零钱付了 35 元午饭」。';
const seemsRecord=text=>!nonRecord.test(text)&&/\d/u.test(text)&&(isUtilityPayment(text)||isWalletFunding(text)||
  /记一笔|记账|帮我记|花了|支付|付款|付了|扣了|收了|收到|到账|报销|入账|买了|买入|购入|开通了|续费了|订阅了|续订了|已续费|消费(?:了)?\s*[¥\d]/u.test(text)||
  /^(?:(?:今天|昨天|前天)\s*)?(?:早餐|午饭|午餐|晚饭|晚餐|买菜|咖啡|奶茶|打车|地铁|房租|工资|支出|收入)\s*[:：]?\s*\d/u.test(text));
const reportRequest=text=>(seemsRecord(text)||!nonRecord.test(text)&&(isInstallmentReport(text)||isInstallmentPurchase(text)))&&!/查|多少|有没有|哪些|哪几|明细|统计|汇总|流水|几笔|帮我算|算一下|复盘/u.test(text);

function formatCapture(result){
  const p=result.preview;
  const visit=result.workflow;
  if(visit){
    const pass=visit.receipt?('已核销 '+visit.pass+' '+visit.count+' 次，剩 '+visit.receipt.remaining+' 次。')
      :result.status==='cancelled'?'已取消次卡核销。':'待核销 '+visit.pass+' '+visit.count+' 次。';
    const cost=p?.kind==='expense'?p.title+' '+format(p.amount)+' · 关联「'+visit.hobby+'」':'';
    const payment=!cost?'':result.status==='recorded'?'已记支出 '+cost+' · '+p.account:result.status==='cancelled'?'已取消待登记的支出。'
      :result.requiresAccount?'待登记 '+cost+'。请回复「确认用 账户名」补充实际付款账户。'
        : '待登记 '+cost+' · '+p.account+'。';
    return {...result,text:[pass,payment].filter(Boolean).join('\n')};
  }
  if(result.status==='needs_input')return {...result,text:result.error};
  if(result.status==='cancelled')return {...result,text:'这笔待确认记录已取消。'};
  const merchant=p?.merchant&&!p.title?.includes(p.merchant)?p.merchant:'';
  const detail=p?[[merchant,p.title,format(p.amount)].filter(Boolean).join(' · '),[p.date,p.mealCharge?'充值 · 不计消费':p.kind==='income'?'收入':'支出',p.category,p.account].filter(Boolean).join(' · ')].join('\n'):'';
  const headline=result.status==='recorded'?(result.duplicate?'这条消息已经处理过。':'已记到账本。'):
    result.reason==='cardUnmatched'?`已识别商品和金额。卡片尾号 ${p.cardRef.suffix} 尚未匹配，请在财务助手或消息日志中选择实际卡片。`:
    result.reason==='installmentExisting'?'账本中已有对应消费。确认后为原流水补充分期。':
    result.reason==='installmentUnlinked'?'未找到对应的周期分期。若这是单独一笔分期支出，请核对后确认。':
    result.requiresAccount?(p.kind==='income'?'请选择收款账户。':'请选择付款账户。'):result.accountUpdated?'已更新付款账户，请确认后入账。':'已生成草稿，确认后入账。';
  const amounts=cardInstallmentAmounts(p?.amount,p?.cardInstallmentTerms);
  const installment=amounts.length?`${result.status==='recorded'?'已登记':'待登记'} ${amounts.length} 期 · 预计每期本金 ${format(amounts[0])}${amounts.at(-1)!==amounts[0]?`–${format(amounts.at(-1))}`:''}`:'';
  const linked=p?.purchase;
  const profile=linked?.status==='review'?'找到多个候选档案，待核对。':linked?.kind==='possession'?'已关联实物档案。':
    linked?.kind==='membership'?`已登记会员${linked.validUntil?` · ${linked.estimated?'预计':'有效'}至 ${linked.validUntil}`:''}。`:'';
  return {...result,text:[headline,detail,installment,profile].filter(Boolean).join('\n')};
}

export class FinanceAssistant {
  constructor({capture,models}){
    this.capture=capture;
    this.models=models;
    this.context=new Map();
    this.receipts=new ReceiptTurns();
    this.analysis=new AssistantAnalysis(models);
  }

  isCapture(value){const text=normalize(value);if(/提醒|记得|别忘|待办|安排|帮我(?:加|建|列)/u.test(text))return false;return Boolean(priceReply(text))||/^(?:确认|取消)/u.test(text)||reportRequest(text)||hobbyVisitRequested(text)||(!nonRecord.test(text)&&!queryCue.test(text)&&Boolean(simplePurchase(value,new Date().toISOString())?.ok));}

  handle(input,actor,store,reauthorize){
    return modelOperation(actor,input,()=>this.handleMessage(input,actor,store,reauthorize));
  }

  async handleMessage(input,actor,store,reauthorize){
    assertChatActor(input,actor);
    if(!validMessageTime(input.messageAt,Date.now()))fail('请输入有效的平台消息时间');
    if(typeof input.text!=='string')fail('请输入文字消息');
    const text=normalize(input.text).replace(/\s+/gu,' ');
    if(!text||text.length>360)return suggest('请发送一条不超过 360 字的文字。');
    const key=JSON.stringify([actor.userID,actor.channel,actor.id,actor.senderId,input.conversationId]);
    const now=Date.now();
    const current=this.context.get(key);
    const prior=current?.expires>now?current.query:null;
    const canContinue=actor.accountMode==='auto'&&actor.scope!=='chat-read';
    const turn=canContinue?this.receipts.take(key,input,now):null;
    const remember=(result,source=input)=>{
      if(canContinue){
        if(result.status==='needs_input'&&result.field==='amount'&&result.item)
          this.receipts.keep(key,source,{item:result.item,original:result.stem||source.text,payment:result.payment},now);
        if(result.preview&&['recorded','pending_confirmation'].includes(result.status))
          this.receipts.keep(key,input,{id:result.confirmationId||result.id,requiresAccount:result.requiresAccount},now);
      }
      return formatCapture(result);
    };
    const record=async(source=input)=>{
      if(actor.scope==='chat-read')return suggest('此渠道仅授权查账。','permission_required');
      return remember(await this.capture.handle({...source,text:source.text.trim(),action:actor.accountMode==='auto'?'capture':'preview'},actor,store,reauthorize),source);
    };
    const price=canContinue&&priceReply(text);
    if(price){
      if(turn?.original){
        const base=turn.original.trim().replace(/[,，。!！\s]+$/gu,'');
        if(turn.payment&&price.source&&turn.payment!==price.source)
          return suggest('两条消息里提到的账户不同。请把商品、实付金额和实际账户写在一起，尚未入账。','needs_input');
        const paid='，实付'+price.amount+'元';
        const source=turn.payment||price.source;
        const merged=base+paid+(source?'，用'+source:'');
        return record({...input,messageAt:turn.at,text:merged});
      }
      if(turn?.id){
        const priorReceipt=receiptForTurn(await store.load(),actor,input,turn.id);
        if(priorReceipt){
          if(priorReceipt.preview.amount!==price.amount){
            this.receipts.keep(key,input,turn,now);
            return suggest('上一笔「'+priorReceipt.preview.title+'」是 '+format(priorReceipt.preview.amount)+'。金额不同，未改账。请确认是另一笔，或取消原草稿后重发。','needs_input');
          }
          if(!price.source||!priorReceipt.requiresAccount||actor.channel!=='dingtalk')return remember(priorReceipt);
        }else return suggest('上一笔状态有变化，请在原卡片核对，没有新增流水。','needs_input');
      }
      if(!turn?.requiresAccount||!price.source||actor.channel!=='dingtalk'){
        this.receipts.keep(key,input,{price},now);
        return suggest('收到 '+format(price.amount)+'。买了什么？直接回复「买了咖啡」这样的用途即可。','needs_input');
      }
    }
    if(turn?.price&&!nonRecord.test(text)){
      const item=simplePurchase(input.text,input.messageAt);
      if(item?.item&&(!item.payment||!turn.price.source||item.payment===turn.price.source)){
        const source=item.payment||turn.price.source;
        // A bare amount is not permission to charge an account. Require a review
        // if the payer was supplied before the purpose.
        const merged=item.stem+'，实付'+turn.price.amount+'元'+(source?'，用'+source:'');
        return remember(await this.capture.handle({...input,text:merged,messageAt:turn.at,action:'preview'},actor,store,reauthorize));
      }
    }
    if(turn?.price&&/^(?:取消|算了|不记了|不用了|取消这笔)[。!！]?$/u.test(text))return suggest('已取消，没有新增流水。','cancelled');
    if(turn?.original&&/^(?:取消|算了|不记了|不用了|取消这笔)[。!！]?$/u.test(text))
      return suggest('已取消「'+turn.item+'」，没有新增流水。','cancelled');
    const payment=price?.source||text;
    const followup=await dingTalkFollowup(payment,actor,input,store,turn,reportRequest(payment));
    if(followup?.message)return suggest(followup.message,'needs_input');
    if(followup?.action==='reschedule'){
      await reauthorize?.();
      try{
        const result=await reviewChat(store,{action:'reschedule',id:followup.confirmationId,date:followup.date,token:actor,conversationId:input.conversationId});
        if(result.status==='cancelled')return suggest('次卡核销日期已更正为 '+followup.date+'。剩余次数不变，费用仍为已取消。','answered');
        const reply=remember(result);
        return {...reply,text:'已更新至 '+followup.date+'，未新增流水。'+'\n'+reply.text};
      }catch(error){
        if(![409,422].includes(error.statusCode))throw error;
        return suggest(error.message,'needs_input');
      }
    }
    if(followup){
      try{return remember(await this.capture.handle({...input,...followup},actor,store,reauthorize));}
      catch(error){
        if(![404,409,410,422].includes(error.statusCode))throw error;
        if(error.statusCode!==422)return suggest(error.message,'needs_input');
        return suggest(error.message+'。可回复「确认用 账户名」，或回复「确认 编号 账户名」指定草稿。','needs_input');
      }
    }
    const ack=text.match(/^(确认(?:入账)?|取消(?:这笔)?)(?:\s*[，,，:]?\s*(?:用|账户)?\s*(.{1,60}))?$/u);
    if(ack&&typeof input.confirmationId==='string'){
      if(actor.scope==='chat-read')return suggest('此渠道仅授权查账。');
      return formatCapture(await this.capture.handle({...input,action:ack[1].startsWith('取消')?'cancel':'confirm',accountName:ack[2]},actor,store,reauthorize));
    }
    if(canContinue&&!nonRecord.test(text)&&!reportRequest(text)&&!queryCue.test(text.replace(/(?:微信|支付宝)余额(?:宝)?|余额宝/gu,''))){
      const simple=simplePurchase(input.text,input.messageAt);
      if(simple?.item||simple?.ok)return record();
    }
    const workspace=actor.channel==='web'?workspaceInquiry(text,{view:input.contextView,tab:input.contextTab,
      previous:current?.expires>now&&current.workspaceScope===actor.analysisScope?current.workspace:undefined}):null;
    if(workspace?.navigation)return workspace.navigation;
    if(/(?:饭卡|餐卡)/u.test(text)&&/\d/u.test(text)&&!/查|多少|明细|统计|汇总|余额|流水|几笔|算一下|[?？]/u.test(text))return record();
    if(reportRequest(text)||(['web','dingtalk'].includes(actor.channel)&&hobbyVisitRequested(text)))return record();
    if(actor.channel==='web'){
      if(workspace){
        if(workspace.types){
          for(const [id,record] of this.context)if(record.expires<=now)this.context.delete(id);
          if(this.context.size>=1000)this.context.delete(this.context.keys().next().value);
          this.context.set(key,{workspace:workspace.types.map(type=>type.key),workspaceScope:actor.analysisScope,expires:now+30*60_000});
        }
        return workspaceAnswer(await store.load(),workspace,text,input.messageAt);
      }
    }

    let query=queryInfo(text,input.messageAt,prior);
    let routedBy='rules';
    if(!query.type){
      const {value:parsed}=await this.models.tryModels(actor.userID,client=>routeWithModel(client,text),answer=>
        Boolean(answer&&types.includes(answer.intent)&&(!answer.keyword||text.includes(normalize(answer.keyword)))
          &&(answer.intent!=='help'||!queryCue.test(text))));
      if(parsed?.intent==='capture'&&!queryCue.test(text)&&!nonRecord.test(text)&&/\d/u.test(text))return record();
      if(parsed&&types.includes(parsed.intent)&&!['help','capture'].includes(parsed.intent)){
        const keyword=typeof parsed.keyword==='string'?normalize(parsed.keyword):'';
        if(keyword&&!text.includes(keyword))return suggest('请明确你要查询的账户或流水关键词。');
        routedBy='ai';
        query={...query,type:parsed.intent,...(keyword&&['transactions','flow'].includes(parsed.intent)?{keyword}:{}),
          direction:query.direction||(['expense','income'].includes(parsed.direction)?parsed.direction:'')};
      }
    }
    if(query.type){
      if(!actor.assistantRead)return suggest('此机器人令牌只授权记账。可在设置里为新令牌开启查询权限。','permission_required');
      const result=queryLedger(await store.load(),query,input.messageAt);
      if(result.status==='answered'){
        for(const [id,record] of this.context)if(record.expires<=now)this.context.delete(id);
        if(this.context.size>=1000)this.context.delete(this.context.keys().next().value);
        this.context.set(key,{query,expires:now+30*60_000});
        return this.analysis.attach(result,actor,query,routedBy);
      }
      return result;
    }

    const expandedHelp=actor.channel==='web'?help+' 也可以查「有哪些旅行计划」「我正在读哪些书」「未来 30 天有哪些证件到期」，或者说「打开规则整理」。':help;
    return suggest(ack?'请从待确认的那笔消息进入确认，方便确定你在操作哪一笔。':expandedHelp,'help');
  }
}
