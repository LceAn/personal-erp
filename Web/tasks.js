import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
// 个人待办：自己写的事，不生成流水。重复待办只记录「做过哪几天」，下一次由规则推算。
export const TASK_REPEATS={none:'不重复',daily:'每天',weekdays:'工作日',weekly:'每周',monthly:'每月',yearly:'每年'};
export const TASK_LIMIT=2000;
const validDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
const weekday=day=>new Date(day+'T12:00:00Z').getUTCDay();
const clampDay=(year,month,day)=>new Date(Date.UTC(year,month,Math.min(day,new Date(Date.UTC(year,month+1,0)).getUTCDate()))).toISOString().slice(0,10);

export function nextOccurrence(task,after){
  const [year,month,day]=task.due.split('-').map(Number);
  if(after<task.due)return task.due;
  if(task.repeat==='daily')return addFinanceDays(after,1);
  if(task.repeat==='weekdays'){let next=addFinanceDays(after,1);while([0,6].includes(weekday(next)))next=addFinanceDays(next,1);return next;}
  if(task.repeat==='weekly'){const gap=(weekday(task.due)-weekday(after)+7)%7||7;return addFinanceDays(after,gap);}
  if(task.repeat==='monthly'||task.repeat==='yearly'){
    // 从原始日期推，31 日遇到小月不会越推越早。
    const step=task.repeat==='monthly'?1:12;
    for(let n=step;n<=1200;n+=step){const next=clampDay(year,month-1+n,day);if(next>after)return next;}
  }
  return '';
}
// 重复待办当前该做的那一次：最早一个还没做的日子，错过的不堆积，只留最近一次。
export function currentOccurrence(task,today=financeDay()){
  if(!task.due||!task.repeat||task.repeat==='none')return task.due||'';
  const last=(task.doneDays||[]).at(-1)||'';
  let day=last?nextOccurrence(task,last):task.due;
  for(let guard=0;guard<4000&&day&&day<today;guard++){const next=nextOccurrence(task,day);if(!next||next>today)break;day=next;}
  return day;
}
export function taskOccurrences(task,from,to,today=financeDay()){
  if(task.status!=='open'||!task.due)return [];
  let day=currentOccurrence(task,today);const days=[];
  while(day&&day<=to&&days.length<370){if(day>=from)days.push(day);if(!task.repeat||task.repeat==='none')break;day=nextOccurrence(task,day);}
  return days;
}
export function applyTask(next,input,ErrorType=Error){
  const type=input.recordType;
  if(!['task','taskDone','taskDelete','eventMark'].includes(type))return false;
  const fail=message=>{throw new ErrorType(message);},now=new Date().toISOString();
  const text=(key,max)=>String(input[key]??'').trim().slice(0,max);
  if(type==='eventMark'){
    const id=text('eventID',240),action=text('action',12),until=text('until',10);
    if(!id)fail('请选择要处理的事项');
    const marks={...next.attentionMarks};
    if(action==='clear')delete marks[id];
    else if(action==='seen')marks[id]={action,at:now};
    else if(action==='snooze'){if(!validDay(until)||until<=financeDay())fail('请选择今天之后的日期');marks[id]={action,until,at:now};}
    else fail('请选择有效的处理方式');
    const keep=Object.entries(marks).sort((a,b)=>String(b[1].at).localeCompare(String(a[1].at))).slice(0,800);
    next.attentionMarks=Object.fromEntries(keep);
    return true;
  }
  const id=text('id',80)||globalThis.crypto.randomUUID();
  next.tasks=[...(next.tasks||[])];
  const index=next.tasks.findIndex(row=>row.id===id),current=next.tasks[index];
  if(type==='taskDelete'){if(!current)fail('这条待办已经不在了');next.tasks.splice(index,1);return true;}
  if(type==='taskDone'){
    if(!current)fail('这条待办已经不在了');
    const row={...current,updatedAt:now};
    if(current.repeat&&current.repeat!=='none'){
      const day=text('day',10);if(!validDay(day))fail('请选择完成的是哪一次');
      const days=new Set(current.doneDays||[]);if(input.done===false)days.delete(day);else days.add(day);
      row.doneDays=[...days].sort().slice(-400);
    }else{row.status=input.done===false?'open':'done';row.doneAt=input.done===false?'':now;}
    next.tasks[index]=row;return true;
  }
  const title=text('title',160);if(!title)fail('写一下要做什么');
  const due=text('due',10),time=text('time',5),repeat=text('repeat',10)||'none';
  if(due&&!validDay(due))fail('请填写有效日期');
  if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))fail('请填写有效时间');
  if(time&&!due)fail('先选日期，再定时间');
  if(!Object.hasOwn(TASK_REPEATS,repeat))fail('请选择重复方式');
  if(repeat!=='none'&&!due)fail('重复待办需要一个开始日期');
  if(!current&&next.tasks.length>=TASK_LIMIT)fail('待办已满，请先清理完成的事项');
  const link=input.link&&typeof input.link==='object'&&/^[a-z-]{1,40}$/.test(input.link.view||'')?{view:input.link.view,...(input.link.tab?{tab:String(input.link.tab).slice(0,40)}:{}),...(input.link.id?{id:String(input.link.id).slice(0,80)}:{})}:current?.link;
  const status=current?.status==='done'&&input.status!=='open'?'done':'open';
  const row={...current,id,title,note:text('note',2000),due,time,repeat,important:input.important===true,status,doneAt:status==='done'?current.doneAt:'',
    source:current?.source||(input.source==='assistant'?'assistant':'me'),createdAt:current?.createdAt||now,updatedAt:now,...(link?{link}:{})};
  // 换了日期或重复方式，旧的完成记录不再对应新的安排。
  if(current&&(current.due!==due||current.repeat!==repeat))delete row.doneDays;
  if(index>=0)next.tasks[index]=row;else next.tasks.push(row);
  return true;
}
// 稍后提醒与「知道了」只影响显示和推送，不改任何档案；涉及钱的事项以流水为准，不能直接勾掉。
export const MONEY_EVENTS=new Set(['repayment','loanRepayment','recurringExpense','recurringIncome','insurance','payday','phoneBill']);
export function eventMark(state,event,today=financeDay()){
  const mark=state.attentionMarks?.[event.id];
  if(!mark)return '';
  if(mark.action==='seen')return MONEY_EVENTS.has(event.eventType)||event.renewalDay?'':'seen';
  return mark.until>today?'snooze':'';
}
