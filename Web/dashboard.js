import { summarizeLogs,formatMoney,formatCompact } from './model.js?v=20261231.9';
import { workspaceHash } from './workspace.js?v=20261231.9';
import { uiIcon } from './icons.js?v=20261231.9';

export const cashFlowLabels={income:'入账收入',expense:'入账支出',net:'收支结余',cashChange:'现金净变动'};

// 用汇总所用的逐笔净额判断归属。退款冲减支出，银行卡之间的等额划转不产生现金净变动。
export function inCashFlow(state,item,key){
  if(!Object.hasOwn(cashFlowLabels,key))return true;
  const report=summarizeLogs(state,[item]);
  return key==='net'?Boolean(report.income||report.expense):report[key]!==0;
}

export function dashboardMonth(state,month){
  const startDate=Date.parse(month+'-01T00:00:00+08:00');
  const [year,number]=month.split('-').map(Number);
  const endDate=Date.UTC(year,number,1,-8)-1;
  const logs=state.logs.filter(row=>{
    const date=Date.parse(row.occurredAt);return date>=startDate&&date<=endDate;
  });
  return {startDate,endDate,...summarizeLogs(state,logs)};
}

const labels={income:'含受限资产收入',expense:'已抵扣本期退款',net:'收入减去支出',cashChange:'不含余额校准'};
const symbols={income:'incoming',expense:'outgoing',net:'wallet',cashChange:'transfer'};
export function dashboardFigures(month,current,previous){
  return periodFigures({month},current,previous);
}

export function periodFigures(range,current,previous){
  return Object.entries(cashFlowLabels).map(([key,label])=>{
    const value=current[key],delta=Math.round(100*(value-(previous?.[key]||0)))/100;
    const hintText=key==='expense'&&!current.refunded?'不含转账和还款':labels[key];
    const before=!previous?.logCount||!current.logCount?hintText:delta===0?'与上月持平':`较上月 ${delta>0?'+':'−'}${formatCompact(Math.abs(delta))}`;
    const url=workspaceHash('logs',{...range,flow:key});
    const hint=key==='cashChange'?'现金账户净变动，排除余额校准':key==='net'?'收入减去支出，含受限资产收入':key==='expense'?'包含本期退款抵扣':'含已入账的受限资产收入';
    return `<a class="period-kpi" href="${url}" data-flow="${key}" title="${hint} · ${formatMoney(value)}">
      <span>${uiIcon(symbols[key])}${label}${uiIcon('chevron')}</span>
      <strong>${formatCompact(value)}</strong><small>${before}</small>
    </a>`;
  }).join('');
}
