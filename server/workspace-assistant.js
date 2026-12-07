import { WORKSPACE_VIEWS, workspacePage } from '../Web/workspace.js';
import { addFinanceDays, financeDay } from '../Web/recurrence.js';
import { BUILTIN_ASSISTANT_RULES, assistantRulesSnapshot } from '../Web/assistant-rules.js';
import {
  BOOK_STATES, DIGITAL_KINDS, DIGITAL_STATUS, DOCUMENT_TYPES, HEALTH_TYPES, HOLDING_TYPES, LOAN_TYPES, MEDICATION_STATES,
  MEDICATION_UNITS, MOVIE_STATES, NETWORK_KINDS, NETWORK_STATUS, PHONE_STATUS, POLICY_STATUS, TRIP_STATES, VEHICLE_ENERGY, VISION_STATES,
} from '../Web/life-model.js';
import { GAME_STATUSES } from '../Web/game-model.js';

const getRows=(state,key)=>Array.isArray(state[key])?state[key]:[];
const status=(labels,row)=>Object.hasOwn(labels,row.status)?labels[row.status]:'';
const join=(...parts)=>parts.filter(Boolean).join(' · ');
const date=(value,label='')=>{
  const on=financeDay(value||'');
  return on?label+on:'';
};
const CNY=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
const price=value=>Number(value)>0?CNY.format(Number(value)):'';
const safe=value=>String(value??'').replace(/(\b\d{4}-\d{2}-\d{2}\b)|(\b(?:\d{1,3}\.){3}\d{1,3}\b)|(?:\d[ -]?){7,}/gu,
  (raw,day,address)=>day||(address?'[地址]':'…'+raw.replace(/\D/gu,'').slice(-4))).slice(0,180);

function domain(key,view,label,terms,detail,options={}){
  return {key,view,label,terms:terms.split('|'),detail,...options};
}
const domains=[
  domain('trips','travel','旅行','旅行|出行计划|行程|想去|旅途中|路线站点','', {
    states:TRIP_STATES, when:r=>r.startDate, termsInRow:r=>[r.destination,r.places],
    detail:(r,text)=>join(status(TRIP_STATES,r),r.destination,date(r.startDate,'出发 '),
      Array.isArray(r.routeStops)&&r.routeStops.length?(/路线|站点/u.test(text)?r.routeStops.slice(0,10).map(stop=>stop.name||stop.title).filter(Boolean).join(' → '):`${r.routeStops.length} 个站点`):''),
  }),
  domain('books','books','书架','书架|阅读|想读|待读|正在读|在读|读完|已读|哪些书',
    r=>join(status(BOOK_STATES,r),r.author,r.totalPages&&r.status!=='planned'?`${r.currentPage||0}/${r.totalPages} 页`:''),
    {states:BOOK_STATES,when:r=>r.finishedAt||r.startedAt,termsInRow:r=>[r.author,r.category]}),
  domain('movies','movies','影视','影视|电影|剧集|看过|想看|纪录片',
    r=>join(status(MOVIE_STATES,r),r.genre,date(r.watchedAt,'观看 ')),{states:MOVIE_STATES,when:r=>r.watchedAt}),
  domain('games','games','游戏库','游戏|steam|epic|uplay|游玩|通关|待开玩|正在玩',
    r=>join(status(GAME_STATUSES,r),r.platform),{states:GAME_STATUSES,termsInRow:r=>[r.platform]}),
  domain('hobbies','hobbies','兴趣爱好','兴趣|爱好|兴趣爱好',
    r=>join(r.category,r.nextSession?date(r.nextSession):'')),
  domain('visions','visions','愿景','愿景|愿望|购物计划|想买',
    r=>join(status(VISION_STATES,r),date(r.targetDate,'目标 '),price(r.targetAmount)),{states:VISION_STATES,when:r=>r.targetDate}),
  domain('possessions','assets','实物资产','实物|资产盘点|物品|库存位置|放在哪',
    r=>join(r.purchaseStatus==='planned'?'待购买':'已拥有',r.category,r.storageLocation,r.warrantyUntil?date(r.warrantyUntil,'保修到 '):''),
    {tab:'possessions',when:r=>r.purchaseDate,termsInRow:r=>[r.category,r.storageLocation]}),
  domain('memberships','digital','会员与订阅','会员|订阅|续费|icloud|网盘',
    r=>join(r.provider,r.billingCycle==='yearly'?'年付':r.billingCycle==='monthly'?'月付':'',price(r.price),date(r.nextBillingDate||r.renewalDate,'到期/续费 ')),
    {states:{active:'在用',paused:'已暂停',cancelled:'已取消'},when:r=>r.nextBillingDate||r.renewalDate,expires:r=>r.nextBillingDate||r.renewalDate,termsInRow:r=>[r.provider]}),
  domain('digitalAssets','digital','虚拟资产','虚拟资产|软件授权|数字资产',
    r=>join(DIGITAL_KINDS[r.kind],status(DIGITAL_STATUS,r),date(r.expiresAt,'到期 ')),{states:DIGITAL_STATUS,expires:r=>r.expiresAt}),
  domain('networkDevices','network','网络设备','网络|拓扑|路由器|交换机|nas|光猫|网络设备',
    r=>join(NETWORK_KINDS[r.kind],r.location,status(NETWORK_STATUS,r)),
    {states:NETWORK_STATUS,termsInRow:r=>[r.location,NETWORK_KINDS[r.kind]],subtypes:{路由器:'router',交换机:'switch',nas:'nas',光猫:'internet'},field:'kind'}),
  domain('phones','phones','手机号','手机号|手机卡|联通号|sim卡',
    r=>join(r.carrier,status(PHONE_STATUS,r),date(r.expiresAt,'到期 ')),{states:PHONE_STATUS,expires:r=>r.expiresAt,termsInRow:r=>[r.carrier]}),
  domain('vehicles','vehicles','车辆','车辆|汽车|电动车|自行车|用车',
    r=>join(VEHICLE_ENERGY[r.energy],r.mileageKm>0?`${r.mileageKm} 公里`:'',date(r.purchaseDate,'购入 ')),
    {when:r=>r.purchaseDate,termsInRow:r=>[VEHICLE_ENERGY[r.energy]]}),
  domain('documents','documents','证件档案','证件|护照|驾照|身份证|签证|行驶证',
    r=>join(DOCUMENT_TYPES[r.docType],date(r.expiresAt,'到期 ')),
    {expires:r=>r.expiresAt,when:r=>r.expiresAt,termsInRow:r=>[DOCUMENT_TYPES[r.docType]],subtypes:{护照:'passport',驾照:'license',身份证:'idcard',签证:'visa',行驶证:'vehicle'},field:'docType'}),
  domain('insurancePolicies','insurance','保险','保险|保单|续保',
    r=>join(status(POLICY_STATUS,r),r.insurer,date(r.nextDueDate||r.expiresAt,'续保/到期 ')),
    {states:POLICY_STATUS,expires:r=>r.nextDueDate||r.expiresAt,when:r=>r.nextDueDate||r.expiresAt}),
  domain('medications','medications','药物库存','药物|药品|药箱|库存药|哪些药|用药',
    r=>join(status(MEDICATION_STATES,r),r.stock!=null&&Number.isFinite(Number(r.stock))?`库存 ${r.stock} ${MEDICATION_UNITS[r.stockUnit]||''}`:'',date(r.expiresAt,'效期 ')),
    {states:MEDICATION_STATES,expires:r=>r.expiresAt}),
  domain('healthRecords','health','健康记录','健康|就诊记录|体检|看病记录',
    r=>join(HEALTH_TYPES[r.healthType],date(r.date)),{when:r=>r.date}),
  domain('pets','pets','宠物档案','宠物|猫咪|狗狗',
    r=>join(r.species,r.breed,date(r.birthday,'生日 '))),
  domain('donations','donations','公益捐赠','捐赠|公益',
    r=>join(r.organization,date(r.date),price(r.amount)),{when:r=>r.date}),
  domain('investments','investments','投资持仓','投资|理财|持仓|基金|股票',
    r=>join(HOLDING_TYPES[r.holdType],r.currency,date(r.valuedAt,'估值 ')),{when:r=>r.valuedAt,termsInRow:r=>[HOLDING_TYPES[r.holdType]]}),
  domain('loans','loans','贷款档案','贷款|房贷|车贷',
    r=>join(LOAN_TYPES[r.loanType],date(r.startDate,'起始 ')),{when:r=>r.startDate,termsInRow:r=>[LOAN_TYPES[r.loanType]]}),
  domain('annualReviews','review','回顾','年度回顾|月度回顾|生活复盘',
    r=>join(date(r.startDate),date(r.endDate)),{title:r=>r.periodKey||r.year,when:r=>r.startDate}),
];
const lower=value=>String(value??'').normalize('NFKC').toLowerCase();
const labelOf=(type,row)=>type.title?.(row)||row.title||row.name||'未命名档案';
const routeFor=(view,label,tab,section)=>({view,label,...(tab?{tab}:{}),...(section?{section}:{})});
const sourceFor=type=>routeFor(type.view,'打开'+type.label,type.tab);
const reply=(title,metrics,rows,source,note='',followUps=[])=>({
  ok:true,status:'answered',title,metrics,rows,source,note,followUps,provenance:{kind:'workspace',routedBy:'rules'},
  text:[title,...metrics.map(m=>m.label+' '+m.value),...rows.slice(0,8).map(row=>join(row.title,row.subtitle,row.value)),note].filter(Boolean).join('\n'),
});

function rulesReply(state,text){
  const matches=BUILTIN_ASSISTANT_RULES.filter(rule=>rule.terms.some(term=>text.includes(term)));
  const catalog=matches.length?matches:BUILTIN_ASSISTANT_RULES;
  const {rules}=assistantRulesSnapshot(state).expenseClassification;
  const rows=catalog.map(rule=>({title:rule.title,subtitle:rule.policy,value:''}));
  if(/分类规则|关键词|自定义/u.test(text))rows.push(...rules.slice(0,12).map(rule=>({
    title:safe(rule.keyword),subtitle:'分类优先级 '+rule.priority,value:safe(rule.category),
  })));
  return reply('规则整理',[{label:'系统规则',value:String(BUILTIN_ASSISTANT_RULES.length)},{label:'自定义分类',value:String(getRows(state,'importRules').length)}],
    rows,routeFor('settings','打开规则整理','integrations','rules'));
}

const navigationExtras=[
  ['settings','规则整理|分类规则','integrations','rules'],['settings','ai模型|模型设置','integrations','models'],
  ['settings','机器人设置','integrations','bots'],['settings','接入与导入|连接与自动化','integrations'],
  ['logs','账本|流水'],['cards-billing','信用卡账单|分期明细'],
  ['assets','实物资产|物品','possessions'],['assets','周期收支|固定支出|固定收入','commitments'],['assets','社保|公积金|五险一金','security'],
];
function navigationReply(text){
  if(!/^(?:帮我|请)?(?:打开|跳到|带我去|导航到|去看|去到)|在哪(?:个页面|设置|里)?[?？。]?$/u.test(text))return null;
  const choices=[...navigationExtras,...Object.entries(WORKSPACE_VIEWS).filter(([key])=>key!=='admin').map(([key,meta])=>[key,meta.title])];
  const candidate=choices.flatMap(([view,names,tab,section])=>lower(names).split('|').map(name=>({view,tab,section,name})))
    .sort((a,b)=>b.name.length-a.name.length).find(row=>text.includes(row.name));
  const alternate=domains.find(type=>type.terms.some(term=>text.includes(term)));
  const target=candidate||alternate;
  if(!target)return null;
  const page=workspacePage(target.view,{tab:target.tab,section:target.section});
  return reply(page.title,[],[],routeFor(target.view,'打开'+page.title,target.tab,target.section),page.description);
}

const dateWindow=(text,today)=>{
  const monthOffset=/下个月|下月/u.test(text)?1:/上个月|上月/u.test(text)?-1:/这个月|本月/u.test(text)?0:null;
  if(monthOffset!==null){
    const base=new Date(today+'T12:00:00Z');
    const key=offset=>new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+offset,1)).toISOString().slice(0,10);
    return {from:key(monthOffset),to:addFinanceDays(key(monthOffset+1),-1)};
  }
  const count=text.match(/(未来|接下来|近)\s*(\d{1,3})\s*天/u);
  if(count){
    const n=Math.min(Number(count[2]),365);
    return count[1]==='近'?{from:addFinanceDays(today,-n),to:today}:{from:today,to:addFinanceDays(today,n)};
  }
  const year=text.match(/\b(20\d\d)\s*年/u)?.[1]||(/本年|今年/u.test(text)?today.slice(0,4):'');
  if(year)return {from:year+'-01-01',to:year+'-12-31'};
  return null;
};
const financeRead=/多少钱|花了多少|花费|开销|收支|总收入|总支出|报销金额|预算余量|消费金额|有多少余额|扣了多少|还剩多少本金|还多少|还款计划|还款和续费|还款与续费/u;

function project(state,type,text,today) {
  const all=getRows(state,type.key);
  const selectedStatus=Object.entries(type.states||{}).find(([,label])=>text.includes(lower(label).replace(/^正在/u,'')))?.[0]||
    (type.key==='books'&&/读完/u.test(text)?'completed':type.key==='books'&&/待读/u.test(text)?'planned':'');
  const subtype=Object.entries(type.subtypes||{}).filter(([name])=>text.includes(name)).map(([,id])=>id);
  const mentioned=all.map(row=>({row,keyword:[labelOf(type,row),...(type.termsInRow?.(row)||[])]
    .filter(s=>String(s||'').length>=2&&!type.terms.includes(lower(s))&&text.includes(lower(s))).sort((a,b)=>String(b).length-String(a).length)[0]}));
  const literal=text.match(/[「《“"]([^」》”"]{1,80})[」》”"]/u)?.[1];
  const exact=mentioned.filter(item=>item.keyword).sort((a,b)=>String(b.keyword).length-String(a.keyword).length);
  const keyword=literal||exact[0]?.keyword||'';
  const expiring=Boolean(type.expires&&/到期|过期|届满|效期|续费|续保/u.test(text));
  const period=dateWindow(text,today)||(expiring?{from:today,to:addFinanceDays(today,30)}:null);
  const past=expiring&&/已经过期|已过期|已到期/u.test(text);
  const dateFor=expiring?type.expires:type.when;
  const from=period?.from,to=period?.to;
  const rows=all.filter(row=>{
    if(row.status==='archived'&&!/归档/u.test(text))return false;
    if(selectedStatus&&row.status!==selectedStatus)return false;
    if(subtype.length&&!subtype.includes(row[type.field]))return false;
    if(!selectedStatus&&type.key==='trips'&&/旅行计划|即将|未来|出行计划/u.test(text)&&!['planned','booked','travelling'].includes(row.status))return false;
    if(keyword&&![labelOf(type,row),...(type.termsInRow?.(row)||[])].some(value=>lower(value).includes(lower(keyword))))return false;
    if(past)return date(dateFor(row))&&date(dateFor(row))<today;
    if(period&&dateFor){const on=date(dateFor(row));return on&&on>=from&&on<=to;}
    return true;
  });
  rows.sort((a,b)=>{
    const left=date(dateFor?.(a)||a.updatedAt),right=date(dateFor?.(b)||b.updatedAt);
    if(expiring&&!past)return (left||'9999').localeCompare(right||'9999');
    return right.localeCompare(left);
  });
  const range=past?'已过期':period&&dateFor?`${from} 至 ${to}`:'';
  return {type,rows,keyword,range};
}

export function workspaceInquiry(text,{view,tab,previous=[]}={}){
  const navigation=navigationReply(text);
  if(navigation)return {navigation};
  if(/规则整理|分类规则|记账规则|分期规则|为什么.*入账|怎么.*分类|有哪些规则/u.test(text))return {rules:true};
  if(/^(?:删掉|删除|移除|改成|修改|编辑|新增|添加|登记|帮我(?:加|删|编辑|修改|添加|新增))/u.test(text)){
    const type=domains.find(item=>item.terms.some(term=>text.includes(term)));
    return type?{navigation:reply('打开'+type.label,[],[],sourceFor(type),'可在对应页面编辑这些档案。')}:null;
  }
  if(financeRead.test(text))return null;
  let types=domains.filter(type=>type.terms.some(term=>text.includes(term)));
  if(!types.length&&/当前|这里|这个页面|本页/u.test(text))types=domains.filter(type=>type.view===view&&(!tab||!type.tab||type.tab===tab));
  if(!types.length&&previous.length&&/^(?:那|还有|列出|只看|其中|显示)/u.test(text)&&/还有|哪些|在读|读完|到期|过期|归档|在用/u.test(text)){
    types=domains.filter(type=>previous.includes(type.key));
  }
  return types.length?{types:types.slice(0,5)}:null;
}

export function workspaceAnswer(state,inquiry,text,at){
  if(inquiry.navigation)return inquiry.navigation;
  if(inquiry.rules)return rulesReply(state,text);
  const reports=inquiry.types.map(type=>project(state,type,text,financeDay(at)));
  const single=reports.length===1?reports[0]:null;
  const visible=reports.flatMap(({type,rows})=>rows.slice(0,single?20:5).map(row=>({
    title:safe(labelOf(type,row)),subtitle:safe(type.detail(row,text)),value:single?'':type.label,source:sourceFor(type),
  })));
  const notes=reports.flatMap(({type,rows,keyword,range})=>keyword||range?[join(type.label,keyword?'名称或档案信息含「'+safe(keyword)+'」':'',range)]:[])
    .concat(visible.length===0?'当前账本没有符合条件的档案。':visible.length<reports.reduce((n,part)=>n+part.rows.length,0)?'这里只展示部分档案，打开对应页面查看全部。':[]);
  return reply(single?.type.label||'跨模块查询',reports.map(({type,rows})=>({label:type.label,value:`${rows.length} 项` })),visible,
    single?sourceFor(single.type):null,notes.join('。'),single?.type.key==='books'&&!single.keyword?['列出我正在读的书','列出我想读的书']:[]);
}
