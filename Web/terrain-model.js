// 时间地形的排布：一年 365 块，十二个月各占一片。纯函数，不碰页面。
const DAY=864e5,at=day=>Date.parse(day+'T00:00:00Z');
export const monthDays=month=>new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
export function dayCell(day,weekStart=1){
  const first=(new Date(at(day.slice(0,8)+'01')).getUTCDay()+7-weekStart)%7,index=first+Number(day.slice(8))-1;
  return {col:index%7,row:Math.floor(index/7)};
}
export function plateOf(monthIndex,columns=4){return {x:(monthIndex%columns)*7.9,z:Math.floor(monthIndex/columns)*8.3};}
export function yearDays(year){
  const out=[];for(let t=at(year+'-01-01');new Date(t).getUTCFullYear()===Number(year);t+=DAY)out.push(new Date(t).toISOString().slice(0,10));
  return out;
}
// 高低按对数：一笔房租不会把平常的日子压平，多花一倍仍看得出更高。
export const rise=(value,top)=>value>0&&top>0?Math.log1p(value/40)/Math.log1p(top/40):0;
