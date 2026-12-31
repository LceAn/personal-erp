import { hobbyVisitRequested, planHobbyVisit } from './hobby-workflow.js';
import { modelOperation } from './model-journal.js';
import { createHash, randomBytes } from 'node:crypto';
import { CHAT_CHANNELS, QUICK_DATE_SOURCE, quickDate, isQuickAccount, matchesQuickAccount, cardFitsReference, paymentCardMentions, parseQuickEntry, validQuickDay } from '../Web/quick-entry.js';
import {isMealCard} from '../Web/record-options.js';
import { financeDay } from '../Web/recurrence.js';
import { describePurchase } from '../Web/purchase-automation.js';
import { ingestTransaction } from './integrations.js';
import { existingChat, inspectChatCard, pendingChatCards, reviewChat, saveAutonomousChat } from './chat-autonomy.js';
import { isInstallmentReport, isInstallmentPurchase, installmentPurchaseDetails, isWalletFunding, normalizePaymentText, parseExplicitPurchase, simplePurchase, parseCardPurchase, parseInstallmentReport, parseWalletUtilityPayment, structuredChatInterpreter } from './chat-ollama.js';

const TTL=10*60_000;
const LIMIT=1200;
const fail=(message,statusCode=422)=>{throw Object.assign(new Error(message),{statusCode});};
const identity=value=>typeof value==='string'&&/^[^\s\p{C}]{1,180}$/u.test(value);
const eventKey=(channel,sender,conversation,message)=>'msg-'+createHash('sha256').update(JSON.stringify([channel,sender,conversation,message])).digest('hex');
export function assertChatActor(input,token){
  if(!input||typeof input!=='object'||Array.isArray(input))fail('请求体必须是 JSON 对象');
  const {channel,senderId,conversationId,chatType}=input;
  const browser=channel==='web'&&token.id==='web:'+token.userID;
  const connector=channel==='mcp'&&token.senderId===token.id;
  if((!browser&&!connector&&!Object.hasOwn(CHAT_CHANNELS,channel))||channel!==token.channel||token.scope==='read')fail('令牌未绑定此消息渠道',403);
  if(!identity(senderId)||senderId!==token.senderId)fail('发送者不在此连接的允许范围内',403);
  if(chatType!=='private'||!identity(conversationId))fail('财务助手只接收已绑定用户的单聊',403);
}
export const validMessageTime=(value,now)=>typeof value==='string'
  &&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,3})?(Z|[+\-]\d{2}:\d{2})$/.test(value)
  &&validQuickDay(value.slice(0,10))&&Number.isFinite(Date.parse(value))&&Date.parse(value)<=now+300_000;

export class ChatCapture {
  constructor(models){this.pending=new Map();this.preparing=new Map();this.models=models;}

  handle(input,token,store,reauthorize){
    return modelOperation(token,input,()=>this.handleMessage(input,token,store,reauthorize));
  }

  async handleMessage(input, token, store, reauthorize=async()=>{}){
    assertChatActor(input,token);
    const {action,conversationId}=input;
    const ding=token.channel==='dingtalk',card=ding&&conversationId==='dingtalk-card';
    if(ding&&action==='menu'){
      return {ok:true,status:'menu',canRead:token.assistantRead===true,canWrite:token.scope!=='chat-read',
        canIncome:token.scope==='income-expense',canReview:token.scope!=='chat-read'&&token.accountMode==='auto'};
    }
    if(token.scope==='chat-read')fail('此令牌仅允许查询',403);
    const now=Date.now();
    for(const [id,draft] of this.pending)if(draft.expiresAt<=now)this.pending.delete(id);
    if(action==='preview'||action==='capture'&&token.accountMode==='auto')return this.preview(input,token,store,now,reauthorize);
    const autoDing=ding&&token.accountMode==='auto';
    if(autoDing&&action==='drafts'&&!card){
      await reauthorize();
      return pendingChatCards(await store.load(),token,conversationId);
    }
    if(!['confirm','cancel'].includes(action)&&!(autoDing&&(action==='account'||card&&['inspect','revise'].includes(action))))
      fail('请选择 capture、preview、confirm 或 cancel');
    const confirmationId=typeof input.confirmationId==='string'?input.confirmationId:'';
    await reauthorize();
    if(token.accountMode==='auto'){
      let conversation=conversationId;
      if(card){
        const state=await store.load();
        if(action==='inspect')return inspectChatCard(state,confirmationId,token);
        const row=state.chatCaptures?.find(item=>item.id===confirmationId&&item.tokenId===token.id&&item.owner===token.userID&&item.senderId===token.senderId&&item.channel===token.channel);
        if(!row)fail('找不到这张卡片关联的草稿',404);
        conversation=row.conversationId;
      }
      return reviewChat(store,{id:confirmationId,accountName:input.accountName,action,token,conversationId:conversation,
        ...(card?{accountChoice:input.accountChoice,expectedRevision:input.cardRevision,
          ...(action==='revise'?{edits:input.edits}:{})}:{})});
    }
    const draft=this.pending.get(confirmationId);
    if(!draft)fail('草稿已失效，请重新发送记账消息',410);
    if(draft.tokenId!==token.id||draft.conversationId!==conversationId)fail('本会话不能处理该草稿',403);
    const image=draft.photo?{fromImage:true,imageId:draft.photo.id}:{};
    if(action==='cancel'){
      if(draft.submission||draft.recorded)fail('这笔草稿已提交，请在账本查看结果',409);
      draft.cancelled=true;
      return {ok:true,status:'cancelled',...image,...(ding?{draftId:confirmationId,preview:draft.reply.preview}:{})};
    }
    if(draft.cancelled)fail('草稿已取消，请重新发送记账消息',410);
    const retry=Boolean(draft.submission);
    if(!draft.submission)draft.submission=this.commit(draft,token,store)
      .then(receipt=>{draft.recorded=true;return receipt;})
      .finally(()=>{draft.submission=null;});
    const receipt=await draft.submission;
    return {...receipt,...image,duplicate:retry||receipt.duplicate,status:'recorded',...(ding?{draftId:confirmationId,preview:draft.reply.preview}:{})};
  }

  async preview(input,token,store,now,reauthorize){
    const {messageId,messageAt,text,conversationId}=input;
    if(!identity(messageId))fail('必须保留平台原始消息 ID');
    if(!validMessageTime(messageAt,now))fail('消息需要有效、带时区的平台时间');
    if(typeof text!=='string')fail('只接受单条文字消息');
    const externalId=eventKey(token.channel,token.senderId,conversationId,messageId);
    const fingerprint=createHash('sha256').update(JSON.stringify([messageAt,text])).digest('hex');
    if(token.accountMode==='auto'){
      const prior=existingChat(await store.load(),externalId,token,fingerprint);
      if(prior)return prior;
    }
    const existing=[...this.pending.values()].find(draft=>draft.tokenId===token.id&&draft.entry.externalId===externalId);
    const key=token.id+':'+externalId;
    const preparing=this.preparing.get(key);
    if((existing&&existing.fingerprint!==fingerprint)||(preparing&&preparing.fingerprint!==fingerprint))fail('同一消息 ID 的内容发生变化，请保留原始事件',409);
    if(existing)return existing.cancelled?{ok:true,status:'cancelled'}:existing.reply;
    if(preparing){
      const reply=await preparing.promise;
      return reply.status==='recorded'?{...reply,duplicate:true}:reply;
    }
    if(this.pending.size+this.preparing.size>=LIMIT)fail('当前草稿过多，请稍后重试',429);
    const promise=this.createDraft(input,token,store,externalId,fingerprint,reauthorize).finally(()=>this.preparing.delete(key));
    this.preparing.set(key,{fingerprint,promise});
    return promise;
  }

  async createDraft(input,token,store,externalId,fingerprint,reauthorize){
    const {text,messageAt}=input;
    const auto=token.accountMode==='auto';
    const normalized=normalizePaymentText(text);
    // The native form supplies a single, explicit quick entry. Always use the
    // deterministic parser and require a separate review, even on auto tokens.
    if(input.cardForm===true&&token.channel==='dingtalk'&&input.action==='preview'){
      const parsed=parseQuickEntry(text,{now:messageAt});
      if(!parsed.ok)return {ok:false,status:'needs_input',field:parsed.field,error:parsed.error};
      if(parsed.draft.accountName)fail('请在草稿中核对账户，表单仅支持填写收支明细。');
      if(parsed.draft.kind==='income'&&token.scope!=='income-expense')fail('此连接只允许记录支出',403);
      await reauthorize();
      if(!auto)return this.boundDraft(store,{input,token,externalId,fingerprint,brief:parsed.draft,parser:'template',normalized});
      return saveAutonomousChat(store,{id:externalId,input,token,fingerprint,brief:parsed.draft,action:'preview',parser:'template'});
    }
    if(['dingtalk','web'].includes(token.channel)&&hobbyVisitRequested(normalized)){
      if(!auto||token.scope!=='income-expense')return {ok:false,status:'needs_input',field:'permission',error:'此连接需要自主选账户及收支授权才能处理次卡与关联消费。'};
      const plan=await planHobbyVisit({...input,text:normalized},await store.load(),{
        token,resolveModel:()=>this.models.resolve(token.userID),
      });
      if(plan.error)return {ok:false,status:'needs_input',field:'workflow',error:plan.error};
      const {workflow,amount,title,day,type,parser,model}=plan;
      await reauthorize();
      return saveAutonomousChat(store,{id:externalId,input,token,fingerprint,action:input.action,model,parser,
        brief:{workflow,amount,title,date:day||workflow.day,kind:'expense',category:'娱乐',categorySource:'explicit',hobbyCostType:type}});
    }
    if(/饭卡|餐卡/u.test(normalized)){
      const problem=error=>({ok:false,status:'needs_input',field:'meal',error});
      if(!auto)return problem('饭卡请使用自主选账户模式或在支付方式中登记。');
      const cards=(await store.load()).accounts.filter(a=>isMealCard(a)&&!a.archived);
      const matches=cards.filter(a=>normalized.includes(a.name));
      const card=matches.length===1?matches[0]:cards.length===1?cards[0]:null;
      if(!card)return problem(cards.length?'请写明饭卡全名。':'请先在支付方式添加饭卡。');
      const dateText=normalized.match(/昨天|今天|前天|昨晚|今早|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]|\d{4}-\d{1,2}-\d{1,2}|[上本这]?(?:周|星期)[一二三四五六日天]/u)?.[0]||'';
      const date=quickDate(dateText,messageAt);
      const stripped=normalized.replace(dateText,'').replace(card.name,'饭卡');
      const values=stripped.match(/\d+(?:\.\d+)?/gu)||[];
      const amount=Number(values[0]),charge=/充(?:值|了|入|进)?|转入|转到/u.test(stripped);
      if(!date||values.length!==1||!(amount>0&&amount<=1e9)||!/^\d+(\.\d{1,2})?$/.test(values[0])||
          /[万千百角毛分美欧]|押金|退|没|不|余额不足|明天|后天|打算|准备|计划|多少|查询|还有|剩下|剩余|以后|如果|下周|未付|待付|预计|手机|话费|电费|[?？+-]|[0-9][日号]/u.test(stripped.replace(/元/g,''))||
          !charge&&!/消费|刷|吃|[早午晚]餐|花(?!呗)|支付|[饭餐]卡付/u.test(stripped))
        return problem('请一次写一笔已发生的饭卡交易，例如「花呗给饭卡充值 200 元」或「刷饭卡午餐 15 元」。押金与退卡在饭卡页处理。');
      const title=charge?card.name+' · 充值':(normalized.match(/早餐|午餐|晚餐|早饭|午饭|晚饭|夜宵/u)?.[0]||'食堂用餐');
      await reauthorize();
      return saveAutonomousChat(store,{id:externalId,input,token,fingerprint,action:input.action,parser:'template',
        brief:{title,amount,date,kind:'expense',category:charge?'饭卡往来':'餐饮',categorySource:'explicit',mealCardID:card.id,mealCharge:charge}});
    }
    if(isWalletFunding(normalized))return {ok:false,status:'needs_input',field:'kind',error:'给自己的支付余额充值属于账户转账，请在收支账本选择「转账」。'};
    const purchase=isInstallmentPurchase(normalized)?installmentPurchaseDetails(normalized):null;
    if(purchase?.error)return purchase.error;
    if(purchase&&!auto)return {ok:false,status:'needs_input',field:'kind',error:'新开信用卡分期请使用网页财务助手或启用自主选账户的机器人。'};
    const installment=!purchase&&isInstallmentReport(normalized);
    const installmentDraft=installment?parseInstallmentReport(normalized,messageAt):null;
    const purchaseDraft=purchase?parseCardPurchase(purchase.receipt,messageAt,{allowOrderTotal:true}):null;
    const billDraft=!installment&&!purchase?parseWalletUtilityPayment(normalized,messageAt):null;
    const creditDraft=!installment&&!purchase&&!billDraft?parseExplicitPurchase(normalized,messageAt):null;
    const creditSubscription=creditDraft?.ok&&describePurchase(creditDraft.draft,{description:normalized})?.kind==='membership'?creditDraft:null;
    if(installment&&!auto)return {ok:false,status:'needs_input',field:'kind',error:'分期消息请通过网页财务助手或启用自主选账户的机器人处理。'};
    let client;
    const ordinary=auto&&!installment&&!purchase&&!billDraft&&!creditDraft;
    const candidate=ordinary?simplePurchase(normalized,messageAt):null;
    const cardEvidence=ordinary&&token.channel==='dingtalk'?parseCardPurchase(normalized,messageAt):null;
    const fallback=candidate?.ok?candidate:cardEvidence;
    // Unknown products may need AI classification and durable-asset linkage.
    const direct=candidate?.ok&&candidate.draft.categorySource==='default'?null:candidate;
    const directCard=cardEvidence?.draft?.categorySource==='suggested'?cardEvidence:null;
    const known=installmentDraft||purchaseDraft||billDraft||creditSubscription||direct||directCard;
    let parsed=known,offlineCard=null;
    if(!parsed){
      const result=await this.models.tryModels(token.userID,
        worker=>structuredChatInterpreter(worker.run)(purchase?.receipt||normalized,messageAt,{
          allowAccountReview:auto,timeout:fallback?.ok?14000:token.channel==='dingtalk'?(worker.backup?10000:18000):45000}),
        answer=>answer?.ok||!answer?.inference||answer?.field==='account'||fallback?.ok&&answer?.inference==='unavailable');
      client=result.client;
      parsed=result.value;
      if(!fallback?.ok&&!client&&result.error)return {ok:false,status:'needs_input',field:'model',error:'当前模型连接无法读取，请检查模型设置后重试。'};
      if(!parsed&&!client&&!installment&&!purchase)offlineCard=parseCardPurchase(normalized,messageAt);
    }
    // Trust an independently complete receipt over a failed extraction, but
    // never let a rejected model response authorize a write.
    if(!known&&fallback?.ok&&!parsed?.ok){
      parsed=fallback;
      client=undefined;
    }
    const model=client?(client.cloud?client.label+' · '+client.model:client.model+(client.backup?' · 备用':'')):undefined;
    const parser=client?(client.cloud?'cloud':'ollama'):'template';
    if(installment&&!installmentDraft&&!client)return {ok:false,status:'needs_input',field:'model',error:'这笔分期需要补充信息。请写明商品、已付金额和实际扣款账户，或连接 AI 模型后重试。'};
    if(purchase&&!purchaseDraft&&!client)return {ok:false,status:'needs_input',field:'text',error:'请按「买了什么，花了多少，分几期，用哪张信用卡」补全订单信息。'};
    parsed||=offlineCard||creditDraft||parseQuickEntry(normalized,{now:messageAt});
    if(!parsed.ok)return {ok:false,status:'needs_input',field:parsed.field,error:parsed.error,...(parsed.item?{item:parsed.item,payment:parsed.payment,stem:parsed.stem}:{}),
      ...(token.channel==='dingtalk'&&parsed.item?{itemDate:quickDate(parsed.stem?.match(new RegExp('^'+QUICK_DATE_SOURCE,'u'))?.[0]||'',messageAt)}:{}),
      ...(parsed.inference?{recognition:{parser,model,inference:parsed.inference}}:{})};
    const brief={...parsed.draft,installment,cardInstallmentTerms:purchase?.terms,verifiedCardPurchase:Boolean(offlineCard||purchaseDraft||directCard),
      verifiedPurchase:Boolean(direct),verifiedWalletBill:Boolean(billDraft),verifiedCreditSubscription:Boolean(creditSubscription)};
    if((installment||purchase)&&brief.kind!=='expense')return {ok:false,status:'needs_input',field:'kind',error:'请写明实际付款的分期项目、金额及付款账户。'};
    if(purchase&&Math.round(brief.amount*100)<purchase.terms)return {ok:false,status:'needs_input',field:'amount',error:'订单总额需足以分摊到每一期。'};
    if(brief.kind==='income'&&token.scope!=='income-expense')fail('此连接只允许记录支出',403);
    if(auto){
      await reauthorize();
      return saveAutonomousChat(store,{id:externalId,input,token,fingerprint,brief,action:input.action,model,parser});
    }
    return this.boundDraft(store,{input,token,externalId,fingerprint,brief,parser,model,normalized});
  }

  async boundDraft(store,{input,token,externalId,fingerprint,brief,parser,model,normalized,photo}){
    const {messageAt,conversationId}=input;
    const state=await store.load();
    if(photo){
      // Bound drafts expire in memory. Until confirmation the saved picture
      // remains reviewable so expiry or a restart never strands the original.
      for(const [key,p] of this.pending){
        if(p.expiresAt<=Date.now())this.pending.delete(key);
        else if(!p.cancelled&&!p.recorded&&p.tokenId===token.id&&p.entry.externalId===externalId)return p.reply;
      }
      if(this.pending.size+this.preparing.size>=LIMIT)fail('当前草稿过多，请稍后重试',429);
    }
    const allowed=token.accountIDs||[token.accountID];
    const accounts=state.accounts.filter(account=>allowed.includes(account.id)&&isQuickAccount(account,brief.kind));
    const cards=paymentCardMentions(normalized);
    const matches=cards.length ? accounts.filter(account=>cards.length===1&&cardFitsReference(account,cards[0])&&account.lastFour===cards[0].suffix) : brief.accountName?accounts.filter(account=>matchesQuickAccount(account,brief.accountName)):accounts.filter(account=>account.id===token.accountID);
    if(matches.length!==1)return {ok:false,status:'needs_input',field:'account',error:'找不到唯一且已授权的收支账户，请检查连接配置或用 @ 指定实际账户'};
    const [bound]=matches;
    const occurredAt=brief.date===financeDay(messageAt)?new Date(messageAt).toISOString():brief.date+'T09:00:00+08:00';
    const confirmationId=randomBytes(24).toString('base64url');
    const expiresAt=Date.now()+TTL;
    const entry={externalId,accountID:bound.id,kind:brief.kind,amount:brief.amount,title:brief.title,category:brief.category,occurredAt,...(brief.merchant?{memo:brief.merchant,purchaseMerchant:brief.merchant}:{})};
    const reply={ok:true,status:'pending_confirmation',confirmationId,expiresAt:new Date(expiresAt).toISOString(),
      preview:{kind:entry.kind,title:entry.title,amount:entry.amount,currency:'CNY',category:entry.category,date:brief.date,account:bound.name,accountSource:brief.accountName?'specified':'default',categorySource:brief.categorySource,parser,...(model?{model}:{}),...(brief.merchant?{merchant:brief.merchant}:{})}};
    if(photo)Object.assign(reply,{fromImage:true,imageId:photo.id});
    this.pending.set(confirmationId,{tokenId:token.id,conversationId,entry,expiresAt,fingerprint,reply,messageAt,model,photo,submission:null});
    return reply;
  }

  async commit(draft,token,store){
    let receipt;
    await store.update(current=>{
      const image=draft.photo&&current.purchaseScreenshots?.find(r=>r.id===draft.photo.id&&r.owner===token.userID&&
        r.tokenId===token.id&&r.conversationId===draft.conversationId&&r.senderId===token.senderId&&!r.deleted);
      if(draft.photo&&!draft.recorded&&(!image||image.status!=='review'||image.revision!==draft.photo.revision))
        fail('图片已变化，旧草稿已失效，请从「待处理图片」核对。',410);
      const outcome=ingestTransaction(current,draft.entry,token,{chatChannel:token.channel,ai:Boolean(draft.model)});
      receipt=outcome.result;
      if(!receipt.duplicate){
        const {preview}=draft.reply;
        const at=new Date().toISOString();
        const audit={id:draft.entry.externalId,owner:token.userID,channel:token.channel,senderId:token.senderId,fingerprint:draft.fingerprint,
          status:'recorded',recordId:receipt.id,preview:{...preview,accountID:draft.entry.accountID},accountEvidence:preview.accountSource,
          operation:'chat-confirm',createdAt:at,resolvedAt:at,messageAt:draft.messageAt,model:draft.model};
        const next={...outcome.state,chatCaptures:[...(Array.isArray(current.chatCaptures)?current.chatCaptures:[]),audit]};
        if(image){
          Object.assign(audit,{screenshotID:image.id,tokenId:token.id,conversationId:draft.conversationId});
          const {review,revision,scan,...base}=image;
          next.purchaseScreenshots=current.purchaseScreenshots.map(r=>r!==image?r:{...base,status:'ledger',draftId:audit.id,
            name:preview.title,category:preview.category,price:preview.amount,mode:preview.kind});
        }
        return next;
      }
      return outcome.state;
    });
    return receipt;
  }
}
