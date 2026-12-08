import { paymentAccountLabel } from './record-options.js?v=20261208.12';

export function createCardNumberDialog({getUser,onExpired,onSaved}){
  const $=id=>document.getElementById(id);
  const dialog=$('card-number-dialog'),form=$('card-number-form'),fields=$('card-number-fields');
  const value=$('card-number-value'),note=$('card-number-note'),link=$('card-number-secure-link');
  const metadata=$('card-number-metadata');
  const submit=$('card-number-submit'),change=$('card-number-switch'),entry=$('card-number-entry');
  let cardID='',owner='',mode='reveal',sequence=0,timer;
  const password=form.elements.password,number=form.elements.number;

  function mask(){
    clearTimeout(timer);
    value.textContent='';
    value.hidden=true;
  }
  function setMode(next){
    mode=next;mask();
    password.value='';number.value='';
    entry.hidden=mode!=='save';number.required=mode==='save';number.disabled=mode!=='save';
    submit.textContent=mode==='save'?'验证并保存':'验证并显示';
    change.textContent=mode==='save'?'返回查看卡号':'录入或更新卡号';
    note.textContent=mode==='save'?'填写完整卡号和登录密码后保存。':'验证登录密码后显示 30 秒。';
  }
  function reset(){
    sequence++;cardID='';owner='';form.reset();mask();
    metadata.replaceChildren();metadata.hidden=true;fields.hidden=true;link.hidden=true;submit.disabled=false;change.disabled=false;
  }
  function close(){if(dialog.open)dialog.close();reset();}
  dialog.addEventListener('close',()=>{if(!dialog.open)reset();});
  dialog.querySelector('[data-card-number-close]').addEventListener('click',close);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)mask();});
  change.addEventListener('click',()=>{setMode(mode==='save'?'reveal':'save');password.focus();});

  async function open(card){
    reset();
    const token=sequence;
    cardID=card.id;owner=getUser()?.id||'';
    $('card-number-label').textContent=paymentAccountLabel(card);
    $('card-number-kind').textContent=card.kind==='creditCard'?'信用卡':'储蓄卡';
    const facts=[
      ['开户机构',card.bankName||card.institution],['发卡地区',card.country],
      ['卡组织',card.cardNetworks?.join(' / ')||card.cardNetwork],['卡片等级',card.cardTier],['账户类型',card.bankAccountClass],
      ['支持币种',card.cardCurrencies?.join(' / ')],['开卡日期',card.openedAt],['有效期至',card.expiresAt],
      ['账单日',card.statementDay?'每月 '+card.statementDay+' 日':''],
      ['还款日',card.dueDay?'每月 '+card.dueDay+' 日':''],['钉钉卡类',card.dingtalkCard?.cardClass],
      ['上次提额日',card.lastLimitIncreaseAt],['年费说明',card.annualFeeRuleText],
      ['钉钉表余额',card.dingtalkCard?.reportedBalance],['钉钉关联流水',card.dingtalkCard?.linkedLogs?card.dingtalkCard.linkedLogs+' 条':''],
      ...(card.dingtalkCard?.plans||[]).map(plan=>['钉钉关联还款计划',plan.title+' · '+(plan.nextDue?'下次还款 '+plan.nextDue:plan.status)])

    ];
    for(const [label,value] of facts){
      if(!value||value==='无')continue;
      const item=document.createElement('div'),name=document.createElement('dt'),text=document.createElement('dd');
      name.textContent=label;text.textContent=value;item.append(name,text);metadata.append(item);
    }
    metadata.hidden=!metadata.children.length;
    if(!dialog.open)dialog.showModal();
    if(getUser()?.sharedRole==='read'){note.textContent='共享账本只读成员可查看尾号。';return;}
    if(window.isSecureContext){
      fields.hidden=false;setMode('reveal');password.focus();return;
    }
    note.textContent='正在读取安全访问地址…';
    try{
      const response=await fetch('/api/payment-cards/access',{cache:'no-store'});
      if(response.status===401)onExpired();
      const data=await response.json();
      if(token!==sequence)return;
      if(!response.ok)throw Error(data.error||'读取访问地址失败');
      if(data.httpsOrigin){
        const url=new URL(data.httpsOrigin);
        if(url.protocol!=='https:')throw Error('安全访问地址无效');
        url.hash=(location.hash.startsWith('#cards')||location.hash==='#payment-debit')?location.hash:card.kind==='creditCard'?'#cards-manage':'#payment-debit';
        link.href=url.href;link.hidden=false;
        note.textContent='完整卡号通过 HTTPS 查看。打开后请使用 ERP 账号登录。';
      }else note.textContent='请通过 HTTPS 或服务器本机打开本页。';
    }catch(error){if(token===sequence)note.textContent=error.message;}
  }

  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!cardID||!owner||owner!==getUser()?.id||fields.hidden||submit.disabled)return;
    const token=sequence;
    mask();submit.disabled=true;change.disabled=true;note.textContent='正在验证…';
    const body=JSON.stringify({accountID:cardID,action:mode,password:password.value,...(mode==='save'?{number:number.value}:{})});
    password.value='';number.value='';
    try{
      const response=await fetch('/api/payment-cards/access',{method:'POST',headers:{'content-type':'application/json'},body,cache:'no-store'});
      if(response.status===401)onExpired();
      const data=await response.json();
      if(token!==sequence||!dialog.open||owner!==getUser()?.id)return;
      if(!response.ok)throw Error(data.error||'操作失败');
      if(data.saved){setMode('reveal');note.textContent='已保存完整卡号。';onSaved(data.tail);return;}
      if(!data.number){setMode('save');note.textContent='这张卡还没有完整卡号，可以在这里录入。';return;}
      if(document.hidden){note.textContent='返回页面后可重新验证查看。';return;}
      value.textContent=data.number.match(/.{1,4}/g).join(' ');
      value.hidden=false;note.textContent='卡号将在 30 秒后隐藏。';
      timer=setTimeout(()=>{mask();note.textContent='卡号已隐藏。';},30000);
    }catch(error){if(token===sequence)note.textContent=error.message;}
    finally{if(token===sequence){submit.disabled=false;change.disabled=false;}}
  });
  return {open,close};
}
