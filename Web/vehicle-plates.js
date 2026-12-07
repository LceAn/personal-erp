export const VEHICLE_PLATE_STYLES = {
  auto: '自动识别',
  'shanghai-ebike': '上海电动自行车号牌',
  'car-blue': '小型汽车蓝牌',
  'car-green': '小型新能源汽车绿牌',
  plain: '普通展示',
};

const provinces = '京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼';
const carNumber = new RegExp(`^([${provinces}][A-HJ-NP-Z])([A-HJ-NP-Z0-9]{5,6})$`, 'u');
const shanghaiNumber = /^[A-Z]\d{6}$/u;
const electricBikeTitle = /电动自行车|电助力|\be[- ]?bike\b/iu;

export function vehiclePlate(vehicle) {
  const original = String(vehicle?.plate ?? '').trim();
  if (!original) return null;

  const number = original.normalize('NFKC').toUpperCase().replace(/[\s·•・]/gu, '');
  const car = number.match(carNumber);
  const choice = vehicle.plateStyle;
  let style = Object.hasOwn(VEHICLE_PLATE_STYLES, choice) ? choice : 'auto';
  if (style === 'auto') {
    if (shanghaiNumber.test(number) && electricBikeTitle.test(vehicle.title || '')) {
      style = 'shanghai-ebike';
    } else if (car && vehicle.energy !== 'human' && !electricBikeTitle.test(vehicle.title || '')) {
      style = car[2].length === 6 ? 'car-green' : 'car-blue';
    } else {
      style = 'plain';
    }
  }

  const expectedLength = style === 'car-blue' ? 5 : style === 'car-green' ? 6 : 0;
  const parts = car?.[2].length === expectedLength ? [car[1], car[2]] : null;
  const compact = style === 'shanghai-ebike' && shanghaiNumber.test(number);
  return { original, style, number: compact ? number : original, parts, compact };
}
