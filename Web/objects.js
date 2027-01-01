// 两套图：系统图标用 Fluent Emoji（MIT，objects/LICENSE.txt）；物品用写实道具图（props/CREDITS.txt），键名以 @ 开头。
import { inventoryIcon } from './inventory-icons.js?v=20270101.12';
export const objectURL=key=>key.startsWith('@')?`./props/${key.slice(1)}.webp?v=20270101.12`:`./objects/${key}.webp?v=20270101.12`;
export const objectImg=(key,name='')=>`<img class="object${key.startsWith('@')?' is-prop':''} ${name}" src="${objectURL(key)}" width="256" height="256" alt="" loading="lazy" decoding="async" draggable="false">`;
// 按名称认东西，越具体的越靠前。
const NAMES=[
  ['daypack',/双肩包|书包|通勤包|电脑包/u],['backpack',/背包|登山包/u],['suitcase',/行李箱|旅行箱|拉杆箱|登机箱/u],['handbag',/手提包|挎包|单肩包|腰包|皮包|钱包|包$/u],
  ['armchair',/扶手椅|休闲椅|餐椅|木椅/u],['chair',/椅|凳/u],['sofa',/沙发/u],['pillow',/枕|抱枕|靠垫/u],['bed',/床|被(?!动)|毯/u],['desk',/书桌|办公桌|升降桌|电脑桌/u],['table',/茶几|餐桌|桌/u],['cabinet',/柜|书架|置物架|鞋架/u],['bulb',/灯泡|球泡/u],['lamp',/灯/u],['plant',/盆栽|绿植|多肉|植物/u],['vase',/花瓶|花盆/u],
  ['kickscooter',/滑板车|平衡车/u],['motorcycle',/电动车|摩托|电瓶车|电摩/u],['bicycle',/自行车|单车|公路车|山地车|骑行车/u],['car',/汽车|轿车|车$/u],['helmet',/头盔/u],['skateboard',/滑板/u],
  ['sunglasses',/墨镜|太阳镜/u],['glasses',/眼镜/u],['necklace',/项链|吊坠/u],['ring',/戒指|手链|手镯|耳环|耳钉/u],['gem',/黄金|金条|首饰|珠宝|翡翠|玉|钻石/u],['pocketwatch',/怀表|闹钟|挂钟|座钟/u],['chrono',/机械表|运动表|腕表/u],
  ['cap',/棒球帽|鸭舌帽/u],['hat',/帽/u],['leather',/皮衣|皮夹克/u],['jacket',/夹克|冲锋衣|羽绒|外套/u],['coat',/大衣|风衣/u],['sweater',/毛衣|卫衣|帽衫|针织/u],['shirt',/衬衫/u],['tshirt',/T恤|短袖|上衣|背心/iu],['jeans',/牛仔裤/u],['trousers',/裤/u],['boot',/靴|登山鞋|徒步鞋/u],['shoe',/鞋/u],['scarf',/围巾/u],['gloves',/手套/u],['umbrella',/伞/u],['perfume',/香水/u],
  ['ukulele',/尤克里里/u],['guitar',/吉他|贝斯/u],['piano',/钢琴|电子琴|合成器/u],['violin',/提琴/u],['basketball',/篮球/u],['ball',/足球|排球/u],['badminton',/羽毛球/u],['racket',/网球|球拍/u],['dumbbell',/哑铃|杠铃|壶铃|健身/u],['dartboard',/飞镖/u],['chess',/象棋|围棋|棋/u],['tent',/帐篷|露营|天幕/u],
  ['drone',/无人机|航拍/u],['videocam',/摄像机|运动相机|gopro|云台/iu],['seccam',/摄像头|监控/u],['telescope',/天文望远镜/u],['binoculars',/望远镜/u],['microscope',/显微镜/u],['modernTV',/电视/u],['earbuds',/耳塞|airpods(?!\s*max)|无线耳机|豆/iu],['player',/随身听|播放器|mp3/iu],['speaker2',/智能音箱|homepod|小爱|天猫精灵/iu],
  ['moka',/摩卡壶/u],['coffee',/咖啡/u],['teaset',/茶/u],['kettle',/水壶|烧水壶|热水壶/u],['thermos',/保温杯|保温壶|水杯/u],['mug',/杯/u],['pan',/平底锅|煎锅|炒锅/u],['pot',/锅|电饭煲/u],['microwave',/微波|空气炸|烤箱/u],['stove',/厨|灶/u],['fridge',/冰箱|冰柜/u],['wine',/酒/u],['knife',/刀/u],['fan',/风扇|空调扇/u],['vacuum',/吸尘器|扫地|拖地|洗地/u],['hairdryer',/吹风机/u],['iot',/空调|温控|门锁|传感器/u],
  ['drill',/电钻|电动工具/u],['hammer',/锤/u],['tape',/卷尺/u],['toolbox',/工具|螺丝/u],['medkit',/药箱|急救/u],['lighter',/打火机/u],['katana',/武士刀|剑/u],['teddy',/玩偶|公仔|毛绒/u],['toy',/玩具|手办|积木|乐高/u],['printer',/打印/u],['power',/充电宝|电池|移动电源|充电/u],['pen',/笔$|钢笔|手写笔/u],['books',/书(?!包|桌|架)/u],
];
const KINDS={laptop:'laptop',desktop:'pc',device:'monitor',memory:'board',solidDrive:'ssd',hardDrive:'ssd',graphics:'board',board:'board',chip:'board',server:'nas',router:'router',keyboard:'keyboard',mouse:'mouse',phone:'phone',tablet:'tablet',watch:'watch',camera:'camera',headphones:'headphones',speaker:'speaker',game:'console',accessory:'power',home:'cabinet',book:'books',car:'car',target:'chest',box:'box'};
// 说得越具体的名字越优先，比如「运动相机」不该只当相机；型号词（MacBook、iPhone）交给原有的识别规则。
const REFINE=new Set(['chrono','earbuds','videocam','seccam','modernTV','speaker2','telescope','daypack','suitcase','pocketwatch','drone']);
export function objectFor(item={}){
  // 用户自己选过图标就听用户的。
  if(item.displayIcon&&KINDS[item.displayIcon])return '@'+KINDS[item.displayIcon];
  const name=String(item.name||'').normalize('NFKC'),kind=inventoryIcon(item),named=NAMES.find(([,rule])=>rule.test(name))?.[0];
  if(named&&(REFINE.has(named)||['box','home','target'].includes(kind)||!KINDS[kind])&&kind!=='accessory')return '@'+named;
  return '@'+(KINDS[kind]||'box');
}
// 道具成色：只看购入价，和游戏里的品质分档一个意思，不参与任何计算。
export const RARITIES=[['common','普通',0],['fine','精良',300],['rare','稀有',1500],['epic','史诗',6000],['legend','传说',20000]];
export function rarityOf(item={}){const price=Number(item.purchasePrice)||0;return RARITIES.findLast(([,,from])=>price>=from)[0];}
export const rarityName=key=>RARITIES.find(([id])=>id===key)?.[1]||'普通';

// 网络设备也用同一套道具。
export const deviceObject=(kind,name='')=>'@'+(kind==='pc'&&/主机|台式|desktop|组装/iu.test(name)?'pc':kind==='phone'&&/pad|平板/iu.test(name)?'tablet':kind==='tv'&&/音箱|homepod|音响/iu.test(name)?'speaker2':{internet:'modem',router:'router',switch:'switch',ap:'ap',firewall:'firewall',nas:'nas',server:'server',pc:'laptop',phone:'phone',camera:'seccam',tv:'modernTV',printer:'printer',iot:'iot',other:'box'}[kind]||'box');
export const objectOfKind=kind=>'@'+(KINDS[kind]||'box');
export const accountObject=(kind,name='')=>kind==='creditCard'?'card':kind==='liability'?(/车/.test(name)?'car':/房|住/.test(name)?'house':'receipt'):kind==='restrictedAsset'?(/医/.test(name)?'pill':/房|公积/.test(name)?'house':'lock'):/支付宝|微信|余额|零钱|现金/.test(name)?'coin':'bank';
const TASKS={card:'card',repeat:'calendar',wallet:'house',shield:'shield',travel:'airplane',health:'pill',pill:'pill',gift:'gift',ticket:'ticket',target:'target',film:'film',book:'books',car:'car',file:'idcard',heart:'heart',incoming:'moneybag',outgoing:'receipt',box:'box',calendar:'calendar'};
export const taskObject=icon=>TASKS[icon]||'bell';
