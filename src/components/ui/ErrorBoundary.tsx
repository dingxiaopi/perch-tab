/**
 * 错误边界。新标签页是用户每天打开几十次的页面，任何一个组件出错都不应该让整页白屏：
 * - 小组件 / 弹窗各自隔离，出错只影响自己；
 * - 根部兜底页提供「重新加载 / 导出备份 / 恢复默认布局」，保证数据总能救回来。
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearAllData, exportBackup, parseBackup, resetLayout, writeBackup } from '@/lib/backup';
import { listSnapshots, readSnapshot } from '@/lib/snapshots';
import { t } from '@/i18n';

interface Props {
  children: ReactNode;
  fallback: (error: Error, reset: () => void) => ReactNode;
  onError?: (error: Error) => void;
  /** 变化时自动清除错误状态（不重新挂载子树，保留退出动画） */
  resetKey?: unknown;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Perch]', error, info.componentStack);
    this.props.onError?.(error);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.reset();
  }

  reset = () => this.setState({ error: null });

  render() {
    return this.state.error
      ? this.props.fallback(this.state.error, this.reset)
      : this.props.children;
  }
}

/**
 * 懒加载的代码块拿不到了——通常是插件刚更新、旧页面还引用着旧文件名。
 * 这种错误重试没用，只能刷新页面。
 */
export function isChunkError(e: Error): boolean {
  return /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError|error loading dynamically/i.test(
    `${e.name} ${e.message}`,
  );
}

/** 重试：代码块错误刷新页面，其它错误只重新渲染出错的部分 */
export function retry(error: Error, reset: () => void) {
  if (isChunkError(error)) location.reload();
  else reset();
}

/** 根部兜底页 */
export function AppCrash({ error }: { error: Error }) {
  const btn =
    'rounded-full px-4 py-2 text-[13px] font-medium transition-colors bg-white/15 hover:bg-white/25 text-white';
  return (
    <div
      role="alert"
      className="fixed inset-0 flex items-center justify-center p-6 text-white"
      style={{ background: 'linear-gradient(160deg,#0b1437,#1a1446)' }}
    >
      <div className="w-full max-w-md text-center">
        <div className="mb-3 text-[40px]">🫧</div>
        <h1 className="text-[20px] font-semibold">{t('crash.title')}</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-white/70">{t('crash.desc')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button className={btn} onClick={() => location.reload()}>
            {t('crash.reload')}
          </button>
          <button className={btn} onClick={exportBackup}>
            {t('crash.export')}
          </button>
          <button
            className={btn}
            onClick={async () => {
              // 当前数据可能正是崩溃原因，恢复前不再自动保存它，需要时先点「导出备份」
              try {
                const text = await readSnapshot((await listSnapshots())[0]?.key ?? '');
                if (!text) return alert(t('set.snapshot.empty'));
                if (!confirm(t('crash.confirmSnapshot'))) return;
                writeBackup(parseBackup(text));
                location.reload();
              } catch {
                alert(t('set.importFailed'));
              }
            }}
          >
            {t('crash.snapshot')}
          </button>
          <button
            className={btn}
            onClick={() => {
              resetLayout();
              location.reload();
            }}
          >
            {t('crash.resetLayout')}
          </button>
          <button
            className={`${btn} text-red-200`}
            onClick={async () => {
              if (!confirm(t('crash.confirmClear'))) return;
              await clearAllData();
              location.reload();
            }}
          >
            {t('crash.clear')}
          </button>
        </div>
        <details className="mt-6 text-left text-[12px] text-white/50">
          <summary className="cursor-pointer select-none text-center">{t('crash.details')}</summary>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-3">
            {error.stack ?? error.message}
          </pre>
        </details>
      </div>
    </div>
  );
}
