import { uiIcon } from "./icons.js?v=20270101.12";

const PAGE_SIZE = 12;
const pad = n => String(n).padStart(2, "0");
export function adminTime(value, full = false) {
  const d = new Date(value);
  if (!value || !Number.isFinite(d.getTime())) return "—";
  const year = full || d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + "/" : "";
  return `${year}${pad(d.getMonth()+1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}${full ? ":"+pad(d.getSeconds()) : ""}`;
}
function uptime(seconds) {
  const m = Math.floor(seconds / 60);
  if (!Number.isFinite(m)) return "—";
  if (m < 60) return m ? m+" 分钟" : "不足 1 分钟";
  if (m < 1440) return `${Math.floor(m/60)} 小时 ${m%60} 分`;
  return `${Math.floor(m/1440)} 天 ${Math.floor(m/60)%24} 小时`;
}
function device(ua = "") {
  const name = /Edg\//.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox" :
    /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "客户端";
  const os = String(ua).match(/Android|iPhone|iPad|Macintosh|Windows|Linux/i)?.[0];
  return os ? `${os === "Macintosh" ? "Mac" : os} · ${name}` : name;
}
const ledgerName = u => !u.sharedLedger ? "个人" : u.sharedRole === "read" ? "共享只读" : "共享读写";
const roleName = u => u.role === "admin" ? "管理员" : "成员";
const filters = [
  ["all", "全部成员", "user", () => true],
  ["enabled", "已启用", "shield", u => !u.disabled],
  ["disabled", "已禁用", "key", u => u.disabled],
  ["admin", "管理员", "badge", u => u.role === "admin"],
  ["shared", "共享账本", "database", u => u.sharedLedger],
  ["read", "共享只读", "database", u => u.sharedLedger && u.sharedRole === "read"],
  ["write", "共享读写", "database", u => u.sharedLedger && u.sharedRole !== "read"],
  ["sessions", "有登录设备", "device", u => u.sessionCount > 0],
  ["unprotected", "未开两步验证", "shield", u => !u.totpEnabled]
];

export function createAdminConsole({root, request, getUser, getState, hasPending, copy, confirm,
    notify, escape, formatBytes, eventLabel, postersChanged}) {
  const esc = value => escape(String(value ?? ""));
  const $ = selector => root.querySelector(selector);
  const base = id => "/api/admin/users/" + encodeURIComponent(id);
  const current = () => owner && owner === getUser()?.id && getUser().role === "admin";
  let owner, users, filter = "all", page = 1, selected, generation = 0, detailID = 0;
  let busy = false;
  const drawer = document.createElement("dialog");
  drawer.id = "admin-user-drawer";
  drawer.setAttribute("aria-labelledby", "adm-name");
  const find = selector => drawer.querySelector(selector);
  const note = msg => `<div class="adm-note" role="status">${esc(msg)}</div>`;
  function close() {
    detailID++;
    selected = null;
    if (drawer.open) drawer.close();
    drawer.replaceChildren();
  }
  function clear() {
    if (!root.childElementCount && !owner) return;
    generation++;
    close();
    root.replaceChildren();
    owner = users = null;
    busy = false;
    filter = "all";
    page = 1;
  }
  function render(online, userId) {
    if (getUser()?.role !== "admin" || !online) {
      clear();
      root.innerHTML = note(getUser()?.role !== "admin" ? "仅管理员可访问成员和服务信息。" : "连接服务器后可管理成员。");
      return;
    }
    if (current()) {
      if (userId && !busy && users) openMember(userId);
      return;
    }
    clear();
    owner = getUser().id;
    root.innerHTML = `<div class="adm-grid">
      <div class="adm-stack"><section class="adm-panel adm-main">
        <div class="adm-title"><h2>成员管理</h2>
          <span id="adm-updated"></span><button id="admin-refresh" class="adm-btn">${uiIcon("refresh")}刷新</button>
        </div>
        <div id="adm-summary" role="group" aria-label="按成员状态筛选"></div>
        <div class="adm-tools">
          <label class="adm-search">${uiIcon("search")}<input type="search" data-admin-user-search placeholder="搜索姓名、用户名或 ID" aria-label="搜索成员" autocomplete="off"></label>
          <select id="adm-filter" aria-label="筛选成员">${filters.map(([key,label]) => `<option value="${key}">${label}</option>`).join("")}</select>
          <select id="adm-sort" aria-label="排序方式"><option value="login">最近登录</option><option value="created">最近加入</option><option value="name">按姓名</option></select>
        </div>
        <div id="adm-list"></div>
        <div class="adm-footer"><span id="adm-count" role="status"></span><div id="adm-pages"></div></div>
      </section>
      <section id="adm-recent" class="adm-panel" hidden></section></div>
      <aside id="adm-ops" aria-label="服务和账本"></aside></div>`;
    root.append(drawer);
    refresh(userId);
  }

  const avatar = u => `<span aria-hidden="true" class="adm-avatar ${u.role==="admin"?"adm-lead":""}">${esc(Array.from(u.displayName || u.username)[0]?.toUpperCase())}</span>`;
  const status = u => `<span class="adm-state ${u.disabled?"off":""}">${u.disabled?"已禁用":"已启用"}</span>`;
  function memberRow(u) {
    return `<button type="button" class="adm-row" data-admin-user-open="${esc(u.id)}">
      <span class="adm-identity">${avatar(u)}<span><b><span translate="no">${esc(u.displayName || u.username)}</span>${u.id===owner?'<em>我</em>':""}</b><small>@${esc(u.username)}</small></span></span>
      <span class="adm-role">${roleName(u)}<small>${ledgerName(u)}</small></span>
      ${status(u)}<span class="adm-sessions">${esc(u.sessionCount)}</span>
      <span class="adm-time" title="${adminTime(u.lastLoginAt, true)}">${u.lastLoginAt ? adminTime(u.lastLoginAt) : "未登录"}</span>
      ${uiIcon("chevron")}</button>`;
  }
  function list() {
    if (!current() || !users) return;
    const term = $("[data-admin-user-search]").value.trim().toLowerCase();
    const sort = $("#adm-sort").value;
    const match = filters.find(([key]) => key === filter)[3];
    const shown = users.filter(u => match(u) && [u.displayName,u.username,u.id].some(x => String(x).toLowerCase().includes(term)));
    const field = sort === "created" ? "createdAt" : "lastLoginAt";
    shown.sort((a,b) => sort === "name" ? a.displayName.localeCompare(b.displayName,"zh-CN") :
      (b[field] || "").localeCompare(a[field] || ""));
    const pages = Math.ceil(shown.length / PAGE_SIZE);
    page = Math.max(1,Math.min(page,pages));
    $("#adm-filter").value = filter;
    root.querySelectorAll("[data-adm-filter]").forEach(btn => btn.setAttribute("aria-pressed",String(filter === btn.dataset.admFilter)));
    $("#adm-list").innerHTML = shown.length ? `<div class="adm-row adm-columns" aria-hidden="true"><span>成员</span><span class="adm-role">角色 / 账本</span><span>状态</span><span class="adm-sessions">会话</span><span class="adm-time">最近登录</span></div>` +
      shown.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(memberRow).join("") :
      `<div class="adm-note">没有符合条件的成员<button class="adm-btn" data-adm-reset>清除筛选</button></div>`;
    $("#adm-count").textContent = `筛选结果 ${shown.length} / ${users.length} 人`;
    $("#adm-pages").innerHTML = pages > 1 ? `<button class="adm-btn" data-adm-page="-1" ${page===1?"disabled":""}>上一页</button> ${page} / ${pages} <button class="adm-btn" data-adm-page="1" ${page===pages?"disabled":""}>下一页</button>` : "";
  }
  function summary() {
    $("#adm-summary").innerHTML = filters.slice(0,4).map(([key,label,icon,match]) =>
      `<button data-adm-filter="${key}"><span>${uiIcon(icon)}${label}</span><strong>${users.filter(match).length}</strong></button>`).join("");
  }
  const facts = rows => `<dl class="adm-facts">${rows.map(([key,value]) =>
    `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>`;

  function operations(stats, health, posters) {
    const state = getState();
    const collections = [["交易流水","logs"],["账户","accounts"],["物品","possessions"],["影视","movies"],["手机号","phones"],["游戏","games"]];
    const ok = health?.ok;
    const audit = stats?.auditEvents;
    $("#adm-ops").innerHTML = `<section class="adm-panel">
      <div class="adm-title">${uiIcon("pulse")}<h3>运行状态</h3><span class="adm-state ${ok?"":"off"}">${ok?"正常":health?"异常":"未知"}</span></div>
      ${facts([["平台版本",health?.version ? "v"+health.version : "—"],["运行时间",uptime(stats?.uptimeSeconds ?? health?.uptimeSeconds)],
        ["有效会话", stats?.sessionCount ?? "—"],["主存储",stats?.storage==="mysql"?"MySQL":stats?.storage==="json"?"JSON":"—"],
        [stats?.storage==="mysql"?"账本数据":"数据目录文件",stats?formatBytes(stats.storageBytes):"—"],
        ["上次自动任务",stats ? (stats.lastAutomationAt ? adminTime(stats.lastAutomationAt) : "暂无记录") : "—"],
        ...(stats?.automationFailures ? [["任务失败累计",stats.automationFailures+" 次"]] : [])])}
      ${!stats || !health ? note("部分服务信息暂不可用，请刷新重试。") : ""}
      <a class="adm-link" href="#activity?tab=admin">${uiIcon("shield")}系统审计<span>${audit == null ? "" : esc(audit)+" 条"}</span>${uiIcon("chevron")}</a>
    </section>
    <section class="adm-panel"><div class="adm-title">${uiIcon("database")}<h3>当前账本</h3><a href="#settings?tab=data&section=storage">存储设置</a></div>
      <div class="adm-metrics">${collections.map(([name,key])=>`<div><small>${name}</small><b>${(state[key]?.length || 0).toLocaleString()}</b></div>`).join("")}</div>
      <button class="adm-link" data-export-backup>${uiIcon("archive")}导出本账本 JSON ${uiIcon("chevron")}</button>
    </section>
    <section class="adm-panel"><div class="adm-title">${uiIcon("film")}<h3>海报缓存</h3><small>${posters ? esc(posters.cached)+" 张" : "暂不可用"}</small></div>
    ${posters ? `<div class="adm-cache">失败 ${esc(posters.failed)} · 待重试 ${esc(posters.pending)}
      <button class="adm-btn" data-ops-posters ${posters.failed || posters.pending ? "" : "disabled"}>重试下载</button></div>` : ""}</section>`;
  }

  // Small households have room for an audit preview below the directory.
  function recent(events) {
    const host = $("#adm-recent");
    host.hidden = !events?.length;
    if (host.hidden) return host.replaceChildren();
    host.innerHTML = `<div class="adm-title">${uiIcon("clock")}<h3>最近安全事件</h3><a href="#activity?tab=admin">查看全部</a></div>
      <ul>${events.map(e => {
        const alert = /failed|blocked|rate_limited/.test(e.event);
        const name = [e.by,e.username].filter(Boolean).join(" → ") || "系统";
        return `<li class="${alert?"adm-alert":""}">${uiIcon(alert?"shield":"clock")}<b>${esc(eventLabel(e.event))}</b>
          <span>${esc(name)}</span><time title="${adminTime(e.at,true)}">${adminTime(e.at)}</time></li>`;
      }).join("")}</ul>`;
  }

  async function refresh(userId) {
    if (!current()) return;
    const token = ++generation;
    $("#admin-refresh").disabled = true;
    $("#adm-updated").textContent = "刷新中…";
    if (!users) $("#adm-list").innerHTML = note("正在读取成员…");
    const optional = url => request(url).catch(() => null);
    const ops = Promise.all(["/api/admin/stats","/api/health","/api/posters/stats"].map(optional));
    try {
      const data = await request("/api/admin/users");
      if (!current() || token !== generation) return;
      users = data.users;
      summary();
      list();
      if (userId) openMember(userId);
      const [values, audit] = await Promise.all([ops, users.length <= 4 ? optional("/api/admin/audit?limit=5") : null]);
      if (!current() || token !== generation) return;
      operations(...values);
      recent(audit?.events);
      $("#adm-updated").textContent = "更新于 " + new Date().toLocaleTimeString("zh-CN", {hour12:false});
    } catch (e) {
      if (!current() || token !== generation) return;
      users = null;
      recent(null);
      close();
      for (const id of ["adm-summary","adm-ops","adm-count","adm-pages","adm-updated"]) $("#"+id).replaceChildren();
      $("#adm-list").innerHTML = note(e.message || "读取失败，请刷新重试。");
    } finally {
      if (token === generation) $("#admin-refresh").disabled = false;
    }
  }

  function openMember(id) {
    const u = users?.find(user => user.id === id);
    if (!u) return notify("未找到这位成员", "error");
    selected = u;
    drawer.innerHTML = `<header><div>${avatar(u)}<div><h2 id="adm-name">${esc(u.displayName)}</h2><small>@${esc(u.username)}</small></div></div>
      <button type="button" class="adm-btn" data-admin-drawer-close autofocus>关闭</button></header>
      <div class="adm-scroll"><div role="status" id="adm-feedback"></div><div id="adm-secret"></div>
      <div id="adm-detail">${note("正在读取成员详情…")}</div></div>`;
    if (!drawer.open) drawer.showModal();
    details(id);
  }

  async function details(id) {
    const token = ++detailID;
    try {
      const {user:u, sessions, events, ledger} = await request(base(id)+"/detail");
      if (!current() || detailID !== token) return;
      selected = u;
      const self = u.id === owner;
      const action = (key, text, danger = false) => `<button class="adm-btn ${danger?"adm-danger":""}" data-admin-action="${key}" ${key==="revoke"?'data-admin-revoke="'+esc(id)+'"':""}>${text}</button>`;
      find("#adm-detail").innerHTML = `<section>
        <div class="adm-detail-title"><h3>账号与安全</h3>${status(u)}</div>
        ${facts([["角色",roleName(u)],["两步验证",u.totpEnabled?"已开启":"未开启"],["注册时间",adminTime(u.createdAt,true)],["最近登录",adminTime(u.lastLoginAt,true)],["成员 ID",u.id]])}
        <div class="adm-actions">${self ? '<a class="adm-btn" href="#settings?tab=account&section=security">管理我的登录安全</a>' :
          action("toggle-role",u.role==="admin"?"改为成员":"设为管理员")+action("reset-password","重置密码")+action("toggle-disable",u.disabled?"启用账号":"禁用账号",!u.disabled)}</div>
      </section><section>
        <div class="adm-detail-title"><h3>账本权限</h3><span>${ledgerName(u)} · ${u.ledgerSize ? esc(formatBytes(u.ledgerSize)) : "未建账"}</span></div>
        <div class="adm-metrics">${[["交易流水",ledger.logs],["账户",ledger.accounts],["物品",ledger.items]].map(([k,v])=>`<div><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>
        <div class="adm-actions" role="group" aria-label="选择账本权限">${[["personal","个人账本"],["read","共享只读"],["write","共享读写"]].map(([key,label])=>
          `<button class="adm-btn" data-admin-action="${key}" aria-pressed="${key===(!u.sharedLedger?"personal":u.sharedRole || "write")}">${label}</button>`).join("")}</div>
      </section><section>
        <div class="adm-detail-title"><h3>有效会话 · ${sessions.length}</h3>${!self && sessions.length ? action("revoke","全部下线"):""}</div>
        ${sessions.length ? sessions.map(s => `<div class="adm-session">${uiIcon("device")}<span>${esc(device(s.userAgent))}<small>${adminTime(s.createdAt)} 登录 · ${adminTime(s.expiresAt)} 过期</small></span></div>`).join("") : "<small>暂无登录设备</small>"}
      </section><section>
        <div class="adm-detail-title"><h3>最近活动</h3><a href="#activity?tab=admin">系统审计</a></div>
        ${events.length ? facts(events.map(e=>[eventLabel(e.event),adminTime(e.at)])) : "<small>近期没有相关事件</small>"}
      </section>
      ${self ? "" : `<section><details><summary>移除成员</summary><p>将删除此账号和个人账本，共享账本保留。</p>${action("delete-user","删除账号",true)}</details></section>`}`;
    } catch (e) {
      if (detailID === token) find("#adm-detail").innerHTML = note(e.message)+'<button class="adm-btn" data-adm-retry>重新读取</button>';
    }
  }

  function temporaryPassword(value) {
    find("#adm-secret").innerHTML = `<strong>新临时密码</strong><p>关闭详情后无法再查看。请让成员登录后立即修改密码。</p>
      <div class="adm-actions"><input aria-label="新临时密码" type="password" readonly autocomplete="off"><button class="adm-btn" data-adm-reveal>显示</button><button class="adm-btn" data-adm-copy>复制</button></div>`;
    find("#adm-secret input").value = value;
  }
  async function change(key) {
    const u = selected;
    if (!u || busy || !current()) return;
    const shared = ["personal","read","write"].includes(key);
    const self = u.id === owner;
    if (self && !shared) return;
    const username = "@"+u.username;
    const admin = u.role === "admin";
    const actions = {
      "toggle-role": [admin?"改为成员":"设为管理员", admin?"将失去平台管理权限。":"将可以管理所有成员和查看系统审计。",{role:admin?"member":"admin"}],
      "toggle-disable": [u.disabled?"启用账号":"禁用账号", u.disabled?"将恢复登录权限。":"将立即下线并暂停登录。",{disabled:!u.disabled}],
      personal: ["切回个人账本","将停止访问共享账本。个人账本保留原有内容。",{sharedLedger:false}],
      read: ["设为共享只读","将能查看家庭账本，无法改动数据。个人账本保留。",{sharedRole:"read"}],
      write: ["设为共享读写","将能查看、修改和删除家庭账本数据。个人账本保留。",{sharedRole:"write"}],
      revoke: ["全部下线","在所有设备上的登录将立即失效。",null,"/revoke-sessions"],
      "reset-password": ["重置密码","将退出所有设备，原密码立即失效。"+(u.disabled?"此操作还会重新启用账号。":""),null,"/reset-password"],
      "delete-user": ["删除账号","的账号和个人账本将被永久删除，操作无法撤销。",null,"","DELETE"]
    };
    const [title, warning, body, suffix="", method=body?"PATCH":"POST"] = actions[key];
    const token = detailID;
    busy = true;
    const feedback = find("#adm-feedback");
    try {
      if (self && hasPending()) throw new Error("还有未同步的更改，请先完成同步再切换账本。");
      if (!await confirm({title, text:username+" "+warning+(self?" 页面会重新加载。":""),confirmLabel:title,danger:!shared})) return;
      if (!current() || detailID !== token) return;
      drawer.setAttribute("aria-busy","true");
      feedback.textContent = "正在保存…";
      const result = await request(base(u.id)+suffix,{method,body});
      if (!current() || detailID !== token) return;
      if (self) return location.reload();
      if (method === "DELETE") {
        close();
        notify("已删除 "+username);
      } else {
        feedback.textContent = "已完成 · " + title;
        find(".adm-scroll").scrollTop = 0;
        if (result.temporaryPassword) temporaryPassword(result.temporaryPassword);
        await details(u.id);
      }
      if (current()) refresh();
    } catch (e) {
      feedback.textContent = e.message;
      if (drawer.open) find(".adm-scroll").scrollTop = 0;
    } finally {
      busy = false;
      drawer.removeAttribute("aria-busy");
    }
  }
  async function retryPosters(btn) {
    const state = getState();
    const items = ["movies","books"].flatMap(key => (state[key] || []).map(row => ({
      id:row.doubanID, title:row.title, year:row.year, type:key==="movies"?"movie":"book"
    })));
    btn.disabled = true;
    btn.textContent = "下载中…";
    try {
      const data = await request("/api/posters/refresh",{method:"POST",body:{items}});
      if (!btn.isConnected) return;
      notify(`海报下载成功 ${data.ok} 张，失败 ${data.failed} 张`);
      postersChanged();
      refresh();
    } catch (e) {
      if (btn.isConnected) notify(e.message,"error");
    } finally {
      btn.disabled = false;
      btn.textContent = "重试下载";
    }
  }
  drawer.addEventListener("close", () => {
    if (!drawer.open && selected) close();
  });
  drawer.addEventListener("cancel", event => {
    event.preventDefault();
    if (!busy) close();
  });
  drawer.addEventListener("click",async event => {
    if (busy) return;
    if (event.target === drawer || event.target.closest("[data-admin-drawer-close]")) return close();
    const btn = event.target.closest("button");
    if (!btn || btn.getAttribute("aria-pressed")==="true") return;
    if (btn.hasAttribute("data-adm-retry")) return details(selected.id);
    if (btn.dataset.adminAction) return change(btn.dataset.adminAction);
    const input = find("#adm-secret input");
    if (btn.hasAttribute("data-adm-reveal")) {
      input.type = input.type === "password" ? "text" : "password";
      btn.textContent = input.type === "password" ? "显示" : "隐藏";
    }
    if (btn.hasAttribute("data-adm-copy")) {
      try { await copy(input.value); btn.textContent = "已复制"; }
      catch { input.select(); btn.textContent = "请手动复制"; }
    }
  });
  root.addEventListener("input", e => {
    if (!e.target.matches("[data-admin-user-search],#adm-filter,#adm-sort")) return;
    filter = $("#adm-filter").value;
    page = 1;
    list();
  });
  root.addEventListener("click",e => {
    const btn = e.target.closest("button");
    if (!btn || !current() || drawer.contains(btn)) return;
    if (btn.id==="admin-refresh") return refresh();
    if (btn.hasAttribute("data-ops-posters")) return retryPosters(btn);
    if (btn.dataset.adminUserOpen) return openMember(btn.dataset.adminUserOpen);
    if (btn.dataset.admFilter || btn.hasAttribute("data-adm-reset")) {
      page = 1;
      filter = btn.dataset.admFilter || "all";
      if (!btn.dataset.admFilter) $("[data-admin-user-search]").value = "";
      list();
    } else if (btn.dataset.admPage) {
      page += Number(btn.dataset.admPage);
      list();
      $("#adm-list button")?.focus();
    }
  });
  return { render, clear };
}
