import {navigationDestinations,navigationMatches} from './navigation.js?v=20270101.12';

// The directory contains public feature metadata only, never ledger contents.
//
// 注意：这里的搜索框会在「设置 · 侧边栏与视图」改动后被整体重建，
// 所以不能用 input.addEventListener 缓存节点，否则重建后搜索失效。
// 输入监听走 dialog 上的事件委托，取节点时每次重新 query。
export function createFeatureDirectory({dialog,getAdmin=()=>false,getHidden=()=>[]}){
  const input=()=>dialog.querySelector('#feature-search');
  function filter(){
    const field=input();
    if(!field)return;
    const query=field.value,index=new Map(navigationDestinations({admin:getAdmin(),hidden:getHidden()}).map(item=>[item.id,item]));
    let count=0;
    for(const button of dialog.querySelectorAll('[data-feature-item]')){
      const item=index.get(button.dataset.featureItem),show=Boolean(item&&navigationMatches(item,query));
      button.hidden=!show;if(show)count++;
    }
    for(const button of dialog.querySelectorAll('[data-plugin-label]')){
      button.hidden=!button.dataset.pluginLabel.toLowerCase().includes(query.trim().toLowerCase());
      if(!button.hidden)count++;
    }
    for(const section of dialog.querySelectorAll('[data-feature-section]')){
      section.hidden=![...section.querySelectorAll('[data-feature-item],[data-plugin-label]')].some(item=>!item.hidden);
      if(section.tagName==='DETAILS'&&query.trim())section.open=true;
    }
    const status=dialog.querySelector('#feature-search-status');
    if(status)status.textContent=query.trim()?`找到 ${count} 个功能入口`:'日常财务、资产账户和生活计划，集中查找';
    const empty=dialog.querySelector('#feature-search-empty');
    if(empty)empty.hidden=count!==0;
  }
  function reset(){const field=input();if(field)field.value='';filter();dialog.querySelectorAll('details[data-feature-section]').forEach(section=>{section.open=true;});}
  dialog.addEventListener('input',event=>{if(event.target?.id==='feature-search')filter();});
  dialog.addEventListener('click',event=>{if(event.target.closest('[data-clear-feature-search]')){reset();input()?.focus();}});
  dialog.addEventListener('close',reset);
  return {
    open(){reset();if(!dialog.open)dialog.showModal();input()?.focus();},
    reset,
    refresh(){filter();},
  };
}
