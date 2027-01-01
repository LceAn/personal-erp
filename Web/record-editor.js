import {financeDay} from './recurrence.js?v=20270101.12';
import {formatMoney} from './model.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

// 第四项为 true 的字段组保留在表单里。新增时可按需打开，有历史信息时默认展开。
export const EDIT_SECTIONS = {
  movie:[
    ['film','影片与观看',['title','kind','status','watchedAt','format','rating']],
    ['info','作品资料',['director','genre','year','runtime','doubanRating'],true],
    ['edit','观后感与备注',['notes'],true],
  ],
  book:[
    ['book','书籍',['title','author','status','category']],
    ['target','阅读进度',['totalPages','currentPage','startedAt','finishedAt','rating','doubanRating']],
    ['edit','阅读笔记',['notes'],true],
  ],
  vision:[
    ['target','愿景',['title','kind','status','priority','targetAmount','targetDate','completedAt']],
    ['edit','行动计划与记录',['notes'],true],
  ],
  policy:[
    ['shield','保障信息',['title','insType','status','insured','coverage']],
    ['calendar','缴费与效期',['cycle','premium','nextDueDate','singlePaidOn','paymentAccountID','effectiveAt','expiresAt']],
    ['file','保险公司与合同',['insurer','policyNumber','beneficiary','notes'],true],
  ],
  holding:[
    ['trend','持仓信息',['title','holdType','accountID','quantity','currency']],
    ['chart','成本与估值',['costPrice','currentPrice','valuedAt']],
    ['file','备注',['notes'],true],
  ],
  healthRecord:[
    ['health','健康记录',['title','healthType','date','institution']],
    ['wallet','费用与报销',['costSelf','costReimbursed']],
    ['edit','诊断与备注',['notes'],true],
  ],
  medication:[
    ['pill','药品与用药人',['title','medType','dosageForm','forWhom','status']],
    ['box','库存与效期',['stock','stockUnit','dailyUse','frequency','expiresAt','remindBefore','prescribedAt']],
    ['file','规格与来源',['spec','dosage','prescriber','notes'],true],
  ],
  pet:[['paw','成员档案',['title','species','breed','birthday','adoptedAt']],['edit','备注',['notes'],true]],
  petCost:[['wallet','宠物费用',['title','petID','costType','amount','date']],['edit','备注',['notes'],true]],
  donation:[['heart','公益记录',['title','cause','organization','amount','date','receipt']],['edit','备注',['notes'],true]],
  pensionRecord:[['shield','养老金',['year','contribution','accountValue','note']]],
  digitalAsset:[
    ['cloud','资产与授权',['title','kind','billing','status','platform','account']],
    ['wallet','购入与续费',['purchasedAt','price','expiresAt','renewCycle','renewPrice','balance']],
    ['file','转让与备注',['marketValue','transferable','notes'],true],
  ],
};

export function editorGroups(type,item,fields){
  return EDIT_SECTIONS[type].map(([icon,title,keys,optional])=>{
    const inner=`<div class="form-grid">${keys.map(key=>fields[key]).join('')}</div>`;
    const heading=uiIcon(icon)+title;
    if(!optional)return `<section class="rd-edit-section"><h3>${heading}</h3>${inner}</section>`;
    const open=keys.some(key=>Boolean(item[key]));
    return `<details class="rd-edit-section" ${open?'open':''}><summary>${heading}${uiIcon('chevron')}</summary>${inner}</details>`;
  }).join('');
}

const currencyChoices=['人民币','美元','港币','日元','欧元','英镑'];
const requiredFields={
  holding:['quantity'],healthRecord:['date'],medication:['expiresAt'],
  petCost:['petID','amount','date'],vehicleCost:['vehicleID','amount','date'],
  donation:['amount','date'],pensionRecord:['year'],phone:['number'],loan:['accountID','termMonths','principal'],
};
const dateFields={book:'finishedAt',movie:'watchedAt',vision:'completedAt'};
const bindings=new WeakMap();
export function bindRecordEditor(root,type,item,state){
  bindings.get(root)?.abort();
  const controller=new root.ownerDocument.defaultView.AbortController();
  bindings.set(root,controller);
  const {signal}=controller;
  const field=key=>root.querySelector('#life-'+key);
  const value=key=>field(key)?.value||'';
  const n=key=>Number(value(key))||0;
  const required=(key,on=true)=>{const el=field(key);if(el)el.required=on;};
  function toggle(key,active){
    const el=field(key);
    if(!el)return;
    // 旧档案中额外填过的字段仍可见、可改；未保存的切换不销毁输入值。
    const visible=active||Boolean(item?.[key])&&(key!=='renewCycle'||item.billing==='subscription')&&(key!==dateFields[type]||item.status===value('status'));
    el.closest('label').hidden=!visible;
    el.disabled=!visible;
    if(!visible)el.required=false;
  }
  function suggest(key,items){
    const el=field(key);if(!el)return;
    const list=document.createElement('datalist');
    list.id='life-choices-'+key;
    for(const text of new Set(items.filter(Boolean)))list.append(new Option(text,text));
    el.setAttribute('list',list.id);
    el.after(list);
  }
  for(const name of requiredFields[type]||[])required(name);
  const date=field('date');
  if(date&&!item&&!date.value)date.value=financeDay();
  if(type==='holding'){
    for(const key of ['quantity','costPrice','currentPrice']){
      field(key).step='any';
      field(key).max=key==='quantity'?'1000000000000':'1000000000';
    }
    const currency=field('currency');
    if(!currency.value)currency.value='人民币';
    suggest('currency',[...currencyChoices,...Object.keys(state.exchangeRates||{})]);
  }
  if(type==='medication'){
    suggest('forWhom',['本人',...(state.medications||[]).map(row=>row.forWhom)]);
    if(!value('remindBefore')&&!item)field('remindBefore').value='30';
    Object.assign(field('remindBefore'),{step:'1',min:'1',max:'180'});
  }
  if(type==='pensionRecord'){
    const year=field('year');
    year.min='1900';
    if(!year.value&&!item)year.value=financeDay().slice(0,4);
  }
  if(type==='pet')suggest('species',['猫','狗','兔','鸟','鱼',...(state.pets||[]).map(row=>row.species)]);
  if(type==='policy'){
    suggest('insured',['本人',...(state.insurancePolicies||[]).map(row=>row.insured)]);
    suggest('insurer',(state.insurancePolicies||[]).map(row=>row.insurer));
  }
  if(type==='healthRecord')suggest('institution',(state.healthRecords||[]).map(row=>row.institution));
  if(type==='donation')suggest('organization',(state.donations||[]).map(row=>row.organization));
  if(type==='book'){
    suggest('category',['文学','社科','传记','历史','艺术','科普','技术',...(state.books||[]).map(row=>row.category)]);
    for(const key of ['currentPage','totalPages'])field(key).step='1';
    Object.assign(field('doubanRating'),{max:'10',step:'0.1'});
  }
  const hintAt={book:'totalPages',healthRecord:'costSelf',holding:'currentPrice',medication:'stock',policy:'premium',digitalAsset:'price'};
  const hint=document.createElement('p');
  hint.className='rd-editor-note span-two';
  hint.setAttribute('role','status');
  if(hintAt[type])field(hintAt[type])?.closest('.form-grid')?.append(hint);
  function update(event){
    const status=value('status');
    const finishKey=dateFields[type];
    if(finishKey){
      const completed=status===(type==='movie'?'watched':'completed');
      toggle(finishKey,completed);
      required(finishKey,completed);
      if(completed&&!value(finishKey)&&(!event||event.target===field('status')))field(finishKey).value=financeDay();
    }
    if(type==='book'){
      const planned=status==='planned',completed=status==='completed';
      toggle('currentPage',!planned&&!completed);
      toggle('startedAt',!planned);
      toggle('rating',!planned);
      field('currentPage').max=n('totalPages')||100000;
      hint.textContent=completed?'读完后会计入对应日期的回顾和成就。':planned?'开始阅读后可随时更新页数。':n('totalPages')?`已读 ${Math.floor(n('currentPage')/n('totalPages')*100)}% · 剩余 ${Math.max(0,n('totalPages')-n('currentPage'))} 页`:'总页数可在下次阅读时补充。';
    }else if(type==='movie'){
      toggle('rating',status==='watched');
    }else if(type==='policy'){
      const recurring=value('cycle')!=='single'&&status==='active';
      const complete=item?.billingAnchor&&item.cycle===value('cycle')&&!item.nextDueDate&&item.expiresAt&&item.expiresAt===value('expiresAt');
      toggle('nextDueDate',recurring);required('nextDueDate',recurring&&!complete);
      toggle('singlePaidOn',value('cycle')==='single');field('singlePaidOn').max=financeDay();
      hint.textContent=value('cycle')==='single'?'填实付日期后可关联已有流水。留空不会推算付款。':
        complete?'合同内的缴费已处理完毕。':recurring&&n('premium')>0?'按缴费周期折合每年 '+formatMoney(n('premium')*(value('cycle')==='monthly'?12:1)):'保费和保障额度至少填写一项。';
    }else if(type==='healthRecord'){
      const self=n('costSelf'),repaid=n('costReimbursed');
      hint.textContent=self+repaid>0?`医疗总花费 ${formatMoney(self+repaid)} · 已报销 ${Math.round(repaid/(self+repaid)*100)}%`:'自付和已报销金额分开填，至少填一项。';
    }else if(type==='medication'){
      required('stock',n('dailyUse')>0);
      hint.textContent=n('dailyUse')>0&&value('stock')?`按已填消耗量估算，库存可用 ${Math.floor(n('stock')/n('dailyUse'))} 天。`:'按需使用时可以留空每日消耗量。';
    }else if(type==='holding'){
      if(event?.target===field('currentPrice')&&value('currentPrice')&&!value('valuedAt'))field('valuedAt').value=financeDay();
      const total=n('quantity')*n('currentPrice');
      hint.textContent=value('currentPrice')&&n('quantity')?`当前市值 ${total.toLocaleString('zh-CN',{maximumFractionDigits:2})} ${value('currency')}`:'暂缺现价可以先保存，不会按零元计算亏损。';
    }else if(type==='digitalAsset'){
      const subscription=value('billing')==='subscription';
      toggle('renewCycle',subscription||Boolean(item?.renewPrice));
      toggle('renewPrice',subscription);
      toggle('balance',value('billing')==='prepaid'||value('kind')==='credit');
      toggle('expiresAt',value('billing')!=='perpetual');
      hint.textContent=subscription?'续费只做提醒，不自动扣款。':'购入金额用于档案统计，不另记支出。';
    }
  }
  update();
  root.addEventListener('input',event=>{
    const error=root.closest('form')?.querySelector('#life-error');
    if(error)error.textContent='';
    update(event);
  },{signal});
  root.addEventListener('change',update,{signal});
  root.addEventListener('invalid',event=>{
    const details=event.target.closest('details');
    if(details)details.open=true;
    const error=root.closest('form')?.querySelector('#life-error');
    if(error&&!error.textContent&&event.target.validity.valueMissing){
      const label=event.target.closest('label')?.firstChild?.textContent.trim();
      if(label)error.textContent=(event.target.tagName==='SELECT'?'请选择':'请填写')+label;
    }
  },{capture:true,signal});
}
