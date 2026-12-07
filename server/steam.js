// Steam 官方接口的最小封装：档案（昵称/头像）+ 游戏库。
// 抽出来是因为两个入口都要用：页面上的「Steam 同步」和后台的定时同步。
const API = (path, params) => {
  const query = new URLSearchParams(params).toString();
  return `https://api.steampowered.com/${path}?${query}`;
};

async function getJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (res.status === 401 || res.status === 403) throw new Error("Steam 拒绝了这组 Key，请检查 API Key 是否有效");
  if (!res.ok) throw new Error(`Steam 返回 ${res.status}`);
  return res.json();
}

/** 自定义 ID（aeorz）换成 17 位 SteamID64。 */
export async function resolveSteamID(key, rawID) {
  const value = String(rawID || "").trim();
  if (/^\d{17}$/.test(value)) return value;
  const data = await getJSON(API("ISteamUser/ResolveVanityURL/v1/", { key, vanityurl: value }));
  if (data?.response?.success !== 1) throw new Error(`找不到自定义 ID「${value}」`);
  return data.response.steamid;
}

/** 昵称 + 头像，用于账号卡片。 */
export async function fetchProfile(key, steamid) {
  const data = await getJSON(API("ISteamUser/GetPlayerSummaries/v2/", { key, steamids: steamid }));
  const player = data?.response?.players?.[0] || null;
  return player ? { name: player.personaname || "", avatar: player.avatarfull || player.avatarmedium || "" } : { name: "", avatar: "" };
}

/** 已拥有游戏 → 可直接进 gameImport 的行。 */
export async function fetchLibrary(key, steamid) {
  const data = await getJSON(API("IPlayerService/GetOwnedGames/v1/", {
    key, steamid, include_appinfo: 1, include_played_free_games: 1, format: "json",
  }));
  const list = data?.response?.games || [];
  return list.map((g) => ({
    title: String(g.name || `App ${g.appid}`),
    platform: "steam",
    externalID: String(g.appid),
    hours: Math.round(((g.playtime_forever || 0) / 60) * 10) / 10,
    ownership: "paid",
    status: (g.playtime_forever || 0) > 0 ? "playing" : "backlog",
  }));
}

/** Steam 等级：账号卡片上的徽章，顺手一起取。 */
export async function fetchLevel(key, steamid) {
  try {
    const data = await getJSON(API("IPlayerService/GetSteamLevel/v1/", { key, steamids: steamid }));
    return Number(data?.response?.player_level) || 0;
  } catch (_) { return 0; }
}
