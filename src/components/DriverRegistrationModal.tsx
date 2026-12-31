import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileImage,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { VEHICLE_REAL_IMAGE_URLS } from './Icons';
import {
  DRIVER_DOC_META,
  buildSampleDocumentPreview,
} from '../data/admin';
import { INDONESIA_REGIONS } from '../data/indonesia';
import {
  DriverApplication,
  DriverDocKey,
  DriverDocumentPreview,
} from '../types';
import { formatShortDate } from '../utils/format';

interface DriverRegistrationModalProps {
  open: boolean;
  onClose: () => void;
  activeCityLabel: string;
  userDefaults: {
    name: string;
    email: string;
    phone: string;
  };
  applications: DriverApplication[];
  activeApplicationId: string | null;
  onSubmitApplication: (app: DriverApplication) => void;
}

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readAndCompressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('File gambar kosong atau tidak valid.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 760;
          const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
          const targetW = Math.max(1, Math.round((img.width || maxDim) * scale));
          const targetH = Math.max(1, Math.round((img.height || maxDim) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const compressed = canvas.toDataURL(outMime, 0.8);
          resolve(compressed || rawUrl);
        } catch {
          resolve(rawUrl);
        }
      };
      img.onerror = () => reject(new Error('File tidak dapat dimuat sebagai gambar.'));
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

function emptyDocuments(): Record<DriverDocKey, DriverDocumentPreview | null> {
  return {
    fotoDiri: null,
    ktp: null,
    sim: null,
    stnk: null,
    kendaraan: null,
  };
}

export function DriverRegistrationModal({
  open,
  onClose,
  activeCityLabel,
  userDefaults,
  applications,
  activeApplicationId,
  onSubmitApplication,
}: DriverRegistrationModalProps) {
  const existingApp = useMemo(
    () =>
      (activeApplicationId
        ? applications.find((a) => a.id === activeApplicationId)
        : undefined) || null,
    [applications, activeApplicationId]
  );

  const [viewMode, setViewMode] = useState<'form' | 'status'>(() =>
    existingApp ? 'status' : 'form'
  );

  const [fullName, setFullName] = useState(
    existingApp?.fullName || userDefaults.name || ''
  );
  const [nik, setNik] = useState(existingApp?.nik || '');
  const [phone, setPhone] = useState(
    existingApp?.phone || userDefaults.phone || ''
  );
  const [email, setEmail] = useState(
    existingApp?.email || userDefaults.email || ''
  );
  const [city, setCity] = useState(
    existingApp?.city || activeCityLabel || 'Jakarta'
  );
  const [address, setAddress] = useState(existingApp?.address || '');

  const [serviceType, setServiceType] = useState<'motor' | 'mobil' | 'kurir'>(
    existingApp?.serviceType || 'motor'
  );
  const [vehicleModel, setVehicleModel] = useState(
    existingApp?.vehicleModel || ''
  );
  const [vehicleYear, setVehicleYear] = useState(
    existingApp?.vehicleYear || '2023'
  );
  const [vehicleColor, setVehicleColor] = useState(
    existingApp?.vehicleColor || ''
  );
  const [plateNumber, setPlateNumber] = useState(
    existingApp?.plateNumber || ''
  );

  const [documents, setDocuments] = useState<
    Record<DriverDocKey, DriverDocumentPreview | null>
  >(existingApp?.documents || emptyDocuments());
  const [docErrors, setDocErrors] = useState<Partial<Record<DriverDocKey, string>>>(
    {}
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<DriverDocKey | null>(null);

  const fileInputRefs = useRef<Partial<Record<DriverDocKey, HTMLInputElement | null>>>(
    {}
  );

  useEffect(() => {
    if (!open) return;
    setViewMode(existingApp ? 'status' : 'form');
    if (existingApp) {
      setFullName(existingApp.fullName);
      setNik(existingApp.nik);
      setPhone(existingApp.phone);
      setEmail(existingApp.email);
      setCity(existingApp.city);
      setAddress(existingApp.address);
      setServiceType(existingApp.serviceType);
      setVehicleModel(existingApp.vehicleModel);
      setVehicleYear(existingApp.vehicleYear);
      setVehicleColor(existingApp.vehicleColor);
      setPlateNumber(existingApp.plateNumber);
      setDocuments(existingApp.documents);
    } else {
      setFullName(userDefaults.name || '');
      setEmail(userDefaults.email || '');
      setPhone(userDefaults.phone || '');
      setCity(activeCityLabel || 'Jakarta');
    }
    setDocErrors({});
    setFormError(null);
  }, [open, existingApp, activeCityLabel, userDefaults.name, userDefaults.email, userDefaults.phone]);

  if (!open) return null;

  const uploadedCount = DRIVER_DOC_META.filter((m) => Boolean(documents[m.key])).length;

  const handleFileChange = async (key: DriverDocKey, file: File | null) => {
    if (!file) return;
    setDocErrors((prev) => ({ ...prev, [key]: undefined }));

    const isValidType =
      ALLOWED_MIME_TYPES.has(file.type) || ALLOWED_EXTENSIONS.test(file.name);
    if (!isValidType) {
      setDocErrors((prev) => ({
        ...prev,
        [key]: 'Format tidak didukung. Gunakan gambar JPG, PNG, atau WebP.',
      }));
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setDocErrors((prev) => ({
        ...prev,
        [key]: `Ukuran file maksimal 2 MB (file Anda ${formatFileSize(file.size)}).`,
      }));
      return;
    }

    setUploadingKey(key);
    try {
      const dataUrl = await readAndCompressImage(file);
      const meta = DRIVER_DOC_META.find((m) => m.key === key)!;
      setDocuments((prev) => ({
        ...prev,
        [key]: {
          key,
          label: meta.label,
          fileName: file.name,
          mimeType: file.type || 'image/jpeg',
          sizeBytes: file.size,
          dataUrl,
          isSamplePlaceholder: false,
        },
      }));
    } catch (err) {
      setDocErrors((prev) => ({
        ...prev,
        [key]:
          err instanceof Error
            ? err.message
            : 'Gagal memproses gambar. Coba file JPG/PNG lain.',
      }));
    } finally {
      setUploadingKey(null);
    }
  };

  const handleFillSingleSample = (key: DriverDocKey) => {
    setDocErrors((prev) => ({ ...prev, [key]: undefined }));
    const owner = fullName.trim() || 'Mitra Contoh';
    setDocuments((prev) => ({
      ...prev,
      [key]: buildSampleDocumentPreview(key, owner),
    }));
  };

  const handleFillAllSamples = () => {
    const owner = fullName.trim() || 'Mitra Contoh';
    setDocErrors({});
    setDocuments({
      fotoDiri: buildSampleDocumentPreview('fotoDiri', owner),
      ktp: buildSampleDocumentPreview('ktp', owner),
      sim: buildSampleDocumentPreview('sim', owner),
      stnk: buildSampleDocumentPreview('stnk', owner),
      kendaraan: buildSampleDocumentPreview(
        'kendaraan',
        vehicleModel.trim() || 'Kendaraan Contoh'
      ),
    });
  };

  const handleFillDemoProfile = () => {
    setFullName((v) => v.trim() || 'Bima Sakti (Contoh)');
    setNik((v) => v.trim() || '3174010000009988');
    setPhone((v) => v.trim() || '081234560998');
    setEmail((v) => v.trim() || 'bima.contoh@kamojek.simulasi');
    setAddress((v) => v.trim() || `Jl. Merdeka Contoh No. 25, ${city}`);
    setVehicleModel((v) =>
      v.trim() ||
      (serviceType === 'mobil'
        ? 'Toyota Calya G'
        : serviceType === 'kurir'
          ? 'Honda Beat Street'
          : 'Yamaha NMAX 155')
    );
    setVehicleYear((v) => v.trim() || '2023');
    setVehicleColor((v) => v.trim() || 'Merah Hitam');
    setPlateNumber((v) => v.trim() || 'B 4920 KMO');
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim()) {
      setFormError('Nama lengkap (contoh) wajib diisi.');
      return;
    }
    const cleanNik = nik.replace(/\D/g, '');
    if (cleanNik.length !== 16) {
      setFormError('NIK simulasi harus terdiri dari 16 digit angka contoh (jangan gunakan NIK asli).');
      return;
    }
    if (phone.replace(/\D/g, '').length < 9) {
      setFormError('Nomor HP / WhatsApp contoh minimal 9 digit.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Alamat email contoh wajib valid.');
      return;
    }
    if (!city.trim() || !address.trim()) {
      setFormError('Kota operasi dan alamat domisili contoh wajib diisi.');
      return;
    }
    if (!vehicleModel.trim() || !vehicleColor.trim() || !plateNumber.trim()) {
      setFormError('Merk/model, warna, dan plat nomor kendaraan wajib diisi.');
      return;
    }
    const yearNum = Number(vehicleYear);
    if (!Number.isFinite(yearNum) || yearNum < 1995 || yearNum > 2027) {
      setFormError('Tahun kendaraan harus antara 1995 hingga 2027.');
      return;
    }

    const nextDocErrors: Partial<Record<DriverDocKey, string>> = {};
    let hasMissingDoc = false;
    DRIVER_DOC_META.forEach((m) => {
      if (!documents[m.key]) {
        nextDocErrors[m.key] = `Unggah gambar contoh ${m.label} atau ketuk "Pakai Contoh".`;
        hasMissingDoc = true;
      }
    });
    if (hasMissingDoc) {
      setDocErrors(nextDocErrors);
      setFormError('Lengkapi seluruh 5 gambar contoh dokumen (Foto Diri, KTP, SIM, STNK, Kendaraan).');
      return;
    }

    const nowIso = new Date().toISOString();
    const payload: DriverApplication = {
      id: existingApp?.id || `REG-${Date.now().toString().slice(-6)}`,
      createdAt: existingApp?.createdAt || nowIso,
      updatedAt: nowIso,
      status: 'menunggu',
      adminNote: undefined,
      reviewedAt: undefined,
      fullName: fullName.trim(),
      nik: cleanNik,
      phone: phone.trim(),
      email: email.trim(),
      city: city.trim(),
      address: address.trim(),
      serviceType,
      vehicleModel: vehicleModel.trim(),
      vehicleYear: vehicleYear.trim(),
      vehicleColor: vehicleColor.trim(),
      plateNumber: plateNumber.trim().toUpperCase(),
      documents,
      isSample: true,
    };

    onSubmitApplication(payload);
    setViewMode('status');
  };

  const statusMeta = existingApp
    ? existingApp.status === 'disetujui'
      ? {
          label: 'Disetujui Admin',
          bg: 'bg-[#16A34A]/15 border-[#22C55E]/50 text-[#22C55E]',
          icon: <CheckCircle2 className="w-5 h-5 text-[#22C55E]" />,
          desc: 'Pendaftaran simulasi Anda disetujui Admin dan mitra sudah ditambahkan ke daftar driver aktif.',
        }
      : existingApp.status === 'ditolak'
        ? {
            label: 'Ditolak Admin',
            bg: 'bg-[#3A191C] border-[#E51E2B]/55 text-[#FF6B74]',
            icon: <XCircle className="w-5 h-5 text-[#E51E2B]" />,
            desc:
              existingApp.adminNote ||
              'Pendaftaran simulasi ditolak oleh Admin. Perbarui data atau gambar contoh lalu kirim ulang.',
          }
        : {
            label: 'Menunggu Verifikasi Admin',
            bg: 'bg-[#F59E0B]/15 border-[#F59E0B]/50 text-[#F59E0B]',
            icon: <Clock className="w-5 h-5 text-[#F59E0B]" />,
            desc: 'Berkas simulasi Anda sedang menunggu peninjauan di Admin Dashboard → Tab Driver → Verifikasi Pendaftar.',
          }
    : null;

  return (
    <div
      className="fixed inset-0 z-[1150] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Daftar Jadi Driver Simulasi"
    >
      <div className="w-full max-w-[660px] h-[94dvh] sm:h-auto sm:max-h-[90dvh] bg-[#181818] text-white rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/15 shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        {/* Header */}
        <header className="shrink-0 px-4 sm:px-5 py-3.5 bg-[#1C1C1C] border-b border-white/12 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                Daftar Jadi Driver
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-[#2E1417] border border-[#E51E2B]/45 text-[10px] font-extrabold text-[#FF6B74]">
                Simulasi
              </span>
            </div>
            <p className="text-[11px] font-semibold text-white/70 truncate mt-0.5">
              Pendaftaran mitra contoh · Disimpan lokal untuk verifikasi Admin
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali dari pendaftaran driver"
            className="h-10 px-3 shrink-0 rounded-full bg-[#262626] hover:bg-[#343434] border border-white/12 flex items-center justify-center text-white shrink-0 transition-colors"
          >
            <span className="text-xs font-bold">Kembali</span>
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          {/* Mandatory Non-Real Document Warning Banner */}
          <div className="rounded-2xl bg-[#3A191C] border border-[#E51E2B]/55 p-3.5 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#E51E2B] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-white/90">
              <div className="font-extrabold text-[#FF6B74]">
                PERINGATAN MODE SIMULASI · JANGAN UPLOAD DOKUMEN ASLI
              </div>
              <p className="mt-0.5 text-white/85">
                Formulir ini hanya simulasi UI lokal. <strong>Jangan unggah foto KTP, SIM, STNK, atau data pribadi asli.</strong> Gunakan foto contoh, gambar dummy, atau tombol <em>Pakai Contoh</em> yang sudah tersedia.
              </p>
            </div>
          </div>

          {/* Toggle between Status View & Form View if an application already exists */}
          {existingApp && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#242424] border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('status')}
                className={`min-h-[38px] rounded-xl text-xs font-extrabold transition-colors ${
                  viewMode === 'status'
                    ? 'bg-[#E51E2B] text-white kamoj-keep-white'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Status Verifikasi
              </button>
              <button
                type="button"
                onClick={() => setViewMode('form')}
                className={`min-h-[38px] rounded-xl text-xs font-extrabold transition-colors ${
                  viewMode === 'form'
                    ? 'bg-[#E51E2B] text-white kamoj-keep-white'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Edit / Kirim Ulang
              </button>
            </div>
          )}

          {/* STATUS VIEW */}
          {viewMode === 'status' && existingApp && statusMeta && (
            <div className="space-y-4">
              <div className={`rounded-2xl border p-4 space-y-2 ${statusMeta.bg}`}>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    {statusMeta.icon}
                    <span className="text-sm font-extrabold">{statusMeta.label}</span>
                  </div>
                  <span className="text-[11px] font-mono font-bold opacity-85">
                    {existingApp.id}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-white/90">{statusMeta.desc}</p>
                <div className="text-[11px] text-white/70 tabular-nums">
                  Dikirim: {formatShortDate(existingApp.updatedAt)}
                  {existingApp.reviewedAt ? ` · Ditinjau: ${formatShortDate(existingApp.reviewedAt)}` : ''}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#242424] border border-white/12 p-3.5 space-y-1.5 text-xs">
                  <div className="text-[11px] font-extrabold text-[#FF6B74] uppercase tracking-wide">
                    Data Diri (Simulasi)
                  </div>
                  <div className="font-extrabold text-sm text-white">{existingApp.fullName}</div>
                  <div className="text-white/75 tabular-nums">NIK Contoh: {existingApp.nik}</div>
                  <div className="text-white/75 tabular-nums">HP: {existingApp.phone}</div>
                  <div className="text-white/75 truncate">Email: {existingApp.email}</div>
                  <div className="text-white/75">
                    {existingApp.city} · {existingApp.address}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#242424] border border-white/12 p-3.5 space-y-1.5 text-xs">
                  <div className="text-[11px] font-extrabold text-[#FF6B74] uppercase tracking-wide">
                    Kendaraan (Simulasi)
                  </div>
                  <div className="font-extrabold text-sm text-white">
                    {existingApp.vehicleModel} ({existingApp.vehicleYear})
                  </div>
                  <div className="text-white/75 uppercase font-mono font-bold">
                    Plat: {existingApp.plateNumber}
                  </div>
                  <div className="text-white/75 capitalize">
                    Layanan: {existingApp.serviceType} · Warna: {existingApp.vehicleColor}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#242424] border border-white/12 p-3.5 space-y-2.5">
                <div className="text-xs font-extrabold text-white">
                  Pratinjau 5 Gambar Contoh Terunggah
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {DRIVER_DOC_META.map((meta) => {
                    const doc = existingApp.documents[meta.key];
                    return (
                      <div
                        key={meta.key}
                        className="rounded-xl bg-[#181818] border border-white/12 overflow-hidden"
                      >
                        <div className="aspect-[4/3] bg-[#141414] flex items-center justify-center overflow-hidden">
                          {doc ? (
                            <img
                              src={doc.dataUrl}
                              alt={meta.label}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FileImage className="w-5 h-5 text-white/35" />
                          )}
                        </div>
                        <div className="p-1.5 text-[10px] font-bold text-white/85 truncate text-center">
                          {meta.label.replace(' (Contoh)', '')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setViewMode('form')}
                  className="flex-1 min-h-[46px] px-4 rounded-2xl bg-[#262626] hover:bg-[#323232] border border-white/12 text-xs font-extrabold text-white flex items-center justify-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Edit Data &amp; Kirim Ulang</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] px-6 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white transition-colors kamoj-keep-white"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}

          {/* FORM VIEW */}
          {viewMode === 'form' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Quick Demo Fill Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/12">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                  <Sparkles className="w-4 h-4 text-[#E51E2B] shrink-0" />
                  <span>Isi cepat data contoh untuk mencoba alur pendaftaran</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleFillDemoProfile();
                    handleFillAllSamples();
                  }}
                  className="min-h-[34px] px-3 rounded-xl bg-[#2E1417] hover:bg-[#3A191D] border border-[#E51E2B]/45 text-[11px] font-extrabold text-[#FF6B74] transition-colors"
                >
                  Isi Data &amp; Gambar Contoh
                </button>
              </div>

              {/* 1. DATA DIRI */}
              <section className="rounded-2xl bg-[#212121] border border-white/12 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#E51E2B]" />
                  <h3 className="text-sm font-extrabold text-white">
                    1. Data Diri Calon Mitra (Simulasi)
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">
                      Nama Lengkap (Contoh) *
                    </span>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Mis. Bima Sakti (Contoh)"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">
                      NIK Contoh (16 digit, bukan NIK asli) *
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={16}
                      value={nik}
                      onChange={(e) => setNik(e.target.value.replace(/\D/g, '').slice(0, 16))}
                      placeholder="Contoh: 3174010000001234"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white tabular-nums placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">
                      Nomor HP / WhatsApp *
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Contoh: 081234560001"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white tabular-nums placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">
                      Email (Simulasi) *
                    </span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama.contoh@kamojek.simulasi"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">Kota Operasi *</span>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white focus:outline-none focus:border-[#E51E2B]"
                    >
                      {Array.from(
                        new Set([activeCityLabel, ...INDONESIA_REGIONS.map((r) => r.name)])
                      )
                        .filter(Boolean)
                        .map((cityName) => (
                          <option key={cityName} value={cityName} className="bg-[#1A1A1A]">
                            {cityName}
                          </option>
                        ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">
                      Alamat Domisili (Contoh) *
                    </span>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Jl. Contoh Merdeka No. 10"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>
                </div>
              </section>

              {/* 2. DATA KENDARAAN */}
              <section className="rounded-2xl bg-[#212121] border border-white/12 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <img
                    src={VEHICLE_REAL_IMAGE_URLS[serviceType === 'mobil' ? 'mobil' : 'motor']}
                    alt="Kendaraan KamOjek"
                    className="w-7 h-5 rounded object-cover border border-white/15 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <h3 className="text-sm font-extrabold text-white">
                    2. Data Kendaraan (Simulasi)
                  </h3>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-white/80 mb-1.5">
                    Jenis Layanan *
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'motor',
                          label: 'Motor',
                          visual: (
                            <img
                              src={VEHICLE_REAL_IMAGE_URLS.motor}
                              alt="Motor KamOjek"
                              className="w-7 h-5 rounded object-cover shrink-0"
                              referrerPolicy="no-referrer"
                            />
                          ),
                        },
                        {
                          id: 'mobil',
                          label: 'Mobil',
                          visual: (
                            <img
                              src={VEHICLE_REAL_IMAGE_URLS.mobil}
                              alt="Mobil KamOjek"
                              className="w-7 h-5 rounded object-cover shrink-0"
                              referrerPolicy="no-referrer"
                            />
                          ),
                        },
                        {
                          id: 'kurir',
                          label: 'Kurir',
                          visual: <Package className="w-4 h-4 shrink-0" />,
                        },
                      ] as const
                    ).map((opt) => {
                      const active = serviceType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setServiceType(opt.id)}
                          className={`min-h-[42px] rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                            active
                              ? 'bg-[#2B1518] border-[#E51E2B] text-white'
                              : 'bg-[#282828] border-white/12 text-white/80 hover:bg-[#323232]'
                          }`}
                        >
                          {opt.visual}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">
                      Merk &amp; Model Kendaraan *
                    </span>
                    <input
                      type="text"
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="Mis. Honda Vario 160 / Avanza"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">Plat Nomor *</span>
                    <input
                      type="text"
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                      placeholder="Mis. B 4821 KMO"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-mono font-bold uppercase text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">Tahun *</span>
                    <input
                      type="number"
                      min="1995"
                      max="2027"
                      value={vehicleYear}
                      onChange={(e) => setVehicleYear(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white/80">Warna Kendaraan *</span>
                    <input
                      type="text"
                      value={vehicleColor}
                      onChange={(e) => setVehicleColor(e.target.value)}
                      placeholder="Mis. Hitam Merah"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#282828] border border-white/12 text-xs font-semibold text-white placeholder:text-white/40 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </label>
                </div>
              </section>

              {/* 3. UPLOAD 5 GAMBAR CONTOH DOKUMEN */}
              <section className="rounded-2xl bg-[#212121] border border-white/12 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#E51E2B]" />
                      <h3 className="text-sm font-extrabold text-white">
                        3. Upload Gambar Contoh ({uploadedCount}/5)
                      </h3>
                    </div>
                    <p className="text-[11px] text-white/70 mt-0.5">
                      Format JPG / PNG / WebP · Maks 2 MB per file · <strong>Jangan upload dokumen asli</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleFillAllSamples}
                    className="min-h-[34px] px-3 rounded-xl bg-[#262626] hover:bg-[#323232] border border-white/15 text-[11px] font-bold text-white transition-colors"
                  >
                    Isi 5 Gambar Contoh
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {DRIVER_DOC_META.map((meta) => {
                    const doc = documents[meta.key];
                    const err = docErrors[meta.key];
                    const isBusy = uploadingKey === meta.key;

                    return (
                      <div
                        key={meta.key}
                        className={`rounded-2xl bg-[#181818] border p-3 space-y-2.5 ${
                          err ? 'border-[#E51E2B]' : 'border-white/12'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-extrabold text-white">
                                {meta.label}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#2E1417] border border-[#E51E2B]/40 text-[9.5px] font-extrabold text-[#FF6B74]">
                                Simulasi
                              </span>
                            </div>
                            <div className="text-[10.5px] text-white/65 leading-snug mt-0.5">
                              {meta.hint}
                            </div>
                          </div>
                        </div>

                        <input
                          ref={(el) => {
                            fileInputRefs.current[meta.key] = el;
                          }}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            e.target.value = '';
                            handleFileChange(meta.key, f);
                          }}
                        />

                        {doc ? (
                          <div className="space-y-2">
                            <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-[#141414] border border-white/12">
                              <img
                                src={doc.dataUrl}
                                alt={`Pratinjau ${meta.label}`}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/75 text-white text-[9.5px] font-extrabold kamoj-keep-white">
                                CONTOH / SIMULASI
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[10.5px] text-white/75">
                              <span className="truncate font-semibold">{doc.fileName}</span>
                              <span className="tabular-nums shrink-0">
                                {formatFileSize(doc.sizeBytes)}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => fileInputRefs.current[meta.key]?.click()}
                                className="min-h-[36px] rounded-xl bg-[#262626] hover:bg-[#323232] border border-white/12 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Ganti</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDocuments((prev) => ({ ...prev, [meta.key]: null }));
                                  setDocErrors((prev) => ({ ...prev, [meta.key]: undefined }));
                                }}
                                className="min-h-[36px] rounded-xl bg-[#3A2020] hover:bg-[#4A2828] border border-[#E51E2B]/35 text-xs font-bold text-[#FCA5A5] flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => fileInputRefs.current[meta.key]?.click()}
                              className="w-full min-h-[84px] rounded-xl border border-dashed border-white/25 hover:border-[#E51E2B] bg-[#222222] hover:bg-[#282828] flex flex-col items-center justify-center gap-1.5 p-3 text-center transition-colors"
                            >
                              <Upload className="w-5 h-5 text-[#E51E2B]" />
                              <span className="text-xs font-bold text-white">
                                {isBusy ? 'Memproses gambar...' : 'Pilih Gambar Contoh'}
                              </span>
                              <span className="text-[10px] text-white/60">
                                JPG / PNG / WebP · Maks 2 MB
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFillSingleSample(meta.key)}
                              className="w-full min-h-[34px] rounded-xl bg-[#262626] hover:bg-[#323232] border border-white/10 text-[11px] font-bold text-white/85 transition-colors"
                            >
                              Pakai Gambar Contoh Bawaan
                            </button>
                          </div>
                        )}

                        {err && (
                          <p className="text-[11px] font-bold text-[#FF6B74] leading-snug">
                            {err}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {formError && (
                <div className="rounded-2xl bg-[#3A191C] border border-[#E51E2B]/60 p-3 text-xs font-bold text-[#FCA5A5]">
                  {formError}
                </div>
              )}

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-5 rounded-2xl bg-[#262626] hover:bg-[#323232] border border-white/12 text-xs font-bold text-white transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] px-5 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(229,30,43,0.3)] transition-colors kamoj-keep-white"
                >
                  Kirim Pendaftaran Simulasi
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
