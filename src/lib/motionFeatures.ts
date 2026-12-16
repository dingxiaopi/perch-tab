// 动画特性（含 layout / layoutId 所需的测量引擎）单独成块，首屏之后再加载。
// 组件统一用 `m`（经 `m as motion` 别名），由 main.tsx 的 LazyMotion 注入特性。
export { domMax as default } from 'motion/react';
