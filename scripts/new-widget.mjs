/**
 * 生成一个可以直接运行的组件，并登记到组件库。
 * 用法：npm run widget:new water-log
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import prettier from 'prettier';

const root = fileURLToPath(new URL('..', import.meta.url));
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const kind = process.argv[2] ?? '';
if (!/^[a-z][a-z0-9-]{0,31}$/.test(kind) || /-$|--/.test(kind))
  fail(
    '用法：npm run widget:new <kind>\nkind 用小写字母、数字和连字符，例如 water-log。发布后不能改名。',
  );

const folder = join(root, 'src/widgets', kind);
const registryPath = join(root, 'src/widgets/registry.tsx');
const id = kind.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const Name = id[0].toUpperCase() + id.slice(1);
const registry = readFileSync(registryPath, 'utf8');
const imports = registry.slice(0, registry.indexOf('export '));
try {
  new Function(`"use strict"; let ${id};`);
} catch {
  fail(`${id} 是保留字，请换一个名字。`);
}
const importedNames = imports.match(/\w+/g) ?? [];
const registeredKinds = Array.from(registry.matchAll(/^ {2}'?([\w-]+)'?[:,]/gm), (m) => m[1]);
if (existsSync(folder) || importedNames.includes(id) || registeredKinds.includes(kind))
  fail(`${kind} 已被使用，请换一个名字。`);

const end = registry.indexOf('\n};', registry.indexOf('export const WIDGETS'));
const lastImport = [...imports.matchAll(/^import \w+ from '\.\/[\w-]+';\n/gm)].at(-1);
if (end < 0 || !lastImport) fail('没有找到 registry.tsx 里的登记位置，请手动登记。');

const files = {
  'index.ts': `
import { Puzzle } from 'lucide-react';
import { defineWidget } from '../define';
import { ${id}Config } from './data';
import { t } from './messages';

export default defineWidget({
  kind: '${kind}',
  category: 'efficiency',
  icon: Puzzle,
  tint: 'linear-gradient(135deg,#6f8fc9,#c3d3ee)',
  sizes: ['2x2', '4x2'],
  defaultSize: '2x2',
  sample: true,
  t,
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  config: ${id}Config,
});
`,
  'messages.ts': `
import { widgetMessages } from '../define';

export const t = widgetMessages({
  zh: {
    name: '${kind}',
    desc: '一句话说明它有什么用',
    count: '{n} 次',
    add: '加一次',
    reset: '清零',
  },
  en: {
    name: '${kind}',
    desc: 'One line about what it does',
    count: 'Count: {n}',
    add: 'Add one',
    reset: 'Reset',
  },
});
`,
  'data.ts': `
import { defineConfig } from '../define';

export interface ${Name}Config {
  count: number;
}

export const ${id}Config = defineConfig<${Name}Config>({
  kind: '${kind}',
  // instance：每张卡片独立；shared：所有卡片共用
  scope: 'instance',
  initial: () => ({ count: 0 }),
  // 存储里的数据可能是旧格式或已损坏。无法识别时返回 null，不能抛错
  read: (raw) => {
    const count = (raw as Partial<${Name}Config> | null)?.count;
    return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0
      ? { count }
      : null;
  },
});
`,
  'Card.tsx': `
import { Plus } from 'lucide-react';
import type { WidgetProps } from '../define';
import { WidgetShell } from '../shell';
import { useWidgetConfig } from '../useWidgetConfig';
import { ${id}Config } from './data';
import { t } from './messages';

export default function ${Name}Card({ id, preview }: WidgetProps) {
  const [saved, set] = useWidgetConfig(${id}Config, id);
  // 预览用固定示例，不读取也不写入用户数据
  const count = preview ? 8 : saved.count;
  return (
    <WidgetShell className="flex flex-col justify-between p-3.5">
      <span className="truncate text-[12.5px] text-[var(--w-muted)]">{t('name')}</span>
      <div className="flex items-end justify-between gap-2">
        <span className="truncate text-[20px] font-semibold tabular-nums">
          {t('count', { n: count })}
        </span>
        <button
          data-no-drag
          aria-label={t('add')}
          onClick={() => set((c) => ({ count: c.count + 1 }))}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--w-field)]"
        >
          <Plus size={16} aria-hidden />
        </button>
      </div>
    </WidgetShell>
  );
}
`,
  'Panel.tsx': `
import { Button } from '@/components/ui/controls';
import type { PanelProps } from '../define';
import { useWidgetConfig } from '../useWidgetConfig';
import { ${id}Config } from './data';
import { t } from './messages';

export default function ${Name}Panel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(${id}Config, id);
  return (
    <div className="flex items-center justify-between gap-3 px-6 pb-6">
      <span className="text-[15px] tabular-nums">{t('count', { n: config.count })}</span>
      <div className="flex gap-2">
        <Button onClick={() => set({ count: 0 })}>{t('reset')}</Button>
        <Button variant="primary" onClick={() => set((c) => ({ count: c.count + 1 }))}>
          {t('add')}
        </Button>
      </div>
    </div>
  );
}
`,
  [`${kind}.test.ts`]: `
import { describe, expect, it } from 'vitest';
import { ${id}Config } from './data';

describe('${kind}', () => {
  it('reads saved data and rejects damaged data', () => {
    expect(${id}Config.read({ count: 3 })).toEqual({ count: 3 });
    expect(${id}Config.read({ count: -1 })).toBeNull();
    expect(${id}Config.read('broken')).toBeNull();
  });
});
`,
};

const at = lastImport.index + lastImport[0].length;
const entry = id === kind ? `  ${id},` : `  '${kind}': ${id},`;
const updated =
  registry.slice(0, at) +
  `import ${id} from './${kind}';\n` +
  registry.slice(at, end) +
  `\n${entry}` +
  registry.slice(end);

const options = await prettier.resolveConfig(registryPath);
const format = (text, filepath) => prettier.format(text.trimStart(), { ...options, filepath });
const output = await Promise.all(
  Object.entries(files).map(async ([name, text]) => [name, await format(text, name)]),
);
const registryText = await format(updated, registryPath);

mkdirSync(folder);
for (const [name, text] of output) writeFileSync(join(folder, name), text);
writeFileSync(registryPath, registryText);
console.log(`已生成 src/widgets/${kind}/ 并登记。

下一步：
1. 运行 npm run dev，在「添加组件」里找到它
2. 改名称、图标、配色和分类，再写你的内容
3. 提交前运行 npm run typecheck && npm run lint && npm test && npm run test:e2e

规则见 docs/WIDGETS.md`);
