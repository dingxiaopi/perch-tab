import { widgetMessages } from '../define';

export const t = widgetMessages({
  zh: {
    name: '汇率',
    desc: '常用货币参考汇率与换算',
    unavailable: '汇率暂不可用',
    amount: '金额',
    base: '基准货币',
    pick: '显示的货币',
    source: '欧洲央行参考汇率，工作日更新，仅供参考',
  },
  en: {
    name: 'Exchange rates',
    desc: 'Reference rates and a currency converter',
    unavailable: 'Rates unavailable',
    amount: 'Amount',
    base: 'Base currency',
    pick: 'Currencies to show',
    source: 'ECB reference rates, updated on business days. For reference only',
  },
});
