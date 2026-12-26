// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { OfflineIndicator } from './offline-indicator';

vi.mock('@barakah/ui/i18n/client', () => ({ useI18n: () => ({ locale: 'en' }) }));

afterEach(() => vi.unstubAllGlobals());

it('shows the offline state and cached timestamp provided by the worker', () => {
  class FakeMessageChannel {
    port1 = {
      onmessage: null as ((event: MessageEvent<{ timestamp: string }>) => void) | null,
      close: vi.fn(),
    };
    port2 = {
      close: vi.fn(),
      postMessage: (data: { timestamp: string }) =>
        this.port1.onmessage?.({ data } as MessageEvent),
    };
  }
  const controller = {
    postMessage: (_message: unknown, ports: FakeMessageChannel['port2'][]) =>
      ports[0]?.postMessage({ timestamp: '2026-12-26T10:30:00.000Z' }),
  };
  vi.stubGlobal('MessageChannel', FakeMessageChannel);
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { controller },
  });

  render(<OfflineIndicator />);

  expect(screen.getByRole('status').textContent).toContain('Offline · cached at');
  expect(screen.getByRole('status').textContent).toContain('12/26/2026');
});
