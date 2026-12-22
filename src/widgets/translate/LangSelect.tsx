import { changeLang, LANGS, langName, type Lang, type TranslateConfig } from './data';
import { t } from './messages';

export function LangSelect({
  side,
  config,
  onChange,
  disabled,
  className,
}: {
  side: 'from' | 'to';
  config: TranslateConfig;
  onChange: (next: TranslateConfig) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <select
      data-no-drag
      aria-label={t(side)}
      value={config[side]}
      disabled={disabled}
      onChange={(e) => onChange(changeLang(config, { [side]: e.target.value as Lang }))}
      className={className}
    >
      {side === 'from' && <option value="auto">{t('auto')}</option>}
      {LANGS.map((x) => (
        <option key={x} value={x}>
          {langName(x)}
        </option>
      ))}
    </select>
  );
}
