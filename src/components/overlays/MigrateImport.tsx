/**
 * 从其他新标签页迁移：读取 Infinity / iTab / WeTab 的备份文件，自动识别来源，
 * 预览每个分组的网站和文件夹，勾选后各自成为一个新分组。重复网址跳过，一次撤销即可恢复。
 */
import { useMemo, useRef, useState } from 'react';
import { FileUp, Folder, Info } from 'lucide-react';
import { SiteIcon } from '@/components/shell/SiteIcon';
import { lookupBrand } from '@/data/sites';
import { allSites } from '@/lib/layout';
import { hostOf } from '@/lib/url';
import {
  MIGRATION_SOURCES,
  countSites,
  migrationToGroups,
  parseMigration,
  type Migration,
} from '@/lib/migrate';
import { cn } from '@/lib/utils';
import { useDesktop } from '@/store/desktop';
import { useUI } from '@/store/ui';
import { Button } from '../ui/controls';
import { Modal } from '../ui/Modal';
import { CheckBox } from './ImportBookmarks';
import { t } from '@/i18n';

const PREVIEW = 9;
const MAX_BYTES = 20 * 1024 * 1024;

export function MigrateImport() {
  const close = () => useUI.getState().closeModal();
  const [data, setData] = useState<Migration | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const groups = useDesktop((s) => s.groups);

  const readFile = async (file: File) => {
    // 正常备份只有几百 KB；过大的文件直接拒绝，避免解析时卡住页面
    if (file.size > MAX_BYTES) return setError(t('migrate.badFile'));
    let parsed: Migration | null;
    try {
      parsed = parseMigration(await file.text());
    } catch {
      return setError(t('migrate.badFile'));
    }
    if (!parsed) return setError(t('migrate.unknown'));
    if (!parsed.groups.length) return setError(t('migrate.empty'));
    setError('');
    setData(parsed);
    setChecked(new Set(parsed.groups.map((g) => g.key)));
  };

  const selected = useMemo(
    () => (data?.groups ?? []).filter((g) => checked.has(g.key)),
    [data, checked],
  );
  const result = useMemo(
    () =>
      migrationToGroups(
        selected,
        allSites(groups).map((s) => s.url),
      ),
    [selected, groups],
  );
  const allOn = !!data && checked.size === data.groups.length;

  const toggle = (key: string) =>
    setChecked((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const doImport = () => {
    if (!data) return;
    const desk = useDesktop.getState();
    // 以提交时的桌面为准重新去重，防止预览期间别的标签页改了数据
    const { groups: fresh, added } = migrationToGroups(
      selected,
      allSites(desk.groups).map((s) => s.url),
    );
    if (!added) {
      useUI.getState().toast(t('import.allExist'));
      return;
    }
    desk.addGroups(fresh);
    close();
    useUI.getState().toast(
      t('migrate.done', {
        source: MIGRATION_SOURCES[data.source],
        groups: fresh.length,
        n: added,
      }),
      { label: t('common.undo'), run: () => useDesktop.getState().undo() },
    );
  };

  return (
    <Modal onClose={close} title={t('migrate.title')} subtitle={t('migrate.subtitle')} width={600}>
      {!data ? (
        <div
          className="px-6 pb-6"
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files[0];
            if (f) void readFile(f);
          }}
        >
          <button
            data-testid="migrate-pick"
            onClick={() => fileRef.current?.click()}
            className={cn(
              'flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed px-4 py-8 text-center transition-colors',
              dragOver ? 'border-accent bg-accent-soft' : 'border-line hover:bg-hover',
            )}
          >
            <FileUp size={26} className="text-muted" />
            <span className="text-[14px] font-medium text-fg">{t('migrate.fromFile')}</span>
            <span className="max-w-[420px] text-[12px] leading-relaxed text-muted">
              {t('migrate.fromFileDesc')}
            </span>
          </button>
          <ul className="mt-4 space-y-1.5 text-[12.5px] text-muted">
            {(['migrate.howInfinity', 'migrate.howItab', 'migrate.howWetab'] as const).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <span className="size-1 shrink-0 rounded-full bg-faint" />
                {t(k)}
              </li>
            ))}
          </ul>
          <input
            ref={fileRef}
            type="file"
            aria-label={t('migrate.fromFile')}
            accept=".infinity,.itabdata,.data,.json,.txt,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void readFile(f);
              e.target.value = '';
            }}
          />
          {error && (
            <p role="alert" className="mt-3 text-center text-[12.5px] text-[#ff453a]">
              {error}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 px-6 pb-2">
            <span className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
              {t('migrate.detected', { source: MIGRATION_SOURCES[data.source] })}
            </span>
            <button
              onClick={() => setChecked(allOn ? new Set() : new Set(data.groups.map((g) => g.key)))}
              className="ml-auto flex items-center gap-2 text-[13px] text-muted hover:text-fg"
            >
              <CheckBox state={allOn ? 'on' : checked.size ? 'some' : 'off'} />
              {t('migrate.selectAll', { n: data.groups.length })}
            </button>
            <button
              onClick={() => setData(null)}
              className="text-[12.5px] text-muted hover:text-fg"
            >
              {t('import.reselect')}
            </button>
          </div>
          <div className="scroll-thin mx-4 min-h-0 flex-1 space-y-1 overflow-y-auto rounded-2xl bg-soft p-1.5">
            {data.groups.map((g) => {
              const folders = g.entries.filter((e) => e.type === 'folder').length;
              const sites = countSites(g.entries);
              return (
                <button
                  key={g.key}
                  aria-pressed={checked.has(g.key)}
                  onClick={() => toggle(g.key)}
                  className="flex w-full flex-col gap-2 rounded-xl px-2.5 py-2.5 text-left text-fg hover:bg-hover"
                >
                  <span className="flex w-full items-center gap-2.5">
                    <CheckBox state={checked.has(g.key) ? 'on' : 'off'} />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                      {g.name}
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums text-faint">
                      {folders
                        ? t('migrate.groupStats', { sites, folders })
                        : t('migrate.groupSites', { sites })}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'flex flex-wrap gap-1.5 pl-7',
                      !checked.has(g.key) && 'opacity-50',
                    )}
                  >
                    {g.entries.slice(0, PREVIEW).map((e, i) =>
                      e.type === 'folder' ? (
                        <span
                          key={i}
                          title={`${e.name} · ${e.children.length}`}
                          className="grid size-7 place-items-center rounded-lg bg-card text-muted shadow-[inset_0_0_0_1px_var(--panel-line)]"
                        >
                          <Folder size={14} />
                        </span>
                      ) : (
                        <span key={i} title={e.name || e.url} className="size-7 [--radius:8px]">
                          <SiteIcon
                            name={e.name}
                            url={e.url}
                            // 和批量添加一致：确认前不为陌生域名请求 favicon
                            icon={
                              e.icon.mode === 'auto' && !lookupBrand(hostOf(e.url))
                                ? { mode: 'text', bg: e.icon.bg }
                                : e.icon
                            }
                          />
                        </span>
                      ),
                    )}
                    {g.entries.length > PREVIEW && (
                      <span className="grid h-7 place-items-center px-1 text-[12px] text-faint">
                        +{g.entries.length - PREVIEW}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="space-y-3 px-6 pb-5 pt-4">
            <div className="space-y-1 text-[12px] leading-5 text-muted" role="status">
              {result.skipped > 0 && <p>{t('migrate.skipped', { n: result.skipped })}</p>}
              {data.unsupported > 0 && <p>{t('migrate.unsupported', { n: data.unsupported })}</p>}
              <p className="flex items-start gap-1.5">
                <Info size={13} className="mt-[3px] shrink-0" />
                {t('migrate.imageNote')}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <span className="mr-auto text-[12.5px] text-muted">
                {t('migrate.summary', { groups: result.groups.length, n: result.added })}
              </span>
              <Button onClick={close}>{t('common.cancel')}</Button>
              <Button variant="primary" disabled={!result.added} onClick={doImport}>
                {t('import.submit')}
              </Button>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
