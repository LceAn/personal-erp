export function memberTerms(member,asset){
  if(member?.entitlements?.length)return member.entitlements.slice().sort((a,b)=>a.end.localeCompare(b.end));
  const end=(member?.renewalDate||asset?.expiresAt||'').slice(0,10);
  return end?[{name:member?.plan||'会员权益',end,time:''}]:[];
}
export function validatedTerms(rows,ErrorType=Error){
  if(!Array.isArray(rows)||rows.length>16)throw new ErrorType('最多可登记 16 段会员权益');
  return rows.map(r=>{
    const name=String(r?.name||'').trim(),end=String(r?.end||''),time=String(r?.time||'');
    if(!name||name.length>64||!/^\d{4}-\d{2}-\d{2}$/.test(end)||!Number.isFinite(Date.parse(end))||new Date(end).toISOString().slice(0,10)!==end||time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))throw new ErrorType('请填写权益名称、有效到期日和正确时间');
    return {name,end,time};
  }).sort((a,b)=>a.end.localeCompare(b.end)||a.time.localeCompare(b.time));
}
const escape=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function termRow(r={}){
  return '<div data-member-term><input aria-label="权益名称" placeholder="如 SVIP" maxlength="64" value="'+escape(r.name)+'"><input type="date" aria-label="权益到期日" value="'+escape(r.end)+'"><input type="time" aria-label="到期时间（选填）" value="'+escape(r.time)+'"><button type="button" class="link-button" data-term-remove>移除</button></div>';
}
