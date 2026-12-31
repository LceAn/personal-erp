// 默认排序、目录下拉框与导出共用同一组值。业务比较器留在 record-tools。
const costs={default:'最近优先',amount:'金额从高到低'};
export const RECORD_ORDERS={
  insurance:{default:'缴费日优先',coverage:'保额从高到低',expires:'到期日优先'},
  investments:{default:'市值从高到低',old:'最早估值优先',name:'名称顺序'},
  loans:{default:'登记顺序',start:'放款日优先',rate:'合同利率从高到低'},
  medications:{default:'优先待处理',expiry:'有效期优先',name:'名称顺序'},
  health:{default:'最近优先',self:'自费从高到低',covered:'报销从高到低'},
  pets:costs,vehicles:costs,donations:costs,
  visions:{default:'按目标日期',priority:'按优先级',cost:'按参考预算',name:'名称顺序'},
};
