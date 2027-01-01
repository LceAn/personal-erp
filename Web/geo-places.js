// 旅行地图的地理底表：省级区格子布局 + 城市 / 国家索引。
//
// 为什么不用真实地理底图：这个产品零依赖、离线优先，也不能把几 MB 的 GeoJSON
// 塞进静态资源。这里用「省级区点阵」表达中国地图——每个格子按大致方位摆放，
// 去过的省份点亮并标次数。它对「人生游玩总地图」这个问题足够，也不假装精确。

import { CHINA_CITIES, WORLD_COUNTRIES } from './geo-cities.js?v=20270101.12';

// 34 个省级区。col/row 是示意网格坐标（不是经纬度），按地理方位手工排布。
export const GEO_PROVINCES = [
  { id: 'heilongjiang', name: '黑龙江', col: 7, row: 0 },
  { id: 'jilin', name: '吉林', col: 7, row: 1 },
  { id: 'neimenggu', name: '内蒙古', col: 4, row: 1 },
  { id: 'xinjiang', name: '新疆', col: 0, row: 2 },
  { id: 'gansu', name: '甘肃', col: 2, row: 2 },
  { id: 'ningxia', name: '宁夏', col: 3, row: 2 },
  { id: 'beijing', name: '北京', col: 6, row: 2 },
  { id: 'tianjin', name: '天津', col: 7, row: 2 },
  { id: 'liaoning', name: '辽宁', col: 8, row: 2 },
  { id: 'qinghai', name: '青海', col: 0, row: 3 },
  { id: 'shanxi', name: '山西', col: 4, row: 3 },
  { id: 'hebei', name: '河北', col: 5, row: 3 },
  { id: 'shaanxi', name: '陕西', col: 2, row: 3 },
  { id: 'henan', name: '河南', col: 3, row: 4 },
  { id: 'shandong', name: '山东', col: 5, row: 4 },
  { id: 'xizang', name: '西藏', col: 0, row: 4 },
  { id: 'sichuan', name: '四川', col: 1, row: 4 },
  { id: 'chongqing', name: '重庆', col: 2, row: 4 },
  { id: 'yunnan', name: '云南', col: 1, row: 5 },
  { id: 'guizhou', name: '贵州', col: 2, row: 5 },
  { id: 'hubei', name: '湖北', col: 3, row: 5 },
  { id: 'anhui', name: '安徽', col: 4, row: 5 },
  { id: 'jiangsu', name: '江苏', col: 5, row: 5 },
  { id: 'shanghai', name: '上海', col: 6, row: 5 },
  { id: 'guangxi', name: '广西', col: 1, row: 6 },
  { id: 'hunan', name: '湖南', col: 3, row: 6 },
  { id: 'jiangxi', name: '江西', col: 4, row: 6 },
  { id: 'zhejiang', name: '浙江', col: 5, row: 6 },
  { id: 'guangdong', name: '广东', col: 2, row: 7 },
  { id: 'fujian', name: '福建', col: 4, row: 7 },
  { id: 'taiwan', name: '台湾', col: 5, row: 7 },
  { id: 'hainan', name: '海南', col: 1, row: 8 },
  { id: 'aomen', name: '澳门', col: 2, row: 8 },
  { id: 'xianggang', name: '香港', col: 3, row: 8 },
];

// 省份 → 城市。只收录会被写进「目的地」的名字，不追求行政完整。
const CITY_TABLE = {
  北京: ['北京'],
  天津: ['天津'],
  河北: ['石家庄', '唐山', '秦皇岛', '邯郸', '保定', '张家口', '承德', '沧州', '廊坊', '北戴河'],
  山西: ['太原', '大同', '平遥', '五台山', '临汾', '运城', '晋中'],
  内蒙古: ['呼和浩特', '包头', '鄂尔多斯', '呼伦贝尔', '赤峰', '锡林郭勒'],
  辽宁: ['沈阳', '大连', '鞍山', '丹东', '锦州', '盘锦'],
  吉林: ['长春', '吉林', '延吉', '长白山', '通化'],
  黑龙江: ['哈尔滨', '齐齐哈尔', '牡丹江', '漠河', '大庆', '雪乡'],
  上海: ['上海', '崇明'],
  江苏: ['南京', '苏州', '无锡', '常州', '扬州', '镇江', '徐州', '南通', '昆山', '周庄', '同里', '宜兴'],
  浙江: ['杭州', '宁波', '温州', '绍兴', '嘉兴', '湖州', '金华', '舟山', '乌镇', '千岛湖', '西塘', '普陀山', '丽水', '桐庐', '衢州', '朱家尖', '南浔'],
  安徽: ['合肥', '黄山', '芜湖', '池州', '宣城', '宏村', '西递'],
  福建: ['福州', '厦门', '泉州', '漳州', '武夷山', '平潭', '宁德'],
  江西: ['南昌', '景德镇', '九江', '上饶', '婺源', '赣州', '庐山'],
  山东: ['济南', '青岛', '烟台', '威海', '泰安', '曲阜', '淄博', '潍坊', '蓬莱'],
  河南: ['郑州', '洛阳', '开封', '安阳', '少林寺', '焦作', '新乡'],
  湖北: ['武汉', '宜昌', '襄阳', '恩施', '神农架', '十堰'],
  湖南: ['长沙', '张家界', '凤凰', '岳阳', '衡阳', '郴州'],
  广东: ['广州', '深圳', '珠海', '佛山', '东莞', '惠州', '汕头', '潮州', '湛江', '韶关'],
  广西: ['南宁', '桂林', '阳朔', '北海', '柳州', '涠洲岛'],
  海南: ['海口', '三亚', '万宁', '陵水', '三沙'],
  重庆: ['重庆', '武隆'],
  四川: ['成都', '绵阳', '乐山', '九寨沟', '峨眉山', '都江堰', '稻城', '康定', '色达'],
  贵州: ['贵阳', '遵义', '荔波', '黔东南', '安顺', '西江千户苗寨'],
  云南: ['昆明', '大理', '丽江', '香格里拉', '西双版纳', '腾冲', '泸沽湖', '普者黑', '元阳'],
  西藏: ['拉萨', '林芝', '日喀则', '阿里', '纳木错', '波密'],
  陕西: ['西安', '延安', '华山', '咸阳', '汉中'],
  甘肃: ['兰州', '敦煌', '张掖', '嘉峪关', '天水', '甘南'],
  青海: ['西宁', '青海湖', '茶卡', '格尔木', '祁连'],
  宁夏: ['银川', '中卫', '沙坡头'],
  新疆: ['乌鲁木齐', '喀什', '伊犁', '吐鲁番', '阿勒泰', '喀纳斯', '禾木', '赛里木湖'],
  台湾: ['台北', '高雄', '台中', '垦丁', '花莲', '台南'],
  香港: ['香港', '尖沙咀', '铜锣湾'],
  澳门: ['澳门', '氹仔'],
};

// 国家 → 常见目的地城市。
const COUNTRY_TABLE = {
  日本: ['东京', '大阪', '京都', '奈良', '北海道', '札幌', '冲绳', '名古屋', '福冈', '箱根', '镰仓'],
  韩国: ['首尔', '釜山', '济州', '济州岛', '仁川'],
  泰国: ['曼谷', '清迈', '普吉', '普吉岛', '芭提雅', '苏梅岛', '甲米'],
  新加坡: ['新加坡'],
  马来西亚: ['吉隆坡', '沙巴', '槟城', '马六甲'],
  越南: ['河内', '胡志明', '岘港', '芽庄', '会安'],
  印度尼西亚: ['巴厘岛', '雅加达', '民丹岛'],
  菲律宾: ['马尼拉', '长滩岛', '宿务'],
  柬埔寨: ['暹粒', '金边', '吴哥'],
  缅甸: ['仰光', '蒲甘', '曼德勒'],
  老挝: ['万象', '琅勃拉邦'],
  印度: ['新德里', '孟买', '泰姬陵', '斋普尔'],
  斯里兰卡: ['科伦坡', '康提'],
  马尔代夫: ['马尔代夫', '马累'],
  阿联酋: ['迪拜', '阿布扎比'],
  卡塔尔: ['多哈'],
  沙特阿拉伯: ['利雅得', '麦加'],
  土耳其: ['伊斯坦布尔', '卡帕多奇亚', '安塔利亚'],
  以色列: ['耶路撒冷', '特拉维夫'],
  英国: ['伦敦', '爱丁堡', '曼彻斯特', '牛津', '剑桥'],
  爱尔兰: ['都柏林'],
  法国: ['巴黎', '尼斯', '马赛', '普罗旺斯', '里昂', '波尔多'],
  德国: ['柏林', '慕尼黑', '法兰克福', '汉堡', '科隆'],
  意大利: ['罗马', '米兰', '威尼斯', '佛罗伦萨', '那不勒斯'],
  西班牙: ['马德里', '巴塞罗那', '塞维利亚', '格拉纳达'],
  葡萄牙: ['里斯本', '波尔图'],
  荷兰: ['阿姆斯特丹', '鹿特丹'],
  比利时: ['布鲁塞尔'],
  瑞士: ['苏黎世', '日内瓦', '因特拉肯', '卢塞恩'],
  奥地利: ['维也纳', '萨尔茨堡'],
  捷克: ['布拉格', '克鲁姆洛夫'],
  匈牙利: ['布达佩斯'],
  希腊: ['雅典', '圣托里尼', '米克诺斯'],
  冰岛: ['雷克雅未克'],
  挪威: ['奥斯陆', '卑尔根', '特罗姆瑟'],
  瑞典: ['斯德哥尔摩', '哥德堡'],
  丹麦: ['哥本哈根'],
  芬兰: ['赫尔辛基', '罗瓦涅米'],
  俄罗斯: ['莫斯科', '圣彼得堡', '海参崴', '贝加尔湖'],
  美国: ['纽约', '洛杉矶', '旧金山', '西雅图', '拉斯维加斯', '芝加哥', '华盛顿', '夏威夷', '波士顿', '迈阿密'],
  加拿大: ['多伦多', '温哥华', '蒙特利尔', '班夫'],
  墨西哥: ['墨西哥城', '坎昆'],
  巴西: ['里约热内卢', '圣保罗'],
  阿根廷: ['布宜诺斯艾利斯', '乌斯怀亚'],
  秘鲁: ['利马', '马丘比丘', '库斯科'],
  智利: ['圣地亚哥', '复活节岛'],
  澳大利亚: ['悉尼', '墨尔本', '布里斯班', '黄金海岸', '珀斯', '大堡礁'],
  新西兰: ['奥克兰', '皇后镇', '基督城', '罗托鲁瓦'],
  埃及: ['开罗', '卢克索', '阿斯旺'],
  南非: ['开普敦', '约翰内斯堡'],
  摩洛哥: ['马拉喀什', '卡萨布兰卡', '舍夫沙万'],
  肯尼亚: ['内罗毕', '马赛马拉'],
  坦桑尼亚: ['桑给巴尔', '塞伦盖蒂'],
};

// 城市 → 省份 / 国家。同一个名字只归属一个省级区。
export const GEO_CITIES = (() => {
  const map = new Map();
  for (const [province, cities] of Object.entries(CITY_TABLE)) {
    for (const city of cities) map.set(city, { city, province, country: '中国' });
  }
  for (const [country, cities] of Object.entries(COUNTRY_TABLE)) {
    for (const city of cities) map.set(city, { city, province: '', country });
  }
  return map;
})();

export const GEO_COUNTRIES = new Set(Object.keys(COUNTRY_TABLE).concat('中国', Object.keys(WORLD_COUNTRIES)));

const PROVINCE_BY_NAME = new Map(GEO_PROVINCES.map((item) => [item.name, item]));
const PROVINCE_BY_CODE = {11:'北京',12:'天津',13:'河北',14:'山西',15:'内蒙古',21:'辽宁',22:'吉林',23:'黑龙江',31:'上海',32:'江苏',33:'浙江',34:'安徽',35:'福建',36:'江西',37:'山东',41:'河南',42:'湖北',43:'湖南',44:'广东',45:'广西',46:'海南',50:'重庆',51:'四川',52:'贵州',53:'云南',54:'西藏',61:'陕西',62:'甘肃',63:'青海',64:'宁夏',65:'新疆',71:'台湾',81:'香港',82:'澳门'};

// 「杭州市」「浙江省」「香港特别行政区」这类写法要归一到表里的键。
const trimSuffix = (value) => String(value || '')
  .trim()
  .replace(/(特别行政区|自治区|自治州|地区|省|市|县)$/u, '')
  .trim();
// 全部地级市。只做整名匹配，不参与「名字里包含城市」的模糊识别，避免把景点认成同名城市。
const PREFECTURES = new Map(Object.entries(CHINA_CITIES).map(([name, [code, lng, lat]]) => [trimSuffix(name), { province: PROVINCE_BY_CODE[code.slice(0, 2)], lat, lng }]));

/** 把一段目的地文本拆成若干候选地名（中英文分隔符都算）。 */
export function splitPlaces(text) {
  return String(text || '')
    .split(/[、,，/／|·•\-\u2014\s]+/u)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * 解析单个地名。返回 { kind, city, province, country }：
 * kind = 'city' 命中城市表；'country' 只命中国家；'unknown' 两者都没命中。
 */
export function resolvePlace(raw) {
  const name = trimSuffix(raw);
  if (!name) return null;
  const hit = GEO_CITIES.get(name);
  if (hit) return { kind: 'city', ...hit };
  const prefecture = PREFECTURES.get(name);
  if (prefecture && !PROVINCE_BY_NAME.has(name)) return { kind: 'city', city: name, province: prefecture.province, country: '中国' };
  const country = [...GEO_COUNTRIES].find((item) => item === name);
  if (country) return { kind: 'country', city: '', province: '', country };
  const province = PROVINCE_BY_NAME.get(name);
  if (province) return { kind: 'province', city: '', province: province.name, country: '中国' };
  // 长名字里包含已知城市（「杭州西湖」「东京迪士尼」）时按最长命中算。
  let best = '';
  for (const city of GEO_CITIES.keys()) if (city.length > best.length && name.includes(city)) best = city;
  if (best) return { kind: 'city', ...GEO_CITIES.get(best) };
  return { kind: 'unknown', city: name, province: '', country: '' };
}

/** 一次旅行的到访地名：目的地、途经城市与手动维护的路线站点。 */
export function tripPlaceNames(trip) {
  const stops=Array.isArray(trip?.routeStops)?trip.routeStops.map(stop=>stop.name).filter(Boolean):[];
  return [...new Set([...splitPlaces(trip?.destination), ...splitPlaces(trip?.places), ...stops])];
}

// 只统计「真的去过」的状态：想去 / 已安排 不算点亮。
const VISITED_STATES = new Set(['travelling', 'completed']);

/**
 * 汇总旅行足迹。
 *
 * 返回：
 *   visited  已完成/旅途中的地名解析结果
 *   planned  想去/已安排的地名解析结果（地图上用空心圈示意）
 *   provinces / cities / countries  去过的集合
 *   unmatched 没能识别的原始地名
 */
export function travelCoverage(trips = []) {
  const visited = [];
  const planned = [];
  const provinces = new Map();   // 省份名 → { count, cities:Set }
  const cities = new Map();      // 城市 → { province, country, count }
  const countries = new Set();
  const unmatched = new Set();

  for (const trip of trips) {
    const bucket = VISITED_STATES.has(trip.status) ? visited : trip.status === 'archived' || trip.status === 'cancelled' ? null : planned;
    if (!bucket) continue;
    // 先把一条旅行的地名全部解析完再判断：只要这条里认出了城市，
    // 剩下的（西湖、迪士尼、环球影城）就是同程景点，不该报成「没认出来」。
    const hits = new Map();
    const misses = [];
    for (const raw of tripPlaceNames(trip)) {
      const hit = resolvePlace(raw);
      if (!hit) continue;
      if (hit.kind === 'unknown') misses.push(raw);
      else hits.set(`${hit.country}|${hit.province}|${hit.city}`,hit);
    }
    if (bucket === visited && !hits.size) misses.forEach((raw) => unmatched.add(raw));
    for (const hit of hits.values()) {
      // 带上旅行名与年份：地图点开标记时要能说出「哪一次去的」。
      bucket.push({ ...hit, tripID: trip.id, tripTitle: trip.title || '', tripYear: String(trip.startDate || '').slice(0, 4) });
      if (bucket !== visited) continue;
      if (hit.province) {
        // 次数按「旅行」去重，不是按地名：一趟杭州 + 乌镇算去了浙江 1 次。
        const entry = provinces.get(hit.province) || { count: 0, cities: new Set(), trips: new Set() };
        entry.trips.add(trip.id);
        entry.count = entry.trips.size;
        if (hit.city) entry.cities.add(hit.city);
        provinces.set(hit.province, entry);
      }
      if (hit.city) {
        const entry = cities.get(hit.city) || { province: hit.province, country: hit.country, count: 0 };
        entry.count += 1;
        cities.set(hit.city, entry);
      }
      if (hit.country) countries.add(hit.country);
    }
  }
  return { visited, planned, provinces, cities, countries, unmatched: [...unmatched] };
}

/** 省级区格子状态：'visited' / 'planned' / 'none'，附带去过次数。 */
export function provinceStatusOf(coverage) {
  const visitedNames = new Set(coverage.visited.map((item) => item.province).filter(Boolean));
  const plannedNames = new Set(coverage.planned.map((item) => item.province).filter(Boolean));
  return (name) => {
    const entry = coverage.provinces.get(name);
    if (entry) return { state: 'visited', count: entry.count, cities: [...entry.cities] };
    if (plannedNames.has(name)) return { state: 'planned', count: 0, cities: [] };
    return { state: 'none', count: 0, cities: [] };
  };
}

// ── 坐标（GCJ-02，腾讯地图使用同一坐标系） ──────────────────
// 只给省级区中心和一批热门目的地。其余城市回落到所在省份中心——
// 对「点亮了哪些地方」这件事，省级精度已经够用，也能避免维护 240 组坐标。
export const PROVINCE_CENTERS = {
  北京: [39.904, 116.407], 天津: [39.084, 117.201], 河北: [38.043, 114.515],
  山西: [37.870, 112.549], 内蒙古: [40.842, 111.749], 辽宁: [41.805, 123.431],
  吉林: [43.817, 125.324], 黑龙江: [45.803, 126.535], 上海: [31.230, 121.474],
  江苏: [32.060, 118.797], 浙江: [30.274, 120.155], 安徽: [31.821, 117.227],
  福建: [26.074, 119.296], 江西: [28.682, 115.858], 山东: [36.651, 117.120],
  河南: [34.746, 113.625], 湖北: [30.593, 114.305], 湖南: [28.228, 112.939],
  广东: [23.129, 113.264], 广西: [22.817, 108.366], 海南: [20.044, 110.199],
  重庆: [29.563, 106.551], 四川: [30.572, 104.066], 贵州: [26.647, 106.630],
  云南: [25.038, 102.718], 西藏: [29.652, 91.172], 陕西: [34.341, 108.940],
  甘肃: [36.061, 103.834], 青海: [36.617, 101.778], 宁夏: [38.487, 106.231],
  新疆: [43.825, 87.617], 台湾: [25.033, 121.565], 香港: [22.319, 114.169],
  澳门: [22.199, 113.544],
};

// 热门目的地的代表落点，用于城市和景点级预览。
export const CITY_COORDS = {
  北京: [39.904, 116.407], 上海: [31.230, 121.474], 广州: [23.129, 113.264],
  深圳: [22.543, 114.058], 杭州: [30.274, 120.155], 宁波: [29.868, 121.544],
  苏州: [31.298, 120.585], 南京: [32.060, 118.797], 无锡: [31.491, 120.312],
  乌镇: [30.745, 120.487], 成都: [30.572, 104.066], 重庆: [29.563, 106.551],
  西安: [34.341, 108.940], 武汉: [30.593, 114.305], 长沙: [28.228, 112.939],
  张家界: [29.117, 110.479], 凤凰: [27.948, 109.599], 青岛: [36.067, 120.383],
  厦门: [24.480, 118.089], 福州: [26.074, 119.296], 三亚: [18.252, 109.512],
  海口: [20.044, 110.199], 昆明: [25.038, 102.718], 大理: [25.606, 100.268],
  丽江: [26.872, 100.230], 香格里拉: [27.826, 99.706], 桂林: [25.274, 110.290],
  阳朔: [24.778, 110.496], 哈尔滨: [45.803, 126.535], 沈阳: [41.805, 123.431],
  大连: [38.914, 121.615], 天津: [39.084, 117.201], 郑州: [34.746, 113.625],
  洛阳: [34.619, 112.454], 济南: [36.651, 117.120], 合肥: [31.821, 117.227],
  黄山: [29.715, 118.312], 南昌: [28.682, 115.858], 景德镇: [29.269, 117.178],
  贵阳: [26.647, 106.630], 南宁: [22.817, 108.366], 北海: [21.481, 109.120],
  兰州: [36.061, 103.834], 敦煌: [40.142, 94.662], 西宁: [36.617, 101.778],
  青海湖: [36.895, 100.180], 乌鲁木齐: [43.825, 87.617], 喀什: [39.470, 75.990],
  伊犁: [43.917, 81.324], 拉萨: [29.652, 91.172], 林芝: [29.649, 94.361],
  呼和浩特: [40.842, 111.749], 银川: [38.487, 106.231], 太原: [37.870, 112.549],
  大同: [40.077, 113.300], 平遥: [37.190, 112.176], 石家庄: [38.043, 114.515],
  长春: [43.817, 125.324], 延吉: [42.891, 129.509], 台北: [25.033, 121.565],
  高雄: [22.627, 120.301], 香港: [22.319, 114.169], 澳门: [22.199, 113.544],
  长白山: [42.006, 128.057], 崇明: [31.623, 121.398], 桐庐: [29.794, 119.688],
  衢州: [28.936, 118.874], 武夷山: [27.757, 118.035], 丽水: [28.468, 119.923],
  嘉兴: [30.746, 120.755], 西塘: [30.944, 120.890], 湖州: [30.894, 120.087],
  南浔: [30.870, 120.429], 舟山: [29.986, 122.201], 朱家尖: [29.912, 122.386],
  金华: [29.079, 119.648], 波密: [29.860, 95.771],
  东京: [35.676, 139.650], 大阪: [34.694, 135.502], 首尔: [37.566, 126.978],
  曼谷: [13.756, 100.502], 新加坡: [1.353, 103.820], 吉隆坡: [3.139, 101.687],
  伦敦: [51.507, -0.128], 巴黎: [48.857, 2.352], 悉尼: [-33.868, 151.209],
  北戴河: [39.83, 119.48], 五台山: [39.01, 113.59], 漠河: [52.97, 122.54], 雪乡: [44.53, 128.48], 昆山: [31.39, 120.98],
  周庄: [31.12, 120.85], 同里: [31.16, 120.72], 宜兴: [31.34, 119.82], 千岛湖: [29.61, 119.04], 普陀山: [30.0, 122.38],
  宏村: [30.0, 117.98], 西递: [29.9, 117.99], 平潭: [25.5, 119.79], 婺源: [29.25, 117.86], 庐山: [29.56, 115.98],
  曲阜: [35.58, 116.99], 蓬莱: [37.81, 120.76], 少林寺: [34.51, 112.94], 恩施: [30.27, 109.49], 神农架: [31.74, 110.68],
  涠洲岛: [21.04, 109.12], 陵水: [18.51, 110.04], 武隆: [29.33, 107.76], 九寨沟: [33.26, 103.92], 峨眉山: [29.6, 103.48],
  都江堰: [31.0, 103.62], 稻城: [29.04, 100.3], 康定: [30.05, 101.96], 色达: [32.27, 100.33], 荔波: [25.41, 107.89],
  黔东南: [26.58, 107.98], 西江千户苗寨: [26.49, 108.17], 西双版纳: [22.01, 100.8], 腾冲: [25.02, 98.49], 泸沽湖: [27.68, 100.79],
  普者黑: [24.13, 104.12], 元阳: [23.22, 102.84], 纳木错: [30.72, 90.6], 华山: [34.48, 110.08], 甘南: [34.98, 102.91],
  茶卡: [36.79, 99.08], 格尔木: [36.4, 94.9], 祁连: [38.18, 100.25], 沙坡头: [37.47, 105.0], 喀纳斯: [48.7, 87.03],
  禾木: [48.57, 87.43], 赛里木湖: [44.6, 81.2], 台中: [24.15, 120.67], 垦丁: [21.95, 120.8], 花莲: [23.98, 121.6],
  台南: [22.99, 120.21], 尖沙咀: [22.3, 114.17], 铜锣湾: [22.28, 114.18], 氹仔: [22.16, 113.56], 京都: [35.01, 135.77],
  奈良: [34.69, 135.8], 北海道: [43.06, 141.35], 札幌: [43.06, 141.35], 冲绳: [26.21, 127.68], 名古屋: [35.18, 136.91],
  福冈: [33.59, 130.4], 箱根: [35.23, 139.1], 镰仓: [35.32, 139.55], 釜山: [35.18, 129.08], 济州: [33.5, 126.53],
  济州岛: [33.38, 126.55], 仁川: [37.46, 126.71], 清迈: [18.79, 98.99], 普吉: [7.88, 98.39], 普吉岛: [7.95, 98.34],
  芭提雅: [12.93, 100.89], 苏梅岛: [9.51, 100.01], 甲米: [8.09, 98.91], 沙巴: [5.98, 116.07], 槟城: [5.41, 100.33],
  马六甲: [2.19, 102.25], 河内: [21.03, 105.85], 胡志明: [10.78, 106.7], 岘港: [16.05, 108.2], 芽庄: [12.24, 109.19],
  会安: [15.88, 108.33], 巴厘岛: [-8.41, 115.19], 雅加达: [-6.2, 106.83], 民丹岛: [1.07, 104.48], 马尼拉: [14.6, 120.98],
  长滩岛: [11.97, 121.92], 宿务: [10.32, 123.89], 暹粒: [13.36, 103.86], 金边: [11.56, 104.92], 吴哥: [13.41, 103.87],
  仰光: [16.84, 96.17], 蒲甘: [21.17, 94.86], 曼德勒: [21.96, 96.09], 万象: [17.98, 102.63], 琅勃拉邦: [19.89, 102.14],
  新德里: [28.61, 77.21], 孟买: [19.08, 72.88], 泰姬陵: [27.18, 78.04], 斋普尔: [26.91, 75.79], 科伦坡: [6.93, 79.86],
  康提: [7.29, 80.64], 马尔代夫: [4.18, 73.51], 马累: [4.18, 73.51], 迪拜: [25.2, 55.27], 阿布扎比: [24.45, 54.38],
  多哈: [25.29, 51.53], 利雅得: [24.71, 46.68], 麦加: [21.39, 39.86], 伊斯坦布尔: [41.01, 28.98], 卡帕多奇亚: [38.64, 34.83],
  安塔利亚: [36.9, 30.7], 耶路撒冷: [31.77, 35.21], 特拉维夫: [32.09, 34.78], 爱丁堡: [55.95, -3.19], 曼彻斯特: [53.48, -2.24],
  牛津: [51.75, -1.26], 剑桥: [52.21, 0.12], 都柏林: [53.35, -6.26], 尼斯: [43.71, 7.26], 马赛: [43.3, 5.37],
  普罗旺斯: [43.53, 5.45], 里昂: [45.76, 4.84], 波尔多: [44.84, -0.58], 柏林: [52.52, 13.4], 慕尼黑: [48.14, 11.58],
  法兰克福: [50.11, 8.68], 汉堡: [53.55, 9.99], 科隆: [50.94, 6.96], 罗马: [41.9, 12.5], 米兰: [45.46, 9.19],
  威尼斯: [45.44, 12.32], 佛罗伦萨: [43.77, 11.26], 那不勒斯: [40.85, 14.27], 马德里: [40.42, -3.7], 巴塞罗那: [41.39, 2.17],
  塞维利亚: [37.39, -5.98], 格拉纳达: [37.18, -3.6], 里斯本: [38.72, -9.14], 波尔图: [41.15, -8.61], 阿姆斯特丹: [52.37, 4.9],
  鹿特丹: [51.92, 4.48], 布鲁塞尔: [50.85, 4.35], 苏黎世: [47.37, 8.54], 日内瓦: [46.2, 6.14], 因特拉肯: [46.69, 7.86],
  卢塞恩: [47.05, 8.31], 维也纳: [48.21, 16.37], 萨尔茨堡: [47.8, 13.05], 布拉格: [50.08, 14.44], 克鲁姆洛夫: [48.81, 14.32],
  布达佩斯: [47.5, 19.04], 雅典: [37.98, 23.73], 圣托里尼: [36.39, 25.46], 米克诺斯: [37.45, 25.35], 雷克雅未克: [64.15, -21.94],
  奥斯陆: [59.91, 10.75], 卑尔根: [60.39, 5.32], 特罗姆瑟: [69.65, 18.96], 斯德哥尔摩: [59.33, 18.07], 哥德堡: [57.71, 11.97],
  哥本哈根: [55.68, 12.57], 赫尔辛基: [60.17, 24.94], 罗瓦涅米: [66.5, 25.73], 莫斯科: [55.76, 37.62], 圣彼得堡: [59.93, 30.34],
  海参崴: [43.12, 131.89], 贝加尔湖: [51.85, 104.87], 纽约: [40.71, -74.01], 洛杉矶: [34.05, -118.24], 旧金山: [37.77, -122.42],
  西雅图: [47.61, -122.33], 拉斯维加斯: [36.17, -115.14], 芝加哥: [41.88, -87.63], 华盛顿: [38.91, -77.04],
  夏威夷: [21.31, -157.86], 波士顿: [42.36, -71.06], 迈阿密: [25.76, -80.19], 多伦多: [43.65, -79.38], 温哥华: [49.28, -123.12],
  蒙特利尔: [45.5, -73.57], 班夫: [51.18, -115.57], 墨西哥城: [19.43, -99.13], 坎昆: [21.16, -86.85],
  里约热内卢: [-22.91, -43.17], 圣保罗: [-23.55, -46.63], 布宜诺斯艾利斯: [-34.6, -58.38], 乌斯怀亚: [-54.8, -68.3],
  利马: [-12.05, -77.04], 马丘比丘: [-13.16, -72.54], 库斯科: [-13.53, -71.97], 圣地亚哥: [-33.45, -70.67],
  复活节岛: [-27.11, -109.35], 墨尔本: [-37.81, 144.96], 布里斯班: [-27.47, 153.03], 黄金海岸: [-28.02, 153.4],
  珀斯: [-31.95, 115.86], 大堡礁: [-16.92, 145.77], 奥克兰: [-36.85, 174.76], 皇后镇: [-45.03, 168.66],
  基督城: [-43.53, 172.64], 罗托鲁瓦: [-38.14, 176.25], 开罗: [30.04, 31.24], 卢克索: [25.69, 32.64], 阿斯旺: [24.09, 32.9],
  开普敦: [-33.92, 18.42], 约翰内斯堡: [-26.2, 28.05], 马拉喀什: [31.63, -7.99], 卡萨布兰卡: [33.57, -7.59], 舍夫沙万: [35.17, -5.27],
  内罗毕: [-1.29, 36.82], 马赛马拉: [-1.49, 35.14], 桑给巴尔: [-6.17, 39.2], 塞伦盖蒂: [-2.33, 34.83],
};

const COUNTRY_ANCHORS = { 马来西亚:[4.211, 101.976] };

/**
 * 地名的地图坐标。命中顺序：城市精确坐标 → 所在省份中心 → null。
 * 省级中心的精度对「点亮地图」足够，但不会让同省城市看起来像同一点
 * （多个城市共用同一坐标时会做轻微发散，见 jitterPoint）。
 */
export function coordsOf(place) {
  if (!place) return null;
  if (place.city && CITY_COORDS[place.city]) return { lat: CITY_COORDS[place.city][0], lng: CITY_COORDS[place.city][1], exact: true };
  const prefecture = place.city && place.country === '中国' && PREFECTURES.get(place.city);
  if (prefecture) return { lat: prefecture.lat, lng: prefecture.lng, exact: true };
  if (place.province && PROVINCE_CENTERS[place.province]) {
    return { lat: PROVINCE_CENTERS[place.province][0], lng: PROVINCE_CENTERS[place.province][1], exact: false };
  }
  if(place.kind==='country'&&COUNTRY_ANCHORS[place.country]){
    const [lat,lng]=COUNTRY_ANCHORS[place.country];
    return {lat,lng,exact:false};
  }
  if (place.country && WORLD_COUNTRIES[place.country]) {
    const [, lng, lat] = WORLD_COUNTRIES[place.country];
    return { lat, lng, exact: false };
  }
  return null;
}

/**
 * 同省多个城市回落到同一个省份中心时，把它们沿小圆散开，
 * 否则地图上会叠成一个点、看起来像只去过一个地方。
 */
export function jitterPoint(point, index, total) {
  if (point.exact || total <= 1) return point;
  const radius = 0.35;
  const angle = (Math.PI * 2 * index) / total;
  return { ...point, lat: point.lat + Math.sin(angle) * radius, lng: point.lng + Math.cos(angle) * radius, exact: false };
}

/**
 * 地图点位：把覆盖率结果聚合成「一个地方一个点」。
 *
 * 同一个城市去过多次只画一个点，count 记次数；同省多个无名城市回落到
 * 省份中心后做轻微发散，否则会叠成同一个位置。
 */
export function travelPoints(state) {
  const coverage = travelCoverage(state?.trips || []);
  const map = new Map();
  const add = (hit, visited) => {
    const name = hit.city || hit.province || hit.country;
    if (!name) return;
    const key = `${name}|${visited ? 'v' : 'p'}`;
    const coord = coordsOf(hit);
    if (!coord) return;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (hit.tripTitle && !existing.trips.some((trip) => trip.title === hit.tripTitle)) {
        existing.trips.push({ title: hit.tripTitle, year: hit.tripYear });
      }
      return;
    }
    map.set(key, {
      id: key,
      name,
      province: hit.province || hit.country,
      abroad: Boolean(hit.country&&hit.country!=='中国'),
      lat: coord.lat,
      lng: coord.lng,
      exact: coord.exact,
      visited,
      count: 1,
      trips: hit.tripTitle ? [{ title: hit.tripTitle, year: hit.tripYear }] : [],
    });
  };
  coverage.visited.forEach((hit) => add(hit, true));
  coverage.planned.forEach((hit) => add(hit, false));

  const points = [...map.values()];
  // 同省回落到同一个中心的点沿小圆散开。
  const buckets = new Map();
  for (const point of points) {
    if (point.exact) continue;
    const key = `${point.lat.toFixed(2)},${point.lng.toFixed(2)}`;
    buckets.set(key, [...(buckets.get(key) || []), point]);
  }
  for (const group of buckets.values()) {
    group.forEach((point, index) => {
      const moved = jitterPoint({ lat: point.lat, lng: point.lng, exact: false }, index, group.length);
      point.lat = moved.lat;
      point.lng = moved.lng;
    });
  }
  return { points, coverage };
}
