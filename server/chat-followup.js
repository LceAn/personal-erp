import { recentConversationDrafts } from './chat-autonomy.js';

const explicit=/^(确认(?:入账)?|取消(?:这笔|记录)?)\s*[:,]?\s*(msg-[0-9a-f]{64}|[A-Za-z0-9_-]{32})(?=$|[\s,，、:：])(?:[\s,，、:：]+(.{1,60}))?$/u;
const draftWithAccount=/^(msg-[0-9a-f]{64}|[A-Za-z0-9_-]{32})[\s,，、:：]+([^?？。！!]{1,60})[。！!]?$/u;
const short=/^(确认(?:入账)?|取消(?:这笔|记录)?)\s*[:,]?\s*(?:(?:用|账户(?:是)?|从)\s*([^?？。！!]{1,60}))?[。！!]?$/u;
const accountOnly=/^(?:使用(?:的(?:是)?)?|用(?:的(?:是)?)?|从|(?:付款|扣款|支付)?账户(?:是|用|为)|换成|改用)\s*([^?？。！!，,]{1,60}?)(?:支付|付款|扣款)?[。！!]?$/u;
const accountName=value=>value?.replace(/^(?:使用(?:的(?:是)?)?|用(?:的(?:是)?)?|从|账户(?:是|为)?)[：:\s]*/u,'').trim();

export async function dingTalkFollowup(text,actor,input,store){
  if(actor.channel!=='dingtalk'||actor.scope==='chat-read')return null;
  const specified=text.match(explicit);
  if(specified)return {action:specified[1].startsWith('取消')?'cancel':'confirm',confirmationId:specified[2],accountName:accountName(specified[3])};
  const addressed=text.match(draftWithAccount);
  if(addressed)return {action:'confirm',confirmationId:addressed[1],accountName:accountName(addressed[2])};

  const ack=text.match(short),account=text.match(accountOnly);
  if(!ack&&!account)return null;
  const [latest,...earlier]=recentConversationDrafts(await store.load(),actor,input.conversationId,input.messageAt);
  if(!latest)return ack?{message:'请打开原草稿，或回复「确认 编号」。最近 30 分钟没有可继续处理的草稿。'}:null;
  if(latest.status==='pending'&&earlier.some(row=>row.status==='pending')){
    return {message:'本会话有多笔待确认记录。请点对应卡片的「确认」，或回复「确认 编号 账户名」指定一笔。'};
  }
  if(account&&latest.status!=='pending')return null;
  return {action:account?'account':ack[1].startsWith('取消')?'cancel':'confirm',confirmationId:latest.id,
    accountName:account?.[1]?.trim()||accountName(ack?.[2])};
}
