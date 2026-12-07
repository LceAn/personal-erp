// Arrowheads use viewport pixels so their size and spacing stay readable at any zoom.
export function travelArrowPositions(paths,project,width,height){
  const arrows=[];
  if(width<30||height<30)return arrows;
  for(const path of paths){
    const pixels=path.map(project);
    for(let i=1;i<pixels.length;i++){
      const [x,y]=pixels[i-1];
      const [endX,endY]=pixels[i];
      const dx=endX-x,dy=endY-y;
      const length=Math.hypot(dx,dy);
      if(!Number.isFinite(length)||length<39)continue;
      let start=19/length,end=1-19/length;
      for(const [origin,delta,size] of [[x,dx,width],[y,dy,height]]){
        if(!delta){if(origin<10||origin>size-10)end=-1;continue;}
        const a=(10-origin)/delta,b=(size-10-origin)/delta;
        start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b));
      }
      if(start>end)continue;
      const count=Math.max(1,Math.ceil((end-start)*length/105));
      const angle=Math.atan2(dy,dx);
      for(let n=0;n<count;n++){
        // Bias toward the destination so overlapping outbound and inbound legs can show both directions.
        for(const offset of [.66,.35,.84]){
          const along=start+(end-start)*(n+offset)/count;
          const px=x+dx*along,py=y+dy*along;
          if(arrows.some(arrow=>Math.hypot(arrow.x-px,arrow.y-py)<20))continue;
          arrows.push({x:px,y:py,angle});
          break;
        }
      }
    }
  }
  return arrows;
}

export function createTravelArrows(container,project){
  const layer=document.createElement('div');
  layer.className='travel-map-arrows';
  layer.setAttribute('aria-hidden','true');
  container.append(layer);
  const nodes=[];
  let frame=0;
  let paths=[];
  function update(next){
    paths=next||[];
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const positions=travelArrowPositions(paths,project,container.clientWidth,container.clientHeight);
      for(let index=0;index<positions.length;index++){
        const {x,y,angle}=positions[index];
        if(!nodes[index]){
          const arrow=document.createElement('i');
          layer.append(arrow);
          nodes[index]=arrow;
        }
        nodes[index].hidden=false;
        nodes[index].style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) rotate(${angle}rad)`;
      }
      for(let index=positions.length;index<nodes.length;index++)nodes[index].hidden=true;
    });
  }
  return {update,destroy(){cancelAnimationFrame(frame);layer.remove();}};
}
