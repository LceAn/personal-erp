// Each purchase can belong to only one hobby. Ignore ambiguous names and ordinary
// spending at broad retailers, and leave explicit choices alone.
const profiles={
  radio:/^(无线电手台|业余无线电|无线电|对讲机|手台|电台)$/,
  music:/^(音乐|听音乐|音乐欣赏|音乐设备|音乐与音响|音响|音频设备|听歌|HiFi)$/i,
  camp:/^(露营|野营|户外露营)$/,
  hike:/^(登山|徒步|徒步登山|户外徒步|登山徒步|爬山)$/,
};
const signal=(profile,type='equipment')=>({profile,type});
export function hobbySignal(value){
  const text=String(value||'').replace(/\s+/g,'');
  if(/退款|交易关闭|还款|还贷|分期第\d+期|维修退款|干洗|清洗剂|洗衣液|三脚架|智能插座|手机壳|耳机保护|耳机套|耳机包|等多件商品退款/.test(text))return;
  if(/对讲机|无线电手台|业余无线电|短波电台|车载电台|业余电台|手持电台|泉盛UV-?K|八重洲FT-?/i.test(text))return signal('radio');
  if(/(网易云音乐|QQ音乐|酷狗音乐|AppleMusic).{0,18}(会员|黑胶|续费|VIP|订阅)/i.test(text))return signal('music','recurring');
  if(/音频线|耳机线|耳放线|音箱线/.test(text))return signal('music','supplies');
  if(/音箱|蓝牙音响|HiFi音响|随身听|Walkman|NW-ZX|索尼MP[34]|SonyMP[34]|AirPods(Pro|Max|[1-9])|蓝牙耳机|降噪耳机|骨传导耳机|韶音OpenRun|LolliPro|耳放|头戴式耳机/i.test(text))return signal('music');
  if(/火枫.*气罐|炉具气罐|露营.*燃料|营地车拉绳/.test(text))return signal('camp','supplies');
  if(/营地费|露营地门票|露营场地/.test(text))return signal('camp','venue');
  if(/帐篷|露营|野营|睡袋|户外炉具|户外移动?电源|户外电源|天幕杆|营地车|野炊炉|户外工兵铲/.test(text))return signal('camp');
  if(/徒步|登山包|登山鞋|登山杖|登山服|登山背包|爬山装备|montbell.*冲锋衣/i.test(text))return signal('hike');
}

export function hobbyAttribution(hobbies,value){
  const hit=hobbySignal(value);
  if(!hit)return;
  const eligible=(hobbies||[]).filter(h=>h.status!=='completed'&&profiles[hit.profile].test(h.name.trim()));
  if(eligible.length===1)return {hobbyID:eligible[0].id,hobbyCostType:hit.type};
}
