import React, { useState } from 'react';
import { LogIn, Mail, Lock, Eye, EyeOff, User, CheckSquare, Square, Trash2, ShieldAlert, ArrowRight } from 'lucide-react';
import { RememberedUser } from '../types';
import { KamOjekLogo } from './Icons';

interface SessionGateScreenProps {
  open: boolean;
  justLoggedOut: boolean;
  rememberedUser: RememberedUser | null;
  rememberEnabled: boolean;
  forceLoginForm?: boolean;
  onCancel?: () => void;
  onToggleRemember: (next: boolean) => void;
  onQuickLogin: (account: RememberedUser) => void;
  onForgetRemembered: () => void;
  onManualLogin: (info: { name: string; email: string; phone?: string; remember: boolean }) => void;
  onOpenOnboarding: () => void;
}

export function SessionGateScreen({
  open,
  justLoggedOut,
  rememberedUser,
  rememberEnabled,
  forceLoginForm = false,
  onCancel,
  onToggleRemember,
  onQuickLogin,
  onForgetRemembered,
  onManualLogin,
  onOpenOnboarding,
}: SessionGateScreenProps) {
  const [mode, setMode] = useState<'choice' | 'login'>(
    !forceLoginForm && rememberedUser ? 'choice' : 'login'
  );
  const [name, setName] = useState(forceLoginForm ? '' : rememberedUser?.name || '');
  const [email, setEmail] = useState(forceLoginForm ? '' : rememberedUser?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  React.useEffect(() => {
    if (open) {
      setMode(!forceLoginForm && rememberedUser ? 'choice' : 'login');
      setName(forceLoginForm ? '' : rememberedUser?.name || '');
      setEmail(forceLoginForm ? '' : rememberedUser?.email || '');
      setPassword('');
      setShowPassword(false);
      setErrorMsg('');
    }
  }, [open, rememberedUser, forceLoginForm]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) {
      setErrorMsg('Masukkan nama lengkap atau panggilan Anda.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }
    if (password.trim().length < 6) {
      setErrorMsg('Kata sandi simulasi minimal 6 karakter.');
      return;
    }
    setErrorMsg('');
    setPassword('');
    setShowPassword(false);
    onManualLogin({
      name: trimmedName,
      email: trimmedEmail,
      phone: rememberedUser?.phone,
      remember: rememberEnabled,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[1300] bg-[#141414] text-white flex flex-col items-center justify-center p-5 overflow-y-auto animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kamoj-session-gate-title"
    >
      <div className="w-full max-w-[400px] rounded-3xl bg-[#1C1C1C] border border-white/12 p-6 shadow-2xl space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <KamOjekLogo size="md" showTagline />
          <h1
            id="kamoj-session-gate-title"
            className="text-xl font-extrabold text-white tracking-tight pt-1"
          >
            {forceLoginForm
              ? 'Ganti akun KamOjek'
              : justLoggedOut
                ? 'Anda telah keluar dari KamOjek'
                : 'Masuk ke KamOjek'}
          </h1>
          <p className="text-xs text-white/70 leading-relaxed max-w-[320px]">
            {forceLoginForm
              ? 'Masukkan nama, email, dan kata sandi akun baru Anda.'
              : justLoggedOut
                ? 'Akun tetap tersimpan di perangkat Anda.'
                : 'Akun Anda akan diingat otomatis sehingga saat dibuka lagi langsung masuk tanpa login ulang.'}
          </p>
        </div>

        {/* Choice View (when remembered account exists) */}
        {mode === 'choice' && rememberedUser ? (
          <div className="space-y-3.5">
            <div className="rounded-2xl bg-[#242424] border border-white/12 p-4 flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-[#3A2835] border-2 border-[#E51E2B]/60 flex items-center justify-center text-lg font-extrabold text-white shrink-0">
                {(rememberedUser.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold text-[#FF6B74]">Akun diingat (tanpa sandi)</div>
                <div className="text-sm font-extrabold text-white truncate mt-0.5">
                  {rememberedUser.name || 'Pengguna KamOjek'}
                </div>
                <div className="text-xs text-white/70 truncate">
                  {rememberedUser.email || rememberedUser.phone || 'Akun lokal'}
                </div>
              </div>
              <button
                type="button"
                onClick={onForgetRemembered}
                aria-label="Hapus akun tersimpan"
                title="Hapus akun tersimpan"
                className="w-9 h-9 rounded-xl bg-[#2E1417] hover:bg-[#3A191D] text-[#FF6B74] flex items-center justify-center shrink-0 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onQuickLogin(rememberedUser)}
              className="w-full min-h-[52px] px-4 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99] kamoj-keep-white"
            >
              <span>Langsung Masuk sebagai {(rememberedUser.name || 'Pengguna').split(' ')[0]}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setPassword('');
                setMode('login');
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-[#262626] hover:bg-[#323232] border border-white/12 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Login lagi / Ganti akun</span>
            </button>

            <button
              type="button"
              onClick={onOpenOnboarding}
              className="w-full min-h-[44px] px-4 rounded-2xl bg-transparent hover:bg-white/[0.05] text-white/75 font-semibold text-xs transition-colors"
            >
              Masuk dengan Nomor HP / Google (Onboarding)
            </button>
          </div>
        ) : (
          /* Manual Login Form */
          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div className="rounded-2xl bg-[#2E1417] border border-[#E51E2B]/35 px-3 py-2 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FF6B74] shrink-0 mt-0.5" />
              <p className="text-[11px] text-white/90 leading-relaxed font-medium">
                <strong className="text-white font-bold">Simulasi lokal:</strong> kata sandi tidak pernah disimpan. Hanya nama/email yang diingat bila opsi aktif.
              </p>
            </div>

            <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/12 focus-within:border-[#E51E2B]">
              <label htmlFor="gate-name" className="block text-[11px] font-semibold text-white/75 mb-0.5">
                Nama lengkap
              </label>
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-white/60 shrink-0" />
                <input
                  id="gate-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none"
                />
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/12 focus-within:border-[#E51E2B]">
              <label htmlFor="gate-email" className="block text-[11px] font-semibold text-white/75 mb-0.5">
                Email akun
              </label>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-white/60 shrink-0" />
                <input
                  id="gate-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="nama@email.com"
                  className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none"
                />
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/12 focus-within:border-[#E51E2B]">
              <label htmlFor="gate-password" className="block text-[11px] font-semibold text-white/75 mb-0.5">
                Kata sandi (min. 6 karakter)
              </label>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-white/60 shrink-0" />
                <input
                  id="gate-password"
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
              type="button"
              onClick={() => onToggleRemember(!rememberEnabled)}
              className="w-full flex items-center gap-2.5 px-1 py-1 text-left text-xs font-semibold text-white/85 hover:text-white"
            >
              {rememberEnabled ? (
                <CheckSquare className="w-4 h-4 text-[#E51E2B] shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-white/50 shrink-0" />
              )}
              <span>Ingat akun ini (agar bisa langsung masuk saat buka aplikasi lagi)</span>
            </button>

            {errorMsg && (
              <p className="text-xs font-bold text-[#FF6B74]" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors kamoj-keep-white"
            >
              <LogIn className="w-4 h-4" />
              <span>Masuk Sekarang</span>
            </button>

            <div className="flex items-center justify-between gap-2 pt-1">
              {onCancel ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="text-xs font-bold text-white/75 hover:text-white underline"
                >
                  Batal
                </button>
              ) : rememberedUser ? (
                <button
                  type="button"
                  onClick={() => setMode('choice')}
                  className="text-xs font-bold text-white/75 hover:text-white underline"
                >
                  Kembali ke akun diingat
                </button>
              ) : null}
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="text-xs font-bold text-[#FF6B74] hover:text-white underline ml-auto"
              >
                Login HP / Google
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
