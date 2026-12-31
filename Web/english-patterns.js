// Dynamic interface copy. These patterns recognize UI formats, never translate
// arbitrary text with a service or coerce an amount back into the ledger.
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const weekday={日:'Sun',天:'Sun',一:'Mon',二:'Tue',三:'Wed',四:'Thu',五:'Fri',六:'Sat'};
const known=(labels,key)=>Object.hasOwn(labels,key)?labels[key]:key;
const many=(n,noun,plural=noun+'s')=>n+' '+(Number(n)===1?noun:plural);
const units={
  '笔往来':['transfer'],'站':['stop'],'次旅行':['trip'],
  '天':['day'],'日':['day'],'个月':['month'],'年':['year'],'周':['week'],'小时':['hour'],'分钟':['minute'],'秒':['second'],
  '笔':['entry','entries'],'笔账':['entry','entries'],'笔流水':['entry','entries'],'条流水':['entry','entries'],'笔支出':['expense'],'笔收入':['deposit'],
  '条':['record'],'项':['item'],'次':['use'],'期':['payment'],'份':['file'],'件':['item'],'张':['card'],'台':['device'],'种':['type'],'类':['category','categories'],
  '份文件':['file'],'行':['row'],'行可核对':['row for review','rows for review'],'笔计入收支':['entry to post','entries to post'],
  '个视图':['view'],'个工具':['tool'],'条操作':['operation'],'份附件':['attachment'],'个模型':['model'],'个号码':['number'],
  '笔内购':['in-app purchase'],'款游戏':['game'],'笔购买流水':['purchase'],'笔记录':['entry','entries'],'条调用':['request'],
  '项安排':['event'],'件安排':['event'],'项记录':['record'],'项周期计划':['schedule'],'个通知渠道':['notification channel'],
  '个区域':['site'],'条区内连接':['local connection'],'条跨区连接':['cross-site connection'],'辆车':['vehicle'],'个候选地点':['place suggestion'],
  '个候选物品':['item suggestion'],'个愿景':['goal'],'个生活片段':['highlight'],'条生活记录':['activity','activities'],'件装备':['piece of gear','pieces of gear'],
  '个':['item'],'个账户':['account'],'个在用账户':['active account'],'张信用卡':['credit card'],'个额度池':['credit pool'],'个分类':['category','categories'],
  '个兴趣':['hobby','hobbies'],'条日志':['entry','entries'],'项权益':['benefit'],'项周期责任':['commitment'],'项周期收支':['recurring entry','recurring entries'],'个地区':['region'],'个功能入口':['feature'],
  '份档案':['record'],'份原件':['original'],'个原件':['original'],'份记录':['record'],'份工资单':['payslip'],'条收入日志':['income entry','income entries'],
  '条保障档案':['contribution record'],'项购买计划':['planned purchase'],'件物品':['item'],'个会话':['session'],
  '个版本':['release'],'个有效授权':['active grant'],'条备忘录':['note'],'条自定义规则':['custom rule'],'条待办':['task'],'次活动':['session'],
  '段':['trip'],'趟':['trip'],'本':['book'],'部':['title'],'款':['game'],'辆':['vehicle'],'篇':['note'],'枚勋章':['medal'],'积分':['point'],'分':['point']
};
const numberAndUnit=/^([0-9][\d,]*(?:\.\d+)?)\s*([\u3400-\u9fff]+)$/u;
const money=/^([+-]?[¥$€£][\d,.]+(?:[KMBT]| 万)?)$/;
const month=n=>months[+n-1];
const dayLabel=(m,d)=>month(m)+' '+Number(d);
const gregorian=/^(?:(\d{4})\s*年\s*)?(0?[1-9]|1[012])\s*月(?:\s*(\d{1,2})\s*日)?(?:\s*(?:周|星期)([一二三四五六日天]))?(?:\s+(\d\d?:\d\d(?::\d\d)?))?$/u;
const lunarNumeral=text=>[...text].reduce((n,digit)=>n+Math.max(0,'零一二三四五六七八九'.indexOf(digit))+(digit==='十'?10:digit==='廿'?20:0),0);
function asDate(s){
  const found=gregorian.exec(s);
  if(found){
    const [,year,m,d,w,time]=found;
    return (w?weekday[w]+', ':'')+month(m)+(d?' '+Number(d):'')+(year?(d?', ':' ')+year:'')+(time?' '+time:'');
  }
  if(/^\d{4}\s*年$/.test(s))return s.slice(0,4);
  const lunar=/^农历(闰?)(正|冬|腊|[一二三四五六七八九十]{1,2})月([初零一二三四五六七八九十廿]{1,3})$/.exec(s);
  if(lunar)return 'Lunar '+(lunar[1]?'leap ':'')+({正:1,冬:11,腊:12}[lunar[2]]||lunarNumeral(lunar[2]))+'/'+(lunar[3]==='二十'?20:lunar[3]==='三十'?30:lunarNumeral(lunar[3]));
  return s;
}

function amounts(s,labels){
  const unit=numberAndUnit.exec(s);
  if(unit&&Object.hasOwn(units,unit[2]))return many(unit[1],...units[unit[2]]);
  const ratio=/^((?:\d[\d,]*\s*)?\/\s*)(\d[\d,]*)\s*([\u3400-\u9fff]+)$/u.exec(s);
  if(ratio&&Object.hasOwn(units,ratio[3]))return ratio[1]+many(ratio[2],...units[ratio[3]]);
  const shown=/^(剩余|剩|还差|还有|余|提前|已过期|已逾期|逾期|近|最近|未来|查看全部|展开全部|共|已录入|待核对|已填|已还|含|标准年费|年费|待还|应还|可用|最低|单次|余额|负债|开销|净支出|预算|超出目标|支出|收入|进账|入账收入|入账支出|实际收入|实际支出|实际结余|收支结余|净资产|原账单|工资实发|现金入账|个人缴费|单位缴费|个人|单位|工资到账|其他收入|公积金双方|个税|本期应还|已缴|已扣|核销|额度|购入原值|还款|每月|使用率|平均使用率|平均回收|负债率|建议占收入|建议|每月储蓄目标|生活必需开销|额外娱乐支出|全年预估|过期余量|距开卡|本期未记|可花额度)\s*(.+)$/u.exec(s);
  if(shown){
    const [,name,amount]=shown;
    const m=numberAndUnit.exec(amount);
    const val=m&&Object.hasOwn(units,m[2])?many(m[1],...units[m[2]]):amount;
    if(val!==amount||money.test(amount)||/^(?:未录入|—|\d{4}-\d\d-\d\d|\d+(?:\.\d+)?%?)$/.test(amount)){
      if(['剩余','剩','余','还有','还差'].includes(name))return val+(name==='还差'?' to go':' left');
      if(name==='提前')return val+' ahead';
      if(name==='近'||name==='最近')return 'Last '+val;
      if(name==='未来')return 'Next '+val;
      if(name==='共')return val+' total';
      if(name==='每月')return val+' / mo';
      if(name==='距开卡')return 'Opened '+val+' ago';
      const key=({已逾期:'Overdue',已过期:'Expired',查看全部:'View all',展开全部:'Show all',含:'Includes',已填:'Entered',已录入:'Recorded',已还:'Paid',单次:'Per use',已缴:'Paid',已扣:'Withheld',平均使用率:'Avg. usage',平均回收:'Avg. recovery',建议占收入:'Suggested share',建议:'Suggested',生活必需开销:'Essentials',额外娱乐支出:'Leisure',全年预估:'Est. annual cost',过期余量:'Expired balance',进账:'In',使用率:'Usage',个人:'Employee',单位:'Employer',负债:'Debt',额度:'Limit',购入原值:'Cost',最低:'Minimum'})[name]||known(labels,name);
      return key+' '+known(labels,val);
    }
  }
  const period=/^(.+?)\s*\/\s*([天日月年次季周])$/.exec(s);
  if(period&&money.test(period[1]))return period[1]+' / '+({天:'day',日:'day',月:'mo',年:'yr',次:'use',季:'qtr',周:'wk'})[period[2]];
  const prefix=/^(\d+)\s*(天前|天后|分钟前|小时前|个月前|个月后|个月有入账|个月有记录|个月没有流水|个月的缴费档案|个有记录月份|个账户有变动|个在用|个尾号待补|张有欠款|张待还|张卡未达标|张需要关注|张逾期|项待达标|项已持有|项参与|项待盘点|期暂缓|期未到期|项待核对|条未读消息|条未读|项提醒|笔消费|个待办|进行中|已暂停|次剩余|笔未确认|笔收入|条已完成|次可用|天没有记账了)$/u.exec(s);
  if(prefix){
    const [,n,key]=prefix;
    const word=key.replace(/(前|后)$/,'');
    if(Object.hasOwn(units,word))return key.endsWith('前')?many(n,...units[word])+' ago':'In '+many(n,...units[word]);
    if(key==='天没有记账了')return many(n,'day')+' since your last entry';
    if(key.startsWith('个月')||key.startsWith('个有记录'))return many(n,'month')+({个月有入账:' with income',个月有记录:' recorded',个月没有流水:' without entries',个月的缴费档案:' of contributions',个有记录月份:' recorded'})[key];
    return n+' '+({个账户有变动:'with activity',个在用:'active',个尾号待补:'missing last digits',张有欠款:'with balances',张待还:'due',张卡未达标:'below target',张需要关注:'need review',张逾期:'overdue',项待达标:'below target',项已持有:'owned',项参与:'included',项待盘点:'to review',期暂缓:'paused',期未到期:'upcoming',项待核对:'to review',条未读消息:'unread',条未读:'unread',项提醒:'reminders',笔消费:'purchases',个待办:'tasks',进行中:'active',已暂停:'paused',次剩余:'left',笔未确认:'pending',笔收入:'income entries',条已完成:'completed',次可用:'available'})[key];
  }
  return s;
}

function calendar(s,labels){
  let m;
  if((m=/^(\d{4}-\d{2}-\d{2})( 今天)?，(\d+) 条已记账，(\d+) 项待办与预计(?:，(.+))?$/.exec(s)))
    return m[1]+(m[2]?' today':'')+', '+many(m[3],'entry','entries')+', '+m[4]+' planned'+(m[5]?', '+m[5].split('，').join(', '):'');
  if((m=/^(\d+)\s*月\s*(\d+)\s*日，(\d+) (件|笔账|件安排)(?:，要付 (.+))?$/.exec(s)))
    return dayLabel(m[1],m[2])+', '+(m[4]==='笔账'?many(m[3],'entry','entries'):many(m[3],'task'))+(m[5]?', '+m[5]+' due':'');
  if((m=/^(\d{4})\s*年度?(累计|回顾|每一天|收支计划|缴费记录|支出|收入|账单)$/.exec(s)))return m[1]+' '+({累计:'total',回顾:'in review',每一天:'calendar',收支计划:'plan',缴费记录:'contributions',支出:'spending',收入:'income',账单:'statement'})[m[2]];
  if((m=/^(?:每月\s*(\d+)\s*日|(\d+)\s*日\s*(还款|出账)|(账单|还款)\s*(\d+)\s*日)$/.exec(s))){
    if(m[1])return 'Monthly · Day '+m[1];
    return ((m[3]||m[4])==='还款'?'Due ':'Statement ')+'day '+(m[2]||m[5]);
  }
  if((m=/^([0-1]?\d)\s*月\s*(预算|工资|流入|流出|账本|没有流水|净资产|合计|支出|收入|应入账)(.*)$/.exec(s))&&month(m[1])){
    const key=({预算:'budget',工资:'salary',流入:'inflow',流出:'outflow',账本:'ledger',没有流水:'· no entries',净资产:'net worth',合计:'total',支出:'expenses',收入:'income',应入账:'expected'})[m[2]];
    return month(m[1])+' '+key+(m[3]?m[3].replace(/^，(\d+) 笔$/,(_,n)=>', '+many(n,'entry','entries')):'');
  }
  if((m=/^(\d{1,2})月：(?:没有流水记录|收入 ([^\s]+(?: 万)?)，支出 ([^\s，]+(?: 万)?))(，查看流水)?$/.exec(s)))return month(m[1])+' · '+(m[2]?'Income '+m[2]+', expenses '+m[3]:'No transactions')+(m[4]?' · View entries':'');
  if((m=/^(\d{4}-\d\d-\d\d|\d\d-\d\d|\d+\/\d+) (到期|计划|入账|还款|起提醒)$/.exec(s)))return ({到期:'Expires ',计划:'Planned ',入账:'Posts ',还款:'Due ',起提醒:'Remind from '})[m[2]]+m[1];
  if((m=/^补录(微信支付|支付宝) (\d{4}-\d\d)$/.exec(s)))return 'Backfill '+(m[1]==='支付宝'?'Alipay':'WeChat Pay')+' · '+m[2];
  if((m=/^查看 (\d{4}-\d\d(?:-\d\d)?) (日历|流水)$/.exec(s)))return 'Open '+(m[2]==='日历'?'calendar':'ledger')+' · '+m[1];
  if((m=/^(.+?)，放 (\d+) 天$/.exec(s))&&asDate(m[1])!==m[1])return asDate(m[1])+' · '+many(m[2],'day')+' off';
  if((m=/^(月度回顾|年度回顾|周度回顾) (\d.+)$/.exec(s)))return labels[m[1]]+' '+m[2];
  if((m=/^(截至|最近一笔在|录入|查看) (.+?)( 账本支出| 明细|缴费)?$/.exec(s))){
    const date=asDate(m[2]);
    if(date!==m[2]||/^\d{4}-\d\d-\d\d$/.test(date))return ({截至:'Through ',最近一笔在:'Last entry · ',录入:'Add ',查看:'View '})[m[1]]+date+(m[3]?' '+(m[3]==='缴费'?'contributions':known(labels,m[3].trim())):'');
  }
  if((m=/^(\d{4}-\d\d) 收入与薪税$/.exec(s)))return 'Income & tax · '+m[1];
  if((m=/^(\d{4} 年 \d+ 月)账本支出$/.exec(s)))return asDate(m[1])+' spending';
  if((m=/^(\d{4}-\d{2}) 可花额度$/.exec(s)))return m[1]+' available';
  if((m=/^第 (\d+) 周$/.exec(s)))return 'Week '+m[1];
  if((m=/^每周(一|二|三|四|五|六|日)$/.exec(s)))return 'Every '+weekday[m[1]];
  if((m=/^较 (.+?) (持平|增加|减少)$/.exec(s)))return ({持平:'Unchanged',增加:'Up',减少:'Down'})[m[2]]+' vs. '+asDate(m[1]);
  return s;
}
// Generated captions in Calendar, Overview, Review and Travel. Match whole
// captions only, and keep formatted numbers and currencies intact.
function reportText(s){
  let m;
  if((m=/^第 (\d+) (站|天)$/.exec(s)))return (m[2]==='站'?'Stop ':'Day ')+m[1];
  if((m=/^其余 (\d+) 类$/.exec(s)))return many(m[1],'other category','other categories');
  if((m=/^记账 (\d+) 天$/.exec(s)))return 'Logged on '+many(m[1],'day');
  if((m=/^核对本期流水 \((\d+)\)$/.exec(s)))return 'Check transactions ('+m[1]+')';
  if((m=/^最长连续记账 (\d+) 天。?$/.exec(s)))return 'Longest streak of '+many(m[1],'day');
  if((m=/^(\d{1,2}\s*月(?:\s*\d{1,2}\s*日)?)净支出(并列)?最高。?$/.exec(s))){
    const date=asDate(m[1]);
    if(date!==m[1])return (m[2]?'tied for highest net spending ':'highest net spending ')+(m[1].endsWith('日')?'on ':'in ')+date+'.';
  }
  if((m=/^较上月 ([+−-])(.*)$/.exec(s))&&money.test(m[2]))return m[1]+m[2]+' vs last month';
  if((m=/^较 (\d{1,2}月\d{1,2}日) ([+−-])(.*)$/.exec(s))&&money.test(m[3]))return m[2]+m[3]+' since '+asDate(m[1]);
  if((m=/^比(上月|上年)(同期)?(多|少) (.+)$/.exec(s))&&money.test(m[4])){
    return m[4]+(m[3]==='多'?' more than ':' less than ')+(m[2]?'the same period ':'')+(m[1]==='上月'?'last month':'last year');
  }
  if((m=/^对比(上月|上年)(同期)? · (\d{4}-\d\d-\d\d) 至 (\d{4}-\d\d-\d\d)$/.exec(s)))return 'Compared with '+m[3]+' to '+m[4];
  if((m=/^收入 ([^，]+)，花掉 ([^，]+)，(留下|超出) (.+)。点一条支流看细节。$/.exec(s))&&[m[1],m[2],m[4]].every(v=>money.test(v))){
    return m[1]+' in, '+m[2]+' spent, '+m[4]+(m[3]==='留下'?' left.':' over income.')+' Select a branch for details.';
  }
  return s;
}

export function formatEnglish(text,labels){
  if(!text||text.length>1000||!/[\u3400-\u9fff]/u.test(text))return text;
  return fragment(text,labels,0);
}
function fragment(s,labels,depth){
  if(!s||depth>5||!/[\u3400-\u9fff]/u.test(s))return s;
  if(Object.hasOwn(labels,s))return labels[s];
  const part=piece=>fragment(piece.trim(),labels,depth+1);
  let result=reportText(s);
  if(result!==s)return result;
  result=asDate(s);
  if(result!==s)return result;
  result=calendar(s,labels);
  if(result!==s)return result;
  result=amounts(s,labels);
  if(result!==s)return result;
  result=recordMessages(s,part);
  if(result!==s)return result;
  result=message(s,part,labels);
  if(result!==s)return result;
  result=details(s,part,labels);
  if(result!==s)return result;
  for(const [delimiter,separator] of [[' · ',' · '],['，',', '],[' / ',' / '],['：',': ']]){
    if(!s.includes(delimiter))continue;
    const pieces=s.split(delimiter),translated=pieces.map(part);
    if(pieces.some((p,i)=>p.trim()!==translated[i]))return translated.join(separator);
  }
  if(s.startsWith('· '))return '· '+part(s.slice(2));
  if(s.endsWith(' ·'))return part(s.slice(0,-2))+' ·';
  if(s.endsWith(' *'))return part(s.slice(0,-2))+' *';
  return s;
}
function message(s,part,labels){
  let m;
  if((m=/^单次最多导入 (\d+) 行，请按月份分批处理$/.exec(s)))return `Import up to ${m[1]} rows per batch. Split the statement by month.`;
  if((m=/^通知服务返回 HTTP (\d{3})$/.exec(s)))return `The notification service returned HTTP ${m[1]}.`;
  if((m=/^平台拒绝通知（错误码 ([^）]+)），请检查关键词、签名或白名单$/.exec(s)))return `Notification rejected (code ${m[1]}). Check keywords, signature and allowed sources.`;
  if((m=/^请检查文字内容，长度上限为 (\d+) 个字符。$/.exec(s)))return `Check the text. Enter up to ${m[1]} characters.`;
  if((m=/^当前已安装 v([^，]+)，请上传更高版本。$/.exec(s)))return `Version ${m[1]} is installed. Upload a newer version.`;
  if((m=/^请选择同币种、在用且适用于这笔记录的(.+)$/.exec(s)))return `Choose an eligible, active account in the same currency (${part(m[1])}).`;
  if((m=/^(地图着色器无法编译|地图着色器无法链接|浮雕着色器)：([\s\S]*)$/.exec(s)))return ({地图着色器无法编译:'Map shader compilation failed',地图着色器无法链接:'Map shader linking failed',浮雕着色器:'Relief shader'})[m[1]]+' — '+m[2];
  if((m=/^(?:待办与提醒|待办)，(\d+) 条未读$/.exec(s)))return 'Reminders, '+m[1]+' unread';
  if((m=/^(.+)，打开账户菜单$/.exec(s)))return m[1]+', open account menu';
  if((m=/^(早上好|上午好|中午好|下午好|晚上好|夜深了|欢迎回来)，(.+)$/.exec(s)))return labels[m[1]]+', '+m[2];
  if((m=/^(已连接|已同步|已断开) · (JSON|MySQL|JSON 文件)(，查看运行状态)?$/.exec(s)))return part(m[1])+' · '+part(m[2])+(m[3]?', view status':'');
  if((m=/^(?:今天有 (\d+) 件事要办，先从「(.+?)」开始。)$/.exec(s)))return many(m[1],'task')+' today. Start with “'+part(m[2])+'”.';
  if((m=/^「(.+)」要怎么处理？$/.exec(s)))return 'How should I handle “'+part(m[1])+'”?';
  if((m=/^(?:还|付)(.+?)账单$/.exec(s)))return 'Pay '+m[1]+' statement';
  if((m=/^(.+?)已过还款日$/.exec(s)))return m[1].trim()+' · overdue';
  if((m=/^(.+?) (年费未达标|可评估提额)$/.exec(s)))return m[1]+' · '+(m[2]==='年费未达标'?'Fee target unmet':'Review limit increase');
  if((m=/^已录入剩余 (\d+) 次 · 到期；结合实际需要使用$/.exec(s)))return many(m[1],'use')+' left · Expiring';
  if((m=/^权益到期，还剩 (\d+) 次$/.exec(s)))return 'Benefit expires with '+many(m[1],'use')+' left';
  if((m=/^([^\s·，]+?)(要到期|续费|到期|自动入账|进度)$/.exec(s)))return m[1]+({要到期:' expires soon',续费:' renewal',到期:' expires',自动入账:' · Auto-post',进度:' · Progress'})[m[2]];
  if((m=/^查看(.+?)勋章$/.exec(s)))return 'View medal · '+part(m[1]);
  if((m=/^(.+?)，(记账习惯|现金流|资产与负债|家庭与保障|数据完整|投资理财|生活档案)，(金牌|银牌|铜牌)，(已获得|待解锁|待补数据)(?:，(.+?))?$/.exec(s)))return m.slice(1).filter(Boolean).map(part).join(', ');
  if((m=/^距「(.+?)」还差 (\d+) 分$/.exec(s)))return many(m[2],'point')+' to '+part(m[1]);
  if((m=/^第 (\d+) 份原件$/.exec(s)))return 'Original '+m[1];
  if((m=/^全部标签（(\d+)）$/.exec(s)))return 'All tags ('+m[1]+')';
  if((m=/^第 (\d+) \/ (\d+) 页$/.exec(s)))return 'Page '+m[1]+' of '+m[2];
  if((m=/^(?:显示|已显示) (\d+) \/ (\d+) (个账户|项|条|份)$/.exec(s)))return 'Showing '+m[1]+' of '+m[2];
  if((m=/^更新于 ([\d:]+)$/.exec(s)))return 'Updated '+m[1];
  if((m=/^(已完成|已开启) (\d+) 项，共 (\d+) 项$/.exec(s)))return m[2]+' / '+m[3]+(m[1]==='已完成'?' complete':' enabled');
  if((m=/^([\d/ ]+) (已完成|已显示|项已完成|已穿戴)$/.exec(s)))return m[1]+({已穿戴:' equipped',已显示:' visible',已完成:' done',项已完成:' done'})[m[2]];
  if((m=/^查看更早的 (\d+) 个版本$/.exec(s)))return 'View '+m[1]+' earlier releases';
  if((m=/^可选分类：(.+)$/.exec(s)))return 'Categories: '+m[1].split('、').map(part).join(', ');
  return s;
}

function details(s,part,labels){
  let m;
  if((m=/^本周关注 (\d+) 项$/.exec(s)))return many(m[1],'item')+' this week';
  if((m=/^(\d{4}) 年预算目标$/.exec(s)))return m[1]+' budget goals';
  if((m=/^带入已设的 (\d+) 个月合计$/.exec(s)))return 'Use totals from '+many(m[1],'month');
  if((m=/^尾号 (\d{2,6})$/.exec(s)))return '•••• '+m[1];
  if((m=/^(年费合计|总待还（含未出账）|本期应还|余额|应还) ([¥€£$][\d,.]+[KMBT]?)$/.exec(s)))return ({年费合计:'Total fees','总待还（含未出账）':'All balances incl. unbilled',本期应还:'Due',余额:'Balance',应还:'Due'})[m[1]]+' '+m[2];
  if((m=/^([¥€£$][\d,.]+[KMBT]?) 可用$/.exec(s)))return m[1]+' available';
  if((m=/^([A-Z][a-z]{2} \d+) 入账$/.exec(s)))return 'Posts '+m[1];
  if((m=/^(\d{4} 年 \d+ 月)每一天$/.exec(s)))return 'Every day of '+part(m[1]);
  if((m=/^已开启 (\d+ \/ \d+) 项$/.exec(s)))return m[1]+' enabled';
  if((m=/^发布于 (\d{4}-\d\d-\d\d)$/.exec(s)))return 'Released '+m[1];
  if((m=/^([+-]?)¥([\d,.]+) 万$/.exec(s)))return m[1]+'¥'+Number((Number(m[2].replaceAll(',',''))*10).toFixed(2))+'K';
  if((m=/^(负债率|每月储蓄目标|账户余额|信用卡待还|还款纪律|额度使用|年费回收|持卡活跃|资料完备|库存价值|账面余额|失败|待重试|已规划|周期分期|付完手头还剩|已运行) ([\d/¥,.% 万KBMT]+(?:期)?|不到 1 分钟)$/.exec(s)))return (m[1]==='已规划'?'Planned':m[1]==='已运行'?'Up':part(m[1]))+' '+part(m[2]);
  if((m=/^(\d+) 个月(已填|计划储蓄|已分配|应急金)(.*)$/.exec(s)))return many(m[1],'month')+' '+({已填:'entered',计划储蓄:'planned savings',已分配:'allocated',应急金:'of reserves'})[m[2]]+m[3];
  if((m=/^现金可覆盖 ([\d.]+) 个月固定支出$/.exec(s)))return 'Covers '+many(m[1],'month')+' of fixed expenses';
  if((m=/^来自 (\d+) 个月的薪资资料$/.exec(s)))return many(m[1],'month')+' of payslips';
  if((m=/^(\d+) 个月有实际个税记录，测算税额不计入累计。(部分保障项目缺失，合计仅含已填金额。)?“—” 表示未录入。$/.exec(s)))return many(m[1],'month')+' of recorded tax. Estimates excluded. '+(m[2]?'Some contributions are missing. ':'')+'A dash means no entry.';
  if((m=/^严格按 (\d{4}-\d\d) 的档案汇总$/.exec(s)))return m[1]+' records only';
  if((m=/^实际收入 (.+?) · 实际结余 (.+?)。结余是账本计算值，不代表已转入储蓄账户。$/.exec(s)))return 'Income '+part(m[1])+' · Balance '+part(m[2])+'. A ledger surplus does not mean money was transferred to savings.';
  if((m=/^复制 (\d{4}-\d\d)( 的预算，保存前可修改)?$/.exec(s)))return 'Copy '+m[1]+(m[2]?' budget. Edit before saving.':'');
  if((m=/^查看 (.+?) 卡片资料$/.exec(s)))return 'View card · '+m[1];
  if((m=/^查看(.+?) (\d{4}-\d\d) 的 (\d+) 笔流水$/.exec(s)))return m[1]+' · '+m[2]+' · '+many(m[3],'entry','entries');
  if((m=/^(查看完整卡号|管理|扣费账户|打开档案|切换至|发给|查看账户) (.+?)$/.exec(s)))return ({查看完整卡号:'View full number',管理:'Manage',扣费账户:'Charged to',打开档案:'Open',切换至:'Switch to',发给:'To',查看账户:'View account'})[m[1]]+' · '+m[2];
  if((m=/^([\d/]+) 张可算账期$/.exec(s)))return m[1]+' cycles known';
  if((m=/^按刷卡笔数 ([\d/ ]+)$/.exec(s)))return 'Purchases '+m[1];
  if((m=/^含 (\d+) 张附属卡$/.exec(s)))return 'Includes '+many(m[1],'supplementary card');
  if((m=/^([+-]\d+) 天$/.exec(s)))return many(m[1],'day');
  if((m=/^随手刷约 (\d+) 天$/.exec(s)))return 'Typical · '+many(m[1],'day');
  if((m=/^([\d.]+) 分\s*\/\s*元$/.exec(s)))return many(m[1],'pt')+' / ¥';
  if((m=/^查看([^·，\s]+)档案$/.exec(s)))return 'View '+part(m[1])+' profile';
  if((m=/^＋ 记(.+?)$/.exec(s)))return '＋ Log '+part(m[1]);
  if((m=/^([^·，\s]+)近期情况$/.exec(s)))return 'Recent · '+part(m[1]);
  if((m=/^距离目标还有 (\d+) 次$/.exec(s)))return many(m[1],'session')+' to go';
  if((m=/^已有 (\d+) 次历史活动，未登记明细$/.exec(s)))return many(m[1],'past session')+' without details';
  if((m=/^查看 (.+) (\d{4}-\d\d-\d\d) 的到期日历$/.exec(s)))return 'Show expiry · '+m[1]+' · '+m[2];
  if((m=/^再往后还有 (\d+) 件，最近的是 (.+?)的「(.+)」$/.exec(s)))return m[1]+' more. Next is “'+part(m[3])+'” on '+part(m[2])+'.';
  if((m=/^，还有 (\d+) 小时 (\d+) 分$/.exec(s)))return ' · '+m[1]+' h '+m[2]+' min left';
  if((m=/^筛选结果 ([\d/ ]+) 人$/.exec(s)))return 'Members · '+m[1];
  if((m=/^个人与单位缴费合计至 (\d{4}-\d\d)$/.exec(s)))return 'Both shares through '+m[1];
  if((m=/^(\d{4}-\d\d) 尚无档案，当前月份保持为空，不借用其他月份的金额。$/.exec(s)))return 'No record for '+m[1]+'. Other months are excluded.';
  if(s.startsWith('— 表示未录入。* 表示合计')&&(m=/历史从 (\d{4}-\d\d) 起。/.exec(s))){
    const key=s.replace(m[0],'');
    if(Object.hasOwn(labels,key))return labels[key]+' History starts in '+m[1]+'.';
  }
  if((m=/^登录于 (.+?) · (?:有效期至|到期) (.+)$/.exec(s)))return 'Signed in '+part(m[1])+' · Expires '+part(m[2]);
  if((m=/^(\d{4}–\d{4}) 年$/.exec(s)))return m[1];
  if((m=/^已显示全部 (\d+) 项$/.exec(s)))return 'All '+m[1]+' visible';
  if((m=/^备用键 (.+)$/.exec(s)))return 'Also '+m[1].split('、').join(', ');
  if((m=/^(修改|启用)「(.+?)」(?:的快捷键)?$/.exec(s)))return (m[1]==='修改'?'Edit shortcut · ':'Enable · ')+part(m[2]);
  if((m=/^本地附件 (\d+) 份$/.exec(s)))return many(m[1],'local file');
  if((m=/^(版本|前端|服务端) (v[\d.]+)$/.exec(s)))return ({版本:'Version',前端:'Client',服务端:'Server'})[m[1]]+' '+m[2];
  if((m=/^(\d+) 项权益已过期但仍有库存$/.exec(s)))return many(m[1],'expired benefit')+' with unused credits';
  if((m=/^约 ([\d.]+ [KMG]?B)$/.exec(s)))return 'About '+m[1];
  if((m=/^已有 (\d+) 份快照，按历史流水补算缺失的月末净值。$/.exec(s)))return many(m[1],'snapshot')+'. Missing month-end values use ledger history.';
  if((m=/^家底册 (v[\d.]+) · (.+?) 检查$/.exec(s)))return 'Jiadice '+m[1]+' · Checked '+part(m[2]);
  if((m=/^(\d+) 端口$/.exec(s)))return 'Port '+m[1];
  if((m=/^已有 (\d+) 个可用账户。已填好今天的余额？用「补录历史」避免重复扣款。$/.exec(s)))return many(m[1],'available account')+'. Entered current balances? Choose Backfill to avoid double counting.';
  if((m=/^(查看|录入) (\d+) 月(明细|缴费)$/.exec(s)))return (m[1]==='查看'?'View ':'Add ')+month(m[2])+(m[3]==='明细'?' details':' contributions');
  return s;
}

// Copy for file selection, statement review and document status. Numbers are
// provided by the original view. Do not parse a sentence as a transaction here.
function recordMessages(s,part){
  let m;
  if((m=/^第 (\d+) 行$/.exec(s)))return 'Row '+m[1];
  if((m=/^(\d+) 年到期$/.exec(s)))return 'Expires in '+m[1];
  if((m=/^已选 (\d+) 份$/.exec(s)))return m[1]+' selected';
  if((m=/^(待上传|已存) (\d+) 个$/.exec(s)))return m[2]+(m[1]==='待上传'?' pending':' saved');
  if((m=/^其中 (\d+) 份没有原件，仅列入清单。$/.exec(s)))return many(m[1],'record')+' without files. Included in the list only.';
  if((m=/^正在上传原件 (\d+) \/ (\d+)$/.exec(s)))return 'Uploading '+m[1]+' of '+m[2];
  if((m=/^已导出 (\d+) 份档案的清单$/.exec(s)))return 'Exported '+many(m[1],'record');
  if((m=/^已复制 (\d+) 条履历$/.exec(s)))return 'Copied '+many(m[1],'résumé entry','résumé entries');
  if((m=/^(档案已保存。)(.+)$/.exec(s)))return 'Record saved. '+part(m[2]);
  if((m=/^已保存 (\d+) 个原件$/.exec(s)))return 'Saved '+many(m[1],'original');
  if((m=/^跳过 (\d+) 个重复文件$/.exec(s)))return 'Skipped '+many(m[1],'duplicate file');
  if((m=/^(\d+) 个未上传，(.+)$/.exec(s)))return m[1]+' failed · '+part(m[2]);
  if((m=/^文件或行异常 (\d+) 项，请查看底部清单$/.exec(s)))return many(m[1],'issue')+'. See the list below.';
  if((m=/^另有 (\d+) 行不参与入账$/.exec(s)))return many(m[1],'other row')+' excluded';
  if((m=/^还有 (\d+) 组支付方式需要选择账户或跳过。$/.exec(s)))return 'Match or skip '+many(m[1],'payment group')+'.';
  if((m=/^待匹配 (\d+) 组账户$/.exec(s)))return 'Match '+many(m[1],'group');
  if((m=/^下载筛选内待核对 (\d+) 笔$/.exec(s)))return 'Download '+many(m[1],'row')+' for review';
  if((m=/^同日同额 · (.+)$/.exec(s)))return 'Same date and amount · '+m[1];
  if((m=/^同日同额 (\d+) 笔未勾选，请用「疑似重复」筛选核对$/.exec(s)))return many(m[1],'possible duplicate')+' left unchecked. Use the duplicates filter to review.';
  if((m=/^单号冲突 (\d+) 笔已拦截$/.exec(s)))return many(m[1],'conflicting ID')+' blocked';
  if((m=/^未参与入账 · (\d+) 行 异常 (\d+) \/ 待核对 (\d+) \/ 其他 (\d+)$/.exec(s)))return many(m[1],'row')+' excluded · Errors '+m[2]+' / Review '+m[3]+' / Other '+m[4];
  if((m=/^日期「(.+?)」无法解析（.+）$/.exec(s)))return 'Invalid date “'+m[1]+'”. Use YYYY-MM-DD HH:mm:ss.';
  if((m=/^金额「(.*?)」无效$/.exec(s)))return 'Invalid amount “'+m[1]+'”';
  if((m=/^(\d+ \/ \d+) 最后核对$/.exec(s)))return m[1]+' Final review';
  if((m=/^(变化|校准) ([-+]?[¥$€£][\d,.]+)$/.exec(s)))return (m[1]==='变化'?'Change ':'Adjustment ')+m[2];
  if((m=/^筛选内待匹配 (\d+) 组$/.exec(s)))return many(m[1],'unmatched group');
  if((m=/^(\d+) 组$/.exec(s)))return many(m[1],'group');
  if((m=/^(\d+) (条待上传|条待同步|条操作待上传|项未保存|条待补|项待核验|个写入授权|个已启用|个自动|张沉睡|张可算账期|张卡缺账单日\/还款日|个缺汇率|个缺汇率，未折算|件装备待补价|项缺购入日期|个费用差异待核对|个号码未填费用|个月含测算|个月已填|个月有结余|个月已分配|年后|天后出发|天后生日)$/.exec(s))){
    const n=m[1];
    return n+' '+({条待上传:'pending upload',条操作待上传:'pending upload',条待同步:'pending sync',项未保存:'unsaved',条待补:'incomplete',项待核验:'to verify',个写入授权:'with write access',个已启用:'enabled',个自动:'automatic',张沉睡:'inactive',张可算账期:'with billing dates','张卡缺账单日/还款日':'missing billing dates',个缺汇率:'missing rates','个缺汇率，未折算':'without rates, excluded',件装备待补价:'missing prices',项缺购入日期:'missing purchase dates',个费用差异待核对:'cost discrepancies',个号码未填费用:'missing fees',个月含测算:'with estimates',个月已填:'months recorded',个月有结余:'months with savings',个月已分配:'months allocated',年后:'years from now',天后出发:'days until departure',天后生日:'days to birthday'})[m[2]];
  }
  return s;
}
