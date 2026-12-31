import {paydayBreakdown} from '../Web/payday.js';
import {createHash,randomUUID} from 'node:crypto';
import {attentionReminderGroups,attentionEvents,attentionHorizon,ATTENTION_TYPES} from '../Web/attention-model.js';
import {reminderBatch} from '../Web/message-templates.js';
import {notificationChannels,deliverChannel} from './notifications.js';
import {financeDay,addFinanceDays} from '../Web/recurrence.js';
import {inQuietHours} from '../Web/reminder-options.js';
const hash=v=>createHash('sha256').update(v).digest('hex').slice(0,40);
const prune=(map,now)=>Object.fromEntries(Object.entries(map||{}).filter(([,v])=>Date.parse(v.at||v.createdAt||'')>now-90*86400000).slice(-5000));
const short=(value,max)=>{let out='',n=0;for(const c of String(value||'')){n+=Buffer.byteLength(c);if(n>max)return out+'…';out+=c;}return out;};
export function attentionMessageParts(events,title){
 const parts=[];let current=[],bytes=0;
 for(const e of events){const row={...e,title:short(e.title,180)+'【'+ATTENTION_TYPES[e.eventType]+'】',note:e.day+' · '+(Number.isFinite(e.amount)?e.amount.toFixed(2)+' 元 · ':'')+short(e.note,700),digestTitle:title};const size=Buffer.byteLength(row.title+row.note);if(current.length&&(bytes+size>1250||current.length>=12)){parts.push(current);current=[];bytes=0;}current.push(row);bytes+=size;}
 if(current.length)parts.push(current);return parts;
}
function updateDelivery(state,change){const settings=state.notificationSettings||{},delivery=settings.attentionDelivery||{};return {...state,notificationSettings:{...settings,attentionDelivery:change(delivery)}};}
export async function dispatchAttention(runtime,userID,store,{reference=new Date(),fetchImpl=fetch,browserDeliver,dingtalk}={}){
 const now=reference.getTime(),at=reference.toISOString(),day=financeDay(reference),state=await store.load();if(!state.notificationSettings?.attention?.enabled)return [];
 // 免打扰内不认领任务，结束后的下一轮检查照常发送。
 if(inQuietHours(state.notificationSettings,reference))return [];
 const groups=attentionReminderGroups(state,reference);
 const channels=notificationChannels(state.notificationSettings).filter(c=>c.enabled),reports=[];
 if(browserDeliver&&state.notificationSettings?.pushEnabled===true)for(const subscription of await runtime.listPushSubscriptions(userID))channels.push({id:'browser-'+hash(subscription.endpoint),type:'webpush',name:'浏览器后台推送',eventTypes:Object.keys(ATTENTION_TYPES),subscription});
 for(const channel of channels){
  const latest=await store.load(),receipts=latest.notificationSettings?.attentionDelivery?.receipts||{},channelTypes=channel.eventTypes||Object.keys(ATTENTION_TYPES);
  const merged=new Map(groups.map(g=>[g.id,g]));
  // Retry an uncompleted event milestone across midnight, within its 24-hour window.
  for(const job of Object.values(latest.notificationSettings?.attentionDelivery?.jobs||{}))if(job.channelID===channel.id&&job.state!=='accepted'&&job.expiresAt>at&&(!job.nextAttemptAt||job.nextAttemptAt<=at)&&(!job.leaseUntil||job.leaseUntil<=at)){
    const live=attentionEvents(latest,{from:day,to:addFinanceDays(day,attentionHorizon(latest)),reference,includeOverdue:true}).filter(e=>(job.eventIDs||[]).includes(e.id));
    for(const id of job.groupIDs||[])if(id.startsWith('event:')&&!merged.has(id)&&latest.notificationSettings.attention.event!==false)merged.set(id,{id,title:'补发临近事项',events:live.filter(e=>(job.groupEventIDs?.[id]||job.eventIDs||[]).includes(e.id)&&(latest.notificationSettings.attention.categories||Object.keys(ATTENTION_TYPES)).includes(e.eventType))});
  }
  const chosen=[...merged.values()].filter(g=>!receipts[hash(channel.id+':'+g.id)]).map(g=>({...g,events:g.events.filter(e=>channelTypes.includes(e.eventType))})).filter(g=>g.events.length);if(!chosen.length)continue;
  const ids=chosen.map(g=>g.id).sort(),key=hash(channel.id+':'+ids.join('|')),token=randomUUID();let claimed=false;
  await store.update(current=>updateDelivery(current,d=>{
   const job=d.jobs?.[key];if(job?.state==='accepted'||job?.leaseUntil>at||job?.nextAttemptAt>at)return current.notificationSettings.attentionDelivery;
   // A second worker may have completed these groups after our initial read.
   if(ids.every(id=>d.receipts?.[hash(channel.id+':'+id)]))return d;
   claimed=true;return {...d,jobs:{...prune(d.jobs,now),[key]:{...job,at:job?.at||at,state:'claimed',token,leaseUntil:new Date(now+600000).toISOString(),attempts:(job?.attempts||0)+1,sentIDs:job?.sentIDs||[],groupIDs:ids,eventIDs:[...new Set(chosen.flatMap(g=>g.events.map(e=>e.id)))],groupEventIDs:job?.groupEventIDs||Object.fromEntries(chosen.map(g=>[g.id,g.events.map(e=>e.id)])),expiresAt:job?.expiresAt||new Date(now+86400000).toISOString(),channelID:channel.id}}};
  }));if(!claimed)continue;
  let count=0,error=null,messageTitle;
  try{
   // Recompute before every network batch so resolved/cancelled items leave pending deliveries.
   for(let iteration=0;iteration<30;iteration++){
    const current=await store.load(),job=current.notificationSettings.attentionDelivery.jobs[key];if(job.token!==token)break;
    if(!current.notificationSettings?.attention?.enabled)break;
    if(channel.type!=='webpush'&&!notificationChannels(current.notificationSettings).some(c=>c.id===channel.id&&c.enabled))break;
    const progress=current.notificationSettings.attentionDelivery.progress||{},currentGroups=attentionReminderGroups(current,reference);
    const recovery=attentionEvents(current,{from:day,to:addFinanceDays(day,attentionHorizon(current)),reference,includeOverdue:true}).filter(e=>(job.eventIDs||[]).includes(e.id));
    const live=chosen.map(g=>currentGroups.find(c=>c.id===g.id)||{...g,events:g.id.startsWith('event:')&&current.notificationSettings.attention?.event!==false?recovery.filter(e=>(job.groupEventIDs?.[g.id]||job.eventIDs||[]).includes(e.id)&&(current.notificationSettings.attention?.categories||Object.keys(ATTENTION_TYPES)).includes(e.eventType)):[]}),events=[...new Map(live.flatMap(g=>g.events.filter(e=>!progress[hash(channel.id+':'+g.id)]?.ids.includes(e.id))).filter(e=>channelTypes.includes(e.eventType)).map(e=>[e.id,e])).values()];
    if(!events.length)break;
    const settings=current.notificationSettings;
    const kind=chosen.some(g=>g.id.startsWith('month:'))?'month':chosen.some(g=>g.id.startsWith('week:'))?'week':'digest';
    const options={saved:settings.messageTemplates,today:day,kind,part:iteration+1,keyword:channel.type==='dingtalk'?channel.keyword||'Personal ERP':''};
    // Keep payroll out of the public event feed, group bots, generic webhooks,
    // monthly summaries and push notifications on the lock screen.
    if(channel.type==='dingtalk-direct'&&live.some(g=>g.id==='payday:'+day&&g.events.length)&&events.some(e=>e.eventType==='payday'&&e.day===day)){
      options.payroll=paydayBreakdown(current,day.slice(0,7),reference);
      events.sort((a,b)=>Number(b.eventType==='payday')-Number(a.eventType==='payday'));
    }
    const {rows,message}=reminderBatch(events,options);
    let batch=rows;
    if(channel.type==='webhook'){
      // Existing Webhook consumers expect a structured prompts array.
      const parts=attentionMessageParts(events,[...new Set(chosen.map(g=>g.title))].join(' / '));
      batch=parts[0];
      const title=batch[0].digestTitle+(iteration>0?' · 续篇':'')+(parts.length>1?' · 本轮剩余 '+parts.length+' 段':'');
      batch.forEach(e=>e.digestTitle=title);
    }
    if(channel.type!=='webhook')messageTitle??=message.title.replace(/ · 第 [0-9]+ 条$/,'');
    if(channel.type==='webpush')await browserDeliver(channel.subscription,batch,message.title,message.body);
    else await deliverChannel(channel,batch,{fetchImpl,now,dingtalk,userID,message:channel.type==='webhook'?undefined:message});
    const delivered=batch.map(e=>e.id);count+=delivered.length;
    await store.update(s=>updateDelivery(s,d=>{if(d.jobs?.[key]?.token!==token)return d;const progress={...prune(d.progress,now)};for(const group of live){const gkey=hash(channel.id+':'+group.id),matching=group.events.filter(e=>delivered.includes(e.id)).map(e=>e.id);if(matching.length)progress[gkey]={at,ids:[...new Set([...(progress[gkey]?.ids||[]),...matching])]};}return {...d,progress,jobs:{...d.jobs,[key]:{...d.jobs[key],sentIDs:[...new Set([...d.jobs[key].sentIDs,...delivered])]}}};}));
   }
  }catch(e){error=short(e.message,200);}
  await store.update(current=>updateDelivery(current,d=>{
   const job=d.jobs?.[key];if(job?.token!==token)return d;
   const currentGroups=attentionReminderGroups(current,reference),recovery=current.notificationSettings?.attention?.enabled?attentionEvents(current,{from:day,to:addFinanceDays(day,attentionHorizon(current)),reference,includeOverdue:true}).filter(e=>(job.eventIDs||[]).includes(e.id)):[],live=chosen.map(g=>currentGroups.find(c=>c.id===g.id)||{...g,events:g.id.startsWith('event:')&&current.notificationSettings.attention?.event!==false?recovery.filter(e=>(job.groupEventIDs?.[g.id]||job.eventIDs||[]).includes(e.id)&&(current.notificationSettings.attention?.categories||Object.keys(ATTENTION_TYPES)).includes(e.eventType)):[]}),pending=live.flatMap(g=>g.events.filter(e=>channelTypes.includes(e.eventType)&&!d.progress?.[hash(channel.id+':'+g.id)]?.ids.includes(e.id)));
   const complete=!error&&!pending.length,attempts=job.attempts,delay=[1,5,15,60][Math.min(attempts-1,3)];
   return {...d,jobs:{...d.jobs,[key]:{...job,state:complete?'accepted':error?.includes('超时')?'unknown':'pending',leaseUntil:null,nextAttemptAt:complete?null:new Date(now+delay*60000).toISOString(),lastError:error}},receipts:complete?{...prune(d.receipts,now),...Object.fromEntries(ids.map(id=>[hash(channel.id+':'+id),{at,day}]))}:d.receipts};
  }));
  reports.push({channelID:channel.id,channelName:channel.name,at,count,...(messageTitle?{messageTitle}:{}),status:error?'failed':count?'success':'skipped',...(error?{error}:{}),schedule:'attention'});
 }
 return reports;
}
