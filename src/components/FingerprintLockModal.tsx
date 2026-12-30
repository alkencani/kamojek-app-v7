import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Fingerprint, Lock, ShieldAlert, ShieldCheck, XCircle, CheckCircle2 } from 'lucide-react';
import { KamOjekLogo } from './Icons';
import { isNativeBiometricPlatform, verifyNativeBiometric } from '../utils/biometric';

interface FingerprintLockModalProps {
  open: boolean;
  userName?: string;
  userEmail?: string;
  onUnlock: () => void;
  onCancelPreview?: () => void;
}

type ScanState = 'idle' | 'scanning' | 'success' | 'failed';

export function FingerprintLockModal({
  open,
  userName,
  userEmail,
  onUnlock,
  onCancelPreview,
}: FingerprintLockModalProps) {
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [showPasswordFallback, setShowPasswordFallback] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const scanTimerRef = useRef<number | null>(null);
  const unlockTimerRef = useRef<number | null>(null);
  const isNative = isNativeBiometricPlatform();

  const clearTimers = () => {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (open) {
      clearTimers();
      setScanState('idle');
      setShowPasswordFallback(false);
      setPassword('');
      setShowPassword(false);
      setErrorMsg('');
    }
    return () => clearTimers();
  }, [open]);

  if (!open) return null;

  const handleStartScan = async () => {
    if (scanState === 'scanning' || scanState === 'success') return;
    clearTimers();
    setErrorMsg('');
    setScanState('scanning');

    if (isNative) {
      const res = await verifyNativeBiometric({
        title: 'Buka Kunci KamOjek',
        subtitle: 'Sidik jari, wajah, PIN, atau pola',
        description: 'Verifikasi identitas perangkat untuk membuka aplikasi KamOjek.',
        negativeButtonText: 'Gunakan kata sandi',
      });
      if (res.ok) {
        setScanState('success');
        unlockTimerRef.current = window.setTimeout(() => {
          onUnlock();
        }, 250);
      } else {
        setScanState('failed');
        setShowPasswordFallback(true);
        setErrorMsg(res.message || 'Verifikasi biometrik gagal atau dibatalkan. Gunakan kata sandi cadangan.');
      }
      return;
    }

    scanTimerRef.current = window.setTimeout(() => {
      setScanState('success');
      unlockTimerRef.current = window.setTimeout(() => {
        onUnlock();
      }, 450);
    }, 850);
  };

  const handleSimulateFailOrCancel = () => {
    clearTimers();
    setScanState('failed');
    setShowPasswordFallback(true);
    setErrorMsg(
      isNative
        ? 'Verifikasi dibatalkan. Gunakan kata sandi sebagai cadangan.'
        : 'Pemindaian sidik jari dibatalkan / gagal (Simulasi). Gunakan kata sandi sebagai cadangan.'
    );
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim().length < 6) {
      setErrorMsg('Kata sandi simulasi minimal 6 karakter.');
      return;
    }
    setErrorMsg('');
    setPassword('');
    setShowPassword(false);
    setScanState('success');
    unlockTimerRef.current = window.setTimeout(() => {
      onUnlock();
    }, 250);
  };

  return (
    <div
      className="fixed inset-0 z-[1350] bg-[#141414] text-white flex flex-col items-center justify-center p-5 overflow-y-auto animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kamoj-fingerprint-lock-title"
    >
      <div className="w-full max-w-[390px] rounded-3xl bg-[#1C1C1C] border border-white/12 p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <KamOjekLogo size="sm" />
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide border ${
              isNative
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
            }`}
          >
            {isNative ? (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{isNative ? 'Biometrik Perangkat' : 'Simulasi'}</span>
          </div>
          <h1
            id="kamoj-fingerprint-lock-title"
            className="text-xl font-extrabold text-white tracking-tight pt-0.5"
          >
            Layar Kunci KamOjek
          </h1>
          {(userName || userEmail) && (
            <p className="text-xs font-semibold text-white/75 truncate max-w-full">
              {userName || 'Pengguna KamOjek'}
              {userEmail ? ` · ${userEmail}` : ''}
            </p>
          )}
        </div>

        {/* Platform-specific info */}
        {isNative ? (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2.5 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-white/90 leading-relaxed font-medium">
              <strong className="text-white font-bold">Biometrik Asli Android:</strong> Gunakan sidik jari, wajah, PIN, atau pola perangkat Anda. Kata sandi cadangan tidak disimpan.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#2E1417] border border-[#E51E2B]/35 px-3.5 py-2.5 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[#FF6B74] shrink-0 mt-0.5" />
            <p className="text-[11px] text-white/90 leading-relaxed font-medium">
              <strong className="text-white font-bold">Mode Simulasi:</strong> Ini bukan pembaca sidik jari asli di web. Sensor biometrik asli aktif di APK Android native. Kata sandi cadangan tidak disimpan.
            </p>
          </div>
        )}

        {/* Fingerprint visual indicator */}
        <div className="flex flex-col items-center justify-center py-2 space-y-3">
          <div
            className={`w-24 h-24 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
              scanState === 'success'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : scanState === 'failed'
                  ? 'bg-red-500/20 border-[#E51E2B] text-[#FF6B74]'
                  : scanState === 'scanning'
                    ? 'bg-[#E51E2B]/20 border-[#E51E2B] text-white animate-pulse scale-105'
                    : 'bg-[#262626] border-white/20 text-white/90'
            }`}
          >
            {scanState === 'success' ? (
              <CheckCircle2 className="w-12 h-12" />
            ) : scanState === 'failed' ? (
              <XCircle className="w-12 h-12" />
            ) : (
              <Fingerprint className="w-12 h-12" />
            )}
          </div>
          <p className="text-xs font-semibold text-white/75 text-center">
            {scanState === 'scanning'
              ? isNative
                ? 'Menunggu verifikasi biometrik perangkat...'
                : 'Memindai sidik jari (Simulasi)...'
              : scanState === 'success'
                ? 'Berhasil! Membuka KamOjek...'
                : scanState === 'failed'
                  ? isNative
                    ? 'Verifikasi gagal / dibatalkan'
                    : 'Sidik jari gagal / dibatalkan (Simulasi)'
                  : isNative
                    ? 'Ketuk tombol di bawah untuk verifikasi sidik jari, wajah, PIN, atau pola'
                    : 'Tekan tombol di bawah untuk memindai sidik jari (Simulasi)'}
          </p>
        </div>

        {/* Primary actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={scanState === 'scanning' || scanState === 'success'}
            onClick={() => {
              handleStartScan().catch(() => {});
            }}
            className="w-full min-h-[52px] px-4 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99] kamoj-keep-white"
          >
            <Fingerprint className="w-5 h-5 shrink-0" />
            <span>
              {scanState === 'scanning'
                ? isNative
                  ? 'Memverifikasi...'
                  : 'Memindai... (Simulasi)'
                : isNative
                  ? 'Scan Sidik Jari / Biometrik'
                  : 'Scan Sidik Jari (Simulasi)'}
            </span>
          </button>

          {!isNative && (
            <button
              type="button"
              onClick={handleSimulateFailOrCancel}
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[#262626] hover:bg-[#323232] border border-white/12 text-white/90 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <XCircle className="w-4 h-4 text-[#FF6B74] shrink-0" />
              <span>{scanState === 'scanning' ? 'Batal Scan' : 'Simulasikan Gagal / Batal'}</span>
            </button>
          )}
        </div>

        {/* Fallback password toggle / form */}
        <div className="pt-2 border-t border-white/10 space-y-3">
          {!showPasswordFallback ? (
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setShowPasswordFallback(true);
              }}
              className="w-full min-h-[42px] rounded-2xl bg-transparent hover:bg-white/[0.06] text-white/85 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Lock className="w-3.5 h-3.5 text-[#FF6B74]" />
              <span>Gunakan kata sandi (fallback)</span>
            </button>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-3" noValidate>
              <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/15 focus-within:border-[#E51E2B]">
                <label
                  htmlFor="kamoj-fp-fallback-password"
                  className="block text-[11px] font-semibold text-white/75 mb-0.5"
                >
                  Kata sandi cadangan (Simulasi, min. 6 karakter)
                </label>
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-white/60 shrink-0" />
                  <input
                    id="kamoj-fp-fallback-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    autoComplete="off"
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Masukkan kata sandi"
                    className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="w-8 h-8 -mr-1 rounded-xl hover:bg-white/10 text-white/75 flex items-center justify-center shrink-0"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl bg-[#2F2F2F] hover:bg-[#3A3A3A] border border-white/15 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-4 h-4 text-[#E51E2B]" />
                <span>Masuk dengan Kata Sandi</span>
              </button>
            </form>
          )}

          {errorMsg && (
            <p className="text-xs font-bold text-[#FF6B74] text-center" role="alert">
              {errorMsg}
            </p>
          )}

          {onCancelPreview && (
            <button
              type="button"
              onClick={onCancelPreview}
              className="w-full py-1.5 text-[11px] font-semibold text-white/55 hover:text-white underline transition-colors"
            >
              Tutup pratinjau kunci
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
