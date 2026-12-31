import React, { useState, useRef } from 'react';
import {
  Bike,
  Car,
  Package,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowLeft,
  X,
  Upload,
  FileImage,
  Trash2,
  HelpCircle,
  AlertTriangle,
  LogIn,
  User,
  Check,
} from 'lucide-react';
import { DriverApplication, DriverDocKey, DriverDocumentPreview } from '../types';
import { formatRupiah } from '../utils/format';import { VehiclePhoto } from './VehiclePhotos';

interface DriverModeHubModalProps {
  open: boolean;
  onClose: () => void;
  onOpenLogin: () => void;
  onExitToCustomer: () => void;
  activeCityLabel: string;
  userDefaults: {
    name: string;
    email: string;
    phone: string;
  };
  onSubmitApplication: (app: DriverApplication) => void;
}

export function DriverModeHubModal({
  open,
  onClose,
  onOpenLogin,
  onExitToCustomer,
  activeCityLabel,
  userDefaults,
  onSubmitApplication,
}: DriverModeHubModalProps) {
  const [flowState, setFlowState] = useState<'hub' | 'vehicle_select' | 'pengemudi_wizard' | 'kurir_wizard' | 'success'>('hub');
  const [selectedVehicleType, setSelectedVehicleType] = useState<'mobil' | 'motor'>('motor');
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [confirmBackOpen, setConfirmBackOpen] = useState<boolean>(false);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);

  // Form Data States for Pengemudi (6 steps) & Kurir (3 steps)
  const [formData, setFormData] = useState({
    firstName: userDefaults.name.split(' ')[0] || '',
    fullName: userDefaults.name || '',
    birthDate: '1995-05-12',
    phone: userDefaults.phone || '',
    email: userDefaults.email || '',
    nik: '',
    simNumber: '',
    simExpiry: '2028-12-31',
    skckExpiry: '2028-06-30',
    vehicleBrand: 'Honda Vario / Toyota Calya',
    vehiclePlate: 'B 1234 KMO',
    vehicleYear: '2023',
    vehicleColor: 'Hitam',
    bankName: 'BCA / QRIS',
    bankAccount: '1234567890',
    agreed: true,
  });

  const [documents, setDocuments] = useState<Record<string, DriverDocumentPreview | null>>({
    fotoDiri: null,
    simDepan: null,
    skck: null,
    stnk: null,
    ktp: null,
  });

  const [docError, setDocError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const renderDocUpload = (key: string, label: string) => (<div className="space-y-2"><p className="text-xs font-bold text-slate-700">{label} <span className="text-rose-500">*</span></p><div className="flex items-center gap-3"><label htmlFor={`doc-${key}-gallery`} className="w-24 h-24 shrink-0 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden text-emerald-700">{documents[key]?.dataUrl ? <img src={documents[key].dataUrl} alt={label} className="w-full h-full object-cover" /> : <><span className="text-3xl leading-none">+</span><span className="text-[10px] font-bold mt-1">Upload</span></>}</label><div className="flex-1 space-y-2"><label htmlFor={`doc-${key}-gallery`} className="block text-center px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">{documents[key] ? 'Ganti dari Galeri' : 'Pilih dari Galeri'}</label><label htmlFor={`doc-${key}-camera`} className="block text-center px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">Ambil Foto Kamera</label>{documents[key] && <button type="button" onClick={() => setDocuments((p) => ({ ...p, [key]: null }))} className="w-full px-3 py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold">Hapus Foto</button>}</div></div>{documents[key]?.fileName && <p className="text-[11px] text-slate-500 truncate">{documents[key].fileName}</p>}<p className="text-[11px] text-slate-400">JPG, PNG, atau WebP, maksimal 5 MB.</p><input id={`doc-${key}-gallery`} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { handleFileUpload(key, e.target.files?.[0] || null); e.target.value = ''; }} /><input id={`doc-${key}-camera`} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(e) => { handleFileUpload(key, e.target.files?.[0] || null); e.target.value = ''; }} /></div>); const totalSteps = flowState === 'pengemudi_wizard' ? 6 : flowState === 'kurir_wizard' ? 3 : 1;

  const handleFileUpload = (key: string, file: File | null) => {
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { setStepError('Format foto harus JPG, PNG, atau WebP.'); return; } if (file.size > 5*1024*1024) { setStepError('Ukuran foto maksimal 5 MB.'); return; } setStepError(null); setDocError(null); const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setDocuments((prev) => ({
        ...prev,
        [key]: {
          key: key as DriverDocKey,
          label: key,
          fileName: file.name,
          mimeType: file.type || 'image/jpeg',
          sizeBytes: file.size,
          dataUrl,
          isSamplePlaceholder: false,
        },
      }));
      setDocError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleNextStep = () => {
    setStepError(null);
    if (flowState === 'pengemudi_wizard') {
      if (currentStep === 1) {
        if (!formData.firstName.trim() || !formData.fullName.trim() || !formData.birthDate) {
          setStepError('Semua field informasi pribadi wajib diisi.');
          return;
        }
      } else if (currentStep === 2) {
        if (!documents.fotoDiri) {
          setStepError('Foto profil wajib diunggah.');
          return;
        }
      } else if (currentStep === 3) {
        if (!formData.simNumber.trim() || !formData.simExpiry) {
          setStepError('Nomor SIM dan tanggal habis masa berlaku wajib diisi.');
          return;
        }
      } else if (currentStep === 4) {
        if (!formData.vehiclePlate.trim() || !formData.vehicleBrand.trim()) {
          setStepError('Plat nomor dan merek kendaraan wajib diisi.');
          return;
        }
      } else if (currentStep === 5) {
        if (!documents.ktp) {
          setStepError('Dokumen KTP wajib diunggah.');
          return;
        }
      }

      if (currentStep < 6) {
        setCurrentStep((s) => s + 1);
      } else {
        submitFinalApplication('pengemudi');
      }
    } else if (flowState === 'kurir_wizard') {
      if (currentStep === 1) {
        if (!formData.firstName.trim() || !formData.fullName.trim() || !documents.fotoDiri) {
          setStepError('Nama dan foto profil wajib diisi/diunggah.');
          return;
        }
      } else if (currentStep === 2) {
        if (!formData.simNumber.trim()) {
          setStepError('Nomor SIM wajib diisi.');
          return;
        }
      }

      if (currentStep < 3) {
        setCurrentStep((s) => s + 1);
      } else {
        submitFinalApplication('kurir');
      }
    }
  };

  const submitFinalApplication = (type: 'pengemudi' | 'kurir') => {
    const nowIso = new Date().toISOString();
    const appPayload: DriverApplication = {
      id: `REG-${type.toUpperCase()}-${Date.now().toString().slice(-6)}`,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'menunggu',
      fullName: formData.fullName,
      nik: formData.nik || '3174010000009988',
      phone: formData.phone || '08123456789',
      email: formData.email || 'mitra@kamojek.id',
      city: activeCityLabel,
      address: 'Jl. Raya KamOjek No. 1',
      serviceType: type === 'kurir' ? 'kurir' : selectedVehicleType,
      vehicleModel: formData.vehicleBrand,
      vehicleYear: formData.vehicleYear,
      vehicleColor: formData.vehicleColor,
      plateNumber: formData.vehiclePlate,
      documents: {
        fotoDiri: documents.fotoDiri,
        ktp: documents.ktp || documents.fotoDiri,
        sim: documents.simDepan || documents.fotoDiri,
        stnk: documents.stnk || documents.fotoDiri,
        kendaraan: documents.fotoDiri,
      },
      isSample: true,
    };
    onSubmitApplication(appPayload);
    setFlowState('success');
  };

  return (
    <div className="fixed inset-0 z-[1200] bg-black/80 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-[520px] h-[100dvh] sm:h-auto sm:max-h-[92dvh] bg-white text-slate-900 rounded-none sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        
        {/* HUB MENU VIEW */}
        {flowState === 'hub' && (
          <>
            <header className="shrink-0 px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E51E2B] text-white flex items-center justify-center font-extrabold kamoj-keep-white">
                  K
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Mode Driver KamOjek</h2>
                  <p className="text-xs text-slate-500">Pilih layanan kemitraan &amp; penghasilan fleksibel</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50">
              {/* Large Light Green Card */}
              <div className="rounded-3xl bg-[#DCFCE7] border border-[#22C55E]/35 p-5 text-[#14532D] space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-2xl bg-[#22C55E] text-white flex items-center justify-center font-extrabold shrink-0 kamoj-keep-white">
                    <ShieldCheck className="w-6 h-6" />
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-[#14532D]">
                      Dapatkan penghasilan bersama kami
                    </h3>
                    <p className="text-xs font-semibold opacity-85">
                      Bergabung resmi sebagai Mitra KamOjek seluruh Indonesia.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="p-2.5 rounded-2xl bg-white/70 border border-[#22C55E]/20 text-center">
                    <div className="text-[11px] font-extrabold text-[#166534]">Jam kerja</div>
                    <div className="text-xs font-bold text-slate-800 mt-0.5">Fleksibel</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/70 border border-[#22C55E]/20 text-center">
                    <div className="text-[11px] font-extrabold text-[#166534]">Harga</div>
                    <div className="text-xs font-bold text-slate-800 mt-0.5">Dari Anda</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/70 border border-[#22C55E]/20 text-center">
                    <div className="text-[11px] font-extrabold text-[#166534]">Potongan</div>
                    <div className="text-xs font-bold text-slate-800 mt-0.5">Kecil &amp; Transparan</div>
                  </div>
                </div>
              </div>

              {/* Two White Cards: Pengemudi & Kurir */}
              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  onClick={() => setFlowState('vehicle_select')}
                  className="w-full text-left rounded-3xl bg-white hover:bg-slate-50 border border-slate-200/80 p-4.5 flex items-center justify-between gap-4 transition-all shadow-xs group"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-rose-50 text-[#E51E2B] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Car className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900">Pengemudi (Motor &amp; Mobil)</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Antar penumpang dengan tawar tarif fleksibel</p>
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold">
                    →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedVehicleType('motor');
                    setCurrentStep(1);
                    setFlowState('kurir_wizard');
                  }}
                  className="w-full text-left rounded-3xl bg-white hover:bg-slate-50 border border-slate-200/80 p-4.5 flex items-center justify-between gap-4 transition-all shadow-xs group"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#16A34A] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Package className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900">Kurir Pengiriman Barang</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Kirim paket kilat, dokumen &amp; makanan</p>
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold">
                    →
                  </span>
                </button>
              </div>

              {/* Action Buttons: Saya sudah memiliki akun & Masuk ke mode penumpang */}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLogin();
                  }}
                  className="w-full min-h-[48px] rounded-2xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-extrabold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <LogIn className="w-4 h-4 text-[#E51E2B]" />
                  <span>Saya sudah memiliki akun</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExitToCustomer();
                  }}
                  className="w-full min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-xs flex items-center justify-center gap-2 transition-colors kamoj-keep-white shadow-md"
                >
                  <User className="w-4 h-4" />
                  <span>Masuk ke mode penumpang</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* VEHICLE SELECT FOR PENGEMUDI */}
        {flowState === 'vehicle_select' && (
          <>
            <header className="shrink-0 px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
              <button
                type="button"
                onClick={() => setFlowState('hub')}
                className="text-xs font-extrabold text-slate-600 hover:text-slate-900 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
              <h3 className="text-sm font-extrabold text-slate-900">Pilih Jenis Kendaraan</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="flex-1 p-6 flex flex-col justify-center space-y-4 bg-slate-50">
              <div className="text-center space-y-1 pb-2">
                <h4 className="text-lg font-extrabold text-slate-900">Kendaraan apa yang Anda gunakan?</h4>
                <p className="text-xs text-slate-500">Pilihan ini akan menentukan jenis order yang masuk ke akun Anda.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedVehicleType('motor')}
                  className={`p-3 sm:p-5 rounded-3xl border-2 text-center transition-all ${
                    selectedVehicleType === 'motor'
                      ? 'border-[#E51E2B] bg-rose-50/50 shadow-md'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span className="mb-3 block"><VehiclePhoto type="motor" className="h-28 sm:h-36" /></span>
                  <div className="text-sm font-extrabold text-slate-900">Motor</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Ojek &amp; Kurir Cepat</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedVehicleType('mobil')}
                  className={`p-3 sm:p-5 rounded-3xl border-2 text-center transition-all ${
                    selectedVehicleType === 'mobil'
                      ? 'border-[#E51E2B] bg-rose-50/50 shadow-md'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span className="mb-3 block"><VehiclePhoto type="mobil" className="h-28 sm:h-36" /></span>
                  <div className="text-sm font-extrabold text-slate-900">Mobil</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Kenyamanan Maksimal</div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCurrentStep(1);
                  setFlowState('pengemudi_wizard');
                }}
                className="w-full min-h-[50px] rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-extrabold text-sm shadow-[0_4px_14px_rgba(22,163,74,0.3)] transition-colors kamoj-keep-white mt-4"
              >
                Lanjutkan Pendaftaran ({selectedVehicleType.toUpperCase()})
              </button>
            </div>
          </>
        )}

        {/* WIZARD FOR PENGEMUDI (6 STEPS) & KURIR (3 STEPS) */}
        {(flowState === 'pengemudi_wizard' || flowState === 'kurir_wizard') && (
          <>
            <header className="shrink-0 px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-white">
              <button
                type="button"
                onClick={() => {
                  if (currentStep > 1) {
                    setConfirmBackOpen(true);
                  } else {
                    setFlowState('hub');
                  }
                }}
                className="text-xs font-extrabold text-slate-600 hover:text-slate-900 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>

              <div className="text-center">
                <div className="text-xs font-extrabold text-slate-900">
                  {flowState === 'pengemudi_wizard' ? 'Daftar Pengemudi' : 'Daftar Kurir'}
                </div>
                <div className="text-[10px] font-semibold text-slate-500 tabular-nums">
                  Langkah {currentStep} dari {totalSteps}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHelpOpen(true)}
                  className="text-xs font-extrabold text-[#2563EB] hover:underline flex items-center gap-1"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span className="hidden sm:inline">Bantuan</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors ml-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Progress Bar */}
            <div className="w-full bg-slate-100 h-1.5">
              <div
                className="bg-[#16A34A] h-1.5 transition-all duration-300"
                style={{ width: `${(currentStep / totalSteps) * 100}%` }}
              />
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-white text-slate-900">
              {/* STEP CONTENT */}
              {flowState === 'pengemudi_wizard' && (
                <>
                  {currentStep === 1 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">1. Informasi Pribadi</h3>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Nama Depan *</span>
                        <input
                          type="text"
                          value={formData.firstName}
                          onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Nama Lengkap Sesuai KTP *</span>
                        <input
                          type="text"
                          value={formData.fullName}
                          onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Tanggal Lahir *</span>
                        <input
                          type="date"
                          value={formData.birthDate}
                          onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>
                    </div>
                  )}

                  {currentStep === 2 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">2. Foto Profil</h3>
                      <p className="text-xs text-slate-500">Unggah foto wajah tampak depan yang jelas dan rapi.</p>
                      <div className="rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center space-y-3 bg-slate-50">
                        {documents.fotoDiri ? (
                          <div className="space-y-2">
                            <img src={documents.fotoDiri.dataUrl} alt="Foto Profil" className="w-28 h-28 object-cover rounded-full mx-auto shadow-md" />
                            <div className="text-xs font-bold text-slate-700">{documents.fotoDiri.fileName}</div>
                          </div>
                        ) : (
                          <Upload className="w-10 h-10 text-slate-400 mx-auto" />
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          ref={fileInputRef}
                          className="hidden"
                          onChange={(e) => handleFileUpload('fotoDiri', e.target.files?.[0] || null)}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[42px] px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors"
                        >
                          {documents.fotoDiri ? 'Ganti Foto Profil' : 'Upload Foto Profil'}
                        </button>
                      </div>
                    </div>
                  )}

                  {currentStep === 3 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">3. Informasi SIM</h3>{renderDocUpload('simDepan', 'Foto SIM bagian depan')}
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Nomor SIM *</span>
                        <input
                          type="text"
                          value={formData.simNumber}
                          onChange={(e) => setFormData({ ...formData, simNumber: e.target.value })}
                          placeholder="Contoh: 1234-5678-9012"
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Masa Berlaku SIM *</span>
                        <input
                          type="date"
                          value={formData.simExpiry}
                          onChange={(e) => setFormData({ ...formData, simExpiry: e.target.value })}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>
                    </div>
                  )}

                  {currentStep === 4 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">4. Dokumen Kendaraan</h3>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Plat Nomor Kendaraan *</span>
                        <input
                          type="text"
                          value={formData.vehiclePlate}
                          onChange={(e) => setFormData({ ...formData, vehiclePlate: e.target.value.toUpperCase() })}
                          placeholder="B 1234 KMO"
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono font-bold text-slate-900 uppercase focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Merek &amp; Model *</span>
                        <input
                          type="text"
                          value={formData.vehicleBrand}
                          onChange={(e) => setFormData({ ...formData, vehicleBrand: e.target.value })}
                          placeholder="Honda Vario / Toyota Avanza"
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>
                    </div>
                  )}

                  {currentStep === 5 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">5. Dokumen Pribadi (KTP)</h3>
                      <p className="text-xs text-slate-500">Unggah foto KTP asli atau dokumen identitas pendukung.</p>
                      <div className="rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center space-y-3 bg-slate-50">
                        {documents.ktp ? (
                          <div className="text-xs font-bold text-emerald-600">Terunggah: {documents.ktp.fileName}</div>
                        ) : (
                          <Upload className="w-10 h-10 text-slate-400 mx-auto" />
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          ref={fileInputRef}
                          className="hidden"
                          onChange={(e) => handleFileUpload('ktp', e.target.files?.[0] || null)}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[42px] px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors"
                        >
                          Pilih Dokumen KTP
                        </button>
                      </div>
                    </div>
                  )}

                  {currentStep === 6 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">6. Rekening &amp; Verifikasi Akhir</h3>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Nomor Rekening / QRIS *</span>
                        <input
                          type="text"
                          value={formData.bankAccount}
                          onChange={(e) => setFormData({ ...formData, bankAccount: e.target.value })}
                          placeholder="BCA 1234567890"
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={formData.agreed}
                          onChange={(e) => setFormData({ ...formData, agreed: e.target.checked })}
                          className="mt-1"
                        />
                        <span className="text-xs text-slate-700 leading-relaxed">
                          Saya menyatakan seluruh data dan dokumen yang diberikan adalah benar dan siap mematuhi syarat ketentuan Mitra KamOjek.
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {flowState === 'kurir_wizard' && (
                <>
                  {currentStep === 1 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">1. Foto Profil &amp; Nama Kurir</h3>{renderDocUpload('fotoDiri', 'Foto profil')}<div><label className="text-xs font-bold text-slate-700">Tanggal lahir</label><input type="date" value={formData.birthDate} onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })} className="w-full mt-1 px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-semibold outline-none focus:border-emerald-500" /></div>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Nama Depan *</span>
                        <input
                          type="text"
                          value={formData.firstName}
                          onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Nama Lengkap *</span>
                        <input
                          type="text"
                          value={formData.fullName}
                          onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900"
                        />
                      </label>
                    </div>
                  )}

                  {currentStep === 2 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">2. Dokumen SIM &amp; SKCK</h3>{renderDocUpload('simDepan', 'Foto SIM bagian depan')}{renderDocUpload('skck', 'Foto SKCK')}<div><label className="text-xs font-bold text-slate-700">Tanggal habis SIM</label><input type="date" value={formData.simExpiry} onChange={(e) => setFormData({ ...formData, simExpiry: e.target.value })} className="w-full mt-1 px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-semibold outline-none focus:border-emerald-500" /></div><div><label className="text-xs font-bold text-slate-700">Tanggal habis SKCK</label><input type="date" value={formData.skckExpiry} onChange={(e) => setFormData({ ...formData, skckExpiry: e.target.value })} className="w-full mt-1 px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-semibold outline-none focus:border-emerald-500" /></div>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Nomor SIM *</span>
                        <input
                          type="text"
                          value={formData.simNumber}
                          onChange={(e) => setFormData({ ...formData, simNumber: e.target.value })}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900"
                        />
                      </label>
                    </div>
                  )}

                  {currentStep === 3 && (
                    <div className="space-y-3.5">
                      <h3 className="text-base font-extrabold text-slate-900">3. Kendaraan &amp; Rekening Kurir</h3>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Plat Kendaraan Kurir *</span>
                        <input
                          type="text"
                          value={formData.vehiclePlate}
                          onChange={(e) => setFormData({ ...formData, vehiclePlate: e.target.value })}
                          className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-900"
                        />
                      </label>
                    </div>
                  )}
                </>
              )}

              {stepError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {stepError}
                </div>
              )}

              <button
                type="button"
                onClick={handleNextStep}
                className="w-full min-h-[50px] rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-extrabold text-sm shadow-[0_4px_14px_rgba(22,163,74,0.3)] transition-colors kamoj-keep-white mt-6"
              >
                {currentStep === totalSteps ? 'Kirim Pendaftaran Mitra' : 'Selanjutnya'}
              </button>
            </div>
          </>
        )}

        {/* SUCCESS VIEW */}
        {flowState === 'success' && (
          <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-4 bg-white">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#16A34A] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">Pendaftaran Berhasil Dikirim!</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Data pendaftaran Anda telah tersimpan di sistem KamOjek. Admin akan segera meninjau dan mengaktifkan akun Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-xs transition-colors kamoj-keep-white"
            >
              Selesai &amp; Kembali
            </button>
          </div>
        )}

        {/* BOTTOM CONFIRMATION POPUP FOR UNSAVED CHANGES */}
        {confirmBackOpen && (
          <div className="fixed inset-0 z-[1300] bg-black/60 flex items-end justify-center p-4 animate-fade-in">
            <div className="w-full max-w-[400px] bg-white rounded-3xl p-5 shadow-2xl space-y-4 animate-slide-up">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">Kembali ke langkah sebelumnya?</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Perubahan yang belum disimpan akan hilang.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmBackOpen(false)}
                  className="min-h-[44px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs"
                >
                  Batalkan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmBackOpen(false);
                    setCurrentStep((s) => Math.max(1, s - 1));
                  }}
                  className="min-h-[44px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-xs kamoj-keep-white"
                >
                  Kembali
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BANTUAN MODAL */}
        {helpOpen && (
          <div className="fixed inset-0 z-[1300] bg-black/60 flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-[360px] bg-white rounded-3xl p-5 shadow-2xl space-y-4">
              <h4 className="text-sm font-extrabold text-[#2563EB]">Bantuan Pendaftaran Mitra</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pastikan dokumen dan data diri yang dimasukkan sesuai dengan identitas resmi Anda. Hubungi dukungan KamOjek jika mengalami kendala unggah foto.
              </p>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="w-full min-h-[44px] rounded-2xl bg-[#2563EB] text-white font-extrabold text-xs"
              >
                Tutup Bantuan
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
