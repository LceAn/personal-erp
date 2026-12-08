// Published nationwide holiday blocks and compensatory workdays. These are
// Shanghai calendar dates. Update each year after the official notice is issued.
import {addFinanceDays} from './recurrence.js?v=20261208.12';

const schedules = {
  2022: {
    source: 'https://www.miit.gov.cn/xwdt/szyw/art/2021/art_7b1476be470e4822981e13042894096a.html',
    periods: [
      ['元旦','01-01','01-03'],
      ['春节','01-31','02-06',['01-29','01-30']],
      ['清明节','04-03','04-05',['04-02']],
      ['劳动节','04-30','05-04',['04-24','05-07']],
      ['端午节','06-03','06-05'],
      ['中秋节','09-10','09-12'],
      ['国庆节','10-01','10-07',['10-08','10-09']],
    ],
  },
  2023: {
    source: 'https://app.www.gov.cn/govdata/gov/202212/08/495070/article.html',
    periods: [
      ['元旦','2022-12-31','01-02'],
      ['春节','01-21','01-27',['01-28','01-29']],
      ['清明节','04-05'],
      ['劳动节','04-29','05-03',['04-23','05-06']],
      ['端午节','06-22','06-24',['06-25']],
      ['中秋节、国庆节','09-29','10-06',['10-07','10-08']],
    ],
  },
  2024: {
    source: 'https://big5.www.gov.cn/gate/big5/www.gov.cn/zhengce/zhengceku/202310/content_6911528.htm',
    periods: [
      ['元旦','2023-12-30','01-01'],
      ['春节','02-10','02-17',['02-04','02-18']],
      ['清明节','04-04','04-06',['04-07']],
      ['劳动节','05-01','05-05',['04-28','05-11']],
      ['端午节','06-08','06-10'],
      ['中秋节','09-15','09-17',['09-14']],
      ['国庆节','10-01','10-07',['09-29','10-12']],
    ],
  },
  2025: {
    source: 'https://www.forestry.gov.cn/c/www/szxx/594663.jhtml',
    periods: [
      ['元旦','01-01'],
      ['春节','01-28','02-04',['01-26','02-08']],
      ['清明节','04-04','04-06'],
      ['劳动节','05-01','05-05',['04-27']],
      ['端午节','05-31','06-02'],
      ['国庆节、中秋节','10-01','10-08',['09-28','10-11']],
    ],
  },
  2026: {
    source: 'https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html',
    periods: [
      ['元旦','01-01','01-03',['01-04']],
      ['春节','02-15','02-23',['02-14','02-28']],
      ['清明节','04-04','04-06'],
      ['劳动节','05-01','05-05',['05-09']],
      ['端午节','06-19','06-21'],
      ['中秋节','09-25','09-27'],
      ['国庆节','10-01','10-07',['09-20','10-10']],
    ],
  },
  2027: {
    source: 'https://www.dxh.gov.cn/ZWGK/zc_zwgk/ZFWJ/TZGG/202611/t20261106_2875104.shtml',
    periods: [
      ['元旦','01-01','01-03'],
      ['春节','02-05','02-13',['01-31','02-14']],
      ['清明节','04-03','04-05'],
      ['劳动节','05-01','05-05',['05-08']],
      ['端午节','06-09'],
      ['中秋节','09-15'],
      ['国庆节','10-01','10-07',['09-26','10-09']],
    ],
  },
};

const byDate = new Map();
for (const [year,{source,periods}] of Object.entries(schedules)) {
  const date = value => value.length === 5 ? year + '-' + value : value;
  for (const [name,start,last=start,workDays=[]] of periods) {
    const end = date(last);
    const holiday = Object.freeze({name,kind:'holiday',mark:'休',label:'放假',source});
    for (let day = date(start); day <= end; day = addFinanceDays(day,1)) byDate.set(day,holiday);
    const work = Object.freeze({name,kind:'workday',mark:'班',label:'调休上班',source});
    for (const day of workDays) byDate.set(date(day),work);
  }
}

export const chinaHoliday = day => byDate.get(day);
export const hasChinaHolidaySchedule = year => Object.hasOwn(schedules,year);
const years = Object.keys(schedules);
export const chinaHolidayYears = years[0] + '–' + years.at(-1);
