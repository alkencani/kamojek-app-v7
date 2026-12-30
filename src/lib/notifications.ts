import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NotificationOrderType } from '../types';

export const KAMOJ_NOTIFICATION_CHANNEL_ID = 'kamojek-order';
export const KAMOJ_NOTIFICATION_CHANNEL_NAME = 'KamOjek Order';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';
export type AudioReadinessState = 'ready' | 'needs_interaction' | 'unsupported';

export interface SystemNotificationPayload {
  title: string;
  body: string;
  orderId?: string;
  orderType?: NotificationOrderType;
  serviceLabel?: string;
  statusLabel?: string;
  soundEnabled?: boolean;
  vibrateEnabled?: boolean;
}

let channelEnsured = false;
let audioCtx: AudioContext | null = null;
const audioListeners = new Set<(status: AudioReadinessState) => void>();

function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function isWebNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

function getAudioContextCtor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
}

export function getNotificationAudioStatus(): AudioReadinessState {
  if (isNativePlatform()) return 'ready';
  const Ctor = getAudioContextCtor();
  if (!Ctor) return 'unsupported';
  if (audioCtx && audioCtx.state === 'running') return 'ready';
  return 'needs_interaction';
}

function emitAudioStatus(): void {
  const status = getNotificationAudioStatus();
  audioListeners.forEach((cb) => cb(status));
}

export function subscribeAudioStatusChange(
  listener: (status: AudioReadinessState) => void
): () => void {
  audioListeners.add(listener);
  listener(getNotificationAudioStatus());
  return () => {
    audioListeners.delete(listener);
  };
}

/**
 * Unlocks WebAudio inside a user gesture so browser autoplay policies allow
 * subsequent order sound chimes to play reliably.
 */
export async function unlockNotificationAudio(): Promise<boolean> {
  const Ctor = getAudioContextCtor();
  if (!Ctor) {
    emitAudioStatus();
    return false;
  }
  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    if (audioCtx.state === 'running') {
      // Prime audio pipeline silently within gesture on iOS/Android WebView
      const buffer = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(audioCtx.destination);
      src.start(0);
    }
    emitAudioStatus();
    return audioCtx.state === 'running';
  } catch {
    emitAudioStatus();
    return false;
  }
}

export function registerFirstInteractionAudioUnlock(): () => void {
  if (typeof window === 'undefined' || isNativePlatform()) return () => {};
  const handleGesture = () => {
    unlockNotificationAudio()
      .then((ok) => {
        if (ok) cleanup();
      })
      .catch(() => {});
  };
  const cleanup = () => {
    window.removeEventListener('pointerdown', handleGesture, true);
    window.removeEventListener('keydown', handleGesture, true);
    window.removeEventListener('touchstart', handleGesture, true);
  };
  window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true });
  window.addEventListener('keydown', handleGesture, { capture: true, passive: true });
  window.addEventListener('touchstart', handleGesture, { capture: true, passive: true });
  return cleanup;
}

export function formatNotificationLine(payload: {
  orderId?: string;
  serviceLabel?: string;
  statusLabel?: string;
  body: string;
}): string {
  const meta = [payload.orderId, payload.serviceLabel, payload.statusLabel]
    .filter(Boolean)
    .join(' · ');
  if (!meta) return payload.body;
  return `${meta} — ${payload.body}`;
}

export async function ensureAndroidOrderChannel(): Promise<void> {
  if (!isNativeAndroid() || channelEnsured) return;
  try {
    await LocalNotifications.createChannel({
      id: KAMOJ_NOTIFICATION_CHANNEL_ID,
      name: KAMOJ_NOTIFICATION_CHANNEL_NAME,
      description: 'Notifikasi order baru dan perubahan status pesanan KamOjek.',
      importance: 5,
      visibility: 1,
      vibration: true,
      sound: 'default',
    });
    channelEnsured = true;
  } catch {
    // Fallback cleanly to in-app banner if channel creation fails
  }
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (!isWebNotificationSupported()) return 'unsupported';
  try {
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export async function requestAppNotificationPermission(): Promise<NotificationPermissionState> {
  await unlockNotificationAudio();

  if (isNativePlatform()) {
    try {
      await ensureAndroidOrderChannel();
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (!isWebNotificationSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

/**
 * Custom synthesized short two-tone KamOjek "ding-dong" order chime (~0.68s).
 * 100% WebAudio synthesis (zero copyrighted audio assets).
 */
export async function playNotificationChime(): Promise<boolean> {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return false;
  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    if (audioCtx.state !== 'running') {
      emitAudioStatus();
      return false;
    }

    const ctx = audioCtx;
    const now = ctx.currentTime + 0.01;

    // Two-note KamOj motif: G5 -> C6 with warm harmonic shimmer (~0.68s total)
    const motif = [
      { freq: 783.99, harmonic: 1567.98, start: 0, dur: 0.24, peak: 0.18 },
      { freq: 1046.5, harmonic: 2093.0, start: 0.19, dur: 0.46, peak: 0.22 },
    ];

    motif.forEach(({ freq, harmonic, start, dur, peak }) => {
      const mainOsc = ctx.createOscillator();
      const overtoneOsc = ctx.createOscillator();
      const mainGain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      mainOsc.type = 'triangle';
      mainOsc.frequency.setValueAtTime(freq, now + start);

      overtoneOsc.type = 'sine';
      overtoneOsc.frequency.setValueAtTime(harmonic, now + start);

      mainGain.gain.setValueAtTime(0.0001, now + start);
      mainGain.gain.exponentialRampToValueAtTime(peak, now + start + 0.018);
      mainGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

      overtoneGain.gain.setValueAtTime(0.0001, now + start);
      overtoneGain.gain.exponentialRampToValueAtTime(peak * 0.28, now + start + 0.012);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur * 0.72);

      mainOsc.connect(mainGain);
      overtoneOsc.connect(overtoneGain);
      mainGain.connect(ctx.destination);
      overtoneGain.connect(ctx.destination);

      mainOsc.start(now + start);
      overtoneOsc.start(now + start);
      mainOsc.stop(now + start + dur + 0.03);
      overtoneOsc.stop(now + start + dur + 0.03);
    });

    emitAudioStatus();
    return true;
  } catch {
    emitAudioStatus();
    return false;
  }
}

export async function triggerNotificationVibration(): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      await Haptics.notification({ type: NotificationType.Success });
      window.setTimeout(() => {
        Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
      }, 140);
      return true;
    } catch {
      try {
        await Haptics.vibrate({ duration: 150 });
        return true;
      } catch {
        // Fallback to browser vibrate below if available
      }
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      return navigator.vibrate([90, 55, 130]);
    } catch {
      return false;
    }
  }

  return false;
}

export function isVibrationSupported(): boolean {
  if (isNativePlatform()) return true;
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export async function triggerShortBackVibration(
  vibrateEnabled = true
): Promise<{ vibrated: boolean; mode: 'native' | 'web' | 'simulated' | 'disabled' }> {
  if (!vibrateEnabled) {
    return { vibrated: false, mode: 'disabled' };
  }
  if (isNativePlatform()) {
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
      return { vibrated: true, mode: 'native' };
    } catch {
      try {
        await Haptics.vibrate({ duration: 45 });
        return { vibrated: true, mode: 'native' };
      } catch {
        return { vibrated: false, mode: 'simulated' };
      }
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      const ok = navigator.vibrate(45);
      return { vibrated: Boolean(ok), mode: ok ? 'web' : 'simulated' };
    } catch {
      return { vibrated: false, mode: 'simulated' };
    }
  }
  return { vibrated: false, mode: 'simulated' };
}

/**
 * KamOjek Notification Tone #2 (incoming driver offer ringtone pulse ~0.95s).
 * Bright double-ring rising triad A5 -> C#6 -> E6 designed to cut through noise
 * like an incoming ride call. Pure WebAudio synthesis (zero copyrighted assets).
 */
export async function playOfferRingtoneTone2(): Promise<boolean> {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return false;
  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    if (audioCtx.state !== 'running') {
      emitAudioStatus();
      return false;
    }

    const ctx = audioCtx;
    const now = ctx.currentTime + 0.01;

    // KamOjek Nada #2: Energetic double-chime rising triad (A5 -> C#6 -> E6, repeat pulse)
    const notes = [
      { freq: 880.0, over: 1760.0, start: 0.0, dur: 0.14, peak: 0.2 },
      { freq: 1108.73, over: 2217.46, start: 0.12, dur: 0.14, peak: 0.22 },
      { freq: 1318.51, over: 2637.02, start: 0.24, dur: 0.26, peak: 0.24 },
      { freq: 1108.73, over: 2217.46, start: 0.56, dur: 0.12, peak: 0.18 },
      { freq: 1318.51, over: 2637.02, start: 0.67, dur: 0.34, peak: 0.25 },
    ];

    notes.forEach(({ freq, over, start, dur, peak }) => {
      const mainOsc = ctx.createOscillator();
      const overOsc = ctx.createOscillator();
      const mainGain = ctx.createGain();
      const overGain = ctx.createGain();

      mainOsc.type = 'triangle';
      mainOsc.frequency.setValueAtTime(freq, now + start);

      overOsc.type = 'sine';
      overOsc.frequency.setValueAtTime(over, now + start);

      mainGain.gain.setValueAtTime(0.0001, now + start);
      mainGain.gain.exponentialRampToValueAtTime(peak, now + start + 0.012);
      mainGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

      overGain.gain.setValueAtTime(0.0001, now + start);
      overGain.gain.exponentialRampToValueAtTime(peak * 0.3, now + start + 0.01);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur * 0.78);

      mainOsc.connect(mainGain);
      overOsc.connect(overGain);
      mainGain.connect(ctx.destination);
      overGain.connect(ctx.destination);

      mainOsc.start(now + start);
      overOsc.start(now + start);
      mainOsc.stop(now + start + dur + 0.03);
      overOsc.stop(now + start + dur + 0.03);
    });

    emitAudioStatus();
    return true;
  } catch {
    emitAudioStatus();
    return false;
  }
}

export async function triggerOfferRingVibration(): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      await Haptics.vibrate({ duration: 380 });
      window.setTimeout(() => {
        if (!offerLoopActive) return;
        Haptics.vibrate({ duration: 380 }).catch(() => {});
      }, 540);
      return true;
    } catch {
      try {
        await Haptics.impact({ style: ImpactStyle.Heavy });
        return true;
      } catch {
        // Fallback below
      }
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      return navigator.vibrate([360, 160, 360]);
    } catch {
      return false;
    }
  }
  return false;
}

let offerLoopActive = false;
let offerLoopTimer: number | null = null;

export function isOfferRingtoneLoopActive(): boolean {
  return offerLoopActive;
}

export function stopOfferRingtoneLoop(): void {
  offerLoopActive = false;
  if (offerLoopTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(offerLoopTimer);
    offerLoopTimer = null;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore browser vibration stop errors
    }
  }
}

/**
 * Repeats KamOjek Tone #2 + incoming-call vibration cadence every ~2.1s while
 * Pilih pengemudi / driver offers are visible. Checks getFlags() on every pulse
 * so toggling Sound/Vibrate OFF takes effect immediately.
 */
export function startOfferRingtoneLoop(
  getFlags: () => { soundEnabled: boolean; vibrateEnabled: boolean }
): void {
  if (typeof window === 'undefined') return;
  if (offerLoopActive) return;

  const initial = getFlags();
  if (!initial.soundEnabled && !initial.vibrateEnabled) return;

  offerLoopActive = true;
  const runPulse = () => {
    if (!offerLoopActive) return;
    const { soundEnabled, vibrateEnabled } = getFlags();
    if (!soundEnabled && !vibrateEnabled) {
      stopOfferRingtoneLoop();
      return;
    }
    if (soundEnabled) {
      playOfferRingtoneTone2().catch(() => {});
    }
    if (vibrateEnabled) {
      triggerOfferRingVibration().catch(() => {});
    }
  };

  runPulse();
  offerLoopTimer = window.setInterval(runPulse, 2100);
}

export function getOfferAlertWebLimitations(): {
  isNative: boolean;
  vibrateSupported: boolean;
  audioStatus: AudioReadinessState;
} {
  return {
    isNative: isNativePlatform(),
    vibrateSupported: isVibrationSupported(),
    audioStatus: getNotificationAudioStatus(),
  };
}

export async function dispatchOrderNotification(
  payload: SystemNotificationPayload
): Promise<{
  channel: 'native' | 'web' | 'in_app_only';
  soundPlayed: boolean;
  vibrated: boolean;
}> {
  let soundPlayed = false;
  let vibrated = false;

  if (payload.soundEnabled !== false) {
    soundPlayed = await playNotificationChime();
  }
  if (payload.vibrateEnabled !== false) {
    vibrated = await triggerNotificationVibration();
  }

  const formattedBody = formatNotificationLine(payload);

  if (isNativePlatform()) {
    try {
      await ensureAndroidOrderChannel();
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'granted') {
        const numericId = Math.floor((Date.now() % 2000000000) + Math.random() * 100);
        await LocalNotifications.schedule({
          notifications: [
            {
              id: numericId,
              title: payload.title,
              body: formattedBody,
              channelId: KAMOJ_NOTIFICATION_CHANNEL_ID,
              schedule: { at: new Date(Date.now() + 200) },
              extra: {
                orderId: payload.orderId || '',
                orderType: payload.orderType || '',
                serviceLabel: payload.serviceLabel || '',
                statusLabel: payload.statusLabel || '',
              },
            },
          ],
        });
        return { channel: 'native', soundPlayed, vibrated };
      }
    } catch {
      // Fallback to in-app notification banner
    }
    return { channel: 'in_app_only', soundPlayed, vibrated };
  }

  if (isWebNotificationSupported() && Notification.permission === 'granted') {
    try {
      new Notification(payload.title, {
        body: formattedBody,
        tag: payload.orderId || 'kamojek-order',
        icon: '/favicon.ico',
      });
      return { channel: 'web', soundPlayed, vibrated };
    } catch {
      // Fallback to in-app notification banner (e.g., mobile Chrome without SW)
    }
  }

  return { channel: 'in_app_only', soundPlayed, vibrated };
}

export function subscribeNativeNotificationTap(
  onTap: (extra: { orderId?: string; orderType?: NotificationOrderType }) => void
): () => void {
  if (!isNativePlatform()) return () => {};
  let removeHandle: (() => Promise<void>) | null = null;
  let cancelled = false;

  LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const extra = (event?.notification?.extra || {}) as Record<string, unknown>;
    const orderId = typeof extra.orderId === 'string' && extra.orderId ? extra.orderId : undefined;
    const rawType = extra.orderType;
    const orderType: NotificationOrderType | undefined =
      rawType === 'ride' || rawType === 'food' || rawType === 'design' ? rawType : undefined;
    onTap({ orderId, orderType });
  })
    .then((handle) => {
      if (cancelled) {
        handle.remove().catch(() => {});
      } else {
        removeHandle = () => handle.remove();
      }
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    if (removeHandle) removeHandle().catch(() => {});
  };
}
