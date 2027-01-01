import {spendingAmount, refundAmount} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {AI_SPEND_TAG, AI_SKIP_TAG} from './record-options.js?v=20270101.12';

// Specific services only. An AI-enabled device, an app store, or the channel
// that captured the transaction is not evidence of paying for AI.
const services = [
  ['ChatGPT', /\bchat[\s-]*gpt(?:\b|plus|pro|team|go)|\bgpt[\s-]*(?:plus|pro|team|4o?\b|5\b)/i],
  ['OpenAI', /\bopen[\s-]*ai(?:\b|api)|\bcodex\b|\bsora\s*(?:pro|plus|订阅|会员|点数)/i],
  ['DeepSeek', /\bdeep[\s-]*seek(?:\b|api)|深度求索/i],
  ['Claude', /\b(?:claude(?:\b|code|pro|max)|anthropic\b)/i],
  ['Gemini', /\bgemini(?:\b|advanced|pro)|\bgoogle\s*ai\s*(?:pro|ultra|plus|studio)\b|\bnotebooklm\b/i],
  ['Kimi', /\bkimi(?:\b|vip|plus|code)|月之暗面|moonshot\s*ai\b/i],
  ['阿里云百炼', /百炼\s*(?:coding|大模型|模型|api|平台|套餐|充值)|(?:阿里云|阿里巴巴|通义)\s*百炼|\bmodel\s*studio\b.{0,12}\balibaba\b/i],
  ['通义千问', /通义千问|通义灵码|千问\s*(?:会员|api|订阅)|\bqwen\b/i],
  ['硅基流动', /硅基流动|\bsilicon(?:cloud|flow)\b/i],
  ['OpenRouter', /\bopenrouter\b/i],
  ['Cursor', /\bcursor(?:\b|pro|ultra)/i],
  ['GitHub Copilot', /\bgithub[\s-]*copilot\b/i],
  ['Copilot', /\b(?:microsoft\s*|微软\s*)?copilot\b/i],
  ['Perplexity', /\bperplexity(?:\b|pro)/i],
  ['Grok', /\b(?:super)?grok\b|\bx\.ai\b/i],
  ['智谱', /智谱(?:清言|华章|开放平台|ai|大模型|编程|api)|\b(?:chatglm|glm[\s-]*coding)\b/i],
  ['火山方舟', /火山方舟|火山引擎.{0,10}(?:大模型|豆包|方舟)/i],
  ['豆包', /豆包\s*(?:ai|会员|订阅|大模型|api|专业版)/i],
  ['MiniMax', /\bminimax\b|海螺\s*ai\b/i],
  ['Midjourney', /\bmidjourney\b/i],
  ['可灵', /可灵\s*(?:ai|会员|订阅|灵感值)/i],
  ['即梦', /即梦\s*(?:ai|会员|订阅|积分)/i],
  ['Suno', /\bsuno\b/i],
  ['Windsurf', /\bwindsurf\b/i],
  ['Trae', /\btrae(?:\b|pro)/i],
  ['Manus', /\bmanus(?:\b|pro)/i],
  ['秘塔', /秘塔(?:ai|搜索|写作)/i],
  ['文心一言', /文心一言|百度千帆大模型/i],
  ['扣子', /扣子(?:空间|编程|专业版|会员|积分)|\bcoze\b/i],
  ['ElevenLabs', /\belevenlabs\b/i],
  ['其他 AI', /(?:^|[^a-z])ai\s*(?:订阅|会员|工具费|服务费|模型|大模型|算力|点数|绘画会员|编程助手|助手订阅|开销)|大模型\s*(?:推理|服务费|接口|调用|api|充值)|\bllm\s*(?:api|token|充值)/i],
];
// Most ledger entries are unrelated. Reject them in a single scan.
const knownService=new RegExp(services.map(([,pattern])=>pattern.source).join('|'),'i');
const normal = value => String(value||'').normalize('NFKC').trim();
const cents = value => Math.round(value*100);
const excludedProduct = /等多件|合并(?:付款|支付|订单)|组合订单|培训|课程|教程|图书|书籍|入门到|实体书|周边|纪念品|手机壳|鼠标垫|耳机|硬盘|内存条|音箱|笔记本电脑|学习机|显卡|键盘|数据线|(?:给|为).{0,15}的(?:配件|设备)/u;
const usage = /(?:\bapi\b|调用|充值|点数|算力|tokens?\b|预付|用量|余额包|按量|额度包|credits?\b)/i;
const subscription = /订阅|会员|续费|续订|月费|年费|包月|包年|月卡|年卡|季卡|vip|coding\s*plan|plus|premium|\b(?:pro|max|team|ultra|go)\b/i;
const types = ['订阅会员','API 与用量','其他服务'];

function identify(log, profiles, commitment) {
  const tags=Array.isArray(log.tags)?log.tags:[];
  if(tags.includes(AI_SKIP_TAG))return null;
  const manual=tags.includes(AI_SPEND_TAG);
  if(!manual&&log.kind==='fixedAssetPurchase')return null;
  const text=normal([log.title,log.counterparty,log.statementMemo,log.memo,log.transactionCategory,log.category,
    log.purchaseLink?.name,log.purchaseAutomation?.name,commitment?.name,
    ...profiles.flatMap(p=>[p.name,p.title,p.provider,p.platform,p.plan])]
    .filter(Boolean).join(' · '));
  if(!manual&&(!knownService.test(text)||excludedProduct.test(text)))return null;
  const service=services.find(([,pattern])=>pattern.test(text))?.[0];
  if(!manual&&!service)return null;
  const type=usage.test(text)?types[1]:subscription.test(text)||log.renewalReceipt||log.purchaseAutomation?.kind==='membership'||
    log.purchaseLink?.kind==='membership'||profiles.some(p=>p.billing==='subscription')?types[0]:
    ['硅基流动','OpenRouter','火山方舟'].includes(service)?types[1]:types[2];
  return {service:service||'其他 AI',type,manual};
}

// Refunds follow their original expense, but affect the period in which
// money was returned. This matches monthlyStats, including across years.
function summarize(rows){
  const byService=new Map(),byType=new Map();
  let paid=0,refunds=0,count=0;
  for(const row of rows){
    if(row.refund)refunds-=row.cents;
    else {paid+=row.cents;count++;}
    const group=byService.get(row.service)||{service:row.service,net:0,rows:[]};
    group.net+=row.cents;
    group.rows.push(row);
    byService.set(row.service,group);
    byType.set(row.type,(byType.get(row.type)||0)+row.cents);
  }
  return {paid,refunds,net:paid-refunds,count,
    groups:[...byService.values()].sort((a,b)=>b.net-a.net||a.service.localeCompare(b.service,'zh-CN')),
    types:types.filter(type=>byType.has(type)).map(type=>({type,net:byType.get(type)}))};
}

const reports=new WeakMap();
export function aiSpending(state, today=financeDay()){
  // The same immutable ledger feeds the overview, subscriptions and receipts.
  // Discard groupings on day rollover, account/rate corrections or new arrays.
  const refs=[state.logs,state.logs?.length,state.memberships,state.commitments,state.digitalAssets,state.accounts,state.exchangeRates];
  const cached=reports.get(state);
  if(cached?.today===today&&refs.every((value,i)=>cached.refs[i]===value))return cached.data;
  const data=buildReport(state,today);
  reports.set(state,{today,refs,data});
  return data;
}
function buildReport(state,today){
  const members=new Map((state.memberships||[]).map(m=>[m.id,m]));
  const plans=new Map((state.commitments||[]).map(p=>[p.id,p]));
  const sources=new Map();
  // Use links as context only. List prices, estimates and renewal reminders
  // have no cash effect and must not create a second payment.
  for(const item of [...members.values(),...(state.digitalAssets||[])]){
    const ids=Array.isArray(item.sourceLogIDs)?item.sourceLogIDs:[];
    for(const id of new Set([...ids,item.sourceLogID])){
      if(!id)continue;
      if(!sources.has(id))sources.set(id,[]);
      sources.get(id).push(item);
    }
  }
  const originals=new Map(),rows=[],returns=[];
  for(const log of state.logs||[]){
    if(!log.id||!log.occurredAt||!Array.isArray(log.entries))continue;
    if(log.kind==='purchaseRefund'&&log.refundOfID){returns.push(log);continue;}
    if(!['expense','fixedAssetPurchase','commitmentTrigger'].includes(log.kind)||originals.has(log.id))continue;
    const plan=plans.get(log.commitmentID);
    if(log.kind==='commitmentTrigger'&&(plan?.kind==='income'||plan?.kind==='debtService'||log.tags?.includes('debtService')))continue;
    const profiles=sources.get(log.id)||[];
    const member=members.get(log.renewalReceipt?.memberID)||log.purchaseAutomation?.kind==='membership'&&members.get(log.purchaseAutomation.profileID);
    if(member&&!profiles.includes(member))profiles.push(member);
    const match=identify(log,profiles,plan);
    if(!match)continue;
    const day=financeDay(log.occurredAt);
    if(!day||day>today)continue;
    const amount=cents(spendingAmount(state,log));
    if(!(amount>0))continue;
    originals.set(log.id,match);
    rows.push({...match,id:log.id,day,title:log.title||match.service,cents:amount,refund:false});
  }
  const seen=new Set();
  for(const log of returns){
    const match=originals.get(log.refundOfID);
    if(!match||seen.has(log.id))continue;
    const day=financeDay(log.occurredAt);
    if(!day||day>today)continue;
    const amount=cents(refundAmount(state,log));
    if(!(amount>0))continue;
    seen.add(log.id);
    rows.push({...match,id:log.id,day,title:log.title||'退款',cents:-amount,refund:true});
  }
  rows.sort((a,b)=>b.day.localeCompare(a.day));
  return {today,all:summarize(rows),year:summarize(rows.filter(r=>r.day.slice(0,4)===today.slice(0,4))),
    month:summarize(rows.filter(r=>r.day.slice(0,7)===today.slice(0,7)))};
}
