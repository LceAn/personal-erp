#!/usr/bin/env node
// 一键回归：起一个**带鉴权的真实后端**（临时数据目录），登录后依次跑全部
// probe-*.mjs，最后汇总。任何一条失败即非零退出。
//
// 为什么要真后端：应用引入会话与账本存储后，静态预览只会渲染
// 「暂时无法读取账本」，匿名访问只会渲染登录页。此前用 python 静态服务跑，
// 探针实际上一直在审错误页——probe-boot 还能过 141/143，因为静态骨架还在。
// 现在由本脚本负责：建临时账本 → 注册 → 登录 → 灌示例数据 → 把会话 cookie
// 通过 PROBE_COOKIE 传给每个探针（探针侧由 scripts/lib/probe-chromium.cjs 注入）。
//
// 用法：npm run probe
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createApp } from "../server/index.js";
import { mkdtemp, rm } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PROBE_PORT || 0);
const smokeOnly = process.argv.includes("--smoke-only");
const USER = { username: "probe", password: "Probe-run-2026", displayName: "回归探针" };

// PROBE_ONLY=statement,network 只跑匹配的探针：改单个模块时不必等全量跑完。
const only = (process.env.PROBE_ONLY || "").split(",").map((item) => item.trim()).filter(Boolean);
const probes = readdirSync(path.join(ROOT, "scripts"))
  .filter((name) => /^probe-.+\.mjs$/.test(name))
  .filter((name) => !only.length || only.some((key) => name.includes(key)))
  .sort();
if (!smokeOnly && !probes.length) {
  console.error("没有找到 probe-*.mjs");
  process.exit(1);
}

const dataDir = await mkdtemp(path.join(tmpdir(), "erp-probe-"));
// 先绑定独立的回环端口，再发出任何注册/重置请求。指定端口被占用时直接失败，
// 避免把已经在运行的服务当成临时账本。测试不继承生产存储、计划任务和推送配置。
let server;
let failed = false;
try {
  server = await createApp({
    env: { ERP_DATA_FILE: path.join(dataDir, "state.json"), ERP_SESSION_TTL_DAYS: "1" },
    automation: false,
  });
  server.listen(PORT, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  if (smokeOnly) {
    const child = spawn("bash", ["scripts/smoke.sh", base], { cwd: ROOT, stdio: "inherit" });
    const [code] = await once(child, "close");
    if (code !== 0) throw new Error("隔离冒烟测试失败");
  } else {
    await runProbes(base);
  }
} catch (error) {
  console.error(error.message);
  failed = true;
} finally {
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  await rm(dataDir, { recursive: true, force: true });
}
if (!smokeOnly) console.log(failed ? "\n存在失败项，见上文 ✗" : "\n全部探针通过");
process.exitCode = failed ? 1 : 0;

async function runProbes(BASE) {
  const registered = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(USER),
  });
  if (!registered.ok) throw new Error(`注册探针账号失败 ${registered.status}：${(await registered.text()).slice(0, 200)}`);
  const cookie = (registered.headers.getSetCookie?.() ?? [registered.headers.get("set-cookie")])
    .filter(Boolean)
    .map((line) => line.split(";")[0])
    .join("; ");
  if (!cookie) throw new Error("注册成功但没有拿到会话 cookie");

  // 灌示例账本：探针断言依赖成型的账户/流水/卡片，空账本会大面积失败。
  const seeded = await fetch(`${BASE}/api/reset`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: "{}",
  });
  if (!seeded.ok) throw new Error(`灌示例账本失败 ${seeded.status}`);
  console.log(`· 临时账本：${dataDir}\n· 已登录 ${USER.username} 并灌入示例数据\n`);

  for (const probe of probes) {
    process.stdout.write(`\n== ${probe} ==\n`);
    const child = spawn(process.execPath, [path.join(ROOT, "scripts", probe)], {
      cwd: ROOT,
      env: {
        ...process.env,
        PREVIEW_BASE: BASE,
        PROBE_BASE: BASE,
        PROBE_COOKIE: cookie,
        PROBE_HOST: "127.0.0.1",
      },
      stdio: "inherit",
    });
    const [code] = await once(child, "close");
    if (code !== 0) failed = true;
  }
}
