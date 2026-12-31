import { createHash } from 'node:crypto';
import { quickAmount, quickDate, QUICK_DATE_SOURCE } from '../Web/quick-entry.js';
import { financeDay } from '../Web/recurrence.js';

const passCue=/次卡|多次卡|计次卡|核销/u;
const requestCue=/用了|用掉|刷了|核销|扣掉|扣了/u;
const refused=/别(?:记|扣|核销)|不要|没(?:有)?(?:去|用|付|花)|未(?:用|付)|计划|准备|如果|可能|明天|后天|[?？]/u;
const countPhrase=/(?:用(?:了|掉)?|刷(?:了)?|核销(?:了)?|扣(?:掉|了)?)\s*(\d{1,2}|[一二两三四五六七八九十])\s*次(?!\s*(?:费|\d))/gu;
const countText={一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
const moneyPhrase=/(?:实付|付了|付费|支付(?:了)?|补(?:交|付)(?:了)?|花了|扣了|超时费?|加时费|场地费|停车费|租赁费)\s*[:：]?\s*(\d+(?:\.\d{1,2})?\s*(?:块(?:钱)?|元钱?)(?:\d(?:角|毛)?)?)(?!\d)/gu;
const financialWords=/付了|实付|付费|支付|补交|补付|花了|扣款|收费|超时费/u;
const datePhrase=new RegExp(QUICK_DATE_SOURCE,'gu');
const inputSchema={type:'object',additionalProperties:false,
  properties:{hobby:{type:'string'},feeTitle:{type:'string'},costType:{type:'string',enum:['venue','course','supplies','other']}},
  required:['hobby','feeTitle','costType']};
const digest=value=>createHash('sha256').update(value).digest('hex');
export const visitSourceKey=(hobbyID,passID,day,count,amount)=>digest(JSON.stringify([hobbyID,passID,day,count,amount||0]));
export const hobbyVisitRequested=text=>passCue.test(text)&&requestCue.test(text)&&!refused.test(text);

export async function planHobbyVisit(input,state,{token,resolveModel}={}){
  const text=input.text.normalize('NFKC').trim().replace(/今晨/gu,'今早');
  if(!hobbyVisitRequested(text))return null;
  const possible=state.hobbies.filter(row=>row.status!=='archived'&&row.name&&text.includes(row.name));
  const mentions=[...text.matchAll(countPhrase)].map(match=>countText[match[1]]||Number(match[1]));
  const count=mentions.length===1?mentions[0]:!mentions.length&&/核销(?:一下|这次)/u.test(text)?1:0;
  if(!count)return {error:'请说清这次用了几次次卡，例如「用了 1 次次卡」。'};
  const dates=[...new Set(text.match(datePhrase)||[])];
  const unsupportedDate=/上个月|上月|前几天|前几周|上周|上星期|下周|下星期/u.test(text.replace(datePhrase,''));
  const day=dates.length<=1&&!unsupportedDate?quickDate(dates[0]||'',input.messageAt):'';
  if(!day)return {error:'请明确次卡核销和本次费用属于同一天，或分开发送。'};
  if(possible.length!==1)return {error:'请说一下兴趣名称，例如「游泳用了一次次卡」，方便匹配账本里的档案。'};
  const amounts=[...text.matchAll(moneyPhrase)];
  const moneyTokens=[...text.matchAll(/\d+(?:\.\d+)?\s*(?:块钱?|元钱?)/gu)];
  if(moneyTokens.length!==amounts.length||amounts.length>1||financialWords.test(text)&&!amounts.length)return {error:'请明确本次实际支付的金额和用途，或把两笔费用分开发送。'};
  const amount=amounts.length?quickAmount(amounts[0][1]):null;
  if(amounts.length&&!amount)return {error:'请明确实际支付的人民币金额。'};

  const hobby=possible[0];
  const sourceKey=id=>visitSourceKey(hobby.id,id,day,count,amount);
  const existingPasses=new Set((state.chatCaptures||[]).filter(row=>row.owner===token?.userID&&row.tokenId===token?.id
    &&row.conversationId===input.conversationId&&(row.status!=='cancelled'||row.workflow?.receipt)
    &&row.workflow?.hobbyID===hobby.id&&row.workflow.sourceKey===sourceKey(row.workflow.passID)).map(row=>row.workflow.passID));
  const passes=(hobby.passes||[]).filter(row=>existingPasses.has(row.id)||Number(row.total)-Number(row.used||0)>=count
    &&(!row.startsAt&&!row.purchasedAt||financeDay(row.startsAt||row.purchasedAt)<=day)&&(!row.expiresAt||financeDay(row.expiresAt)>=day));
  const named=(hobby.passes||[]).filter(row=>row.name&&text.includes(row.name));
  const previous=passes.filter(row=>existingPasses.has(row.id));
  const options=named.length?passes.filter(row=>named.includes(row)):previous.length?previous:passes;
  const [pass]=options.length===1?options:[];
  if(!pass)return {error:options.length?'找到多张可用次卡，请带上本次使用的卡名。':'没找到有效且余次充足的次卡，本次还没有核销。'};

  const workflow={hobbyID:hobby.id,hobby:hobby.name,passID:pass.id,pass:pass.name,count,day,sourceKey:sourceKey(pass.id)};
  if(!amount)return {workflow,parser:'rules'};
  if(/超时|超时费/u.test(text))return {workflow,amount,title:hobby.name+'超时费',day,type:'venue',parser:'rules'};
  let hint,client;
  try{
    client=await resolveModel?.();
    hint=await client?.run({stage:'workflow',system:'拆分兴趣次卡核销与额外已发生费用。只提取原文中的兴趣名称和费项目名称。用途仅可为 venue 场地、course 培训、supplies 耗材或 other；严禁补写账户、金额或多笔支出。',
      text,schema:inputSchema,timeout:8000,tokens:120,context:1536});
  }catch{}
  const evidence=hint?.hobby===hobby.name&&typeof hint.feeTitle==='string'&&hint.feeTitle.length<=24&&text.includes(hint.feeTitle)
    &&[...hint.feeTitle].some(char=>/\p{Script=Han}/u.test(char));
  const type=evidence&&['venue','course','supplies','other'].includes(hint.costType)?hint.costType:'other';
  const title=hobby.name+(evidence?hint.feeTitle.replace(hobby.name,''):'附加费用');
  return {workflow,amount,title,day,type,parser:evidence?(client.cloud?'cloud':'ollama'):'rules',
    model:evidence?(client.cloud?client.label+' · '+client.model:client.model):undefined};
}
