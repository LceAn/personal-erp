import { networkDetailHTML, networkHTML, networkSiteMeta } from './network-view.js?v=20270101.12';
import { networkLocation, networkSiteNames } from './life-model.js?v=20270101.12';

export function createNetworkUI({ getState, getOwner, isReady, canEdit, showAddress, openEditor, openSiteEditor, onRouteChange }) {
  const root = document.querySelector('#network-content');
  const dialog = document.querySelector('#network-detail-dialog');
  const mobileDetail = dialog.querySelector('#network-mobile-detail');
  const phone = window.matchMedia('(max-width: 780px)');
  let owner = '', site = '', siteID = '', mode = '', selected = '', status = 'all', query = '';
  let showRestored = false, lastTrigger = null, pointer = null;
  const find = (selector) => root.querySelector(selector);
  const buttons = (id) => [...root.querySelectorAll('[data-network-device]')].filter((button) => button.dataset.networkDevice === id);
  const activeSite = () => find('[data-net-site]')?.dataset.netSite || site;
  const getDevice = (id) => (getState().networkDevices || []).find((row) => row.id === id);
  const options = () => ({ canEdit:canEdit(), showAddress:showAddress() });
  const term = (text) => text.trim().toLocaleLowerCase('zh-CN');

  function filterDirectory() {
    const search = term(query);
    let count = 0;
    for (const row of root.querySelectorAll('.nt-device-row')) {
      row.hidden = (status !== 'all' && status !== row.dataset.deviceStatus) || (search && !term(row.textContent).includes(search));
      if (!row.hidden) count++;
    }
    const empty = find('[data-net-empty]'), tally = find('[data-net-found]');
    if (empty) empty.hidden = Boolean(count);
    if (tally) tally.textContent = count + ' 台';
  }

  function markSelection() {
    const viewport = find('.nt-scroll');
    if (viewport) viewport.classList.toggle('has-selection', Boolean(selected));
    for (const trigger of root.querySelectorAll('[data-network-device]')) {
      const match = Boolean(selected) && trigger.dataset.networkDevice === selected;
      trigger.setAttribute('aria-expanded', String(match));
      trigger.setAttribute('aria-controls', phone.matches ? 'network-mobile-detail' : 'network-inspector');
      trigger.classList.toggle('is-inspected', match);
    }
    // 选中后点亮两段：往上到入口的路，和往下会受影响的设备。
    const connected = new Set(), edges = [...root.querySelectorAll('[data-net-from]')], above = new Set([selected]), below = new Set([selected]);
    if (selected) for (let round = 0; round < edges.length; round++) { const before = above.size + below.size; for (const edge of edges) { if (above.has(edge.dataset.netTo)) above.add(edge.dataset.netFrom); if (below.has(edge.dataset.netFrom)) below.add(edge.dataset.netTo); } if (above.size + below.size === before) break; }
    for (const edge of edges) {
      const up = Boolean(selected) && above.has(edge.dataset.netTo) && above.has(edge.dataset.netFrom), adjacent = up || Boolean(selected) && below.has(edge.dataset.netFrom);
      edge.classList.toggle('is-path', up);
      edge.classList.toggle('is-inspected', adjacent);
      if (adjacent) {
        connected.add(edge.dataset.netFrom);
        connected.add(edge.dataset.netTo);
      }
    }
    for (const node of root.querySelectorAll('.net-node')) node.classList.toggle('is-connected',connected.has(node.dataset.networkDevice));
  }

  function updateInspector(openMobile = false) {
    const content = networkDetailHTML(getState(),selected,options());
    const inspector = find('#network-inspector');
    if (inspector) {
      const changed=inspector.hidden!==!selected;
      inspector.hidden=!selected;
      inspector.parentElement.classList.toggle('has-inspector',Boolean(selected));
      inspector.innerHTML=selected ? content : '';
      // 右边详情出现或收起，画布宽度变了，重新看全。
      const viewport=find('.nt-scroll');
      if(changed&&viewport)requestAnimationFrame(()=>{if(viewport.isConnected)zoom(viewport,'initial');});
    }
    if (selected && phone.matches && (dialog.open || openMobile)) {
      mobileDetail.innerHTML = content;
      if (!dialog.open) {
        dialog.showModal();
        mobileDetail.querySelector('[data-network-close]')?.focus({preventScroll:true});
      }
    }
    markSelection();
  }

  function moveTo(viewport, node) {
    const bounds = viewport.getBoundingClientRect(), rect = node.getBoundingClientRect();
    viewport.scrollLeft += rect.left + rect.width / 2 - bounds.left - viewport.clientWidth / 2;
    viewport.scrollTop += rect.top + rect.height / 2 - bounds.top - viewport.clientHeight / 2;
  }

  function center(viewport) {
    const main = buttons(selected).find((node) => node.classList.contains('net-node')) || viewport.querySelector('.net-node.is-root');
    if (main) moveTo(viewport,main);
  }

  function zoom(viewport, action) {
    if (!viewport?.clientWidth || !viewport.clientHeight) return;
    const svg = viewport.querySelector('svg');
    if (!svg) return;
    if (action === 'center') { center(viewport); return; }
    const [,,width,height] = svg.getAttribute('viewBox').split(' ').map(Number);
    const prev = Number(svg.getAttribute('width')) / width;
    const fit = Math.min(1.15,(viewport.clientWidth-24)/width,(viewport.clientHeight-84)/height);
    const step = action === 'fit' ? fit : action === 'initial' ? Math.max(.62,Math.min(1.15,fit)) : prev + (action==='in'?.15:-.15);
    const scale = Math.max(.28,Math.min(1.9,step));
    const oldX = viewport.scrollLeft, oldY = viewport.scrollTop;
    svg.setAttribute('width', String(Math.round(width*scale)));
    svg.setAttribute('height', String(Math.round(height*scale)));
    find('.nt-zoom-value').textContent = Math.round(scale*100)+'%';
    if (action==='initial') { if (scale>fit+.005) center(viewport); else { viewport.scrollTop=0; viewport.scrollLeft=0; } }
    else if (action==='fit') { viewport.scrollTop=0; viewport.scrollLeft=0; }
    else {
      viewport.scrollLeft = (oldX+viewport.clientWidth/2)*scale/prev-viewport.clientWidth/2;
      viewport.scrollTop = (oldY+viewport.clientHeight/2)*scale/prev-viewport.clientHeight/2;
    }
  }

  function render({openMobile = false} = {}) {
    if (!isReady()) { root.innerHTML = '<p class="nt-loading" role="status">正在载入设备档案…</p>'; return; }
    if (owner !== getOwner()) {
      owner=getOwner(); siteID=''; status='all'; query='';
      if (dialog.open) dialog.close();
      mobileDetail.innerHTML='';
    }
    const state = getState(), locations = networkSiteNames(state);
    if (siteID) {
      const archived = (state.networkSites || []).find((row) => row.id === siteID);
      if (archived) site=String(archived.name||archived.title||'').trim();
    }
    if (site && !locations.includes(site)) site='';
    const item = getDevice(selected);
    if (!item) selected='';
    if (!mode && (locations.length || selected)) mode = selected || site || locations.length===1 ? 'graph' : 'sites';
    if (selected) {
      if (item.status==='retired') mode='list';
      if (mode==='sites') mode='graph';
      if (site || mode==='graph') site=networkLocation(item);
    }
    if (mode==='graph' && !site) site=locations[0] || '';
    siteID=networkSiteMeta(state,site)?.id||'';
    const fresh = !find('.nt-scroll') || find('[data-net-site]')?.dataset.netSite !== site;
    root.innerHTML=networkHTML(state,site,{ mode,status,...options() });
    const input=find('[data-net-device-search]');
    if (input) input.value=query;
    filterDirectory();
    updateInspector(openMobile || showRestored);
    showRestored=false;
    const viewport = find('.nt-scroll');
    if (viewport) requestAnimationFrame(() => { if(viewport.isConnected) zoom(viewport,'initial'); });
    if (viewport && fresh) viewport.classList.add('is-entering');
  }

  function deselect({restoreFocus=true} = {}) {
    const previous=selected;
    selected='';
    if (dialog.open) dialog.close();
    updateInspector();
    if (restoreFocus) (lastTrigger?.isConnected ? lastTrigger : buttons(previous).find((button) => !button.hidden))?.focus({preventScroll:true});
    onRouteChange();
  }

  function inspect(id, trigger, follow = false, keyboard = false) {
    const item = getDevice(id);
    if (!item) return;
    if (trigger && !follow) lastTrigger=trigger;
    const location = networkLocation(item);
    const visibleSite = activeSite();
    const nextMode = item.status==='retired' ? 'list' : mode;
    const move = visibleSite && location!==visibleSite;
    selected=id;
    if (move || nextMode!==mode) {
      mode=nextMode;
      site=move ? location : site;
      siteID='';
      status='all'; query='';
      render({openMobile:true});
    } else {
      updateInspector(true);
      const viewport=find('.nt-scroll');
      if(follow&&viewport)center(viewport);
    }
    if ((follow || keyboard) && !phone.matches) find('#network-inspector [data-network-close]')?.focus({preventScroll:true});
    onRouteChange();
  }

  function changeScope(value) {
    if(mode==='sites')mode='graph';
    site=value;
    siteID='';
    selected='';
    status='all';
    query='';
    if (dialog.open) dialog.close();
    render();
    onRouteChange();
    find('[data-net-site-select]')?.focus({preventScroll:true});
  }

  function handleClick(event) {
    const trigger=event.target.closest('button,[data-network-device]');
    if (!trigger) return;
    if (trigger.hasAttribute('data-network-close')) return deselect();
    if (trigger.hasAttribute('data-net-add-child') && selected && canEdit()) {
      const device=getDevice(selected);
      if (device) openEditor({parentID:device.id,location:networkLocation(device)});
      return;
    }
    if (trigger.hasAttribute('data-net-first-device') && canEdit()) return openEditor({location:activeSite()});
    if (trigger.dataset.netCreateProfile && canEdit()) return openSiteEditor({title:trigger.dataset.netCreateProfile,kind:trigger.dataset.netCreateKind||'other'});
    if (trigger.dataset.netEndpoint) {
      const item=getDevice(trigger.dataset.netEndpoint);
      if (!item) return;
      site=networkLocation(item); siteID=''; selected=item.id; mode='graph'; status='all'; query='';
      render({openMobile:true}); onRouteChange();
      if (!phone.matches) find('#network-inspector [data-network-close]')?.focus({preventScroll:true});
      return;
    }
    if (trigger.dataset.netFollow) return inspect(trigger.dataset.netFollow,trigger,true);
    if (trigger.dataset.networkDevice) return inspect(trigger.dataset.networkDevice,trigger,false,event.detail===0);
    if (trigger.dataset.netOpenSite) return changeScope(trigger.dataset.netOpenSite);
    if (trigger.dataset.netZoom) return zoom(find('.nt-scroll'),trigger.dataset.netZoom);
    if (trigger.dataset.netMode) {
      mode=trigger.dataset.netMode;
      status='all';
      query='';
      if (mode==='sites') { site=''; siteID=''; selected=''; }
      if (mode==='graph' && getDevice(selected)?.status==='retired') selected='';
      render();
      onRouteChange();
      find(`[data-net-mode="${mode}"]`)?.focus({preventScroll:true});
    }
  }
  root.addEventListener('click',handleClick);
  dialog.addEventListener('click',(event) => event.target===dialog ? deselect() : handleClick(event));
  dialog.addEventListener('cancel',(event) => { event.preventDefault(); deselect(); });
  phone.addEventListener('change',() => {
    if (!phone.matches && dialog.open) dialog.close();
    markSelection();
  });
  root.addEventListener('change',(event) => {
    if (event.target.matches('[data-net-site-select]')) return changeScope(event.target.value);
    if (event.target.matches('[data-net-status-filter]')) { status=event.target.value; filterDirectory(); }
  });
  root.addEventListener('input',(event) => {
    if (event.target.matches('[data-net-device-search]')) { query=event.target.value; filterDirectory(); }
  });
  root.addEventListener('keydown',(event) => {
    if (event.key==='Escape' && selected && !document.querySelector('dialog[open]')) return deselect();
    if (event.target.matches('.net-node') && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      inspect(event.target.dataset.networkDevice,event.target,false,true);
    }
  });
  root.addEventListener('pointerdown',(event) => {
    const viewport = event.target.closest('.nt-scroll');
    if (!viewport || event.pointerType!=='mouse' || event.button!==0 || event.target.closest('[data-network-device]')) return;
    if (event.offsetX>viewport.clientWidth || event.offsetY>viewport.clientHeight) return;
    pointer={view:viewport,id:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('is-panning');
  });
  root.addEventListener('pointermove',(event) => {
    if (pointer?.id!==event.pointerId) return;
    pointer.view.scrollLeft=pointer.left+pointer.x-event.clientX;
    pointer.view.scrollTop=pointer.top+pointer.y-event.clientY;
  });
  root.addEventListener('lostpointercapture',() => {
    pointer?.view.classList.remove('is-panning');
    pointer=null;
  });
  return {
    render, activeSite,
    saved(record,id) {
      if (record.recordType==='networkSite') {
        site=record.title.trim(); siteID=id; mode='graph'; selected='';
      } else if (record.recordType==='networkDevice') {
        site=record.location.trim(); siteID=''; selected=id;
        mode=record.status==='retired' || mode==='list' ? 'list' : 'graph';
      } else return;
      status='all'; query='';
    },
    context:() => ({site,mode:mode==='graph'?'':mode,device:selected}),
    restore(context={}) {
      site=context.site||''; siteID=''; mode=['sites','list'].includes(context.mode)?context.mode:site||context.device?'graph':'';
      selected=context.device||''; status='all'; query=''; showRestored=Boolean(selected);
    },
    leave() { if (dialog.open) dialog.close(); },
    clear() { if (dialog.open) dialog.close(); this.restore(); root.innerHTML=''; mobileDetail.innerHTML=''; owner=''; lastTrigger=null; },
  };
}
