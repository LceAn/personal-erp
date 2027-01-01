export const REMINDER_TYPES={task:'个人待办',warranty:'实物保修到期',medication:'药品有效期',travel:'出行准备',annualFee:'年费核对',repayment:'信用卡还款',loanRepayment:'贷款还款',payday:'工资预计到账',statement:'账单日',membership:'会员续费',phoneBill:'通信缴费',hobbyCard:'兴趣卡券到期',recurringIncome:'固定收入',recurringExpense:'固定支出',income:'收入已记账',benefit:'权益到期',budget:'预算预警',profile:'资料待核对',insurance:'保费缴纳',policyExpiry:'保障到期',document:'证件到期'};
export const CHANNEL_TYPES={'dingtalk-direct':'钉钉机器人私聊',dingtalk:'钉钉群机器人',wecom:'企业微信',feishu:'飞书',bark:'Bark',ntfy:'ntfy',webhook:'自定义 Webhook'};
export function inferChannelType(value){try{const h=new URL(value).hostname;if(h.endsWith('dingtalk.com'))return 'dingtalk';if(h==='qyapi.weixin.qq.com')return 'wecom';if(h.endsWith('feishu.cn')||h.endsWith('larksuite.com'))return 'feishu';if(h==='api.day.app')return 'bark';if(h==='ntfy.sh')return 'ntfy';}catch(_){}return 'webhook';}
// 渠道保存的是「选了哪些类型」。后来新增的类型，对原先全选的渠道默认带上；
// 只选了一部分的渠道保持原样。重新保存后写入 typesRevision，此后完全以用户勾选为准。
export const TYPES_REVISION=3;
const ADDED_TYPES={2:['hobbyCard'],3:['task']};
function withAddedTypes(channel){
 if(channel.typesRevision>=TYPES_REVISION||!Array.isArray(channel.eventTypes))return channel;
 const added=Object.entries(ADDED_TYPES).filter(([revision])=>Number(revision)>(channel.typesRevision||1)).flatMap(([,types])=>types);
 const known=Object.keys(REMINDER_TYPES).filter(type=>!['phoneBill','policyExpiry'].includes(type)&&!added.includes(type));
 return known.every(type=>channel.eventTypes.includes(type))?{...channel,eventTypes:[...new Set([...channel.eventTypes,...added])]}:channel;
}
// 免打扰：起止都设置才生效，支持跨夜（22→7）与同日（12→14）区间，均为北京时间。
const quietRange=settings=>{
 const start=settings?.quietStart,end=settings?.quietEnd;
 return Number.isInteger(start)&&Number.isInteger(end)&&start!==end?{start,end,overnight:start>end}:null;
};
const inside=(range,hour)=>range.overnight?hour>=range.start||hour<range.end:hour>=range.start&&hour<range.end;
export const shanghaiHour=value=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',hourCycle:'h23'}).format(new Date(value)));
export function inQuietHours(settings,reference=new Date()){const range=quietRange(settings);return Boolean(range&&inside(range,shanghaiHour(reference)));}
// 计划时刻落在免打扰内时，挪到同一天最近的可通知整点：深夜提前到开始前一小时，
// 其余顺延到结束时。始终留在当天，避免「提前 N 天」这类按日判断的节点整个丢失。
export function quietAdjustedTime(time,settings){
 const range=quietRange(settings);if(!range||!inside(range,Number(time.slice(0,2))))return time;
 const hour=range.overnight&&Number(time.slice(0,2))>=range.start?range.start-1:range.end;
 return String(hour).padStart(2,'0')+':00';
}
// 昨晚免打扰期间发生、当时没有发出的事项，今天仍可补发。
export function heldOvernight(settings,value){const range=quietRange(settings);return Boolean(range?.overnight&&shanghaiHour(value)>=range.start);}
export function notificationChannels(settings={}){if(Array.isArray(settings.channels))return settings.channels.map(withAddedTypes);return settings.webhookURL?[{id:'legacy-webhook',type:inferChannelType(settings.webhookURL),name:'原有推送渠道',url:settings.webhookURL,enabled:true,eventTypes:Object.keys(REMINDER_TYPES).filter(type=>!['phoneBill','policyExpiry'].includes(type))}]:[];}
