export const INVENTORY_ICON_GROUPS = [
  ['电脑与硬件', [
    ['laptop', '笔记本电脑'], ['desktop', '台式电脑'], ['device', '显示器'],
    ['memory', '内存条'], ['solidDrive', '固态硬盘'], ['hardDrive', '机械硬盘'],
    ['graphics', '显卡'], ['board', '主板'], ['chip', '处理器'],
    ['server', 'NAS / 服务器'], ['router', '路由器'], ['keyboard', '键盘'], ['mouse', '鼠标'],
  ]],
  ['随身与影音', [
    ['phone', '手机'], ['tablet', '平板'], ['watch', '手表'], ['camera', '相机'],
    ['headphones', '耳机'], ['speaker', '音箱'], ['game', '游戏机 / 手柄'], ['accessory', '线材与配件'],
  ]],
  ['日常物品', [
    ['home', '家具 / 家电'], ['book', '书籍'], ['car', '车辆'], ['target', '购买目标'], ['box', '通用物品'],
  ]],
];

const iconLabels = new Map(INVENTORY_ICON_GROUPS.flatMap(([, options]) => options));

export function inventoryIconLabel(icon) {
  return iconLabels.get(icon);
}

// More specific names take precedence over the broad category used for older items.
const types = [
  ['accessory', /(?:手机|平板|相机|电脑|耳机|键盘)(?:保护)?(?:壳|套)|保护(?:壳|套)|(?:电脑|手机|显示器|显卡)支架|硬盘(?:盒|柜)|扩展坞|数据线|适配器/iu],
  ['memory', /内存条?|\b(?:(?:lp)?ddr[345]x?|so-?dimm|dimm|ram)\b|ddr[345]/iu],
  ['solidDrive', /固态(?:硬盘)?|\b(?:ssd|nvme|m\.2)\b/iu],
  ['hardDrive', /硬盘|机械盘|(?:移动|储存|存储)盘|\b(?:hdd|hard\s?drive)\b/iu],
  ['graphics', /显卡|\bgpu\b|\b(?:rtx|gtx)\s?\d{3,4}\b|\brx\s?[5679]\d{3}\b/iu],
  ['board', /主板|\bmotherboard\b/iu],
  ['chip', /处理器|\bcpu\b|\b(?:ryzen|至强|xeon)\b|\bi[3579][-\s]\d{4,5}[a-z]*\b/iu],
  ['keyboard', /键盘|\bkeyboard\b/iu],
  ['mouse', /鼠标|轨迹球|\bmouse\b/iu],
  ['desktop', /台式|电脑主机|迷你主机|一体机|组装机|机箱|\b(?:mac\s*(?:mini|studio|pro)|imac|mini\s?pc|desktop)\b/iu],
  ['laptop', /笔记本(?:电脑)?|上网本|轻薄本|游戏本|\b(?:mac\s?book|thinkpad|laptop|notebook)/iu],
  ['device', /显示器|投影仪|电视(?:机)?|\bmonitor\b/iu],
  ['server', /服务器|\bnas\b|\bds\d{3,4}\+?/iu],
  ['router', /路由|交换机|光猫|无线接入点|\bnetwork switch\b|\brouter\b/iu],
  ['phone', /手机|\b(?:iphone|pixel)\b/iu],
  ['tablet', /平板|阅读器|电子书设备|\b(?:ipad|kindle|tablet)\b/iu],
  ['watch', /手表|手环|\b(?:apple\s?watch|smartwatch)\b/iu],
  ['headphones', /耳机|耳麦|\b(?:airpods|headphones|earbuds)\b/iu],
  ['speaker', /音箱|音响|扬声器|低音炮|\bspeaker\b/iu],
  ['camera', /摄影|相机|微单|单反|镜头|摄像机|\b(?:camera|actioncam)\b/iu],
  ['game', /游戏(?:机|手柄)|手柄|^switch$|\b(?:nintendo\s+switch|switch\s*(?:oled|lite|2)|playstation|xbox|ps[45]|steam deck)\b/iu],
];
const categoryIcons = [
  ['game', /游戏/u],
  ['book', /图书|书籍|学习|书/u],
  ['car', /交通|车辆/u],
  ['home', /家电|家具|家居|厨|居住/u],
  ['device', /电子|数码|设备|电脑|计算机|网络/u],
];

export function inventoryIcon(item) {
  if (inventoryIconLabel(item.displayIcon)) return item.displayIcon;
  const name=String(item.name||'').normalize('NFKC');
  const category=String(item.category||'').normalize('NFKC');
  const iconFor=(patterns,text)=>patterns.find(([,pattern])=>pattern.test(text))?.[0];
  return iconFor(types,name)||iconFor(types,category)||iconFor(categoryIcons,category)||iconFor(categoryIcons,name)||
    (item.purchaseStatus==='planned'?'target':'box');
}
