import { describe, expect, it, vi } from 'vitest';
import { registerPwaWorker } from './register-sw';

describe('registerPwaWorker', () => {
  it('registers the root-scoped worker in production', async () => {
    const serviceWorker = { register: vi.fn().mockResolvedValue({ scope: '/' }) };

    await registerPwaWorker('production', serviceWorker);

    expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith('/sw.js', { scope: '/' });
  });

  it('does not register automatically in development', async () => {
    const serviceWorker = { register: vi.fn() };

    await registerPwaWorker('development', serviceWorker);

    expect(serviceWorker.register).not.toHaveBeenCalled();
  });

  it('does nothing when service workers are unsupported', async () => {
    await expect(registerPwaWorker('production', undefined)).resolves.toBeUndefined();
  });

  it('keeps the app usable when registration fails', async () => {
    const serviceWorker = { register: vi.fn().mockRejectedValue(new Error('blocked')) };

    await expect(registerPwaWorker('production', serviceWorker)).resolves.toBeUndefined();
  });
});
