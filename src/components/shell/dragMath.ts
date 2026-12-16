/** 拖拽引擎里的几何判定（纯函数，便于测试）。 */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

/** 合并区占目标图标宽高的比例：大文件夹更容易投进去 */
export function mergeZone(targetIsBigFolder: boolean): number {
  return targetIsBigFolder ? 0.42 : 0.3;
}

/** 指针是否落在目标图标的「合并区」（中心区域） */
export function inMergeZone(box: Rect, x: number, y: number, zone: number): boolean {
  return (
    Math.abs(x - (box.left + box.width / 2)) < box.width * zone &&
    Math.abs(y - (box.top + box.height / 2)) < box.height * zone
  );
}

export interface LastSwap {
  id: string;
  x: number;
  y: number;
  t: number;
}

/** 同一目标需要移动这么远才允许再次交换 */
export const SWAP_REARM_DISTANCE = 24;
/** 换了目标后，距上次交换至少间隔这么久 */
export const SWAP_COOLDOWN = 120;

/**
 * 是否允许与 targetId 交换位置。
 * 让位动画进行时，刚让开的图标会从指针下方经过——如果立即再换，就会来回抖动。
 */
export function swapSettled(
  last: LastSwap | undefined,
  targetId: string,
  x: number,
  y: number,
  now: number,
): boolean {
  if (!last) return true;
  if (last.id === targetId) return Math.hypot(x - last.x, y - last.y) > SWAP_REARM_DISTANCE;
  return now - last.t > SWAP_COOLDOWN;
}

/** 指针是否位于网格最后一个图标「之后」（下方，或同一行右侧）→ 移到末尾 */
export function afterLastTile(last: Rect, x: number, y: number): boolean {
  return y > last.bottom || (y > last.top && x > last.right);
}
