// 三个场景的排布：流水的河、账户的抽屉墙、预算的玻璃缸。纯函数，不碰页面和账本。

/* ── 河：每笔账一只货箱，体积和金额成正比 ── */
export const DAY_STEP=1.2;
export const cargoSide=(value,top)=>value?Math.max(.34,Math.min(1,Math.cbrt(Math.abs(value)/Math.max(1,top)))*1.9):0;
// 以较大的一批账作为满格，个别特大的封顶，免得其余的都小到看不见。
export function cargoTop(values){const sorted=values.map(Math.abs).filter(Boolean).sort((a,b)=>a-b);return sorted.length?Math.max(sorted[Math.floor((sorted.length-1)*.9)],sorted.at(-1)/12):1;}
export function packDay(rows,top,{width=4.2}={}){
  // 一排放不下就摞到上面，大的在底下。
  const out=[];let line=[],used=0,up=0;
  const flush=()=>{let z=-used/2;for(const row of line){out.push({...row,z:z+row.side/2,up});z+=row.side+.1;}up+=Math.max(...line.map(row=>row.side))+.04;line=[];used=-.1;};
  used=-.1;
  for(const row of [...rows].sort((a,b)=>Math.abs(b.value)-Math.abs(a.value))){
    const side=cargoSide(row.value,top);if(!side)continue;
    if(line.length&&used+side+.1>width)flush();
    line.push({...row,side});used+=side+.1;
  }
  if(line.length)flush();
  return out;
}

/* ── 抽屉墙：凸出是余额，凹进是欠款，同一把对数尺 ── */
export const DRAWER={w:2.3,h:1.22,back:2.5};
const reach=(value,top)=>value>0?.1+1.15*Math.log1p(value/200)/Math.log1p(top/200):0;
export function drawerWall(accounts,columns){
  const order={cash:0,restrictedAsset:1,liability:2,creditCard:3},top=Math.max(1,...accounts.map(row=>Math.abs(row.cny)));
  // 欠款排在上面几行，存款从新的一行开始排在下面：凸出来的不会挡住凹进去的。
  const owes=row=>row.isDebt?row.cny>0:row.cny<0,rank=(a,b)=>(order[a.kind]??9)-(order[b.kind]??9)||Math.abs(b.cny)-Math.abs(a.cny);
  const debts=accounts.filter(owes).sort(rank),assets=accounts.filter(row=>!owes(row)).sort(rank),start=Math.ceil(debts.length/columns)*columns,rows=Math.ceil((start+assets.length)/columns)||1;
  const placed=[...debts.map((row,i)=>[row,i]),...assets.map((row,i)=>[row,start+i])],used=new Set(placed.map(([,i])=>i)),spot=i=>({x:(i%columns+.5-columns/2)*DRAWER.w,y:(rows/2-Math.floor(i/columns)-1)*DRAWER.h});
  return {columns,rows,width:columns*DRAWER.w,height:rows*DRAWER.h,blanks:Array.from({length:rows*columns},(_,i)=>i).filter(i=>!used.has(i)).map(i=>({cell:i,...spot(i)})),drawers:placed.map(([row,cell],i)=>{
    // 负债账户的正数是欠款；其余账户的负数是透支。
    const owe=owes(row),depth=reach(Math.abs(row.cny),top);
    return {...row,index:i,owe,out:owe?-Math.min(depth,DRAWER.back-.4):depth,cell,...spot(cell)};
  })};
}

/* ── 玻璃缸：缸宽是分到的钱，水位是花掉的比例，超支会高过缸沿 ── */
export const TANK_H=2;
export function budgetTanks({items,income,spending={},map={},preview=false},{width=13}={}){
  const total=preview?100:Math.max(income,items.reduce((sum,item)=>sum+item.amount,0));
  let x=-width/2;
  const tanks=items.map(item=>{
    const share=preview?item.suggested:item.amount,w=total>0?share/total*width:0,left=x;x+=w;
    const parts=preview?[]:item.id==='savings'?(item.spent>0?[{label:'存下来的',value:item.spent}]:[])
      :Object.entries(spending).filter(([label,value])=>value>0&&(map[label]||'lifestyle')===item.id).map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value);
    // 没给这一项分钱却有支出：没有缸可装，水位记为满并标出。
    let y=0;const cap=item.amount>0?item.amount:0,layers=cap?parts.map(part=>{const h=part.value/cap*TANK_H,row={...part,y,h};y+=h;return row;}):[];
    return {id:item.id,label:item.label,amount:item.amount,spent:item.spent,over:Boolean(item.over),left,right:x,x:left+w/2,w,layers,level:y};
  });
  return {tanks,total,spare:total>0?Math.max(0,width/2-x):0,width};
}
// 画面里最多冒出缸沿这么高；真实比例写在标签上。
export const overflowLimit=TANK_H*1.45;
export const daysGone=(month,today)=>{const now=today.slice(0,7);if(month!==now)return null;const days=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();return Number(today.slice(8,10))/days;};
// 拖隔板：左右两项此消彼长，合计不变，取整到 step。
export function moveDivider(left,right,delta,step=50){
  const sum=left+right,next=Math.max(0,Math.min(sum,Math.round((left+delta)/step)*step));
  return [Math.round(next*100)/100,Math.round((sum-next)*100)/100];
}

/* ── 陈列台：贵的高、放后排，买不起的先站在透明台上 ── */
export function showroomLayout(items,{columns=7,limit=20}={}){
  const rows=[...items].sort((a,b)=>Number(a.planned)-Number(b.planned)||b.value-a.value).slice(0,limit).sort((a,b)=>b.value-a.value),top=Math.max(1,...rows.map(row=>row.value)),lines=Math.ceil(rows.length/columns);
  return rows.map((row,i)=>{
    const line=Math.floor(i/columns),count=Math.min(columns,rows.length-line*columns),n=i-line*columns,slot=n%2?(n+1)/2:-n/2;
    // 每排最高的在中间，向两边走低；单双数时居中。
    const x=(slot-(count%2?0:.5))*1.72;
    return {...row,line,x,z:(line-(lines-1)/2)*2.05,h:.62+1.75*Math.cbrt(Math.max(0,row.value)/top)*(row.value>0?1:0)};
  });
}
