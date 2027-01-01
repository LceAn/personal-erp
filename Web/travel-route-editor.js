import {editableVisits,formatTravelStops,MAX_TRAVEL_STOPS,normalizeTravelStops,travelRoute} from './travel-route.js?v=20270101.12';

export function createTravelRouteEditor({dialog,save,onSaved}){
  const form=dialog.querySelector('form');
  const list=form.querySelector('ol');
  const fieldset=form.querySelector('fieldset');
  const error=form.querySelector('.form-error');
  const submit=form.querySelector('[type=submit]');
  const add=form.querySelector('[data-route-editor=add]');
  const closeLoop=form.querySelector('[data-route-editor=return]');
  let tripID='',expectedVersion=0;
  const originals=new WeakMap();

  const fields=()=>[...list.querySelectorAll('input')];
  function refreshActions(){
    const inputs=fields();
    add.disabled=inputs.length>=MAX_TRAVEL_STOPS;
    const first=inputs[0]?.value.trim();
    closeLoop.disabled=add.disabled||inputs.length<2||inputs.some(input=>!input.value.trim())||first===inputs.at(-1)?.value.trim();
    list.querySelectorAll('li').forEach((row,index)=>{
      const number=index+1;
      row.querySelector('.travel-editor-number').textContent=number;
      row.querySelector('input').setAttribute('aria-label',`第 ${number} 站`);
      for(const [action,label,disabled] of [['up','上移',index===0],['down','下移',number===inputs.length],['remove','删除',false]]){
        const button=row.querySelector(`[data-route-editor=${action}]`);
        button.setAttribute('aria-label',`${label}第 ${number} 站`);
        const neighbor=action==='up'?row.previousElementSibling:row.nextElementSibling;
        const own=originals.get(row),other=originals.get(neighbor);
        button.disabled=disabled||!!own?.locked||(action!=='remove'&&(!!other?.locked||!!(own?.day&&other?.day&&own.day!==other.day)));
      }
    });
  }

  function addRow(value='',original={}){
    const row=document.createElement('li');
    row.innerHTML=`<span class="travel-editor-number" aria-hidden="true"></span>
      <input type="text" maxlength="130" autocomplete="off" placeholder="输入城市、车站或景点" required />
      <button type="button" data-route-editor="up" title="上移">↑</button>
      <button type="button" data-route-editor="down" title="下移">↓</button>
      <button type="button" data-route-editor="remove" title="删除">×</button>`;
    const input=row.querySelector('input');
    originals.set(row,original);
    if(original.day||original.locked){
      input.title=[original.day,original.time,original.locked?'已锁定':''].filter(Boolean).join(' · ');
      row.dataset.day=input.title;
    }
    input.readOnly=!!original.locked;
    input.value=value;
    list.append(row);
    return input;
  }

  form.addEventListener('input',()=>{error.textContent='';refreshActions();});
  dialog.addEventListener('cancel',event=>{if(submit.disabled)event.preventDefault();});
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-close-travel-editor]')){
      if(!submit.disabled)dialog.close();
      return;
    }
    const button=event.target.closest('[data-route-editor]');
    if(!button||button.disabled||submit.disabled)return;
    const {routeEditor:action}=button.dataset;
    const row=button.closest('li');
    let focus;
    if(action==='add'||action==='return')focus=addRow(action==='return'?fields()[0].value.trim():'');
    else if(action==='remove'){
      focus=row.nextElementSibling?.querySelector('input')||row.previousElementSibling?.querySelector('input')||add;
      row.remove();
    }else{
      if(action==='up')row.previousElementSibling.before(row);
      else row.nextElementSibling.after(row);
      focus=button;
    }
    error.textContent='';
    refreshActions();
    if(focus.disabled)focus=row.querySelector('input');
    focus.focus();
  });

  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(submit.disabled)return;
    error.textContent='';
    try{
      const routeStops=normalizeTravelStops(fields().map(input=>input.value)).map((point,i)=>{
        const previous=originals.get(fields()[i].closest('li'))||{};
        const {name,lng,lat,confirmedPin,...metadata}=previous;
        return {...metadata,...point,visitID:metadata.visitID||globalThis.crypto?.randomUUID?.()||'visit-'+Date.now()+'-'+i,
          confirmedPin:!!confirmedPin&&point.lng===lng&&point.lat===lat&&point.name===name};
      });
      if(!routeStops.length)throw new Error('请至少填一个路线站点。');
      const id=tripID;
      fieldset.disabled=true;
      submit.disabled=true;
      await save({recordType:'tripRoute',id,routeStops,expectedVersion});
      dialog.close();
      onSaved(id);
    }catch(e){error.textContent=e.message||'保存路线失败';}
    finally{submit.disabled=false;fieldset.disabled=false;}
  });

  return {
    open(trip){
      if(submit.disabled)return;
      tripID=trip.id;
      dialog.querySelector('#travel-editor-trip').textContent=trip.title;
      list.replaceChildren();
      error.textContent='';
      const stops=editableVisits(trip);
      expectedVersion=trip.planVersion||0;
      for(const stop of stops)addRow(formatTravelStops([stop]),stop);
      if(!stops.length)addRow();
      refreshActions();
      dialog.showModal();
      const target=matchMedia('(max-width: 768px)').matches?dialog.querySelector('h2'):fields()[0];
      target.focus({preventScroll:true});
    },
  };
}
