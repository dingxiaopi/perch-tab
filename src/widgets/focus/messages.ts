import { widgetMessages } from '../define';

export const t = widgetMessages({
  zh: {
    name: '专注统计',
    desc: '用热力图回顾番茄钟的专注时间和连续天数',
    today: '今日',
    week: '本周',
    streak: '连续',
    days: '{n} 天',
    best: '最长连续',
    active: '近 30 天专注',
    total: '近一年累计',
    empty: '完成一次番茄钟专注后，这里会开始记录',
    start: '打开番茄钟',
    hint: '统计完整结束的番茄钟专注，保留最近一年，只存在本机。',
  },
  en: {
    name: 'Focus stats',
    desc: 'Look back on Pomodoro focus time and streaks in a heat map',
    today: 'Today',
    week: 'This week',
    streak: 'Streak',
    days: '{n} d',
    best: 'Best streak',
    active: 'Active, last 30 days',
    total: 'Past year',
    empty: 'Finish a Pomodoro focus session to start your record',
    start: 'Open Pomodoro',
    hint: 'Counts completed Pomodoro focus sessions from the past year. Stays on this device.',
  },
});
