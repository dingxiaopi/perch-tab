/**
 * 三方合并：以上次同步的内容为基准，把两台设备各自的改动合到一起。
 *
 * - 对象按键合并；带 id 的数组（待办、分组、图标、倒数日）按条合并，顺序跟随改动过的一方
 * - 一方删除、另一方没改 → 删除；一方删除、另一方改过 → 保留改过的
 * - 同一个值两边都改了 → 用云端的；调用方可以用 onConflict 另行处理（例如便签正文两份都留）
 */
import { stableStringify } from './syncCodec';

type Obj = Record<string, unknown>;
type Item = Obj & { id: string };
export type OnConflict = (
  path: string[],
  local: unknown,
  remote: unknown,
  base: unknown,
) => unknown;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isList = (v: unknown): v is Item[] =>
  Array.isArray(v) && v.every((x) => isObj(x) && typeof x.id === 'string');
const same = (a: unknown, b: unknown) => a === b || stableStringify(a) === stableStringify(b);

export function merge3(
  base: unknown,
  local: unknown,
  remote: unknown,
  onConflict: OnConflict = (_path, _local, theirs) => theirs,
  path: string[] = [],
): unknown {
  if (same(local, remote) || same(base, local)) return remote;
  if (same(base, remote)) return local;
  // 一方删掉了，另一方改过：留下改过的
  if (local === undefined) return remote;
  if (remote === undefined) return local;
  if (isList(local) && isList(remote))
    return mergeList(isList(base) ? base : [], local, remote, onConflict, path);
  if (isObj(local) && isObj(remote)) {
    const origin = isObj(base) ? base : {};
    const out: Obj = {};
    for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const value = merge3(origin[key], local[key], remote[key], onConflict, [...path, key]);
      if (value !== undefined) out[key] = value;
    }
    return out;
  }
  return onConflict(path, local, remote, base);
}

function mergeList(
  base: Item[],
  local: Item[],
  remote: Item[],
  onConflict: OnConflict,
  path: string[],
): Item[] {
  const index = (list: Item[]) => new Map(list.map((x) => [x.id, x]));
  const [b, l, r] = [index(base), index(local), index(remote)];
  const merged = new Map<string, Item>();
  for (const id of new Set([...r.keys(), ...l.keys()])) {
    const value = merge3(b.get(id), l.get(id), r.get(id), onConflict, [...path, id]);
    if (value !== undefined) merged.set(id, value as Item);
  }

  // 只有本机调整过顺序时用本机的顺序，否则用云端的
  const common = (list: Item[]) =>
    list
      .map((x) => x.id)
      .filter((id) => b.has(id) && l.has(id) && r.has(id))
      .join();
  const [lead, other] = common(remote) === common(base) ? [local, remote] : [remote, local];
  const order = lead.map((x) => x.id).filter((id) => merged.has(id));
  const placed = new Set(order);
  // 另一方新增的条目，插在它原来的前一项后面
  other.forEach(({ id }, i) => {
    if (placed.has(id) || !merged.has(id)) return;
    const prev = other
      .slice(0, i)
      .reverse()
      .find((x) => placed.has(x.id));
    order.splice(prev ? order.indexOf(prev.id) + 1 : 0, 0, id);
    placed.add(id);
  });
  return order.map((id) => merged.get(id)!);
}
