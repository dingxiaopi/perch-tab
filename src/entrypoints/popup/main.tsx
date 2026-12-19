import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion, MotionConfig } from 'motion/react';
import { Popup } from '@/components/popup/Popup';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { resolveLang, setLang, t } from '@/i18n';
import { useSettings } from '@/store/settings';
import '@/styles/index.css';

const { language, theme } = useSettings.getState();
setLang(resolveLang(language));
const dark =
  theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
document.documentElement.dataset.theme = dark ? 'dark' : 'light';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallback={() => <p className="p-5 text-sm">{t('error.openFailed')}</p>}>
      <LazyMotion features={() => import('@/lib/motionFeatures').then((m) => m.default)} strict>
        <MotionConfig reducedMotion="user">
          <Popup />
        </MotionConfig>
      </LazyMotion>
    </ErrorBoundary>
  </StrictMode>,
);
