// 有的和欠的：总览双环用的数据。两环同一把尺，角度和金额成正比。
const TITLES={cash:'现金',restricted:'受限资产',thing:'实物',overdrawn:'负余额',loan:'贷款',card:'信用卡'};
export function sectionRows(report){
  const above=[],below=[];
  for(const {item,cny,isDebt} of report.accounts){
    if(Math.abs(cny)<.005)continue;
    const row={id:'a:'+item.id,ref:item.id,label:item.name,value:Math.abs(cny)};
    if(isDebt)(cny>0?below:above).push({...row,group:cny>0?(item.kind==='creditCard'?'card':'loan'):'restricted'});
    else (cny>0?above:below).push({...row,group:cny>0?(item.kind==='cash'?'cash':'restricted'):'overdrawn'});
  }
  for(const row of report.possessions)if(row.value>.005)above.push({id:'p:'+row.item.id,ref:row.item.id,label:row.item.name,value:row.value,group:'thing'});
  return {above,below};
}
// 太多小块会糊成一片：每边留大的，其余合成一块，合计不变。
export function foldRows(rows,keep=7){
  const sorted=[...rows].sort((a,b)=>b.value-a.value);
  if(sorted.length<=keep)return sorted;
  const rest=sorted.slice(keep-1);
  return [...sorted.slice(0,keep-1),{id:'rest:'+rest[0].group,label:`其余 ${rest.length} 项`,value:rest.reduce((sum,row)=>sum+row.value,0),group:'rest',names:rest.map(row=>row.label)}];
}
const RANK={cash:0,restricted:1,thing:2,rest:3,overdrawn:0,loan:1,card:2};
// 较大的一方占满一圈（留个小缺口），另一方按同样的比例画；段与段之间留 gap 度。
export function ringLayout({above,below},{full=352,gap=1.6}={}){
  const sum=rows=>rows.reduce((all,row)=>all+row.value,0),up=sum(above),down=sum(below),top=Math.max(up,down);
  const lay=(rows,owed,total)=>{let at=0;return [...rows].sort((a,b)=>RANK[a.group]-RANK[b.group]||b.value-a.value).map(row=>{const whole=top>0?row.value/top*full:0,start=at;at+=whole;return {...row,owed,start,whole,sweep:Math.max(.5,whole-Math.min(gap,whole*.4)),share:total>0?row.value/total:0};});};
  return {above:lay(above,false,up),below:lay(below,true,down),up,down};
}
export const groupTitle=group=>TITLES[group]||'其余';
