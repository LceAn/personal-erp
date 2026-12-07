// Business dates are ISO days in Shanghai. Formatting never changes the grid or its keys.
const digits = '零一二三四五六七八九';
export function chineseDay(n) {
  if (n < 10) return digits[n];
  const tens = Math.floor(n / 10);
  return (tens === 1 ? '' : digits[tens]) + '十' + (n % 10 ? digits[n % 10] : '');
}
let lunarFormatter;
try {
  const formatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese-nu-latn', {
    timeZone:'Asia/Shanghai', month:'long', day:'numeric'
  });
  if (formatter.resolvedOptions().calendar === 'chinese') lunarFormatter = formatter;
} catch { /* A Gregorian-only browser can still use both Gregorian formats. */ }
export const supportsLunar = Boolean(lunarFormatter);

export function calendarDateLabel(day, style = 'digits', showLunar = false) {
  const number = Number(day.slice(8,10));
  const primary = style === 'chinese' ? chineseDay(number) : String(number);
  if ((!showLunar && style !== 'lunar') || !lunarFormatter) return {primary,secondary:'',spoken:''};
  const parts = lunarFormatter.formatToParts(new Date(day+'T04:00:00Z'));
  const month = parts.find(p => p.type === 'month')?.value;
  const n = Number(parts.find(p => p.type === 'day')?.value);
  if (!month || n < 1 || n > 30 || !Number.isInteger(n)) return {primary,secondary:'',spoken:''};
  const date = n <= 10 ? '初'+chineseDay(n) : n < 20 ? chineseDay(n) :
    n === 20 ? '二十' : n < 30 ? '廿'+digits[n%10] : '三十';
  const short = n === 1 ? month : date;
  return {primary:style==='lunar'?short:primary, secondary:style==='lunar'?number+'日':short,
    spoken:'农历'+month+date};
}
