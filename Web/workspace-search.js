import {toEnglish} from './ui-copy.js?v=20270101.12';
import { LOG_KINDS, internalMovement, logDisplayAmount, formatMoney } from './model.js?v=20270101.12';
import { nativeAmount, paymentAccountLabel, SYSTEM_TAGS, isRecordTag } from './record-options.js?v=20270101.12';
import { financeDay } from './recurrence.js?v=20270101.12';
import { navigationMatches, navigationSearchScore } from './navigation.js?v=20270101.12';
import { phonePlanRows } from './phone-plans.js?v=20270101.12';

const normalize = value => String(value ?? '').normalize('NFKC').trim().toLowerCase();
const joined = parts => parts.filter(Boolean).join(' · ');
const indexes = new WeakMap();
const kinds = new Map(LOG_KINDS.map(row => [row.id, row.title]));
export const visibleTag = tag => Object.hasOwn(SYSTEM_TAGS,tag) ? SYSTEM_TAGS[tag] : isRecordTag(tag) ? tag : '';

export function ledgerSearchRows(state) {
  if (indexes.has(state)) return indexes.get(state);
  const accounts = new Map(state.accounts.map(row => [row.id, paymentAccountLabel(row)]));
  const hobbies = new Map(state.hobbies?.map(row => [row.id, row.name]));
  const trips = new Map(state.trips?.map(row => [row.id, row.title]));
  const rows = new Map();
  for (const log of state.logs) {
    const day = financeDay(log.occurredAt);
    const value = logDisplayAmount(state,log);
    const tags = (log.tags || []).map(visibleTag);
    const names = [...new Set(log.entries.map(line => accounts.get(line.accountID)).filter(Boolean))];
    const type = log.kind === 'commitmentTrigger' ? '周期入账' : kinds.get(log.kind) || '流水';
    const movement=internalMovement(state,log);
    const amount = value == null ? movement?.amount.toFixed(2)||'' : Math.abs(value).toFixed(2);
    const installment=log.cardInstallmentTerms?`${Number(log.cardInstallmentTerms)}期 分期`:'';
    const text = normalize([day, type, log.title, log.category, log.counterparty, log.memo, log.statementMemo,
      hobbies.get(log.hobbyID), trips.get(log.tripID), ...names, ...tags, ...(log.tags || []), amount, installment,
      toEnglish(type),toEnglish(log.category),...names.map(toEnglish),...tags.map(toEnglish)].join(' '));
    rows.set(log.id, {day, value, movement, text, names, type, name:normalize(log.title)});
  }
  indexes.set(state,rows);
  return rows;
}

export function searchWords(query) {
  return normalize(query).split(/\s+/).filter(Boolean);
}

export function recordMatches(row, words) {
  return words.every(word => row.text.includes(word));
}

export function searchProfiles(state) {
  const profiles = [];
  function include(rows, target, hint, icon, describe) {
    for (const row of rows || []) {
      const label = row.name || row.title || row.number;
      if (!label || !row.id) continue;
      const detail = joined(describe(row));
      profiles.push({type:'profile',target,id:row.id,label,hint,icon,detail,keywords:hint+' '+detail});
    }
  }
  include(state.possessions,'possessions','实物资产','box',row => [row.category,row.storageLocation]);
  include(state.memberships,'memberships','订阅会员','ticket',row => [row.provider,row.plan,row.nextBillingDate || row.renewalDate]);
  include(state.digitalAssets,'digital','虚拟资产','cloud',row => [row.platform,row.expiresAt]);
  include(state.benefits,'benefits','生活权益','ticket',row => [row.expiresAt]);
  include(state.commitments,'commitments','周期收支','repeat',row => [row.category]);
  include(state.hobbies,'hobbies','兴趣爱好','heart',row => [row.category]);
  include(state.trips,'travel','旅行','travel',row => [row.destination,row.startDate]);
  include(state.loans,'loans','贷款档案','bank',row => [row.lender]);
  include(state.books,'books','书架','book',row => [row.author]);
  include(state.movies,'movies','影视','film',row => [row.year,row.genre,row.status==='wishlist'?'想看':'']);
  // Never put certificate numbers, private notes or medical details in the global index.
  include(state.documents?.filter(row=>row.title),'documents','证件档案','file',row => [row.eventYear,row.result,row.issuer,row.status==='archived'?'已归档':'']);
  include(state.insurancePolicies,'insurance','保险中心','shield',row=>[row.insurer,row.expiresAt]);
  include(state.pets,'pets','宠物','paw',row=>[row.species,row.breed]);
  include(state.games,'games','游戏库','game',row => [row.platform]);
  include(state.vehicles,'vehicles','车辆','car',row => [row.brand,row.model]);
  include(state.visions,'visions','愿景','target',row => [row.category]);
  include(state.phones,'phones','手机号','phone',row => [row.number,row.carrier,row.country]);
  include(phonePlanRows(state),'phonePlans','手机套餐','chip',row => [row.carrier,row.members.length+' 个号码']);
  for (const device of state.networkDevices || []) {
    const detail = joined([device.location,device.ip]);
    profiles.push({type:'profile',target:'network',id:device.id,label:device.title,hint:'网络设备',icon:'router',
      site:device.location,detail,keywords:'网络设备 '+detail});
  }
  return profiles;
}

// Format only the visible results, even when a query matches thousands of bills.
export function searchWorkspace(state, items, query, scope, limit) {
  const words = searchWords(query);
  const results = [];
  if (scope !== 'log') {
    for (const item of items) {
      if (scope !== 'all' && item.type !== scope) continue;
      if (!words.length && scope === 'all' && !['action','view'].includes(item.type)) continue;
      if (words.length && !navigationMatches(item,query)) continue;
      results.push({item, score:words.length ? navigationSearchScore(item,query) : 0});
    }
  }
  if (scope === 'log' || (scope === 'all' && words.length)) {
    const rows = ledgerSearchRows(state);
    for (const log of state.logs) {
      const row = rows.get(log.id);
      if (!recordMatches(row, words)) continue;
      const score = words.reduce((n,w) => n + (row.name === w ? 150 : row.name.includes(w) ? 80 : 10), 0);
      results.push({log,row,score,time:Date.parse(log.occurredAt)});
    }
  }
  results.sort((a,b) => b.score - a.score || (b.time || 0) - (a.time || 0));
  const matches = results.slice(0,limit).map(({item,log,row}) => {
    if (item) return item;
    return {type:'log',id:log.id,label:log.title,hint:row.type,kind:log.kind,
      detail:joined([row.day,row.names[0] || log.category]),amount:row.movement?nativeAmount(row.movement.amount,row.movement.currency):row.value == null ? '' : formatMoney(row.value)};
  });
  return {matches,count:results.length};
}
