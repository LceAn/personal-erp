import {financeDay} from './recurrence.js?v=20270101.12';
import {achievementReport} from './achievements.js?v=20270101.12';
import {achievementsHTML,achievementGalleryHTML,achievementDetailHTML} from './achievement-view.js?v=20270101.12';

export function createAchievementUI({root,dialog,getState,getOwner,showNear,defaultStatus=()=>'all',notify}) {
  const defaults={status:'all',category:'all',tier:'all',query:''};
  const filters={...defaults};
  const reset=()=>Object.assign(filters,defaults,{status:defaultStatus()});
  const find=selector=>root.querySelector(selector);
  const key=()=>getOwner()+':featured-medal';
  let snapshot;
  function current(){
    const day=financeDay(),state=getState(),owner=getOwner();
    if(snapshot?.owner!==owner)reset();
    if(snapshot?.state!==state||snapshot.day!==day||snapshot.owner!==owner){
      snapshot={owner,state,day,report:achievementReport(state)};
    }
    return snapshot.report;
  }
  function pinned(){
    try{return localStorage.getItem(key())||'';}catch{return '';}
  }
  function render(){
    root.innerHTML=achievementsHTML(getState(),new Date(),{report:current(),showNear:showNear(),...filters,pin:pinned()});
  }
  function filter(){
    const gallery=achievementGalleryHTML(current(),{...filters,pin:pinned()});
    find('#ac-gallery').innerHTML=gallery.html;
    find('#ac-result-count').textContent=gallery.count+' 枚勋章';
    for(const chip of root.querySelectorAll('[data-achievement-filter]')){
      const status=chip.dataset.achievementFilter;
      chip.setAttribute('aria-pressed',String(status===filters.status));
      chip.querySelector('small').textContent=gallery.counts[status];
    }
  }
  root.addEventListener('input',event=>{
    if(event.target.id!=='achievement-search')return;
    filters.query=event.target.value;
    filter();
  });
  root.addEventListener('change',event=>{
    if(event.target.id==='achievement-category')filters.category=event.target.value;
    else if(event.target.id==='achievement-tier')filters.tier=event.target.value;
    else return;
    filter();
  });
  root.addEventListener('click',event=>{
    const chip=event.target.closest('[data-achievement-filter]');
    const reset=event.target.closest('[data-achievement-reset]');
    const id=event.target.closest('[data-achievement-open]')?.dataset.achievementOpen;
    if(id){
      dialog.querySelector('#achievement-dialog-body').innerHTML=achievementDetailHTML(getState(),id,new Date(),current(),pinned());
      if(!dialog.open)dialog.showModal();
      dialog.querySelector('[data-ac-dialog-close]')?.focus({preventScroll:true});
      return;
    }
    if(!chip&&!reset)return;
    if(reset){
      Object.assign(filters,defaults);
      find('#achievement-category').value='all';
      find('#achievement-tier').value='all';
      find('#achievement-search').value='';
    }else filters.status=chip.dataset.achievementFilter;
    filter();
    if(reset)find('[data-achievement-filter="all"]').focus({preventScroll:true});
  });
  dialog.addEventListener('click',event=>{
    const id=event.target.closest('[data-medal-pin]')?.dataset.medalPin;
    if(id){
      if(snapshot?.owner!==getOwner()||!current().items.some(row=>row.id===id&&row.unlocked)){
        dialog.close();render();return;
      }
      const clear=pinned()===id;
      try{
        if(clear)localStorage.removeItem(key());
        else localStorage.setItem(key(),id);
      }catch{notify('此浏览器无法保存展示偏好');return;}
      dialog.close();
      render();
      (find(`.ac-card[data-achievement-open="${id}"]`)||find('.ac-feature'))?.focus({preventScroll:true});
      notify(clear?'已恢复自动展示':'已在此设备置顶展示');
    }else if(event.target===dialog||event.target.closest('[data-ac-dialog-close], [data-ac-destination]'))dialog.close();
  });
  return {render,reset};
}
