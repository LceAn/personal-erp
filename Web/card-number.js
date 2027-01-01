import { paymentAccountLabel } from './record-options.js?v=20270101.12';

export function createCardNumberDialog({getUser,onExpired,onSaved}){
  const $=id=>document.getElementById(id);
  const dialog=$('card-number-dialog'),form=$('card-number-form'),fields=$('card-number-fields');
  const value=$('card-number-value'),note=$('card-number-note'),link=$('card-number-secure-link');
  const metadata=$('card-number-metadata'),details=$('card-number-facts');
  const revealed=$('card-number-revealed'),copy=$('card-number-copy');
  const submit=$('card-number-submit'),change=$('card-number-switch'),entry=$('card-number-entry');
  let cardID='',owner='',mode='reveal',sequence=0,timer;
  const password=form.elements.password,number=form.elements.number;

  function mask(){
    clearInterval(timer);
    value.textContent='';
    revealed.hidden=value.hidden=true;
    copy.textContent='复制完整卡号';
  }
  function conceal(){
    if(revealed.hidden)return;
    mask();fields.hidden=false;note.textContent='卡号已隐藏，重新查看需要验证密码。';
  }
  function setMode(next){
    mode=next;mask();fields.hidden=false;
    password.value='';number.value='';
    entry.hidden=mode!=='save';number.required=mode==='save';number.disabled=mode!=='save';
    submit.textContent=mode==='save'?'验证并保存':'验证并显示';
    change.textContent=mode==='save'?'返回查看卡号':'录入或更新卡号';
    note.textContent=mode==='save'?'完整卡号单独加密保存，账本只保留尾号。':'验证登录密码后，可查看并复制完整卡号。30 秒后自动隐藏。';
  }
  function reset(){
    sequence++;cardID='';owner='';form.reset();mask();
    metadata.replaceChildren();details.hidden=true;details.open=false;fields.hidden=true;link.hidden=true;link.removeAttribute('href');submit.disabled=false;change.disabled=false;
  }
  function close(){if(dialog.open)dialog.close();reset();}
  dialog.addEventListener('close',()=>{if(!dialog.open)reset();});
  dialog.querySelector('[data-card-number-close]').addEventListener('click',close);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)conceal();});
  window.addEventListener('pagehide',close);
  $('card-number-hide').addEventListener('click',()=>{conceal();password.focus();});
  copy.addEventListener('click',async()=>{
    if(revealed.hidden||!dialog.open||getUser()?.id!==owner||document.hidden)return;
    const token=sequence;
    try{
      await navigator.clipboard.writeText(value.textContent.replace(/\s/g,''));
      if(token===sequence&&!revealed.hidden)copy.textContent='已复制到剪贴板';
    }catch{
      if(token===sequence&&!revealed.hidden)copy.textContent='请长按或选中卡号复制';
    }
  });
  change.addEventListener('click',()=>{setMode(mode==='save'?'reveal':'save');(mode==='save'?number:password).focus();});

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
    details.hidden=!metadata.children.length;
    if(!dialog.open)dialog.showModal();
    if(getUser()?.sharedRole==='read'){note.textContent='共享账本只读成员可查看尾号。';return;}
    const secure=window.isSecureContext;
    note.textContent=secure?'正在核对卡号保存状态…':'正在读取安全访问地址…';
    try{
      const response=await fetch('/api/payment-cards/access',{cache:'no-store',...(secure?{
        method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'status',accountID:cardID})
      }:{})});
      if(response.status===401)onExpired();
      const data=await response.json();
      if(token!==sequence||!dialog.open||owner!==getUser()?.id)return;
      if(!response.ok)throw Error(data.error||'读取访问地址失败');
      if(secure){
        setMode(data.stored===false?'save':'reveal');
        if(mode==='save')note.textContent='尚未保存完整卡号。录入后单独加密保存，账本只保留尾号。';
        (mode==='save'?number:password).focus();return;
      }
      if(data.httpsOrigin){
        const url=new URL(data.httpsOrigin);
        if(url.protocol!=='https:')throw Error('安全访问地址无效');
        url.hash='#payments?cardAccess='+encodeURIComponent(cardID);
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
      if(!data.number){setMode('save');note.textContent='这张卡还没有完整卡号，可以在这里录入。';number.focus();return;}
      if(document.hidden){note.textContent='返回页面后可重新验证查看。';return;}
      value.textContent=data.number.match(/.{1,4}/g).join(' ');
      value.hidden=revealed.hidden=false;fields.hidden=true;
      note.textContent='请保护好卡号。复制后，剪贴板内容由设备管理。';
      copy.focus();
      const expires=Date.now()+30000;
      const tick=()=>{
        const remaining=Math.ceil((expires-Date.now())/1000);
        if(remaining<=0)return conceal();
        $('card-number-hide').textContent='立即隐藏 · '+remaining+' 秒';
      };
      tick();timer=setInterval(tick,500);
    }catch(error){if(token===sequence)note.textContent=error.message;}
    finally{if(token===sequence){submit.disabled=false;change.disabled=false;}}
  });
  return {open,close};
}
