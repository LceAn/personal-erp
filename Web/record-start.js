import {uiIcon} from './icons.js?v=20261231.6';

// 只有操作和可记录的内容，不向空账本填入示范数值。
const symbols = {
  recurring:['repeat','计划日期','实际金额','暂缓与恢复'],
  receipts:['file','实付明细','退款核对','补关联'],
  books:['book','阅读进度','读书笔记','年度回顾'],
  dusk:['target','目标日期','预计花费','实现记录'],
  cover:['shield','家庭保障','缴费日程','保单到期'],
  invest:['trend','持仓市值','浮动盈亏','币种分布'],
  docs:['badge','有效期','凭证附件','批量导出'],
  health:['health','年度自费','报销金额','机构记录'],
  meds:['pill','库存数量','有效期','用药人'],
  loan:['home','剩余本金','还款计划','利率变化'],
  pet:['paw','成长日期','费用分类','开销明细'],
  gift:['heart','年度汇总','捐赠机构','票据核对'],
  sim:['chip','套餐归属','账单周期','续费日'],
  components:['chip','元器件与库存','项目物料清单','待购与补货'],
  hobbies:['compass','活动记录','场馆卡券','装备与开销'],
  perks:['ticket','剩余次数','有效期','核销记录'],
  inventory:['box','持有清单','日均成本','保修与盘点'],
  accounts:['wallet','日常账户','受限资产','还款账户'],
  garage:['router','网络区域','设备关系','连接方式'],
  film:['film','观看日期','个人评分','购票记录'],
  game:['game','平台收藏','购买记录','游戏内购'],
  habit:['sparkles','练习记录','次卡核销','装备投入'],
  debit:['bank','账本余额','卡片资料','月度流水'],
  virtual:['wallet','可用余额','充值转账','月度流水'],
  meal:['meal','餐费余额','押金','充值与消费'],
};

function sketch(icon){
  return `<div class="rd-sketch" aria-hidden="true">
    <svg viewBox="0 0 260 178" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="127" cy="152" rx="107" ry="11" fill="currentColor" opacity=".07" stroke="none"/>
      <g transform="rotate(13 141 96)" fill="var(--surface-soft)"><rect x="86" y="37" width="96" height="113" rx="12"/><rect x="89" y="32" width="96" height="113" rx="12" fill="var(--surface)"/><path d="M110 50h54m-40 10h40"/></g>
      <g transform="rotate(-11 115 95)"><rect x="66" y="28" width="96" height="119" rx="12" fill="var(--rd-edge)"/><rect x="70" y="24" width="96" height="119" rx="12" fill="var(--surface)"/>
      <path d="M85 25v117M76 50h12m-12 12h12m-12 44h12m-12 12h12"/><path d="M105 25h14v21l-7-5-7 5Z" fill="var(--gilt)"/>
      <circle cx="125" cy="84" r="28" fill="var(--rd-glow)" stroke="none"/>
      ${uiIcon(icon).replace('<svg class="ui-icon" ', '<svg x="107" y="66" width="36" height="36" ')}
      <path d="M111 124h26" opacity=".52"/>
      </g>
      <g stroke="var(--primary)"><path d="M35 57q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10ZM208 28v14m-7-7h14M47 117l-7 7m10 1-1 6"/><circle cx="220" cy="104" r="4"/></g>
    </svg>
  </div>`;
}

export function recordIntro(tone,title,note){
  const [symbol,...tags]=symbols[tone]||['file'];
  return `<div class="rd-intro"><div><h2>${title}</h2><p>${note}</p>
    <ul>${tags.map(t=>`<li>${t}</li>`).join('')}</ul></div>${sketch(symbol)}
  </div>`;
}
