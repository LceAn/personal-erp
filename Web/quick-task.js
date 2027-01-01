import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
// 一句话写待办：认出日期、时间和重复，剩下的就是要做的事。认不出的部分原样留在标题里。
const CN={一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10,日:7,天:7,末:6};
export function cnNumber(text){
  if(/^\d+$/.test(text))return Number(text);
  const match=text.match(/^([一二两三四五六七八九])?(十)?([一二三四五六七八九])?$/);
  return match&&text?(match[2]?(CN[match[1]]||1)*10:0)+(match[2]?CN[match[3]]||0:CN[match[1]||match[3]]||0):NaN;
}
const N='\\d{1,2}|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九]';
const weekday=day=>(new Date(day+'T12:00:00Z').getUTCDay()+6)%7+1;
const real=(y,m,d)=>{const day=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,at=new Date(day+'T12:00:00Z');return Number.isFinite(+at)&&at.toISOString().slice(0,10)===day?day:'';};
export function parseQuickTask(input,today=financeDay()){
  let text=String(input||'').normalize('NFKC').replace(/\s+/g,' ').trim(),due='',time='',repeat='none';
  const take=(pattern,use)=>{const match=text.match(pattern);if(!match||use(match)===false)return false;text=(text.slice(0,match.index)+' '+text.slice(match.index+match[0].length)).replace(/\s+/g,' ').trim();return true;};
  const nextWeekday=(n,offset=0)=>{const gap=n-weekday(today);return addFinanceDays(today,offset?gap+7*offset:gap<0?gap+7:gap);};
  const nextMonthDay=n=>{const [y,m]=today.split('-').map(Number);for(let i=0;i<13;i++){const at=new Date(Date.UTC(y,m-1+i,1)),day=real(at.getUTCFullYear(),at.getUTCMonth()+1,n);if(day&&day>=today)return day;}return '';};
  take(/^(?:请)?(?:提醒我|提醒|记得|别忘了?|帮我记(?:一下|得)?)\s*[,，:]?/u,()=>{});
  take(/每个?工作日/u,()=>{repeat='weekdays';due=today;while(weekday(due)>5)due=addFinanceDays(due,1);})||
    take(/每(?:天|日|晚)(?=上|早|晚|中|下|\s|\d|$|[^\s])/u,match=>{repeat='daily';due=today;if(match[0].endsWith('晚'))text=text.replace(match[0],match[0]+' ');})||
    take(/每(?:个)?(?:周|星期|礼拜)([一二三四五六日天末])/u,match=>{repeat='weekly';due=nextWeekday(CN[match[1]]);})||
    take(new RegExp(`每(?:个)?月(?:的)?\\s*(${N}|[一二]?十?[一二三四五六七八九])\\s*[号日]`,'u'),match=>{const n=cnNumber(match[1]);if(!(n>=1&&n<=31))return false;repeat='monthly';due=nextMonthDay(n);})||
    take(new RegExp(`每年\\s*(${N})\\s*月\\s*(\\d{1,2}|[一二三]?十?[一二三四五六七八九十])\\s*[号日]?`,'u'),match=>{const m=cnNumber(match[1]),d=cnNumber(match[2]),y=Number(today.slice(0,4));due=[y,y+1].map(v=>real(v,m,d)).find(v=>v&&v>=today)||'';if(!due)return false;repeat='yearly';});
  if(!due)take(/(20\d{2})[-/年.](\d{1,2})[-/月.](\d{1,2})[日号]?/u,match=>Boolean(due=real(+match[1],+match[2],+match[3])))||
    take(new RegExp(`(${N})\\s*月\\s*(\\d{1,2}|[一二三]?十?[一二三四五六七八九十])\\s*[号日]?`,'u'),match=>{const m=cnNumber(match[1]),d=cnNumber(match[2]),y=Number(today.slice(0,4));due=[y,y+1].map(v=>real(v,m,d)).find(v=>v&&v>=today)||'';return Boolean(due);})||
    take(/大后天/u,()=>{due=addFinanceDays(today,3);})||take(/后天/u,()=>{due=addFinanceDays(today,2);})||take(/明(?:天|日|早|晚)/u,match=>{due=addFinanceDays(today,1);if(/[早晚]$/u.test(match[0]))time=match[0].endsWith('早')?'08:00':'20:00';})||
    take(/今(?:天|日|晚|早)/u,match=>{due=today;if(match[0].endsWith('晚'))time='20:00';})||
    take(new RegExp(`(${N})\\s*(天|周|个?星期|个?月)(?:之)?后`,'u'),match=>{const n=cnNumber(match[1]);due=/月/.test(match[2])?(()=>{const [y,m,d]=today.split('-').map(Number);const at=new Date(Date.UTC(y,m-1+n,1));return real(at.getUTCFullYear(),at.getUTCMonth()+1,Math.min(d,new Date(Date.UTC(at.getUTCFullYear(),at.getUTCMonth()+1,0)).getUTCDate()));})():addFinanceDays(today,n*(match[2]==='天'?1:7));})||
    take(/(下下|下个?|这个?|本)?(?:周|星期|礼拜)([一二三四五六日天末])/u,match=>{const n=CN[match[2]],offset=match[1]?.startsWith('下下')?2:match[1]?.startsWith('下')?1:0;due=nextWeekday(n,offset);})||
    take(/(\d{1,2})\s*[号日](?!电池|线|楼|门|机|店|房|桌|院)/u,match=>{const n=Number(match[1]);if(n<1||n>31)return false;due=nextMonthDay(n);return Boolean(due);})||take(/月底/u,()=>{const [y,m]=today.split('-').map(Number);due=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);});
  const half='(凌晨|早上|早晨|上午|中午|下午|傍晚|晚上|晚)?';
  const clock=(part,h,m)=>{if(/下午|傍晚|晚/u.test(part||'')&&h<12)h+=12;if(/中午/u.test(part||'')&&h<11)h+=12;if(h>23||m>59)return false;time=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');};
  take(new RegExp(half+'\\s*(\\d{1,2})[:：](\\d{2})','u'),match=>clock(match[1],+match[2],+match[3]))||
    take(new RegExp(half+`\\s*(${N})\\s*点\\s*(半|一刻|三刻|\\d{1,2}分?)?`,'u'),match=>clock(match[1],cnNumber(match[2]),match[3]==='半'?30:match[3]==='一刻'?15:match[3]==='三刻'?45:parseInt(match[3])||0))||
    take(/早上|上午|中午|下午|晚上/u,match=>{time={早上:'08:00',上午:'10:00',中午:'12:00',下午:'15:00',晚上:'20:00'}[match[0]];});
  if(time&&!due)due=today;
  const important=take(/[!！]{1,3}$|^[!！]+|重要[:：]/u,()=>{});
  return {title:text.replace(/^(?:的时候|时|要|去做|,|，|、|:|：)+|(?:,|，|。|提醒我)+$/gu,'').trim()||String(input||'').trim(),due,time,repeat,important};
}
