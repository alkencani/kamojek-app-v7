import {
  AdminAccount,
  AdminAuditCategory,
  AdminAuditLogEntry,
  AdminDriver,
  AdminOrderService,
  AdminPromo,
  AdminRole,
  AdminSampleCustomer,
  AdminSeedOrder,
  AdminUnifiedOrderStatus,
  DriverApplication,
  DriverDocKey,
  DriverDocumentPreview,
  DriverReview,
} from '../types';

export const DRIVER_RATING_TAGS = ['Ramah', 'Cepat', 'Aman', 'Bersih'] as const;

export const DEFAULT_APP_COMMISSION_PERCENT = 15;

export function calculateDriverCommission(grossFare: number, commissionPercent: number) {
  const safeGross = Math.max(0, Math.round(grossFare));
  const clampedPct = Math.min(50, Math.max(0, Number.isFinite(commissionPercent) ? commissionPercent : 15));
  const commissionAmount = Math.round((safeGross * clampedPct) / 100);
  const netEarnings = Math.max(0, safeGross - commissionAmount);
  return {
    grossFare: safeGross,
    commissionPercent: clampedPct,
    commissionAmount,
    netEarnings,
  };
}

export const DRIVER_DOC_META: {
  key: DriverDocKey;
  label: string;
  hint: string;
  sampleCode: string;
}[] = [
  {
    key: 'fotoDiri',
    label: 'Foto Diri (Contoh)',
    hint: 'Swafoto wajah jelas · gunakan foto contoh, bukan foto sensitif',
    sampleCode: 'FOTO-DIRI-CONTOH',
  },
  {
    key: 'ktp',
    label: 'KTP (Contoh)',
    hint: 'Jangan upload KTP asli — gunakan gambar dummy/contoh',
    sampleCode: 'KTP-SIMULASI-000',
  },
  {
    key: 'sim',
    label: 'SIM (Contoh)',
    hint: 'Jangan upload SIM asli — gunakan gambar dummy/contoh',
    sampleCode: 'SIM-C-SIMULASI',
  },
  {
    key: 'stnk',
    label: 'STNK (Contoh)',
    hint: 'Jangan upload STNK asli — gunakan gambar dummy/contoh',
    sampleCode: 'STNK-SIMULASI',
  },
  {
    key: 'kendaraan',
    label: 'Foto Kendaraan (Contoh)',
    hint: 'Foto motor/mobil contoh tampak depan & plat simulasi',
    sampleCode: 'ARMADA-CONTOH',
  },
];

export function createSampleDocSvgDataUrl(
  title: string,
  subtitle: string,
  accentHex = '#E51E2B'
): string {
  const safeTitle = title.replace(/[<>&"']/g, '');
  const safeSub = subtitle.replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1E293B"/>
        <stop offset="100%" stop-color="#0F172A"/>
      </linearGradient>
    </defs>
    <rect width="480" height="300" rx="18" fill="url(#bg)"/>
    <rect x="14" y="14" width="452" height="272" rx="12" fill="none" stroke="${accentHex}" stroke-width="2" stroke-dasharray="8 6"/>
    <rect x="30" y="28" width="166" height="28" rx="14" fill="${accentHex}"/>
    <text x="113" y="46" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#FFFFFF" text-anchor="middle">CONTOH / SIMULASI</text>
    <text x="30" y="102" font-family="system-ui, sans-serif" font-size="24" font-weight="800" fill="#FFFFFF">${safeTitle}</text>
    <text x="30" y="132" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#CBD5E1">${safeSub}</text>
    <rect x="30" y="164" width="240" height="14" rx="7" fill="#334155"/>
    <rect x="30" y="190" width="180" height="14" rx="7" fill="#334155"/>
    <rect x="30" y="232" width="420" height="32" rx="8" fill="rgba(229,30,43,0.16)"/>
    <text x="240" y="253" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#FCA5A5" text-anchor="middle">BUKAN DOKUMEN ASLI · HANYA UNTUK SIMULASI KAMOJEK</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildSampleDocumentPreview(
  key: DriverDocKey,
  ownerName = 'Mitra Contoh'
): DriverDocumentPreview {
  const meta = DRIVER_DOC_META.find((m) => m.key === key) || DRIVER_DOC_META[0];
  const dataUrl = createSampleDocSvgDataUrl(meta.label, `${meta.sampleCode} · ${ownerName}`);
  return {
    key,
    label: meta.label,
    fileName: `${key}-contoh-simulasi.svg`,
    mimeType: 'image/svg+xml',
    sizeBytes: dataUrl.length,
    dataUrl,
    isSamplePlaceholder: true,
  };
}


export const ADMIN_SERVICE_LABELS: Record<AdminOrderService, string> = {
  motor: 'Motor',
  mobil: 'Mobil',
  kurir: 'Kurir',
  food: 'Food',
  jual_desain: 'Jual Desain',
  jasa_desain: 'Jasa Desain',
  jual_ebook: 'Jual Ebook',
  jual_video: 'Jual Video',
  jasa_video: 'Jasa Video',
};

export const ADMIN_ORDER_STATUS_META: Record<
  AdminUnifiedOrderStatus,
  { label: string; className: string }
> = {
  baru: { label: 'Baru', className: 'text-amber-300' },
  diproses: { label: 'Diproses', className: 'text-[#FF8A92]' },
  selesai: { label: 'Selesai', className: 'text-emerald-400' },
  dibatalkan: { label: 'Dibatalkan', className: 'text-red-400' },
};

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

export const DEFAULT_ADMIN_SEED_ORDERS: AdminSeedOrder[] = [
  {
    id: 'MTR-204101',
    createdAt: hoursAgo(0.4),
    service: 'motor',
    customerName: 'Raka Pratama',
    city: 'Jakarta',
    routeOrItem: 'Stasiun Gambir → Kemang Raya',
    driverName: 'Andi Saputra',
    amount: 24000,
    paymentMethod: 'QRIS',
    status: 'baru',
    notes: 'Contoh order Motor — jemput pintu timur.',
    isSample: true,
  },
  {
    id: 'MTR-204088',
    createdAt: hoursAgo(2.1),
    service: 'motor',
    customerName: 'Siti Rahma',
    city: 'Bandung',
    routeOrItem: 'Dago Atas → Braga',
    driverName: 'Deni Kurniawan',
    amount: 16500,
    paymentMethod: 'TUNAI',
    status: 'selesai',
    isSample: true,
  },
  {
    id: 'MBL-309212',
    createdAt: hoursAgo(0.8),
    service: 'mobil',
    customerName: 'Hendra Wijaya',
    city: 'Surabaya',
    routeOrItem: 'Tunjungan Plaza → Bandara Juanda',
    driverName: 'Budi Hartono',
    amount: 78000,
    paymentMethod: 'QRIS',
    status: 'diproses',
    notes: 'Contoh order Mobil — 2 koper kabin.',
    isSample: true,
  },
  {
    id: 'MBL-309195',
    createdAt: hoursAgo(4.5),
    service: 'mobil',
    customerName: 'Dewi Lestari',
    city: 'Yogyakarta',
    routeOrItem: 'Malioboro → Sleman City Hall',
    driverName: 'Rizky Hidayat',
    amount: 54000,
    paymentMethod: 'TUNAI',
    status: 'selesai',
    isSample: true,
  },
  {
    id: 'KRR-412004',
    createdAt: hoursAgo(1.1),
    service: 'kurir',
    customerName: 'Toko Sinar Jaya',
    city: 'Medan',
    routeOrItem: 'Paket dokumen S · Medan Baru → Helvetia',
    driverName: 'Fajar Ramadhan',
    amount: 21000,
    paymentMethod: 'QRIS',
    status: 'diproses',
    notes: 'Contoh order Kurir — titip di resepsionis.',
    isSample: true,
  },
  {
    id: 'KRR-411990',
    createdAt: hoursAgo(6.0),
    service: 'kurir',
    customerName: 'Nadia Putri',
    city: 'Makassar',
    routeOrItem: 'Kaos ukuran M · Panakkukang → Losari',
    driverName: 'Arif Rahman',
    amount: 19500,
    paymentMethod: 'TUNAI',
    status: 'dibatalkan',
    notes: 'Contoh pembatalan penerima tidak di tempat.',
    isSample: true,
  },
  {
    id: 'KMF-518220',
    createdAt: hoursAgo(0.6),
    service: 'food',
    customerName: 'Yusuf Maulana',
    city: 'Denpasar',
    routeOrItem: 'Warung Nusantara · 2× Nasi Ayam Merah',
    driverName: 'Made Wirawan',
    amount: 61000,
    paymentMethod: 'QRIS',
    status: 'baru',
    notes: 'Contoh order Food — sambal dipisah.',
    isSample: true,
  },
  {
    id: 'KMF-518185',
    createdAt: hoursAgo(3.2),
    service: 'food',
    customerName: 'Clara Anggraini',
    city: 'Bandung',
    routeOrItem: 'Kopi Sudut Kota · 2× Es Kopi Susu',
    driverName: 'Deni Kurniawan',
    amount: 46000,
    paymentMethod: 'TUNAI',
    status: 'selesai',
    isSample: true,
  },
];

export const DEFAULT_ADMIN_DRIVERS: AdminDriver[] = [
  {
    id: 'drv-01',
    name: 'Andi Saputra',
    vehicle: 'Honda Vario 160 (Motor)',
    plate: 'B 4821 KMO',
    email: 'andi.saputra@driver.kamojek.id',
    rating: 4.92,
    city: 'Jakarta',
    phone: '081210001001',
    status: 'online',
    isSample: true,
  },
  {
    id: 'drv-02',
    name: 'Budi Hartono',
    email: 'budi.hartono@driver.kamojek.id',
    vehicle: 'Toyota Avanza (Mobil)',
    plate: 'L 1932 KMJ',
    rating: 4.88,
    city: 'Surabaya',
    phone: '081210001002',
    status: 'sibuk',
    isSample: true,
  },
  {
    id: 'drv-03',
    name: 'Deni Kurniawan',
    email: 'deni.kurniawan@driver.kamojek.id',
    vehicle: 'Yamaha NMAX (Motor)',
    plate: 'D 6104 KMO',
    rating: 4.95,
    city: 'Bandung',
    phone: '081210001003',
    status: 'online',
    isSample: true,
  },
  {
    id: 'drv-04',
    name: 'Rizky Hidayat',
    email: 'rizky.hidayat@driver.kamojek.id',
    vehicle: 'Daihatsu Xenia (Mobil)',
    plate: 'AB 1408 KMJ',
    rating: 4.85,
    city: 'Yogyakarta',
    phone: '081210001004',
    status: 'offline',
    isSample: true,
  },
  {
    id: 'drv-05',
    name: 'Fajar Ramadhan',
    email: 'fajar.ramadhan@driver.kamojek.id',
    vehicle: 'Honda Beat (Kurir/Motor)',
    plate: 'BK 3729 KMO',
    rating: 4.9,
    city: 'Medan',
    phone: '081210001005',
    status: 'sibuk',
    isSample: true,
  },
  {
    id: 'drv-06',
    name: 'Arif Rahman',
    email: 'arif.rahman@driver.kamojek.id',
    vehicle: 'Honda Scoopy (Motor)',
    plate: 'DD 2841 KMO',
    rating: 4.87,
    city: 'Makassar',
    phone: '081210001006',
    status: 'online',
    isSample: true,
  },
  {
    id: 'drv-07',
    name: 'Made Wirawan',
    email: 'made.wirawan@driver.kamojek.id',
    vehicle: 'Yamaha Aerox (Food/Motor)',
    plate: 'DK 5520 KMO',
    rating: 4.96,
    city: 'Denpasar',
    phone: '081210001007',
    status: 'online',
    isSample: true,
  },
  {
    id: 'drv-08',
    name: 'Yohanes Tabuni',
    email: 'yohanes.tabuni@driver.kamojek.id',
    vehicle: 'Honda PCX (Motor)',
    plate: 'PA 7012 KMO',
    rating: 4.91,
    city: 'Timika',
    phone: '081210001008',
    status: 'offline',
    isSample: true,
  },
];

export const DEFAULT_ADMIN_PROMOS: AdminPromo[] = [
  {
    id: 'prm-01',
    code: 'KAMOJHEMAT',
    title: 'Hemat Perjalanan Harian',
    discountPercent: 15,
    services: ['motor', 'mobil'],
    validUntil: '2027-01-31',
    active: true,
    isSample: true,
  },
  {
    id: 'prm-02',
    code: 'FOODSERU',
    title: 'Diskon Pesan Makan Lokal',
    discountPercent: 20,
    services: ['food'],
    validUntil: '2027-02-15',
    active: true,
    isSample: true,
  },
  {
    id: 'prm-03',
    code: 'DESAIN15',
    title: 'Potongan Katalog Desain & Jasa',
    discountPercent: 15,
    services: ['jual_desain', 'jasa_desain'],
    validUntil: '2027-03-01',
    active: true,
    isSample: true,
  },
  {
    id: 'prm-04',
    code: 'EBOOK20',
    title: 'Promo Akhir Pekan Ebook',
    discountPercent: 20,
    services: ['jual_ebook'],
    validUntil: '2027-01-20',
    active: false,
    isSample: true,
  },
  {
    id: 'prm-05',
    code: 'VIDEO30',
    title: 'Diskon Template & Jasa Video',
    discountPercent: 30,
    services: ['jual_video', 'jasa_video'],
    validUntil: '2027-03-31',
    active: true,
    isSample: true,
  },
];

export const DEFAULT_ADMIN_REVIEWS: DriverReview[] = [
  {
    id: 'rev-01',
    orderId: 'MTR-204088',
    service: 'motor',
    driverId: 'drv-03',
    driverName: 'Deni Kurniawan',
    customerName: 'Siti Rahma',
    rating: 5,
    tags: ['Ramah', 'Cepat', 'Aman'],
    comment: 'Driver datang tepat waktu, helm bersih dan wangi, perjalanan lancar.',
    createdAt: hoursAgo(2.0),
    hidden: false,
    isSample: true,
  },
  {
    id: 'rev-02',
    orderId: 'MBL-309195',
    service: 'mobil',
    driverId: 'drv-04',
    driverName: 'Rizky Hidayat',
    customerName: 'Dewi Lestari',
    rating: 5,
    tags: ['Bersih', 'Aman', 'Ramah'],
    comment: 'Mobil dingin dan nyaman, bantu angkat koper dengan sopan.',
    createdAt: hoursAgo(4.2),
    hidden: false,
    isSample: true,
  },
  {
    id: 'rev-03',
    orderId: 'KRR-412004',
    service: 'kurir',
    driverId: 'drv-05',
    driverName: 'Fajar Ramadhan',
    customerName: 'Toko Sinar Jaya',
    rating: 4,
    tags: ['Cepat', 'Aman'],
    comment: 'Paket dokumen sampai ke resepsionis sesuai catatan dan aman.',
    createdAt: hoursAgo(0.9),
    hidden: false,
    isSample: true,
  },
  {
    id: 'rev-04',
    orderId: 'MTR-204101',
    service: 'motor',
    driverId: 'drv-01',
    driverName: 'Andi Saputra',
    customerName: 'Raka Pratama',
    rating: 5,
    tags: ['Ramah', 'Cepat', 'Bersih'],
    comment: 'Rute dipilih menghindari macet, sangat membantu saat jam sibuk.',
    createdAt: hoursAgo(0.3),
    hidden: false,
    isSample: true,
  },
];

/**
 * Hitung statistik ulasan yang terlihat (tidak disembunyikan admin) untuk seorang driver.
 */
export function getDriverReviewStats(driverName: string, reviews: DriverReview[]) {
  const key = driverName.trim().toLowerCase();
  const matching = reviews.filter(
    (r) => !r.hidden && r.driverName.trim().toLowerCase() === key
  );
  if (matching.length === 0) {
    return { count: 0, average: null as number | null };
  }
  const sum = matching.reduce((acc, r) => acc + r.rating, 0);
  return {
    count: matching.length,
    average: Number((sum / matching.length).toFixed(2)),
  };
}

/**
 * Rating tampil driver: utamakan override Admin jika ada, jika tidak pakai rata-rata ulasan
 * terlihat (atau fallback ke rating awal driver).
 */
export function getDriverDisplayedRating(
  driver: Pick<AdminDriver, 'name' | 'rating' | 'ratingOverride'>,
  reviews: DriverReview[]
): number {
  if (typeof driver.ratingOverride === 'number' && Number.isFinite(driver.ratingOverride)) {
    return Math.min(5, Math.max(1, Number(driver.ratingOverride.toFixed(2))));
  }
  const stats = getDriverReviewStats(driver.name, reviews);
  if (stats.average !== null) {
    return Number(((driver.rating + stats.average) / 2).toFixed(2));
  }
  return driver.rating;
}

export const DEFAULT_DRIVER_APPLICATIONS: DriverApplication[] = [
  {
    id: 'REG-SIM-101',
    createdAt: hoursAgo(3.5),
    updatedAt: hoursAgo(3.5),
    status: 'menunggu',
    fullName: 'Galang Permana (Contoh)',
    nik: '3174010000001001',
    phone: '081299001122',
    email: 'galang.contoh@kamojek.simulasi',
    city: 'Jakarta',
    address: 'Jl. Tebet Barat Dalam No. 18 (Alamat Contoh), Jakarta Selatan',
    serviceType: 'motor',
    vehicleModel: 'Honda PCX 160',
    vehicleYear: '2023',
    vehicleColor: 'Hitam Matte',
    plateNumber: 'B 5190 KMO',
    documents: {
      fotoDiri: buildSampleDocumentPreview('fotoDiri', 'Galang Permana'),
      ktp: buildSampleDocumentPreview('ktp', 'Galang Permana'),
      sim: buildSampleDocumentPreview('sim', 'Galang Permana'),
      stnk: buildSampleDocumentPreview('stnk', 'Galang Permana'),
      kendaraan: buildSampleDocumentPreview('kendaraan', 'Honda PCX 160'),
    },
    isSample: true,
  },
  {
    id: 'REG-SIM-102',
    createdAt: hoursAgo(18),
    updatedAt: hoursAgo(12),
    status: 'disetujui',
    reviewedAt: hoursAgo(12),
    adminNote: 'Dokumen contoh lengkap dan terbaca jelas (Simulasi).',
    fullName: 'Rendra Kusuma (Contoh)',
    nik: '3273020000002002',
    phone: '081388776655',
    email: 'rendra.contoh@kamojek.simulasi',
    city: 'Bandung',
    address: 'Jl. Buah Batu No. 45 (Alamat Contoh), Bandung',
    serviceType: 'mobil',
    vehicleModel: 'Suzuki Ertiga GX',
    vehicleYear: '2022',
    vehicleColor: 'Putih Mutiara',
    plateNumber: 'D 1824 KMJ',
    documents: {
      fotoDiri: buildSampleDocumentPreview('fotoDiri', 'Rendra Kusuma'),
      ktp: buildSampleDocumentPreview('ktp', 'Rendra Kusuma'),
      sim: buildSampleDocumentPreview('sim', 'Rendra Kusuma'),
      stnk: buildSampleDocumentPreview('stnk', 'Rendra Kusuma'),
      kendaraan: buildSampleDocumentPreview('kendaraan', 'Suzuki Ertiga GX'),
    },
    isSample: true,
  },
];

export const ADMIN_ROLE_META: Record<
  AdminRole,
  { label: string; badgeClass: string; description: string }
> = {
  super_admin: {
    label: 'Super Admin',
    badgeClass: 'bg-[#E51E2B]/20 text-[#FF6B74] border-[#E51E2B]/40',
    description: 'Akses penuh seluruh operasional + kelola Tim Admin & reset akses simulasi.',
  },
  admin: {
    label: 'Admin',
    badgeClass: 'bg-[#16A34A]/15 text-emerald-400 border-emerald-500/35',
    description: 'Kelola order, driver, pelanggan, produk digital, promo, tarif & ulasan.',
  },
  operator: {
    label: 'Operator',
    badgeClass: 'bg-[#F59E0B]/15 text-amber-300 border-amber-500/35',
    description: 'Pantau order, pelanggan, pengiriman email file, dan katalog produk.',
  },
};

export const ADMIN_AUDIT_CATEGORY_LABELS: Record<AdminAuditCategory, string> = {
  akses: 'Tim & Akses',
  order: 'Order & Email',
  produk: 'Katalog Produk',
  driver: 'Driver & Verifikasi',
  pelanggan: 'Pelanggan',
  promo: 'Promo',
  tarif: 'Tarif & Potongan',
  rating: 'Rating & Ulasan',
  sistem: 'Sistem',
};

export function createSimulatedResetCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `SIM-RST-${num}`;
}

export const DEFAULT_ADMIN_ACCOUNTS: AdminAccount[] = [
  {
    id: 'adm-01',
    name: 'Admin 1 KamOjek',
    email: 'admin1@kamojek.contoh',
    role: 'super_admin',
    status: 'aktif',
    isPrimarySuperAdmin: true,
    createdAt: hoursAgo(720),
    lastLoginAt: hoursAgo(0.4),
    isSample: true,
  },
  {
    id: 'adm-02',
    name: 'Nadia Operasional (Contoh)',
    email: 'ops.nadia@kamojek.contoh',
    role: 'admin',
    status: 'aktif',
    createdAt: hoursAgo(360),
    lastLoginAt: hoursAgo(5.5),
    isSample: true,
  },
  {
    id: 'adm-03',
    name: 'Bagus Katalog (Contoh)',
    email: 'katalog.bagus@kamojek.contoh',
    role: 'operator',
    status: 'aktif',
    createdAt: hoursAgo(120),
    lastLoginAt: hoursAgo(14),
    isSample: true,
  },
];

export const DEFAULT_ADMIN_AUDIT_LOGS: AdminAuditLogEntry[] = [
  {
    id: 'log-sim-01',
    timestamp: hoursAgo(0.4),
    actorName: 'Admin 1 KamOjek',
    actorRole: 'super_admin',
    category: 'akses',
    action: 'Masuk panel Web Admin (Simulasi)',
    detail: 'Sesi awal Super Admin 1 dibuka di mode simulasi lokal.',
    isSample: true,
  },
  {
    id: 'log-sim-02',
    timestamp: hoursAgo(3.2),
    actorName: 'Admin 1 KamOjek',
    actorRole: 'super_admin',
    category: 'tarif',
    action: 'Atur potongan aplikasi driver 15%',
    detail: 'Persentase potongan default driver diset 15% untuk perhitungan bersih simulasi.',
    isSample: true,
  },
  {
    id: 'log-sim-03',
    timestamp: hoursAgo(5.1),
    actorName: 'Nadia Operasional (Contoh)',
    actorRole: 'admin',
    category: 'driver',
    action: 'Setujui pendaftaran driver REG-SIM-102',
    detail: 'Rendra Kusuma (Bandung) disetujui ke daftar driver simulasi aktif.',
    isSample: true,
  },
];

export const DEFAULT_SAMPLE_CUSTOMERS: AdminSampleCustomer[] = [
  {
    id: 'cust-sim-01',
    name: 'Raka Pratama (Contoh)',
    email: 'raka.pratama@contoh.id',
    phone: '081200010101',
    city: 'Jakarta',
    joinedAt: hoursAgo(420),
    notes: 'Pelanggan reguler Motor & Jual Desain (data contoh)',
    isSample: true,
  },
  {
    id: 'cust-sim-02',
    name: 'Siti Rahma (Contoh)',
    email: 'siti.rahma@contoh.id',
    phone: '081300020202',
    city: 'Bandung',
    joinedAt: hoursAgo(280),
    notes: 'Sering pesan Food & Ebook Desain (data contoh)',
    isSample: true,
  },
  {
    id: 'cust-sim-03',
    name: 'Toko Sinar Jaya (Contoh)',
    email: 'sinarjaya.toko@contoh.id',
    phone: '081500030303',
    city: 'Surabaya',
    joinedAt: hoursAgo(190),
    notes: 'Pengguna layanan Kurir Express & Video Promo (data contoh)',
    isSample: true,
  },
  {
    id: 'cust-sim-04',
    name: 'Dewi Lestari (Contoh)',
    email: 'dewi.lestari@contoh.id',
    phone: '081700040404',
    city: 'Yogyakarta',
    joinedAt: hoursAgo(95),
    notes: 'Pelanggan Mobil & Jasa Desain (data contoh)',
    isSample: true,
  },
];


