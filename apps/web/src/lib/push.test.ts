// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserApi } from './browser-api';
import { keepPushSubscription, pushBlocker, subscribePush, unsubscribePush } from './push';

vi.mock('./browser-api', () => ({ browserApi: vi.fn() }));

const endpoint = 'https://fcm.googleapis.com/fcm/send/x';
const keys = { p256dh: 'p', auth: 'a' };
const subscription = {
  endpoint,
  toJSON: () => ({ endpoint, expirationTime: null, keys }),
  unsubscribe: vi.fn(),
};
const pushManager = { getSubscription: vi.fn(), subscribe: vi.fn() };
const serviceWorker = {
  register: vi.fn(),
  getRegistration: vi.fn(),
  ready: Promise.resolve({ pushManager }),
};
const requestPermission = vi.fn();
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';

function browser({ userAgent = 'Chrome', push = true } = {}) {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 0, ...(push && { serviceWorker }) });
  if (push) {
    vi.stubGlobal('PushManager', class {});
    vi.stubGlobal('Notification', { requestPermission });
  }
}

beforeEach(() => {
  vi.resetAllMocks();
  requestPermission.mockResolvedValue('granted');
  serviceWorker.getRegistration.mockResolvedValue({ pushManager });
  pushManager.getSubscription.mockResolvedValue(null);
  pushManager.subscribe.mockResolvedValue(subscription);
  subscription.unsubscribe.mockResolvedValue(true);
  vi.mocked(browserApi).mockResolvedValue({ ok: true, data: null });
  browser();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pushBlocker', () => {
  it('is nothing where push works', () => {
    expect(pushBlocker()).toBeNull();
  });
  it('is the missing Home Screen app on an iPhone, until it is opened from there', () => {
    browser({ userAgent: PHONE, push: false });
    expect(pushBlocker()).toBe('iosInstall');
    browser({ userAgent: PHONE });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(pushBlocker()).toBeNull();
  });
  it('is a browser that cannot', () => {
    vi.unstubAllGlobals();
    browser({ push: false });
    expect(pushBlocker()).toBe('unsupported');
  });
});

describe('subscribePush', () => {
  it('asks, registers the service worker, subscribes with our key and saves it', async () => {
    // Base64url of the bytes 251, 255: with characters plain base64 does not have.
    expect(await subscribePush('-_8')).toMatchObject({ endpoint, keys });
    expect(serviceWorker.register).toHaveBeenCalledWith('/sw.js');
    expect(pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([251, 255]),
    });
    expect(browserApi).toHaveBeenCalledWith('/me/push-subscriptions', null, {
      method: 'POST',
      body: { endpoint, keys },
    });
  });

  it('uses the subscription the browser has already', async () => {
    pushManager.getSubscription.mockResolvedValue(subscription);
    await subscribePush('-_8');
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(browserApi).toHaveBeenCalled();
  });

  it('stops when they do not allow it', async () => {
    requestPermission.mockResolvedValue('denied');
    await expect(subscribePush('-_8')).rejects.toThrow('push-denied');
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(browserApi).not.toHaveBeenCalled();
  });

  it('leaves nothing behind when it could not be saved', async () => {
    vi.mocked(browserApi).mockResolvedValue({ ok: false, status: 0, message: '' });
    await expect(subscribePush('-_8')).rejects.toThrow('push-not-saved');
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });
});

describe('unsubscribePush', () => {
  it('removes this browser on the server, then in the browser', async () => {
    pushManager.getSubscription.mockResolvedValue(subscription);
    await unsubscribePush();
    expect(browserApi).toHaveBeenCalledWith('/me/push-subscriptions', null, {
      method: 'DELETE',
      body: { endpoint },
    });
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it('unsubscribes the browser even when the server could not be reached', async () => {
    pushManager.getSubscription.mockResolvedValue(subscription);
    vi.mocked(browserApi).mockRejectedValue(new Error('offline'));
    await unsubscribePush();
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it('fails when the browser stays subscribed', async () => {
    pushManager.getSubscription.mockResolvedValue(subscription);
    subscription.unsubscribe.mockRejectedValue(new Error('blocked'));
    await expect(unsubscribePush()).rejects.toThrow('blocked');
  });

  it('has nothing to do without a subscription or without push', async () => {
    await unsubscribePush();
    serviceWorker.getRegistration.mockResolvedValue(undefined);
    await unsubscribePush();
    vi.unstubAllGlobals();
    browser({ push: false });
    await unsubscribePush();
    expect(browserApi).not.toHaveBeenCalled();
  });
});

// Someone else may have used this browser, or the server forgot it.
describe('keepPushSubscription', () => {
  it('saves the subscription of this browser again for whoever is signed in', async () => {
    pushManager.getSubscription.mockResolvedValue(subscription);
    expect(await keepPushSubscription()).toBe(true);
    expect(browserApi).toHaveBeenCalledWith('/me/push-subscriptions', null, {
      method: 'POST',
      body: { endpoint, keys },
    });
  });

  it('is false when this browser gets nothing', async () => {
    expect(await keepPushSubscription()).toBe(false);
    expect(browserApi).not.toHaveBeenCalled();
    pushManager.getSubscription.mockResolvedValue(subscription);
    vi.mocked(browserApi).mockResolvedValue({ ok: false, status: 0, message: '' });
    expect(await keepPushSubscription()).toBe(false);
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
    serviceWorker.getRegistration.mockRejectedValue(new Error('blocked'));
    expect(await keepPushSubscription()).toBe(false);
  });
});
