// 天气代理：浏览器受 CSP（connect-src 'self'）限制不能直连 Open-Meteo，由服务端代取。
// 只访问固定的三个 Open-Meteo 主机，城市名只作为查询参数，不做任意 URL 转发。
import { weatherGeocodeUrl, weatherMonthUrl, weatherDaysFromPayload, weatherPointFromGeocode } from "../Web/daily-metrics.js";

const SHANGHAI_MONTH = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit" });

export function shanghaiMonth(now = new Date()) {
  return SHANGHAI_MONTH.format(now).slice(0, 7);
}

/**
 * 取某城市某月的每日最高/最低温。
 * 返回 { place, latitude, longitude, month, days: { "YYYY-MM-DD": { tempHigh, tempLow } } }
 */
export async function weatherForMonth(place, month, { fetchImpl = fetch, now = new Date(), timeoutMs = 9000 } = {}) {
  const geoResponse = await fetchImpl(weatherGeocodeUrl(place), { signal: AbortSignal.timeout(timeoutMs) });
  if (!geoResponse.ok) throw new Error(`地理编码服务返回 ${geoResponse.status}`);
  const point = weatherPointFromGeocode(await geoResponse.json());
  if (!point) throw new Error("找不到这个城市，换个写法试试");
  const response = await fetchImpl(weatherMonthUrl(point, month, shanghaiMonth(now)), { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`天气服务返回 ${response.status}`);
  const days = weatherDaysFromPayload(await response.json(), month);
  return { place: point.place, latitude: point.latitude, longitude: point.longitude, month, days };
}
