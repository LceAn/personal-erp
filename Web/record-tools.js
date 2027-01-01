import {policyKey} from './billing-sources.js?v=20270101.12';
import {renewalBook,renewalWindow} from './renewal-match.js?v=20270101.12';
import {policyTerm} from './policy-terms.js?v=20270101.12';
import { RECORD_ORDERS } from './record-orders.js?v=20270101.12';
import {premiumMonths} from './record-scenes.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { financeDay, addFinanceDays } from './recurrence.js?v=20270101.12';
import { investmentSnapshot } from './investment-view.js?v=20270101.12';
import { formatMoney, possessionSavingsSnapshot } from './model.js?v=20270101.12';
import {
  POLICY_STATUS, POLICY_TYPES, POLICY_CYCLES, HOLDING_TYPES, MEDICATION_UNITS, MEDICATION_STATES,
  HEALTH_TYPES, DONATION_CAUSES, PET_COST_TYPES, VEHICLE_COST_TYPES, LOAN_TYPES,
  VISION_STATES, policyPhase, hasPremiumDue, medicationSnapshot, medicationStockDays,
} from './life-model.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalized=value=>String(value??'').normalize('NFKC').trim().toLocaleLowerCase();
const descDate=(a,b)=>String(b.date).localeCompare(String(a.date))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||''));
const byDate=key=>(a,b)=>(a[key]||'9999').localeCompare(b[key]||'9999');
const byName=(a,b)=>a.title.localeCompare(b.title,'zh-CN',{numeric:true});
const sum=(rows,key)=>rows.reduce((n,row)=>n+(Number(row[key])||0),0);
const amountDesc=(a,b)=>b.amount-a.amount||descDate(a,b);
const yearsFor=(rows,today)=>[...new Set([today.slice(0,4),...rows.map(row=>String(row.date).slice(0,4)).filter(x=>/^\d{4}$/.test(x))])].sort().reverse();
const yearOptions=years=>years.map(year=>[year,year+' 年']);
const statuses={...POLICY_STATUS,pending:'待生效'};
export const VISION_KINDS={goal:'生活目标',experience:'想体验',subscription:'计划订阅',shopping:'购物愿望'};
export const VISION_PRIORITY={high:'优先安排',medium:'普通',low:'稍后考虑'};
export const DESK_VIEWS=Object.keys(RECORD_ORDERS);

// 列表、筛选小计、CSV 必须指向同一批行，档案页的总览另按明确写出的时间或家庭范围计算。
export function recordSelection(view,state,filter='all',options={},reference=new Date()){
  const today=financeDay(reference),nowYear=today.slice(0,4);
  const accounts=new Map((state.accounts||[]).map(row=>[row.id,row.name]));
  const terms=normalized(options.query).split(/\s+/).filter(Boolean);
  const matches=(...values)=>{
    if(!terms.length)return true;
    const text=normalized(values.join(' '));
    return terms.every(term=>text.includes(term));
  };
  const mode=options.mode||'all',period=options.period||'all',order=options.order||'default';
  const result={view,filter,query:options.query||'',mode,period,order,month:options.month||'',controls:[]};
  const select=(key,label,choices)=>result.controls.push({key,label,choices});
  const sortBy=(rows,methods)=>{
    select('order','排序',Object.entries(RECORD_ORDERS[view]));
    return rows.sort(Object.hasOwn(methods,order)?methods[order]:methods.default);
  };
  const finish=(rows,title,placeholder,columns,cell,summary='')=>Object.assign(result,{rows,title,placeholder,columns,cell,summary});
  if(view==='visions'){
    const planned=(state.possessions||[]).filter(row=>row.purchaseStatus==='planned').map(row=>{
      const savings=possessionSavingsSnapshot(state,row,reference);
      return {id:row.id,kind:'shopping',title:row.name,status:'active',priority:'medium',
        notes:row.notes,targetDate:savings.targetDate,targetAmount:savings.target,savings};
    });
    const all=[...(state.visions||[]),...planned];
    const overdue=row=>row.status==='active'&&row.targetDate&&row.targetDate<today;
    const active=all.filter(row=>row.status==='active');
    const priority=row=>({high:1,medium:2,low:3})[row.priority]||2;
    const stage=row=>({active:1,paused:2,completed:3,archived:4})[row.status]||5;
    const byTarget=(a,b)=>stage(a)-stage(b)||byDate('targetDate')(a,b)||priority(a)-priority(b);
    Object.assign(result,{all,active,planned,late:active.filter(overdue).length,
      upcoming:active.filter(r=>r.targetDate>=today).sort(byTarget)[0]});
    const rows=all.filter(row=>{
      if(!matches(row.title,row.notes,row.savings?.fundingAccount?.name,VISION_KINDS[row.kind],VISION_STATES[row.status],row.targetDate))return false;
      if(filter==='archived')return row.status==='archived';
      if(row.status==='archived'||filter!=='all'&&row.kind!==filter)return false;
      return mode==='all'||(mode==='late'?overdue(row):row.status===mode);
    });
    if(filter!=='archived')select('mode','愿景进度',[['all','所有进度'],['active','进行中'],['late','已过目标日'],['paused','暂缓'],['completed','已实现']]);
    else result.mode='all';
    sortBy(rows,{default:byTarget,priority:(a,b)=>priority(a)-priority(b)||byTarget(a,b),
      cost:(a,b)=>(b.targetAmount||0)-(a.targetAmount||0)||byTarget(a,b),name:byName});
    const budget=sum(rows.filter(row=>row.status==='active'),'targetAmount');
    return finish(rows,'愿景','搜索愿景、备注或日期',['名称','类型','进度','优先级','目标日','参考预算','实现日期','备注'],
      r=>[r.title,VISION_KINDS[r.kind],VISION_STATES[r.status],VISION_PRIORITY[r.priority],r.targetDate,r.targetAmount||'',r.completedAt,r.notes],
      budget?'进行中预算 '+formatMoney(budget):'');
  }
  if(view==='insurance'){
    const book=renewalBook(state);
    const all=(state.insurancePolicies||[]).map(row=>{
      const bill=row.id&&book.get(policyKey(row.id)),period=bill&&renewalWindow(bill,today);
      return {...row,status:policyPhase(row,today),term:policyTerm(state,row),period,
        checking:Boolean(period?.reviewDays.length),receipt:bill?.payments[0]};
    });
    const due=row=>hasPremiumDue(row,today)&&!row.period?.reviewDays.includes(row.nextDueDate);
    const until=addFinanceDays(today,90);
    result.premiums=premiumMonths(state.insurancePolicies||[],today,book);
    const dueThisMonth=result.premiums.find(row=>row.key===result.month);
    result.periodDays=new Map(dueThisMonth?.occurrences.map(r=>[r.id,r.day]));
    if(options.member&&options.insType)result.group=options.member+' · '+(POLICY_TYPES[options.insType]||'其他');
    const rows=all.filter(r=>(filter==='all'||filter===r.status)&&
      (!result.month||dueThisMonth?.ids.includes(r.id))&&
      (!result.group||r.insType===options.insType&&(r.insured?.trim()||'未填写被保人')===options.member)&&
      matches(r.title,r.insured,r.insurer,r.beneficiary,r.notes,POLICY_TYPES[r.insType])&&
      (mode==='checking'?r.checking:mode==='expiring'?r.term.open&&(r.term.changed||r.expiresAt<=until):
        mode==='overdue'?due(r)&&r.nextDueDate<today:mode==='upcoming'?due(r)&&r.nextDueDate>=today&&r.nextDueDate<=until:mode==='unnamed'?!r.insured:true));
    select('mode','缴费与资料',[['all','所有保单'],['checking','保费待核对'],['expiring','保障待处理'],['upcoming','90 天内待缴'],['overdue','缴费日已过'],['unnamed','待补被保人']]);
    sortBy(rows,{default:(a,b)=>(due(a)?a.nextDueDate:'9999').localeCompare(due(b)?b.nextDueDate:'9999'),coverage:(a,b)=>b.coverage-a.coverage,expires:byDate('expiresAt')});
    result.all=all;
    return finish(rows,'保单','搜索保单、被保人、保险公司',['名称','被保人','险种','保险公司','状态','缴费周期','保费','保额',result.month?'所选缴费日':'下一缴费日','保障到期日','实付核对','后续保障'],
      r=>[r.title,r.insured,POLICY_TYPES[r.insType],r.insurer,statuses[r.status],POLICY_CYCLES[r.cycle],r.premium,r.coverage,result.month?result.periodDays.get(r.id):due(r)?r.nextDueDate:'',r.expiresAt,
        r.checking?'保费待核对':r.receipt?.resolved?'已关联流水':'',r.term.linked?'已续保':r.term.ended?'本次不续保':r.term.changed?'待核对':''],
      result.month?'预计缴费 '+formatMoney(sum(rows,'premium')):'生效保额 '+formatMoney(sum(rows.filter(r=>r.status==='active'),'coverage')));
  }
  if(view==='investments'){
    const snapshot=investmentSnapshot(state,reference);
    const rows=snapshot.rows.filter(r=>(filter==='all'||r.item.holdType===filter)&&matches(r.item.title,HOLDING_TYPES[r.item.holdType],r.currency,r.item.currency,accounts.get(r.item.accountID),r.item.notes)&&
      (mode==='incomplete'?r.value==null||r.cost==null||!r.rated||r.valuationAge!=='current':mode==='profit'?r.gain>0:mode==='loss'?r.gain<0:true));
    select('mode','持仓情况',[['all','全部持仓'],['incomplete','待补或更新'],['profit','浮盈'],['loss','浮亏']]);
    sortBy(rows,{default:(a,b)=>(b.valueCNY??-1)-(a.valueCNY??-1),old:(a,b)=>(a.item.valuedAt||'').localeCompare(b.item.valuedAt||''),name:(a,b)=>byName(a.item,b.item)});
    result.snapshot=snapshot;
    const valued=rows.filter(row=>row.valueCNY!=null);
    return finish(rows,'持仓','搜索标的、币种、账户',['名称','资产类型','数量','原币','成本价','现价','估值日期','原币市值','原币浮盈亏','折合人民币'],
      r=>[r.item.title,HOLDING_TYPES[r.item.holdType],r.quantity,r.currency,r.item.costPrice,r.value==null?'':r.item.currentPrice,r.item.valuedAt,r.value,r.gain,r.valueCNY==null?'':Number(r.valueCNY.toFixed(2))],
      valued.length?'已估值 '+formatMoney(sum(valued,'valueCNY')):'');
  }
  if(view==='loans'){
    const rows=(state.loans||[]).filter(row=>(filter==='all'||filter===row.loanType)&&matches(row.title,row.location,row.notes,accounts.get(row.accountID),LOAN_TYPES[row.loanType]));
    sortBy(rows,{default:()=>0,start:byDate('startDate'),rate:(a,b)=>b.rate-a.rate});
    return finish(rows,'贷款档案','搜索贷款、地区、关联账户',['名称','类型','关联账户','放款日','期限（月）','合同本金','登记年利率（%）','登记月供'],r=>[r.title,LOAN_TYPES[r.loanType],accounts.get(r.accountID),r.startDate,r.termMonths,r.principal,r.rate,r.monthlyPayment]);
  }
  if(view==='medications'){
    const snapshot=medicationSnapshot(state,reference);
    const ids=rows=>new Set(rows.map(r=>r.id));
    const low=ids(snapshot.lowStockRows),expired=ids(snapshot.expiredRows),soon=ids(snapshot.expiringSoonRows);
    const urgency=r=>expired.has(r.id)?0:low.has(r.id)?1:soon.has(r.id)?2:r.status==='active'?3:4;
    const groups={active:r=>r.status==='active',low:r=>low.has(r.id),soon:r=>soon.has(r.id),expired:r=>expired.has(r.id),finished:r=>r.status!=='active'};
    const rows=(state.medications||[]).filter(r=>(!Object.hasOwn(groups,filter)||groups[filter](r))&&matches(r.title,r.forWhom,r.spec,r.prescriber,r.notes));
    sortBy(rows,{default:(a,b)=>urgency(a)-urgency(b)||byDate('expiresAt')(a,b),expiry:byDate('expiresAt'),name:byName});
    result.snapshot=snapshot;
    return finish(rows,'药品清单','搜索药名、用药人、规格',['药品','用药人','规格','登记状态','库存','单位','剩余天数（估算）','有效期'],
      r=>[r.title,r.forWhom,r.spec,MEDICATION_STATES[r.status],r.stock,MEDICATION_UNITS[r.stockUnit],r.status==='active'&&!expired.has(r.id)?medicationStockDays(r):'',r.expiresAt]);
  }
  if(view==='health'||view==='donations'){
    const health=view==='health';
    const all=(health?state.healthRecords:state.donations)||[];
    const years=yearsFor(all,today);
    const year=years.includes(options.year)?options.year:nowYear;
    const scope=health||years.includes(options.year)?year:'';
    const month=String(options.month||'');
    const current=all.filter(row=>String(row.date).startsWith(scope));
    const rows=current.filter(r=>(!month||String(r.date).startsWith(month))&&
      (health ? (filter==='all'||filter===r.healthType)&&matches(r.title,r.institution,r.notes,HEALTH_TYPES[r.healthType])&&
        (mode==='paid'?r.costReimbursed>0:mode==='self'?r.costSelf>0:true)
       : (filter==='all'||filter===r.cause)&&matches(r.title,r.organization,r.notes,DONATION_CAUSES[r.cause])&&
        (mode==='receipt'?r.receipt:mode==='missing'?!r.receipt:true)));
    sortBy(rows,health?{default:descDate,self:(a,b)=>b.costSelf-a.costSelf||descDate(a,b),covered:(a,b)=>b.costReimbursed-a.costReimbursed||descDate(a,b)}
      :{default:descDate,amount:amountDesc});
    if(!health)select('year','捐赠年份',[['','历年记录'],...yearOptions(years)]);
    select('mode',health?'费用项目':'票据状态',health?[['all','全部费用'],['paid','有报销'],['self','有自费']]:[['all','全部票据'],['receipt','已取得票据'],['missing','待核对票据']]);
    const actual=rows.filter(row=>row.date<=today);
    Object.assign(result,{year:scope,chartYear:year,years,current,actual});
    return health?
      finish(rows,'健康记录','搜索项目、就诊机构、备注',['日期','项目','类型','机构','自费','报销'],r=>[r.date,r.title,HEALTH_TYPES[r.healthType],r.institution,r.costSelf,r.costReimbursed],actual.length?'自费 '+formatMoney(sum(actual,'costSelf'))+' · 报销 '+formatMoney(sum(actual,'costReimbursed')):''):
      finish(rows,'公益捐赠','搜索捐赠事项、机构、领域',['日期','捐赠事项','领域','捐赠机构','金额','已取得票据'],r=>[r.date,r.title,DONATION_CAUSES[r.cause],r.organization,r.amount,r.receipt?'是':'否'],actual.length?'已发生 '+formatMoney(sum(actual,'amount')):'');
  }
  if(view==='pets'||view==='vehicles'){
    const pet=view==='pets',types=pet?PET_COST_TYPES:VEHICLE_COST_TYPES;
    const id=pet?'petID':'vehicleID',profiles=new Map((state[view]||[]).map(row=>[row.id,row.title]));
    const selected=profiles.has(filter)?filter:'all';
    const costs=(pet?state.petCosts:state.vehicleCosts)||[];
    const prefix=period==='month'?today.slice(0,7):period==='year'?nowYear:'';
    const rows=costs.filter(row=>(selected==='all'||row[id]===selected)&&String(row.date).startsWith(prefix)&&
      (mode==='all'||row.costType===mode)&&matches(profiles.get(row[id]),row.title,types[row.costType],row.notes));
    if(pet)select('period','费用周期',[['all','全部时间'],['year','本年'],['month','本月']]);
    select('mode','费用类别',[['all','所有类别'],...Object.entries(types)]);
    sortBy(rows,{default:descDate,amount:amountDesc});
    return finish(rows,pet?'宠物开销':'用车费用','搜索费用、名称、备注',['日期',pet?'宠物':'车辆','费用','类别','金额'],r=>[r.date,profiles.get(r[id]),r.title,types[r.costType],r.amount],formatMoney(sum(rows,'amount')));
  }
  throw new TypeError('暂不支持这份档案');
}

export function recordToolbar(data){
  const {view,filter,query,mode,period,order,month,title,rows,summary,placeholder,controls}=data;
  const clear=data.group||query||filter!=='all'||mode!=='all'||period!=='all'||order!=='default'||month||(view==='donations'&&data.year);
  return `<div class="rd-tools" data-desk="${view}">
    <div class="rd-options">
      <label>${uiIcon('search')}<input type="search" data-life-search="${view}" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(query)}" maxlength="120" autocomplete="off"></label>
      ${controls.map(({key,label,choices})=>`<select data-desk-pick="${key}" aria-label="${label}">${choices.map(([id,text])=>`<option value="${esc(id)}"${data[key]===id?' selected':''}>${esc(text)}</option>`).join('')}</select>`).join('')}
      <button type="button" class="secondary-button rd-export" data-desk-export ${rows.length?'':'disabled'} aria-label="导出筛选后的${title} CSV">${uiIcon('file')}导出 CSV</button>
    </div>
    <div class="rd-feedback"><span role="status">${title} · ${rows.length} 条${summary&&rows.length?'　'+esc(summary):''}</span>
      ${data.group?`<span class="rd-month">${esc(data.group)}</span>`:''}${month?`<button class="rd-month"  type="button" data-desk-month="${esc(month)}">${esc(month)} ×</button>`:''}
      ${clear?'<button class="link-button" type="button" data-life-reset>清除筛选</button>':''}
    </div>
  </div>`;
}

// 保留负数和金额精度。自由文本始终作为字面量写入表格。
export function csvCell(value){
  let text=String(value??'');
  if(typeof value==='string'&&/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(text)&&!/^[-+]?\d+(?:\.\d+)?$/.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function recordCSV({columns,rows,cell}){
  return '\uFEFF'+[columns,...rows.map(cell)].map(row=>row.map(csvCell).join(',')).join('\r\n');
}
