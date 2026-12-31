// 只读公开的同一份人民币基准数据。服务端不向上游发送用户币种、金额或会话信息。
export function createReferenceRates({fetchImpl=globalThis.fetch,clock=Date.now}={}){
  let cache,expires=0,pending;
  async function load(){
    const response=await fetchImpl('https://open.er-api.com/v6/latest/CNY',{
      redirect:'error',signal:AbortSignal.timeout(8000),headers:{accept:'application/json'}
    });
    if(!response.ok)throw Error('无法获取参考汇率');
    const raw=await response.json();
    if(raw?.result!=='success'||raw.base_code!=='CNY'||raw.rates?.CNY!==1)throw Error('汇率基准不匹配');
    const rates={};
    for(const [currency,value] of Object.entries(raw.rates)){
      if(/^[A-Z]{3}$/.test(currency)&&Number.isFinite(value)&&value>0&&Number.isFinite(1/value))rates[currency]=value;
    }
    if(Object.keys(rates).length<2)throw Error('没有可用汇率');
    const timestamp=Number(raw.time_last_update_unix)*1000;
    const asOf=Number.isFinite(timestamp)&&timestamp>0&&timestamp<=clock()+300000?new Date(timestamp).toISOString():'';
    cache={rates,base:'CNY',asOf};
    expires=clock()+3600000;
    return cache;
  }
  return async()=>{
    if(cache&&expires>clock())return cache;
    if(!pending)pending=load().finally(()=>{pending=null;});
    return pending;
  };
}
export const referenceRates=createReferenceRates();
