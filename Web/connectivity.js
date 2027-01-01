import { uiIcon } from './icons.js?v=20270101.12';

const flows=[
  ['server','账本存储','登录后，账本由你访问的服务实例保存。JSON 文件或 MySQL 取决于部署设置，同一服务上的同一账户可在多设备访问。','数据与备份','#settings?tab=data'],
  ['device','断网与恢复','支持离线缓存的浏览器可以打开已缓存的界面。有本机副本时可继续记录，恢复连接后可在同步状态中检查待上传项目。','排查同步问题','#about?tab=manual&doc=operations-troubleshooting'],
  ['archive','备份与迁移','可以导出 JSON 备份。部署方可另外安排服务器备份。换机或迁移前，可对照手册检查备份和恢复结果。','阅读备份手册','#about?tab=manual&doc=operations-backup-restore'],
];
const connections=[
  ['地图与内容','旅行底图、影视资料和游戏库可能请求对应服务。','定位、使用地图或选择内容同步时，按功能和配置访问。'],
  ['汇率','汇率刷新会访问汇率数据源。','以本次刷新成功返回的数据为准，可在设置中核对。'],
  ['模型和助手','可连接本地模型，或使用已配置的云端模型。','调用云端模型时，请求内容可能包含对话以及相关账本摘要。'],
  ['机器人与提醒','配置聊天机器人或通知渠道后，提醒和回执会发往相应服务。','定时任务也可能发送到已启用的渠道。'],
];

export function connectivityHTML(){
  return `<section class="ab-section"><div class="ab-section-head"><h2>数据存放与恢复</h2></div><div class="ab-flow-grid">
    ${flows.map(([icon,title,description,label,url])=>`<article class="ab-flow ab-card"><span class="ab-glyph">${uiIcon(icon)}</span><h3>${title}</h3><p>${description}</p><a href="${url}">${label} ${uiIcon('chevron')}</a></article>`).join('')}
  </div></section>
  <section class="ab-card ab-connections"><div class="ab-section-head"><h2>哪些场景会连接其他服务</h2><a href="#settings?tab=integrations">连接设置 ${uiIcon('chevron')}</a></div>
    <div>${connections.map(([name,purpose,condition])=>`<article><h3>${name}</h3><div><p>${purpose}</p><small>${condition}</small></div></article>`).join('')}</div>
  </section>`;
}
