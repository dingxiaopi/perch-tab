import { setText, translate, useTranslation, type TranslateConfig } from './data';

/** 原文输入框：停下打字自动翻译，回车立即翻译 */
export function SourceInput({
  config,
  label,
  sample,
  className,
  ...rest
}: {
  config: TranslateConfig;
  label: string;
  /** 预览时显示的固定内容 */
  sample?: string;
  className?: string;
  rows?: number;
  'data-autofocus'?: boolean;
}) {
  const text = useTranslation((s) => s.text);
  return (
    <textarea
      {...rest}
      data-no-drag
      value={sample ?? text}
      readOnly={sample !== undefined}
      onChange={(e) => setText(e.target.value, config, (e.nativeEvent as InputEvent).isComposing)}
      // 输入法选定文字后没有新的 change 事件，在这里补一次
      onCompositionEnd={(e) => setText(e.currentTarget.value, config)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
        e.preventDefault();
        void translate(config);
      }}
      maxLength={5000}
      placeholder={label}
      aria-label={label}
      className={className}
    />
  );
}
