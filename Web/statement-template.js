// File formats are stable across display languages and server jobs. Only
// recognize the explicit CNY template to avoid treating a foreign bank CSV as CNY.
export const tableColumns=Object.freeze({
  date:'交易时间',direction:'收/支',amount:'金额',counterparty:'交易对方',
  payment:'支付方式',type:'分类',note:'备注',transaction:'流水编号'
});
const enColumns=Object.freeze({
  date:'Date',direction:'Direction',amount:'Amount (CNY)',counterparty:'Counterparty',
  payment:'Payment method',type:'Category',note:'Note',transaction:'Transaction ID'
});
const aliases=new Map(Object.keys(tableColumns).map(key=>[enColumns[key].toLowerCase(),tableColumns[key]]));
export const tableTemplate=(lang='zh-CN')=>Object.values(lang==='en'?enColumns:tableColumns).join(',')+'\r\n';
export function statementColumn(value){
  const name=String(value??'').trim().replace(/[（(]元[）)]$/,'');
  return aliases.get(name.toLowerCase())||name;
}
export function tableDirection(value){
  switch(value.toLowerCase()){
    case 'expense':return '支出';
    case 'income':return '收入';
    default:return value;
  }
}
// Keep imported categories compatible with existing rules and reports. Unknown
// categories stay exactly as entered, including custom names in other languages.
const expenses={
  'Dining':'餐饮','Groceries':'生鲜买菜','Essentials':'日用','Shopping':'购物','Clothing':'服饰','Personal care':'美妆个护',
  'Housing':'居住','Utilities':'水电燃气','Phone & internet':'通讯网络','Home & appliances':'家居家电','Cleaning':'家政清洁',
  'Shipping':'快递邮寄','Transport':'交通','Vehicle':'用车','Travel':'旅行','Lodging':'住宿','Entertainment':'娱乐',
  'Fitness':'运动健身','Hobbies':'兴趣爱好','Memberships':'订阅会员','Games':'游戏','Events':'演出展览',
  'Health':'医疗','Education':'教育','Childcare':'育儿','Elder care':'养老','Pets':'宠物','Gifts & occasions':'人情礼赠',
  'Donations':'公益捐赠','Books & stationery':'图书文具','Electronics':'数码','Insurance':'保险','Bank fees':'金融手续费',
  'Taxes':'税费','Services':'生活服务','Office':'办公','Repairs':'维修保养','Documents & fees':'证照办事','Other':'其他'
};
const income={
  'Other income':'其他收入','Salary':'工资','Bonus':'奖金','Freelance':'兼职','Business':'经营',
  'Rent':'租金','Interest':'利息','Investment income':'投资收益','Reimbursement':'报销','Investment':'投资','Other':'其他'
};
const categoryIndex=entries=>new Map(Object.entries(entries).map(([key,category])=>[key.toLowerCase(),category]));
const categories={收入:categoryIndex(income),支出:categoryIndex(expenses)};
export function tableCategory(value,direction){
  return categories[direction]?.get(value.toLowerCase())||value;
}
