// Product identity and runtime version have one owner across all web surfaces.
//
// 版本号规范（语义化）：
//   version  MAJOR.MINOR.PATCH —— 给人看的对外版本
//            MAJOR 破坏性变更 / MINOR 新功能 / PATCH 修复
//   build    YYYYMMDD.N —— 每次构建递增，用于 Service Worker 缓存与「检查更新」
// 两者同时出现在侧边栏、关于页与设置页，用户报问题时能直接读到。
export const PRODUCT = Object.freeze({
  name: '家底册',
  description: '个人与家庭财务',
  version: '1.6.0',
  build: '20270101.12',
  releasedAt: '2027-01-01',
  // 对外地址集中在这里：关于页、平台页、错误诊断都从这里取，避免各处手写不一致。
  repo: 'https://github.com/LceAn/personal-erp',
  publicRepo: 'https://github.com/LceAn/personal-erp',
  releases: 'https://github.com/LceAn/personal-erp/releases',
  theme: Object.freeze({light: '#edeef2', dark: '#101115'}),
});

/** 「v1.15.0 · 20261114.2」：页脚、关于页与错误诊断共用 */
export const VERSION_LABEL = `v${PRODUCT.version} · ${PRODUCT.build}`;
