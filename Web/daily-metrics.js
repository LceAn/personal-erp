// 全景日历的叠加层：每日温度与健康指标（步数、睡眠、锻炼、活动能量）。
//
// 数据存放在 state.dailyMetrics：
//   { "2026-12-16": { tempHigh, tempLow, steps, sleepMinutes, exerciseMinutes, energy } }
// 网页端不直接读 Apple 设备：
//   - 天气走 Open-Meteo（免密钥，浏览器直连 CORS 开放）
//   - 健康数据来自手机「健康」App 导出的 export.xml，在浏览器里解析后按天汇总
//
// 这个模块不碰 DOM，可以在 Node 里直接跑测试。

export const DAILY_METRIC_KEYS = ["tempHigh", "tempLow", "weatherCode", "steps", "sleepMinutes", "exerciseMinutes", "energy"];
export const HEALTH_METRIC_KEYS = ["steps", "sleepMinutes", "exerciseMinutes", "energy"];
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validMetricDay(day) {
  if (typeof day !== "string" || !DAY_PATTERN.test(day)) return false;
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day
    && day >= "1970-01-01" && day <= "2100-12-31";
}

export function dailyMetricsOf(state) {
  const raw = state && state.dailyMetrics;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

export function metricForDay(state, day) {
  const value = dailyMetricsOf(state)[day];
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

export function hasHealthMetrics(metric) {
  return Boolean(metric) && HEALTH_METRIC_KEYS.some((key) => Number(metric[key]) > 0);
}

export function hasWeather(metric) {
  if (!metric) return false;
  return Number.isFinite(Number(metric.tempHigh)) || Number.isFinite(Number(metric.tempLow));
}

/** 只接受指定数值字段；温度可为负，其余不能为负。返回 null 表示这条没有有效数据。 */
export function sanitizeDayMetrics(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const out = {};
  for (const key of DAILY_METRIC_KEYS) {
    const raw = input[key];
    if (raw === undefined || raw === null || raw === "") continue;
    const value = Number(raw);
    if (!Number.isFinite(value)||!['number','string'].includes(typeof raw)) continue;
    if(key==='weatherCode'&&(!Number.isInteger(value)||value>99))continue;
    const rounded = Math.round(value * 10) / 10;
    if (!["tempHigh", "tempLow"].includes(key) && rounded < 0) continue;
    out[key] = rounded;
  }
  return Object.keys(out).length ? out : null;
}

/** 按天、按字段合并：天气只写温度，健康只写运动数据，互不覆盖。 */
export function mergeDailyMetrics(base, patch) {
  const merged = {};
  for (const [day, metric] of Object.entries(dailyMetricsOf({ dailyMetrics: base }))) {
    if (!validMetricDay(day)) continue;
    const clean = sanitizeDayMetrics(metric);
    if (clean) merged[day] = { ...clean };
  }
  for (const [day, metric] of Object.entries(patch && typeof patch === "object" ? patch : {})) {
    if (!validMetricDay(day)) continue;
    const clean = sanitizeDayMetrics(metric);
    if (!clean) continue;
    merged[day] = { ...(merged[day] || {}), ...clean };
  }
  return merged;
}

// ── 展示格式 ──────────────────────────────────────────────────────

export function weatherLabel(code) {
  if (!Number.isInteger(code))return '';
  if(code<=3)return ['晴','晴间多云','多云','阴'][code]||'';
  if(code===45||code===48)return '雾';
  if(code>=51&&code<=57)return '毛毛雨';
  if(code>=61&&code<=67)return code>65?'冻雨':'雨';
  if(code>=71&&code<=77)return '雪';
  if(code>=80&&code<=82)return '阵雨';
  if(code>=85&&code<=86)return '阵雪';
  return code>=95?'雷雨':'';
}

export function formatTemperature(value) {
  if(value===null||value==='')return '';
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return `${Math.round(number)}°`;
}

export function formatSteps(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return "";
  const rounded = Math.round(number);
  if (rounded >= 10000) return `${(rounded / 10000).toFixed(1)}万`;
  return String(rounded);
}

export function formatSleep(value) {
  const minutes = Math.round(Number(value));
  if (!Number.isFinite(minutes) || minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h${String(rest).padStart(2, "0")}` : `${hours}h`;
}

export function formatExercise(value) {
  const minutes = Math.round(Number(value));
  if (!Number.isFinite(minutes) || minutes <= 0) return "";
  return `${minutes}m`;
}

export function formatEnergy(value) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number) || number <= 0) return "";
  return String(number);
}

/** 日历格子里的一行小指标：短文本 + 图标名 + 悬停说明。 */
export function vitalItems(metric) {
  if (!metric) return [];
  const items = [];
  const steps = Number(metric.steps);
  if (steps > 0) {
    items.push({ key: "steps", icon: "steps", short: formatSteps(steps), label: `步数 ${Math.round(steps).toLocaleString("zh-CN")} 步` });
  }
  const sleep = Number(metric.sleepMinutes);
  if (sleep > 0) {
    items.push({ key: "sleep", icon: "moon", short: formatSleep(sleep), label: `睡眠 ${Math.floor(sleep / 60)} 小时 ${Math.round(sleep % 60)} 分` });
  }
  const exercise = Number(metric.exerciseMinutes);
  if (exercise > 0) {
    items.push({ key: "exercise", icon: "bike", short: formatExercise(exercise), label: `锻炼 ${Math.round(exercise)} 分钟` });
  }
  const energy = Number(metric.energy);
  if (energy > 0) {
    items.push({ key: "energy", icon: "energy", short: formatEnergy(energy), label: `活动能量 ${Math.round(energy)} 千卡` });
  }
  return items;
}

/** 详情面板里的完整数值（中文长文本）。 */
export function vitalDetails(metric) {
  if (!metric) return [];
  const rows = [];
  if (Number(metric.steps) > 0) rows.push({ key: "steps", label: "步数", value: `${Math.round(Number(metric.steps)).toLocaleString("zh-CN")} 步` });
  if (Number(metric.sleepMinutes) > 0) {
    const minutes = Math.round(Number(metric.sleepMinutes));
    rows.push({ key: "sleepMinutes", label: "睡眠", value: `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分` });
  }
  if (Number(metric.exerciseMinutes) > 0) rows.push({ key: "exerciseMinutes", label: "锻炼", value: `${Math.round(Number(metric.exerciseMinutes))} 分钟` });
  if (Number(metric.energy) > 0) rows.push({ key: "energy", label: "活动能量", value: `${Math.round(Number(metric.energy))} 千卡` });
  return rows;
}

// ── 天气：Open-Meteo（免密钥） ──────────────────────────────────────

export function weatherGeocodeUrl(name) {
  const params = new URLSearchParams({ name: String(name || "").trim(), count: "1", language: "zh", format: "json" });
  return `https://geocoding-api.open-meteo.com/v1/search?${params}`;
}

export function lastDayOfMonth(month) {
  const [year, monthIndex] = String(month).split("-").map(Number);
  return new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
}

export function monthDayKeys(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month || ""))) return [];
  const total = lastDayOfMonth(month);
  return Array.from({ length: total }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
}

/**
 * 当月/未来月用 forecast 接口（past_days=92 覆盖当月已过去的天），
 * 历史月用 archive 接口。
 */
export function weatherMonthUrl(point, month, todayMonth) {
  const params = new URLSearchParams({
    latitude: String(point.latitude),
    longitude: String(point.longitude),
    daily: "temperature_2m_max,temperature_2m_min,weather_code",
    timezone: "auto",
  });
  if (month < todayMonth) {
    params.set("start_date", `${month}-01`);
    params.set("end_date", `${month}-${String(lastDayOfMonth(month)).padStart(2, "0")}`);
    return `https://archive-api.open-meteo.com/v1/archive?${params}`;
  }
  params.set("past_days", "92");
  params.set("forecast_days", "16");
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

export function weatherPointFromGeocode(payload) {
  const first = payload?.results?.[0];
  if (!first || !Number.isFinite(Number(first.latitude)) || !Number.isFinite(Number(first.longitude))) return null;
  return {
    place: String(first.name || "").trim(),
    latitude: Number(first.latitude),
    longitude: Number(first.longitude),
  };
}

/** 把 Open-Meteo 的 daily 数组转成 { "YYYY-MM-DD": { tempHigh, tempLow } }，只保留该月。 */
export function weatherDaysFromPayload(payload, month) {
  const daily = payload && payload.daily;
  const times = Array.isArray(daily?.time) ? daily.time : [];
  const highs = Array.isArray(daily?.temperature_2m_max) ? daily.temperature_2m_max : [];
  const lows = Array.isArray(daily?.temperature_2m_min) ? daily.temperature_2m_min : [];
  const out = {};
  times.forEach((time, index) => {
    if (typeof time !== "string" || !time.startsWith(month) || !validMetricDay(time)) return;
    const entry = {};
    const high = highs[index] === null || highs[index] === undefined ? NaN : Number(highs[index]);
    const low = lows[index] === null || lows[index] === undefined ? NaN : Number(lows[index]);
    if (Number.isFinite(high)) entry.tempHigh = high;
    if (Number.isFinite(low)) entry.tempLow = low;
    const code=daily?.weather_code?.[index];
    if(Number.isInteger(code)&&code>=0&&code<=99)entry.weatherCode=code;
    if (Object.keys(entry).length) out[time] = entry;
  });
  return out;
}

// ── Apple 健康导出（export.xml）解析 ────────────────────────────────

const HEALTH_TYPES = {
  steps: "HKQuantityTypeIdentifierStepCount",
  exercise: "HKQuantityTypeIdentifierAppleExerciseTime",
  energy: "HKQuantityTypeIdentifierActiveEnergyBurned",
  sleep: "HKCategoryTypeIdentifierSleepAnalysis",
};

function parseHealthTime(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})\s*([+-])(\d{2})(\d{2})$/.exec(String(text || "").trim());
  if (!match) return NaN;
  const [, year, month, day, hour, minute, second, sign, offsetHour, offsetMinute] = match;
  const offset = (sign === "-" ? -1 : 1) * (Number(offsetHour) * 60 + Number(offsetMinute));
  return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)) - offset * 60000;
}

/**
 * 流式解析器：export.xml 可能几百 MB，浏览器里按块喂进来。
 * 同一个指标会同时有 iPhone 和 Apple Watch 的记录（会重叠），所以先按来源各自累加，
 * 最后对每个指标取来源里的最大值——降低跨设备重复计数。此估计可能与系统去重结果不同。
 */
export class HealthExportParser {
  constructor() {
    this.carry = "";
    this.records = 0;
    this.totals = new Map();
  }

  push(chunk) {
    const text = this.carry + String(chunk ?? "");
    let cursor = 0;
    while (true) {
      const start = text.indexOf("<Record ", cursor);
      if (start === -1) break;
      // A record may contain nested MetadataEntry nodes with their own value.
      const end = text.indexOf(">", start);
      if (end === -1) { cursor = start; break; }
      this.#consume(text.slice(start, end + 1));
      cursor = end + 1;
    }
    const rest = text.slice(cursor);
    // 还留着半个 <Record 就整段留到下一块；否则只需保留末尾一点，防止把下一个标签切断。
    this.carry = rest.includes("<Record ") ? rest : rest.slice(-64);
    return this;
  }

  #consume(tag) {
    const attrs = {};
    const pattern = /([A-Za-z]+)="([^"]*)"/g;
    let match;
    while ((match = pattern.exec(tag))) attrs[match[1]] = match[2];
    const type = attrs.type || "";
    const start = attrs.startDate || "";
    const end = attrs.endDate || "";
    const source = attrs.sourceName || "未知来源";

    if (type === HEALTH_TYPES.steps || type === HEALTH_TYPES.exercise || type === HEALTH_TYPES.energy) {
      const day = start.slice(0, 10);
      const value = Number(attrs.value)*(type===HEALTH_TYPES.energy&&attrs.unit==='kJ'?1/4.184:1);
      if (!validMetricDay(day) || !Number.isFinite(value) || value <= 0) return;
      const bucket = this.#bucket(day, source);
      if (type === HEALTH_TYPES.steps) bucket.steps += value;
      else if (type === HEALTH_TYPES.exercise) bucket.exercise += value;
      else bucket.energy += value;
      this.records += 1;
      return;
    }

    if (type === HEALTH_TYPES.sleep) {
      if (!String(attrs.value || "").includes("Asleep")) return; // 排除 InBed / Awake
      // 睡眠跨午夜，按醒来那天归档。
      const wakeDay = end.slice(0, 10);
      if (!validMetricDay(wakeDay)) return;
      const minutes = (parseHealthTime(end) - parseHealthTime(start)) / 60000;
      if (!Number.isFinite(minutes) || minutes <= 0 || minutes >= 24 * 60) return;
      this.#bucket(wakeDay, source).sleep += minutes;
      this.records += 1;
    }
  }

  #bucket(day, source) {
    const key = `${day}\u0000${source}`;
    let bucket = this.totals.get(key);
    if (!bucket) {
      bucket = { steps: 0, sleep: 0, exercise: 0, energy: 0 };
      this.totals.set(key, bucket);
    }
    return bucket;
  }

  finish() {
    const days = new Map();
    for (const [key, bucket] of this.totals) {
      const day = key.slice(0, 10);
      const entry = days.get(day) || { steps: 0, sleepMinutes: 0, exerciseMinutes: 0, energy: 0 };
      entry.steps = Math.max(entry.steps, Math.round(bucket.steps));
      entry.sleepMinutes = Math.max(entry.sleepMinutes, Math.round(bucket.sleep));
      entry.exerciseMinutes = Math.max(entry.exerciseMinutes, Math.round(bucket.exercise));
      entry.energy = Math.max(entry.energy, Math.round(bucket.energy));
      days.set(day, entry);
    }
    const result = {};
    for (const [day, entry] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
      if (entry.steps || entry.sleepMinutes || entry.exerciseMinutes || entry.energy) result[day] = Object.fromEntries(Object.entries(entry).filter(([,value])=>value>0));
    }
    return { days: result, records: this.records };
  }
}

export function parseHealthExportText(text) {
  return new HealthExportParser().push(text).finish();
}

// Seek directly to the export XML. Never extract paths, attachments or GPX files.
// ZIP64 and encrypted archives fall back to the user's unpacked XML.
export async function healthExportStream(file){
  if(!/\.zip$/iu.test(file.name))return file.stream();
  const invalid=()=>{throw Error('无法读取这个压缩包，请解压后选择健康数据 XML 文件');};
  const read=async(at,n)=>{
    if(at<0||at+n>file.size)invalid();
    return new DataView(await file.slice(at,at+n).arrayBuffer());
  };
  const length=Math.min(file.size,65557),tail=await read(file.size-length,length);
  let end=length-22;
  while(end>=0&&tail.getUint32(end,true)!==0x06054b50)end--;
  if(end<0)invalid();
  const size=tail.getUint32(end+12,true);
  if(size>32*1024*1024)invalid();
  const dir=await read(tail.getUint32(end+16,true),size);
  for(let off=0;off+46<=size;){
    if(dir.getUint32(off,true)!==0x02014b50)invalid();
    const len=dir.getUint16(off+28,true);
    const name=new TextDecoder().decode(dir.buffer.slice(off+46,off+46+len));
    if(/(?:^|\/)(?:export|导出|导出数据)\.xml$/iu.test(name)){
      const start=dir.getUint32(off+42,true),header=await read(start,30);
      const pos=start+30+header.getUint16(26,true)+header.getUint16(28,true);
      const method=dir.getUint16(off+10,true),bytes=dir.getUint32(off+20,true);
      const total=dir.getUint32(off+24,true);
      if(header.getUint32(0,true)!==0x04034b50||dir.getUint16(off+8,true)&1||
          ![0,8].includes(method)||pos+bytes>file.size||total>2_000_000_000)invalid();
      let source=file.slice(pos,pos+bytes).stream();
      if(method===8)source=source.pipeThrough(new DecompressionStream('deflate-raw'));
      const table=Uint32Array.from({length:256},(_,v)=>{
        for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0);
        return v;
      });
      let received=0,crc=-1;
      return source.pipeThrough(new TransformStream({
        transform(data,controller){
          received+=data.length;if(received>total)invalid();
          for(let i=0;i<data.length;i++)crc=(crc>>>8)^table[(crc^data[i])&255];
          controller.enqueue(data);
        },
        flush(){if(received!==total||(~crc>>>0)!==dir.getUint32(off+16,true))invalid();}
      }));
    }
    off+=46+len+dir.getUint16(off+30,true)+dir.getUint16(off+32,true);
  }
  invalid();
}
