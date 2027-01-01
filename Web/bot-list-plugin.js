import {createPluginCenter} from './plugin-center.js?v=20270101.12';

import {recordIntro} from './record-start.js?v=20270101.12';

export function createBotListPlugin({root, settings, ready, onChange, confirmAction, ...services}) {
  let admin = false, enabled = false, readOnly = false, session = null, connection = '';
  const center = createPluginCenter({settings,confirmAction,...services,changed(bot, reveal) {
    const reload = enabled !== !!bot?.enabled || connection !== bot?.connection;
    enabled = !!bot?.enabled;
    connection = bot?.connection;
    if (reload) unmount();
    onChange(reveal);
    if (reload && ready()) mount();
  }});
  function unmount() {
    session?.abort();
    session = null;
    if (root.childNodes.length) root.replaceChildren();
  }
  function syncUser(user) {
    if (!center.syncUser(user)) return false;
    unmount();
    admin=user?.role==='admin';
    enabled = admin && !!user.botListEnabled;
    connection = '';
    readOnly = user?.sharedRole === 'read';
    return true;
  }

  async function mount() {
    if (!ready() || session) return;
    if (!enabled) {
      root.innerHTML = `<div class="rd-start" data-starter="components">
        ${recordIntro('components','连接元器件库存',admin
          ? '通过 BOT_list 查看器件、项目缺料和出入库记录。库存单独统计，停用插件后保留原有数据。'
          : '元器件库存由管理员连接和管理。个人物品、设备和购入成本可在实物资产中查看。')}
        <div class="bl-start-actions">
          ${admin?'<a class="primary-button" href="#settings?tab=integrations&amp;section=plugins">'+(readOnly?'查看插件配置':'配置并测试连接')+'</a>':''}
          <a class="secondary-button" href="#assets?tab=possessions">查看实物资产</a>
        </div></div>`;
      return;
    }
    const {signal} = session = new AbortController();
    root.textContent = '正在载入元器件库存…';
    try {
      const {mountBotList} = await import('./bot-list.js?v=20270101.12');
      if (signal.aborted || !ready()) return;
      if (!document.getElementById('bot-list-style')) {
        const link = document.createElement('link');
        link.id = 'bot-list-style';
        link.rel = 'stylesheet';
        link.href = new URL('./bot-list.css?v=20270101.12', import.meta.url).href;
        document.head.append(link);
      }
      mountBotList({root, signal, readOnly, ...services});
    } catch {
      if (signal.aborted) return;
      unmount();
      root.innerHTML = '<p role="alert">插件加载失败，请检查网络。</p><button class="secondary-button">重新加载</button>';
      root.querySelector('button').addEventListener('click', mount, {once:true});
    }
  }

  return {get enabled() { return enabled; }, syncUser, mount, unmount, renderShortcuts:center.renderShortcuts};
}
