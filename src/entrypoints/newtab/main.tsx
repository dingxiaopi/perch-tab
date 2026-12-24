import { unlockDevice } from '@/lib/privateStorage';
import { t } from '@/i18n';

async function start() {
  try {
    await unlockDevice();
    const { mount } = await import('@/main');
    mount();
  } catch (error) {
    console.error('[Perch] Startup failed', error);
    document.getElementById('root')!.textContent = t('storage.locked');
  }
}
void start();
