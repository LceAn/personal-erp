// 快捷键注册表：设置页与全局 keydown 共用同一份定义。
//
// 约定：
// - key 一律小写；修饰键写成 mod+k（macOS 显示 ⌘，其他平台显示 Ctrl）。
// - aliases 是不可改的备用键（例如「记一笔」固定保留 C 与 ⌘N），
//   避免老用户改键后原来的肌肉记忆突然失效。
// - scope 为 logs 的动作只在账本视图生效。
export const SHORTCUTS = [
  {id: "command", label: "命令面板 / 全局搜索", note: "任何位置可用，弹窗内也生效", defaultKey: "mod+k", aliases: ["?"], scope: "global"},
  {id: "new-log", label: "记一笔", note: "保留 C 与 ⌘N 作为备用键", defaultKey: "n", aliases: ["c", "mod+n"], scope: "global"},
  {id: "search-logs", label: "跳到账本搜索", note: "仅在「收支账本」页生效", defaultKey: "/", scope: "logs"},
  {id: "next-row", label: "选中下一条日志", note: "仅在「收支账本」页生效", defaultKey: "j", scope: "logs"},
  {id: "prev-row", label: "选中上一条日志", note: "仅在「收支账本」页生效", defaultKey: "k", scope: "logs"},
  {id: "open-row", label: "打开选中的日志", note: "仅在「收支账本」页生效", defaultKey: "enter", scope: "logs"},
];

export const SHORTCUT_IDS = SHORTCUTS.map((item) => item.id);

const EVENT_KEYS = {
  " ": "space",
  ArrowUp: "arrowup",
  ArrowDown: "arrowdown",
  ArrowLeft: "arrowleft",
  ArrowRight: "arrowright",
  Escape: "escape",
};

/** 把 KeyboardEvent 归一化成注册表里的键名；只有修饰键时返回空串。 */
export function normalizeShortcut(event) {
  const raw = String(event.key || "");
  if (["Shift", "Control", "Alt", "Meta", "CapsLock", "Dead"].includes(raw)) return "";
  // Alt 组合一律不算快捷键：既避免 Alt+N 误触记一笔，也避开 AltGr 输入符号。
  if (event.altKey) return "";
  const key = EVENT_KEYS[raw] || raw.toLowerCase();
  if (!key) return "";
  const mod = event.metaKey || event.ctrlKey;
  return mod ? `mod+${key}` : key;
}

/** 平台相关的显示文本：⌘K / Ctrl+K / N / Enter */
export function formatShortcut(key, platform = globalThis.navigator?.platform || "") {
  if (!key) return "未设置";
  const mac = /mac|iphone|ipad/i.test(platform);
  const parts = key.split("+");
  const named = {enter: "Enter", escape: "Esc", space: "Space", arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→"};
  return parts
    .map((part) => {
      if (part === "mod") return mac ? "⌘" : "Ctrl";
      if (part === "shift") return "⇧";
      if (part === "alt") return mac ? "⌥" : "Alt";
      return named[part] || part.toUpperCase();
    })
    .join(mac ? "" : "+");
}

/** 用户在设置里改过的键；undefined 表示没改过，null 表示停用。 */
export function effectiveShortcut(overrides, id) {
  const item = SHORTCUTS.find((entry) => entry.id === id);
  if (!item) return null;
  if (overrides && Object.hasOwn(overrides, id)) return overrides[id];
  return item.defaultKey;
}

/** 该动作当前是否被这个按键触发（含不可改的备用键）。 */
export function shortcutMatches(overrides, id, key) {
  const current = effectiveShortcut(overrides, id);
  if (!current) return false;
  if (current === key) return true;
  const item = SHORTCUTS.find((entry) => entry.id === id);
  return Boolean(item?.aliases?.includes(key));
}

/** 找出与 key 冲突的其它动作（用于设置页提示，不阻止保存）。 */
export function conflictingShortcut(overrides, id, key) {
  return SHORTCUTS.filter((item) => item.id !== id).find((item) => {
    const current = effectiveShortcut(overrides, item.id);
    return current === key || item.aliases?.includes(key);
  })?.label || "";
}

export function defaultShortcutMap() {
  return Object.fromEntries(SHORTCUTS.map((item) => [item.id, item.defaultKey]));
}
