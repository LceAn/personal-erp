import { recentConversationDrafts } from './chat-autonomy.js';
import { quickAmount, paymentCardMentions, QUICK_DATE_SOURCE, quickDate } from '../Web/quick-entry.js';

// A price by itself is never a new transaction. Keep only one unfinished
// turn for a private conversation. A topic change or expiration retires it.
const paymentName=/^(?:微信(?:零钱|钱包|余额)|支付宝余额(?:宝)?|余额宝|现金|(?:支付宝|蚂蚁)?花呗|(?:京东)?白条|微信分付)$/u;
function exactSource(text){
  if(paymentName.test(text))return true;
  const [card]=paymentCardMentions(text);
  return Boolean(card?.kind&&card.bank&&card.raw===text);
}
export function priceReply(text){
  const m=text.match(/^(?:(?:实付|一共|总共|花了|付了|金额|总价|实际是|就是|是)(?:是|为)?\s*:?\s*)?((?:¥\s*)?\d+(?:,\d{3})*(?:\.\d{1,2})?\s*(?:元钱?|块钱?|[万千百]元?)?(?:\d[角毛]?)?)(?:[,，\s]*(?:使用(?:的(?:是)?)?|用(?:的(?:是)?)?|刷(?:的(?:是)?)?)?\s*([^,，。!?？]{2,40}?)(?:支付|付款|扣款)?)?[。!！]?$/u);
  if(!m||m[2]&&!exactSource(m[2]))return null;
  const amount=quickAmount(m[1]);
  return amount?{amount,source:m[2]||''}:null;
}
export class ReceiptTurns{
  #turns=new Map();
  take(key,input,now){
    const turn=this.#turns.get(key);
    if(!turn)return null;
    if(turn.expires<=now){this.#turns.delete(key);return null;}
    const delta=Date.parse(input.messageAt)-Date.parse(turn.at);
    if(delta<0)return null;
    if(delta>600000){this.#turns.delete(key);return null;}
    this.#turns.delete(key);
    return turn;
  }
  keep(key,input,turn,now){
    if(!input.messageId)return;
    for(const [id,row] of this.#turns)if(row.expires<=now)this.#turns.delete(id);
    if(this.#turns.size>=1000)this.#turns.delete(this.#turns.keys().next().value);
    const previous=this.#turns.get(key);
    if(previous&&Date.parse(previous.at)>Date.parse(input.messageAt))return;
    this.#turns.set(key,{...turn,at:input.messageAt,expires:now+600000});
  }
}


const correction=new RegExp('^(?:这笔|上笔|刚才那笔|刚才那次|消费日期|日期|时间)?\\s*(?:其实|实际)?(?:是|改到|改成|改为|算到|记在|记到)?\\s*('+QUICK_DATE_SOURCE+')(?:的)?(?:消费|花|买|付|支付|去|游|核销|发生)(?:的|了)?[。!！]?$|^(?:日期|时间|这笔|上笔)?(?:是|改到|改成|改为|算到|记在|记到)\\s*('+QUICK_DATE_SOURCE+')(?:的)?[。!！]?$','u');
const explicit=/^(确认(?:入账)?|取消(?:这笔|记录)?)\s*[:,]?\s*(msg-[0-9a-f]{64}|[A-Za-z0-9_-]{32})(?=$|[\s,，、:：])(?:[\s,，、:：]+(.{1,60}))?$/u;
const draftWithAccount=/^(msg-[0-9a-f]{64}|[A-Za-z0-9_-]{32})[\s,，、:：]+([^?？。！!]{1,60})[。！!]?$/u;
const short=/^(确认(?:入账)?|取消(?:这笔|记录)?)\s*[:,]?\s*(?:(?:用|账户(?:是)?|从)\s*([^?？。！!]{1,60}))?[。！!]?$/u;
const accountOnly=/^(?:使用(?:的(?:是)?)?|用(?:的(?:是)?)?|从|(?:付款|扣款|支付)?账户(?:是|用|为)|换成|改用)\s*([^?？。！!，,]{1,60}?)(?:支付|付款|扣款)?[。！!]?$/u;
const accountName=value=>value?.replace(/^(?:使用(?:的(?:是)?)?|用(?:的(?:是)?)?|从|账户(?:是|为)?)[：:\s]*/u,'').trim();

export async function dingTalkFollowup(text,actor,input,store,turn,isReport=false){
  if(actor.channel!=='dingtalk'||actor.scope==='chat-read')return null;
  const specified=text.match(explicit);
  if(specified)return {action:specified[1].startsWith('取消')?'cancel':'confirm',confirmationId:specified[2],accountName:accountName(specified[3])};
  const addressed=text.match(draftWithAccount);
  if(addressed)return {action:'confirm',confirmationId:addressed[1],accountName:accountName(addressed[2])};

  // Digits in a reference and 支付 in 支付宝 can look like a new expense.
  // Explicit draft references have priority over the record classifier.
  if(isReport)return null;
  const change=/是|改|记到|记在|算到|的[。!！]?$/u.test(text)&&text.match(correction);
  const ack=text.match(short),account=text.match(accountOnly);
  const name=(account?.[1]||ack?.[2]||text).replace(/[。！!]$/u,'').trim();
  const source=turn?.requiresAccount&&exactSource(name)?name:'';
  if(!ack&&!account&&!source&&!change)return null;
  const [latest,...earlier]=recentConversationDrafts(await store.load(),actor,input.conversationId,input.messageAt);
  if(change){
    const date=quickDate(change[1]||change[2],input.messageAt);
    if(!date)return {message:'请选择已发生的日期。'};
    if(!latest||!turn?.id||![latest.id,latest.recordId].includes(turn.id)||Date.parse(input.messageAt)-Date.parse(turn.at)>600000)
      return {message:'没有能确定归属的近期记录。请打开对应记录核对日期，未改动账本。'};
    if(latest.status==='recorded')return {message:'「'+latest.preview.title+'」已入账，原日期为 '+latest.preview.date+'。请在流水里核对后修改，未重复入账。'};
    if(latest.status==='cancelled'&&!latest.workflow?.receipt)return {message:'这笔已取消，没有修改日期。'};
    return {action:'reschedule',confirmationId:latest.id,date};
  }
  if(!latest)return ack?{message:'请打开原草稿，或回复「确认 编号」。最近 30 分钟没有可继续处理的草稿。'}:null;
  if(source&&turn.id===latest.id&&latest.status==='pending'&&!ack?.[1]?.startsWith('取消')){
    if(ack?.[1]?.startsWith('确认'))return {action:'confirm',confirmationId:latest.id,accountName:source};
    // Only the immediately preceding prompt can turn an unqualified account
    // name into a continuation. Older drafts still require an explicit ID.
    if(actor.captureMode==='auto'&&['unspecified','onlyAccount','possible','paymentRail','ambiguous','unmatched','cardUnmatched'].includes(latest.reason)){
      return {action:'confirm',confirmationId:latest.id,accountName:source};
    }
    return {action:'account',confirmationId:latest.id,accountName:source};
  }
  if(!ack&&!account)return null;
  if(latest.status==='pending'&&earlier.some(row=>row.status==='pending')){
    return {message:'本会话有多笔待确认记录。请点对应卡片的「确认」，或回复「确认 编号 账户名」指定一笔。'};
  }
  if(account&&latest.status!=='pending')return null;
  return {action:account?'account':ack[1].startsWith('取消')?'cancel':'confirm',confirmationId:latest.id,
    accountName:account?.[1]?.trim()||accountName(ack?.[2])};
}
