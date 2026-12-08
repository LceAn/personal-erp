import {API_DOMAINS,API_OPERATIONS} from './api-catalog.js?v=20261208.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const matches=(needle,...values)=>values.some(value=>String(value).toLowerCase().includes(needle));
function operation(method,path,label){
  return `<li class="api-endpoint"><span class="api-http ${method==='GET'?'is-read':'is-write'}">${method}</span><div><strong>${esc(label)}</strong><code>${esc(path)}</code></div></li>`;
}

export function renderApiCatalogue(root){
  if(!root||root.dataset.initialized)return;
  root.dataset.initialized='true';
  const search=root.querySelector('input'),list=root.querySelector('[data-api-endpoints]'),status=root.querySelector('[role=status]');
  function render(){
    const needle=search.value.trim().toLowerCase();
    let count=0;
    const groups=API_DOMAINS.map(({label,resources})=>{
      const rows=resources.filter(row=>matches(needle,label,row.label,row.id,row.recordType||''));
      if(!rows.length)return '';
      count+=rows.length;
      return `<details class="api-domain"${needle?' open':''}><summary><strong>${esc(label)}</strong><span>${rows.length} 项资源</span></summary><ul>${rows.map(row=>{
        const path='/api/v1/records/'+row.id;
        return operation('GET',path,row.label)+(row.recordType?operation('POST',path,'保存'+row.label):'');
      }).join('')}</ul></details>`;
    }).join('');
    const actions=API_OPERATIONS.filter(row=>matches(needle,'业务动作',...row));
    list.innerHTML=groups+(actions.length?`<details class="api-domain" open><summary><strong>业务动作</strong><span>${actions.length} 个接口</span></summary><ul>${actions.map(row=>operation(...row)).join('')}</ul></details>`:'');
    status.textContent=count||actions.length?`${count} 项业务资源，${actions.length} 个独立接口`:'没有匹配的接口';
  }
  search.addEventListener('input',render);
  render();
}
