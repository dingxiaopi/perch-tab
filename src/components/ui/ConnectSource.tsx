import { useState } from 'react';
import { allowSite, chartsOrigin } from '@/lib/siteAccess';
import { hostOf } from '@/lib/url';
import { t } from '@/i18n';

export function ConnectSource({ url, onConnect }: { url: string; onConnect: () => void }) {
  const [denied, setDenied] = useState(false);
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-2 px-1 text-center text-xs">
      <span className="max-w-full truncate" title={hostOf(url)}>
        {url === chartsOrigin ? t('access.charts') : hostOf(url)}
      </span>
      <button
        type="button"
        className="rounded-full bg-accent px-4 py-1.5 font-medium text-white shadow-sm transition hover:brightness-110 active:scale-95"
        onClick={async (e) => {
          e.stopPropagation();
          const ok = await allowSite(url);
          setDenied(!ok);
          if (ok) onConnect();
        }}
      >
        {t(denied ? 'access.retry' : 'access.connect')}
      </button>
    </div>
  );
}
