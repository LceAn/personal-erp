import {LANGUAGE_KEY,english,language,languages,safeLanguage,saveLanguage,savedLanguage} from './locale.js?v=20270101.12';
import {toEnglish} from './ui-copy.js?v=20270101.12';
const attrs=['aria-label','label','placeholder','title','alt','aria-description','aria-valuetext'];
const sources=new WeakMap();
const attrSources=new WeakMap();
// Exclude free-form content, even when a name happens to be a UI label.
const keepOriginal=[
  '[translate=no]','[data-account-avatar]','.adm-avatar','[contenteditable=true]','[data-user-content]','pre','code','script','style','kbd','samp',
  '.da-item-copy','.da-filename','.da-result','.da-inspector h2','.da-notes p','.da-facts dd[data-value]',
  '.da-modal-head h2[data-value]','.da-export-list strong','.da-export-list strong+span','[data-da-number]','[data-da-queue]>div>span',
  '#entry-title-options [data-purpose]','#sidebar-user-name','#account-menu-name','#sidebar-user-id','#account-menu-identity',
  '.assistant-message-text','.assistant-bubble-text','.assistant-user','.log-note','.record-note','.event-note'
].join(',');
let observer;
function project(element){
  if(element.nodeType!==1)return;
  const en=english();
  if(element.matches('[data-language-control]')){
    element.value=language();
    element.setAttribute('aria-label',en?'Language':'界面语言');
  }
  if(element.closest(keepOriginal))return;
  for(const name of attrs){
    if(name==='title'&&element.matches('.da-item,[data-user-title]'))continue;
    const value=element.getAttribute(name);
    if(!value)continue;
    const map=attrSources.get(element);
    const last=map?.get(name);
    if(last?.target===value&&en)continue;
    const source=last?.target===value?last.source:value;
    const target=en?toEnglish(source):source;
    if(value!==target){
      if(en){
        if(!map)attrSources.set(element,new Map());
        attrSources.get(element).set(name,{source,target});
      }else map?.delete(name);
      element.setAttribute(name,target);
    }
  }
  // Textarea children are the default form value, not interface copy.
  if(element.tagName==='TEXTAREA')return;
  for(const node of element.childNodes){
    if(node.nodeType!==3||!node.nodeValue)continue;
    const value=node.nodeValue,last=sources.get(node);
    if(last?.target===value&&en)continue;
    const source=last?.target===value?last.source:value;
    const target=en?toEnglish(source):source;
    if(target===value)continue;
    // HTML derives the submitted value from the text when value is omitted.
    if(element.tagName==='OPTION'&&!element.hasAttribute('value'))element.value=element.textContent;
    if(en)sources.set(node,{source,target});
    else sources.delete(node);
    node.nodeValue=target;
  }
}
function projectTree(root){
  project(root);
  for(const el of root.querySelectorAll('*'))project(el);
}
function observe(){
  if(!english())return;
  if(!observer)observer=new MutationObserver(records=>{
    const trees=new Set(),nodes=new Set();
    for(const item of records){
      if(!item.target.isConnected)continue;
      if(item.type==='attributes')nodes.add(item.target);
      else if(item.type==='characterData')nodes.add(item.target.parentElement);
      else for(const child of item.addedNodes){
        if(child.nodeType===1)trees.add(child);
        if(child.nodeType===3)nodes.add(item.target);
      }
    }
    observer.disconnect();
    try{
      for(const root of trees)if(root.isConnected&&!trees.has(root.parentElement))projectTree(root);
      for(const node of nodes)if(node?.isConnected&&!trees.has(node))project(node);
    }finally{observe();}
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
  const title=document.querySelector('title');
  if(title)observer.observe(title,{subtree:true,childList:true,characterData:true});
}
export function setLanguage(value,{save=false}={}){
  const chosen=safeLanguage(value);
  const previous=language();
  observer?.disconnect();
  document.documentElement.lang=chosen;
  if(save)saveLanguage(chosen);
  if(chosen==='en'||previous!==chosen)projectTree(document.documentElement);
  for(const input of document.querySelectorAll('[data-language-control]')){
    input.value=chosen;
    input.setAttribute('aria-label',chosen==='en'?'Language':'界面语言');
  }
  observe();
  if(previous!==chosen)document.dispatchEvent(new CustomEvent('ui-language',{detail:{language:chosen,save}}));
  return chosen;
}
export function initLanguage(){
  setLanguage(savedLanguage());
  document.addEventListener('change',event=>{
    if(!event.target.matches('[data-language-control]'))return;
    if(!Object.hasOwn(languages,event.target.value))return;
    setLanguage(event.target.value,{save:!event.target.closest('#first-setup,[data-entry-review]')});
  });
  window.addEventListener('storage',event=>{
    if(event.key===LANGUAGE_KEY&&document.getElementById('first-setup')?.hidden)setLanguage(event.newValue);
  });
}
