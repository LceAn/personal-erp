import { financeDay, addFinanceDays } from './recurrence.js?v=20270101.12';

export const HOBBY_PROFILES = {
  swim: { label: '游泳', activity: '游泳', place: '游泳馆', fields: [
    { key: 'venue', label: '游泳馆', placeholder: '场馆或泳池名称' },
    { key: 'style', label: '泳姿', options: ['自由泳', '蛙泳', '仰泳', '蝶泳', '混合泳姿', '其他'] },
    { key: 'distance', label: '距离', unit: '米', max: 100000 },
    { key: 'minutes', label: '时长', unit: '分钟', max: 1440 },
  ] },
  cycle: { label: '骑行', activity: '骑行', place: '服务商', fields: [
    { key: 'route', label: '路线', placeholder: '例如滨江往返' },
    { key: 'distance', label: '里程', unit: '公里', max: 2000, step: 0.1 },
    { key: 'minutes', label: '时长', unit: '分钟', max: 1440 },
  ] },
  photo: { label: '摄影', activity: '拍摄', place: '工作室或机构', fields: [
    { key: 'subject', label: '拍摄主题', placeholder: '例如城市夜景' },
    { key: 'venue', label: '拍摄地点' },
    { key: 'count', label: '成片数', unit: '张', max: 100000 },
  ] },
  music: { label: '音乐与乐器', activity: '练习', place: '琴行或教室', fields: [
    { key: 'instrument', label: '乐器' },
    { key: 'piece', label: '练习曲目或内容' },
    { key: 'minutes', label: '时长', unit: '分钟', max: 1440 },
  ] },
  hike: { label: '徒步与登山', activity: '徒步', place: '俱乐部', fields: [
    { key: 'route', label: '徒步路线' },
    { key: 'distance', label: '里程', unit: '公里', max: 2000, step: 0.1 },
    { key: 'ascent', label: '累计爬升', unit: '米', max: 30000 },
    { key: 'minutes', label: '时长', unit: '分钟', max: 43200 },
  ] },
  camp: { label: '露营', activity: '露营', place: '营地', fields: [
    { key: 'venue', label: '露营地点' },
    { key: 'nights', label: '过夜天数', unit: '晚', max: 365 },
    { key: 'subject', label: '营地与装备体验' },
  ] },
  radio: { label: '无线电', activity: '通联', place: '无线电俱乐部', fields: [
    { key: 'subject', label: '呼号与频段' },
    { key: 'venue', label: '通联地点' },
    { key: 'distance', label: '通联距离', unit: '公里', max: 50000, step: 0.1 },
  ] },
  training: { label: '健身与球类', activity: '训练', place: '训练场馆', fields: [
    { key: 'subject', label: '训练内容' },
    { key: 'venue', label: '场馆' },
    { key: 'minutes', label: '时长', unit: '分钟', max: 1440 },
  ] },
  generic: { label: '通用', activity: '活动', place: '场馆或服务商', fields: [
    { key: 'subject', label: '活动内容' },
    { key: 'venue', label: '地点' },
    { key: 'minutes', label: '时长', unit: '分钟', max: 1440 },
  ] },
};

export const HOBBY_CARD_TYPES = { count: '次卡', monthly: '月卡', quarterly: '季卡', yearly: '年卡', dated: '自定义有效期' };
const durations = { monthly: 1, quarterly: 3, yearly: 12 };

export function hobbyProfileID(hobby) {
  if (Object.hasOwn(HOBBY_PROFILES, hobby.profileType)) return hobby.profileType;
  const text = `${hobby.name || ''} ${hobby.category || ''}`;
  if (/无线电|对讲机|手台/.test(text)) return 'radio';
  if (/露营|野营/.test(text)) return 'camp';
  if (/登山|徒步/.test(text)) return 'hike';
  if (/泳/.test(text)) return 'swim';
  if (/骑行|自行车/.test(text)) return 'cycle';
  if (/摄影|相机|拍照|摄像/.test(text)) return 'photo';
  if (/音乐|琴|唱歌|声乐|鼓|乐器/.test(text)) return 'music';
  if (/健身|跑步|球|瑜伽|力量/.test(text)) return 'training';
  return 'generic';
}

const calendarDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value)
  && value >= '1900-01-01' && value <= '9998-12-31'
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

export function suggestedHobbyCardEnd(start, kind) {
  if (!calendarDay(start) || !durations[kind]) return '';
  const [year, month, day] = start.split('-').map(Number);
  const targetLast = new Date(Date.UTC(year, month - 1 + durations[kind] + 1, 0));
  if (day > targetLast.getUTCDate()) return targetLast.toISOString().slice(0, 10);
  return addFinanceDays(new Date(Date.UTC(year, month - 1 + durations[kind], day)).toISOString().slice(0, 10), -1);
}

export function hobbyAccessCards(hobby) {
  return [...(hobby.passes || []).map((row) => ({ ...row, kind: 'count' })), ...(hobby.accessCards || [])];
}

export function hobbyCardStatus(card, day = financeDay()) {
  const count = card.kind === 'count';
  const left = count ? Math.max(0, Number(card.total || 0) - Number(card.used || 0)) : null;
  const start = financeDay((count ? card.startsAt || card.purchasedAt : card.startsAt) || '');
  const end = financeDay(card.expiresAt || '');
  if (end && end < day) return { label: '已到期', tone: 'closed', left };
  if (count && left === 0) return { label: '已用完', tone: 'closed', left };
  if (start && start > day) return { label: '待生效', tone: 'pending', left };
  const days = end ? Math.round((Date.parse(end) - Date.parse(day)) / 86400000) : Infinity;
  if (days <= 7) return { label: days ? `${days} 天后到期` : '今天到期', tone: 'soon', left };
  return { label: '有效', tone: 'active', left };
}

export function updateHobbyProfile(state, input, id, fail, today = financeDay()) {
  const hobby = state.hobbies.find((row) => row.id === input.hobbyID);
  if (!hobby) fail('找不到这个兴趣项目');
  const isCard = input.recordType === 'hobbyCard';
  const field = isCard ? (input.kind === 'count' ? 'passes' : 'accessCards') : 'activities';
  const records = hobby[field] || [];
  const existing = records.find((row) => row.id === id);
  if (!input.edit && existing && !input.remove) return hobby;
  if (input.edit && !existing && !input.remove) fail('记录已移除，请刷新后重试');
  let update;
  if (input.remove) {
    if (!existing) return hobby;
    if (field === 'passes' && state.hobbyPassUses?.some((row) => row.passID === id && row.hobbyID === hobby.id)) {
      fail('已有核销记录的次卡需保留，可修改有效期');
    }
  } else if (isCard) {
    if (!Object.hasOwn(HOBBY_CARD_TYPES, input.kind)) fail('请选择有效的卡券类型');
    const { kind } = input;
    const name = String(input.name || '').trim().slice(0, 60);
    if (!name) fail('请填写卡券名称');
    const start = String(input.startsAt || '');
    const end = String(input.expiresAt || suggestedHobbyCardEnd(start, kind));
    const purchased = String(input.purchasedAt || '');
    if (start && !calendarDay(start) || purchased && !calendarDay(purchased) || end && !calendarDay(end)) fail('请填写有效的日期');
    if (kind !== 'count' && (!start || !end)) fail('请填写生效日期和到期日期');
    if (start && end && end < start || kind === 'count' && !start && purchased && end && end < purchased) fail('到期日不能早于生效日期');
    const price = input.price === '' || input.price == null ? null : Number(input.price);
    if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1e9)) fail('请填写有效的购卡金额');
    update = { id, name, venue: String(input.venue || '').trim().slice(0, 80), purchasedAt: purchased,
      startsAt: start, expiresAt: end, price: price === null ? null : Math.round(price * 100) / 100,
      note: String(input.note || '').trim().slice(0, 500) };
    if (kind === 'count') {
      const total = Number(input.total), used = Number(input.used || 0);
      if (!Number.isInteger(total) || total < 1 || total > 100000
        || !Number.isInteger(used) || used < 0 || used > total) fail('已用次数必须在 0 到总次数之间');
      const confirmedUses = (state.hobbyPassUses || []).filter((row) => row.hobbyID === hobby.id && row.passID === id)
        .reduce((sum, row) => sum + Number(row.count || 0), 0);
      if (used < confirmedUses) fail(`已用次数不能少于已登记的 ${confirmedUses} 次核销`);
      if (existing && Number(existing.used || 0) !== Number(input.expectedUsed)) fail('次卡刚有新的核销，请重新打开后再修改');
      Object.assign(update, { total, used });
    } else {
      update.kind = kind;
    }
  } else {
    if (!existing && hobby.status !== 'active') fail('请先恢复这个兴趣，再记录活动');
    const date = String(input.date || '');
    if (!calendarDay(date) || date > today) fail('请选择今天或更早的活动日期');
    const profile = existing?.profile || hobbyProfileID(hobby);
    const fields = {};
    for (const field of HOBBY_PROFILES[profile].fields) {
      const value = String(input.fields?.[field.key] ?? '').trim();
      if (!value) continue;
      if (field.max) {
        const number = Number(value);
        if (!Number.isFinite(number) || number < 0 || number > field.max ||
          Math.abs(number / (field.step || 1) - Math.round(number / (field.step || 1))) > 1e-8) fail(`请检查${field.label}`);
        fields[field.key] = number;
      } else {
        if (field.options && !field.options.includes(value)) fail(`请选择有效的${field.label}`);
        fields[field.key] = value.slice(0, 120);
      }
    }
    update = { id, date, profile, fields, note: String(input.note || '').trim().slice(0, 500) };
  }
  const entries = input.remove ? records.filter((row) => row !== existing)
    : existing ? records.map((row) => row === existing ? update : row) : [...records, update];
  const result = { ...hobby, [field]: entries };
  if (!isCard && (input.remove || !existing)) {
    result.completedSessions = Math.max(0, Number(hobby.completedSessions || 0) + (input.remove ? -1 : 1));
  }
  return result;
}
