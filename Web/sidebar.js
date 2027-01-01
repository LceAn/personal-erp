import { calm } from './motion.js?v=20270101.12';
// The same buttons serve both the inline accordion and the compact rail.
// Move the open group outside the scrolling, blurred rail so it cannot be clipped.
export function createSidebar() {
  const sidebar=document.querySelector('.sidebar');
  const list=document.getElementById('sidebar-navigation');
  const panel=document.getElementById('rail-flyout');
  const hint=document.getElementById('rail-tooltip');
  const account=document.getElementById('sidebar-account-toggle');
  const collapsed=()=>document.body.classList.contains('sidebar-collapsed');
  const groupMenu=button=>document.getElementById(button.getAttribute('aria-controls'));
  let openButton=null,expanded='',currentKey='',hintButton=null;
  const toggleCurrent=(button,on)=>{
    button.classList.toggle('active',on);
    if(on)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  };
  function hideHint(){
    hint.hidden=true;
    hintButton=null;
  }
  function position(layer,button) {
    const rect=button.getBoundingClientRect();
    const top=rect.top+(rect.height-layer.offsetHeight)/2;
    layer.style.top=Math.max(10,Math.min(top,window.innerHeight-layer.offsetHeight-10))+'px';
    layer.style.left=(sidebar.getBoundingClientRect().right+10)+'px';
  }
  function showHint(event) {
    const button=event.target.closest('.nav-item,.sidebar-user-info');
    if(!button || openButton || button===hintButton)return;
    if(!collapsed() && (!button.hasAttribute('data-rail-page') || button.querySelector('span').getClientRects().length))return;
    hintButton=button;
    hint.textContent=button.getAttribute('aria-label');
    hint.hidden=false;
    if(collapsed()) position(hint,button);
    else {
      const rect=button.getBoundingClientRect();
      hint.style.left=Math.max(6,rect.left+(rect.width-hint.offsetWidth)/2)+'px';
      hint.style.top=(rect.bottom+5)+'px';
    }
  }
  function close(restoreFocus=false) {
    hideHint();
    if(!openButton)return;
    const trigger=openButton;
    openButton=null;
    trigger.parentElement.querySelector('.rail-drawer').append(groupMenu(trigger));
    panel.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    if(restoreFocus)trigger.focus({preventScroll:true});
  }
  function open(button) {
    close();
    openButton=button;
    const menu=groupMenu(button);
    panel.querySelector('strong').textContent=button.getAttribute('aria-label');
    panel.append(menu);
    panel.hidden=false;
    panel.scrollTop=0;
    button.setAttribute('aria-expanded','true');
    position(panel,button);
    (menu.querySelector('[aria-current]')||menu.querySelector('button'))?.focus({preventScroll:true});
  }
  const reduced=()=>document.body.classList.contains('reduce-motion')||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function reveal(element,smooth=false) {
    if(!element || !list.clientHeight)return;
    const frame=list.getBoundingClientRect(),target=element.getBoundingClientRect();
    const offset=target.top<frame.top+4?target.top-frame.top-4:target.bottom>frame.bottom-4?Math.min(target.bottom-frame.bottom+4,target.top-frame.top-4):0;
    if(!offset)return;
    if(smooth&&!reduced()&&list.scrollBy)list.scrollBy({top:offset,behavior:'smooth'});
    else list.scrollTop+=offset;
  }
  // 选中项底下的那片纸滑到新位置，而不是一处熄灭另一处亮起。
  function slip(){
    const current=list.querySelector('.nav-sub-item[aria-current]')||list.querySelector('.nav-item[aria-current],.nav-item.active');
    const target=current?.getClientRects().length?current:current?.closest('.nav-group')?.querySelector('.nav-item');
    let paper=list.querySelector(':scope > .nav-slip');
    if(!paper){paper=document.createElement('i');paper.className='nav-slip';paper.setAttribute('aria-hidden','true');list.prepend(paper);}
    if(!target?.offsetHeight){paper.style.opacity=0;return;}
    // 用布局位置，不用屏幕位置。
    let top=0;for(let node=target;node&&node!==list;node=node.offsetParent)top+=node.offsetTop;
    // 上方抽屉还在开合：直接按它们停稳后的高度算，底片一步到位。
    const home=target.closest('.nav-group');
    if(!collapsed())for(const group of list.querySelectorAll('.nav-group')){
      if(home?group===home:target.compareDocumentPosition(group)&Node.DOCUMENT_POSITION_FOLLOWING)break;
      const drawer=group.querySelector('.rail-drawer');
      top+=(group.classList.contains('expanded')?drawer.firstElementChild.scrollHeight:0)-drawer.offsetHeight;
    }
    paper.style.transition=paper.style.opacity==='1'?'':'none';
    paper.style.opacity=1;paper.style.height=target.offsetHeight+'px';paper.style.transform=`translateY(${top}px)`;
  }
  function accordion() {
    const still=calm(),groups=[...list.querySelectorAll('[data-sidebar-group]')],before=still?[]:groups.map(group=>group.offsetTop);
    for(const group of list.querySelectorAll('[data-sidebar-group]')){
      const button=group.querySelector('[data-nav-toggle]');
      const inline=!collapsed() && group.dataset.sidebarGroup===expanded;
      group.classList.toggle('expanded',inline);
      group.querySelector('.rail-drawer').inert=!inline;
      const opening=inline&&!group.dataset.shown;
      group.dataset.shown=inline?'1':'';
      button.setAttribute('aria-expanded',String(inline||openButton===button));
      if(opening&&!still)[...groupMenu(button).children].forEach((item,i)=>item.animate([{transform:'translateY(-5px)'},{transform:'none'}],{duration:260,delay:i*14,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
    }
    // 其余分组顺势挪开，不瞬移。
    if(!still)groups.forEach((group,i)=>{const gap=before[i]-group.offsetTop;if(gap)group.animate([{transform:`translateY(${gap}px)`},{transform:'none'}],{duration:380,easing:'cubic-bezier(.16,1,.3,1)'});});
    slip();
  }
  function render(selected,key,force) {
    const changed=force||key!==currentKey;
    if(changed){
      close();
      currentKey=key;
      expanded=selected.group;
    }
    let destination;
    for(const button of list.querySelectorAll('[data-rail-page]')){
      const on=button.dataset.railPage===selected.item;
      toggleCurrent(button,on);
      if(on)destination=button;
    }
    for(const button of list.querySelectorAll('[data-nav-toggle]')){
      const active=button.dataset.navToggle===selected.group;
      button.classList.toggle('active',active);
      if(active)destination=button;
      for(const item of groupMenu(button).querySelectorAll('[data-nav-item]')){
        const on=item.dataset.navItem===selected.item||Boolean(item.dataset.railAliases?.split(' ').includes(selected.item));
        toggleCurrent(item,on);
        if(on&&!collapsed())destination=item;
      }
    }
    accordion();
    const personal=document.querySelector('[data-personal-view].active');
    account.classList.toggle('is-system',selected.group==='system'||Boolean(personal));
    if(changed){
      if(!selected.group)list.scrollTop=0;
      reveal(destination);
    }
    return changed;
  }
  list.addEventListener('click',event=>{
    const button=event.target.closest('[data-nav-toggle]');
    if(!button)return;
    if(collapsed()){
      if(openButton===button)close(true);
      else open(button);
    } else {
      expanded=expanded===button.dataset.navToggle?'':button.dataset.navToggle;
      accordion();
      if(reduced())reveal(button.parentElement);
    }
  });
  // Measure only once the accordion has reached its final height. Mid-transition
  // bounds otherwise scroll the old category and leave the new entry off screen.
  list.addEventListener('transitionend',event=>{
    const drawer=event.target;
    if(!drawer.matches('.rail-drawer')||event.propertyName!=='grid-template-rows'||collapsed())return;
    slip();
    const group=list.querySelector('.nav-group.expanded');
    if(group)reveal(group.offsetHeight>list.clientHeight?group.querySelector('[aria-current]')||group.firstElementChild:group,true);
  });
  function onKey(event){
    const trigger=event.target.closest('[data-nav-toggle]');
    const item=event.target.closest('[data-nav-item]');
    if(!item&&!trigger)return;
    const button=trigger||openButton||item.closest('.nav-group')?.querySelector('[data-nav-toggle]');
    if(!button)return;
    if(trigger && event.key==='ArrowRight'){
      if(collapsed())open(button);
      else {
        expanded=button.dataset.navToggle;
        accordion();
        groupMenu(button).querySelector('button')?.focus();
      }
    } else if(event.key==='ArrowLeft'||event.key==='Escape'){
      if(openButton)close(true);
      else if(button.getAttribute('aria-expanded')==='true'){
        expanded='';
        accordion();
        button.focus();
      } else return;
    } else if(item && ['ArrowUp','ArrowDown','Home','End'].includes(event.key)){
      const items=[...groupMenu(button).querySelectorAll('button')];
      const index=items.indexOf(item)+(event.key==='ArrowDown'?1:-1);
      items[event.key==='Home'?0:event.key==='End'?items.length-1:(index+items.length)%items.length].focus();
    } else if(openButton && event.key==='Tab'){
      // Tab through the group, then continue in the original rail order.
      if(item && (event.shiftKey?item.previousElementSibling:item.nextElementSibling))return;
      const items=[...sidebar.querySelectorAll('.nav-item,.sidebar-user-info')];
      const next=event.shiftKey?button:items[items.indexOf(button)+1];
      close();
      next?.focus();
    } else return;
    event.preventDefault();
  }
  list.addEventListener('keydown',onKey);
  panel.addEventListener('keydown',onKey);
  sidebar.addEventListener('pointerover',showHint);
  sidebar.addEventListener('pointerout',event=>{
    if(hintButton && !hintButton.contains(event.relatedTarget))hideHint();
  });
  sidebar.addEventListener('focusin',showHint);
  sidebar.addEventListener('focusout',hideHint);
  for(const name of ['pointerdown','focusin']){
    document.addEventListener(name,event=>{
      if(openButton&&!openButton.contains(event.target)&&!panel.contains(event.target))close();
    },true);
  }
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&openButton){event.preventDefault();close(true);}
    if(event.key==='Escape')hideHint();
  });
  list.addEventListener('scroll',()=>{
    hideHint();
    if(!openButton)return;
    const rect=openButton.getBoundingClientRect(),frame=list.getBoundingClientRect();
    if(rect.top<frame.top||rect.bottom>frame.bottom)close();
    else position(panel,openButton);
  },{passive:true});
  sidebar.addEventListener('transitionend',event=>{
    if(event.target!==sidebar)return;
    if(openButton)position(panel,openButton);
    if(hintButton&&collapsed())position(hint,hintButton);
  });
  window.addEventListener('resize',()=>close());
  return {render,close};
}
