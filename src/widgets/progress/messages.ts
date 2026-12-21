import { widgetMessages } from '../define';

export const t = widgetMessages({
  zh: {
    name: '时间进度',
    desc: '今天、本周、本月、今年过去了多少',
    today: '今天',
    week: '本周',
    month: '本月',
    left: '还剩 {h} 小时 {m} 分',
    dayOf: '第 {n} / {total} 天',
  },
  en: {
    name: 'Time progress',
    desc: 'How much of today, this week, month and year has passed',
    today: 'Today',
    week: 'Week',
    month: 'Month',
    left: '{h} h {m} min left',
    dayOf: 'Day {n} of {total}',
  },
});
