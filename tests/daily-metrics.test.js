import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dailyMetricsOf, metricForDay, hasHealthMetrics, hasWeather, sanitizeDayMetrics, mergeDailyMetrics,
  formatSteps, formatSleep, formatExercise, formatEnergy, formatTemperature, vitalItems, vitalDetails,
  weatherGeocodeUrl, weatherMonthUrl, weatherPointFromGeocode, weatherDaysFromPayload, monthDayKeys,
  HealthExportParser, parseHealthExportText,
} from '../Web/daily-metrics.js';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="zh_CN">
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-12-12 08:00:00 +0800" endDate="2026-12-12 08:30:00 +0800" value="523"/>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-12-12 18:00:00 +0800" endDate="2026-12-12 18:30:00 +0800" value="4120"/>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="2026-12-12 08:00:00 +0800" endDate="2026-12-12 20:00:00 +0800" value="6100"/>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-12-11 09:00:00 +0800" endDate="2026-12-11 22:00:00 +0800" value="8000"/>
 <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" value="HKCategoryValueSleepAnalysisAsleepCore" startDate="2026-12-11 23:30:00 +0800" endDate="2026-12-12 03:00:00 +0800"/>
 <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" value="HKCategoryValueSleepAnalysisAsleepDeep" startDate="2026-12-12 03:00:00 +0800" endDate="2026-12-12 05:00:00 +0800"/>
 <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Apple Watch" value="HKCategoryValueSleepAnalysisInBed" startDate="2026-12-12 05:00:00 +0800" endDate="2026-12-12 07:00:00 +0800"/>
 <Record type="HKQuantityTypeIdentifierAppleExerciseTime" sourceName="Apple Watch" unit="min" startDate="2026-12-12 19:00:00 +0800" endDate="2026-12-12 19:40:00 +0800" value="32"/>
 <Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="Apple Watch" unit="kcal" startDate="2026-12-12 00:00:00 +0800" endDate="2026-12-12 23:00:00 +0800" value="420.5"/>
 <Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Apple Watch" unit="kg" startDate="2026-12-12 07:00:00 +0800" endDate="2026-12-12 07:00:00 +0800" value="70"/>
</HealthData>`;

test('daily metrics merge keeps weather and health fields independently', () => {
  let metrics = mergeDailyMetrics({}, { '2026-12-12': { tempHigh: 14.2, tempLow: 4.1 } });
  metrics = mergeDailyMetrics(metrics, { '2026-12-12': { steps: 6100, sleepMinutes: 330 } });
  assert.deepEqual(metrics['2026-12-12'], { tempHigh: 14.2, tempLow: 4.1, steps: 6100, sleepMinutes: 330 });
});

test('merge ignores invalid dates, negative health numbers and non-numeric values', () => {
  const merged = mergeDailyMetrics({}, {
    'not-a-day': { steps: 10 },
    '2026-02-30': { steps: 10 },
    '2026-12-12': { steps: -5, energy: 'abc', tempHigh: -3.5, sleepMinutes: 400 },
  });
  assert.deepEqual(Object.keys(merged), ['2026-12-12']);
  assert.deepEqual(merged['2026-12-12'], { tempHigh: -3.5, sleepMinutes: 400 });
});

test('sanitize and helpers tolerate missing state', () => {
  assert.deepEqual(dailyMetricsOf({}), {});
  assert.deepEqual(dailyMetricsOf(null), {});
  assert.equal(metricForDay({}, '2026-12-12'), null);
  assert.equal(sanitizeDayMetrics({}), null);
  assert.equal(hasHealthMetrics({ steps: 0 }), false);
  assert.equal(hasHealthMetrics({ steps: 12 }), true);
  assert.equal(hasWeather({ tempHigh: 0 }), true);
  assert.equal(hasWeather({}), false);
});

test('health export aggregates per source then takes the max (no iPhone + Watch double count)', () => {
  const { days, records } = parseHealthExportText(XML);
  assert.deepEqual(Object.keys(days), ['2026-12-11', '2026-12-12']);
  assert.equal(days['2026-12-12'].steps, 6100, 'iPhone 523+4120=4643 vs Watch 6100 → max');
  assert.equal(days['2026-12-12'].sleepMinutes, 330, '仅算 Asleep 段（210+120），InBed 不计；按醒来日归档');
  assert.equal(days['2026-12-12'].exerciseMinutes, 32);
  assert.equal(days['2026-12-12'].energy, 421);
  assert.equal(days['2026-12-11'].steps, 8000);
  assert.equal(records, 8, '只统计四类目标记录，体重等忽略');
});

test('streaming parser gives the same result when chunks split records arbitrarily', () => {
  const parser = new HealthExportParser();
  for (let index = 0; index < XML.length; index += 37) parser.push(XML.slice(index, index + 37));
  const { days } = parser.finish();
  assert.equal(days['2026-12-12'].steps, 6100);
  assert.equal(days['2026-12-12'].sleepMinutes, 330);
});

test('weather urls: archive for past months, forecast with past_days for current/future', () => {
  const point = { latitude: 30.29, longitude: 120.16 };
  const past = weatherMonthUrl(point, '2026-10', '2026-12');
  assert.match(past, /^https:\/\/archive-api\.open-meteo\.com\/v1\/archive\?/);
  assert.match(past, /start_date=2026-10-01/);
  assert.match(past, /end_date=2026-10-31/);
  const current = weatherMonthUrl(point, '2026-12', '2026-12');
  assert.match(current, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
  assert.match(current, /past_days=92/);
  assert.match(current, /temperature_2m_max(%2C|,)temperature_2m_min/);
  assert.match(weatherGeocodeUrl('杭州'), /geocoding-api\.open-meteo\.com\/v1\/search\?name=%E6%9D%AD%E5%B7%9E/);
});

test('weather payload is trimmed to the requested month and skips nulls', () => {
  const payload = { daily: {
    time: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'],
    temperature_2m_max: [10, 14.2, null, 8],
    temperature_2m_min: [2, 4.1, null, 1],
  } };
  const days = weatherDaysFromPayload(payload, '2026-12');
  assert.deepEqual(Object.keys(days), ['2026-12-01', '2026-12-03']);
  assert.deepEqual(days['2026-12-01'], { tempHigh: 14.2, tempLow: 4.1 });
  assert.deepEqual(days['2026-12-03'], { tempHigh: 8, tempLow: 1 });
});

test('geocode payload picks the first result; monthDayKeys lists the whole month', () => {
  const point = weatherPointFromGeocode({ results: [{ name: '杭州', latitude: 30.29, longitude: 120.16 }] });
  assert.deepEqual(point, { place: '杭州', latitude: 30.29, longitude: 120.16 });
  assert.equal(weatherPointFromGeocode({ results: [] }), null);
  assert.equal(monthDayKeys('2026-12').length, 31);
  assert.equal(monthDayKeys('2028-02').length, 29);
  assert.deepEqual(monthDayKeys('bad'), []);
});

test('formatting helpers and vital rows', () => {
  assert.equal(formatSteps(6100), '6100');
  assert.equal(formatSteps(12500), '1.3万');
  assert.equal(formatSleep(402), '6h42');
  assert.equal(formatSleep(420), '7h');
  assert.equal(formatExercise(35), '35m');
  assert.equal(formatEnergy(462), '462');
  assert.equal(formatTemperature(6.4), '6°');
  const metric = { steps: 6100, sleepMinutes: 402, exerciseMinutes: 35, energy: 462 };
  assert.deepEqual(vitalItems(metric).map(item => item.key), ['steps', 'sleep', 'exercise', 'energy']);
  assert.deepEqual(vitalDetails(metric).map(row => row.value), ['6,100 步', '6 小时 42 分', '35 分钟', '462 千卡']);
  assert.deepEqual(vitalItems({}), []);
});

import { weatherForMonth, shanghaiMonth } from '../server/weather.js';

test('weather proxy calls geocode then monthly forecast and trims to the month', async () => {
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('geocoding-api')) {
      return { ok: true, json: async () => ({ results: [{ name: '杭州', latitude: 30.29, longitude: 120.16 }] }) };
    }
    return { ok: true, json: async () => ({ daily: { time: ['2026-12-01'], temperature_2m_max: [14], temperature_2m_min: [4] } }) };
  };
  const result = await weatherForMonth('杭州', '2026-12', { fetchImpl: fakeFetch, now: new Date('2026-12-16T08:00:00Z') });
  assert.equal(result.place, '杭州');
  assert.deepEqual(result.days, { '2026-12-01': { tempHigh: 14, tempLow: 4 } });
  assert.equal(calls.length, 2);
  assert.match(calls[0], /geocoding-api\.open-meteo\.com/);
  assert.match(calls[1], /api\.open-meteo\.com\/v1\/forecast/);
  assert.equal(shanghaiMonth(new Date('2026-12-31T16:30:00Z')), '2027-01');
});

test('weather proxy reports unknown places instead of throwing raw errors', async () => {
  const fakeFetch = async () => ({ ok: true, json: async () => ({ results: [] }) });
  await assert.rejects(() => weatherForMonth('不存在的城市', '2026-12', { fetchImpl: fakeFetch }), /找不到这个城市/);
});

test('Apple ZIP reads the compressed export only, validates checksum and skips nested metadata',async()=>{
  const {healthExportStream}=await import('../Web/daily-metrics.js');
  const {deflateRawSync,crc32}=await import('node:zlib');
  const raw=Buffer.from('<Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="Watch" unit="kJ" startDate="2026-11-21 12:00:00 +0800" endDate="2026-11-21 12:04:00 +0800" value="418.4"><MetadataEntry key="value" value="999"/></Record>');
  const name=Buffer.from('apple_health_export/导出.xml'),data=deflateRawSync(raw);
  const local=Buffer.alloc(30),dir=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(name.length,26);
  dir.writeUInt32LE(0x02014b50);dir.writeUInt16LE(8,10);dir.writeUInt32LE(crc32(raw),16);
  dir.writeUInt32LE(data.length,20);dir.writeUInt32LE(raw.length,24);dir.writeUInt16LE(name.length,28);
  end.writeUInt32LE(0x06054b50);end.writeUInt32LE(dir.length+name.length,12);
  end.writeUInt32LE(local.length+name.length+data.length,16);
  const read=async()=>new Response(await healthExportStream(new File([local,name,data,dir,name,end],'health.zip'))).text();
  assert.deepEqual(parseHealthExportText(await read()).days,{'2026-11-21':{energy:100}});
  dir.writeUInt32LE(0,16);
  await assert.rejects(read,/压缩包/);
});
