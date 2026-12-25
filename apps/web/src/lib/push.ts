'use client';

import { browserApi } from './browser-api';

// Ports dev-taki's src/features/settings/push.ts.

/** Web push works on an iPhone only for an app that was added to the Home Screen. */
function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function pushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Why push cannot be turned on in this browser, or null when it can. */
export function pushBlocker(): 'iosInstall' | 'unsupported' | null {
  if (isIos() && !isStandalone()) return 'iosInstall';
  return pushSupported() ? null : 'unsupported';
}

function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64Url.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Asks for permission, subscribes this browser and saves that for the signed-in person. */
export async function subscribePush(vapidPublicKey: string): Promise<PushSubscriptionJSON> {
  if (!pushSupported()) throw new Error('push-unsupported');
  // First of all: browsers only ask right after a tap.
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('push-denied');
  await navigator.serviceWorker.register('/sw.js');
  const { pushManager } = await navigator.serviceWorker.ready;
  const subscription =
    (await pushManager.getSubscription()) ??
    (await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(vapidPublicKey),
    }));
  const json = subscription.toJSON();
  const { endpoint, keys } = json;
  const res = await browserApi('/me/push-subscriptions', null, {
    method: 'POST',
    body: { endpoint, keys: { p256dh: keys?.p256dh, auth: keys?.auth } },
  });
  if (!res.ok) {
    await subscription.unsubscribe();
    throw new Error('push-not-saved');
  }
  return json;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Whether this browser is subscribed. */
export async function hasPushSubscription(): Promise<boolean> {
  return (await currentSubscription().catch(() => null)) !== null;
}

/** Ends the pushes to this browser, on the server and in the browser. */
export async function unsubscribePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  try {
    await browserApi('/me/push-subscriptions', null, {
      method: 'DELETE',
      body: { endpoint: subscription.endpoint },
    });
  } finally {
    // Also when the server could not be told: its push service then says that it is gone.
    await subscription.unsubscribe();
  }
}
