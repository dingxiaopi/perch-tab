import { createContext, useContext } from 'react';

export const PageActiveContext = createContext(true);

/** 组件所在分组是否为当前显示的分组（不在当前页时可以暂停动画） */
export const usePageActive = () => useContext(PageActiveContext);
