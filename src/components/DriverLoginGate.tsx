import React, { useState } from 'react';
import { ArrowLeft, Car, Eye, EyeOff, Lock, LogIn, Mail, ShieldAlert, Sun, Moon } from 'lucide-react';
import { AdminDriver, DriverApplication } from '../types';
import { AppTheme } from '../hooks/useTheme';
import { isBackendConfigured, kamojekApi, setAuthToken } from '../lib/api';

interface DriverLoginGateProps {
  drivers: AdminDriver[];
  driverApplications: DriverApplication[];
  activeCityLabel: string;
  theme: AppTheme;
  onToggleTheme: () => void;
  onAuthenticated: (driver: AdminDriver) => void;
  onBackToCustomer: () => void;
}

export function DriverLoginGate({
  drivers,
  driverApplications,
  activeCityLabel,
  theme,
  onToggleTheme,
  onAuthenticated,
  onBackToCustomer,
}: DriverLoginGateProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Registered drivers allowed to sign in (local simulation: AdminDriver list + approved applications)
  const registeredDrivers = React.useMemo(() => {
    const map = new Map<string, AdminDriver>();
    for (const d of drivers) {
      const e = (d.email || '').trim().toLowerCase();
      if (e) {
        map.set(e, d);
      }
    }
    for (const app of driverApplications) {
      if (app.status !== 'disetujui') continue;
      const e = (app.email || '').trim().toLowerCase();
      if (!e || map.has(e)) continue;
      const serviceText =
        app.serviceType === 'mobil' ? 'Mobil' : app.serviceType === 'kurir' ? 'Kurir' : 'Motor';
      map.set(e, {
        id: `drv-app-${app.id}`,
        name: app.fullName,
        email: app.email,
        vehicle: `${app.vehicleModel} (${serviceText})`,
        plate: app.plateNumber,
        rating: 4.95,
        city: app.city,
        phone: app.phone,
        status: 'online',
        isSample: true,
      });
    }
    return Array.from(map.entries()).map(([normalizedEmail, driver]) => ({
      email: normalizedEmail,
      driver,
    }));
  }, [drivers, driverApplications]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();

    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setErrorMsg('Masukkan email driver terdaftar yang valid.');
      return;
    }
    if (trimmedPassword.length < 6) {
      setErrorMsg('Kata sandi driver minimal 6 karakter.');
      return;
    }

    setErrorMsg('');

    // Real backend mode if VITE_API_URL is configured
    if (isBackendConfigured()) {
      setBusy(true);
      try {
        const res = await kamojekApi.login(normalizedEmail, trimmedPassword);
        if (res.user.role !== 'driver' && res.user.role !== 'admin') {
          setErrorMsg('Akun ini bukan akun Driver terdaftar.');
          setBusy(false);
          return;
        }
        setAuthToken(res.token);
        const matched = registeredDrivers.find((r) => r.email === normalizedEmail)?.driver;
        setPassword('');
        onAuthenticated(
          matched || {
            id: res.user.id,
            name: res.user.full_name || res.user.email,
            email: res.user.email,
            vehicle: 'Kendaraan Driver Terdaftar',
            plate: '-',
            rating: 4.9,
            city: activeCityLabel,
            phone: res.user.phone || '-',
            status: 'online',
            isSample: true,
          }
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Login driver gagal.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Local simulation mode: strictly check email is registered & approved
    const pendingMatch = driverApplications.find(
      (a) => a.email.trim().toLowerCase() === normalizedEmail && a.status !== 'disetujui'
    );
    if (pendingMatch) {
      setErrorMsg(
        pendingMatch.status === 'ditolak'
          ? 'Pendaftaran email driver ini ditolak admin. Hubungi admin untuk verifikasi ulang.'
          : 'Email driver masih Menunggu Verifikasi admin dan belum dapat masuk Mode Driver.'
      );
      return;
    }

    const match = registeredDrivers.find((r) => r.email === normalizedEmail);
    if (!match) {
      setErrorMsg(
        'Email driver tidak terdaftar. Hanya driver yang sudah terdaftar/disetujui admin yang dapat masuk.'
      );
      return;
    }

    setPassword('');
    setShowPassword(false);
    onAuthenticated(match.driver);
  };

  return (
    <div className="fixed inset-0 z-[960] bg-[#141414] text-white flex flex-col overflow-y-auto">
      <header className="shrink-0 bg-[#181818] border-b border-white/12 px-4 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToCustomer}
          className="min-h-[40px] px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/12 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Beranda Customer</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
          className="h-10 px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/12 text-xs font-bold text-white flex items-center gap-1.5 transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5 text-[#E51E2B]" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-[#E51E2B]" />
          )}
          <span className="hidden sm:inline">{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
        </button>
      </header>

      <div className="flex-1 flex items-center justify-center p-5">
        <div className="w-full max-w-[400px] rounded-3xl bg-[#1C1C1C] border border-white/12 p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E51E2B] text-white flex items-center justify-center shrink-0 kamoj-keep-white">
              <Car className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-extrabold text-white tracking-tight">Login Mode Driver</h1>
                {!isBackendConfigured() && (
                  <span className="px-2 py-0.5 rounded-md bg-[#2E1417] border border-[#E51E2B]/40 text-[10px] font-extrabold text-[#FF6B74]">
                    Simulasi
                  </span>
                )}
              </div>
              <p className="text-xs text-white/70 mt-0.5">
                Wajib email &amp; kata sandi driver terdaftar.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#2E1417] border border-[#E51E2B]/35 px-3 py-2.5 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-[#FF6B74] shrink-0 mt-0.5" />
            <p className="text-[11px] text-white/90 leading-relaxed font-medium">
              {isBackendConfigured()
                ? 'Terhubung ke backend KamOjek: akun diverifikasi di server dengan peran driver.'
                : 'Simulasi lokal: gunakan email driver terdaftar di bawah & sandi simulasi min. 6 karakter (jangan pakai sandi asli).'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/12 focus-within:border-[#E51E2B]">
              <label htmlFor="drv-login-email" className="block text-[11px] font-semibold text-white/75 mb-0.5">
                Email Driver Terdaftar
              </label>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-white/60 shrink-0" />
                <input
                  id="drv-login-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="nama@driver.kamojek.id"
                  className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none"
                />
              </div>
            </div>

            <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/12 focus-within:border-[#E51E2B]">
              <label htmlFor="drv-login-password" className="block text-[11px] font-semibold text-white/75 mb-0.5">
                Kata Sandi Driver
              </label>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-white/60 shrink-0" />
                <input
                  id="drv-login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoComplete="off"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="Minimal 6 karakter"
                  className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none min-w-0"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  className="w-8 h-8 -mr-1 rounded-xl hover:bg-white/10 text-white/75 flex items-center justify-center shrink-0"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs font-bold text-[#FF6B74]" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors kamoj-keep-white"
            >
              <LogIn className="w-4 h-4" />
              <span>{busy ? 'Memverifikasi...' : 'Masuk Mode Driver'}</span>
            </button>
          </form>

          {!isBackendConfigured() && registeredDrivers.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="text-[11px] font-bold text-white/70">
                Email driver contoh terdaftar (ketuk untuk isi email):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {registeredDrivers.slice(0, 4).map(({ email: regEmail, driver }) => (
                  <button
                    key={regEmail}
                    type="button"
                    onClick={() => {
                      setEmail(regEmail);
                      setErrorMsg('');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-[#242424] hover:bg-[#2F2F2F] border border-white/12 text-[11px] font-semibold text-white/85 transition-colors text-left"
                  >
                    <span className="font-bold text-white">{driver.name.split(' ')[0]}</span>
                    <span className="text-white/55"> · {regEmail}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
