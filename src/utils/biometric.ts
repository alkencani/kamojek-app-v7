import { Capacitor } from '@capacitor/core';
import {
  BiometricAuthError,
  BiometryType,
  NativeBiometric,
} from '@capgo/capacitor-native-biometric';

export interface BiometricAvailability {
  isNative: boolean;
  isAvailable: boolean;
  deviceIsSecure: boolean;
  strongBiometryIsAvailable: boolean;
  biometryLabel: string;
  errorMessage?: string;
}

export interface BiometricVerifyResult {
  ok: boolean;
  nativeUsed: boolean;
  cancelled?: boolean;
  fallbackRequested?: boolean;
  errorCode?: BiometricAuthError;
  message?: string;
}

export function isNativeBiometricPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getBiometryLabel(type?: BiometryType): string {
  switch (type) {
    case BiometryType.FINGERPRINT:
    case BiometryType.TOUCH_ID:
      return 'Sidik jari';
    case BiometryType.FACE_AUTHENTICATION:
    case BiometryType.FACE_ID:
      return 'Wajah';
    case BiometryType.IRIS_AUTHENTICATION:
      return 'Iris mata';
    case BiometryType.MULTIPLE:
      return 'Sidik jari / Wajah / PIN / Pola';
    default:
      return 'Sidik jari / Wajah / PIN / Pola';
  }
}

function mapBiometricErrorMessage(code?: BiometricAuthError, rawMsg?: string): {
  message: string;
  cancelled: boolean;
  fallbackRequested: boolean;
} {
  switch (code) {
    case BiometricAuthError.USER_CANCEL:
    case BiometricAuthError.APP_CANCEL:
    case BiometricAuthError.SYSTEM_CANCEL:
      return {
        message: 'Verifikasi biometrik dibatalkan. Anda dapat mencoba lagi atau pakai kata sandi cadangan.',
        cancelled: true,
        fallbackRequested: false,
      };
    case BiometricAuthError.USER_FALLBACK:
      return {
        message: 'Gunakan kata sandi cadangan untuk melanjutkan.',
        cancelled: false,
        fallbackRequested: true,
      };
    case BiometricAuthError.AUTHENTICATION_FAILED:
      return {
        message: 'Sidik jari / wajah tidak cocok. Coba lagi atau gunakan kata sandi cadangan.',
        cancelled: false,
        fallbackRequested: false,
      };
    case BiometricAuthError.BIOMETRICS_NOT_ENROLLED:
    case BiometricAuthError.PASSCODE_NOT_SET:
      return {
        message: 'Perangkat belum mengaktifkan sidik jari, wajah, PIN, atau pola. Aktifkan di Pengaturan HP atau gunakan kata sandi cadangan.',
        cancelled: false,
        fallbackRequested: true,
      };
    case BiometricAuthError.USER_LOCKOUT:
    case BiometricAuthError.USER_TEMPORARY_LOCKOUT:
      return {
        message: 'Biometrik sementara terkunci karena terlalu banyak percobaan. Gunakan kata sandi cadangan.',
        cancelled: false,
        fallbackRequested: true,
      };
    case BiometricAuthError.BIOMETRICS_UNAVAILABLE:
      return {
        message: 'Sensor biometrik tidak tersedia di perangkat ini. Gunakan kata sandi cadangan.',
        cancelled: false,
        fallbackRequested: true,
      };
    default:
      return {
        message:
          rawMsg && rawMsg.trim()
            ? `Verifikasi biometrik gagal (${rawMsg}). Gunakan kata sandi cadangan.`
            : 'Verifikasi biometrik gagal. Gunakan kata sandi cadangan.',
        cancelled: false,
        fallbackRequested: false,
      };
  }
}

export async function checkNativeBiometricAvailable(): Promise<BiometricAvailability> {
  if (!isNativeBiometricPlatform()) {
    return {
      isNative: false,
      isAvailable: false,
      deviceIsSecure: false,
      strongBiometryIsAvailable: false,
      biometryLabel: 'Simulasi (khusus web)',
    };
  }
  try {
    const res = await NativeBiometric.isAvailable({ useFallback: true });
    return {
      isNative: true,
      isAvailable: Boolean(res.isAvailable),
      deviceIsSecure: Boolean(res.deviceIsSecure),
      strongBiometryIsAvailable: Boolean(res.strongBiometryIsAvailable),
      biometryLabel: getBiometryLabel(res.biometryType),
      errorMessage: res.isAvailable ? undefined : mapBiometricErrorMessage(res.errorCode).message,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : undefined;
    return {
      isNative: true,
      isAvailable: false,
      deviceIsSecure: false,
      strongBiometryIsAvailable: false,
      biometryLabel: 'Sidik jari / Wajah / PIN / Pola',
      errorMessage: mapBiometricErrorMessage(BiometricAuthError.BIOMETRICS_UNAVAILABLE, raw).message,
    };
  }
}

/**
 * Triggers the real native Android/iOS biometric prompt (fingerprint, face, PIN, pattern).
 * Only called on native Capacitor platforms; web stays clearly labeled as simulation.
 */
export async function verifyNativeBiometric(options?: {
  title?: string;
  subtitle?: string;
  description?: string;
  reason?: string;
  negativeButtonText?: string;
}): Promise<BiometricVerifyResult> {
  if (!isNativeBiometricPlatform()) {
    return {
      ok: false,
      nativeUsed: false,
      message: 'Biometrik perangkat asli hanya tersedia di APK Android.',
    };
  }

  try {
    const avail = await NativeBiometric.isAvailable({ useFallback: true });
    if (!avail.isAvailable) {
      const mapped = mapBiometricErrorMessage(avail.errorCode);
      return {
        ok: false,
        nativeUsed: true,
        cancelled: mapped.cancelled,
        fallbackRequested: true,
        errorCode: avail.errorCode,
        message: mapped.message,
      };
    }

    await NativeBiometric.verifyIdentity({
      title: options?.title || 'Verifikasi Kunci Sandi KamOjek',
      subtitle: options?.subtitle || 'Sidik jari, wajah, PIN, atau pola',
      description: options?.description || 'Gunakan kunci perangkat Anda untuk mengamankan akun KamOjek.',
      reason: options?.reason || 'Konfirmasi identitas Anda untuk masuk ke KamOjek',
      negativeButtonText: options?.negativeButtonText || 'Gunakan kata sandi',
      useFallback: true,
      maxAttempts: 3,
    });

    return { ok: true, nativeUsed: true };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? (Number((err as { code?: unknown }).code) as BiometricAuthError)
        : undefined;
    const rawMsg =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : '';
    const mapped = mapBiometricErrorMessage(code, rawMsg);
    return {
      ok: false,
      nativeUsed: true,
      cancelled: mapped.cancelled,
      fallbackRequested: mapped.fallbackRequested,
      errorCode: code,
      message: mapped.message,
    };
  }
}
