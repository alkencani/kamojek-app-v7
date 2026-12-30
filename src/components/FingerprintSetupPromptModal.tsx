import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Fingerprint, Lock, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { KamOjekLogo } from './Icons';
import { isNativeBiometricPlatform, verifyNativeBiometric } from '../utils/biometric';

interface FingerprintSetupPromptModalProps {
  open: boolean;
  userName?: string;
  onEnable: () => void;
  onSkip: () => void;
}

type SetupScanState = 'idle' | 'scanning' | 'success' | 'failed';

export function FingerprintSetupPromptModal({
  open,
  userName,
  onEnable,
  onSkip,
}: FingerprintSetupPromptModalProps) {
  const [scanState, setScanState] = useState<SetupScanState>('idle');
  const [showPasswordFallback, setShowPasswordFallback] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const scanTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);
  const isNative = isNativeBiometricPlatform();

  const clearTimers = () => {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (doneTimerRef.current !== null) {
      window.clearTimeout(doneTimerRef.current);
      doneTimerRef.current = null;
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

  const handleActivateScan = async () => {
    if (scanState === 'scanning' || scanState === 'success') return;
    clearTimers();
    setErrorMsg('');
    setScanState('scanning');

    if (isNative) {
      const res = await verifyNativeBiometric({
        title: 'Aktifkan Kunci Biometrik KamOjek',
        subtitle: 'Sidik jari, wajah, PIN, atau pola',
        description: 'Aktifkan keamanan perangkat agar masuk ke KamOjek lebih cepat dan aman.',
        negativeButtonText: 'Gunakan kata sandi',
      });
      if (res.ok) {
        setScanState('success');
        doneTimerRef.current = window.setTimeout(() => {
          onEnable();
        }, 250);
      } else {
        setScanState('failed');
        setShowPasswordFallback(true);
        setErrorMsg(res.message || 'Aktivasi biometrik dibatalkan / gagal. Gunakan kata sandi cadangan atau tekan Lewati.');
      }
      return;
    }

    scanTimerRef.current = window.setTimeout(() => {
      setScanState('success');
      doneTimerRef.current = window.setTimeout(() => {
        onEnable();
      }, 450);
    }, 800);
  };

  const handleSimulateFail = () => {
    clearTimers();
    setScanState('failed');
    setShowPasswordFallback(true);
    setErrorMsg(
      isNative
        ? 'Gunakan kata sandi cadangan untuk mengaktifkan, atau tekan Lewati.'
        : 'Scan sidik jari gagal / dibatalkan (Simulasi). Gunakan kata sandi cadangan untuk mengaktifkan, atau tekan Lewati.'
    );
  };

  const handlePasswordEnable = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim().length < 6) {
      setErrorMsg('Kata sandi simulasi minimal 6 karakter.');
      return;
    }
    setErrorMsg('');
    setPassword('');
    setShowPassword(false);
    setScanState('success');
    doneTimerRef.current = window.setTimeout(() => {
      onEnable();
    }, 250);
  };

  return (
    <div
      className="fixed inset-0 z-[1340] bg-black/80 backdrop-blur-xs flex items-center justify-center p-5 overflow-y-auto animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kamoj-fp-setup-title"
    >
      <div className="w-full max-w-[390px] rounded-3xl bg-[#1C1C1C] border border-white/12 p-6 shadow-2xl space-y-4 text-white">
        <div className="flex flex-col items-center text-center space-y-2">
          <KamOjekLogo size="sm" />
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wide ${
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
          <h2
            id="kamoj-fp-setup-title"
            className="text-lg font-extrabold text-white tracking-tight pt-0.5"
          >
            Aktifkan Login Cepat &amp; Aman?
          </h2>
          <p className="text-xs text-white/75 leading-relaxed">
            {userName ? `Hai ${userName}, ` : ''}aktifkan kunci sandi atau biometrik{' '}
            {!isNative && <strong className="text-white">(Simulasi)</strong>} agar lebih aman saat aplikasi dibuka kembali. Bila Anda pilih <strong className="text-white">Lewati</strong>, aplikasi tidak dikunci dan langsung masuk otomatis.
          </p>
        </div>

        {isNative ? (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2.5 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-white/90 leading-relaxed font-medium">
              <strong className="text-white font-bold">Biometrik Asli Android:</strong> Mendukung sidik jari, wajah, PIN, atau pola bawaan HP. Kata sandi cadangan tidak disimpan.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#2E1417] border border-[#E51E2B]/35 px-3.5 py-2.5 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[#FF6B74] shrink-0 mt-0.5" />
            <p className="text-[11px] text-white/90 leading-relaxed font-medium">
              <strong className="text-white font-bold">Label Simulasi:</strong> Di web bukan sensor biometrik asli. Sidik jari asli aktif di APK Android native. Kata sandi tidak disimpan.
            </p>
          </div>
        )}

        <div className="flex flex-col items-center py-1 space-y-2">
          <div
            className={`w-20 h-20 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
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
              <CheckCircle2 className="w-10 h-10" />
            ) : scanState === 'failed' ? (
              <XCircle className="w-10 h-10" />
            ) : (
              <Fingerprint className="w-10 h-10" />
            )}
          </div>
          {scanState !== 'idle' && (
            <p className="text-xs font-semibold text-white/80 text-center">
              {scanState === 'scanning'
                ? 'Memindai sidik jari (Simulasi)...'
                : scanState === 'success'
                  ? 'Berhasil diaktifkan (Simulasi)!'
                  : 'Scan gagal / dibatalkan (Simulasi)'}
            </p>
          )}
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={scanState === 'scanning' || scanState === 'success'}
            onClick={() => {
              handleActivateScan().catch(() => {});
            }}
            className="w-full min-h-[50px] px-4 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors kamoj-keep-white"
          >
            <Fingerprint className="w-5 h-5 shrink-0" />
            <span>
              {scanState === 'scanning'
                ? isNative
                  ? 'Memverifikasi biometrik...'
                  : 'Memindai... (Simulasi)'
                : isNative
                  ? 'Aktifkan Biometrik Perangkat'
                  : 'Aktifkan & Scan Sidik Jari (Simulasi)'}
            </span>
          </button>

          {!showPasswordFallback ? (
            <button
              type="button"
              onClick={handleSimulateFail}
              className="w-full min-h-[42px] px-4 rounded-2xl bg-[#262626] hover:bg-[#323232] border border-white/12 text-white/85 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <Lock className="w-3.5 h-3.5 text-[#FF6B74] shrink-0" />
              <span>{isNative ? 'Gunakan Kata Sandi Cadangan' : 'Simulasikan Gagal / Pakai Kata Sandi'}</span>
            </button>
          ) : (
            <form onSubmit={handlePasswordEnable} className="space-y-2.5 pt-1" noValidate>
              <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/15 focus-within:border-[#E51E2B]">
                <label
                  htmlFor="kamoj-fp-setup-password"
                  className="block text-[11px] font-semibold text-white/75 mb-0.5"
                >
                  Kata sandi cadangan (Simulasi, min. 6 karakter)
                </label>
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-white/60 shrink-0" />
                  <input
                    id="kamoj-fp-setup-password"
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
                className="w-full min-h-[44px] rounded-2xl bg-[#2F2F2F] hover:bg-[#3A3A3A] border border-white/15 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-[#E51E2B]" />
                <span>Aktifkan dengan Kata Sandi</span>
              </button>
            </form>
          )}

          {errorMsg && (
            <p className="text-xs font-bold text-[#FF6B74] text-center" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              clearTimers();
              onSkip();
            }}
            className="w-full min-h-[46px] px-4 rounded-2xl bg-transparent hover:bg-white/[0.06] border border-white/15 text-white/90 font-bold text-sm transition-colors"
          >
            Lewati (tanpa kunci)
          </button>
        </div>
      </div>
    </div>
  );
}
