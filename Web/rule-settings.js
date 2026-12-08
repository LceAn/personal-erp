import { BUILTIN_ASSISTANT_RULES, classificationKeyword, matchingClassificationRule } from './assistant-rules.js?v=20261208.12';
import { EXPENSE_CATEGORIES } from './record-options.js?v=20261208.12';

const escape=value=>String(value??'').replace(/[&<>"']/gu,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const links={'':'自动识别',possession:'实物资产',membership:'订阅会员',none:'不建立档案'};
const action=(type,text,extra='')=>'<button type="button" class="link-button '+extra+'" data-rule-action="'+type+'">'+text+'</button>';
const detail=(label,value)=>'<div><dt>'+label+'</dt><dd>'+escape(value)+'</dd></div>';

export function createRuleSettings({getState,getUser,isReady,commitRecord,reload,onSaved,notify}){
  const root=document.getElementById('rule-settings');
  const get=id=>root.querySelector('#'+id);
  const dialog=get('rule-dialog'),form=get('rule-dialog-form'),content=get('rule-dialog-content');
  const search=get('rule-search'),sample=get('rule-sample'),match=get('rule-match-result');
  const reloadButton=get('rule-reload'),add=get('rule-add'),status=get('rule-status'),error=get('rule-dialog-error');
  const title=get('rule-dialog-title'),submit=get('rule-dialog-submit'),close=get('rule-dialog-close');
  let owner='',filter='all',editor,sending=false;
  const rules=()=>getState().importRules||[];
  const canEdit=()=>isReady()&&Boolean(getUser())&&getUser().sharedRole!=='read';
  const ping=(node,message)=>{node.textContent=message;node.hidden=!message;};
  get('rule-categories').innerHTML=EXPENSE_CATEGORIES.map(value=>'<option value="'+escape(value)+'"></option>').join('');

  function preview(){
    const text=sample.value.trim();
    const hit=matchingClassificationRule(rules(),text);
    match.textContent=!text?'等待输入':hit?'第 '+(rules().indexOf(hit)+1)+' 条 · '+hit.match+' → '+hit.category+' · '+links[hit.link||'']:
      '没有匹配的规则。将保留来源分类或助手建议。';
    match.dataset.matched=String(Boolean(hit));
  }

  function render(){
    const nextOwner=getUser()?.id||'';
    if(owner!==nextOwner){
      owner=nextOwner;
      search.value=sample.value='';
      filter='all';
      if(dialog.open)dialog.close();
    }
    const rows=rules();
    const query=classificationKeyword(search.value);
    const contains=(...fields)=>classificationKeyword(fields.join(' ')).includes(query);
    const custom=rows.map((row,index)=>({row,index})).filter(({row})=>contains(row.match,row.category,links[row.link||'']));
    const system=BUILTIN_ASSISTANT_RULES.filter(rule=>contains(rule.title,rule.group,rule.policy,...rule.terms));
    const editable=canEdit();
    add.disabled=!editable||rows.length>=60;
    get('rule-total').textContent=rows.length+BUILTIN_ASSISTANT_RULES.length;
    get('rule-count').textContent=rows.length;
    get('rule-system-count').textContent=BUILTIN_ASSISTANT_RULES.length;
    for(const button of root.querySelectorAll('[data-rule-filter]'))button.setAttribute('aria-pressed',String(button.dataset.ruleFilter===filter));
    get('rule-custom-section').hidden=filter==='system'||(filter==='all'&&Boolean(query)&&!custom.length&&system.length>0);
    get('rule-system-section').hidden=filter==='custom'||(filter==='all'&&Boolean(query)&&!system.length&&custom.length>0);
    get('classification-rules').innerHTML=custom.length?custom.map(({row,index})=>
      '<article class="rule-entry" data-rule-index="'+index+'"><span class="rule-rank" title="执行顺序">'+(index+1)+'</span>'+
      '<div class="rule-entry-copy"><strong>'+escape(row.match)+'</strong><span>'+escape(row.category)+'　·　'+escape(links[row.link||''])+'</span></div>'+
      '<div class="rule-entry-actions">'+action('view','查看')+(editable?action('edit','编辑')+action('delete','删除','danger-text'):'')+'</div></article>').join(''):
      '<p class="rules-empty">'+(query?'没有匹配的自定义规则。':'还没有自定义规则。新建后可按关键词自动分类或关联资产。')+'</p>';
    get('rule-built-in').innerHTML=system.length?system.map(rule=>
      '<article class="rule-entry rule-system-entry" data-rule-id="'+rule.id+'"><div class="rule-entry-copy"><strong>'+escape(rule.title)+'</strong><span>'+
      escape(rule.group)+'</span></div><div class="rule-entry-actions">'+action('system','查看')+'</div></article>').join(''):
      '<p class="rules-empty">没有匹配的系统规则。</p>';
    preview();
  }

  function open(mode,index,id){
    const rows=rules(),row=rows[index];
    if(['edit','delete','new'].includes(mode)&&!canEdit())return;
    const builtIn=mode==='system'?BUILTIN_ASSISTANT_RULES.find(rule=>rule.id===id):null;
    if(mode==='new'?rows.length>=60:mode==='system'?!builtIn:!row)return;
    editor={mode,index,owner,snapshot:JSON.stringify(rows)};
    ping(error,'');
    submit.hidden=['view','system'].includes(mode);
    submit.className=mode==='delete'?'danger-button':'primary-button';
    submit.textContent=mode==='delete'?'删除规则':'保存规则';
    close.textContent=submit.hidden?'关闭':'取消';
    title.textContent=builtIn?.title||{view:'规则详情',edit:'编辑规则',delete:'删除规则',new:'新建规则'}[mode];
    if(builtIn){
      content.innerHTML='<dl class="rule-facts">'+detail('分组',builtIn.group)+detail('生效口径',builtIn.policy)+'</dl>'+
        '<div class="rule-terms">'+builtIn.terms.map(term=>'<span>'+escape(term)+'</span>').join('')+'</div>';
    }else if(mode==='view'){
      content.innerHTML='<dl class="rule-facts">'+detail('关键词',row.match)+detail('归入分类',row.category)+
        detail('关联档案',links[row.link||''])+detail('执行顺序','第 '+(index+1)+' 条')+detail('使用范围','聊天记账、账单导入')+'</dl>';
    }else if(mode==='delete'){
      content.innerHTML='<p class="rule-delete-copy">删除「'+escape(row.match)+'」后，新的账单和聊天记账将跳过这条规则。</p>';
    }else{
      const currentPosition=row?index+1:rows.length+1;
      const options=Array.from({length:rows.length+(row?0:1)},(_,i)=>'<option value="'+(i+1)+'"'+(i+1===currentPosition?' selected':'')+'>第 '+(i+1)+' 条</option>');
      content.innerHTML='<div class="rule-fields">'+
        '<label>关键词<input name="match" value="'+escape(row?.match)+'" maxlength="32" required placeholder="例如 美团" /></label>'+
        '<label>归入分类<input name="category" value="'+escape(row?.category)+'" list="rule-categories" maxlength="24" required placeholder="选择或输入分类" /></label>'+
        '<label>关联档案<select name="link">'+Object.entries(links).map(([value,label])=>'<option value="'+value+'"'+((row?.link||'')===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
        '<label>执行顺序<select name="priority">'+options.join('')+'</select></label></div>';
    }
    dialog.showModal();
    (content.querySelector('input')||close).focus();
  }

  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled||sending)return;
    if(button===add){open('new');return;}
    if(button.hasAttribute('data-rule-close')){dialog.close();return;}
    if(button.dataset.ruleFilter){filter=button.dataset.ruleFilter;render();return;}
    if(!button.dataset.ruleAction)return;
    const row=button.closest('[data-rule-index],[data-rule-id]');
    open(button.dataset.ruleAction,Number(row.dataset.ruleIndex),row.dataset.ruleId);
  });
  dialog.addEventListener('cancel',event=>{if(sending)event.preventDefault();});
  search.addEventListener('input',render);
  sample.addEventListener('input',preview);
  reloadButton.addEventListener('click',async()=>{
    reloadButton.disabled=true;
    try{await reload();render();ping(status,'已重新载入规则。');}
    catch(failure){ping(status,failure.message);}
    finally{reloadButton.disabled=false;}
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(sending||submit.hidden||!editor||!canEdit()||editor.owner!==owner)return;
    const {mode,index,snapshot}=editor;
    if(JSON.stringify(rules())!==snapshot){
      ping(error,'规则已更新。请关闭窗口并重新打开这条规则。');
      return;
    }
    const updated=[...rules()];
    if(mode!=='new')updated.splice(index,1);
    if(mode!=='delete'){
      const data=new FormData(form);
      const match=data.get('match').trim(),category=data.get('category').trim(),link=data.get('link');
      if(!match||!category){ping(error,'请填写关键词和分类。');return;}
      if(updated.some(row=>classificationKeyword(row.match)===classificationKeyword(match))){
        ping(error,'已有相同关键词。请编辑原规则或更换关键词。');return;
      }
      updated.splice(Number(data.get('priority'))-1,0,{match,category,...(link?{link}:{})});
    }
    sending=true;
    submit.disabled=true;
    ping(error,'');
    try{
      await commitRecord({recordType:'importRules',rules:updated,expectedRules:snapshot});
      if(mode==='new'){
        filter='custom';
        search.value='';
      }
      if(dialog.open)dialog.close();
      onSaved();
      render();
      notify(mode==='delete'?'分类规则已删除':'分类规则已保存');
    }catch(failure){ping(error,failure.message);}
    finally{sending=false;submit.disabled=false;}
  });
  return {render};
}
