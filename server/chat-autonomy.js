import {createHash} from 'node:crypto';
import {isMealCard,mealFundingAccount,paymentAccountLabel} from '../Web/record-options.js';
import { financeDay, recurrencePeriod } from '../Web/recurrence.js';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, isQuickAccount, matchesQuickAccount, paymentCardMentions, cardFitsReference, quickAccountMentions, quickDate } from '../Web/quick-entry.js';
import { applyLog, cardInstallmentAmounts, logDisplayAmount } from '../Web/model.js';
import { ingestTransaction } from './integrations.js';
import { explicitCreditWallet, explicitWalletBalance, normalizePaymentText, utilityExpenseName } from './chat-ollama.js';
import { matchingClassificationRule } from '../Web/assistant-rules.js';
import { usePass } from '../Web/hobby-pass.js';
import { linkExpensePurchase } from '../Web/purchase-automation.js';

const fail=(message,statusCode=422)=>{throw Object.assign(new Error(message),{statusCode});};
const norm=value=>String(value??'').normalize('NFKC').trim().toLowerCase();
const titleKey=value=>norm(value).replace(/[\s\p{P}]/gu,'');
const serviceKey=title=>title
  .replace(/^(?:购买|购入|买入|买了|开通|续费|订阅)+/u,'')
  .replace(/(?:vip|会员|高级版|专业版|套餐|订阅|续费|开通|包年|包月|年度|月度)+$/u,'');
function matchesPurchaseTitle(left,right){
  const a=titleKey(left),b=titleKey(right);
  if(a===b)return true;
  const service=serviceKey(a);
  return service.length>=4&&service===serviceKey(b);
}
const eligible=(account,kind)=>isQuickAccount(account,kind)&&account.archived!==true&&account.status!=='archived'&&account.isActive!==false;
const events=state=>Array.isArray(state.chatCaptures)?state.chatCaptures:[];
const walletRail=new Set(['微信','微信支付','支付宝']);
const installmentKey=value=>titleKey(value).replace(/(?:分期|还款|本期|月供)+$/u,'').replace(/^(?:iwatch|苹果手表)$/u,'applewatch');

function findInstallment(state,brief){
  const key=installmentKey(brief.title);
  if(!key)return null;
  const hits=state.commitments.filter(row=>row.kind!=='income'&&(row.kind==='debtService'||Number(row.totalTerms)>0)&&installmentKey(row.name)===key);
  if(hits.length>1)fail('找到多个同名分期档案，请带上档案全名，或到「周期收支」选择对应分期。');
  return hits[0]||null;
}

function accountMatches(accounts,hint){
  if(typeof hint!=='string'||hint.length>180)return [];
  hint=hint.normalize('NFKC').trim();
  const card=paymentCardMentions(hint);
  if(card.length)return accounts.filter(a=>card.length===1&&a.lastFour===card[0].suffix&&cardFitsReference(a,card[0])&&
    quickAccountMentions(hint).filter(b=>!walletRail.has(b)).every(bank=>cardFitsReference(a,{...card[0],bank})));
  const suffix=hint.match(/(?:尾号|后四位)\s*(\d{4})(?!\d)/u)?.[1];
  if(suffix){
    const named=hint.replace(/(?:卡?尾号|后四位)\s*\d{4}/u,'').trim();
    const bank=quickAccountMentions(named)[0];
    const kind=named.includes('信用卡')?'creditCard':/储蓄卡|借记卡/u.test(named)?'cash':null;
    return accounts.filter(account=>String(account.lastFour||'')===suffix&&(!kind||account.kind===kind)
      &&(!bank||matchesQuickAccount(account,bank)||norm(account.institution)===norm(bank)||norm(account.bankName)===norm(bank)));
  }
  const exact=accounts.filter(account=>norm(account.name)===norm(hint)||norm(account.id)===norm(hint));
  if(exact.length)return exact;
  if(hint==='现金')return accounts.filter(account=>account.paymentType==='cash');
  return accounts.filter(account=>matchesQuickAccount(account,hint));
}

function decideAccount(state,brief,text){
  if(brief.mealCardID&&!brief.mealCharge){
    const account=state.accounts.find(a=>isMealCard(a)&&a.id===brief.mealCardID&&!a.archived);
    if(!account)fail('饭卡不可用，请重新核对');
    return {account,reason:'explicit',confident:true};
  }
  const accounts=state.accounts.filter(account=>!isMealCard(account)&&eligible(account,brief.kind)&&(!brief.commitmentID||account.kind!=='creditCard'));
  const explicit=brief.accountExplicit;
  const fundedWallet=brief.kind==='expense'?explicitWalletBalance(text):'';
  const cards=paymentCardMentions(text);
  if(cards.length){
    if(cards.length!==1||/没用|没有用|不是用|不用|换成|改用|分别|各付|一起付|一部分|组合支付|混合支付|或者|还是|不确定|余额不足|余额不够|不记得/u.test(text))return {reason:'ambiguous'};
    const {suffix,kind}=cards[0];
    const namedBanks=quickAccountMentions(text).filter(b=>!walletRail.has(b));
    const bank=cards[0].bank||namedBanks[0]||'';
    const cardRef={bank,kind,suffix};
    const typed=accounts.filter(a=>cardFitsReference(a,cardRef));
    if(namedBanks.some(b=>!typed.some(a=>cardFitsReference(a,{bank:b}))) && namedBanks.some(b=>b!==bank))return {reason:'ambiguous'};
    const hits=typed.filter(a=>a.lastFour===suffix);
    if(explicit && (hits.length!==1 || !accountMatches(accounts,brief.accountName).includes(hits[0])))return {reason:'ambiguous'};
    if(brief.accountAmbiguous || explicitCreditWallet(text) || fundedWallet || /现金(?:支付|付款|扣款)/u.test(text))return {reason:'ambiguous'};
    if(hits.length===1)return {account:hits[0],reason:'cardSuffix',confident:true,cardRef};
    return {reason:hits.length?'ambiguous':'cardUnmatched',cardRef};
  }
  const wallet=brief.kind==='expense'&&!explicit?explicitCreditWallet(text):'';
  if(wallet&&fundedWallet)return {reason:'ambiguous'};
  if(wallet){
    const hits=accountMatches(accounts,wallet);
    return hits.length===1?{account:hits[0],reason:'creditWallet',confident:true}:{reason:hits.length?'ambiguous':'unmatched'};
  }
  if(fundedWallet){
    const wallets=accounts.filter(account=>account.kind!=='creditCard'&&matchesQuickAccount(account,fundedWallet));
    if(explicit&&!wallets.every(account=>accountMatches(accounts,brief.accountName).includes(account)))return {reason:'ambiguous'};
    return wallets.length===1?{account:wallets[0],reason:'walletBalance',confident:true}:{reason:wallets.length?'ambiguous':'unmatched'};
  }
  const interpreted=brief.accountName;
  const tail=text.match(/(?:尾号|后四位)\s*\d{4}(?!\d)/gu)||[];
  if(!explicit&&/(?:没用|没有用|不是用|不用|余额不足|余额不够|分别付|各付|组合支付|混合支付|一部分|换成|改用)|(?:还是|或者|不确定|不记得).{0,12}(?:微信|支付宝|储蓄卡|银行卡|信用卡|现金|花呗|白条|分付)/u.test(text))return {reason:'ambiguous'};
  if(tail.length>1||brief.accountAmbiguous&&!tail.length)return {reason:'ambiguous'};
  if(tail.length&&!explicit){
    const trimmed=interpreted?interpreted.replace(/(?:卡?尾号|后四位)\s*\d{4}/u,'').trim():'';
    const hits=accountMatches(accounts,[trimmed,tail[0]].filter(Boolean).join(' '));
    if(hits.length===1)return {account:hits[0],reason:'cardSuffix',confident:true};
    return {reason:hits.length?'ambiguous':'unmatched'};
  }
  if(interpreted){
    const candidates=/^(?:支付宝余额|微信零钱|微信余额|微信钱包)$/u.test(interpreted)?accounts.filter(account=>account.kind!=='creditCard'):accounts;
    const hits=accountMatches(candidates,interpreted);
    if(hits.length!==1)return {reason:hits.length?'ambiguous':walletRail.has(interpreted)?'paymentRail':'unmatched'};
    if(!explicit&&walletRail.has(interpreted))return {account:hits[0],reason:'paymentRail'};
    return {account:hits[0],reason:explicit?'explicit':'mentioned',confident:true};
  }
  // Only use consistent earlier human-recorded history with the same title, category and amount.
  const anchor=Date.parse(brief.date+'T12:00:00+08:00');
  const past=state.logs.filter(log=>log.kind===brief.kind&&norm(log.title)===norm(brief.title)&&log.category===brief.category
    && log.entries.length===1&&Math.abs(Math.abs(logDisplayAmount(state,log))-brief.amount)<0.005
    && !log.tags?.includes('消息记账')&&financeDay(log.occurredAt)<brief.date
    && Date.parse(log.occurredAt)>=anchor-180*86_400_000);
  const targets=new Set(past.map(log=>log.entries[0].accountID));
  const [id]=targets;
  const known=targets.size===1&&new Set(past.map(log=>financeDay(log.occurredAt))).size>=2&&accounts.find(account=>account.id===id);
  if(known)return {account:known,reason:'history',confident:true};
  const named=accounts.filter(account=>norm(account.name).length>=3&&norm(text).includes(norm(account.name)));
  if(named.length===1)return {account:named[0],reason:'possible'};
  return accounts.length===1?{account:accounts[0],reason:'onlyAccount'}:{reason:'unspecified'};
}

function explicitVisitAccount(state,brief,text){
  const selected=decideAccount(state,brief,normalizePaymentText(text));
  return ['walletBalance','creditWallet','cardSuffix','explicit','ambiguous','cardUnmatched','unmatched'].includes(selected.reason)
    ?selected:{reason:'unspecified'};
}

const visibleWorkflow=workflow=>workflow?{hobby:workflow.hobby,pass:workflow.pass,count:workflow.count,
  day:workflow.day,
  ...(workflow.receipt?{receipt:{count:workflow.receipt.count,remaining:workflow.receipt.remaining}}:{}),
}:undefined;

function describe(row){
  const {id,status,recordId,preview,reason,accountEvidence,operation,createdAt,resolvedAt,channel,messageAt,model,originalText,initialPreview,rememberedCardSuffix,workflow}=row;
  return {id,status,recordId,preview,reason,accountEvidence,operation,createdAt,resolvedAt,channel,messageAt,model,originalText,initialPreview,rememberedCardSuffix,...(workflow?{workflow:visibleWorkflow(workflow)}:{})};
}

function matchingCardPurchases(state,{title,amount,date},account){
  if(account?.kind!=='creditCard')return [];
  return state.logs.filter(log=>log.kind==='expense'&&log.entries.length===1&&log.entries[0].accountID===account.id&&
    financeDay(log.occurredAt)===date&&Math.round(log.entries[0].monetaryDelta*100)===Math.round(amount*100)&&matchesPurchaseTitle(log.title,title));
}

function applyWorkflow(state,row){
  if(!row.workflow||row.workflow.receipt)return {state,row};
  try{
    const result=usePass(state,{id:row.id,...row.workflow});
    return {state:result.state,row:{...row,workflow:{...row.workflow,receipt:result.receipt,duplicate:result.duplicate}}};
  }catch(error){fail(error.message,409);}
}

function record(state,row,account,token,operation){
  ({state,row}=applyWorkflow(state,row));
  if(!row.entry)return {state,row:{...row,status:'recorded',resolvedAt:new Date().toISOString(),operation}};
  const {entry}=row;
  if(row.installmentSourceID){
    const originals=matchingCardPurchases(state,row.preview,account);
    const original=originals.length===1?originals[0]:null;
    if(original?.id!==row.installmentSourceID||original.cardInstallmentTerms&&original.cardInstallmentTerms!==entry.cardInstallmentTerms)
      fail('已有消费已变更，请核对原流水和分期后再试。',409);
    return {
      state:linkExpensePurchase({...state,logs:state.logs.map(log=>log===original?{...log,cardInstallmentTerms:entry.cardInstallmentTerms}:log)},original.id,
        {description:row.originalText,hint:entry.purchaseHint,merchant:row.preview.merchant}),
      row:{...row,status:'recorded',recordId:original.id,resolvedAt:new Date().toISOString(),operation:'existing',
        preview:{...row.preview,account:account.name,accountID:account.id}},
    };
  }
  const outcome=entry.mealCharge?{
    state:applyLog(state,{id:entry.externalId,kind:'transfer',fromAccountID:account.id,toAccountID:entry.mealCardID,
      amount:entry.amount,title:entry.title,occurredAt:entry.occurredAt,tags:['消息记账','饭卡']}),
    result:{id:entry.externalId},
  }:entry.commitmentID?{
    state:applyLog(state,{id:entry.externalId,kind:'commitmentTrigger',commitmentID:entry.commitmentID,paymentAccountID:account.id,
      amount:entry.amount,title:entry.title,occurredAt:entry.occurredAt,tags:['消息记账','分期还款',...(row.model?['AI记账']:[])]}),
    result:{id:entry.externalId},
  }:ingestTransaction(state,{...entry,accountID:account.id,purchaseText:row.originalText,purchaseMerchant:row.preview.merchant},token,{chatChannel:row.channel,ai:row.preview.parser!=='template'});
  return {
    state:outcome.state,
    row:{...row,status:'recorded',recordId:outcome.result.id,resolvedAt:new Date().toISOString(),operation,
      preview:{...row.preview,account:account.name,accountID:account.id},...(!row.preview.accountID?{accountEvidence:'manual'}:{})},
  };
}

const sameMealCharge=(log,cardID,accountID,date,amount)=>log.mealCardID===cardID&&log.kind==='transfer'&&
  financeDay(log.occurredAt)===date&&log.entries.some(line=>line.accountID===cardID&&line.monetaryDelta===amount)&&
  log.entries.some(line=>line.accountID===accountID);
const optionKey=(row,a)=>createHash('sha256').update(JSON.stringify([row.id,a.id,a.name,a.lastFour,row.preview.amount,row.preview.date,row.preview.title])).digest('base64url').slice(0,16);
function eligibleChoices(state,row){
  const ref=row.preview.cardRef;
  const accounts=state.accounts.filter(a=>eligible(a,row.entry.kind)&&(!row.entry.commitmentID||a.kind!=='creditCard')&&
    (row.entry.mealCardID?(row.entry.mealCharge?mealFundingAccount(a):a.id===row.entry.mealCardID):!isMealCard(a))&&
    (!row.entry.cardInstallmentTerms||a.kind==='creditCard')&&(!ref||cardFitsReference(a,ref)&&(!a.lastFour||a.lastFour===ref.suffix)));
  if(ref&&accounts.some(a=>a.lastFour===ref.suffix))return accounts.filter(a=>a.lastFour===ref.suffix);
  return accounts;
}
function cardChoices(state,row){
  const recent=new Map();
  for(const l of state.logs.slice(0,250))if(l.kind===row.entry.kind&&l.entries.length===1){
    const id=l.entries[0].accountID;
    recent.set(id,(recent.get(id)||0)+1);
  }
  const weight=a=>(a.id===row.preview.accountID?500:0)+(recent.get(a.id)||0);
  const choices=eligibleChoices(state,row).filter(a=>!isMealCard(a)||row.entry.mealCardID)
    .sort((a,b)=>weight(b)-weight(a)).map(a=>({key:optionKey(row,a),label:paymentAccountLabel(a).replace(/(?:\d[ -]?){8,}/gu,'••••').slice(0,44)}));
  return choices.filter(c=>choices.filter(other=>other.label===c.label).length===1).slice(0,6);
}

function eventReply(row,state,duplicate){
  const workflow=row.workflow?{workflow:visibleWorkflow(row.workflow)}:{};
  if(row.status==='recorded'&&!row.entry)return {ok:true,status:'recorded',id:row.id,duplicate,preview:omitAccountID(row.preview),...workflow};
  if(row.status==='recorded'){
    const log=state.logs.find(log=>log.id===row.recordId);
    if(!log)fail('这条记录已从账本移除，请在记账日志中核对',409);
    const {purchaseAutomation:link}=log;
    const member=link?.kind==='membership'&&(state.memberships||[]).find(item=>item.id===link.profileID);
    const purchase=link?{kind:link.kind,name:link.name,status:link.status,
      ...(member?.purchaseCoverage?{validFrom:member.purchaseCoverage.start,validUntil:member.renewalDate,estimated:member.purchaseCoverage.term.estimated}:{})}:undefined;
    return {ok:true,status:'recorded',id:row.recordId,duplicate,operation:row.operation,
      ...workflow,preview:{...omitAccountID(row.preview),...(purchase?{purchase}:{}),...(log.cardInstallmentTerms?{cardInstallmentTerms:log.cardInstallmentTerms}:{})}};
  }
  if(row.status==='cancelled')return {ok:true,status:'cancelled',...workflow};
  const {id,preview,reason}=row;
  const requiresAccount=Boolean(row.entry&&(!preview.accountID||['paymentRail','possible','onlyAccount'].includes(row.accountEvidence)));
  return {ok:true,status:'pending_confirmation',confirmationId:id,preview:omitAccountID(preview),reason,requiresAccount,
    ...(requiresAccount&&row.channel==='dingtalk'?{accountChoices:cardChoices(state,row)}:{}),...workflow};
}

function omitAccountID(preview){
  const {accountID,...rest}=preview;
  return rest;
}

export function existingChat(state,id,token,fingerprint){
  const prior=events(state).find(row=>row.id===id);
  if(!prior)return null;
  if(prior.owner!==token.userID||prior.channel!==token.channel||prior.senderId!==token.senderId)fail('本连接不能访问此记录',403);
  if(prior.fingerprint!==fingerprint)fail('同一消息 ID 的内容发生变化，请保留原始事件',409);
  return eventReply(prior,state,true);
}

export async function saveAutonomousChat(store,{id,input,token,fingerprint,brief,action,model,parser}){
  let reply;
  await store.update(current=>{
    reply=existingChat(current,id,token,fingerprint);
    if(reply)return current;
    const sameExpense=(log,account)=>account&&financeDay(log.occurredAt)===brief.date&&log.kind===brief.kind
      &&log.entries.length===1&&log.entries[0].accountID===account.id
      &&Math.abs(Math.abs(logDisplayAmount(current,log))-brief.amount)<0.005&&matchesPurchaseTitle(log.title,brief.title);
    if(brief.workflow){
      const sameVisit=events(current).find(row=>row.owner===token.userID&&row.tokenId===token.id&&row.conversationId===input.conversationId
        &&row.workflow?.sourceKey===brief.workflow.sourceKey&&row.status!=='cancelled');
      if(sameVisit){
        const needsAccount=!sameVisit.preview.accountID||['paymentRail','possible','onlyAccount'].includes(sameVisit.accountEvidence);
        if(sameVisit.status!=='pending'||!sameVisit.entry||!needsAccount||action!=='capture'||token.captureMode!=='auto'){
          reply=eventReply(sameVisit,current,true);
          return current;
        }
        const selected=explicitVisitAccount(current,brief,input.text);
        if(!selected?.confident){reply=eventReply(sameVisit,current,true);return current;}
        const duplicate=current.logs.some(log=>sameExpense(log,selected.account));
        const draft={...sameVisit,accountEvidence:selected.reason,reason:duplicate?'duplicate':selected.reason,
          preview:{...sameVisit.preview,account:selected.account.name,accountID:selected.account.id,
            ...(selected.cardRef?{cardRef:selected.cardRef}:{})}};
        const {state,row}=duplicate?{state:current,row:draft}:record(current,draft,selected.account,token,'auto');
        reply=eventReply(row,state,false);
        return {...state,chatCaptures:events(current).map(item=>item===sameVisit?row:item)};
      }
    }
    if(brief.workflow&&!brief.amount){
      let row={id,owner:token.userID,tokenId:token.id,scope:token.scope,senderId:token.senderId,channel:token.channel,conversationId:input.conversationId,
        fingerprint,status:'pending',createdAt:new Date().toISOString(),messageAt:input.messageAt,originalText:input.text,workflow:brief.workflow,
        preview:{kind:'hobbyPassUse',title:brief.workflow.hobby+'次卡核销',amount:0,category:'兴趣爱好',date:brief.date,parser}};
      let changed=current;
      if(action==='capture'&&token.captureMode==='auto')({state:changed,row}=record(current,row,null,token,'auto'));
      reply=eventReply(row,changed,false);
      return {...changed,chatCaptures:[...events(current),row]};
    }
    const plan=brief.installment?findInstallment(current,brief):null;
    const selected=brief.workflow?explicitVisitAccount(current,brief,input.text):
      decideAccount(current,{...brief,commitmentID:plan?.id},normalizePaymentText(input.text));
    const occurredAt=brief.date===financeDay(input.messageAt)?new Date(input.messageAt).toISOString():brief.date+'T09:00:00+08:00';
    const {amount,kind,title,category,date,categorySource}=brief;
    const terms=brief.cardInstallmentTerms;
    const account=selected.account;
    const samePayment=log=>account&&log.entries.some(entry=>entry.accountID===account.id)&&Math.abs(Math.abs(logDisplayAmount(current,log)||0)-amount)<0.005;
    const previous=plan&&current.logs.find(log=>log.kind==='commitmentTrigger'&&log.commitmentID===plan.id&&
      (log.recurrencePeriod||recurrencePeriod(plan,log.occurredAt))===recurrencePeriod(plan,date));
    if(previous&&!samePayment(previous))fail('这笔分期在同一周期已有流水，请核对原流水的金额和账户。',409);
    if(plan&&!previous&&(!plan.isActive||Number(plan.totalTerms)>0&&Number(plan.paidTerms)>=Number(plan.totalTerms)))fail('这个分期档案已结清或停用，请先到周期收支核对。',409);
    const recentDuplicate=brief.mealCharge?current.logs.some(log=>sameMealCharge(log,brief.mealCardID,account?.id,date,amount)):
      !previous&&current.logs.some(log=>financeDay(log.occurredAt)===date&&samePayment(log)&&
      (log.kind===kind&&log.entries.length===1&&(matchesPurchaseTitle(log.title,title)||
        brief.verifiedWalletBill&&[log.title,log.statementMemo,log.counterparty].some(label=>utilityExpenseName(label)===title))||brief.installment&&
        ['expense','fixedAssetPurchase','commitmentTrigger'].includes(log.kind)&&installmentKey(log.title)===installmentKey(title)));
    const orders=terms?matchingCardPurchases(current,brief,account):[];
    const original=orders.length===1?orders[0]:null;
    const existingPlan=original?.cardInstallmentTerms===terms&&original;
    const installmentSourceID=original&&!original.cardInstallmentTerms?original.id:undefined;
    const rule=kind==='expense'&&!plan&&categorySource!=='explicit'?
      matchingClassificationRule(current.importRules,brief.merchant,title):null;
    const preview={kind,title,amount,...(brief.mealCharge?{mealCharge:true}:brief.mealCardID?{mealSpend:true}:{}),category:plan?.category||(rule?String(rule.category).slice(0,24):category),date,
      categorySource:rule?'rule':categorySource,currency:'CNY',account:account?.name||'',accountID:account?.id||'',parser,
      ...(rule?{classificationRule:String(rule.match).slice(0,32)}:{}),
      ...(model?{model}:{}),...(brief.workflow?{hobby:brief.workflow.hobby}:{}),...(selected.cardRef?{cardRef:selected.cardRef}:{}),...(brief.merchant?{merchant:brief.merchant}:{}),
      ...(terms?{cardInstallmentTerms:terms}:{}),
      ...(plan?{commitment:plan.name}:brief.installment?{unlinkedInstallment:true}:{})};
    const reason=installmentSourceID?'installmentExisting':recentDuplicate?'duplicate':brief.installment&&!plan?'installmentUnlinked':selected.reason;
    let row={id,owner:token.userID,tokenId:token.id,scope:token.scope,senderId:token.senderId,channel:token.channel,conversationId:input.conversationId,
      fingerprint,status:'pending',reason,accountEvidence:selected.reason,createdAt:new Date().toISOString(),messageAt:input.messageAt,model,preview,originalText:input.text,
      installmentSourceID,...(brief.workflow?{workflow:brief.workflow}:{}),
      entry:{externalId:id,kind,title,amount,...(brief.mealCardID?{mealCardID:brief.mealCardID,mealCharge:brief.mealCharge}:{}),category:preview.category,occurredAt,cardInstallmentTerms:terms,purchaseHint:brief.purchaseHint,
        ...(brief.merchant?{memo:brief.merchant}:{}),...(brief.workflow?{hobbyID:brief.workflow.hobbyID,hobbyCostType:brief.hobbyCostType}:{}),...(plan?{commitmentID:plan.id}:{})}};
    let changed=current;
    if(brief.workflow&&action==='capture'&&token.captureMode==='auto')({state:changed,row}=applyWorkflow(changed,row));
    const prior=previous||existingPlan;
    if(prior){
      row={...row,status:'recorded',recordId:prior.id,resolvedAt:new Date().toISOString(),operation:'existing'};
      if(existingPlan&&action==='capture'&&token.captureMode==='auto')changed=linkExpensePurchase({...current},prior.id,
        {description:input.text,hint:brief.purchaseHint,merchant:brief.merchant,rule:rule?.link});
    }
    else if(action==='capture'&&token.captureMode==='auto'&&(model||plan||brief.workflow||brief.mealCardID||brief.verifiedCardPurchase&&selected.reason==='cardSuffix'||
      brief.verifiedWalletBill&&selected.reason==='walletBalance'||brief.verifiedCreditSubscription&&selected.reason==='creditWallet')&&
      selected.confident&&!recentDuplicate&&reason!=='installmentUnlinked'){
      ({state:changed,row}=record(changed,row,account,token,'auto'));
    }
    reply=eventReply(row,changed,Boolean(prior));
    return {...changed,chatCaptures:[...events(current),row]};
  });
  return reply;
}

export function chatActivity(state,userId,{status,offset=0,limit=25}={}){
  const all=events(state).filter(row=>row.owner===userId).reverse();
  const rows=status?all.filter(row=>row.status===status):all;
  return {pending:all.filter(row=>row.status==='pending').length,more:rows.length>offset+limit,items:rows.slice(offset,offset+limit).map(row=>({
    ...describe(row),removed:row.status==='recorded'&&Boolean(row.recordId)&&!state.logs.some(log=>log.id===row.recordId),
  }))};
}

export function chatActivityItem(state,id,owner){
  const row=events(state).find(item=>item.id===id&&item.owner===owner);
  return row?{...describe(row),removed:row.status==='recorded'&&Boolean(row.recordId)&&!state.logs.some(log=>log.id===row.recordId)}:null;
}

export function recentConversationDrafts(state,token,conversationId,messageAt){
  const cutoff=Date.now()-30*60_000;
  return events(state).filter(row=>row.owner===token.userID&&row.tokenId===token.id
    &&row.conversationId===conversationId&&Date.parse(row.createdAt)>=cutoff
    &&Date.parse(row.messageAt)<=Date.parse(messageAt)).reverse();
}

function applyDraftEdits(row,edits){
  if(edits===undefined)return row;
  if(!edits||typeof edits!=='object'||Array.isArray(edits)||Object.keys(edits).some(key=>!['title','amount','category','date'].includes(key)))fail('草稿修改项无效');
  const {title=row.preview.title,amount=row.preview.amount,category=row.preview.category,date=row.preview.date}=edits;
  if(typeof title!=='string'||!title.trim()||title.trim().length>120||/[\p{C}]/u.test(title))fail('请填写名称，最多 120 字');
  if(!['string','number'].includes(typeof amount)||!/^\d+(\.\d{1,2})?$/.test(String(amount))||Number(amount)<=0||Number(amount)>1e9)fail('金额需大于 0，且最多两位小数');
  if(row.entry.cardInstallmentTerms&&!cardInstallmentAmounts(amount,row.entry.cardInstallmentTerms).length)fail('订单总额需足以分摊到每一期。');
  if(category!==row.preview.category&&(row.entry.mealCardID||row.entry.commitmentID||!(row.entry.kind==='income'?INCOME_CATEGORIES:EXPENSE_CATEGORIES).includes(category)))fail('请选择有效分类');
  if(typeof date!=='string'||quickDate(date,new Date())!==date)fail('请选择有效的已发生日期');
  const occurredAt=date===row.preview.date?row.entry.occurredAt:date+'T09:00:00+08:00';
  const fields={title:title.trim(),amount:Number(amount),category};
  if(date===row.preview.date&&Object.entries(fields).every(([key,value])=>value===row.preview[key]))return row;
  return {...row,initialPreview:row.preview,preview:{...row.preview,...fields,date,
    ...(category!==row.preview.category?{categorySource:'explicit',classificationRule:undefined}:{})},entry:{...row.entry,...fields,occurredAt}};
}

export async function reviewChat(store,{id,accountID,accountName,accountChoice,edits,rememberCard,action,token,user,conversationId}){
  let reply;
  await store.update(current=>{
    const row=events(current).find(item=>item.id===id);
    if(!row)fail('找不到这笔待确认记录',404);
    if(token?(row.tokenId!==token.id||row.conversationId!==conversationId||row.owner!==token.userID):row.owner!==user.id)fail('无法处理这笔记录',403);
    if(user?.sharedRole==='read')fail('共享账本只读权限',403);
    if(action==='cancel'&&row.status==='recorded')fail('已入账的记录请在收支流水中处理',409);
    if(row.status==='cancelled'&&action==='confirm')fail('草稿已取消',410);
    if(row.status!=='pending'){
      reply=eventReply(row,current,true);
      return current;
    }
    let changed=current,next={...row,status:'cancelled',resolvedAt:new Date().toISOString(),operation:'cancel'};
    if(action==='confirm'&&!row.entry)({state:changed,row:next}=record(changed,row,null,token,token?'chat-confirm':'web-confirm'));
    else if(action==='confirm'||action==='account'){
      if(!row.entry)fail('这笔仅核销次数，无需选择付款账户。');
      const accounts=eligibleChoices(current,row);
      const needsAccount=!row.preview.accountID||['paymentRail','possible','onlyAccount'].includes(row.accountEvidence);
      const chosen=token?'':accountID;
      const matches=token?.channel==='dingtalk'&&accountChoice?accounts.filter(a=>optionKey(row,a)===accountChoice):
        token&&accountName?accountMatches(accounts,accountName):accounts.filter(account=>account.id===(chosen||(needsAccount?'':row.preview.accountID)));
      if(matches.length!==1)fail('请明确选择实际使用的人民币账户',422);
      const card=matches[0],ref=row.preview.cardRef;
      if(ref && (!cardFitsReference(card,ref)||card.lastFour && card.lastFour!==ref.suffix))fail('所选账户与消息中的银行卡不一致，请核对卡片资料。');
      const sameSuffix=ref ? accounts.filter(a=>cardFitsReference(a,ref)&&a.lastFour===ref.suffix) : [];
      if(sameSuffix.length && !sameSuffix.includes(card))fail('这个尾号现在已有匹配档案，请重新核对所选账户。',409);
      if(action==='account'){
        const updated={...row,accountEvidence:'manual',preview:{...row.preview,account:card.name,accountID:card.id}};
        reply={...eventReply(updated,current,false),accountUpdated:true};
        return {...current,chatCaptures:events(current).map(item=>item===row?updated:item)};
      }
      let reviewed=token?row:applyDraftEdits(row,edits);
      if(reviewed.entry.cardInstallmentTerms&&!reviewed.installmentSourceID){
        const matches=matchingCardPurchases(current,reviewed.preview,card);
        if(matches.length===1){
          const [original]=matches;
          if(original.cardInstallmentTerms&&original.cardInstallmentTerms!==reviewed.entry.cardInstallmentTerms)
            fail('这笔消费已有不同期数的分期，请先核对原流水。',409);
          if(reviewed.reason==='installmentExisting'||original.cardInstallmentTerms===reviewed.entry.cardInstallmentTerms){
            reviewed={...reviewed,installmentSourceID:original.id};
          }else{
            const linked={...reviewed,reason:'installmentExisting',installmentSourceID:original.id,preview:{...reviewed.preview,account:card.name,accountID:card.id}};
            reply=eventReply(linked,current,false);
            return {...current,chatCaptures:events(current).map(item=>item===row?linked:item)};
          }
        }else if(matches.length>1)fail('找到多笔相同消费，请先在账本核对原流水。',409);
      }
      if((ref||row.accountEvidence==='manual'||!row.preview.accountID) && !reviewed.installmentSourceID && row.reason!=='duplicate' && current.logs.some(log=>
        reviewed.entry.mealCharge?sameMealCharge(log,reviewed.entry.mealCardID,card.id,reviewed.preview.date,reviewed.entry.amount):log.kind===reviewed.entry.kind &&
        financeDay(log.occurredAt)===reviewed.preview.date && log.entries.length===1 && log.entries[0].accountID===card.id &&
        Math.abs(Math.abs(logDisplayAmount(current,log))-reviewed.entry.amount)<0.005 && matchesPurchaseTitle(log.title,reviewed.entry.title))){
        const duplicate={...reviewed,reason:'duplicate',preview:{...reviewed.preview,account:card.name,accountID:card.id}};
        reply=eventReply(duplicate,current,false);
        return {...current,chatCaptures:events(current).map(item=>item===row?duplicate:item)};
      }
      if(rememberCard===true){
        if(token||!ref?.bank||ref.kind!=='creditCard'||row.reason!=='cardUnmatched')fail('只能为本条待匹配的信用卡保存尾号。');
        if(current.accounts.some(a=>a.id!==card.id && cardFitsReference(a,ref) && a.lastFour===ref.suffix))fail('该尾号已有匹配的信用卡，请重新打开草稿核对。',409);
        changed={...current,accounts:current.accounts.map(a=>a.id===card.id?{...a,lastFour:ref.suffix}:a)};
      }
      ({state:changed,row:next}=record(changed,{...reviewed,...(rememberCard===true?{rememberedCardSuffix:ref.suffix}:{}),accountEvidence:matches[0].id===row.preview.accountID&&!needsAccount?row.accountEvidence:'manual'},matches[0],
        token||{id:row.tokenId,scope:row.scope,accountMode:'auto'},token?'chat-confirm':'web-confirm'));
    }
    reply=eventReply(next,changed,false);
    return {...changed,chatCaptures:events(current).map(item=>item===row?next:item)};
  });
  return reply;
}
