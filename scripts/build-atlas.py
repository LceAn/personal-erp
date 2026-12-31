#!/usr/bin/env python3
"""把公开地图数据精简成足迹大屏用的离线文件（Web/data/atlas/）。

用法：python3 -I scripts/build-atlas.py <原始数据目录> <输出目录>

原始数据目录需要：
  ne_10m_admin_0_countries_chn.geojson     Natural Earth 5.1.2，中国视角国界，公有领域
  ne_10m_admin_1_states_provinces.geojson  Natural Earth 5.1.2，公有领域
  ne_10m_populated_places_simple.geojson   Natural Earth 5.1.2，公有领域
  SR_50M.tif                               Natural Earth 地形晕渲，公有领域
  cn/<省级代码>.json                        DataV.GeoAtlas（源自自然资源部标准地图服务）

中国范围一律以 DataV 的省级边界为准；其他国家的一级行政区按「中国视角国界」重新归属，
落在中国境内的不输出。底图仅作足迹示意。
"""
import json, math, os, sys
from collections import defaultdict
from PIL import Image

RAW, OUT = sys.argv[1], sys.argv[2]
SHORT = {'大韩民国': '韩国', '朝鲜民主主义人民共和国': '朝鲜', '阿拉伯联合酋长国': '阿联酋', '蒙古国': '蒙古', '福克兰群岛': '马尔维纳斯群岛', '孟加拉国': '孟加拉国', '法属圣马丁': '圣马丁', '伊茲密尔次分区': '伊兹密尔省', '安卡拉次分区': '安卡拉省'}
TRAD = str.maketrans('屬領亞爾蘭盧費羅薩維納馬達島東區國門聖內華頓賓紐約倫蘇愛豐騰濟寧廣漢萊奧裡裏灣幾諾貝賽魯斯羣群岡馮蒙來興長陽陰龍麗岳歐蓋戈慶臺澤遼漸溫隴陝綿絲訥祿綠點極當鄉縣鎮盟買孟許湯湧濱濰爐燈獨獅瑪瓊瓦畢監盤碼礦穩穆紮紅細級終組結給統經絡羈習聯聲職脅脫莊葉號衛裝見規視親觀設許詩話該認語調談請論護變讓貢買費賀資賴贊趙車軍軟較載輔輕輪農連進運過遜遠適選遺邁還鄭醫釋銀鋼錄錫鐵關閣阿陸隆隨險隱雜雙離難雲電靈靜響頂項順預領頭題顏額願類風飛館驗體鬆魚鳥鹽黃黑點齊齒樂橋樹權條歲沒溝滿潔無熱牆獎獲環現產畫異當發盡眾礎禮種稱窮競範築簡糧納純紙紹組絕維網緬線編緩縱總繼續羅聖聞肅腦臨舊艦節蘇處虛蟲補製複諸謝豬負貨質購贈贏趨跡踐遲邊郵鄧鄰釣鈴銳鍾鎖鎮長門閉開閒間閱隊階際陳雖雞霧韓飯飽餘養駐騎驚鬥鬧魯鮮鴻麥麼龐', '属领亚尔兰卢费罗萨维纳马达岛东区国门圣内华顿宾纽约伦苏爱丰腾济宁广汉莱奥里里湾几诺贝赛鲁斯群群冈冯蒙来兴长阳阴龙丽岳欧盖戈庆台泽辽渐温陇陕绵丝讷禄绿点极当乡县镇盟买孟许汤涌滨潍炉灯独狮玛琼瓦毕监盘码矿稳穆扎红细级终组结给统经络羁习联声职胁脱庄叶号卫装见规视亲观设许诗话该认语调谈请论护变让贡买费贺资赖赞赵车军软较载辅轻轮农连进运过逊远适选遗迈还郑医释银钢录锡铁关阁阿陆隆随险隐杂双离难云电灵静响顶项顺预领头题颜额愿类风飞馆验体松鱼鸟盐黄黑点齐齿乐桥树权条岁没沟满洁无热墙奖获环现产画异当发尽众础礼种称穷竞范筑简粮纳纯纸绍组绝维网缅线编缓纵总继续罗圣闻肃脑临旧舰节苏处虚虫补制复诸谢猪负货质购赠赢趋迹践迟边邮邓邻钓铃锐钟锁镇长门闭开闲间阅队阶际陈虽鸡雾韩饭饱余养驻骑惊斗闹鲁鲜鸿麦么庞')

def load(name):
    with open(os.path.join(RAW, name), encoding='utf8') as handle:
        return json.load(handle)

def polygons(geometry):
    if not geometry: return []
    return [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']

def area(ring):
    if len(ring) < 3: return 0
    k = math.cos(math.radians(ring[0][1]))
    return sum(ring[i-1][0] * p[1] - p[0] * ring[i-1][1] for i, p in enumerate(ring)) / 2 * k

def inside(x, y, polys):
    hit = False
    for poly in polys:
        for ring in poly:
            j = len(ring) - 1
            for i in range(len(ring)):
                (xi, yi), (xj, yj) = ring[i][:2], ring[j][:2]
                if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: hit = not hit
                j = i
    return hit

def box(polys):
    xs = [p[0] for poly in polys for p in poly[0]]; ys = [p[1] for poly in polys for p in poly[0]]
    return min(xs), min(ys), max(xs), max(ys)

def interior(polys):
    """面内的一个点：最大一块里，过中线最宽那段的中点。"""
    ring = max((poly[0] for poly in polys), key=lambda r: abs(area(r)))
    ys = [p[1] for p in ring]; best = (0, ring[0][0], ring[0][1])
    for step in range(1, 12):
        y = min(ys) + (max(ys) - min(ys)) * step / 12
        cuts = sorted((b[0]-a[0]) * (y-a[1]) / (b[1]-a[1]) + a[0] for a, b in zip(ring, ring[1:] + ring[:1]) if (a[1] > y) != (b[1] > y))
        for left, right in zip(cuts[::2], cuts[1::2]):
            if right - left > best[0]: best = (right - left, (left + right) / 2, y)
    return best[1], best[2]

def douglas(points, tolerance):
    keep = [False] * len(points); keep[0] = keep[-1] = True; stack = [(0, len(points) - 1)]
    k = math.cos(math.radians(points[len(points) // 2][1]))
    while stack:
        a, b = stack.pop()
        ax, ay = points[a][0] * k, points[a][1]; dx, dy = points[b][0] * k - ax, points[b][1] - ay; size = dx * dx + dy * dy
        worst, at = tolerance * tolerance, -1
        for i in range(a + 1, b):
            px, py = points[i][0] * k - ax, points[i][1] - ay
            t = max(0, min(1, (px * dx + py * dy) / size)) if size else 0
            d = (px - t * dx) ** 2 + (py - t * dy) ** 2
            if d > worst: worst, at = d, i
        if at >= 0: keep[at] = True; stack += [(a, at), (at, b)]
    return [p for p, k in zip(points, keep) if k]

def simplify(shapes, tolerance, digits, smallest):
    """相邻面共用的边界只精简一次，精简后仍然严丝合缝。"""
    clean = []
    for polys in shapes:
        rows = []
        for poly in polys:
            rings = []
            for ring in poly:
                out = []
                for p in ring:
                    q = (round(p[0], digits + 1), round(p[1], digits + 1))
                    if not out or out[-1] != q: out.append(q)
                if len(out) > 1 and out[0] == out[-1]: out.pop()
                if len(out) > 2: rings.append(out)
            if rings: rows.append(rings)
        biggest = max((abs(area(r[0])) for r in rows), default=0)
        clean.append([r for r in rows if abs(area(r[0])) >= min(smallest, biggest)])
    near = defaultdict(set)
    for polys in clean:
        for poly in polys:
            for ring in poly:
                for i, p in enumerate(ring): near[p].update((ring[i-1], ring[(i+1) % len(ring)]))
    def arc(points):
        flip = points[0] > points[-1]
        slim = douglas(points[::-1] if flip else points, tolerance)
        return slim[::-1] if flip else slim
    result = []
    for polys in clean:
        rows = []
        for poly in polys:
            rings = []
            for ring in poly:
                cuts = [i for i, p in enumerate(ring) if len(near[p]) > 2]
                if len(cuts) < 2:
                    first = cuts[0] if cuts else ring.index(min(ring)); far = max(range(len(ring)), key=lambda i: ((ring[i][0]-ring[first][0]) ** 2 + (ring[i][1]-ring[first][1]) ** 2, ring[i]))
                    cuts = sorted({first, far})
                out = []
                for a, b in zip(cuts, cuts[1:] + [cuts[0] + len(ring)]):
                    out += arc([ring[i % len(ring)] for i in range(a, b + 1)])[:-1]
                final = []
                for p in out:
                    q = (round(p[0] * 10 ** digits), round(p[1] * 10 ** digits))
                    if not final or final[-1] != q: final.append(q)
                if len(final) > 1 and final[0] == final[-1]: final.pop()
                if len(final) > 2: rings.append(final)
                elif not rings: break
            if rings: rows.append(rings)
        result.append(rows)
    return result

def pack(rows):
    """整数差分：第一个点是绝对值，之后只记增量。"""
    packed = []
    for poly in rows:
        rings = []
        for ring in poly:
            flat, x, y = [], 0, 0
            for px, py in ring: flat += [px - x, py - y]; x, y = px, py
            rings.append(flat)
        packed.append(rings)
    return packed

def write(path, value):
    path = os.path.join(OUT, path); os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf8') as handle: json.dump(value, handle, ensure_ascii=False, separators=(',', ':'))
    return os.path.getsize(path)

def span(polys):
    west, south, east, north = box(polys)
    return max((east - west) * math.cos(math.radians((south + north) / 2)), north - south)

def name(text):
    text = (text or '').translate(TRAD)
    return SHORT.get(text, text)

# ── 中国：省界与市界 ──
cn = {code: load(f'cn/{code}.json')['features'] for code in sorted(f[:-5] for f in os.listdir(os.path.join(RAW, 'cn')))}
units = [(code, feature) for code, rows in cn.items() for feature in rows]
china = [poly for _, feature in units for poly in polygons(feature['geometry'])]
china_boxes = [(box([poly]), poly) for poly in china]
in_china = lambda x, y: any(b[0] <= x <= b[2] and b[1] <= y <= b[3] and inside(x, y, [poly]) for b, poly in china_boxes)
seen = defaultdict(int)
for poly in china:
    for p in set(map(tuple, poly[0])): seen[p] += 1
border = [p for p, n in seen.items() if n == 1]
def step_back(polys):
    """越过中国边界的点贴回最近的边界点。"""
    k = .65
    fix = lambda q: list(min(border, key=lambda b: (b[0]-q[0]) ** 2 * k + (b[1]-q[1]) ** 2)) if in_china(q[0], q[1]) else q
    return [[[fix(q) for q in ring] for ring in poly] for poly in polys]
total = 0
slim = simplify([polygons(f['geometry']) for _, f in units], .006, 3, .0004)
for code in cn:
    rows = [{'id': str(f['properties']['adcode']), 'n': f['properties']['name'], 'c': [round(v, 3) for v in f['properties'].get('center') or f['properties']['centroid']], 'p': pack(shape)}
            for (owner, f), shape in zip(units, slim) if owner == code]
    total += write(f'cn/{code}.json', {'q': 1000, 'f': rows})
print('中国市界', len(units), '个', total // 1024, 'KB')
gazetteer = {}
for code, rows in cn.items():
    for f in rows:
        p = f['properties']
        if p['level'] == 'city' or code in ('419000',): gazetteer[p['name']] = [str(p['adcode'])] + [round(v, 3) for v in p['center']]

# ── 各国轮廓 ──
countries = []
for f in load('ne_10m_admin_0_countries_chn.geojson')['features']:
    p = f['properties']
    if p['ADM0_A3'] in ('CHN', 'HKG', 'MAC', 'TWN') or p['NAME_ZH'] in ('香港', '澳门', '黄岩岛'): continue
    countries.append({'id': p['ADM0_A3'], 'n': name(p['NAME_ZH']) or p['ADMIN'], 'e': p['ADMIN'], 'a': p['CONTINENT'], 'c': [round(p['LABEL_X'], 2), round(p['LABEL_Y'], 2)], 'polys': polygons(f['geometry'])})
slim = simplify([row['polys'] for row in countries], .045, 2, .02)
print('国家', len(countries), write('world.json', {'q': 100, 'f': [{**{k: v for k, v in row.items() if k != 'polys'}, 'p': pack(shape)} for row, shape in zip(countries, slim)]}) // 1024, 'KB')

# 地名索引：城市与国家的落点，供旅行页识别地名。
with open(os.path.join(OUT, 'geo-cities.js'), 'w', encoding='utf8') as handle:
    dump = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    handle.write('// 由 scripts/build-atlas.py 生成，不要手改。\n// 地级市：名称 → [行政区划代码, 经度, 纬度]；国家：名称 → [ISO 三位代码, 经度, 纬度]。\n')
    handle.write(f"export const CHINA_CITIES = {dump(gazetteer)};\nexport const WORLD_COUNTRIES = {dump({row['n']: [row['id'], *row['c']] for row in countries if row['id'] != 'ATA'})};\n")

# ── 各国一级行政区：按中国视角国界重新归属 ──
for row in countries: row['box'] = box(row['polys'])
groups, moved, dropped = defaultdict(list), [], []
for f in load('ne_10m_admin_1_states_provinces.geojson')['features']:
    polys, p = polygons(f['geometry']), f['properties']
    if not polys: continue
    x, y = interior(polys)
    if in_china(x, y):
        if p['adm0_a3'] not in ('CHN', 'TWN', 'HKG', 'MAC'): dropped.append(p['name'])
        continue
    if p['adm0_a3'] in ('CHN', 'TWN', 'HKG', 'MAC', 'ATA'): continue
    owner = next((c for c in countries if c['box'][0] <= x <= c['box'][2] and c['box'][1] <= y <= c['box'][3] and inside(x, y, c['polys'])), None)
    if owner and owner['id'] != p['adm0_a3']: moved.append(f"{p['name']}:{p['adm0_a3']}→{owner['id']}")
    bounds = box(polys); samples = [q for poly in polys for q in poly[0][::25]]
    overlap = sum(in_china(q[0], q[1]) for q in samples) / len(samples) if bounds[2] > 73 and bounds[0] < 136 and bounds[3] > 17 and bounds[1] < 54 else 0
    if overlap: polys = step_back(polys)
    if in_china(p['longitude'], p['latitude']): p['longitude'], p['latitude'] = interior(polys)
    groups[owner['id'] if owner else p['adm0_a3']].append((p, polys, overlap))
print('境内不输出', dropped); print('改归属', moved)
print('与中国重叠较多', [(p['name'], p['adm0_a3'], round(o, 2)) for rows in groups.values() for p, _, o in rows if o > .1])
total = count = 0; index = []
for code, rows in sorted(groups.items()):
    if len(rows) < 2: continue
    size = sorted(span(polys) for _, polys, _ in rows)[len(rows) // 2] * math.sqrt(len(rows))
    digits = 2 if size > 12 else 3
    slim = simplify([polys for _, polys, _ in rows], max(.002, min(.03, size / 900)), digits, max(.00005, (size / 260) ** 2))
    total += write(f'admin/{code}.json', {'q': 10 ** digits, 'f': [{'id': str(p['adm1_code']), 'n': name(p.get('name_zh')) or p['name'], 'e': p['name'], 'c': [round(p['longitude'], 3), round(p['latitude'], 3)], 'p': pack(shape)} for (p, _, _), shape in zip(rows, slim) if shape]})
    count += 1; index.append(code)
write('index.json', index)
print('各国省州', count, '国', total // 1024, 'KB')

# ── 地形浮雕 ──
Image.MAX_IMAGE_PIXELS = None
relief = Image.open(os.path.join(RAW, 'SR_50M.tif')).convert('L')
relief.resize((4096, 2048), Image.LANCZOS).save(os.path.join(OUT, 'relief.webp'), quality=62, method=6)
scale = relief.width / 360
relief.crop(tuple(round(v * scale) for v in (180 + 72, 90 - 55, 180 + 137, 90 - 15))).save(os.path.join(OUT, 'relief-cn.webp'), quality=72, method=6)
print('浮雕', [os.path.getsize(os.path.join(OUT, f)) // 1024 for f in ('relief.webp', 'relief-cn.webp')], 'KB')
