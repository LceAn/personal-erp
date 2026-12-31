import {createHash,randomBytes} from 'node:crypto';
import {mkdir,readFile,unlink,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {applyRecord} from '../Web/model.js';
import {normalizeTravelStops} from '../Web/travel-route.js';
import {quickDate} from '../Web/quick-entry.js';
import {inspectChatCard,saveAutonomousChat} from './chat-autonomy.js';
import {cleanField,ledgerKind,manualFields,photoName,recognizeImage,scanFacts} from './dingtalk-vision.js';
import {modelOperation} from './model-journal.js';

const fail=(message,statusCode=422)=>{throw Object.assign(Error(message),{statusCode});};
const sha=value=>createHash('sha256').update(value).digest('hex');
const revision=()=>randomBytes(15).toString('base64url');
const shots=s=>s.purchaseScreenshots||[];
const owned=(row,t,c)=>row.owner===t.userID&&row.tokenId===t.id&&row.conversationId===c&&(!row.senderId||row.senderId===t.senderId);
const replace=(state,row)=>({...state,purchaseScreenshots:shots(state).map(item=>item.id===row.id&&item.owner===row.owner?row:item)});
const canBook=(t,mode)=>Boolean((t.accountMode==='auto'||t.accountID)&&
  (mode==='expense'&&['expense','income-expense'].includes(t.scope)||mode==='income'&&t.scope==='income-expense'));
const normalized=s=>String(s||'').normalize('NFKC').replace(/[\s\p{P}]/gu,'').toLowerCase();
const activeTrip=trip=>['planned','booked','travelling'].includes(trip.status);
const tripKey=(trip,row)=>sha(JSON.stringify([row.id,trip.id,trip.title,trip.planVersion,trip.status])).slice(0,20);
const photoKey=(row,t)=>'msg-'+sha(JSON.stringify(['dingtalk-receipt',t.userID,t.id,row.id,row.revision]));
const unavailable='图片已移除或当前会话无法处理这张图。';
const modeAllowed=(token,mode)=>mode==='place'||mode==='goods'||canBook(token,mode);

function current(state,token,input){
  const row=shots(state).find(item=>item.id===input.id&&owned(item,token,input.conversationId));
  if(!row||row.deleted)fail(unavailable,404);
  return row;
}
function tripOptions(state,row,token){
  if(!token.assistantRead||row.review.mode!=='place')return [];
  const city=(row.review.fields.city||'').replace(/^.+[省区]/u,'').replace(/市$/u,'');
  const matches=trip=>city&&[trip.title,trip.destination].some(s=>s?.includes(city))?1:0;
  return (state.trips||[]).filter(activeTrip).sort((a,b)=>matches(b)-matches(a)).slice(0,24)
    .map(trip=>({key:tripKey(trip,row),title:cleanField(trip.title,100),day:trip.startDate||''})).filter(x=>x.title);
}
export function imageReply(row,state,token,duplicate=false){
  if(row.deleted)return {ok:true,id:row.id,status:'image_dismissed',text:'没有登记，已移除这张图。'};
  if(row.status==='ledger'){
    const reply=inspectChatCard(state,row.draftId,token);
    return {...reply,imageId:row.id,fromImage:true};
  }
  if(row.status==='stored'||row.status==='trip'){
    const place=row.status==='trip';
    const targets=new Set(row.batch?.map(x=>x.target)||[row.target||row.id]);
    const exists=(place?state.trips:state.possessions)?.some(t=>targets.has(t.id));
    const heading=place?row.tripTitle?'已加入行程候选':'已收藏到想去':'已加入待买';
    if(row.batch&&exists){
      const summary=duplicate?'这些内容已处理，没有重复添加。':
        '新增 '+row.added+'，已存在 '+(row.batch.length-row.added)+'。没有生成流水。';
      return {ok:true,id:row.id,status:'saved',duplicate,text:heading+' · '+row.name+'。'+summary,
        image:{mode:place?'place':'goods',heading,summary,fields:{name:row.name,city:row.city,tripTitle:row.tripTitle},
          batch:row.batch.map(({name,price})=>({name,price}))}};
    }
    const text=exists?(duplicate?'这张图片已处理。':'')+heading+'「'+row.name+'」。'+
      (place?row.tripTitle?'所属行程「'+row.tripTitle+'」。':'未设置出发日期。':row.price?'标价 ¥'+row.price+'。':'价格待补。')+'没有生成流水。':
      '原先关联的记录已移除，没有重复创建。';
    return {ok:true,id:row.id,status:'saved',duplicate,text,image:{mode:place?'place':'goods',missing:!exists,heading:exists?heading:'原记录已移除',
      fields:{name:row.name,price:row.price,category:row.category,city:row.city,merchant:row.merchant,tripTitle:row.tripTitle}}};
  }
  if(!row.review)fail('请重新发图进入识别卡片。',409);
  const {mode,fields}=row.review;
  const text=[photoName[mode]||'识图',fields.name||row.review.candidates?.join('、')||'待补名称',
    fields.amount?'¥'+fields.amount:fields.amountHint?fields.amountHint+'（币种待核对）':fields.price?'标价 ¥'+fields.price:'',
    fields.city,row.review.note,'尚未登记。卡片不可用时，发「待处理图片」可重新打开。'].filter(Boolean).join(' · ');
  return {ok:true,id:row.id,status:'image_review',imageRevision:row.revision,duplicate,text,
    image:{...row.review,canExpense:canBook(token,'expense'),canIncome:canBook(token,'income'),trips:tripOptions(state,row,token)}};
}

export function pendingImages(state,token,conversationId){
  const rows=shots(state).filter(r=>owned(r,token,conversationId)&&!r.deleted&&r.status==='review'&&r.review).reverse();
  return {ok:true,status:'images',total:rows.length,items:rows.slice(0,30).map(({id,at,review})=>({
    id,at,mode:review.mode,name:review.fields.name||review.candidates?.join('、').slice(0,58)||photoName[review.mode],amount:review.fields.amount||review.fields.price,
  })),text:rows.length?'还有 '+rows.length+' 张图片等待核对。':'暂无待处理图片。'};
}

// Store only sanitized facts and the same per-owner original used by the
// existing screenshot archive. A preview never creates a possession or trip.
export async function analyzeImage(archive,{id,bytes,type,input,token,store,authorize}){
  const state=await store.load();
  const prior=shots(state).find(x=>x.id===id&&x.owner===token.userID);
  if(prior&&!owned(prior,token,input.conversationId))fail('当前账号已留存同一张图片，请在截图存档核对。',409);
  if(prior?.deleted&&prior.status!=='dismissed')return {ok:true,id,status:'image_dismissed',text:'原图已移除，没有重复登记。'};
  if(prior&&!['dismissed','needs_name','retry'].includes(prior.status))return imageReply(prior,state,token,true);
  const model=await archive.models.backup(token.userID,{vision:true}).catch(()=>null);
  const scan=input.imageFacts?scanFacts(input.imageFacts):undefined;
  const review=await recognizeImage({model,scan,bytes,caption:input.text,at:input.messageAt});
  await authorize();
  const file=archive.path(token.userID,id);
  await mkdir(dirname(file),{recursive:true,mode:0o700});
  let wrote=false;
  try{
    try{await writeFile(file,bytes,{flag:'wx',mode:0o600});wrote=true;}
    catch(error){if(error.code!=='EEXIST')throw error;}
    let reply;
    await store.update(s=>{
      const old=shots(s).find(x=>x.id===id&&x.owner===token.userID);
      if(old&&!owned(old,token,input.conversationId))fail(unavailable,403);
      if(old&&(old.deleted&&old.status!=='dismissed'||!['dismissed','needs_name','retry'].includes(old.status))){
        reply=imageReply(old,s,token,true);return s;
      }
      if(!old&&shots(s).filter(x=>x.owner===token.userID&&!x.deleted).length>=400)fail('已保存 400 张，请先在截图存档清理原图。',409);
      const row={id,owner:token.userID,tokenId:token.id,senderId:token.senderId,conversationId:input.conversationId,
        type,messageAt:input.messageAt,at:new Date().toISOString(),status:'review',revision:revision(),review,
        ...(review.retry&&scan?{scan}:{})};
      reply=imageReply(row,s,token);
      return {...s,purchaseScreenshots:[...shots(s).filter(x=>x!==old),row]};
    });
    return reply;
  }catch(error){
    if(wrote){
      const latest=await store.load().catch(()=>null);
      if(latest&&!shots(latest).some(r=>r.id===id&&!r.deleted))await unlink(file).catch(()=>{});
    }
    throw error;
  }
}

function edited(row,input,token){
  const mode=input.mode;
  if(!modeAllowed(token,mode)||row.review.restricted&&ledgerKind(mode))fail('这张图片不能登记该类型。',403);
  let fields;
  if(input.candidate!==undefined){
    const name=Number.isInteger(input.candidate)&&row.review.candidates?.[input.candidate];
    if(!name||mode!==row.review.mode)fail('选项已变化，请重新核对。',409);
    fields=mode==='goods'?manualFields(mode,{name,price:row.review.candidatePrices?.[input.candidate]??null,
      merchant:row.review.fields.merchant},new Date()):{...row.review.fields,name};
  }else fields=manualFields(mode,input.fields,new Date());
  const {scan,...base}=row;
  return {...base,revision:revision(),review:{mode,fields,note:'已更新，确认后才保存。',reader:'manual',candidates:[],
    ...(row.review.restricted?{restricted:true}:{})}};
}
function addIdeas(s,row,token,key,names){
  if(!token.assistantRead)fail('当前连接不能选择已有行程。',403);
  const trip=s.trips.find(t=>activeTrip(t)&&tripKey(t,row)===key);
  if(!trip)fail('行程已变化，请重新选择。',409);
  const ideas=trip.tripIdeas||[],seen=new Set(ideas.map(p=>normalized(p.name)));
  const {city,note}=row.review.fields;
  const extra=[];
  for(const label of names){
    const [{name,memo}]=normalizeTravelStops([{name:label,memo:[city,note].filter(Boolean).join(' · ')}]);
    if(seen.has(normalized(name)))continue;
    seen.add(normalized(name));
    extra.push({name,...(memo?{memo}:{})});
  }
  if(ideas.length+extra.length>60)fail('加入后会超过 60 个候选地点，请单选或换一趟行程。',409);
  const updated={...trip,tripIdeas:[...ideas,...extra],planVersion:(trip.planVersion||0)+1,updatedAt:new Date().toISOString()};
  const state=extra.length?{...s,trips:s.trips.map(t=>t===trip?updated:t)}:s;
  return {state,target:trip.id,tripTitle:trip.title,added:extra.length};
}

function savePlan(s,row,token,input,recordId=row.id){
  const {mode,fields:f}=row.review;
  if(input.mode!==mode||!f.name||!['goods','place'].includes(mode))fail('请先核对名称与图片用途。');
  const {review,revision,scan,...base}=row;
  const meta={...base,name:f.name,category:f.category};
  if(mode==='goods'){
    const repeat=s.possessions.find(p=>p.purchaseStatus==='planned'&&normalized(p.name)===normalized(f.name));
    if(s.possessions.some(p=>p.id===recordId&&!repeat))fail('此前的物品记录已存在，请在物品页核对。',409);
    const item={...meta,status:'stored',price:f.price??null,merchant:f.merchant||'',target:repeat?.id||recordId};
    if(repeat)return {state:s,item:token.assistantRead?{...item,price:repeat.purchasePrice??null}:item,duplicate:true};
    const state=applyRecord(s,{recordType:'possession',id:recordId,name:f.name,category:f.category,purchasePrice:f.price,
      purchaseStatus:'planned',platform:f.merchant,memo:'来自钉钉图片'});
    state.possessions.find(p=>p.id===recordId).screenshotSource=row.id;
    return {state,item};
  }
  const item={...meta,status:'trip',city:f.city||''};
  if(input.trip){
    const {state,target,tripTitle,added}=addIdeas(s,row,token,input.trip,[f.name]);
    return {state,item:{...item,target,tripTitle},duplicate:!added};
  }
  const destination=f.city||f.name;
  const repeat=s.trips.find(t=>t.status==='planned'&&normalized(t.title)===normalized(f.name)&&normalized(t.destination)===normalized(destination));
  if(repeat)return {state:s,item:{...item,target:repeat.id},duplicate:true};
  if(s.trips.some(t=>t.id===recordId))fail('已有对应行程，请到旅行档案核对。',409);
  const state=applyRecord(s,{recordType:'trip',id:recordId,status:'planned',title:f.name,destination,
    places:f.city&&f.name!==f.city?f.name:'',notes:[f.note,'来自钉钉图片'].filter(Boolean).join('\n')});
  return {state,item:{...item,target:recordId}};
}

// One reviewed set, one store update. Only names and price pairs already
// visible in the signed card can be saved together. Never batch a payment.
function saveBatch(state,row,token,input){
  const {review,revision,scan,...base}=row;
  const {mode,candidates:names}=review;
  if(mode!==input.mode||!['goods','place'].includes(mode)||!Array.isArray(names)||names.length<2||names.length>3||
     input.trip&&mode!=='place')fail('请先核对图片中的候选内容。');
  const item={...base,mode,status:mode==='place'?'trip':'stored',name:names.join('、'),batch:[],added:0,
    ...(mode==='place'?{city:review.fields.city||''}:{})};
  if(input.trip){
    const saved=addIdeas(state,row,token,input.trip,names);
    return {state:saved.state,item:{...item,tripTitle:saved.tripTitle,added:saved.added,
      batch:names.map(name=>({name,target:saved.target}))},duplicate:!saved.added};
  }
  for(const [candidate,name] of names.entries()){
    const single=edited(row,{mode,candidate},token);
    const recordId=candidate?'shot-'+sha(row.id+':'+candidate).slice(0,48):row.id;
    const next=savePlan(state,single,token,input,recordId);
    state=next.state;
    item.batch.push({name,target:next.item.target,price:next.item.price});
    if(!next.duplicate)item.added++;
  }
  return {state,item,duplicate:!item.added};
}

const stale=(row,input)=>row.status!=='review'||!input.imageRevision||input.imageRevision!==row.revision;
const refreshed=(row,state,token)=>({...imageReply(row,state,token,true),staleImage:true});

// Both the link and the ordinary pending draft are committed under the same
// store lock. All subsequent confirm/cancel/account operations use reviewChat.
async function paymentDraft(archive,input,token,store,row){
  const {mode,fields,restricted}=row.review;
  const f=fields.amountHint&&input.acceptCNY===true?{...fields,amount:fields.amountHint}:fields;
  if(input.mode!==mode||!canBook(token,mode)||restricted)fail('此连接不能将这张图登记为该类收支。',403);
  if(!f.name||!f.amount||!f.date||quickDate(f.date,new Date())!==f.date)fail('请补全用途、实际金额与日期。');
  const id=photoKey(row,token);
  const text=[f.date,mode==='income'?'收入':'支出',f.name,f.amount+'元',f.method].filter(Boolean).join(' ');
  const brief={kind:mode,title:f.name,merchant:f.merchant||undefined,amount:f.amount,date:f.date,paymentMethod:f.method,
    category:f.category,categorySource:row.review.reader==='manual'?'explicit':'suggested',screenshotID:row.id};
  const fingerprint=sha(JSON.stringify([id,text]));
  if(token.accountMode!=='auto'){
    const reply=await archive.captureService.boundDraft(store,{token,brief,parser:'template',externalId:id,fingerprint,
      input:{messageAt:new Date().toISOString(),conversationId:input.conversationId},normalized:f.method||'',
      photo:{id:row.id,revision:row.revision}});
    if(reply.status==='needs_input')fail('未匹配到已绑定账户，请核对图片或连接设置。');
    return reply;
  }
  let late;
  const linkedStore={update:fn=>store.update(state=>{
    const live=current(state,token,input);
    if(stale(live,input)){late=refreshed(live,state,token);return state;}
    const next=fn(state);
    if(!next.chatCaptures?.some(r=>r.id===id&&r.tokenId===token.id))fail('有相似待确认草稿，请先核对。',409);
    const {review,revision,scan,...base}=live;
    return replace(next,{...base,status:'ledger',draftId:id,name:f.name,category:f.category,price:f.amount,mode});
  })};
  const receipt=await saveAutonomousChat(linkedStore,{id,input:{messageAt:new Date().toISOString(),text,
    conversationId:input.conversationId},token,brief,action:'preview',parser:'template',fingerprint});
  return late||{...receipt,fromImage:true,imageId:row.id};
}

async function reopenCancelled(store,token,input){
  let reply;
  await store.update(state=>{
    const row=current(state,token,input);
    if(row.status!=='ledger'||input.draftId!==row.draftId){reply=refreshed(row,state,token);return state;}
    const receipt=inspectChatCard(state,row.draftId,token);
    if(receipt.status!=='cancelled')fail('只能重新核对已取消的图片草稿。',409);
    const p=receipt.preview;
    const {draftId,name,category,price,mode,...source}=row;
    const next={...source,status:'review',revision:revision(),review:{mode,reader:'manual',candidates:[],
      fields:{name:p.title,category:p.category,amount:p.amount,date:p.date,merchant:p.merchant||''},
      note:'上次草稿已取消，可修改资料或更换用途。'}};
    reply=imageReply(next,state,token);
    return replace(state,next);
  });
  return reply;
}

export async function reviewImage(archive,input,token,store,authorize){
  await authorize();
  const state=await store.load();
  if(input.action==='list')return pendingImages(state,token,input.conversationId);
  if(!/^shot-[a-f0-9]{48}$/u.test(input.id))fail(unavailable,404);
  const row=current(state,token,input);
  if(input.action==='inspect')return imageReply(row,state,token);
  if(input.action==='reopen')return reopenCancelled(store,token,input);
  if(!['draft','revise','save','dismiss','retry'].includes(input.action))fail('不支持这项图片操作。');
  if(stale(row,input))return refreshed(row,state,token);
  if(input.action==='draft')return paymentDraft(archive,input,token,store,row);
  let retry;
  if(input.action==='retry'){
    if(!row.review.retry)fail('请先核对当前识别结果。',409);
    const model=await archive.models.backup(token.userID,{vision:true});
    if(!model)fail('请在模型设置中启用本地截图识别，或直接手动填写。',409);
    const bytes=await readFile(archive.path(token.userID,row.id));
    retry=await modelOperation(token,{text:'重新识图'},()=>recognizeImage({model,bytes,scan:row.scan,at:row.messageAt,force:true}));
    await authorize();
  }
  let reply,remove=false;
  await store.update(s=>{
    const live=current(s,token,input);
    if(stale(live,input)){reply=refreshed(live,s,token);return s;}
    let next=s,item,duplicate=false;
    switch(input.action){
      case 'revise': item=edited(live,input,token);break;
      case 'retry': item={...live,revision:revision(),review:retry};break;
      case 'save': ({state:next,item,duplicate}=(input.all===true?saveBatch:savePlan)(s,live,token,input));break;
      case 'dismiss':
        remove=true;
        item={id:live.id,owner:live.owner,tokenId:live.tokenId,conversationId:live.conversationId,at:live.at,
          status:'dismissed',deleted:true};
        break;
    }
    reply=imageReply(item,next,token,duplicate);
    return replace(next,item);
  });
  if(remove)await unlink(archive.path(token.userID,row.id)).catch(error=>{if(error.code!=='ENOENT')throw error;});
  return reply;
}

export function archivedImage(row,index){
  const {id,at,name,category,price,status,review,city,tripTitle}=row;
  const source=review?.fields;
  const entry=row.draftId&&index.drafts.get(row.draftId);
  const posted=entry?.status==='recorded'&&index.logs.has(entry.recordId);
  const mode=review?.mode||row.mode||(status==='trip'?'place':'goods');
  const targets=row.batch?.map(x=>x.target)||[row.target||id];
  return {id,at,status,mode,name:entry?.preview?.title||source?.name||name,category:entry?.preview?.category||source?.category||category,
    price:entry?.preview?.amount??source?.amount??source?.price??price??null,city:source?.city||city,tripTitle,
    date:entry?.preview?.date||source?.date||row.date,
    ...(entry?{ledgerStatus:posted?'recorded':entry.status==='recorded'?'removed':entry.status}:{}),
    ...((status==='trip'&&!targets.some(x=>index.trips.has(x))||status==='stored'&&!targets.some(x=>index.items.has(x)))?{missing:true}:{}),
    ...(row.batch?{batchCount:row.batch.length}:{}),
    ...(review?.candidates?.length>1?{choices:review.candidates.length}:{}),
    ...(review?.note?{note:review.note}:{})};
}
