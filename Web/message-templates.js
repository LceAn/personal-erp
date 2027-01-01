import {comparePayday} from './payday.js?v=20270101.12';
// Structured message content is shared by the settings preview and dispatchers.
// Template values are plain text. No evaluation or recursive interpolation.
import {financeDay} from './recurrence.js?v=20270101.12';
import {REMINDER_TYPES} from './reminder-options.js?v=20270101.12';

export const templateGroups=[
  ['工资与收支',['payday','income','recurringIncome','recurringExpense','budget']],
  ['账单与还款',['repayment','loanRepayment','statement','annualFee']],
  ['自己记的',['task']],
  ['订阅与保障',['membership','phoneBill','hobbyCard','benefit','insurance','policyExpiry','warranty']],
  ['生活与档案',['travel','document','medication','profile']],
  ['合并简报',['month','week','digest']],
];
const definitions={
  payday:['💰','发薪日提醒','{核对提示}'],
  income:['💵','收入已记账','{说明}'],
  recurringIncome:['💵','固定收入待核对','请核对收款账户，到账后关联本期记录。'],
  recurringExpense:['🧾','固定支出提醒','请核对扣款账户余额和本期账单。'],
  repayment:['💳','信用卡还款提醒','请核对账单和还款状态，已还款可在账本中关联记录。'],
  loanRepayment:['🏠','贷款还款提醒','请确保扣款账户余额充足，并核对银行扣款记录。'],
  statement:['🧾','信用卡出账提醒','请查看本期账单，确认应还金额和最后还款日。'],
  annualFee:['💳','信用卡年费核对','{说明}'],
  phoneBill:['📱','通信缴费提醒','{说明}'],
  membership:['🔔','会员续费提醒','{说明}'],
  hobbyCard:['🎟️','兴趣卡券到期','{说明}'],
  benefit:['🎫','权益提醒','{说明}'],
  insurance:['🛡️','保费缴纳提醒','请核对本期实际保费，缴费与保障到期分别处理。'],
  policyExpiry:['🛡️','保障到期提醒','{说明}'],
  task:['✅','今天要做的事','做完了记得回来勾掉。'],
  warranty:['📦','保修即将到期','请检查设备状况，留好购买凭证。'],
  travel:['🚄','出行准备','{说明}'],
  document:['📄','证件到期提醒','请检查有效期，按需提前办理换证。'],
  medication:['💊','药品有效期提醒','{说明}'],
  budget:['📊','预算预警','{说明}'],
  profile:['📋','资料待核对','{说明}'],
  month:['🗓️','本月事项','本条共 {数量} 项'],
  week:['🗓️','本周事项','本条共 {数量} 项'],
  digest:['📋','待办简报','本条共 {数量} 项'],
};
export const templates=Object.fromEntries(Object.entries(definitions).map(([type,[icon,title,body]])=>[type,{
  icon,title,body,label:({payday:'发薪日提醒',month:'月初简报',week:'周初简报',digest:'多项提醒'})[type]||REMINDER_TYPES[type],
  variables:['month','week','digest'].includes(type)?['数量']:type==='payday'?['日期','星期','到卡金额','税前工资','个税','个人社保','个人公积金','个人五险一金','核对提示']:['事项','日期','星期',...(['income','recurringIncome','recurringExpense','repayment','loanRepayment','membership','phoneBill','insurance'].includes(type)?['金额']:[]),'说明']
}]));
export function validateTemplateChanges(input){
  const fail=text=>{throw Object.assign(Error(text),{statusCode:422});};
  if(!input||typeof input!=='object'||Array.isArray(input))fail('消息模板格式错误');
  const output={};
  for(const [type,row] of Object.entries(input)){
    if(!Object.hasOwn(templates,type))fail('未知提醒类型');
    if(row===null){output[type]=null;continue;}
    if(typeof row!=='object'||typeof row.title!=='string'||typeof row.body!=='string')fail('请填写标题和正文');
    const title=row.title.trim(),body=row.body.trim().replace(/\r\n?/g,'\n');
    if(!title||title.length>36||/[\r\n{}]/.test(title))fail('标题限 1 至 36 字，不能换行或插入变量');
    if(!body||body.length>220||body.split('\n').length>6)fail('正文限 1 至 220 字，最多 6 行');
    if(/[\u0000-\u0009\u000b-\u001f\u007f]/.test(title+body))fail('请移除控制字符');
    const rest=body.replace(/\{([^{}]+)\}/g,(_,key)=>{
      if(!templates[type].variables.includes(key))fail('不支持变量「'+key+'」');
      return '';
    });
    if(/[{}]/.test(rest))fail('请检查变量两侧的花括号');
    output[type]={title,body};
  }
  return output;
}
export function applyTemplateChanges(current,patch){
  const next={...current};
  for(const [key,value] of Object.entries(validateTemplateChanges(patch))){
    if(value===null)delete next[key];else next[key]=value;
  }
  return next;
}
export function templateFor(type,saved={}){
  const base=templates[type]||templates.profile;
  if(!saved?.[type])return base;
  try{return {...base,...validateTemplateChanges({[type]:saved[type]})[type]};}catch{return base;}
}
const clean=value=>String(value??'').replace(/[\r\n\t]+/g,' ').trim();
const bytes=new TextEncoder();
function limited(value,max){
  const text=String(value||'');
  if(bytes.encode(text).length<=max)return text;
  const cut=bytes.encode(text).slice(0,max-3);
  return new TextDecoder().decode(cut).replace(/�$/,'')+'…';
}
const money=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
const md=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])).replace(/[\\`*_{}[\]#!|~]/g,'\\$&').replace(/^([+>-]|\d+\.) /gm,'\\$1 ');
function paydayContent(config,p,date,values){
  const fmt=n=>Number.isFinite(n)?money.format(n):'待补充';
  const fields=[];
  let hint='请对照工资卡入账短信，金额不符时核对本月工资单。';
  if(p&&!p.hasDetails){
    fields.push(['状态','到账待核对']);
    if(date)fields.push(['发薪日',date]);
    hint='缺少当月工资单或稳定的薪资记录，暂无法测算。请在月度薪税补充工资单。';
  }else if(p){
    const hasNet=p.net!=null;
    if(hasNet)fields.push([p.actual?'工资单实发':'预计到卡',fmt(p.net)]);
    if(p.cash!=null)fields.push(['账本工资',fmt(p.cash)+(hasNet?' · '+comparePayday(p.cash,p.net):'')]);
    if(!hasNet&&p.cash==null)fields.push(['到卡金额','资料不足，暂无法测算']);
    if(date)fields.push(['发薪日',date]);
    fields.push(['税前应发',fmt(p.gross)],[p.taxLabel,fmt(p.tax)],['个人五险一金',fmt(p.personal)],
      ['个人社保',fmt(p.social)],['个人公积金',fmt(p.fund)]);
    if(p.other!==0)fields.push(['其他扣款',fmt(p.other)]);
    const prefix=p.companyEstimated?'约 ':'';
    if(p.companyTotal!=null)fields.push(['单位五险一金',prefix+fmt(p.companyTotal)]);
    else if(p.companyFund!=null)fields.push(['单位社保','待补充']);
    if(p.companyFund!=null)fields.push(['单位公积金',prefix+fmt(p.companyFund)]);
    if(p.fundTotal!=null)fields.push(['双边公积金',(p.companyEstimated||!p.actual?'约 ':'')+fmt(p.fundTotal)]);
    fields.push(['依据',p.source]);
    if(!hasNet)hint='请在月度薪税补充本月工资单，缺失金额未按零计算。';
    else if(p.difference===0)hint='账本工资与'+(p.actual?'工资单':'测算')+'一致。个税和缴费仍以各自凭证为准。';
    else if(p.difference!=null)hint='请核对本月奖金、补扣和专项附加扣除。';
    else if(p.scheduled)hint='每月专项附加扣除 '+fmt(p.extraDeduction)+'，请对照银行入账短信。';
    else if(p.sourceMonth)hint='按固定薪资测算，未计额外奖金和专项附加扣除。请对照到账短信。';
    if(p.equationDifference)fields.push(['工资单差额',fmt(Math.abs(p.equationDifference))+' · 请核对扣款']);
    if(p.benefitDifference)fields.push(['缴费差额',fmt(Math.abs(p.benefitDifference))+' · 请核对社保档案']);
  }else{
    if(date)fields.push(['发薪日',date]);
    fields.push(['状态','到账待核对']);
  }
  const token=n=>p?fmt(n):'仅私聊可见';
  Object.assign(values,{'核对提示':hint,'到卡金额':token(p?.net??p?.cash),'税前工资':token(p?.gross),'个税':token(p?.tax),
    '个人社保':token(p?.social),'个人公积金':token(p?.fund),'个人五险一金':token(p?.personal)});
  const body=config.body.replace(/\{([^{}]+)\}/g,(_,key)=>values[key]||'').trim();
  return {title:config.icon+' '+config.title,fields,body:limited(body,610),payday:!!p?.hasDetails};
}
function itemContent(event,saved,today,payroll) {
  const type=event.eventType,config=templateFor(type,saved);
  const date=event.day && new Date(event.day+'T12:00:00Z');
  const valid=date && Number.isFinite(date.getTime());
  const unit=valid?'周'+'日一二三四五六'[date.getUTCDay()]:'';
  const delta=valid?Math.round((date-new Date(today+'T12:00:00Z'))/86400000):null;
  const when=delta===0?'今天':delta===1?'明天':delta===2?'后天':delta<0?'已过 '+(-delta)+' 天':delta>2?'还有 '+delta+' 天':'';
  const day=valid?Number(event.day.slice(5,7))+'月'+Number(event.day.slice(8))+'日':'';
  const displayDate=valid?[when,(event.day.slice(0,4)===today.slice(0,4)?'':event.day.slice(0,4)+'年')+day,unit].filter(Boolean).join(' · '):'';
  if(event.schedulePlanID){
    const fields=[['事项',limited(clean(event.title),160)]];
    if(displayDate)fields.push(['计划日',displayDate]);
    return {title:'📅 月度安排待核对',fields,body:limited(clean(event.note),410)};
  }
  if(event.needsReceiptReview){
    const name=limited(clean(event.title).replace(/ · 核对已有流水$/,''),160);
    const fields=[['事项',name]];
    if(displayDate)fields.push(['计划日',displayDate]);
    if(type==='insurance')return {title:'🛡️ 保费待核对',fields,body:limited(clean(event.note),410)};
    if(type==='phoneBill')return {title:'📱 通信缴费待核对',fields,body:limited(clean(event.note),410)};
    if(type==='membership')return {title:'🧾 订阅扣费待核对',fields,body:limited(clean(event.note),410)};
    return {title:'🧾 周期流水待核对',fields,body:limited(clean(event.note),410)+' 本期不会自动重复登记。'};
  }
  if(type==='payday')return paydayContent(config,payroll?.month===event.day?.slice(0,7)?payroll:null,displayDate,{日期:day||'日期待定',星期:unit||'待定'});
  const value=type==='income'?event.recordedAmount??event.amount:event.amount;
  const amount=Number.isFinite(value)?money.format(value):'';
  const name=limited(clean(event.title),160),note=type==='income'&&Number.isFinite(event.recordedAmount)?'请核对收入记录与实际到账凭证。':limited(clean(event.note),410);
  const amountLabel=event.certainty==='estimated'?'预计金额':type==='repayment'?'待还金额':type==='income'?'已记金额':'计划金额';
  const fields=[];
  if(name&&name!==config.title)fields.push(['事项',name]);
  if(displayDate)fields.push([type==='repayment'||type==='loanRepayment'?'还款日':type==='statement'?'账单日':'日期',displayDate]);
  if(amount)fields.push([amountLabel,amount]);
  else if(type==='repayment'&&event.certainty==='unknown')fields.push(['待还金额','待出账确认']);
  const values={事项:name,日期:day||'日期待定',星期:unit||'待定',金额:amount||'金额待定',说明:note};
  let body=config.body.replace(/\{([^{}]+)\}/g,(_,key)=>values[key]||'').trim();
  // Older reminders carry all factual details in the note, without typed fields.
  if(!event.day&&note&&!config.body.includes('{说明}'))body=note+'\n'+body;
  return {title:config.icon+' '+config.title,fields,body:limited(body,740)};
}
export function formatReminder(events,{saved={},today=financeDay(),kind='digest',part=1,more=false,keyword='',payroll=null}={}){
  const items=events.map(e=>itemContent(e,saved,today,payroll));
  const digest=['month','week'].includes(kind)||items.length!==1||more||part>1;
  const config=templateFor(kind,saved);
  const title=(digest?config.icon+' '+config.title:items[0].title)+(part>1||more?' · 第 '+part+' 条':'');
  const subtitle=digest?config.body.replaceAll('{数量}',String(items.length)):'';
  const plain=[],rich=[];
  if(subtitle){plain.push(subtitle);rich.push(md(subtitle));}
  items.forEach((item,i)=>{
    const text=[],markup=[];
    if(digest){const heading=(i+1)+'. '+item.title;text.push(heading);markup.push('**'+md(heading)+'**');}
    for(const [key,value] of item.fields){text.push(key+'  '+value);markup.push(item.payday&&['预计到卡','工资单实发','账本工资'].includes(key)?'**'+key+'　'+md(value)+'**':'**'+key+'**　'+md(value));}
    if(item.body){text.push(item.body);markup.push(item.body.split('\n').map(line=>'> '+md(line)).join('\n\n'));}
    plain.push(text.join('\n'));rich.push(markup.join('\n\n'));
  });
  if(keyword){plain.push(keyword);rich.push(md(keyword));}
  const body=plain.join('\n\n');
  return {title,subtitle,items,digest,body,keyword,text:title+'\n\n'+body,markdown:'### '+md(title)+'\n\n'+rich.join('\n\n')};
}

// Size the actual representation, not just source notes. Long digests are split
// between events, so retries can continue using the original per-event IDs.
export function reminderBatch(events,options={}){
  const rows=[];
  let message;
  for(const event of events.slice(0,12)){
    const next=[...rows,event];
    const candidate=formatReminder(next,{...options,more:next.length<events.length});
    if(rows.length && Math.max(bytes.encode(candidate.markdown).length,bytes.encode(candidate.text).length)>1750)break;
    rows.push(event);
    message=candidate;
  }
  return {rows,message};
}
