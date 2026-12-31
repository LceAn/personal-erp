// The NAS may run in UTC. The schedule is always expressed in China Standard Time.
const dayMs=86400000,offset=8*3600000;
export const defaultSyncTime='03:00';
export function scheduleTime(value){
  if(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
    throw Object.assign(new Error('请设置有效的北京时间，精确到分钟。'),{statusCode:422});
  return value;
}
export function nextSyncAt(time,after=Date.now()){
  const [hour,minute]=scheduleTime(time).split(':').map(Number);
  const candidate=Math.floor((after+offset)/dayMs)*dayMs-offset+(hour*60+minute)*60000;
  return new Date(candidate<=after?candidate+dayMs:candidate).toISOString();
}
export function syncDue(sync,now=Date.now()){
  return Boolean(sync?.enabled&&sync.nextAt&&Date.parse(sync.nextAt)<=now);
}
export function recordSync(sync,result,now=Date.now()){
  const finishedAt=new Date(now).toISOString();
  const failures=result.ok?0:(sync.failures||0)+1;
  const retry=now+Math.min(60,15*2**Math.min(failures-1,2))*60000;
  return {...sync,failures,lastAttemptAt:finishedAt,
    lastSuccessAt:result.ok?finishedAt:sync.lastSuccessAt,
    lastError:result.ok?null:result.message,
    nextAt:sync.enabled?(result.ok?nextSyncAt(sync.time,now):new Date(retry).toISOString()):null,
    history:[{...result,finishedAt},...(sync.history||[])].slice(0,12)};
}
export function publicSync(sync,running=false){
  return {configured:Boolean(sync?.fingerprint||sync?.pending),pending:Boolean(sync?.pending),enabled:Boolean(sync?.enabled),running,
    time:sync?.time||defaultSyncTime,zone:'Asia/Shanghai',nextAt:sync?.nextAt||null,
    verifiedFiles:sync?.verifiedFiles??null,verifiedBytes:sync?.verifiedBytes??null,
    lastSuccessAt:sync?.lastSuccessAt||null,lastError:sync?.lastError||null,history:sync?.history||[]};
}
