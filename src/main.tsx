import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion, MotionConfig } from 'motion/react';
import { App } from './App';
import { resolveLang, setLang } from './i18n';
import { useSettings } from './store/settings';
import { AppCrash, ErrorBoundary } from './components/ui/ErrorBoundary';
import './styles/index.css';

const loadMotionFeatures = () => import('./lib/motionFeatures').then((m) => m.default);

/**
 * 切换语言时以语言为 key 重新挂载整个界面，所有文案一次性更新。
 * 弹窗、编辑模式等界面状态在 zustand 里，不受重新挂载影响。
 */
function LocalizedApp() {
  const lang = resolveLang(useSettings((s) => s.language));
  setLang(lang);
  return <App key={lang} />;
}

export function mount(el: HTMLElement = document.getElementById('root')!) {
  createRoot(el).render(
    <StrictMode>
      <ErrorBoundary fallback={(error) => <AppCrash error={error} />}>
        {/* strict：误用完整版 motion.* 组件时直接报错，防止动画引擎被打回首屏包 */}
        <LazyMotion features={loadMotionFeatures} strict>
          <MotionConfig reducedMotion="user">
            <LocalizedApp />
          </MotionConfig>
        </LazyMotion>
      </ErrorBoundary>
    </StrictMode>,
  );
}
