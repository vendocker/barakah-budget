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
  if (!(await saveSubscription(subscription))) {
    await subscription.unsubscribe();
    throw new Error('push-not-saved');
  }
  return subscription.toJSON();
}

/** Tells the server that this browser is where the signed-in person gets their pushes. */
async function saveSubscription(subscription: PushSubscription): Promise<boolean> {
  const { endpoint, keys } = subscription.toJSON();
  const { ok } = await browserApi('/me/push-subscriptions', null, {
    method: 'POST',
    body: { endpoint, keys: { p256dh: keys?.p256dh, auth: keys?.auth } },
  });
  return ok;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/**
 * Whether this browser gets the pushes of the signed-in person. Saves the subscription again to make
 * sure: someone else may have used this browser since, or the server may have lost it.
 */
export async function keepPushSubscription(): Promise<boolean> {
  try {
    const subscription = await currentSubscription();
    return subscription !== null && (await saveSubscription(subscription));
  } catch {
    return false;
  }
}

/** Ends the pushes to this browser, on the server and in the browser. */
export async function unsubscribePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await browserApi('/me/push-subscriptions', null, {
    method: 'DELETE',
    body: { endpoint: subscription.endpoint },
  }).catch(() => undefined);
  // Also when the server could not be told: the push service then tells it that this one is gone.
  await subscription.unsubscribe();
}
