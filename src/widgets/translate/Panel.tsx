import { ArrowRightLeft, Check, Copy, ExternalLink, X } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/controls';
import type { PanelProps } from '../define';
import { useCopy } from '../useCopy';
import { useWidgetConfig } from '../useWidgetConfig';
import { setText, SITES, siteUrl, translate, translateConfig, useTranslation } from './data';
import { LangSelect } from './LangSelect';
import { t } from './messages';
import { SourceInput } from './SourceInput';
import { statusText } from './status';

const SELECT =
  'h-9 min-w-0 flex-1 rounded-[10px] bg-field px-2.5 text-[13.5px] outline-none focus-visible:ring-2 focus-visible:ring-accent/40';

export default function TranslatePanel({ id }: PanelProps) {
  const [config, set] = useWidgetConfig(translateConfig, id);
  const state = useTranslation();
  const { copied, copy } = useCopy();
  const ready = !!state.text.trim();
  const change = (next: typeof config) => {
    set(next);
    if (ready) void translate(next);
  };
  return (
    <div className="scroll-thin flex min-h-0 flex-col gap-3 overflow-y-auto px-6 pb-6 pt-1">
      <div className="flex items-center gap-2">
        <LangSelect side="from" config={config} onChange={change} className={SELECT} />
        <IconButton
          label={t('swap')}
          disabled={config.from === 'auto'}
          onClick={() => config.from !== 'auto' && change({ from: config.to, to: config.from })}
        >
          <ArrowRightLeft size={15} />
        </IconButton>
        <LangSelect side="to" config={config} onChange={change} className={SELECT} />
        <Button
          variant="primary"
          disabled={!ready || state.status === 'working'}
          onClick={() => void translate(config)}
        >
          {t('run')}
        </Button>
      </div>
      <div className="relative">
        <SourceInput
          data-autofocus
          rows={4}
          config={config}
          label={t('inputLong')}
          className="scroll-thin block w-full resize-y rounded-2xl bg-card p-3.5 pr-10 text-[14px] leading-relaxed outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40"
        />
        {state.text && (
          <span className="absolute right-1.5 top-1.5">
            <IconButton label={t('clear')} onClick={() => setText('', config)}>
              <X size={15} />
            </IconButton>
          </span>
        )}
      </div>
      <div className="relative min-h-[108px] rounded-2xl bg-accent-soft p-3.5 pr-10">
        <p
          role="status"
          aria-label={t('result')}
          className="whitespace-pre-wrap break-words text-[14px] leading-relaxed"
        >
          {state.result || <span className="text-muted">{statusText(state) || t('result')}</span>}
        </p>
        {state.result && (
          <span className="absolute right-1.5 top-1.5">
            <IconButton
              label={t(copied ? 'copied' : 'copy')}
              onClick={() => void copy(state.result)}
            >
              {copied ? <Check size={15} /> : <Copy size={14} />}
            </IconButton>
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
        <span className="text-muted">{t('elsewhere')}</span>
        {SITES.map((site) => (
          <a
            key={site.name}
            href={ready ? siteUrl(site, state.text, config) : undefined}
            aria-disabled={!ready}
            aria-label={t('openIn', { name: site.name })}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-7 items-center gap-1 rounded-full bg-field px-3 hover:bg-hover aria-disabled:pointer-events-none aria-disabled:opacity-45"
          >
            {site.name}
            <ExternalLink size={11} aria-hidden />
          </a>
        ))}
      </div>
      <p className="text-[11.5px] leading-relaxed text-muted">{t('hint')}</p>
    </div>
  );
}
