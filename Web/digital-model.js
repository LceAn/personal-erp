import {renewalBook,renewalWindow} from './renewal-match.js?v=20270101.12';
import {memberTerms} from './member-terms.js?v=20270101.12';
import { financeDay, addFinanceDays, membershipOccurrence } from './recurrence.js?v=20270101.12';
export function membershipMonthlyCost(item) {
  const price = Math.max(0, Number(item?.price || 0));
  const term=item?.purchaseTerm;
  if(term?.count>0)return term.unit==='day'?price*30/term.count:price/term.count;
  return item?.billingCycle === "yearly" ? price / 12 : price;
}



const nameKey = value => String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.title.localeCompare(b.title, 'zh-CN');

function uniquePairs(members, assets, keyForMember, keyForAsset) {
  function index(rows, keyFor) {
    const result = new Map();
    for (const row of rows) {
      const key = keyFor(row);
      if (!key) continue;
      if (!result.has(key)) result.set(key, []);
      result.get(key).push(row);
    }
    return result;
  }
  const memberIndex = index(members, keyForMember);
  const assetIndex = index(assets, keyForAsset);
  const pairs = [];
  for (const [key, members] of memberIndex) {
    const assets = assetIndex.get(key);
    if (members.length === 1 && assets?.length === 1) pairs.push([members[0], assets[0]]);
  }
  return pairs;
}

export function pairedDigitalSubscriptions(members = [], digitalAssets = []) {
  const assets = digitalAssets.filter(a => a.billing === 'subscription');
  const matches = new Map(uniquePairs(members, assets, m => m.id, a => a.membershipID));
  const taken = new Set(matches.values());
  const availableMembers = () => members.filter(m => !matches.has(m));
  const availableAssets = () => assets.filter(a => !taken.has(a) && !a.membershipID);
  for (const [member,asset] of uniquePairs(availableMembers(),availableAssets(),m => m.purchaseGroupKey,a => a.purchaseGroupKey)) {
    matches.set(member,asset);
    taken.add(asset);
  }
  // An imported purchase key is authoritative. For older records require a unique
  // service name on each side and corroborating terms before sharing a row.
  const candidates = uniquePairs(availableMembers(), availableAssets(),
    m => nameKey(m.name), a => nameKey(a.title));
  for (const [m, a] of candidates) {
    if (m.purchaseGroupKey && a.purchaseGroupKey) continue;
    if (!['monthly','yearly'].includes(a.renewCycle) || a.renewCycle !== m.billingCycle ||
        m.price == null || a.renewPrice == null || Number(m.price) !== Number(a.renewPrice)) continue;
    matches.set(m, a);
    taken.add(a);
  }
  return matches;
}

function subscriptionRows(members, assets, today, book) {
  const matches = pairedDigitalSubscriptions(members,assets);
  const taken = new Set(matches.values());
  const rows = members.map(member => {
    const asset = matches.get(member);
    const explicitTerms=Boolean(member.entitlements?.length);
    const anchor = financeDay(member.nextBillingDate || (!explicitTerms ? member.renewalDate : '') || '');
    let date = anchor || (!explicitTerms ? asset?.expiresAt || '' : '');
    const billing=book.get(member.id),window=renewalWindow(billing,today);
    if(window&&member.status==='active')date=window.next;
    else if (member.status === 'active' && member.autoRenew && anchor && anchor < today && ['monthly','yearly'].includes(member.billingCycle)) {
      const [year,month] = today.split('-').map(Number);
      const yearMonth = member.billingCycle === 'yearly' ? year+'-'+anchor.slice(5,7) : today.slice(0,7);
      const nextMonth = member.billingCycle === 'yearly' ? (year+1)+'-'+anchor.slice(5,7) : new Date(Date.UTC(year,month,1)).toISOString().slice(0,7);
      const current = membershipOccurrence(member,yearMonth);
      date = current >= today ? current : membershipOccurrence(member,nextMonth);
    }
    const terms=memberTerms(member,asset),last=terms.at(-1)?.end;
    const valid=explicitTerms?last>=today:!member.purchaseCoverage||!date||date>=today;
    return {member, asset,terms, billing,window, title:member.name, active:member.status === 'active' && valid,
      purchaseTerm:member.purchaseTerm,
      price:member.price, cycle:member.billingCycle, date,
      dateLabel:anchor && date !== anchor ? '预计续费' : member.nextBillingDate ? '下次续费' : '有效期至'};
  });
  for (const asset of assets) {
    if (taken.has(asset)) continue;
    const active = asset.status === 'active' && (!asset.expiresAt || asset.expiresAt >= today);
    rows.push({asset, terms:memberTerms(null,asset),title:asset.title, active, price:asset.renewPrice, cycle:asset.renewCycle,
      date:asset.expiresAt || '', dateLabel:'有效期至'});
  }
  return rows.sort((a,b) => Number(b.active) - Number(a.active) || byDate(a,b));
}

export function digitalSnapshot(state, today = financeDay()) {
  const assets = state.digitalAssets || [];
  const subscriptions = subscriptionRows(state.memberships || [], assets.filter(a => a.billing === 'subscription'), today, renewalBook(state));
  const rights = assets.filter(a => a.billing !== 'subscription').slice()
    .sort((a,b) => String(b.purchasedAt || '').localeCompare(String(a.purchasedAt || '')) || a.title.localeCompare(b.title, 'zh-CN'));
  const held = rights.filter(a => !['expired','transferred'].includes(a.status) && (!a.expiresAt || a.expiresAt >= today));
  const balance = held.filter(a => a.billing === 'prepaid').reduce((sum,a) => sum + Number(a.balance || 0), 0);
  const valuation = held.filter(a => a.billing !== 'prepaid').reduce((sum,a) => sum + Number(a.marketValue || 0), 0);
  const recurring = subscriptions.filter(s => s.active && ['monthly','yearly'].includes(s.cycle));
  const monthly = recurring.reduce((sum,s) => sum + membershipMonthlyCost({price:s.price,billingCycle:s.cycle,purchaseTerm:s.purchaseTerm}), 0);
  const through = addFinanceDays(today, 30);
  const inWindow = date => date && date >= today && date <= through;
  const due = [], schedule = [];
  for (const sub of subscriptions) {
    const dates = [];
    if ((sub.active||sub.window&&sub.member.status==='active') && inWindow(sub.date))
      dates.push(sub.window?.reviewDays.includes(sub.date)?{...sub,dateLabel:'扣费待核对'}:sub);
    if(sub.member?.renewalDate&&sub.member.status==='active'&&!sub.member.entitlements?.length&&sub.member.nextBillingDate){
      const ends=financeDay(sub.member.renewalDate);
      if(inWindow(ends)&&ends!==sub.date&&ends!==sub.asset?.expiresAt)
        dates.push({member:sub.member,title:sub.title,date:ends,dateLabel:'权益到期'});
    }
    if (sub.member && sub.asset?.status === 'active' && inWindow(sub.asset.expiresAt) &&
        !sub.member.entitlements?.some(term => term.end === sub.asset.expiresAt)) {
      dates.push({title:sub.title,date:sub.asset.expiresAt,dateLabel:'授权到期'});
    }
    for(const term of sub.member?.entitlements||[]){
      if(inWindow(term.end)&&sub.member.status==='active')dates.push({title:sub.title+' · '+term.name,date:term.end,time:term.time,dateLabel:'权益到期'});
    }
    if (dates.length) {
      due.push(dates.sort(byDate)[0]);
      schedule.push(...dates);
    }
  }
  for (const right of held) {
    if (inWindow(right.expiresAt)) {
      const expiry={title:right.title,date:right.expiresAt,dateLabel:'授权到期'};
      due.push(expiry);
      schedule.push(expiry);
    }
  }
  due.sort(byDate);
  schedule.sort(byDate);
  return {subscriptions, rights, balance, valuation, monthly, annual:monthly*12, due, schedule, recurringCount:recurring.length, today};
}
