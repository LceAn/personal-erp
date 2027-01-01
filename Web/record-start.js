import {starterArt} from './record-art.js?v=20270101.12';

// 只有操作和可记录的内容，不向空账本填入示范数值。
const captions = {
  recurring:['计划日期','实际金额','暂缓与恢复'],
  receipts:['实付明细','退款核对','补关联'],
  books:['阅读进度','读书笔记','年度回顾'],
  dusk:['目标日期','预计花费','实现记录'],
  cover:['家庭保障','缴费日程','保单到期'],
  invest:['持仓市值','浮动盈亏','币种分布'],
  docs:['有效期','凭证附件','批量导出'],
  health:['年度自费','报销金额','机构记录'],
  meds:['库存数量','有效期','用药人'],
  loan:['剩余本金','还款计划','利率变化'],
  pet:['成长日期','费用分类','开销明细'],
  gift:['年度汇总','捐赠机构','票据核对'],
  sim:['套餐归属','账单周期','续费日'],
  components:['元器件与库存','项目物料清单','待购与补货'],
  hobbies:['活动记录','场馆卡券','装备与开销'],
  perks:['剩余次数','有效期','核销记录'],
  inventory:['持有清单','日均成本','保修与盘点'],
  accounts:['日常账户','受限资产','还款账户'],
  garage:['网络区域','设备关系','连接方式'],
  film:['观看日期','个人评分','购票记录'],
  game:['平台收藏','购买记录','游戏内购'],
  habit:['练习记录','次卡核销','装备投入'],
  debit:['账本余额','卡片资料','月度流水'],
  virtual:['可用余额','充值转账','月度流水'],
  meal:['餐费余额','押金','充值与消费'],
};

export function recordIntro(tone,title,note){
  const tags=captions[tone]||[];
  return `<div class="rd-intro"><div><h2>${title}</h2><p>${note}</p>
    <ul>${tags.map(t=>`<li>${t}</li>`).join('')}</ul></div>${starterArt(tone)}
  </div>`;
}
