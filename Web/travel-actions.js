import {visitRequest} from './trip-assignment.js?v=20270101.12';
import {tripSuggestions} from './trip-suggestions.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';
import {quote as e,journey,travelCosts,legKey,roadMode} from './travel-board.js?v=20270101.12';
import {editableVisits,LEG_MODES,validVisitDate,normalizeTravelStops} from './travel-route.js?v=20270101.12';
import {CITY_COORDS} from './geo-places.js?v=20270101.12';
import {formatMoney} from './model.js?v=20270101.12';

const choices=(items,current)=>items.map(([v,l])=>`<option value="${e(v)}" ${current===v?'selected':''}>${e(l)}</option>`).join('');
const button=(label,action,primary=false)=>`<button type="button" data-plan-action="${action}" class="${primary?'primary':'minor'}">${label}</button>`;
const fields=(form,name)=>form.elements.namedItem(name);
const options=Object.entries(LEG_MODES);
const uid=()=>globalThis.crypto?.randomUUID?.()||`visit-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const visits=trip=>editableVisits(trip);
const cityNames=Object.keys(CITY_COORDS);
const pinLabel=p=>p.lng!==undefined?`${p.lng}, ${p.lat}`:'';

export function createTravelActions({ui,selected,getState,commit,refresh,changeDay,notify,editable,editTrip}){
  const dialog=document.createElement('dialog');
  dialog.className='tp-dialog';dialog.setAttribute('aria-labelledby','tp-title');
  document.body.append(dialog);
  let generation=0,busy=false,dispose;
  const close=()=>{generation++;dispose?.();dispose=null;dialog.close();dialog.replaceChildren();};
  dialog.addEventListener('close',()=>{
    if(!dialog.open&&dialog.childElementCount)close();
  });
  dialog.addEventListener('cancel',ev=>{ev.preventDefault();if(!busy)close();});
  function modal(title,content,submitText,onSubmit,onClick){
    generation++;dispose?.();dispose=null;
    dialog.innerHTML=`<form><header><h2 id="tp-title">${e(title)}</h2><button type="button" data-plan-action="close" aria-label="关闭">×</button></header>
      <section class="tp-form">${content}</section><p role="alert" class="tp-error"></p>
      ${submitText?`<footer>${button('取消','close')}<button class="primary" type="submit">${submitText}</button></footer>`:''}</form>`;
    const form=dialog.querySelector('form');
    const run=async fn=>{
      if(busy)return;
      const ticket=generation;
      try{busy=true;form.setAttribute('aria-busy','true');await fn();}
      catch(err){if(ticket===generation)form.querySelector('.tp-error').textContent=err.message||'请重试';}
      finally{busy=false;form.removeAttribute('aria-busy');}
    };
    form.onsubmit=event=>{event.preventDefault();if(onSubmit)run(()=>onSubmit(form));};
    form.onclick=event=>{
      const b=event.target.closest('[data-plan-action]');
      if(!b||busy)return;
      if(b.dataset.planAction==='close')return close();
      if(onClick)run(()=>onClick(b.dataset.planAction,form));
    };
    if(!dialog.open)dialog.showModal();
    return form;
  }

  async function save(trip,routeStops,tripIdeas,focus,undo=false){
    if(selected()?.id!==trip.id)throw Error('行程已切换，请重新操作。');
    const before={id:trip.id,stops:visits(trip),ideas:trip.tripIdeas||[]};
    await commit({recordType:'tripRoute',id:trip.id,routeStops,tripIdeas,expectedVersion:trip.planVersion||0});
    ui.undo=undo?null:{...before,after:selected()?.planVersion};
    if(focus){
      ui.focusVisit=focus.visitID||'';
      ui.stop=routeStops.findIndex(s=>s.visitID===focus.visitID)+1;
      if(ui.day)ui.day=focus.day||'pending';
    }
    close();refresh();notify(undo?'已撤销上次路线修改':'行程已更新');
  }
  function visit(trip,index,seed={},ideaIndex=-1,startPin=false){
    const initial=visits(trip),existing=initial[index],p=existing||seed;
    const value=p.day||(!existing&&validVisitDate(ui.day)?ui.day:'');
    const dated=!!trip.startDate;
    const form=modal(existing?'编辑第 '+(index+1)+' 站':'添加站点',`
      <label>地点<input name="place" list="tp-city" maxlength="80" placeholder="城市、车站、酒店或景点" required value="${e(p.name)}"></label>
      <datalist id="tp-city">${cityNames.map(n=>`<option value="${e(n)}"></option>`).join('')}</datalist>
      ${dated?'':`<div class="tp-hint">行程日期待定，保存后进入待安排。${button('设置出发日','dates')}</div>`}
      <div class="tp-fields"><label>到访日 · 可留空<input type="date" name="day" min="${e(trip.startDate)}" max="${e(trip.endDate||'2199-12-31')}" value="${e(value)}" ${dated?'':'disabled'}></label>
      <label>到达时间<input type="time" name="time" value="${e(p.time)}"></label>
      <label>到这站的交通<select name="mode">${choices(options,p.mode||'unknown')}</select></label>
      <label>停留分钟<input type="number" min="0" max="1440" step="1" name="stay" placeholder="可选" value="${e(p.stay)}"></label></div>
      <div class="tp-pin-tools"><label>坐标 · WGS84<input type="text" name="point" placeholder="经度, 纬度" value="${e(pinLabel(p))}"></label>${button('地图选点','pick')}</div>
      <label class="tp-check"><input type="checkbox" name="pin" ${p.confirmedPin?'checked':''}>确认坐标为实际地点，可用于道路规划</label>
      <div data-picker hidden></div>
      <label>安排与备注<textarea name="memo" maxlength="500" rows="2" placeholder="车次、预约和想体验的项目">${e(p.memo)}</textarea></label>
      <div class="tp-row"><label class="tp-check"><input type="checkbox" name="locked" ${p.locked?'checked':''}>锁定顺序</label>
      <label class="tp-check"><input type="checkbox" name="remind" ${p.remind?'checked':''}>日历与待办提醒</label></div>
      <small>保留本站关联的账单。调整日期或时间后会按日程排序，未定日期可在路线里调整。</small>`,
      existing?'保存站点':'加入行程',async form=>{
        const v=name=>fields(form,name).value.trim();
        const pin=v('point');
        if(fields(form,'pin').checked&&!pin)throw Error('请先通过地图选点或填写坐标。');
        const [pos]=normalizeTravelStops([v('place')+(pin?' | '+pin:'')]);
        const next={...pos,visitID:existing?.visitID||uid(),day:v('day'),time:v('time'),mode:v('mode'),stay:v('stay'),memo:v('memo'),
          locked:fields(form,'locked').checked,remind:fields(form,'remind').checked,confirmedPin:!!pin&&fields(form,'pin').checked};
        if(existing&&existing.locked&&next.locked&&(existing.day!== (next.day||undefined)||existing.time!==(next.time||undefined)))throw Error('此站已锁定，取消锁定后可调整日期和时间。');
        const rows=initial.slice();
        const reorder=!existing||(existing.day||'')!==next.day||(existing.time||'')!==next.time;
        if(!reorder)rows[index]=next;
        else{
          const positions=rows.slice();
          if(existing)rows.splice(index,1);
          const target=next.day?rows.findIndex(s=>s.day&&(s.day>next.day||s.day===next.day&&s.time&&next.time&&s.time>next.time)):-1;
          const last=rows.findLastIndex(s=>s.day&&(s.day<next.day||s.day===next.day&&s.time&&next.time&&s.time<=next.time));
          const upper=target<0?rows.length:target;
          const insert=existing?next.day?Math.max(last+1,Math.min(index,upper)):index:upper;
          rows.splice(insert,0,next);
          if(existing&&positions.some((s,i)=>i!==index&&s.locked&&s!==rows[i]))throw Error('无法跨过已锁定的站点，请先解锁或调整时间。');
        }
        const ideas=(trip.tripIdeas||[]).filter((_,i)=>i!==ideaIndex);
        await save(trip,rows,ideas,next);
      },async(action,form)=>{
        if(action==='dates'){close();editTrip(trip.id);return;}
        if(action!=='pick')return;
        const box=form.querySelector('[data-picker]');
        if(!box.hidden){box.hidden=true;dispose?.();dispose=null;return;}
        box.hidden=false;box.innerHTML='<p>点击地图标记位置。加载街道图会向 OpenFreeMap 请求该区域的图块。</p><div class="tp-picker-map"></div>';
        box.scrollIntoView({block:'nearest'});
        const ticket=generation;
        const {mountPointPicker}=await import('./travel-streets.js?v=20270101.12');
        const v=fields(form,'place').value.trim(),pt=fields(form,'point');
        const center=pt.value?normalizeTravelStops(['地点 | '+pt.value])[0]:journey({ ...trip,routeStops:[{name:v||trip.destination}] },{}).current?.point;
        if(ticket!==generation)return;
        dispose=await mountPointPicker(box.lastElementChild,center||journey(trip,ui).current?.point,choice=>{
          pt.value=pinLabel(choice);fields(form,'pin').checked=true;
          if(!v&&choice.name)fields(form,'place').value=choice.name;
        });
      });
    fields(form,'place').oninput=()=>{
      if(fields(form,'point').value)fields(form,'pin').checked=false;
    };
    fields(form,'point').oninput=()=>{fields(form,'pin').checked=false;};
    if(startPin)form.querySelector('[data-plan-action=pick]').click();
  }

  function ideas(trip){
    const items=trip.tripIdeas||[];
    modal('候选地点',`
     <p>先收藏，再安排日期。候选地点不计入到访足迹。</p>
     <label>收藏新地点<input name="place" maxlength="80" required placeholder="地点名称"></label>
     <label>备注<input name="memo" maxlength="500" placeholder="推荐理由或地址"></label>
     ${items.map((p,i)=>`<div class="tp-choice"><span><b>${e(p.name)}</b><small>${e(p.memo||pinLabel(p))}</small></span>${button('安排','schedule/'+i)}${button('移除','remove/'+i)}</div>`).join('')}
     <h3>复用已有地点</h3><div class="tp-tags">${Array.from(new Set(visits(trip).map(s=>s.name))).map(name=>`<button type="button" data-plan-action="reuse/${visits(trip).findIndex(r=>r.name===name)}">${e(name)} ＋</button>`).join('')}</div>`,
     '收藏地点',async form=>{
       const name=fields(form,'place').value.trim();
       if(!name||items.some(p=>p.name===name))throw Error('请填写未收藏的地点。');
       await save(trip,visits(trip),[...items,{name,memo:fields(form,'memo').value.trim()}]);
     },async key=>{
       const [act,n]=key.split('/'),i=Number(n);
       if(act==='schedule')return visit(trip,-1,items[i],i);
       if(act==='reuse'){const {name,lng,lat,confirmedPin}=visits(trip)[i];return visit(trip,-1,{name,lng,lat,confirmedPin});}
       if(act==='remove')await save(trip,visits(trip),items.filter((_,j)=>j!==i));
     });
  }

  function receipts(trip,scope){
    const {day,current}=journey(trip,ui);
    const station=scope==='station';
    const title=station?current.name+' · '+say('本站开销','Stop expenses'):day==='pending'?say('待安排开销','Unscheduled expenses'):day+' · '+say('当日开销','Daily expenses');
    const items=travelCosts(getState(),trip).filter(r=>station?r.visit?.visitID===current.visitID:r.day===day);
    const all=station&&current?.visitID&&items.length?`<a class="link-button tr-period-ledger" data-tr-ledger href="${e(workspaceHash('logs',{trip:trip.id,visit:current.visitID}))}">${say('在账本查看本站收支','View stop in ledger')}</a>`:'';
    const form=modal(title,all+(items.map(r=>`<button type="button" class="tp-choice tp-ledger-item" data-log-id="${e(r.id)}"><span><b>${e(r.title)}</b>
      <small>${e(r.paid)} ${say('付款','paid')} · ${e(r.visit?.name||say('未分配站点','No stop'))}${r.refunded?' · '+say('退款','Refund')+' '+formatMoney(r.refunded):''}</small></span>
      <b>${formatMoney(r.amount)}</b></button>`).join('')||'<p>暂未关联账单</p>'),'',null,null);
    form.addEventListener('click',event=>{if(event.target.closest('[data-log-id]'))close();});
  }
  function expenses(trip,proposal){
    const state=getState(),stops=(trip.routeStops||[]).filter(s=>s.visitID);
    const list=proposal?tripSuggestions(state,trip):travelCosts(state,trip);
    const unique=proposal?list.filter(row=>row.rank===2).length:0;
    const group=say('仅归入行程','Trip only');
    const labels=new Map(stops.map((s,i)=>[s.visitID,`${i+1} · ${s.name}  ${s.day||say('待安排','Unscheduled')}${s.time?' · '+s.time:''}`]));
    const auto=proposal&&unique?'@suggest':'';
    const initial=proposal?auto:labels.has(ui.focusVisit)?ui.focusVisit:'@choose';
    const targets=[...(auto?[[auto,say('优先使用建议站点','Use suggested stops')]]:[]),
      ...(!proposal?[['@choose',say('请选择站点或仅归入行程','Choose a stop or trip only')]]:[]),['',group],...labels];
    const title=proposal?say('核对行程开销','Find trip payments'):say('分配行程开销','Assign trip payments');
    const explanation=proposal?say('站点名称和到访日都相符时提供建议。确认只改变归属，不会重复记账。',
      'Suggestions use the place name and visit date. Confirmation only links a payment.'):
      say('按站点到访日汇总，付款日期不变，退款跟随原单。','Stops use visit dates. Payment dates are unchanged and refunds stay with their purchase.');
    const toVisit=r=>fields(form,'assign').value==='@suggest'?r.visitID:fields(form,'assign').value;
    const rowHTML=(row,i)=>{
      const id=toVisit(row),visit=labels.get(id),current=row.visit;
      const reason=proposal?row.rank===2?say('地点与日期相符','Place and date match'):row.rank?say('请核对地点','Check place'):say('仅日期相同','Date only'):
        current?labels.get(current.visitID):say('未分配站点','No stop');
      const unchanged=!proposal&&id===(current?.visitID||'');
      const label=unchanged?say('已分配','Assigned'):id==='@choose'?say('请选择','Choose'):visit?say('关联站点','Link stop'):say('仅行程','Trip only');
      const destination=visit||(id==='@choose'?'':group);
      return `<div class="tp-choice tp-assign" data-tp-payment="${e(row.id)}"><span><b translate="no">${e(row.title)}</b>
        <small>${e(row.paid)} · ${formatMoney(row.amount)}${row.refunded?' · '+say('已退 ','Refunded ')+formatMoney(row.refunded):''}</small>
        <small>${e(reason)}${destination&&!unchanged?' → '+e(destination):''}</small></span>
        <button type="button" class="minor" data-plan-action="map/${i}" ${unchanged||id==='@choose'?'disabled':''}
          aria-label="${e([label,row.title,destination].filter(Boolean).join(' · '))}">${label}</button></div>`;
    };
    const form=modal(title,`<p>${explanation}</p>
      <label>${say('归属位置','Assign to')}<select name="assign">${choices(targets,initial)}</select></label>
      ${!stops.length?`<small>${say('先编辑站点并保存，即可按站分配。','Save a stop to assign costs to it.')}</small>`:''}
      ${list.length?`<input type="search" placeholder="${say('按名称或支付日期搜索','Search by title or payment date')}" aria-label="${say('筛选支出','Filter payments')}">
        <div data-tp-list></div><button type="button" class="minor" data-plan-action="more" hidden></button>`:
        `<p>${proposal?trip.startDate?say('当前日期内没有未归属的消费。','No unlinked payments on these dates.'):say('请先填写行程日期。','Set the travel dates first.'):
          say('这趟行程尚未关联账单。','No payments linked yet.')}</p>`}`,'',null,async key=>{
      if(key==='more'){limit+=60;refreshList();return;}
      if(!key.startsWith('map/'))return;
      const row=list[Number(key.split('/')[1])];
      if(!row||selected()?.id!==trip.id)throw Error(say('行程已切换，请重新操作。','Trip changed. Reopen this list.'));
      const log=row.log||state.logs.find(l=>l.id===row.id);
      const visit=toVisit(row);
      if(!log||visit==='@choose'||(visit&&!labels.has(visit)))throw Error(say('请重新选择站点','Choose a stop again.'));
      await commit(visitRequest(state,trip,log,visit));
      ui.undo=null;close();refresh();notify(say('已更新旅行归属，未新增流水','Trip updated. No new entry.'));
    });
    const q=form.querySelector('[type=search]'),more=form.querySelector('[data-plan-action=more]');
    let limit=60;
    function refreshList(){
      const text=q.value.trim().toLowerCase(),subset=list.map((row,i)=>({row,i})).filter(({row})=>
        !text||[row.title,row.paid,row.match,row.log?.counterparty,row.visit?.name].join(' ').toLowerCase().includes(text));
      const box=form.querySelector('[data-tp-list]'),shown=subset.slice(0,limit);
      const html=items=>items.map(({row,i})=>rowHTML(row,i)).join('');
      if(!shown.length)box.innerHTML=`<p>${say('没有匹配的支出。','No matching expenses.')}</p>`;
      else if(!proposal)box.innerHTML=html(shown);
      else{
        const primary=shown.filter(x=>x.row.rank===2),other=shown.filter(x=>x.row.rank!==2);
        const expanded=text||box.querySelector('details')?.open;
        box.innerHTML=`${primary.length?html(primary):`<p>${say('没有可直接建议的站点。','No clear stop matches.')}</p>`}
          ${other.length?`<details class="tp-other-payments" ${expanded?'open':''}><summary>${say('同日其他消费','Other payments on these days')} · ${other.length}</summary>${html(other)}</details>`:''}`;
      }
      more.hidden=subset.length<=limit;
      more.textContent=say('查看更多','Show more')+' · '+shown.length+' / '+subset.length;
    }
    if(q){
      q.oninput=()=>{limit=60;refreshList();};
      fields(form,'assign').onchange=refreshList;
      refreshList();
    }
  }
  function routePreview(trip,a,b){
    const key=legKey(a,b);
    if(!key)return;
    modal('预览道路路线',`<h3>${e(a.name)} → ${e(b.name)}</h3>
      <p>${e(LEG_MODES[b.mode])} · 将通过服务器把这两个地点的坐标和交通方式发送至 routing.openstreetmap.de。仅用于本次路线预览，无实时路况。</p>
      <small>不会发送名称、账单、备注或其他站点。结果仅保留在本次浏览中。</small>`,'查询此段',async()=>{
      const abort=new AbortController();dispose=()=>abort.abort();
      const r=await fetch('/api/travel/directions',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({from:[a.lng,a.lat],to:[b.lng,b.lat],mode:roadMode(b.mode)}),signal:abort.signal});
      const data=await r.json();
      if(!r.ok)throw Error(data.error||'暂时无法计算路线');
      if(selected()?.id!==trip.id)return close();
      ui.routes.set(key,data);close();changeDay(ui.day,true);
      notify('道路预览已更新，其他路段仍按站点示意显示');
    });
  }
  return {close,async action(key){
    const trip=selected();if(!trip||busy)return;
    const {current:s,full}=journey(trip,ui);
    if(key==='station'||key==='daily')return receipts(trip,key);
    if(key==='route')return routePreview(trip,full.stops[s.number-2],s);
    if(!editable())return notify('当前账本为只读','error');
    if(key==='new')return visit(trip,-1);
    if(key==='edit'||key==='pin')return visit(trip,s.number-1,{},-1,key==='pin');
    if(key==='ideas')return ideas(trip);
    if(key==='suggestions'||key==='cost')return expenses(trip,key==='suggestions');
    try{
      busy=true;
      if(key==='undo'){
        const u=ui.undo;
        if(!u||u.id!==trip.id||u.after!==trip.planVersion)throw Error('行程已变化，无法撤销旧版本。');
        return await save(trip,u.stops,u.ideas,null,true);
      }
      if(key==='saveIdea'){
        const items=trip.tripIdeas||[];
        if(items.some(p=>p.name===s.name))return notify('已在候选地点中');
        const {name,lng,lat,confirmedPin}=s;
        await save(trip,visits(trip),[...items,{name,lng,lat,confirmedPin}]);
      }
    }catch(error){notify(error.message,'error');}
    finally{busy=false;}
  }};
}
