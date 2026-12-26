'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import { useEffect, useState } from 'react';

export function OfflineIndicator() {
  const { locale } = useI18n();
  const [cachedAt, setCachedAt] = useState<string | null>(null);

  useEffect(() => {
    const controller = navigator.serviceWorker?.controller;
    if (!controller) return;

    const channel = new MessageChannel();
    channel.port1.onmessage = (event: MessageEvent<{ timestamp?: string | null }>) => {
      setCachedAt(event.data.timestamp ?? null);
      channel.port1.close();
    };
    controller.postMessage({ type: 'offline-page-timestamp' }, [channel.port2]);
    return () => channel.port1.close();
  }, []);

  if (!cachedAt) return null;
  const timestamp = new Date(cachedAt).toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US');

  return (
    <aside
      role="status"
      className="shrink-0 border-b border-border bg-card px-4 py-2 text-center text-sm text-muted-foreground"
    >
      {locale === 'bn' ? `অফলাইনে · সংরক্ষণের সময় ${timestamp}` : `Offline · cached at ${timestamp}`}
    </aside>
  );
}
