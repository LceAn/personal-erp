import {billingAccount,billingKey,pendingKey,phoneBillKey,phoneEditSnapshot,phoneLineStamp} from './billing-sources.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {PHONE_CYCLES, PHONE_CURRENCIES, phonePlanID, phonePlanFormModel, phonePrice, phoneSubscriptionPrice} from './phone-plans.js?v=20270101.12';
import {normalizeTripContext} from './attention-rules.js?v=20270101.12';
import {normalizeTicket,MAX_TICKETS} from './tickets.js?v=20270101.12';
import {reviewPeriod,reviewMatches} from './review-period.js?v=20270101.12';
import {normalizeTravelStops,validateVisitDates} from './travel-route.js?v=20270101.12';
import {VEHICLE_PLATE_STYLES} from './vehicle-plates.js?v=20270101.12';
// Additive personal-life records. These mutations never create financial entries.
import {applyTask} from './tasks.js?v=20270101.12';
import {loanTerms,loanPlan} from './loan-plan.js?v=20270101.12';
export const LIFE_COLLECTIONS = ['books','movies','trips','visions','annualReviews','insurancePolicies','investments','documents','healthRecords','loans','vehicles','vehicleCosts','pets','petCosts','donations','pensions','medications','networkDevices','networkSites','digitalAssets','phones','phonePlans','tasks'];
export const BOOK_STATES = { planned:'想读', reading:'在读', completed:'已读', paused:'暂放', archived:'已归档' };
// 电影以「看过」为主：想看的进候选，看完的留评分与观后感。
export const MOVIE_STATES = { wishlist:'想看', watched:'看过', archived:'已归档' };
// 影视而不是电影：纪录片和剧集用同一套档案，只靠 kind 区分。
export const MOVIE_KINDS = { film:'电影', series:'剧集', documentary:'纪录片', variety:'综艺', animation:'动漫' };
export const MOVIE_FORMATS = { streaming:'流媒体', cinema:'影院', download:'下载', disc:'影碟', tv:'电视', other:'其他', undecided:'未定' };
export const TRIP_STATES = { planned:'想去', booked:'已安排', travelling:'旅途中', completed:'已完成', cancelled:'已取消', archived:'已归档' };
export const PHONE_KINDS = { physical:'实体卡', virtual:'虚拟卡', esim:'eSIM' };
// 状态是「这张卡现在还能不能用」的直接答案，所以按「在用 / 可恢复 / 已结束」三段排。
export const PHONE_STATUS = { active:'在用', idle:'闲置待用', expired:'已到期', unpaid:'欠费停用', sold:'已出售', retired:'已注销' };
// 归档保留历史事实。进行中、计划中和暂缓的条目即使残留日期也不能计入已完成。
export const recordedStatus = item => item.status === 'archived' ? item.archivedFrom : item.status;
export const VISION_STATES = { active:'进行中', completed:'已实现', paused:'暂缓', archived:'已归档' };
// 人生保障四板块：保险看的是保障与续费，投资只做持仓快照（不动净资产），
// 证件管效期提醒，健康记录自费与报销口径分开——全部不生成账本流水。
export const POLICY_TYPES = { life:'寿险', critical:'重疾', medical:'医疗', accident:'意外', vehicle:'车险', property:'家财', other:'其他' };
export const POLICY_STATUS = { active:'生效中', lapsed:'停缴', expired:'已到期' };
export const POLICY_CYCLES = { yearly:'年缴', monthly:'月缴', single:'趸缴' };
export const HOLDING_TYPES = { stock:'股票', fund:'基金', bond:'债券', deposit:'存款理财', gold:'黄金', crypto:'数字资产', other:'其他' };
export const ARCHIVE_CREDENTIALS=['qualification','competition','honor','appointment'];
export const DOCUMENT_TYPES = { idcard:'身份证', passport:'护照', visa:'签证', license:'驾照', vehicle:'行驶证', qualification:'资格与等级', competition:'赛事获奖', honor:'荣誉表彰', appointment:'聘书', policy:'保单', contract:'合同', other:'其他' };
export const HEALTH_TYPES = { visit:'就诊', checkup:'体检', dental:'牙科', medicine:'购药', vaccine:'疫苗', vision:'视力', other:'其他' };
export const LOAN_TYPES = { mortgage:'房贷', car:'车贷', consumer:'消费贷', business:'经营贷', other:'其他' };
export const VEHICLE_ENERGY = { fuel:'燃油', electric:'纯电', hybrid:'混动', human:'人力' };
export const VEHICLE_COST_TYPES = { fuel:'加油 / 充电', maintenance:'保养维修', insurance:'车险', parking:'停车', toll:'路桥费', fine:'违章罚款', inspection:'年检', wash:'洗车美容', other:'其他' };
export const PET_COST_TYPES = { food:'食粮', medical:'医疗', supplies:'用品', grooming:'美容洗护', boarding:'寄养托管', toy:'玩具', other:'其他' };
export const DONATION_CAUSES = { education:'教育助学', medical:'大病救助', disaster:'救灾', environment:'环保', animal:'动物保护', community:'社区公益', other:'其他' };
// 网络拓扑：设备档案 + 连接关系（parentID 成树）。纯基础设施清单，
// 不进净资产、不产生流水——资产口径仍以账户与账本为准。
export const NETWORK_KINDS = { internet:'出口 / 光猫', router:'路由器', switch:'交换机', ap:'无线 AP', firewall:'防火墙', nas:'NAS 存储', server:'服务器', pc:'电脑', phone:'手机 / 平板', camera:'摄像头', tv:'电视 / 影音', printer:'打印机', iot:'智能设备', other:'其他' };
export const NETWORK_LINKS = { ethernet:'网线', fiber:'光纤', wifi:'无线', vpn:'VPN / 隧道', trunk:'级联' };
// 虚拟资产：没有实体、绑定账号、残值衰减快的数字资产。
// 与实物物品（possessions）分开记账——物品看型号与成色，虚拟资产看授权方式与到期。
export const DIGITAL_KINDS = { software:'软件授权', game:'游戏', cloud:'云服务', domain:'域名 / 证书', storage:'网盘空间', course:'课程', ebook:'电子书', account:'账号权益', credit:'余额 / 额度', other:'其他' };
export const DIGITAL_BILLING = { perpetual:'买断永久', subscription:'订阅续费', prepaid:'预付余额', unknown:'授权期限待核对', gifted:'赠送 / 免费' };
export const DIGITAL_STATUS = { active:'在用', idle:'闲置', expired:'已失效', transferred:'已转让' };
export const NETWORK_STATUS = { unknown:'未标记', online:'在线', offline:'离线', retired:'退役' };
// 环境（家 / 公司 / 老家 / 机房）是一等概念：一台设备属于一个环境，拓扑按环境分开画。
// 设备的 location 仍存环境名而不是 id——旧账本没有环境档案时也不会失效，
// 环境档案只是把「名字 + 网段 + 地址」补齐，名字本身仍可现场输入。
export const NETWORK_SITE_KINDS = { home:'家', office:'公司', hometown:'老家', datacenter:'机房', other:'其他' };
// 药物管理：只做「药品档案 + 库存 + 效期」，不做每日打卡。
// 用户真正要回答的是三个问题：还有多少、什么时候吃完、什么时候过期。
export const MEDICATION_STATES = { active:'服用中', paused:'暂停', finished:'已停用' };
export const MEDICATION_TYPES = { prescription:'处方药', otc:'非处方药', supplement:'保健品', topical:'外用药', vaccine:'疫苗', other:'其他' };
export const MEDICATION_FORMS = { tablet:'片剂', capsule:'胶囊', liquid:'口服液', granule:'颗粒', spray:'喷剂', injection:'针剂', patch:'贴剂', other:'其他' };
export const MEDICATION_FREQUENCIES = { daily1:'每日一次', daily2:'每日两次', daily3:'每日三次', weekly:'每周一次', asNeeded:'按需服用', shortCourse:'短期疗程' };
export const MEDICATION_UNITS = { tablet:'片', capsule:'粒', ml:'毫升', bag:'袋', dose:'剂', patch:'贴', bottle:'瓶' };
// 库存告急阈值：不足 7 天按「该补了」处理，是慢病长期用药最常见的复诊节奏。
export const MEDICATION_LOW_STOCK_DAYS = 7;
export const MEDICATION_EXPIRY_SOON_DAYS = 30;
export function normalizeLifeState(state) {
  for(const key of LIFE_COLLECTIONS) if(!Array.isArray(state[key]))state[key]=[];
  return state;
}
export function applyLifeRecord(next,input,ErrorType=Error) {
  const type=input.recordType;
  if(applyTask(next,input,ErrorType))return true;
  if(!['book','movie','trip','tripRoute','tripTicket','tripTicketDelete','vision','annualReview','review','lifeArchive','tripLogLink','policy','holding','document','healthRecord','loan','vehicle','vehicleCost','pet','petCost','donation','pensionRecord','medication','networkDevice','networkSite','phone','phonePlan','phonePlanDelete','digitalAsset'].includes(type))return false;
  normalizeLifeState(next);
  const fail=message=>{throw new ErrorType(message);};
  const text=(key,max=200)=>String(input[key]??'').trim().slice(0,max);
  const number=(key,max=1e9)=>{const v=input[key];if(v===undefined||v===null||v==='')return 0;const n=Number(v);if(!Number.isFinite(n)||n<0||n>max)fail(`${key==='budget'?'预算':'数值'}必须在 0 至 ${max} 之间`);return Math.round(n*100)/100;};
  const day=key=>{const v=text(key,20);if(!v)return '';const d=new Date(`${v}T12:00:00Z`);if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v||v<'1900-01-01')fail('请填写有效日期');return v;};
  const id=String(input.id||globalThis.crypto?.randomUUID?.()||`life-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const now=new Date().toISOString();
  const collection={book:'books',movie:'movies',trip:'trips',tripRoute:'trips',tripTicket:'trips',tripTicketDelete:'trips',vision:'visions',annualReview:'annualReviews',policy:'insurancePolicies',holding:'investments',document:'documents',healthRecord:'healthRecords',loan:'loans',vehicle:'vehicles',vehicleCost:'vehicleCosts',pet:'pets',petCost:'petCosts',donation:'donations',pensionRecord:'pensions',medication:'medications',networkDevice:'networkDevices',networkSite:'networkSites',phone:'phones',phonePlan:'phonePlans',digitalAsset:'digitalAssets'}[type];
  const current=collection?next[collection].find(row=>row.id===id):null;
  const save=row=>{const i=next[collection].findIndex(r=>r.id===row.id);const record={...current,...row,createdAt:current?.createdAt||now,updatedAt:now};if(i>=0)next[collection][i]=record;else next[collection].push(record);};
  const status=allowed=>{const v=text('status');if(!Object.hasOwn(allowed,v)||v==='archived')fail('请选择有效状态');return v;};
  const title=()=>{const v=text('title');if(!v)fail('请填写名称');return v;};
  if(['phone','phonePlan','phonePlanDelete'].includes(type)&&input.expectedPhone!==undefined&&
    input.expectedPhone!==phoneEditSnapshot(next,type,id))fail('号码、套餐或实付记录已变化，请刷新后重新核对');
  const phoneBilling=(previous={})=>{
    const original=phonePrice(previous);
    const billingCycle=input.billingCycle===undefined?original.cycle:text('billingCycle');
    const billingCurrency=input.billingCurrency===undefined?original.currency:text('billingCurrency');
    if(!Object.hasOwn(PHONE_CYCLES,billingCycle))fail('请选择计费周期');
    if(!Object.hasOwn(PHONE_CURRENCIES,billingCurrency))fail('请选择费用币种');
    const billingAmount=input.billingAmount!==undefined?number('billingAmount'):input.monthlyCost!==undefined?number('monthlyCost'):original.amount;
    const paymentAccountID=input.paymentAccountID===undefined?previous.paymentAccountID||'':text('paymentAccountID');
    if(paymentAccountID&&paymentAccountID!==previous.paymentAccountID&&!billingAccount(next.accounts?.find(a=>a.id===paymentAccountID)))
      fail('请选择有效的付款账户');
    const nextBillingDate=input.nextBillingDate===undefined?previous.nextBillingDate||'':day('nextBillingDate');
    const reset=billingCycle!==original.cycle||nextBillingDate!==(previous.nextBillingDate||'');
    return {billingCycle,billingCurrency,billingAmount,nextBillingDate,paymentAccountID,
      ...(reset?{billingAnchor:nextBillingDate||undefined,skippedRenewals:[],renewalHolds:[]}:{}),
      receiptRevision:Number(previous.receiptRevision||0)+1};

  };
  if(type==='book') {
    const totalPages=Math.floor(number('totalPages',100000)),currentPage=Math.floor(number('currentPage',100000));
    if(totalPages&&currentPage>totalPages)fail('阅读页数不能超过总页数');
    const startedAt=day('startedAt'),finishedAt=day('finishedAt'),s=status(BOOK_STATES);
    if(startedAt&&finishedAt&&finishedAt<startedAt)fail('读完日期不能早于开始日期');
    if(s==='completed'&&!finishedAt)fail('请填写读完日期，便于回顾');
    save({id,title:title(),author:text('author'),category:text('category',50),status:s,totalPages,currentPage:s==='completed'&&totalPages?totalPages:currentPage,startedAt,finishedAt,rating:Math.min(5,number('rating',5)),doubanRating:Math.max(0,Math.min(10,number('doubanRating',10))),notes:text('notes',6000)});
  } else if(type==='movie') {
    const s=status(MOVIE_STATES),watchedAt=day('watchedAt');
    // 「看过」必须有日期，否则年度回顾与排序都没法算；想看只记候选。
    if(s==='watched'&&!watchedAt)fail('请填写观看日期，之后才能按时间回顾');
    const year=Math.floor(number('year',2100));
    if(year&&(year<1888||year>2100))fail('上映年份需在 1888 至 2100 之间');
    const runtime=Math.floor(number('runtime',1000));
    if(runtime&&runtime<1)fail('片长至少 1 分钟');
    const format=text('format')||'streaming';
    if(!Object.hasOwn(MOVIE_FORMATS,format))fail('请选择观看方式');
    const kind=text('kind')||'film';
    if(!Object.hasOwn(MOVIE_KINDS,kind))fail('请选择影视类型');
    save({id,title:title(),kind,status:s,year,director:text('director',120),genre:text('genre',60),format,runtime,watchedAt,rating:Math.min(5,number('rating',5)),doubanRating:Math.max(0,Math.min(10,number('doubanRating',10))),notes:text('notes',6000)});
  } else if(type==='trip') {
    const startDate=day('startDate'),endDate=day('endDate'),s=status(TRIP_STATES);
    if(endDate&&!startDate)fail('请先填写出发日期');
    if(startDate&&endDate&&endDate<startDate)fail('返程日期不能早于出发日期');
    if(s==='completed'&&!startDate)fail('已完成旅行需要填写出发日期');
    const context=normalizeTripContext({...current,...input},ErrorType);
    const routeStops=normalizeTravelStops(input.routeStops??current?.routeStops??[],ErrorType);
    validateVisitDates(routeStops,{startDate,endDate},ErrorType);
    save({id,planVersion:(current?.planVersion||0)+1,...(current?.spendLinks?{spendLinks:current.spendLinks.filter(l=>routeStops.some(stop=>stop.visitID===l.visitID))}:{}),title:title(),destination:text('destination'),places:text('places',200),status:s,startDate,endDate,budget:number('budget'),itinerary:text('itinerary',6000),notes:text('notes',6000),routeStops,...context,...(['cancelled','completed','archived'].includes(s)?{benefitPlans:[]}:{} )});
  } else if(type==='tripRoute') {
    if(!current)fail('这趟旅行已不存在。');
    const routeStops=normalizeTravelStops(input.routeStops,ErrorType);
    if(!routeStops.length)fail('请至少填一个路线站点。');
    if(input.expectedVersion!==undefined&&input.expectedVersion!==(current.planVersion||0))fail('行程有新修改，请刷新后再编辑。');
    validateVisitDates(routeStops,current,ErrorType);
    const plan={id,routeStops,planVersion:(current.planVersion||0)+1};
    if(input.tripIdeas!==undefined){
      if(!Array.isArray(input.tripIdeas)||input.tripIdeas.length>60)fail('最多收藏 60 个候选地点。');
      plan.tripIdeas=input.tripIdeas.map(idea=>{
        const [{name,lng,lat,confirmedPin,memo}]=normalizeTravelStops([idea],ErrorType);
        return {name,...(lng!==undefined?{lng,lat,confirmedPin:!!confirmedPin}:{}),...(memo?{memo}:{})};
      });
    }
    if(current.spendLinks)plan.spendLinks=current.spendLinks.filter(l=>routeStops.some(stop=>stop.visitID===l.visitID));
    save(plan);
  } else if(type==='tripTicket') {
    if(!current)fail('这趟旅行已不存在。');
    const row=normalizeTicket(input,{fail}),tickets=[...(current.tickets||[])],ticketID=text('ticketID',120),at=tickets.findIndex(item=>item.id===ticketID);
    if(ticketID&&at<0&&current.tickets?.length>=MAX_TICKETS||!ticketID&&tickets.length>=MAX_TICKETS)fail(`一趟旅行最多登记 ${MAX_TICKETS} 张票据。`);
    if(input.logID===undefined&&tickets[at]?.logID)row.logID=tickets[at].logID;
    if(row.logID&&row.logID!==tickets[at]?.logID){
      const i=next.logs.findIndex(log=>log.id===row.logID&&log.kind==='expense');
      if(i<0)fail('请选择一笔已有支出');
      if(next.logs[i].tripID&&next.logs[i].tripID!==id)fail('这笔支出已经关联到另一趟旅行');
      if(next.trips.some(trip=>(trip.tickets||[]).some(item=>item.logID===row.logID&&!(trip.id===id&&item.id===ticketID))))fail('这笔支出已经关联到另一张票据');
      // 只补上归属，不新增也不修改金额。
      next.logs[i]={...next.logs[i],tripID:id};
    }
    const ticket={...tickets[at],...row,id:ticketID||globalThis.crypto?.randomUUID?.()||`ticket-${Date.now()}-${Math.random().toString(16).slice(2)}`};
    if(at>=0)tickets[at]=ticket;else tickets.push(ticket);
    save({id,tickets,planVersion:(current.planVersion||0)+1});
  } else if(type==='tripTicketDelete') {
    if(!current)fail('这趟旅行已不存在。');
    save({id,planVersion:(current.planVersion||0)+1,tickets:(current.tickets||[]).filter(item=>item.id!==text('ticketID',120))});
  } else if(type==='vision') {
    const s=status(VISION_STATES),completedAt=day('completedAt');
    if(s==='completed'&&!completedAt)fail('请填写实现日期，便于回顾');
    const kind=text('kind')||'goal';if(!['goal','experience','subscription'].includes(kind))fail('愿景类型无效');
    save({id,title:title(),kind,status:s,targetDate:day('targetDate'),completedAt,priority:['high','medium','low'].includes(input.priority)?input.priority:'medium',targetAmount:number('targetAmount'),notes:text('notes',6000)});
  } else if(type==='review') {
    let p;try{p=reviewPeriod(input);}catch(e){fail(e.message);}
    const i=next.annualReviews.findIndex(r=>reviewMatches(r,p)),existing=i>=0?next.annualReviews[i]:null;
    const row={...existing,id:existing?.id||`review-${p.key}`,period:p.period,periodKey:p.key,year:p.year,startDate:p.start,endDate:p.end,wins:text('wins',6000),lessons:text('lessons',6000),nextYear:text('nextYear',6000),updatedAt:now};
    if(i>=0)next.annualReviews[i]=row;else next.annualReviews.push(row);
  } else if(type==='annualReview') {
    const year=Number(input.year);if(!Number.isInteger(year)||year<1900||year>9999)fail('请选择有效年份');
    const existing=next.annualReviews.find(r=>(!r.period||r.period==='year')&&Number(r.year)===year);
    const row={id:existing?.id||`review-${year}`,year,wins:text('wins',6000),lessons:text('lessons',6000),nextYear:text('nextYear',6000),updatedAt:now};
    const i=next.annualReviews.findIndex(r=>(!r.period||r.period==='year')&&Number(r.year)===year);if(i>=0)next.annualReviews[i]={...existing,...row};else next.annualReviews.push(row);
  } else if(type==='lifeArchive') {
    const key=text('collection');if(!['books','movies','trips','visions','documents'].includes(key))fail('资料类型无效');
    const i=next[key].findIndex(r=>r.id===id);if(i<0)fail('未找到资料');
    const row=next[key][i];
    if(typeof input.archived!=='boolean')fail('请明确归档或恢复操作');
    next[key][i]=input.archived?{...row,archivedFrom:row.status==='archived'?row.archivedFrom:row.status,status:'archived',updatedAt:now}:{...row,status:row.status==='archived'?(row.archivedFrom||({books:'planned',movies:'wishlist',trips:'planned',visions:'active',documents:'active'}[key])):row.status,updatedAt:now};
  } else if(type==='policy') {
    const insType=text('insType');if(!Object.hasOwn(POLICY_TYPES,insType))fail('请选择保险类型');
    const s=status(POLICY_STATUS),cycle=text('cycle')||'yearly';if(!Object.hasOwn(POLICY_CYCLES,cycle))fail('请选择缴费周期');
    const premium=number('premium'),coverage=number('coverage'),effectiveAt=day('effectiveAt'),expiresAt=day('expiresAt');
    const nextDueDate=cycle==='single'?'':input.nextDueDate===undefined?current?.nextDueDate||'':day('nextDueDate');
    const singlePaidOn=cycle!=='single'?'':input.singlePaidOn===undefined?current?.singlePaidOn||'':day('singlePaidOn');
    const paymentAccountID=input.paymentAccountID===undefined?current?.paymentAccountID||'':text('paymentAccountID');
    if(paymentAccountID&&paymentAccountID!==current?.paymentAccountID&&!billingAccount(next.accounts?.find(a=>a.id===paymentAccountID)))
      fail('请选择有效的付款账户');
    const complete=current?.billingAnchor&&current.cycle===cycle&&!current.nextDueDate&&current.expiresAt===expiresAt&&expiresAt;
    if(s==='active'&&cycle!=='single'&&!nextDueDate&&!complete)fail('生效中的保单需要填写下次缴费日');
    if(effectiveAt&&expiresAt&&expiresAt<effectiveAt)fail('保障到期不能早于生效日期');
    if(singlePaidOn&&(singlePaidOn>financeDay()||expiresAt&&singlePaidOn>expiresAt))fail('请核对趸缴的实际付款日期');
    if(premium<=0&&coverage<=0)fail('保费与保额至少填写一项');
    const reset=current&&(current.cycle!==cycle||(current.nextDueDate||'')!==nextDueDate||(current.singlePaidOn||'')!==singlePaidOn);
    const pause=current?.receiptMatching==='exact'&&(reset||current.paymentAccountID!==paymentAccountID||
      current.status!==s||current.title!==title()||current.premium!==premium||current.expiresAt!==expiresAt||
      current.insurer!==text('insurer')||current.policyNumber!==text('policyNumber',80)||current.insured!==text('insured',80)||
      current.effectiveAt!==effectiveAt||current.insType!==insType);
    save({id,title:title(),insType,cycle,insurer:text('insurer'),policyNumber:text('policyNumber',80),insured:text('insured',80),
      beneficiary:text('beneficiary',80),premium,coverage,status:s,nextDueDate,effectiveAt,expiresAt,notes:text('notes',6000),
      paymentAccountID,singlePaidOn,receiptRevision:Number(current?.receiptRevision||0)+1,
      ...(reset?{billingAnchor:nextDueDate||singlePaidOn||undefined,skippedRenewals:[],renewalHolds:[]}:{}),
      ...(current&&current.expiresAt!==expiresAt?{nonRenewalDay:''}:{}),...(pause?{receiptMatching:'review'}:{})});
  } else if(type==='holding') {
    const holdType=text('holdType')||'other';if(!Object.hasOwn(HOLDING_TYPES,holdType))fail('请选择资产类别');
    const quantity=number('quantity',1e12);
    const costPrice=input.costPrice==null||input.costPrice===''?null:number('costPrice');
    const currentPrice=input.currentPrice==null||input.currentPrice===''?null:number('currentPrice');
    if(quantity<=0)fail('持仓数量必须大于 0');
    const accountID=text('accountID',80);if(accountID&&!next.accounts.some(a=>a.id===accountID))fail('请选择有效账户');
    save({id,title:title(),holdType,quantity,costPrice,currentPrice,currency:text('currency',20)||'人民币',accountID,valuedAt:day('valuedAt'),notes:text('notes',6000)});
  } else if(type==='document') {
    const docType=text('docType');if(!Object.hasOwn(DOCUMENT_TYPES,docType))fail('请选择证件类型');
    const issuedAt=day('issuedAt'),expiresAt=day('expiresAt'),remindBefore=Math.min(180,Math.max(1,Math.floor(number('remindBefore',180))||30));
    const credential=ARCHIVE_CREDENTIALS.includes(docType);
    const year=text('eventYear',10),evidence=text('evidence')||'personal';
    if(year&&!/^(19|20|21)\d{2}$/.test(year))fail('请填写四位年份');
    if(!['personal','original','timeline','check'].includes(evidence))fail('请选择凭证来源');
    const longTerm=input.longTerm===true||input.longTerm==='true';
    if(longTerm&&['passport','visa'].includes(docType))fail('护照或签证需要填写到期日');
    if(longTerm&&expiresAt)fail('长期有效的证件不能同时填写到期日');
    if(!expiresAt&&!credential&&!longTerm)fail('证件到期日必填，也可选择长期有效');
    if(expiresAt&&issuedAt&&expiresAt<issuedAt)fail('到期日不能早于签发日期');
    save({id,title:title(),docType,number:text('number',80),issuer:text('issuer',120),issuedAt,expiresAt,longTerm,remindBefore,
      eventYear:credential?year:'',result:credential?text('result',90):'',evidence:credential?evidence:'personal',notes:text('notes',6000)});
  } else if(type==='healthRecord') {
    const on=day('date');if(!on)fail('请填写日期');
    const healthType=text('healthType')||'other';if(!Object.hasOwn(HEALTH_TYPES,healthType))fail('请选择记录类型');
    const costSelf=number('costSelf'),costReimbursed=number('costReimbursed');
    if(costSelf<=0&&costReimbursed<=0)fail('自费与报销金额至少填写一项');
    save({id,title:title(),healthType,date:on,institution:text('institution',120),costSelf,costReimbursed,notes:text('notes',6000)});
  } else if(type==='loan') {
    // 贷款档案只挂元数据：剩余本金始终以关联负债账户余额为准，绝不重复计负债。
    const loanType=text('loanType')||'other';if(!Object.hasOwn(LOAN_TYPES,loanType))fail('请选择贷款类型');
    const accountID=text('accountID',80);const account=accountID?next.accounts.find(a=>a.id===accountID):null;
    if(!account)fail('请选择关联的负债账户');
    if(account.kind!=='liability')fail('只能关联负债类账户，避免与资产重复计算');
    const principal=number('principal');if(principal<=0)fail('贷款本金必须大于 0');
    const rate=number('rate',36),termMonths=Math.floor(number('termMonths',600)),monthlyPayment=number('monthlyPayment');
    if(termMonths<=0)fail('贷款期限（月）必须大于 0');
    if(next.loans.some(r=>r.id!==id&&r.accountID===accountID))fail('该负债账户已关联其他贷款档案');
    const loan={id,title:title(),loanType,accountID,principal,rate,termMonths,monthlyPayment,startDate:day('startDate'),notes:text('notes',6000)};
    Object.assign(loan,loanTerms(input,current,loan,fail));
    if(loan.pricing!=='fixed'&&!loanPlan(loan))fail('银行余额与期限或利率不匹配，请核对首期日期或直接填写初始年利率');
    save(loan);
  } else if(type==='phone') {
    const phoneNumber=text('number',40);
    if(!phoneNumber)fail('请填写手机号');
    if((phoneNumber.match(/\d/g)||[]).length<6)fail('手机号至少要 6 位数字');
    const kind=text('kind')||'physical';
    if(!Object.hasOwn(PHONE_KINDS,kind))fail('请选择卡类型');
    const status=text('status')||'active';
    if(!Object.hasOwn(PHONE_STATUS,status))fail('请选择状态');
    const iccid=text('iccid',30).replace(/[\s-]/g,'');
    if(iccid&&!/^\d{18,22}$/.test(iccid))fail('ICCID 应为 18–22 位数字');
    const previousPlan=current?phonePlanID(current):'';
    const planID=input.planID===undefined?previousPlan:text('planID');
    if(planID&&planID!==previousPlan&&!phonePlanFormModel(next,planID))fail('请选择有效的手机套餐');
    if(previousPlan!==planID){
      for(const binding of [previousPlan,planID]){
        if(!binding.startsWith('legacy:')||next.phonePlans.some(plan=>plan.id===binding))continue;
        const legacy=phonePlanFormModel(next,binding);
        if(legacy){const {members,...record}=legacy;next.phonePlans.push(record);}
      }
      next.phonePlans=next.phonePlans.map(plan=>plan.id===previousPlan&&plan.mainNumberID===id?{...plan,mainNumberID:''}:plan);
    }
    const billing=phoneBilling(current||{});
    const linkedMember=input.membershipID===undefined?current?.membershipID:text('membershipID');
    if(linkedMember&&linkedMember!==current?.membershipID&&!phoneSubscriptionPrice(
      {number:phoneNumber,membershipID:linkedMember},next.memberships?.find(m=>m.id===linkedMember)))
      fail('订阅中的关联号码与当前手机号不符');
    const planFields=planID===previousPlan?{}:{planID,planGroup:undefined,planCost:undefined};
    save({id,title:text('title',40)||phoneNumber,number:phoneNumber,country:text('country',30)||current?.country||'中国',
      region:input.region===undefined?current?.region||'':text('region',40),carrier:text('carrier',40),kind,status,iccid,
      ...billing,...planFields,...(linkedMember||current?.membershipID?{membershipID:linkedMember}:{}),monthlyCost:billing.billingCycle==='monthly'&&billing.billingCurrency==='CNY'?billing.billingAmount:undefined,
      expiresAt:day('expiresAt'),notes:text('notes',1000)});
  } else if(type==='phonePlan'||type==='phonePlanDelete'){
    const previous=phonePlanFormModel(next,id);
    if(type==='phonePlanDelete'){
      if(!previous)fail('套餐已不存在');
      const key=phoneBillKey('phonePlan',id);
      if(next.logs?.some(l=>billingKey(l.renewalReceipt)===key||pendingKey(l.statementReceipt)===key))
        fail('此套餐仍有关联付款，请先在缴费记录中解除对应关联。解除不会删除流水。');
      next.phonePlans=next.phonePlans.filter(plan=>plan.id!==id);
      next.phones=next.phones.map(row=>phonePlanID(row)===id?{...row,planID:'',planGroup:undefined,planCost:undefined}:row);
      return true;
    }
    if(id.startsWith('legacy:')&&!previous)fail('原套餐已不存在，请新增套餐');
    const selected=input.memberIDs===undefined?(previous?.members||[]).map(row=>row.id):input.memberIDs;
    if(!Array.isArray(selected))fail('请选择绑定号码');
    const members=new Set(selected);
    const eligible=new Map(next.phones.filter(row=>!phonePlanID(row)||phonePlanID(row)===id).map(row=>[row.id,row]));
    if([...members].some(member=>!eligible.has(member)))fail('部分号码已绑定其他套餐，请重新选择');
    if(input.expectedMembers!==undefined&&(!Array.isArray(input.expectedMembers)||input.expectedMembers.length!==selected.length||
      selected.some((member,i)=>input.expectedMembers[i]!==phoneLineStamp(eligible.get(member)))))
      fail('所选号码或缴费信息已变化，请刷新后重新核对');
    const mainNumberID=text('mainNumberID');
    if(mainNumberID&&!members.has(mainNumberID))fail('主号必须是已绑定的号码');
    save({id,title:title(),carrier:text('carrier',60),...phoneBilling(previous||{}),mainNumberID,dataAllowance:text('dataAllowance',100),
      voiceAllowance:text('voiceAllowance',100),smsAllowance:text('smsAllowance',100),notes:text('notes',1000)});
    next.phones=next.phones.map(row=>(members.has(row.id)||phonePlanID(row)===id)
      ?{...row,planID:members.has(row.id)?id:'',planGroup:undefined,planCost:undefined}:row);
  } else if(type==='vehicle') {
    const energy=text('energy')||'fuel';if(!Object.hasOwn(VEHICLE_ENERGY,energy))fail('请选择车辆类型');
    const plateStyle=text('plateStyle')||current?.plateStyle||'auto';
    if(!Object.hasOwn(VEHICLE_PLATE_STYLES,plateStyle))fail('请选择有效的号牌样式');
    save({id,title:title(),energy,plate:text('plate',20),plateStyle,purchaseDate:day('purchaseDate'),purchasePrice:number('purchasePrice'),mileageKm:Math.floor(number('mileageKm',1e7)),notes:text('notes',6000)});
  } else if(type==='vehicleCost') {
    const vehicleID=text('vehicleID');if(!next.vehicles.some(r=>r.id===vehicleID))fail('请选择车辆');
    const on=day('date');if(!on)fail('请填写日期');
    const costType=text('costType')||'other';if(!Object.hasOwn(VEHICLE_COST_TYPES,costType))fail('请选择费用类型');
    const amount=number('amount');if(amount<=0)fail('金额必须大于 0');
    save({id,title:title(),vehicleID,date:on,costType,amount,notes:text('notes',6000)});
  } else if(type==='pet') {
    save({id,title:title(),species:text('species',40),breed:text('breed',60),birthday:day('birthday'),adoptedAt:day('adoptedAt'),notes:text('notes',6000)});
  } else if(type==='petCost') {
    const petID=text('petID');if(!next.pets.some(r=>r.id===petID))fail('请选择宠物');
    const on=day('date');if(!on)fail('请填写日期');
    const costType=text('costType')||'other';if(!Object.hasOwn(PET_COST_TYPES,costType))fail('请选择费用类型');
    const amount=number('amount');if(amount<=0)fail('金额必须大于 0');
    save({id,title:title(),petID,date:on,costType,amount,notes:text('notes',6000)});
  } else if(type==='donation') {
    const on=day('date');if(!on)fail('请填写日期');
    const cause=text('cause')||'other';if(!Object.hasOwn(DONATION_CAUSES,cause))fail('请选择公益领域');
    const amount=number('amount');if(amount<=0)fail('捐赠金额必须大于 0');
    save({id,title:title(),date:on,cause,organization:text('organization',120),amount,receipt:input.receipt===true||input.receipt==='true'||input.receipt==='on',notes:text('notes',6000)});
  } else if(type==='medication') {
    // 药物档案只描述「吃多少、还剩多少、什么时候过期」，不生成任何账本流水。
    const medType=text('medType')||'prescription';if(!Object.hasOwn(MEDICATION_TYPES,medType))fail('请选择药品类型');
    // 键名用 dosageForm 而不是 form：lifeFormHTML 会生成 id="life-form"，
    // 与 <form id="life-form"> 撞车，选择器会命中表单本身。
    const dosageForm=text('dosageForm')||'tablet';if(!Object.hasOwn(MEDICATION_FORMS,dosageForm))fail('请选择剂型');
    const frequency=text('frequency')||'daily1';if(!Object.hasOwn(MEDICATION_FREQUENCIES,frequency))fail('请选择服用频次');
    const stockUnit=text('stockUnit')||'tablet';if(!Object.hasOwn(MEDICATION_UNITS,stockUnit))fail('请选择库存单位');
    // 新增药品默认就是「服用中」，不像保单那样必须让用户先想一遍状态。
    const s=text('status')||'active';if(!Object.hasOwn(MEDICATION_STATES,s))fail('请选择有效状态');
    const expiresAt=day('expiresAt');
    // 效期必填：整页的价值就在于「到期前提醒」，缺日期等于这条档案不设防。
    if(!expiresAt)fail('请填写有效期，用于到期提醒');
    const prescribedAt=day('prescribedAt');
    if(prescribedAt&&expiresAt<prescribedAt)fail('有效期不能早于开方 / 购买日期');
    const stock=number('stock',1000000),dailyUse=number('dailyUse',1000);
    // 库存与日消耗都是「片/粒/毫升」，允许小数（半片、5ml）。
    // 初次登记有消耗量时必须提供库存。之后数到零也应能保存，不要求用户虚填一片。
    if(dailyUse>0&&stock<=0&&(!current||input.stock==null||String(input.stock).trim()===''))fail('填写了每日用量就请同时填写剩余库存');
    const remindBefore=Math.min(180,Math.max(1,Math.floor(number('remindBefore',180))||30));
    save({id,title:title(),medType,dosageForm,frequency,stockUnit,status:s,spec:text('spec',120),dosage:text('dosage',60),stock,dailyUse,expiresAt,prescribedAt,prescriber:text('prescriber',120),forWhom:text('forWhom',40),remindBefore,notes:text('notes',6000)});
  } else if(type==='pensionRecord') {
    const year=Number(input.year);if(!Number.isInteger(year)||year<1900||year>9999)fail('请选择有效年份');
    if(next.pensions.some(r=>r.id!==id&&Number(r.year)===year))fail('该年份已有缴存记录，请编辑原记录');
    const contribution=number('contribution'),accountValue=number('accountValue');
    if(contribution<=0&&accountValue<=0)fail('缴存与账户市值至少填写一项');
    save({id,year,contribution,accountValue,note:text('note',2000),title:`${year} 年个人养老金`});
  } else if(type==='networkDevice') {
    const kind=text('kind')||'other';if(!Object.hasOwn(NETWORK_KINDS,kind))fail('请选择设备类型');
    const linkType=text('linkType')||'ethernet';if(!Object.hasOwn(NETWORK_LINKS,linkType))fail('请选择连接方式');
    const status=text('status')||'unknown';if(!Object.hasOwn(NETWORK_STATUS,status))fail('请选择设备状态');
    const ip=text('ip',64);
    if(ip&&!validNetworkAddress(ip))fail('请输入有效的 IPv4、IPv6 或主机名');
    const mac=text('mac',32).toUpperCase();if(mac&&!/^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$/.test(mac))fail('MAC 格式如 AA:BB:CC:DD:EE:FF');
    const parentID=text('parentID',80);
    if(parentID&&parentID!==current?.parentID){
      const parent=next.networkDevices.find(row=>row.id===parentID);
      if(!parent)fail('上级设备不存在');
      if(parent.status==='retired')fail('请选择在用的上级设备');
      if(!networkParentCandidates(next,id).some(row=>row.id===parentID))fail('连接关系不能成环');
    }
    const regionNames=networkSiteNames(next);
    const inferred=current ? networkLocation(current) : regionNames.length===1 ? regionNames[0] : '';
    const location=text('location',200) || inferred || (!regionNames.length?'家':'');
    if(!location)fail('请选择设备所属区域');
    save({id,title:title(),kind,vendor:text('vendor',60),model:text('model',80),ip,mac,location,parentID,linkType,status,notes:text('notes',6000)});
  } else if(type==='networkSite') {
    // 环境档案：一个环境一条（家 / 公司 / 老家 / 机房）。设备的 location 存的是环境名，
    // 所以同名即同一环境；重名会让拓扑分组二义，这里直接拒绝。
    const kind=text('kind')||'home';if(!Object.hasOwn(NETWORK_SITE_KINDS,kind))fail('请选择环境类型');
    const name=title();
    if(next[collection].some(r=>r.id!==id&&String(r.name||r.title||'').trim()===name))fail('已经有同名区域了');
    const previousName=current&&String(current.name||current.title||'').trim();
    if(previousName&&previousName!==name){
      if(next.networkDevices.some(device=>networkLocation(device)===name))fail('已经有设备使用此区域名，请换一个名称');
      next.networkDevices=next.networkDevices.map(device=>networkLocation(device)===previousName?{...device,location:name}:device);
    }
    save({id,title:name,name,kind,network:text('network',64),address:text('address',200),notes:text('notes',6000)});
  } else if(type==='digitalAsset') {
    // 虚拟资产：买断的软件/游戏/永久空间有残值，订阅只算年化成本，预付余额按余额算。
    // 三类放在同一个集合里，靠 billing 区分——避免「订阅」「游戏」「软件」各开一张表。
    const kind=text('kind')||'other';if(!Object.hasOwn(DIGITAL_KINDS,kind))fail('请选择资产类型');
    const billing=text('billing')||'perpetual';if(!Object.hasOwn(DIGITAL_BILLING,billing))fail('请选择授权方式');
    const s=status(DIGITAL_STATUS);
    const money=v=>{const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=1e9?Math.round(n*100)/100:0;};
    const price=money(input.price),balance=money(input.balance),marketValue=money(input.marketValue),renewPrice=money(input.renewPrice);
    const cycle=text('renewCycle');if(cycle&&!['monthly','yearly','once'].includes(cycle))fail('请选择续费周期');
    const expiresAt=day('expiresAt');
    save({id,...(text('purchaseGroupKey',180)?{purchaseGroupKey:text('purchaseGroupKey',180)}:{}),title:title(),kind,billing,platform:text('platform',80),account:text('account',120),
      purchasedAt:day('purchasedAt'),price,expiresAt,renewCycle:cycle,renewPrice,balance,marketValue,
      transferable:input.transferable===true||input.transferable==='true',status:s,notes:text('notes',6000)});
  } else if(type==='tripLogLink') {
    const tripID=text('tripID'),logID=text('logID');
    if(tripID&&!next.trips.some(r=>r.id===tripID))fail('未找到旅行');
    const i=next.logs.findIndex(r=>r.id===logID&&r.kind==='expense');if(i<0)fail('请选择一笔已有支出');
    const previous=next.logs[i].tripID;
    if(input.expectedTrip!==undefined&&(previous||'')!==input.expectedTrip)fail('账单归属已变化，请刷新后重试。');
    const visitID=text('visitID',80);
    if(visitID&&!next.trips.find(t=>t.id===tripID)?.routeStops?.some(s=>s.visitID===visitID))fail('找不到该站点，请先保存路线。');
    if(previous&&tripID&&previous!==tripID)fail('这笔支出已属于其他行程，请先取消原关联。');
    next.trips=next.trips.map(t=>{
      if(t.id!==previous&&t.id!==tripID)return t;
      const spendLinks=(t.spendLinks||[]).filter(l=>l.logID!==logID);
      if(t.id===tripID&&visitID)spendLinks.push({logID,visitID});
      // afterTripChange advances the plan version when it records the link event.
      return {...t,spendLinks,updatedAt:now};
    });
    if((previous||'')!==tripID)next.logs[i]={...next.logs[i],tripID:tripID||undefined};
    // 流水移出行程后，票据上的账单关联一并解除。
    next.trips=next.trips.map(trip=>trip.id!==tripID&&(trip.tickets||[]).some(item=>item.logID===logID)?{...trip,tickets:trip.tickets.map(item=>item.logID===logID?{...item,logID:''}:item)}:trip);
  }
  return true;
}

// ── 深度分析：贷款模拟 / 保障矩阵（纯函数，供页面与测试共用） ──
// 等额本息：月供 M、月利率 r、余额 P 时，期数 n = -ln(1-Pr/M)/ln(1+r)。
// 月供不足以覆盖当月利息时永远还不清，返回 null 由界面如实说明。
export function prepaymentSimulation({ remaining, annualRate, monthlyPayment }, extraMonthly = 0) {
  const P = Number(remaining) || 0;
  const M = Number(monthlyPayment) || 0;
  const extra = Math.max(0, Number(extraMonthly) || 0);
  if (P <= 0 || M <= 0) return null;
  const r = Number(annualRate) > 0 ? Number(annualRate) / 100 / 12 : 0;
  const monthsOf = (balance, payment) => {
    if (payment <= 0) return null;
    if (r === 0) return Math.ceil(balance / payment);
    if (balance * r >= payment) return null;
    return Math.ceil(-Math.log(1 - (balance * r) / payment) / Math.log(1 + r));
  };
  const base = monthsOf(P, M);
  if (base === null) return null;
  const baseInterest = M * base - P;
  if (extra <= 0) return { baseMonths: base, baseInterest, fastMonths: base, fastInterest: baseInterest, savedMonths: 0, savedInterest: 0, payoffDate: null };
  const fast = monthsOf(P, M + extra);
  if (fast === null) return { baseMonths: base, baseInterest, fastMonths: null, fastInterest: null, savedMonths: 0, savedInterest: 0, payoffDate: null };
  const fastInterest = (M + extra) * fast - P;
  return { baseMonths: base, baseInterest, fastMonths: fast, fastInterest, savedMonths: base - fast, savedInterest: baseInterest - fastInterest };
}

// 家庭保障矩阵：按被保人汇总各险种保额，标记常见人身险的缺口。
export function policyPhase(row, today=financeDay()) {
  if (row.status !== 'active') return row.status;
  if (row.expiresAt && row.expiresAt < today) return 'expired';
  if (row.effectiveAt && row.effectiveAt > today) return 'pending';
  return 'active';
}

export function hasPremiumDue(row, today=financeDay()) {
  return ['active', 'pending'].includes(policyPhase(row,today)) && row.cycle !== 'single' &&
    Boolean(row.nextDueDate) && (!row.expiresAt || row.nextDueDate <= row.expiresAt);
}

export function insuranceCoverageMatrix(state, today=financeDay()) {
  const CORE_TYPES = { life: "寿险", critical: "重疾", medical: "医疗", accident: "意外" };
  const people = new Map();
  for (const policy of state.insurancePolicies || []) {
    if (policyPhase(policy,today) !== "active") continue;
    const name = (policy.insured || "").trim() || "未填写被保人";
    const entry = people.get(name) || { name, byType: {}, totalCoverage: 0, annualPremium: 0, policies: 0 };
    entry.policies += 1;
    entry.totalCoverage += Number(policy.coverage || 0);
    entry.annualPremium += Number(policy.premium || 0) * (policy.cycle === "monthly" ? 12 : policy.cycle === "single" ? 0 : 1);
    entry.byType[policy.insType] = (entry.byType[policy.insType] || 0) + Number(policy.coverage || 0);
    people.set(name, entry);
  }
  return [...people.values()].map(entry => ({
    ...entry,
    // 缺口只对「已有保单的人」提示核心人身险（寿/重疾/医疗/意外）；
    // 车险家财是财产险，不计入人身缺口判断。
    gaps: Object.entries(CORE_TYPES).filter(([type]) => !(entry.byType[type] > 0)).map(([, label]) => label),
  })).sort((a, b) => b.totalCoverage - a.totalCoverage);
}

// ── 药物：剩余可服天数与看板汇总（纯函数，供页面与测试共用） ──
// 只按「档案里的日消耗」线性推算，不做服药打卡；按需服用没有日均，返回 null 让界面如实说「—」。
export function medicationStockDays(row) {
  const daily = Number(row?.dailyUse) || 0;
  if (daily <= 0) return null;
  return Math.floor((Number(row?.stock) || 0) / daily);
}

const dayGap = (from, to) => Math.round((new Date(`${to}T12:00:00Z`) - new Date(`${from}T12:00:00Z`)) / 86_400_000);

export function medicationSnapshot(state, reference = new Date()) {
  const today = financeDay(reference);
  const all = Array.isArray(state?.medications) ? state.medications : [];
  // 库存告急与临近过期只看「服用中」：停用的药不需要补货提醒。
  const active = all.filter((row) => row.status === "active");
  const expiringIn = (row) => (row.expiresAt ? dayGap(today, row.expiresAt) : null);
  const lowStockRows = active.filter((row) => {
    const days = medicationStockDays(row);
    return days !== null && days <= MEDICATION_LOW_STOCK_DAYS && !(row.expiresAt && row.expiresAt < today);
  });
  const expiringSoonRows = active.filter((row) => {
    const days = expiringIn(row);
    const threshold=Math.min(180,Math.max(1,Number(row.remindBefore)||MEDICATION_EXPIRY_SOON_DAYS));
    return days !== null && days >= 0 && days <= threshold;
  });
  const expiredRows = all.filter((row) => {
    // 已停用的药不再计入「该清理」：它可能早就扔了，只是档案留着。
    if (row.status === "finished") return false;
    const days = expiringIn(row);
    return days !== null && days < 0;
  });
  return {
    total: all.length,
    active: active.length,
    lowStock: lowStockRows.length,
    lowStockRows,
    expiringSoon: expiringSoonRows.length,
    expiringSoonRows,
    expired: expiredRows.length,
    expiredRows,
    people: [...new Set(all.map((row) => String(row.forWhom || "").trim()).filter(Boolean))],
  };
}

// ── 网络拓扑：把 parentID 森林布局成 SVG 坐标（纯函数，供视图与测试共用） ──
// 叶子按序占位，父节点横向居中于子节点上方；孤岛（无上级的非出口设备）单独一排。
export const networkLocation = (device) => String(device.location || '').trim() || '家';

function validNetworkAddress(address) {
  if (address.includes(':')) {
    const ip=address.replace(/^\[|\]$/g,'');
    if(!/^[\da-f:.]+$/i.test(ip))return false;
    try { return Boolean(new URL('http://['+ip+']/').hostname); }
    catch { return false; }
  }
  if (/^\d+(\.\d+){3}$/.test(address)) {
    return address.split('.').every((part)=>/^(0|[1-9]\d{0,2})$/.test(part)&&Number(part)<=255);
  }
  return /^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)*[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(address);
}

export function networkParentCandidates(state,id) {
  const devices=state.networkDevices||[];
  if(!id)return devices.filter(row=>row.status!=='retired');
  const children=new Map();
  for(const row of devices){
    if(!children.has(row.parentID))children.set(row.parentID,[]);
    children.get(row.parentID).push(row.id);
  }
  const blocked=new Set([id]);
  const pending=[id];
  while(pending.length){
    for(const child of children.get(pending.pop())||[]){
      if(blocked.has(child))continue;
      blocked.add(child);
      pending.push(child);
    }
  }
  return devices.filter(row=>row.status!=='retired'&&!blocked.has(row.id));
}

/**
 * 拓扑布局：根居中、子树分列左右。
 *
 * 旧算法是「叶子横排、父节点居中」的经典树形布局，在 1 根 + 14 个孩子的家庭网络上
 * 会变成一条 2500px 的长龙，14 条连线还全部斜着交叉。家庭网络几乎都是星型，
 * 更适合「根在中间、设备分列两侧」：
 *   - 宽度只跟层级深度有关，不再随孩子数量线性增长；
 *   - 连线基本水平，不会跨过其他节点。
 */
export function networkGraph(state) {
  const devices=(state.networkDevices||[]).filter(r=>r.status!=='retired');
  const byID=new Map(devices.map(d=>[d.id,d]));
  const parentOf=new Map(devices.filter(row=>row.parentID&&byID.has(row.parentID)&&row.parentID!==row.id).map(row=>[row.id,row.parentID]));
  // Split a cycle in legacy imports for display only. The stored connections remain available for repair.
  const checked=new Set();
  for(const device of devices){
    const path=new Set();
    let cursor=device.id;
    while(cursor&&!checked.has(cursor)){
      if(path.has(cursor)){parentOf.delete(cursor);break;}
      path.add(cursor);
      cursor=parentOf.get(cursor);
    }
    for(const id of path)checked.add(id);
  }
  const childrenOf=new Map();
  for(const [id,parent] of parentOf){
    const list=childrenOf.get(parent)||[];
    list.push(byID.get(id));
    childrenOf.set(parent,list);
  }
  const sortKids=list=>list.slice().sort((a,b)=>(a.kind==='internet'?0:1)-(b.kind==='internet'?0:1)||String(a.title||'').localeCompare(String(b.title||''),'zh'));
  const roots=devices.filter(d=>!parentOf.has(d.id)).sort((a,b)=>(a.kind==='internet'?0:1)-(b.kind==='internet'?0:1)||String(a.title||'').localeCompare(String(b.title||''),'zh'));

  // 节点是「图标圆 + 名称 + IP」的竖排单元（不是三行小字的卡片）：
  // 宽 130 让两列设备收得紧，画布两侧留白，不会贴着卡片边。
  const NODE_W=130,NODE_H=96,ROW_GAP=8,COL_GAP=72,PAD=32,BLOCK_GAP=40;

  // 一侧展开成行序列：DFS 先序，父占一行，孩子接着往下排（保证孩子不会排到父上面）。
  const flattenSide=(list,baseDepth)=>{
    const rows=[];
    const walk=(items,depth)=>{
      for(const device of items){
        rows.push({device,depth});
        const kids=sortKids(childrenOf.get(device.id)||[]);
        if(kids.length)walk(kids,depth+1);
      }
    };
    walk(list,baseDepth);
    return rows;
  };

  // 直接子节点按子树规模对半分，避免一侧过重（14 个孩子 → 左 7 右 7）。
  const splitSides=kids=>{
    const weight=kid=>1+(childrenOf.get(kid.id)||[]).length;
    const total=kids.reduce((sum,kid)=>sum+weight(kid),0);
    const left=[],right=[];
    let acc=0;
    for(const kid of kids){
      if(acc+weight(kid)/2<=total/2){left.push(kid);acc+=weight(kid);}
      else right.push(kid);
    }
    return {left,right};
  };

  // 先算出所有块里左右两侧的最大深度，确定统一画布宽度与根的位置。
  const blocks=roots.map(root=>{
    const kids=sortKids(childrenOf.get(root.id)||[]);
    const {left,right}=splitSides(kids);
    return {root,kids,leftRows:flattenSide(left,1),rightRows:flattenSide(right,1)};
  });
  // 每侧最多两列：深链（光猫→路由→交换机→AP）如果每层各占一列，画布会横向失控。
  // 第三层起继续在第二列向下排，层级靠连线表达。
  const MAX_COLS=2;
  // 某一侧没有任何节点时列数为 0——否则单链会白留一列宽度。
  const colsOf=rows=>rows.length?Math.min(MAX_COLS,Math.max(...rows.map(r=>r.depth))):0;
  const leftCols=colsOf(blocks.flatMap(b=>b.leftRows));
  const rightCols=colsOf(blocks.flatMap(b=>b.rightRows));
  // maxDepth 是真实层级（可能有 4 层），leftCols/rightCols 是实际占用的列数（最多 2）。
  const realDepth=Math.max(0,...blocks.flatMap(b=>[...b.leftRows,...b.rightRows].map(r=>r.depth)));
  const width=PAD*2+NODE_W+(leftCols+rightCols)*(NODE_W+COL_GAP);
  const centerX=PAD+leftCols*(NODE_W+COL_GAP)+NODE_W/2;

  const nodes=[];const edges=[];
  let cursorY=PAD;

  for(const block of blocks){
    const rows=Math.max(block.leftRows.length,block.rightRows.length);
    const blockHeight=Math.max(rows*(NODE_H+ROW_GAP)-ROW_GAP,NODE_H);
    const rootY=block.kids.length===1?cursorY:cursorY+(blockHeight-NODE_H)/2;
    nodes.push({device:block.root,x:centerX-NODE_W/2,y:rootY,depth:0,side:'root',childCount:block.kids.length});

    const place=(list,side)=>{
      // 两侧行数常常不同（左侧多一个孙节点），各自垂直居中，避免一边顶天一边悬空。
      const rowsHeight=list.length*(NODE_H+ROW_GAP)-ROW_GAP;
      const top=cursorY+Math.max(0,(blockHeight-rowsHeight)/2);
      list.forEach((row,index)=>{
        const offset=Math.min(row.depth,MAX_COLS)*(NODE_W+COL_GAP);
        nodes.push({
          device:row.device,
          x:side==='left'?centerX-NODE_W/2-offset:centerX-NODE_W/2+offset,
          y:top+index*(NODE_H+ROW_GAP),
          depth:row.depth,
          side,
          childCount:(childrenOf.get(row.device.id)||[]).length,
        });
      });
    };
    place(block.leftRows,'left');
    place(block.rightRows,'right');
    cursorY+=blockHeight+BLOCK_GAP;
  }

  const nodeByID=new Map(nodes.map(row=>[row.device.id,row]));
  for(const [id,parent] of parentOf){
    const from=nodeByID.get(parent),to=nodeByID.get(id);
    if(from&&to)edges.push({from,to,linkType:to.device.linkType||'ethernet'});
  }
  const locations=[...new Set(devices.map(networkLocation))];
  return {
    nodes,edges,width,height:Math.max(cursorY-BLOCK_GAP+PAD,NODE_H+PAD*2),
    nodeSize:{width:NODE_W,height:NODE_H},
    maxDepth:realDepth,cols:Math.max(leftCols,rightCols),
    stats:{total:devices.length,online:devices.filter(d=>d.status==='online').length,offline:devices.filter(d=>d.status==='offline').length,locations,roots:roots.length},
  };
}

export function networkSiteNames(state) {
  const fromSites = (state?.networkSites || []).map((site) => String(site.name || site.title || '').trim()).filter(Boolean);
  const fromDevices = (state?.networkDevices || []).map(networkLocation);
  return [...new Set([...fromSites, ...fromDevices])];
}

/** 某个环境下的设备数与在线数，给筛选 chips 与分组标题用。 */
export function networkSiteSummary(state, name) {
  const devices = (state?.networkDevices || []).filter((d) => d.status !== 'retired' && networkLocation(d) === name);
  return { total: devices.length, online: devices.filter((d) => d.status === 'online').length };
}
