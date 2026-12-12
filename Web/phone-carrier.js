// 仅对已识别的中国大陆号段提供运营商线索，用户登记的运营商优先。
const CN_MOBILE = ['134','135','136','137','138','139','147','148','150','151','152','157','158','159','172','178','182','183','184','187','188','195','197','198'];
const CN_UNICOM = ['130','131','132','145','155','156','166','167','171','175','176','185','186','196'];
const CN_TELECOM = ['133','149','153','173','177','180','181','189','190','191','193','199'];
const CN_BROADNET = ['192'];

const byPrefix = (list, prefix) => list.includes(prefix);

/** 从号码里取出去掉国家码的 11 位本地号。 */
function localDigits(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('0086')) return digits.slice(4);
  if (digits.startsWith('86') && digits.length > 11) return digits.slice(2);
  return digits;
}

/** 返回运营商名（中文），判不出返回空字符串。 */
export function inferCarrier(raw, country='') {
  const text=String(raw||'').normalize('NFKC').trim();
  const digits=text.replace(/\D/g,'');
  const explicitChina=/^(?:0086|86)1\d{10}$/.test(digits);
  if(!explicitChina){
    if(/^(?:\+|00)/.test(text))return '';
    if(country&&!['中国','中国大陆','大陆','中国内地','CN','China','国家或地区待补'].includes(country))return '';
  }
  const local = localDigits(text);
  if (local.length !== 11 || !local.startsWith('1')) return '';
  const prefix = local.slice(0, 3);
  if (byPrefix(CN_MOBILE, prefix)) return '中国移动';
  if (byPrefix(CN_UNICOM, prefix)) return '中国联通';
  if (byPrefix(CN_TELECOM, prefix)) return '中国电信';
  if (byPrefix(CN_BROADNET, prefix)) return '中国广电';
  return '';
}

/** 号码所属的协作套餐（同一套餐的几张卡共享一个月费）。 */
export function planKey(row) {
  const group = String(row.planGroup || '').trim();
  return group || '';
}
