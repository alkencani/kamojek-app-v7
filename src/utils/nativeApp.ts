import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';

export function isNativeAndroidOrIos(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Exit native Android APK using Capacitor App.exitApp().
 * Returns true if native exit was invoked, false on web browsers.
 */
export async function exitNativeApp(): Promise<boolean> {
  if (!isNativeAndroidOrIos()) {
    return false;
  }
  try {
    await CapApp.exitApp();
    return true;
  } catch {
    return false;
  }
}

/**
 * Subscribe to the Android hardware / gesture Back button via Capacitor @capacitor/app.
 * Returns a cleanup function. No-op on web browsers.
 */
export async function registerNativeBackButton(
  handler: () => void
): Promise<() => void> {
  if (!isNativeAndroidOrIos()) {
    return () => {};
  }
  try {
    const listener = await CapApp.addListener('backButton', () => {
      handler();
    });
    return () => {
      listener.remove().catch(() => {});
    };
  } catch {
    return () => {};
  }
}

