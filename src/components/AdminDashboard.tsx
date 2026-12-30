import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Briefcase,
  BookOpen,
  Film,
  Clapperboard,
  SlidersHorizontal,
  Tag,
  LogOut,
  Menu,
  X,
  Plus,
  Pencil,
  Trash2,
  Search,
  Info,
  RotateCcw,
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Sun,
  Moon,
  Star,
  Eye,
  EyeOff,
  FileCheck2,
  AlertTriangle,
  Clock,
  XCircle,
  ZoomIn,
  Mail,
  UserCheck,
  UserPlus,
  KeyRound,
  History,
} from 'lucide-react';
import { AppTheme } from '../hooks/useTheme';
import {
  ADMIN_AUDIT_CATEGORY_LABELS,
  ADMIN_ORDER_STATUS_META,
  ADMIN_ROLE_META,
  ADMIN_SERVICE_LABELS,
  DEFAULT_APP_COMMISSION_PERCENT,
  DEFAULT_SAMPLE_CUSTOMERS,
  DRIVER_DOC_META,
  calculateDriverCommission,
  getDriverDisplayedRating,
  getDriverReviewStats,
} from '../data/admin';
import { DEFAULT_INDONESIA_TARIFFS, VEHICLE_OPTIONS } from '../data/indonesia';
import {
  AdminAccount,
  AdminAccountStatus,
  AdminAuditCategory,
  AdminAuditLogEntry,
  AdminDriver,
  AdminDriverStatus,
  AdminOrderService,
  AdminPromo,
  AdminRole,
  AdminSeedOrder,
  AdminTab,
  AdminUnifiedOrderStatus,
  DesignItem,
  DesignOrder,
  DesignServicePackage,
  DigitalDeliveryRecord,
  DriverApplication,
  DriverApplicationStatus,
  DriverDocKey,
  DriverReview,
  EbookItem,
  FareBidSteps,
  FoodOrder,
  RegionTariffTable,
  RideOrder,
  VehicleId,
  VehicleTariff,
  VideoItem,
  VideoServicePackage,
} from '../types';
import { formatRupiah, formatShortDate } from '../utils/format';
import { formatBytesLabel } from '../utils/digitalDelivery';
import { KamOjekLogo, ServiceLineIcon } from './Icons';
import {
  AdminAccountFormModal,
  ConfirmDeleteModal,
  CustomerDetailModal,
  CustomerDirectoryRow,
  DesignItemFormModal,
  DriverFormModal,
  EbookFormModal,
  PromoFormModal,
  ReviewFormModal,
  ServiceFormModal,
  VideoItemFormModal,
  VideoServiceFormModal,
} from './AdminModals';
import { DesignArtworkPreview } from './DesignArtworks';
import { EbookCoverPreview } from './EbookArtworks';
import { VideoArtworkPreview } from './VideoArtworks';
import { PromoPriceBlock, ServicePromoRange } from './PromoPrice';
import { isBackendConfigured, kamojekApi, setAuthToken } from '../lib/api';

interface AdminDashboardProps {
  adminLoggedIn: boolean;
  adminName: string;
  theme?: AppTheme;
  onToggleTheme?: () => void;
  onAdminLogin: (name: string, accountId?: string) => void;
  onAdminLogout: () => void;
  onExitToApp: () => void;

  // Admin Team (Super Admin Admin 1 + Tim) & Audit Log
  adminAccounts: AdminAccount[];
  currentAdminId: string;
  onSelectActiveAdmin?: (accountId: string) => void;
  onSaveAdminAccount: (payload: {
    id?: string;
    name: string;
    email: string;
    role: AdminRole;
    status: AdminAccountStatus;
  }) => void;
  onDeleteAdminAccount: (accountId: string) => void;
  onResetAdminAccess: (accountId: string) => AdminAccount | null;
  auditLogs: AdminAuditLogEntry[];
  onLogAdminAction: (category: AdminAuditCategory, action: string, detail: string) => void;
  onClearAuditLogs?: () => void;
  currentUserProfile?: { name: string; phone: string; email: string; city: string };

  // Live user orders (read + status update)
  rideOrders: RideOrder[];
  foodOrders: FoodOrder[];
  designOrders: DesignOrder[];
  onUpdateRideOrderStatus: (id: string, status: AdminUnifiedOrderStatus) => void;
  onUpdateFoodOrderStatus: (id: string, status: AdminUnifiedOrderStatus) => void;
  onUpdateDesignOrderStatus: (id: string, status: AdminUnifiedOrderStatus) => void;

  // Admin-managed localStorage collections
  seedOrders: AdminSeedOrder[];
  onUpdateSeedOrderStatus: (id: string, status: AdminUnifiedOrderStatus) => void;

  drivers: AdminDriver[];
  onDriversChange: (next: AdminDriver[]) => void;

  reviews: DriverReview[];
  onReviewsChange: (next: DriverReview[]) => void;

  designCatalog: DesignItem[];
  onDesignCatalogChange: (next: DesignItem[]) => void;

  designServices: DesignServicePackage[];
  onDesignServicesChange: (next: DesignServicePackage[]) => void;

  ebookCatalog: EbookItem[];
  onEbookCatalogChange: (next: EbookItem[]) => void;

  videoCatalog: VideoItem[];
  onVideoCatalogChange: (next: VideoItem[]) => void;

  videoServices: VideoServicePackage[];
  onVideoServicesChange: (next: VideoServicePackage[]) => void;

  defaultTariffs: RegionTariffTable;
  foodServiceFee: number;
  fareBidSteps: FareBidSteps;
  appCommissionPercent: number;
  onSaveDefaultTariffs: (
    table: RegionTariffTable,
    foodServiceFee: number,
    fareBidSteps: FareBidSteps,
    appCommissionPercent: number
  ) => void;
  onResetDefaultTariffs: () => void;

  driverApplications: DriverApplication[];
  onReviewDriverApplication: (
    appId: string,
    decision: 'disetujui' | 'ditolak',
    adminNote?: string
  ) => void;
  onDeleteDriverApplication?: (appId: string) => void;

  promos: AdminPromo[];
  onPromosChange: (next: AdminPromo[]) => void;
}

type UnifiedOrderRow = {
  id: string;
  source: 'seed' | 'ride' | 'food' | 'design';
  service: AdminOrderService;
  customerName: string;
  cityOrMeta: string;
  detail: string;
  amountLabel: string;
  numericAmount: number;
  paymentLabel: string;
  status: AdminUnifiedOrderStatus;
  createdAt: string;
  driverName?: string;
  notes?: string;
  buyerEmail?: string;
  digitalDelivery?: DigitalDeliveryRecord;
};

const ADMIN_TABS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
  { id: 'ringkasan', label: 'Ringkasan', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'order', label: 'Order & Email', icon: <ClipboardList className="w-4 h-4" /> },
  { id: 'driver', label: 'Driver', icon: <Users className="w-4 h-4" /> },
  { id: 'pelanggan', label: 'Pelanggan', icon: <UserCheck className="w-4 h-4" /> },
  { id: 'rating', label: 'Rating & Ulasan', icon: <Star className="w-4 h-4" /> },
  { id: 'desain', label: 'Produk Desain', icon: <ServiceLineIcon service="desain" size={16} strokeWidth={1.9} accent={false} /> },
  { id: 'jasa', label: 'Jasa Desain', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'ebook', label: 'Ebook', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'video', label: 'Produk Video', icon: <Film className="w-4 h-4" /> },
  { id: 'jasa_video', label: 'Jasa Video', icon: <Clapperboard className="w-4 h-4" /> },
  { id: 'tarif', label: 'Tarif & Potongan', icon: <SlidersHorizontal className="w-4 h-4" /> },
  { id: 'promo', label: 'Promo', icon: <Tag className="w-4 h-4" /> },
  { id: 'admin_team', label: 'Tim Admin', icon: <ShieldCheck className="w-4 h-4" /> },
  { id: 'aktivitas', label: 'Riwayat Aktivitas', icon: <History className="w-4 h-4" /> },
];

function mapRideStatus(status: RideOrder['status']): AdminUnifiedOrderStatus {
  if (status === 'selesai') return 'selesai';
  if (status === 'dibatalkan') return 'dibatalkan';
  if (status === 'mencari') return 'baru';
  return 'diproses';
}

function mapFoodStatus(status: FoodOrder['status']): AdminUnifiedOrderStatus {
  if (status === 'selesai') return 'selesai';
  if (status === 'dibatalkan') return 'dibatalkan';
  if (status === 'diterima') return 'baru';
  return 'diproses';
}

function mapDesignStatus(status: DesignOrder['status']): AdminUnifiedOrderStatus {
  if (status === 'selesai') return 'selesai';
  if (status === 'dibatalkan') return 'dibatalkan';
  if (status === 'menunggu_konfirmasi') return 'baru';
  return 'diproses';
}

export function AdminDashboard({
  adminLoggedIn,
  adminName,
  onAdminLogin,
  onAdminLogout,
  onExitToApp,
  adminAccounts,
  currentAdminId,
  onSelectActiveAdmin,
  onSaveAdminAccount,
  onDeleteAdminAccount,
  onResetAdminAccess,
  auditLogs,
  onLogAdminAction,
  onClearAuditLogs,
  currentUserProfile,
  rideOrders,
  foodOrders,
  designOrders,
  onUpdateRideOrderStatus,
  onUpdateFoodOrderStatus,
  onUpdateDesignOrderStatus,
  seedOrders,
  onUpdateSeedOrderStatus,
  drivers,
  onDriversChange,
  reviews,
  onReviewsChange,
  designCatalog,
  onDesignCatalogChange,
  designServices,
  onDesignServicesChange,
  ebookCatalog,
  onEbookCatalogChange,
  videoCatalog,
  onVideoCatalogChange,
  videoServices,
  onVideoServicesChange,
  defaultTariffs,
  foodServiceFee,
  fareBidSteps,
  appCommissionPercent,
  onSaveDefaultTariffs,
  onResetDefaultTariffs,
  driverApplications,
  onReviewDriverApplication,
  onDeleteDriverApplication,
  promos,
  onPromosChange,
  theme = 'dark',
  onToggleTheme,
}: AdminDashboardProps) {
  const backendEnabled = isBackendConfigured();
  const activeAdminAccount = useMemo(
    () =>
      adminAccounts.find((a) => a.id === currentAdminId) ||
      adminAccounts.find((a) => a.isPrimarySuperAdmin) ||
      adminAccounts[0],
    [adminAccounts, currentAdminId]
  );
  const activeAdminRole: AdminRole = activeAdminAccount?.role || 'super_admin';
  const isSuperAdmin = activeAdminRole === 'super_admin';

  const [selectedSimAdminId, setSelectedSimAdminId] = useState<string>(
    activeAdminAccount?.id || adminAccounts[0]?.id || 'adm-01'
  );
  const [loginName, setLoginName] = useState(
    activeAdminAccount?.name || adminName || 'Admin 1 KamOjek'
  );
  const [loginEmail, setLoginEmail] = useState(
    backendEnabled ? '' : activeAdminAccount?.email || 'admin1@kamojek.contoh'
  );
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('ringkasan');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Order filters & detail modal
  const [orderSearch, setOrderSearch] = useState('');
  const [orderServiceFilter, setOrderServiceFilter] = useState<'semua' | AdminOrderService>('semua');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'semua' | AdminUnifiedOrderStatus>('semua');
  const [digitalDeliveryOnlyFilter, setDigitalDeliveryOnlyFilter] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<UnifiedOrderRow | null>(null);

  // Driver filters & modal
  const [driverSubTab, setDriverSubTab] = useState<'daftar' | 'pendaftaran'>('daftar');
  const [driverSearch, setDriverSearch] = useState('');
  const [driverCityFilter, setDriverCityFilter] = useState('semua');
  const [driverStatusFilter, setDriverStatusFilter] = useState<'semua' | AdminDriverStatus>('semua');
  const [editingDriver, setEditingDriver] = useState<AdminDriver | null>(null);
  const [driverModalOpen, setDriverModalOpen] = useState(false);

  // Driver applications (simulasi verifikasi)
  const [appStatusFilter, setAppStatusFilter] = useState<'semua' | DriverApplicationStatus>('semua');
  const [appAdminNotes, setAppAdminNotes] = useState<Record<string, string>>({});
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    dataUrl: string;
    applicantName: string;
    fileName: string;
  } | null>(null);

  // Rating & review moderation state
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewServiceFilter, setReviewServiceFilter] = useState<'semua' | 'motor' | 'mobil' | 'kurir'>('semua');
  const [reviewVisFilter, setReviewVisFilter] = useState<'semua' | 'visible' | 'hidden'>('semua');
  const [editingReview, setEditingReview] = useState<DriverReview | null>(null);
  const [overrideDrafts, setOverrideDrafts] = useState<Record<string, string>>({});

  // Catalog modals
  const [editingDesign, setEditingDesign] = useState<DesignItem | null>(null);
  const [designModalOpen, setDesignModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<DesignServicePackage | null>(null);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingEbook, setEditingEbook] = useState<EbookItem | null>(null);
  const [ebookModalOpen, setEbookModalOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [editingVideoService, setEditingVideoService] = useState<VideoServicePackage | null>(null);
  const [videoServiceModalOpen, setVideoServiceModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<AdminPromo | null>(null);
  const [promoModalOpen, setPromoModalOpen] = useState(false);

  // Customer directory, Team Admin, & Audit Log states
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerDirectoryRow | null>(null);
  const [editingAdminAccount, setEditingAdminAccount] = useState<AdminAccount | null>(null);
  const [adminAccountModalOpen, setAdminAccountModalOpen] = useState(false);
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<'semua' | AdminAuditCategory>('semua');
  const [auditSearch, setAuditSearch] = useState('');

  // Tariff editor state
  const [draftTariffs, setDraftTariffs] = useState<RegionTariffTable>(defaultTariffs);
  const [draftFoodFee, setDraftFoodFee] = useState(String(foodServiceFee));
  const [draftFareStepMotor, setDraftFareStepMotor] = useState(String(fareBidSteps.motor));
  const [draftFareStepKurir, setDraftFareStepKurir] = useState(String(fareBidSteps.kurir));
  const [draftFareStepMobil, setDraftFareStepMobil] = useState(String(fareBidSteps.mobil));
  const [draftCommissionPercent, setDraftCommissionPercent] = useState(String(appCommissionPercent));
  const [fareStepError, setFareStepError] = useState<string | null>(null);
  const [commissionError, setCommissionError] = useState<string | null>(null);

  React.useEffect(() => {
    setDraftTariffs(defaultTariffs);
    setDraftFoodFee(String(foodServiceFee));
    setDraftFareStepMotor(String(fareBidSteps.motor));
    setDraftFareStepKurir(String(fareBidSteps.kurir));
    setDraftFareStepMobil(String(fareBidSteps.mobil));
    setDraftCommissionPercent(String(appCommissionPercent));
  }, [defaultTariffs, foodServiceFee, fareBidSteps, appCommissionPercent]);

  const pendingApplicationsCount = useMemo(
    () => driverApplications.filter((a) => a.status === 'menunggu').length,
    [driverApplications]
  );

  const filteredApplications = useMemo(
    () =>
      driverApplications.filter((app) =>
        appStatusFilter === 'semua' ? true : app.status === appStatusFilter
      ),
    [driverApplications, appStatusFilter]
  );

  // Reusable confirm delete dialog
  const [deleteTarget, setDeleteTarget] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // Unified order list (seed + real local user orders)
  const unifiedOrders = useMemo<UnifiedOrderRow[]>(() => {
    const fromRides: UnifiedOrderRow[] = rideOrders.map((r) => ({
      id: r.id,
      source: 'ride',
      service: r.vehicleId === 'kurir' ? 'kurir' : r.vehicleId === 'mobil' ? 'mobil' : 'motor',
      customerName: 'Pengguna Aplikasi',
      cityOrMeta: `${r.regionName || 'Indonesia'} · Order lokal`,
      detail: `${r.pickup.name} → ${r.destination.name}`,
      amountLabel: formatRupiah(r.fareOffered),
      numericAmount: r.fareOffered,
      paymentLabel: r.paymentMethod.toUpperCase(),
      status: mapRideStatus(r.status),
      createdAt: r.createdAt,
      driverName: r.driverName,
      notes: r.cancelReason,
    }));

    const fromFood: UnifiedOrderRow[] = foodOrders.map((f) => ({
      id: f.id,
      source: 'food',
      service: 'food',
      customerName: 'Pengguna Aplikasi',
      cityOrMeta: `${f.regionName} · Order lokal`,
      detail: `${f.restaurantName} · ${f.items.reduce((s, i) => s + i.quantity, 0)} item`,
      amountLabel: formatRupiah(f.total),
      numericAmount: f.total,
      paymentLabel: f.paymentMethod.toUpperCase(),
      status: mapFoodStatus(f.status),
      createdAt: f.createdAt,
      driverName: f.driverName,
      notes: f.note,
    }));

    const fromDesign: UnifiedOrderRow[] = designOrders.map((d) => ({
      id: d.id,
      source: 'design',
      service: d.kind,
      customerName: d.customerName,
      cityOrMeta: `${d.categoryLabel} · Order lokal`,
      detail: d.title,
      amountLabel: d.priceLabel,
      numericAmount: d.numericPrice || 0,
      paymentLabel:
        d.paymentStatus === 'paid_simulasi'
          ? 'QRIS (SIMULASI)'
          : d.paymentMethod === 'tunai'
            ? 'TUNAI (SIMULASI)'
            : 'SIMULASI',
      status: mapDesignStatus(d.status),
      createdAt: d.createdAt,
      notes: d.notes || (d.deadline ? `Deadline: ${d.deadline}` : ''),
      buyerEmail: d.buyerEmail,
      digitalDelivery: d.digitalDelivery,
    }));

    const fromSeed: UnifiedOrderRow[] = seedOrders.map((s) => ({
      id: s.id,
      source: 'seed',
      service: s.service,
      customerName: s.customerName,
      cityOrMeta: `${s.city} · Data contoh`,
      detail: s.routeOrItem,
      amountLabel: formatRupiah(s.amount),
      numericAmount: s.amount,
      paymentLabel: s.paymentMethod,
      status: s.status,
      createdAt: s.createdAt,
      driverName: s.driverName,
      notes: s.notes,
    }));

    return [...fromRides, ...fromFood, ...fromDesign, ...fromSeed].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [rideOrders, foodOrders, designOrders, seedOrders]);

  const digitalDeliveryStats = useMemo(() => {
    const withDelivery = designOrders.filter((d) => Boolean(d.digitalDelivery));
    const sentCount = withDelivery.filter(
      (d) => d.digitalDelivery?.status === 'terkirim_simulasi'
    ).length;
    const waitingCount = withDelivery.length - sentCount;
    const totalDownloads = withDelivery.reduce(
      (sum, d) => sum + (d.digitalDelivery?.downloadCount || 0),
      0
    );
    return {
      totalDigital: withDelivery.length,
      sentCount,
      waitingCount,
      totalDownloads,
    };
  }, [designOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return unifiedOrders.filter((o) => {
      if (digitalDeliveryOnlyFilter && !o.digitalDelivery) return false;
      if (orderServiceFilter !== 'semua' && o.service !== orderServiceFilter) return false;
      if (orderStatusFilter !== 'semua' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.detail.toLowerCase().includes(q) ||
        (o.buyerEmail && o.buyerEmail.toLowerCase().includes(q)) ||
        (o.digitalDelivery?.recipientEmail.toLowerCase().includes(q) ?? false) ||
        (o.digitalDelivery?.fileName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    unifiedOrders,
    orderSearch,
    orderServiceFilter,
    orderStatusFilter,
    digitalDeliveryOnlyFilter,
  ]);

  const driverCities = useMemo(() => {
    const set = new Set(drivers.map((d) => d.city));
    return ['semua', ...Array.from(set).sort()];
  }, [drivers]);

  const filteredDrivers = useMemo(() => {
    const q = driverSearch.trim().toLowerCase();
    return drivers.filter((d) => {
      if (driverCityFilter !== 'semua' && d.city !== driverCityFilter) return false;
      if (driverStatusFilter !== 'semua' && d.status !== driverStatusFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.plate.toLowerCase().includes(q) ||
        d.vehicle.toLowerCase().includes(q)
      );
    });
  }, [drivers, driverSearch, driverCityFilter, driverStatusFilter]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return [...reviews]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((r) => {
        if (reviewServiceFilter !== 'semua' && r.service !== reviewServiceFilter) return false;
        if (reviewVisFilter === 'visible' && r.hidden) return false;
        if (reviewVisFilter === 'hidden' && !r.hidden) return false;
        if (!q) return true;
        return (
          r.driverName.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.orderId.toLowerCase().includes(q) ||
          r.comment.toLowerCase().includes(q) ||
          r.tags.some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [reviews, reviewSearch, reviewServiceFilter, reviewVisFilter]);

  const ratingMetrics = useMemo(() => {
    const visibleCount = reviews.filter((r) => !r.hidden).length;
    const hiddenCount = reviews.filter((r) => r.hidden).length;
    const overrideCount = drivers.filter(
      (d) => typeof d.ratingOverride === 'number' && !Number.isNaN(d.ratingOverride)
    ).length;
    return {
      total: reviews.length,
      visibleCount,
      hiddenCount,
      overrideCount,
    };
  }, [reviews, drivers]);

  // Customer directory aggregation (sample defaults + live customer orders)
  const customerDirectory = useMemo<CustomerDirectoryRow[]>(() => {
    const map = new Map<string, CustomerDirectoryRow>();

    for (const sc of DEFAULT_SAMPLE_CUSTOMERS) {
      const k = sc.email.toLowerCase();
      map.set(k, {
        key: k,
        name: sc.name,
        email: sc.email,
        phone: sc.phone,
        city: sc.city,
        totalOrders: 0,
        totalSpend: 0,
        lastServiceLabel: 'Pelanggan contoh',
        sourceLabel: 'Data Contoh',
        notes: sc.notes,
        orders: [],
      });
    }

    if (currentUserProfile && (currentUserProfile.name || currentUserProfile.email)) {
      const k = (currentUserProfile.email || currentUserProfile.phone || 'pengguna-aktif')
        .trim()
        .toLowerCase();
      if (!map.has(k)) {
        map.set(k, {
          key: k,
          name: currentUserProfile.name || 'Pengguna Aplikasi',
          email: currentUserProfile.email || '-',
          phone: currentUserProfile.phone || '-',
          city: currentUserProfile.city || 'Indonesia',
          totalOrders: 0,
          totalSpend: 0,
          lastServiceLabel: 'Akun Lokal Aplikasi',
          sourceLabel: 'Pengguna Lokal',
          notes: 'Profil pelanggan aktif di browser ini (simulasi).',
          orders: [],
        });
      }
    }

    const pushOrderToCustomer = (
      custName: string,
      email: string,
      phone: string,
      city: string,
      sourceLabel: string,
      row: UnifiedOrderRow
    ) => {
      const normName = custName.replace(/\s*\(Contoh\)$/i, '').trim().toLowerCase();
      let matchedKey: string | undefined;
      for (const [k, existing] of map.entries()) {
        const existingNorm = existing.name.replace(/\s*\(Contoh\)$/i, '').trim().toLowerCase();
        if (
          (email && existing.email.toLowerCase() === email.toLowerCase()) ||
          (normName && existingNorm === normName)
        ) {
          matchedKey = k;
          break;
        }
      }
      const key =
        matchedKey || (email ? email.toLowerCase() : `cust-${normName || 'guest'}`);
      const existing = map.get(key) || {
        key,
        name: custName || 'Pelanggan KamOjek',
        email: email || '-',
        phone: phone || '-',
        city: city || 'Indonesia',
        totalOrders: 0,
        totalSpend: 0,
        lastServiceLabel: ADMIN_SERVICE_LABELS[row.service],
        sourceLabel,
        orders: [],
      };

      const validSpend = row.status !== 'dibatalkan' ? row.numericAmount : 0;
      const nextOrders = [
        {
          id: row.id,
          serviceLabel: ADMIN_SERVICE_LABELS[row.service],
          detail: row.detail,
          amountLabel: row.amountLabel,
          statusLabel: ADMIN_ORDER_STATUS_META[row.status].label,
          createdAt: row.createdAt,
          digitalDelivery: row.digitalDelivery,
        },
        ...existing.orders,
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      map.set(key, {
        ...existing,
        email: existing.email !== '-' ? existing.email : email || '-',
        phone: existing.phone !== '-' ? existing.phone : phone || '-',
        totalOrders: existing.totalOrders + 1,
        totalSpend: existing.totalSpend + validSpend,
        lastOrderAt: nextOrders[0]?.createdAt || existing.lastOrderAt,
        lastServiceLabel: nextOrders[0]?.serviceLabel || existing.lastServiceLabel,
        orders: nextOrders,
      });
    };

    for (const o of unifiedOrders) {
      const designMatch = o.source === 'design' ? designOrders.find((d) => d.id === o.id) : undefined;
      const custEmail =
        o.digitalDelivery?.recipientEmail ||
        o.buyerEmail ||
        (o.source === 'ride' || o.source === 'food' ? currentUserProfile?.email || '' : '');
      const custPhone =
        designMatch?.contact ||
        (o.source === 'ride' || o.source === 'food' ? currentUserProfile?.phone || '' : '');
      const custName =
        (o.source === 'ride' || o.source === 'food') && currentUserProfile?.name
          ? currentUserProfile.name
          : o.customerName;
      pushOrderToCustomer(
        custName,
        custEmail,
        custPhone,
        o.cityOrMeta.split('·')[0].trim(),
        o.source === 'seed' ? 'Data Contoh' : 'Pelanggan Lokal',
        o
      );
    }

    return Array.from(map.values()).sort((a, b) => b.totalSpend - a.totalSpend);
  }, [unifiedOrders, designOrders, currentUserProfile]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customerDirectory;
    return customerDirectory.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
    );
  }, [customerDirectory, customerSearch]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (auditCategoryFilter !== 'semua' && entry.category !== auditCategoryFilter) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditCategoryFilter, auditSearch]);

  const serviceBreakdown = useMemo(() => {
    const totals = new Map<AdminOrderService, { count: number; revenue: number }>();
    for (const svc of Object.keys(ADMIN_SERVICE_LABELS) as AdminOrderService[]) {
      totals.set(svc, { count: 0, revenue: 0 });
    }
    for (const o of unifiedOrders) {
      if (o.status === 'dibatalkan') continue;
      const cur = totals.get(o.service) || { count: 0, revenue: 0 };
      totals.set(o.service, {
        count: cur.count + 1,
        revenue: cur.revenue + o.numericAmount,
      });
    }
    const list = Array.from(totals.entries())
      .map(([service, stats]) => ({
        service,
        label: ADMIN_SERVICE_LABELS[service],
        count: stats.count,
        revenue: stats.revenue,
      }))
      .sort((a, b) => b.revenue - a.revenue);
    const maxRevenue = Math.max(1, ...list.map((i) => i.revenue));
    return { list, maxRevenue };
  }, [unifiedOrders]);

  // Dashboard metrics (simulation)
  const metrics = useMemo(() => {
    const activeOrders = unifiedOrders.filter(
      (o) => o.status === 'baru' || o.status === 'diproses'
    ).length;
    const onlineDrivers = drivers.filter((d) => d.status === 'online').length;
    const simulatedRevenue = unifiedOrders
      .filter((o) => o.status !== 'dibatalkan')
      .reduce((sum, o) => sum + o.numericAmount, 0);
    const activeProducts =
      designCatalog.filter((d) => d.active !== false).length +
      ebookCatalog.filter((e) => e.active !== false).length +
      videoCatalog.filter((v) => v.active !== false).length;
    const outOfStockCount =
      designCatalog.filter((d) => d.stock === 0).length +
      ebookCatalog.filter((e) => e.stock === 0).length +
      videoCatalog.filter((v) => v.stock === 0).length;
    const activePromos = promos.filter((p) => p.active).length;
    const activeAdmins = adminAccounts.filter((a) => a.status === 'aktif').length;

    return {
      totalOrders: unifiedOrders.length,
      activeOrders,
      onlineDrivers,
      simulatedRevenue,
      activeProducts,
      outOfStockCount,
      activePromos,
      activeAdmins,
    };
  }, [unifiedOrders, drivers, designCatalog, ebookCatalog, videoCatalog, promos, adminAccounts]);

  const handleChangeOrderStatus = (row: UnifiedOrderRow, nextStatus: AdminUnifiedOrderStatus) => {
    if (row.source === 'seed') {
      onUpdateSeedOrderStatus(row.id, nextStatus);
    } else if (row.source === 'ride') {
      onUpdateRideOrderStatus(row.id, nextStatus);
    } else if (row.source === 'food') {
      onUpdateFoodOrderStatus(row.id, nextStatus);
    } else {
      onUpdateDesignOrderStatus(row.id, nextStatus);
    }
    setSelectedOrder((prev) => (prev && prev.id === row.id ? { ...prev, status: nextStatus } : prev));
    onLogAdminAction(
      'order',
      `Ubah status order ${row.id}`,
      `${ADMIN_SERVICE_LABELS[row.service]} -> ${ADMIN_ORDER_STATUS_META[nextStatus].label}`
    );
    flashNotice(`Status ${row.id} diubah menjadi ${ADMIN_ORDER_STATUS_META[nextStatus].label}.`);
  };

  const handleUpdateTariffField = (
    vid: VehicleId,
    field: keyof VehicleTariff,
    raw: string
  ) => {
    const num = Math.max(0, parseInt(raw.replace(/\D/g, ''), 10) || 0);
    setDraftTariffs((prev) => ({
      ...prev,
      [vid]: { ...prev[vid], [field]: num },
    }));
  };

  const handleBackendAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword) {
      setLoginError('Masukkan email dan password admin.');
      return;
    }
    setLoginBusy(true);
    try {
      const res = await kamojekApi.login(trimmedEmail, loginPassword);
      if (res.user.role !== 'admin') {
        setAuthToken(null);
        setLoginError('Akses ditolak: akun ini tidak memiliki role admin.');
        return;
      }
      setAuthToken(res.token);
      setLoginPassword('');
      onAdminLogin(res.user.full_name || res.user.email || 'Admin KamOjek');
    } catch (err) {
      setAuthToken(null);
      setLoginError(
        err instanceof Error ? err.message : 'Login gagal. Periksa koneksi backend dan kredensial.'
      );
    } finally {
      setLoginBusy(false);
    }
  };

  // SEPARATE ADMIN LOGIN SCREEN (backend role-checked when configured, otherwise explicit simulation)
  if (!adminLoggedIn) {
    return (
      <div className="fixed inset-0 z-[1100] bg-[#111111] text-white flex flex-col items-center justify-center p-5 overflow-y-auto animate-fade-in">
        <div className="w-full max-w-[440px] space-y-5">
          <div className="flex items-center justify-between gap-2">
            <KamOjekLogo size="sm" />
            <div className="flex items-center gap-2">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
                  className="min-h-[40px] px-3 rounded-xl bg-[#1F1F1F] hover:bg-[#2B2B2B] border border-white/10 text-xs font-bold text-white flex items-center gap-1.5"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-[#E51E2B]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#E51E2B]" />
                  )}
                  <span>{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onExitToApp}
                className="min-h-[40px] px-3 rounded-xl bg-[#1F1F1F] hover:bg-[#2B2B2B] border border-white/10 text-xs font-bold text-white/85 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
            </div>
          </div>

          {backendEnabled ? (
            <form
              onSubmit={handleBackendAdminSubmit}
              className="rounded-3xl bg-[#1A1A1A] border border-white/10 p-6 space-y-5"
            >
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#FF6B74]">
                  Panel Pengelola · Autentikasi Backend
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight text-white">
                  Login Admin KamOjek
                </h1>
                <p className="text-xs text-white/60 leading-relaxed">
                  Hanya akun dengan peran <strong className="text-white">admin</strong> dari API backend yang diizinkan masuk. Token sesi disimpan sementara di memori.
                </p>
              </div>

              {loginError && (
                <div className="rounded-2xl bg-[#2A1719] border border-[#E51E2B]/50 p-3.5 flex items-start gap-2.5 text-xs text-[#FCA5A5] leading-relaxed">
                  <ShieldAlert className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label htmlFor="adm-login-email" className="block text-xs font-semibold text-white/75 mb-1">
                    Email admin
                  </label>
                  <input
                    id="adm-login-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@domain-anda.com"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
                <div>
                  <label htmlFor="adm-login-password" className="block text-xs font-semibold text-white/75 mb-1">
                    Password
                  </label>
                  <input
                    id="adm-login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan password admin"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] disabled:opacity-60 text-sm font-extrabold text-white transition-colors active:scale-[0.99]"
              >
                {loginBusy ? 'Memverifikasi...' : 'Masuk ke Dashboard Admin'}
              </button>
            </form>
          ) : (
            <div className="rounded-3xl bg-[#1A1A1A] border border-white/10 p-6 space-y-5">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#FF6B74]">
                  Panel Pengelola · Mode Simulasi
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight text-white">
                  Login Admin KamOjek
                </h1>
                <p className="text-xs text-white/60 leading-relaxed">
                  Masuk ke dashboard lokal untuk mencoba pengelolaan order, driver, katalog Desain, Jasa, Ebook, tarif, dan promo.
                </p>
              </div>

              <div className="rounded-2xl bg-[#2A1719] border border-[#E51E2B]/40 p-3.5 flex items-start gap-2.5 text-xs text-white/85 leading-relaxed">
                <ShieldAlert className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
                <p>
                  <strong className="text-white">Simulasi / Contoh — tanpa password hardcoded asli.</strong>{' '}
                  Pilih akun admin simulasi di bawah untuk masuk (Admin 1 = Super Admin dengan kendali penuh tim &amp; reset akses).
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-white/75">
                  Pilih Akun Admin (Simulasi)
                </span>
                <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-0.5">
                  {adminAccounts.map((acc) => {
                    const isInactive = acc.status === 'nonaktif';
                    const selected = selectedSimAdminId === acc.id;
                    const roleMeta = ADMIN_ROLE_META[acc.role];
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        disabled={isInactive}
                        onClick={() => {
                          setSelectedSimAdminId(acc.id);
                          setLoginName(acc.name);
                          setLoginEmail(acc.email);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                          selected
                            ? 'bg-[#2E1417] border-[#E51E2B]'
                            : 'bg-[#242424] border-white/[0.08] hover:bg-[#2B2B2B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-white truncate">
                            {acc.name}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${roleMeta.badgeClass}`}>
                            {roleMeta.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/55 truncate mt-0.5">
                          {acc.email} {isInactive ? '· Nonaktif' : acc.isPrimarySuperAdmin ? '· Admin 1 Utama' : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="adm-login-name" className="block text-xs font-semibold text-white/75 mb-1">
                    Nama tampil sesi
                  </label>
                  <input
                    id="adm-login-name"
                    type="text"
                    value={loginName}
                    onChange={(e) => setLoginName(e.target.value)}
                    placeholder="Admin 1 KamOjek"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
                <div>
                  <label htmlFor="adm-login-email" className="block text-xs font-semibold text-white/75 mb-1">
                    Email admin (contoh)
                  </label>
                  <input
                    id="adm-login-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin1@kamojek.contoh"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAdminLogin(loginName.trim() || activeAdminAccount?.name || 'Admin 1 KamOjek', selectedSimAdminId)
                }
                className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white transition-colors active:scale-[0.99]"
              >
                Masuk sebagai {ADMIN_ROLE_META[adminAccounts.find((a) => a.id === selectedSimAdminId)?.role || 'super_admin'].label} (Simulasi)
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const activeTabLabel = ADMIN_TABS.find((t) => t.id === tab)?.label || 'Ringkasan';
  const activeRoleMeta = ADMIN_ROLE_META[activeAdminRole];

  return (
    <div className="fixed inset-0 z-[1100] bg-[#121212] text-white flex overflow-hidden animate-fade-in">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex w-[256px] shrink-0 bg-[#181818] border-r border-white/[0.08] flex-col justify-between">
        <div className="min-h-0 flex flex-col flex-1">
          <div className="px-5 py-4 border-b border-white/[0.07] shrink-0">
            <KamOjekLogo size="sm" />
            <div className="text-[11px] font-medium text-white/50 mt-2">
              Web Admin KamOjek · Simulasi
            </div>
          </div>

          <nav className="p-3 space-y-1 overflow-y-auto flex-1" aria-label="Menu Admin">
            {ADMIN_TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`w-full min-h-[40px] px-3.5 rounded-xl flex items-center gap-3 text-xs sm:text-sm font-semibold transition-colors text-left ${
                    active
                      ? 'bg-[#E51E2B] text-white'
                      : 'text-white/75 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {t.icon}
                  <span className="truncate flex-1">{t.label}</span>
                  {t.id === 'driver' && pendingApplicationsCount > 0 && (
                    <span
                      className={`min-w-[20px] h-5 px-1.5 rounded-md text-[10px] font-extrabold flex items-center justify-center tabular-nums ${
                        active ? 'bg-white text-[#E51E2B]' : 'bg-[#F59E0B]/20 text-amber-300'
                      }`}
                    >
                      {pendingApplicationsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/[0.07] space-y-2.5 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-white truncate">
                {activeAdminAccount?.name || adminName}
              </span>
              <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${activeRoleMeta.badgeClass}`}>
                {activeRoleMeta.label}
              </span>
            </div>
            <div className="text-[11px] text-white/50 truncate">
              {activeAdminAccount?.email || 'simulasi@kamojek.contoh'}
            </div>
          </div>
          <button
            type="button"
            onClick={onExitToApp}
            className="w-full min-h-[40px] px-3 rounded-xl bg-[#242424] hover:bg-[#303030] text-xs font-bold text-white flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ke Aplikasi Pengguna</span>
          </button>
          <button
            type="button"
            onClick={onAdminLogout}
            className="w-full min-h-[40px] px-3 rounded-xl bg-[#2F1A1C] hover:bg-[#3D2225] text-xs font-bold text-[#FCA5A5] flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Admin</span>
          </button>
        </div>
      </aside>

      {/* MOBILE DRAWER NAV */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-[1150] flex lg:hidden animate-fade-in">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[min(270px,82vw)] h-full bg-[#181818] border-r border-white/10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between px-4 py-4 border-b border-white/[0.08]">
                <KamOjekLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup menu"
                  className="w-9 h-9 rounded-full bg-[#2A2A2A] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="p-3 space-y-1">
                {ADMIN_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold text-left ${
                      tab === t.id
                        ? 'bg-[#E51E2B] text-white'
                        : 'text-white/80 hover:bg-white/[0.06]'
                    }`}
                  >
                    {t.icon}
                    <span className="flex-1 truncate">{t.label}</span>
                    {t.id === 'driver' && pendingApplicationsCount > 0 && (
                      <span
                        className={`min-w-[20px] h-5 px-1.5 rounded-md text-[10px] font-extrabold flex items-center justify-center tabular-nums ${
                          tab === t.id ? 'bg-white text-[#E51E2B]' : 'bg-[#F59E0B]/20 text-amber-300'
                        }`}
                      >
                        {pendingApplicationsCount}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>
            <div className="p-4 border-t border-white/[0.08] space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white truncate">
                    {activeAdminAccount?.name || adminName}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${activeRoleMeta.badgeClass}`}>
                    {activeRoleMeta.label}
                  </span>
                </div>
                <div className="text-[11px] text-white/50 truncate">
                  {activeAdminAccount?.email || 'simulasi@kamojek.contoh'}
                </div>
              </div>
              <button
                type="button"
                onClick={onExitToApp}
                className="w-full min-h-[44px] rounded-xl bg-[#242424] text-xs font-bold text-white"
              >
                Ke Aplikasi Pengguna
              </button>
              <button
                type="button"
                onClick={onAdminLogout}
                className="w-full min-h-[44px] rounded-xl bg-[#2F1A1C] text-xs font-bold text-[#FCA5A5]"
              >
                Keluar Admin
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* TOP HEADER */}
        <header className="shrink-0 h-14 px-4 lg:px-6 bg-[#161616] border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu Admin"
              className="lg:hidden w-10 h-10 -ml-1 rounded-xl bg-[#242424] flex items-center justify-center text-white shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 truncate text-sm sm:text-base font-extrabold text-white">
              <span className="text-white/50 font-semibold">Admin / </span>
              <span>{activeTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
                className="min-h-[38px] px-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-white/10 text-xs font-bold text-white whitespace-nowrap flex items-center gap-1.5"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-[#E51E2B]" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#E51E2B]" />
                )}
                <span className="hidden sm:inline">
                  {theme === 'dark' ? 'Terang' : 'Gelap'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onExitToApp}
              className="min-h-[38px] px-3 rounded-xl bg-[#242424] hover:bg-[#303030] text-xs font-bold text-white whitespace-nowrap hidden sm:flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Aplikasi</span>
            </button>
            <button
              type="button"
              onClick={onAdminLogout}
              className="min-h-[38px] px-3 rounded-xl bg-[#2F1A1C] hover:bg-[#3D2225] text-xs font-bold text-[#FCA5A5] whitespace-nowrap flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {/* MOBILE QUICK TAB STRIP */}
        <div className="lg:hidden shrink-0 px-3 py-2 bg-[#141414] border-b border-white/[0.06] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {ADMIN_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-[#E51E2B] text-white'
                  : 'bg-[#1F1F1F] text-white/70'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* SUCCESS TOAST INSIDE ADMIN */}
        {notice && (
          <div className="fixed bottom-5 right-5 z-[1300] max-w-[340px] rounded-2xl bg-[#232323] border border-emerald-500/40 px-4 py-3 shadow-2xl flex items-center gap-2.5 text-xs font-semibold text-white animate-toast-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* SCROLLABLE BODY */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="max-w-6xl mx-auto space-y-5">
            {/* GLOBAL SIMULATION / BACKEND NOTICE */}
            <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-3.5 flex items-start gap-2.5 text-xs text-white/70 leading-relaxed">
              <Info className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
              <p>
                {backendEnabled ? (
                  <>
                    <strong className="text-white">Sesi Admin terverifikasi backend.</strong> Data tabel operasional di bawah masih memakai pratinjau lokal sampai endpoint sinkronisasi admin disambungkan penuh.
                  </>
                ) : (
                  <>
                    <strong className="text-white">Simulasi lokal (data contoh).</strong> Seluruh perubahan disimpan di browser (`localStorage`), belum terhubung database, pembayaran, atau backend nyata. Auth admin nyata wajib memakai server + role admin.
                  </>
                )}
              </p>
            </div>

            {/* 1. RINGKASAN */}
            {tab === 'ringkasan' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {[
                    {
                      label: 'Pendapatan Simulasi',
                      value: formatRupiah(metrics.simulatedRevenue),
                      sub: `${metrics.totalOrders} order (${metrics.activeOrders} aktif)`,
                    },
                    {
                      label: 'Driver & Pendaftar',
                      value: `${metrics.onlineDrivers} / ${drivers.length}`,
                      sub: `${pendingApplicationsCount} pendaftar menunggu`,
                    },
                    {
                      label: 'Pelanggan Tercatat',
                      value: String(customerDirectory.length),
                      sub: 'Contoh & transaksi lokal',
                    },
                    {
                      label: 'Katalog Digital Aktif',
                      value: String(metrics.activeProducts),
                      sub:
                        metrics.outOfStockCount > 0
                          ? `${metrics.outOfStockCount} produk stok habis`
                          : 'Desain · Ebook · Video',
                    },
                    {
                      label: 'Email File Terkirim',
                      value: `${digitalDeliveryStats.sentCount} terkirim`,
                      sub: `${digitalDeliveryStats.totalDownloads}x unduh simulasi`,
                    },
                    {
                      label: 'Potongan & Promo',
                      value: `${appCommissionPercent}% · ${metrics.activePromos} promo`,
                      sub: 'Komisi driver & kode promo',
                    },
                    {
                      label: 'Rating & Ulasan',
                      value: `${ratingMetrics.visibleCount} ulasan`,
                      sub: `${ratingMetrics.overrideCount} driver override`,
                    },
                    {
                      label: 'Tim Admin & Audit',
                      value: `${metrics.activeAdmins} / ${adminAccounts.length} aktif`,
                      sub: `${auditLogs.length} riwayat aktivitas`,
                    },
                  ].map((card) => (
                    <div
                      key={card.label}
                      className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-1"
                    >
                      <div className="text-xs text-white/55 truncate">{card.label}</div>
                      <div className="text-lg sm:text-xl font-extrabold text-white tabular-nums truncate">
                        {card.value}
                      </div>
                      <div className="text-[11px] text-white/45 truncate tabular-nums">{card.sub}</div>
                    </div>
                  ))}
                </div>

                {/* Revenue & Order breakdown per service */}
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-extrabold text-white">
                        Ringkasan Pendapatan &amp; Order per Layanan (Simulasi)
                      </h2>
                      <p className="text-[11px] text-white/50">
                        Menghitung order berstatus non-dibatalkan dari seluruh layanan KamOjek.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('order')}
                      className="text-xs font-bold text-[#FF6B74] hover:underline"
                    >
                      Kelola order →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {serviceBreakdown.list.map((row) => {
                      const pct = Math.max(4, Math.round((row.revenue / serviceBreakdown.maxRevenue) * 100));
                      return (
                        <div
                          key={row.service}
                          className="rounded-xl bg-[#222222] border border-white/[0.06] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-white truncate">{row.label}</span>
                            <span className="text-white/55 tabular-nums shrink-0">{row.count} order</span>
                          </div>
                          <div className="text-sm font-extrabold text-emerald-400 tabular-nums">
                            {formatRupiah(row.revenue)}
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#E51E2B]"
                              style={{ width: row.revenue > 0 ? `${pct}%` : '0%' }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.07] flex items-center justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-white">Order terbaru (data contoh &amp; lokal)</h2>
                      <button
                        type="button"
                        onClick={() => setTab('order')}
                        className="text-xs font-bold text-[#FF6B74] hover:underline whitespace-nowrap"
                      >
                        Lihat semua
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-white/50 border-b border-white/[0.06]">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">Kode</th>
                            <th className="py-2.5 px-4 font-semibold">Layanan</th>
                            <th className="py-2.5 px-4 font-semibold">Pelanggan / Detail</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Nominal</th>
                            <th className="py-2.5 px-4 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {unifiedOrders.slice(0, 6).map((o) => (
                            <tr
                              key={`${o.source}-${o.id}`}
                              onClick={() => setSelectedOrder(o)}
                              className="hover:bg-white/[0.03] cursor-pointer"
                            >
                              <td className="py-3 px-4 font-mono tabular-nums text-white whitespace-nowrap">{o.id}</td>
                              <td className="py-3 px-4 text-white/80 whitespace-nowrap">{ADMIN_SERVICE_LABELS[o.service]}</td>
                              <td className="py-3 px-4 min-w-[160px]">
                                <div className="font-semibold text-white truncate max-w-[220px]">{o.customerName}</div>
                                <div className="text-white/50 truncate max-w-[220px]">{o.detail}</div>
                              </td>
                              <td className="py-3 px-4 text-right font-bold tabular-nums text-white whitespace-nowrap">{o.amountLabel}</td>
                              <td className={`py-3 px-4 font-bold whitespace-nowrap ${ADMIN_ORDER_STATUS_META[o.status].className}`}>
                                {ADMIN_ORDER_STATUS_META[o.status].label}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden flex flex-col">
                    <div className="px-4 py-3.5 border-b border-white/[0.07] flex items-center justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-white">Riwayat Aktivitas Admin</h2>
                      <button
                        type="button"
                        onClick={() => setTab('aktivitas')}
                        className="text-xs font-bold text-[#FF6B74] hover:underline whitespace-nowrap"
                      >
                        Lihat log ({auditLogs.length})
                      </button>
                    </div>
                    <div className="divide-y divide-white/[0.06] flex-1">
                      {auditLogs.slice(0, 5).map((log) => (
                        <div key={log.id} className="px-4 py-3 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white truncate">{log.action}</span>
                            <span className="text-[10px] text-white/45 tabular-nums shrink-0">
                              {formatShortDate(log.timestamp)}
                            </span>
                          </div>
                          <div className="text-[11px] text-white/60 truncate">{log.detail}</div>
                          <div className="text-[10px] text-white/45">
                            Oleh: <strong className="text-white/75">{log.actorName}</strong> ·{' '}
                            {ADMIN_AUDIT_CATEGORY_LABELS[log.category]}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. ORDER */}
            {tab === 'order' && (
              <div className="space-y-4">
                {/* Digital Email Delivery Summary Card */}
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.08] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                      <Mail className="w-4 h-4 text-[#E51E2B]" />
                      <span>Riwayat Pengiriman File Email Digital (Simulasi)</span>
                    </div>
                    <p className="text-[11px] text-white/60 leading-relaxed">
                      Tercatat <strong className="text-emerald-400 tabular-nums">{digitalDeliveryStats.sentCount}</strong> terkirim (simulasi),{' '}
                      <strong className="text-amber-300 tabular-nums">{digitalDeliveryStats.waitingCount}</strong> menunggu bayar, dan{' '}
                      <strong className="text-white tabular-nums">{digitalDeliveryStats.totalDownloads}x</strong> unduh simulasi. Hook backend email siap (tanpa secret).
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl bg-[#242424] border border-white/[0.08] p-1 gap-1 shrink-0 self-start lg:self-auto">
                    <button
                      type="button"
                      onClick={() => setDigitalDeliveryOnlyFilter(false)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                        !digitalDeliveryOnlyFilter
                          ? 'bg-[#E51E2B] text-white'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      Semua Order ({unifiedOrders.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDigitalDeliveryOnlyFilter(true)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                        digitalDeliveryOnlyFilter
                          ? 'bg-[#E51E2B] text-white'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Kirim File ({digitalDeliveryStats.totalDigital})</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="relative sm:col-span-1">
                    <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Cari kode / nama / email / file..."
                      className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                    />
                  </div>
                  <select
                    value={orderServiceFilter}
                    onChange={(e) => setOrderServiceFilter(e.target.value as 'semua' | AdminOrderService)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#E51E2B]"
                  >
                    <option value="semua" className="bg-[#1A1A1A]">Semua layanan</option>
                    {(Object.keys(ADMIN_SERVICE_LABELS) as AdminOrderService[]).map((svc) => (
                      <option key={svc} value={svc} className="bg-[#1A1A1A]">
                        {ADMIN_SERVICE_LABELS[svc]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value as 'semua' | AdminUnifiedOrderStatus)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#E51E2B]"
                  >
                    <option value="semua" className="bg-[#1A1A1A]">Semua status</option>
                    {(Object.keys(ADMIN_ORDER_STATUS_META) as AdminUnifiedOrderStatus[]).map((st) => (
                      <option key={st} value={st} className="bg-[#1A1A1A]">
                        {ADMIN_ORDER_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
                  {filteredOrders.length === 0 ? (
                    <div className="p-10 text-center text-xs text-white/55">
                      {digitalDeliveryOnlyFilter
                        ? 'Belum ada riwayat pengiriman file digital simulasi.'
                        : 'Tidak ada order yang cocok dengan filter pencarian.'}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-white/50 border-b border-white/[0.06]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Kode / Waktu</th>
                            <th className="py-3 px-4 font-semibold">Layanan</th>
                            <th className="py-3 px-4 font-semibold">Pelanggan, Detail &amp; Pengiriman</th>
                            <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {filteredOrders.map((o) => (
                            <tr
                              key={`${o.source}-${o.id}`}
                              onClick={() => setSelectedOrder(o)}
                              className="hover:bg-white/[0.03] cursor-pointer"
                            >
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="font-mono tabular-nums font-bold text-white">{o.id}</div>
                                <div className="text-white/45 tabular-nums">{formatShortDate(o.createdAt)}</div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="font-semibold text-white/90">{ADMIN_SERVICE_LABELS[o.service]}</div>
                                <div className="text-white/45">{o.source === 'seed' ? 'Contoh' : 'Lokal'}</div>
                              </td>
                              <td className="py-3 px-4 min-w-[220px]">
                                <div className="font-semibold text-white truncate max-w-[280px]">{o.customerName}</div>
                                <div className="text-white/55 truncate max-w-[280px]">{o.detail}</div>
                                {o.digitalDelivery && (
                                  <div className="mt-1 flex items-center gap-1.5 text-[11px] truncate max-w-[300px]">
                                    <Mail
                                      className={`w-3 h-3 shrink-0 ${
                                        o.digitalDelivery.status === 'terkirim_simulasi'
                                          ? 'text-emerald-400'
                                          : 'text-amber-300'
                                      }`}
                                    />
                                    <span
                                      className={
                                        o.digitalDelivery.status === 'terkirim_simulasi'
                                          ? 'text-emerald-400 font-bold'
                                          : 'text-amber-300 font-bold'
                                      }
                                    >
                                      {o.digitalDelivery.status === 'terkirim_simulasi'
                                        ? 'Terkirim (Simulasi)'
                                        : 'Menunggu bayar'}
                                    </span>
                                    <span className="text-white/55 truncate">
                                      · {o.digitalDelivery.recipientEmail} · {o.digitalDelivery.fileName}
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right font-bold tabular-nums text-white whitespace-nowrap">
                                {o.amountLabel}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                <select
                                  aria-label={`Ubah status ${o.id}`}
                                  value={o.status}
                                  onChange={(e) =>
                                    handleChangeOrderStatus(o, e.target.value as AdminUnifiedOrderStatus)
                                  }
                                  className={`min-h-[34px] px-2.5 rounded-lg bg-[#242424] border border-white/10 text-xs font-bold focus:outline-none focus:border-[#E51E2B] ${ADMIN_ORDER_STATUS_META[o.status].className}`}
                                >
                                  {(Object.keys(ADMIN_ORDER_STATUS_META) as AdminUnifiedOrderStatus[]).map((st) => (
                                    <option key={st} value={st} className="bg-[#1A1A1A] text-white">
                                      {ADMIN_ORDER_STATUS_META[st].label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. DRIVER */}
            {tab === 'driver' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="inline-flex rounded-xl bg-[#1A1A1A] border border-white/[0.08] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setDriverSubTab('daftar')}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-extrabold transition-colors ${
                        driverSubTab === 'daftar'
                          ? 'bg-[#E51E2B] text-white'
                          : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      Daftar Driver ({drivers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDriverSubTab('pendaftaran')}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-extrabold transition-colors flex items-center gap-2 ${
                        driverSubTab === 'pendaftaran'
                          ? 'bg-[#E51E2B] text-white'
                          : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>Verifikasi Pendaftar ({driverApplications.length})</span>
                      {pendingApplicationsCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
                            driverSubTab === 'pendaftaran'
                              ? 'bg-white text-[#E51E2B]'
                              : 'bg-[#F59E0B]/20 text-amber-300'
                          }`}
                        >
                          {pendingApplicationsCount} menunggu
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {driverSubTab === 'daftar' && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
                        <input
                          value={driverSearch}
                          onChange={(e) => setDriverSearch(e.target.value)}
                          placeholder="Cari driver / plat..."
                          className="min-h-[42px] px-3.5 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                        />
                        <select
                          value={driverCityFilter}
                          onChange={(e) => setDriverCityFilter(e.target.value)}
                          className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none"
                        >
                          {driverCities.map((c) => (
                            <option key={c} value={c} className="bg-[#1A1A1A]">
                              {c === 'semua' ? 'Semua kota' : c}
                            </option>
                          ))}
                        </select>
                        <select
                          value={driverStatusFilter}
                          onChange={(e) => setDriverStatusFilter(e.target.value as 'semua' | AdminDriverStatus)}
                          className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none"
                        >
                          <option value="semua" className="bg-[#1A1A1A]">Semua status</option>
                          <option value="online" className="bg-[#1A1A1A]">Online</option>
                          <option value="sibuk" className="bg-[#1A1A1A]">Sibuk</option>
                          <option value="offline" className="bg-[#1A1A1A]">Offline</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDriver(null);
                          setDriverModalOpen(true);
                        }}
                        className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Driver</span>
                      </button>
                    </div>

                    <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="text-white/50 border-b border-white/[0.06]">
                            <tr>
                              <th className="py-3 px-4 font-semibold">Nama</th>
                              <th className="py-3 px-4 font-semibold">Kendaraan & Plat</th>
                              <th className="py-3 px-4 font-semibold">Kota</th>
                              <th className="py-3 px-4 font-semibold text-right">Rating</th>
                              <th className="py-3 px-4 font-semibold">Status</th>
                              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {filteredDrivers.map((d) => (
                              <tr key={d.id} className="hover:bg-white/[0.03]">
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <div className="font-bold text-white">{d.name}</div>
                                  <div className="text-white/45 tabular-nums">{d.phone}</div>
                                </td>
                                <td className="py-3 px-4">
                                  <div className="text-white/90">{d.vehicle}</div>
                                  <div className="text-white/45 font-mono">{d.plate}</div>
                                </td>
                                <td className="py-3 px-4 text-white/80 whitespace-nowrap">{d.city}</td>
                                <td className="py-3 px-4 text-right font-bold tabular-nums text-white">
                                  <div>{getDriverDisplayedRating(d, reviews).toFixed(2)}</div>
                                  {typeof d.ratingOverride === 'number' && (
                                    <div className="text-[10px] font-semibold text-[#F59E0B]">
                                      Override
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <select
                                    value={d.status}
                                      onChange={(e) => {
                                        const next = e.target.value as AdminDriverStatus;
                                        onDriversChange(
                                          drivers.map((item) =>
                                            item.id === d.id ? { ...item, status: next } : item
                                          )
                                        );
                                        onLogAdminAction('driver', `Ubah status driver ${d.name}`, `Status -> ${next}`);
                                        flashNotice(`Status ${d.name} diubah ke ${next}.`);
                                      }}
                                    className={`min-h-[34px] px-2.5 rounded-lg bg-[#242424] border border-white/10 text-xs font-bold ${
                                      d.status === 'online'
                                        ? 'text-emerald-400'
                                        : d.status === 'sibuk'
                                          ? 'text-amber-300'
                                          : 'text-white/50'
                                    }`}
                                  >
                                    <option value="online" className="bg-[#1A1A1A] text-white">Online</option>
                                    <option value="sibuk" className="bg-[#1A1A1A] text-white">Sibuk</option>
                                    <option value="offline" className="bg-[#1A1A1A] text-white">Offline</option>
                                  </select>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      aria-label={`Edit ${d.name}`}
                                      onClick={() => {
                                        setEditingDriver(d);
                                        setDriverModalOpen(true);
                                      }}
                                      className="w-8 h-8 rounded-lg bg-[#262626] hover:bg-[#343434] flex items-center justify-center text-white"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Hapus ${d.name}`}
                                      onClick={() =>
                                        setDeleteTarget({
                                          title: 'Hapus driver?',
                                          message: `Data contoh driver "${d.name}" akan dihapus dari penyimpanan lokal.`,
                                          onConfirm: () => {
                                            onDriversChange(drivers.filter((item) => item.id !== d.id));
                                            onLogAdminAction('driver', `Hapus driver ${d.name}`, `${d.vehicle} (${d.plate})`);
                                            setDeleteTarget(null);
                                            flashNotice(`Driver ${d.name} dihapus.`);
                                          },
                                        })
                                      }
                                      className="w-8 h-8 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}

                {driverSubTab === 'pendaftaran' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-[#1A1A1A] border border-amber-500/30 p-3.5 flex items-start gap-3">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div className="text-xs text-white/80 leading-relaxed">
                        <strong className="text-white">Verifikasi Pendaftar Driver (Mode Simulasi)</strong> —
                        seluruh berkas di bawah adalah <strong>contoh / simulasi</strong>. Menyetujui pendaftar akan langsung mengaktifkan data driver contoh ke daftar driver aktif.
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: 'semua', label: `Semua (${driverApplications.length})` },
                          {
                            id: 'menunggu',
                            label: `Menunggu (${driverApplications.filter((a) => a.status === 'menunggu').length})`,
                          },
                          {
                            id: 'disetujui',
                            label: `Disetujui (${driverApplications.filter((a) => a.status === 'disetujui').length})`,
                          },
                          {
                            id: 'ditolak',
                            label: `Ditolak (${driverApplications.filter((a) => a.status === 'ditolak').length})`,
                          },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setAppStatusFilter(f.id)}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border transition-colors ${
                            appStatusFilter === f.id
                              ? 'bg-[#E51E2B] border-[#E51E2B] text-white'
                              : 'bg-[#1F1F1F] border-white/10 text-white/75 hover:bg-[#282828]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {filteredApplications.length === 0 ? (
                      <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-8 text-center text-xs text-white/60">
                        Belum ada pendaftaran driver simulasi pada filter ini.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {filteredApplications.map((app) => {
                          const draftNote = appAdminNotes[app.id] ?? app.adminNote ?? '';
                          const statusBadge =
                            app.status === 'disetujui'
                              ? {
                                  label: 'Disetujui',
                                  cls: 'bg-[#16A34A]/15 text-emerald-400 border-[#16A34A]/35',
                                  icon: <CheckCircle2 className="w-3.5 h-3.5" />,
                                }
                              : app.status === 'ditolak'
                                ? {
                                    label: 'Ditolak',
                                    cls: 'bg-[#E51E2B]/15 text-red-400 border-[#E51E2B]/35',
                                    icon: <XCircle className="w-3.5 h-3.5" />,
                                  }
                                : {
                                    label: 'Menunggu Verifikasi',
                                    cls: 'bg-[#F59E0B]/15 text-amber-300 border-[#F59E0B]/35',
                                    icon: <Clock className="w-3.5 h-3.5" />,
                                  };

                          return (
                            <article
                              key={app.id}
                              className="rounded-2xl bg-[#1A1A1A] border border-white/[0.08] p-4 sm:p-5 space-y-4"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[11px] font-mono text-white/50">
                                      {app.id}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-white/[0.07] text-[10px] font-bold text-white/80 uppercase">
                                      Simulasi · {app.serviceType}
                                    </span>
                                    <span className="text-[11px] text-white/45">
                                      {formatShortDate(app.createdAt)}
                                    </span>
                                  </div>
                                  <h3 className="text-base font-extrabold text-white mt-1">
                                    {app.fullName}
                                  </h3>
                                  <p className="text-xs text-white/65 mt-0.5">
                                    {app.city} · {app.phone} · {app.email}
                                  </p>
                                </div>

                                <span
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${statusBadge.cls}`}
                                >
                                  {statusBadge.icon}
                                  <span>{statusBadge.label}</span>
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                <div className="rounded-xl bg-[#222222] border border-white/[0.06] p-3 space-y-1">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                                    Data Diri (Contoh)
                                  </div>
                                  <div className="text-white/90">
                                    NIK Contoh: <span className="font-mono">{app.nik}</span>
                                  </div>
                                  <div className="text-white/75">Alamat: {app.address}</div>
                                </div>
                                <div className="rounded-xl bg-[#222222] border border-white/[0.06] p-3 space-y-1">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                                    Data Kendaraan (Contoh)
                                  </div>
                                  <div className="font-bold text-white">
                                    {app.vehicleModel} ({app.vehicleYear}) · {app.vehicleColor}
                                  </div>
                                  <div className="font-mono text-white/75">Plat: {app.plateNumber}</div>
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                                  Pratinjau 5 Dokumen Simulasi (Ketuk untuk perbesar)
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                                  {DRIVER_DOC_META.map((meta) => {
                                    const doc = app.documents[meta.key as DriverDocKey];
                                    return (
                                      <div
                                        key={meta.key}
                                        className="rounded-xl bg-[#222222] border border-white/[0.07] p-2 space-y-1.5"
                                      >
                                        <div className="text-[11px] font-bold text-white truncate">
                                          {meta.label}
                                        </div>
                                        {doc?.dataUrl ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPreviewDoc({
                                                title: meta.label,
                                                dataUrl: doc.dataUrl,
                                                applicantName: app.fullName,
                                                fileName: doc.fileName,
                                              })
                                            }
                                            className="group relative w-full h-24 rounded-lg overflow-hidden bg-[#141414] border border-white/10 block"
                                          >
                                            <img
                                              src={doc.dataUrl}
                                              alt={`${meta.label} ${app.fullName}`}
                                              className="w-full h-full object-cover"
                                            />
                                            <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                              <ZoomIn className="w-4 h-4 text-white" />
                                            </span>
                                          </button>
                                        ) : (
                                          <div className="w-full h-24 rounded-lg bg-[#181818] border border-dashed border-white/10 flex items-center justify-center text-[10px] text-white/40">
                                            Belum ada
                                          </div>
                                        )}
                                        <div className="text-[10px] text-white/50 truncate tabular-nums">
                                          {doc ? `${doc.fileName} (${Math.max(1, Math.round(doc.sizeBytes / 1024))} KB)` : '—'}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="pt-3 border-t border-white/[0.07] flex flex-col lg:flex-row lg:items-center gap-2.5">
                                <input
                                  value={draftNote}
                                  onChange={(e) =>
                                    setAppAdminNotes((prev) => ({
                                      ...prev,
                                      [app.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Catatan verifikasi admin / alasan penolakan (opsional)..."
                                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#222222] border border-white/[0.08] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                                />
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onReviewDriverApplication(
                                          app.id,
                                          'disetujui',
                                          draftNote.trim() || 'Verifikasi simulasi disetujui admin.'
                                        );
                                        onLogAdminAction(
                                          'driver',
                                          `Setujui pendaftar driver ${app.id}`,
                                          `${app.fullName} (${app.city}) disetujui ke roster simulasi.`
                                        );
                                        flashNotice(`Pendaftaran ${app.fullName} disetujui.`);
                                      }}
                                      className="min-h-[40px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold flex items-center gap-1.5"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Setujui</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onReviewDriverApplication(
                                          app.id,
                                          'ditolak',
                                          draftNote.trim() || 'Contoh berkas perlu dilengkapi ulang.'
                                        );
                                        onLogAdminAction(
                                          'driver',
                                          `Tolak pendaftar driver ${app.id}`,
                                          `${app.fullName} ditolak dengan catatan simulasi.`
                                        );
                                        flashNotice(`Pendaftaran ${app.fullName} ditolak.`);
                                      }}
                                      className="min-h-[40px] px-3.5 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white text-xs font-extrabold flex items-center gap-1.5"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Tolak</span>
                                    </button>
                                    {onDeleteDriverApplication && (
                                      <button
                                        type="button"
                                        aria-label={`Hapus pendaftar ${app.fullName}`}
                                        onClick={() =>
                                          setDeleteTarget({
                                            title: 'Hapus pendaftaran simulasi?',
                                            message: `Berkas pendaftaran simulasi "${app.fullName}" akan dihapus dari penyimpanan lokal.`,
                                            onConfirm: () => {
                                              onDeleteDriverApplication(app.id);
                                              onLogAdminAction(
                                                'driver',
                                                `Hapus pendaftar ${app.id}`,
                                                `Data pendaftaran ${app.fullName} dihapus.`
                                              );
                                              setDeleteTarget(null);
                                              flashNotice(`Pendaftaran ${app.fullName} dihapus.`);
                                            },
                                          })
                                        }
                                        className="w-10 h-10 rounded-xl bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

            {/* 3A. PELANGGAN */}
            {tab === 'pelanggan' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Total Pelanggan (Simulasi)</div>
                    <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                      {customerDirectory.length}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Memiliki Email Digital</div>
                    <div className="text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                      {customerDirectory.filter((c) => c.email && c.email !== '-').length}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Total Transaksi Tercatat</div>
                    <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                      {formatRupiah(customerDirectory.reduce((s, c) => s + c.totalSpend, 0))}
                    </div>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Cari nama pelanggan, email, nomor HP, atau kota..."
                    className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>

                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
                  {filteredCustomers.length === 0 ? (
                    <div className="p-8 text-center text-xs text-white/55">
                      Tidak ada pelanggan yang sesuai pencarian.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-white/50 border-b border-white/[0.06]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Pelanggan</th>
                            <th className="py-3 px-4 font-semibold">Kontak &amp; Email</th>
                            <th className="py-3 px-4 font-semibold">Kota</th>
                            <th className="py-3 px-4 font-semibold text-right">Order</th>
                            <th className="py-3 px-4 font-semibold text-right">Total Transaksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {filteredCustomers.map((c) => (
                            <tr
                              key={c.key}
                              onClick={() => setSelectedCustomer(c)}
                              className="hover:bg-white/[0.03] cursor-pointer"
                            >
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="font-bold text-white">{c.name}</div>
                                <div className="text-[11px] text-white/45">{c.sourceLabel}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="text-white/90 truncate max-w-[220px]">{c.email}</div>
                                <div className="text-[11px] text-white/50 tabular-nums">{c.phone}</div>
                              </td>
                              <td className="py-3 px-4 text-white/80 whitespace-nowrap">{c.city}</td>
                              <td className="py-3 px-4 text-right font-bold tabular-nums text-white whitespace-nowrap">
                                {c.totalOrders}x
                              </td>
                              <td className="py-3 px-4 text-right font-extrabold tabular-nums text-emerald-400 whitespace-nowrap">
                                {formatRupiah(c.totalSpend)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3B. RATING & ULASAN DRIVER */}
            {tab === 'rating' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 flex items-start gap-3">
                  <Info className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <p className="text-xs text-white/75 leading-relaxed">
                    <strong className="text-white">Data contoh &amp; simulasi lokal</strong> — atur rating tampil driver di belakang layar (override) dan moderasi ulasan pelanggan untuk layanan ojol Motor, Mobil, dan Kurir. Perubahan rating langsung tercermin di penawaran driver dan lacak order.
                  </p>
                </div>

                {/* Summary cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Total Ulasan (Simulasi)</div>
                    <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                      {ratingMetrics.total}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Ditampilkan / Disembunyikan</div>
                    <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                      {ratingMetrics.visibleCount}{' '}
                      <span className="text-sm font-bold text-white/50">
                        / {ratingMetrics.hiddenCount} disembunyikan
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4">
                    <div className="text-[11px] font-semibold text-white/55">Override Rating Driver</div>
                    <div className="text-xl font-extrabold text-[#F59E0B] mt-1 tabular-nums">
                      {ratingMetrics.overrideCount} driver
                    </div>
                  </div>
                </div>

                {/* Section A: Driver Rating Override */}
                <section className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      Pengaturan Rating Tampil Driver (Override)
                    </h3>
                    <p className="text-[11px] text-white/55 mt-0.5">
                      Set rating manual antara 1.00 sampai 5.00 untuk ditampilkan ke pelanggan, atau reset ke perhitungan otomatis dari ulasan.
                    </p>
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {drivers.map((d) => {
                      const stats = getDriverReviewStats(d.name, reviews);
                      const displayed = getDriverDisplayedRating(d, reviews);
                      const hasOverride =
                        typeof d.ratingOverride === 'number' && !Number.isNaN(d.ratingOverride);
                      const draftVal =
                        overrideDrafts[d.id] ??
                        (hasOverride ? Number(d.ratingOverride).toFixed(2) : displayed.toFixed(2));

                      return (
                        <div
                          key={d.id}
                          className="py-3 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-white">{d.name}</span>
                              <span className="text-[11px] text-white/50">
                                {d.city} · {d.plate}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  hasOverride
                                    ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                                    : 'bg-white/[0.06] text-white/70'
                                }`}
                              >
                                {hasOverride ? 'Override Admin' : 'Otomatis'}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/60">
                              <span className="inline-flex items-center gap-1 font-bold text-white tabular-nums">
                                <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                                Tampil: {displayed.toFixed(2)}
                              </span>
                              <span className="tabular-nums">
                                Basis contoh: {d.rating.toFixed(2)}
                              </span>
                              <span className="tabular-nums">
                                {stats.count > 0 && stats.average !== null
                                  ? `Rata-rata ulasan tampil: ${stats.average.toFixed(2)} (${stats.count} ulasan)`
                                  : 'Belum ada ulasan tampil'}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <label className="flex items-center gap-1.5 text-[11px] text-white/60">
                              <span>Rating:</span>
                              <input
                                type="number"
                                min="1"
                                max="5"
                                step="0.05"
                                value={draftVal}
                                onChange={(e) =>
                                  setOverrideDrafts((prev) => ({
                                    ...prev,
                                    [d.id]: e.target.value,
                                  }))
                                }
                                className="w-20 min-h-[36px] px-2.5 rounded-lg bg-[#242424] border border-white/10 text-xs font-bold text-white text-right tabular-nums focus:outline-none focus:border-[#E51E2B]"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const parsed = parseFloat(draftVal.replace(',', '.'));
                                if (Number.isNaN(parsed)) {
                                  flashNotice('Masukkan angka rating valid antara 1.00 dan 5.00.');
                                  return;
                                }
                                const clamped = Math.round(Math.min(5, Math.max(1, parsed)) * 100) / 100;
                                onDriversChange(
                                  drivers.map((item) =>
                                    item.id === d.id ? { ...item, ratingOverride: clamped } : item
                                  )
                                );
                                setOverrideDrafts((prev) => ({
                                  ...prev,
                                  [d.id]: clamped.toFixed(2),
                                }));
                                onLogAdminAction('rating', `Override rating ${d.name}`, `Rating tampil diatur ke ${clamped.toFixed(2)}`);
                                flashNotice(
                                  `Rating tampil ${d.name} diatur ke ${clamped.toFixed(2)} (simulasi).`
                                );
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white"
                            >
                              Simpan Override
                            </button>
                            {hasOverride && (
                              <button
                                type="button"
                                onClick={() => {
                                  onDriversChange(
                                    drivers.map((item) =>
                                      item.id === d.id ? { ...item, ratingOverride: null } : item
                                    )
                                  );
                                  setOverrideDrafts((prev) => {
                                    const next = { ...prev };
                                    delete next[d.id];
                                    return next;
                                  });
                                  onLogAdminAction('rating', `Reset override rating ${d.name}`, 'Dikembalikan ke rata-rata otomatis');
                                  flashNotice(
                                    `Rating ${d.name} dikembalikan ke perhitungan otomatis.`
                                  );
                                }}
                                className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white/85 flex items-center gap-1"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reset</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Section B: Customer Reviews List */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={reviewSearch}
                        onChange={(e) => setReviewSearch(e.target.value)}
                        placeholder="Cari driver, pelanggan, order ID, atau komentar..."
                        className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#1A1A1A] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#E51E2B]"
                      />
                    </div>
                    <select
                      value={reviewServiceFilter}
                      onChange={(e) =>
                        setReviewServiceFilter(e.target.value as 'semua' | 'motor' | 'mobil' | 'kurir')
                      }
                      className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] border border-white/[0.08] text-xs text-white"
                    >
                      <option value="semua" className="bg-[#1A1A1A]">Semua layanan</option>
                      <option value="motor" className="bg-[#1A1A1A]">KamOjek Motor</option>
                      <option value="mobil" className="bg-[#1A1A1A]">KamOjek Mobil</option>
                      <option value="kurir" className="bg-[#1A1A1A]">KamOjek Kurir</option>
                    </select>
                    <select
                      value={reviewVisFilter}
                      onChange={(e) =>
                        setReviewVisFilter(e.target.value as 'semua' | 'visible' | 'hidden')
                      }
                      className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] border border-white/[0.08] text-xs text-white"
                    >
                      <option value="semua" className="bg-[#1A1A1A]">Semua status tampil</option>
                      <option value="visible" className="bg-[#1A1A1A]">Ditampilkan</option>
                      <option value="hidden" className="bg-[#1A1A1A]">Disembunyikan</option>
                    </select>
                  </div>

                  {filteredReviews.length === 0 ? (
                    <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-8 text-center text-xs text-white/50">
                      Belum ada rating atau ulasan sesuai filter ini.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredReviews.map((rev) => (
                        <article
                          key={rev.id}
                          className={`rounded-2xl bg-[#1A1A1A] border p-4 space-y-2.5 ${
                            rev.hidden
                              ? 'border-white/[0.04] opacity-75'
                              : 'border-white/[0.07]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="font-mono text-white/50">{rev.orderId}</span>
                                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-white/80 font-semibold">
                                  {rev.service === 'motor'
                                    ? 'Motor'
                                    : rev.service === 'mobil'
                                      ? 'Mobil'
                                      : 'Kurir'}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-white/60 font-medium">
                                  {rev.isSample ? 'Data contoh / Simulasi' : 'Simulasi lokal'}
                                </span>
                                {rev.hidden && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#331E20] text-[#FCA5A5] font-bold">
                                    Disembunyikan Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-sm font-extrabold text-white">
                                Driver: {rev.driverName}{' '}
                                <span className="text-xs font-normal text-white/55">
                                  · oleh {rev.customerName}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-4 h-4 ${
                                    star <= rev.rating
                                      ? 'text-[#F59E0B] fill-[#F59E0B]'
                                      : 'text-white/20'
                                  }`}
                                />
                              ))}
                              <span className="ml-1 text-xs font-extrabold text-white tabular-nums">
                                {rev.rating.toFixed(1)}
                              </span>
                            </div>
                          </div>

                          {rev.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {rev.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="px-2.5 py-0.5 rounded-lg bg-[#242424] border border-white/[0.07] text-[11px] font-semibold text-white/80"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          {rev.comment ? (
                            <p className="text-xs text-white/85 leading-relaxed">
                              &ldquo;{rev.comment}&rdquo;
                            </p>
                          ) : (
                            <p className="text-[11px] italic text-white/45">
                              Tanpa komentar tertulis.
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                            <span className="text-[11px] text-white/45">
                              {formatShortDate(rev.createdAt)}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingReview(rev)}
                                className="min-h-[34px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1.5"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onReviewsChange(
                                    reviews.map((item) =>
                                      item.id === rev.id
                                        ? { ...item, hidden: !item.hidden }
                                        : item
                                    )
                                  );
                                  onLogAdminAction(
                                    'rating',
                                    `${rev.hidden ? 'Tampilkan' : 'Sembunyikan'} ulasan ${rev.orderId}`,
                                    `Driver ${rev.driverName}`
                                  );
                                  flashNotice(
                                    rev.hidden
                                      ? `Ulasan ${rev.orderId} ditampilkan kembali.`
                                      : `Ulasan ${rev.orderId} disembunyikan.`
                                  );
                                }}
                                className="min-h-[34px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white/85 flex items-center gap-1.5"
                              >
                                {rev.hidden ? (
                                  <>
                                    <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Tampilkan</span>
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5 text-[#F59E0B]" />
                                    <span>Sembunyikan</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    title: 'Hapus ulasan pelanggan?',
                                    message: `Ulasan untuk driver "${rev.driverName}" (${rev.orderId}) akan dihapus dari daftar lokal.`,
                                    onConfirm: () => {
                                      onReviewsChange(
                                        reviews.filter((item) => item.id !== rev.id)
                                      );
                                      onLogAdminAction('rating', `Hapus ulasan ${rev.orderId}`, `Driver ${rev.driverName}`);
                                      setDeleteTarget(null);
                                      flashNotice(`Ulasan ${rev.orderId} dihapus.`);
                                    },
                                  })
                                }
                                className="min-h-[34px] px-3 rounded-lg bg-[#331E20] hover:bg-[#46272A] text-xs font-bold text-[#FCA5A5] flex items-center gap-1.5"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* 4. PRODUK DESAIN */}
            {tab === 'desain' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Kelola katalog <strong className="text-white">Jual Desain</strong> (data contoh). Perubahan langsung tercermin di halaman pengguna.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDesign(null);
                      setDesignModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Desain</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {designCatalog.map((item) => {
                    const isActive = item.active !== false;
                    const stockLabel =
                      typeof item.stock === 'number'
                        ? item.stock === 0
                          ? 'Stok Habis'
                          : `Stok ${item.stock}`
                        : 'Stok Tak Terbatas';
                    return (
                      <article
                        key={item.id}
                        className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 flex flex-col gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-20 rounded-xl overflow-hidden bg-[#141414] border border-white/10 shrink-0">
                            <DesignArtworkPreview item={item} className="w-full h-full" />
                          </div>
                          <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] text-white/50 truncate">
                                Contoh · {item.category} · {item.formats.join(' / ')}
                              </div>
                              <h3 className="text-sm font-extrabold text-white mt-0.5 truncate">
                                {item.title}
                              </h3>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span
                                  className={`px-2 py-0.5 rounded font-bold tabular-nums ${
                                    item.stock === 0
                                      ? 'bg-[#331E20] text-[#FCA5A5]'
                                      : 'bg-[#242424] text-white/75'
                                  }`}
                                >
                                  {stockLabel}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#242424] text-white/70 truncate max-w-[175px]">
                                  <Mail className="w-2.5 h-2.5 inline mr-1 text-emerald-400" />
                                  {item.deliveryFileName
                                    ? `${item.deliveryFileName}${
                                        item.deliveryFileSizeBytes
                                          ? ` (${formatBytesLabel(item.deliveryFileSizeBytes)})`
                                          : ''
                                      }`
                                    : 'Paket simulasi otomatis'}
                                </span>
                              </div>
                            </div>
                            <div className="shrink-0">
                              <PromoPriceBlock
                                price={item.price}
                                originalPrice={item.originalPrice}
                                promoPrice={item.promoPrice}
                                size="sm"
                                align="right"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => {
                              onDesignCatalogChange(
                                designCatalog.map((d) =>
                                  d.id === item.id ? { ...d, active: !isActive } : d
                                )
                              );
                              onLogAdminAction(
                                'produk',
                                `${!isActive ? 'Aktifkan' : 'Nonaktifkan'} Desain`,
                                item.title
                              );
                              flashNotice(
                                `${item.title} ${!isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                              );
                            }}
                            className={`text-xs font-bold ${
                              isActive ? 'text-emerald-400' : 'text-white/45'
                            }`}
                          >
                            {isActive ? 'Aktif (tampil)' : 'Nonaktif (disembunyikan)'}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDesign(item);
                                setDesignModalOpen(true);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus produk desain?',
                                  message: `Produk "${item.title}" akan dihapus dari katalog lokal.`,
                                  onConfirm: () => {
                                    onDesignCatalogChange(designCatalog.filter((d) => d.id !== item.id));
                                    onLogAdminAction('produk', 'Hapus Produk Desain', item.title);
                                    setDeleteTarget(null);
                                    flashNotice(`Produk "${item.title}" dihapus.`);
                                  },
                                })
                              }
                              className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                              aria-label={`Hapus ${item.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. JASA DESAIN */}
            {tab === 'jasa' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Kelola paket <strong className="text-white">Jasa Desain</strong> (data contoh). Perubahan langsung muncul di form pengguna.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingService(null);
                      setServiceModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Jasa</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {designServices.map((pkg) => {
                    const isActive = pkg.active !== false;
                    return (
                      <article
                        key={pkg.id}
                        className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] text-white/50">
                              Contoh · Estimasi {pkg.etaDays}
                            </div>
                            <h3 className="text-base font-extrabold text-white mt-0.5 truncate">
                              {pkg.title}
                            </h3>
                          </div>
                          <div className="shrink-0">
                            <ServicePromoRange
                              priceMin={pkg.priceMin}
                              priceMax={pkg.priceMax}
                              originalPriceMin={pkg.originalPriceMin}
                              originalPriceMax={pkg.originalPriceMax}
                            />
                          </div>
                        </div>
                        <p className="text-xs text-white/65 leading-relaxed">{pkg.description}</p>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => {
                              onDesignServicesChange(
                                designServices.map((s) =>
                                  s.id === pkg.id ? { ...s, active: !isActive } : s
                                )
                              );
                              onLogAdminAction('produk', `${!isActive ? 'Aktifkan' : 'Nonaktifkan'} Jasa Desain`, pkg.title);
                              flashNotice(
                                `Paket ${pkg.title} ${!isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                              );
                            }}
                            className={`text-xs font-bold ${
                              isActive ? 'text-emerald-400' : 'text-white/45'
                            }`}
                          >
                            {isActive ? 'Aktif' : 'Nonaktif'}
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingService(pkg);
                                setServiceModalOpen(true);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus paket jasa?',
                                  message: `Paket "${pkg.title}" akan dihapus dari daftar lokal.`,
                                  onConfirm: () => {
                                    onDesignServicesChange(designServices.filter((s) => s.id !== pkg.id));
                                    onLogAdminAction('produk', 'Hapus Jasa Desain', pkg.title);
                                    setDeleteTarget(null);
                                    flashNotice(`Paket "${pkg.title}" dihapus.`);
                                  },
                                })
                              }
                              className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                              aria-label={`Hapus ${pkg.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 6. EBOOK */}
            {tab === 'ebook' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Kelola katalog <strong className="text-white">Jual Ebook</strong> (data contoh). Perubahan langsung tercermin di halaman pengguna.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEbook(null);
                      setEbookModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Ebook</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ebookCatalog.map((ebk) => {
                    const isActive = ebk.active !== false;
                    const stockLabel =
                      typeof ebk.stock === 'number'
                        ? ebk.stock === 0
                          ? 'Stok Habis'
                          : `Stok ${ebk.stock}`
                        : 'Stok Tak Terbatas';
                    return (
                      <article
                        key={ebk.id}
                        className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 flex flex-col gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-20 rounded-xl overflow-hidden bg-[#141414] border border-white/10 shrink-0">
                            <EbookCoverPreview ebook={ebk} className="w-full h-full" />
                          </div>
                          <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] text-white/50 tabular-nums truncate">
                                Contoh · {ebk.category} · {ebk.pages} hal · {ebk.formats.join('/')}
                              </div>
                              <h3 className="text-sm font-extrabold text-white mt-0.5 truncate">
                                {ebk.title}
                              </h3>
                              <div className="text-xs text-white/55 truncate mt-0.5">{ebk.author}</div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span
                                  className={`px-2 py-0.5 rounded font-bold tabular-nums ${
                                    ebk.stock === 0
                                      ? 'bg-[#331E20] text-[#FCA5A5]'
                                      : 'bg-[#242424] text-white/75'
                                  }`}
                                >
                                  {stockLabel}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#242424] text-white/70 truncate max-w-[175px]">
                                  <Mail className="w-2.5 h-2.5 inline mr-1 text-emerald-400" />
                                  {ebk.deliveryFileName
                                    ? `${ebk.deliveryFileName}${
                                        ebk.deliveryFileSizeBytes
                                          ? ` (${formatBytesLabel(ebk.deliveryFileSizeBytes)})`
                                          : ''
                                      }`
                                    : 'PDF simulasi otomatis'}
                                </span>
                              </div>
                            </div>
                            <div className="shrink-0">
                              <PromoPriceBlock
                                price={ebk.price}
                                originalPrice={ebk.originalPrice}
                                promoPrice={ebk.promoPrice}
                                size="sm"
                                align="right"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => {
                              onEbookCatalogChange(
                                ebookCatalog.map((e) =>
                                  e.id === ebk.id ? { ...e, active: !isActive } : e
                                )
                              );
                              onLogAdminAction(
                                'produk',
                                `${!isActive ? 'Aktifkan' : 'Nonaktifkan'} Ebook`,
                                ebk.title
                              );
                              flashNotice(
                                `${ebk.title} ${!isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                              );
                            }}
                            className={`text-xs font-bold ${
                              isActive ? 'text-emerald-400' : 'text-white/45'
                            }`}
                          >
                            {isActive ? 'Aktif (tampil)' : 'Nonaktif (disembunyikan)'}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEbook(ebk);
                                setEbookModalOpen(true);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus ebook?',
                                  message: `Ebook "${ebk.title}" akan dihapus dari katalog lokal.`,
                                  onConfirm: () => {
                                    onEbookCatalogChange(ebookCatalog.filter((e) => e.id !== ebk.id));
                                    onLogAdminAction('produk', 'Hapus Ebook', ebk.title);
                                    setDeleteTarget(null);
                                    flashNotice(`Ebook "${ebk.title}" dihapus.`);
                                  },
                                })
                              }
                              className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                              aria-label={`Hapus ${ebk.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 6B. PRODUK VIDEO */}
            {tab === 'video' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Kelola katalog <strong className="text-white">Jual Video</strong> (data contoh). Harga asli &amp; harga promo langsung tampil di halaman pengguna.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVideo(null);
                      setVideoModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Video</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {videoCatalog.map((vid) => {
                    const isActive = vid.active !== false;
                    const stockLabel =
                      typeof vid.stock === 'number'
                        ? vid.stock === 0
                          ? 'Stok Habis'
                          : `Stok ${vid.stock}`
                        : 'Stok Tak Terbatas';
                    return (
                      <article
                        key={vid.id}
                        className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 flex flex-col gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-24 aspect-video rounded-xl overflow-hidden bg-[#141414] border border-white/10 shrink-0">
                            <VideoArtworkPreview video={vid} className="w-full h-full" />
                          </div>
                          <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] text-white/50 tabular-nums truncate">
                                Contoh · {vid.category} · {vid.duration} · {vid.formats.join('/')} {vid.resolution}
                              </div>
                              <h3 className="text-sm font-extrabold text-white mt-0.5 truncate">
                                {vid.title}
                              </h3>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span
                                  className={`px-2 py-0.5 rounded font-bold tabular-nums ${
                                    vid.stock === 0
                                      ? 'bg-[#331E20] text-[#FCA5A5]'
                                      : 'bg-[#242424] text-white/75'
                                  }`}
                                >
                                  {stockLabel}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#242424] text-white/70 truncate max-w-[165px]">
                                  <Mail className="w-2.5 h-2.5 inline mr-1 text-emerald-400" />
                                  {vid.deliveryFileName
                                    ? `${vid.deliveryFileName}${
                                        vid.deliveryFileSizeBytes
                                          ? ` (${formatBytesLabel(vid.deliveryFileSizeBytes)})`
                                          : ''
                                      }`
                                    : 'MP4 simulasi otomatis'}
                                </span>
                              </div>
                            </div>
                            <div className="shrink-0">
                              <PromoPriceBlock
                                price={vid.price}
                                originalPrice={vid.originalPrice}
                                promoPrice={vid.promoPrice}
                                size="sm"
                                align="right"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => {
                              onVideoCatalogChange(
                                videoCatalog.map((v) =>
                                  v.id === vid.id ? { ...v, active: !isActive } : v
                                )
                              );
                              onLogAdminAction(
                                'produk',
                                `${!isActive ? 'Aktifkan' : 'Nonaktifkan'} Video`,
                                vid.title
                              );
                              flashNotice(
                                `${vid.title} ${!isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                              );
                            }}
                            className={`text-xs font-bold ${
                              isActive ? 'text-emerald-400' : 'text-white/45'
                            }`}
                          >
                            {isActive ? 'Aktif (tampil)' : 'Nonaktif (disembunyikan)'}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVideo(vid);
                                setVideoModalOpen(true);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus produk video?',
                                  message: `Video "${vid.title}" akan dihapus dari katalog lokal.`,
                                  onConfirm: () => {
                                    onVideoCatalogChange(videoCatalog.filter((v) => v.id !== vid.id));
                                    onLogAdminAction('produk', 'Hapus Produk Video', vid.title);
                                    setDeleteTarget(null);
                                    flashNotice(`Video "${vid.title}" dihapus.`);
                                  },
                                })
                              }
                              className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                              aria-label={`Hapus ${vid.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 6C. JASA VIDEO */}
            {tab === 'jasa_video' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Kelola paket <strong className="text-white">Jasa Video</strong> (data contoh). Harga asli &amp; harga promo langsung muncul di form pengguna.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVideoService(null);
                      setVideoServiceModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Jasa Video</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {videoServices.map((pkg) => {
                    const isActive = pkg.active !== false;
                    return (
                      <article
                        key={pkg.id}
                        className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] text-white/50">
                              Contoh · Estimasi {pkg.etaDays}
                            </div>
                            <h3 className="text-base font-extrabold text-white mt-0.5 truncate">
                              {pkg.title}
                            </h3>
                          </div>
                          <div className="shrink-0">
                            <ServicePromoRange
                              priceMin={pkg.priceMin}
                              priceMax={pkg.priceMax}
                              originalPriceMin={pkg.originalPriceMin}
                              originalPriceMax={pkg.originalPriceMax}
                            />
                          </div>
                        </div>
                        <p className="text-xs text-white/65 leading-relaxed">{pkg.description}</p>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => {
                              onVideoServicesChange(
                                videoServices.map((s) =>
                                  s.id === pkg.id ? { ...s, active: !isActive } : s
                                )
                              );
                              onLogAdminAction('produk', `${!isActive ? 'Aktifkan' : 'Nonaktifkan'} Jasa Video`, pkg.title);
                              flashNotice(
                                `Paket ${pkg.title} ${!isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                              );
                            }}
                            className={`text-xs font-bold ${
                              isActive ? 'text-emerald-400' : 'text-white/45'
                            }`}
                          >
                            {isActive ? 'Aktif' : 'Nonaktif'}
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVideoService(pkg);
                                setVideoServiceModalOpen(true);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  title: 'Hapus paket jasa video?',
                                  message: `Paket "${pkg.title}" akan dihapus dari daftar lokal.`,
                                  onConfirm: () => {
                                    onVideoServicesChange(videoServices.filter((s) => s.id !== pkg.id));
                                    onLogAdminAction('produk', 'Hapus Jasa Video', pkg.title);
                                    setDeleteTarget(null);
                                    flashNotice(`Paket "${pkg.title}" dihapus.`);
                                  },
                                })
                              }
                              className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                              aria-label={`Hapus ${pkg.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 7. HARGA / TARIF */}
            {tab === 'tarif' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-white">
                        Tarif Default Indonesia (Lokal)
                      </h2>
                      <p className="text-xs text-white/55 mt-0.5">
                        Dipakai untuk Motor, Mobil, Kurir, dan Food bila kota belum punya tarif khusus. Belum terhubung backend.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftTariffs(DEFAULT_INDONESIA_TARIFFS);
                        setDraftFoodFee('2000');
                        setDraftFareStepMotor('1000');
                        setDraftFareStepKurir('1000');
                        setDraftFareStepMobil('2000');
                        setDraftCommissionPercent(String(DEFAULT_APP_COMMISSION_PERCENT));
                        setFareStepError(null);
                        setCommissionError(null);
                        onResetDefaultTariffs();
                        onLogAdminAction(
                          'tarif',
                          'Reset Tarif, Langkah Tawar & Potongan Driver',
                          `Default Indonesia, tawar Motor/Kurir Rp1.000, Mobil Rp2.000, potongan ${DEFAULT_APP_COMMISSION_PERCENT}%`
                        );
                        flashNotice(`Tarif, langkah tawar (Motor/Kurir Rp1.000, Mobil Rp2.000) & potongan (${DEFAULT_APP_COMMISSION_PERCENT}%) dikembalikan ke default.`);
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Default</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {VEHICLE_OPTIONS.map((v) => {
                      const t = draftTariffs[v.id];
                      return (
                        <div
                          key={v.id}
                          className="rounded-xl bg-[#222222] border border-white/[0.06] p-3.5 space-y-2.5"
                        >
                          <div className="text-sm font-extrabold text-white">{v.name}</div>
                          <div className="grid grid-cols-3 gap-2">
                            {(['baseFare', 'perKmRate', 'minFare'] as (keyof VehicleTariff)[]).map(
                              (field) => (
                                <label key={field} className="block space-y-1">
                                  <span className="text-[11px] text-white/55">
                                    {field === 'baseFare'
                                      ? 'Dasar'
                                      : field === 'perKmRate'
                                        ? 'Per km'
                                        : 'Minimum'}
                                  </span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={t[field]}
                                    onChange={(e) =>
                                      handleUpdateTariffField(v.id, field, e.target.value)
                                    }
                                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#2C2C2C] border border-white/[0.08] text-xs font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                                  />
                                </label>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-3 border-t border-white/[0.07]">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-white/80">
                          Biaya layanan Food (Rp)
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={draftFoodFee}
                          onChange={(e) => setDraftFoodFee(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-xl bg-[#262626] border border-white/[0.08] text-sm font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                        />
                      </label>

                      <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                        <div className="text-xs font-semibold text-white/80">
                          Langkah tawar +/- (Rp)
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <label className="block">
                            <span className="block text-[10px] font-bold text-white/60 mb-0.5">Motor</span>
                            <input
                              id="admin-fare-step-motor-input"
                              type="number"
                              min="1"
                              step="100"
                              value={draftFareStepMotor}
                              onChange={(e) => {
                                setDraftFareStepMotor(e.target.value);
                                setFareStepError(null);
                              }}
                              className="w-full min-h-[40px] px-2 rounded-xl bg-[#262626] border border-white/[0.08] text-xs font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                            />
                          </label>
                          <label className="block">
                            <span className="block text-[10px] font-bold text-white/60 mb-0.5">Kurir</span>
                            <input
                              id="admin-fare-step-kurir-input"
                              type="number"
                              min="1"
                              step="100"
                              value={draftFareStepKurir}
                              onChange={(e) => {
                                setDraftFareStepKurir(e.target.value);
                                setFareStepError(null);
                              }}
                              className="w-full min-h-[40px] px-2 rounded-xl bg-[#262626] border border-white/[0.08] text-xs font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                            />
                          </label>
                          <label className="block">
                            <span className="block text-[10px] font-bold text-white/60 mb-0.5">Mobil</span>
                            <input
                              id="admin-fare-step-mobil-input"
                              type="number"
                              min="1"
                              step="100"
                              value={draftFareStepMobil}
                              onChange={(e) => {
                                setDraftFareStepMobil(e.target.value);
                                setFareStepError(null);
                              }}
                              className="w-full min-h-[40px] px-2 rounded-xl bg-[#262626] border border-white/[0.08] text-xs font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                            />
                          </label>
                        </div>
                        <p className="text-[11px] text-white/60">
                          Default: Motor/Kurir Rp1.000, Mobil Rp2.000.
                        </p>
                        {fareStepError && (
                          <p className="text-xs font-semibold text-[#FF6B74]">{fareStepError}</p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="admin-commission-percent-input" className="block text-xs font-semibold text-white/80">
                          Potongan Aplikasi Driver (%)
                        </label>
                        <input
                          id="admin-commission-percent-input"
                          type="number"
                          min="0"
                          max="50"
                          step="0.5"
                          value={draftCommissionPercent}
                          onChange={(e) => {
                            setDraftCommissionPercent(e.target.value);
                            setCommissionError(null);
                          }}
                          placeholder="Contoh: 15"
                          className="w-full min-h-[42px] px-3 rounded-xl bg-[#262626] border border-white/[0.08] text-sm font-bold text-white tabular-nums focus:outline-none focus:border-[#E51E2B]"
                        />
                        <p className="text-[11px] text-white/60">
                          Langsung memotong tarif kotor di Mode Driver (0–50%).
                        </p>
                        {commissionError && (
                          <p className="text-xs font-semibold text-[#FF6B74]">{commissionError}</p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const fee = Math.max(0, Number(draftFoodFee) || 0);
                        const parseStep = (raw: string) => {
                          const cleaned = raw.trim().replace(/[.,_\s]/g, '');
                          const val = cleaned ? Number(cleaned) : NaN;
                          return Number.isFinite(val) && val > 0 ? Math.max(1, Math.round(val)) : NaN;
                        };
                        const stepMotor = parseStep(draftFareStepMotor);
                        const stepKurir = parseStep(draftFareStepKurir);
                        const stepMobil = parseStep(draftFareStepMobil);
                        if (!Number.isFinite(stepMotor) || !Number.isFinite(stepKurir) || !Number.isFinite(stepMobil)) {
                          setFareStepError(
                            'Langkah tawar Motor, Kurir, dan Mobil harus angka positif lebih dari 0.'
                          );
                          return;
                        }
                        const parsedCommission = Number(draftCommissionPercent.replace(',', '.'));
                        if (!Number.isFinite(parsedCommission) || parsedCommission < 0 || parsedCommission > 50) {
                          setCommissionError('Potongan aplikasi harus antara 0% sampai 50%.');
                          return;
                        }
                        const nextSteps: FareBidSteps = {
                          motor: stepMotor,
                          kurir: stepKurir,
                          mobil: stepMobil,
                        };
                        const normalizedCommission = Math.round(parsedCommission * 10) / 10;
                        setFareStepError(null);
                        setCommissionError(null);
                        setDraftFareStepMotor(String(stepMotor));
                        setDraftFareStepKurir(String(stepKurir));
                        setDraftFareStepMobil(String(stepMobil));
                        setDraftCommissionPercent(String(normalizedCommission));
                        onSaveDefaultTariffs(
                          draftTariffs,
                          Math.round(fee),
                          nextSteps,
                          normalizedCommission
                        );
                        onLogAdminAction(
                          'tarif',
                          'Simpan Tarif, Langkah Tawar & Potongan',
                          `Food fee ${formatRupiah(Math.round(fee))} · Motor ${formatRupiah(stepMotor)} · Kurir ${formatRupiah(stepKurir)} · Mobil ${formatRupiah(stepMobil)} · Potongan ${normalizedCommission}%`
                        );
                        flashNotice(
                          `Tarif, langkah tawar (Motor ${formatRupiah(stepMotor)}, Kurir ${formatRupiah(stepKurir)}, Mobil ${formatRupiah(stepMobil)}) & potongan (${normalizedCommission}%) tersimpan.`
                        );
                      }}
                      className="min-h-[46px] px-6 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white whitespace-nowrap shrink-0"
                    >
                      Simpan Tarif
                    </button>
                  </div>

                  {/* Preview kalkulasi potongan aplikasi */}
                  {(() => {
                    const previewPct = Math.min(
                      50,
                      Math.max(0, Number(draftCommissionPercent.replace(',', '.')) || 0)
                    );
                    const sample = calculateDriverCommission(20000, previewPct);
                    return (
                      <div className="rounded-xl bg-[#222222] border border-white/[0.06] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-white/70">
                          Simulasi order <strong className="text-white tabular-nums">{formatRupiah(sample.grossFare)}</strong>:
                        </span>
                        <div className="flex flex-wrap items-center gap-3 tabular-nums">
                          <span className="text-amber-300 font-bold">
                            Potongan {sample.commissionPercent}% (-{formatRupiah(sample.commissionAmount)})
                          </span>
                          <span className="text-emerald-400 font-extrabold">
                            Bersih Driver: {formatRupiah(sample.netEarnings)}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Read-only summary for Desain / Jasa / Ebook / Video */}
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-white">
                    Ringkasan harga Desain, Jasa, Ebook &amp; Video (contoh)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setTab('desain')}
                      className="text-left rounded-xl bg-[#222222] hover:bg-[#2A2A2A] p-3.5 space-y-1 transition-colors"
                    >
                      <div className="text-white/55">Produk Desain ({designCatalog.length})</div>
                      <div className="font-extrabold text-white tabular-nums">
                        {formatRupiah(Math.min(...designCatalog.map((d) => d.price), 0))} –{' '}
                        {formatRupiah(Math.max(...designCatalog.map((d) => d.price), 0))}
                      </div>
                      <div className="text-[#FF6B74] font-semibold">Ubah harga/promo →</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('jasa')}
                      className="text-left rounded-xl bg-[#222222] hover:bg-[#2A2A2A] p-3.5 space-y-1 transition-colors"
                    >
                      <div className="text-white/55">Jasa Desain ({designServices.length})</div>
                      <div className="font-extrabold text-white tabular-nums">
                        {formatRupiah(Math.min(...designServices.map((s) => s.priceMin), 0))} –{' '}
                        {formatRupiah(Math.max(...designServices.map((s) => s.priceMax), 0))}
                      </div>
                      <div className="text-[#FF6B74] font-semibold">Ubah kisaran/promo →</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('ebook')}
                      className="text-left rounded-xl bg-[#222222] hover:bg-[#2A2A2A] p-3.5 space-y-1 transition-colors"
                    >
                      <div className="text-white/55">Jual Ebook ({ebookCatalog.length})</div>
                      <div className="font-extrabold text-white tabular-nums">
                        {formatRupiah(Math.min(...ebookCatalog.map((e) => e.price), 0))} –{' '}
                        {formatRupiah(Math.max(...ebookCatalog.map((e) => e.price), 0))}
                      </div>
                      <div className="text-[#FF6B74] font-semibold">Ubah harga/promo →</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('video')}
                      className="text-left rounded-xl bg-[#222222] hover:bg-[#2A2A2A] p-3.5 space-y-1 transition-colors"
                    >
                      <div className="text-white/55">Produk Video ({videoCatalog.length})</div>
                      <div className="font-extrabold text-white tabular-nums">
                        {formatRupiah(Math.min(...videoCatalog.map((v) => v.price), 0))} –{' '}
                        {formatRupiah(Math.max(...videoCatalog.map((v) => v.price), 0))}
                      </div>
                      <div className="text-[#FF6B74] font-semibold">Ubah harga/promo →</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('jasa_video')}
                      className="text-left rounded-xl bg-[#222222] hover:bg-[#2A2A2A] p-3.5 space-y-1 transition-colors"
                    >
                      <div className="text-white/55">Jasa Video ({videoServices.length})</div>
                      <div className="font-extrabold text-white tabular-nums">
                        {formatRupiah(Math.min(...videoServices.map((s) => s.priceMin), 0))} –{' '}
                        {formatRupiah(Math.max(...videoServices.map((s) => s.priceMax), 0))}
                      </div>
                      <div className="text-[#FF6B74] font-semibold">Ubah kisaran/promo →</div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 8. PROMO */}
            {tab === 'promo' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/60">
                    Daftar promo contoh (disimpan lokal, belum terhubung validasi checkout backend).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPromo(null);
                      setPromoModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Promo</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {promos.map((p) => (
                    <article
                      key={p.id}
                      className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono font-bold text-[#FF6B74]">
                            {p.code} · Diskon {p.discountPercent}%
                          </div>
                          <h3 className="text-sm font-extrabold text-white mt-0.5 truncate">
                            {p.title}
                          </h3>
                          <div className="text-xs text-white/55 mt-1 truncate">
                            Berlaku: {p.services.map((s) => ADMIN_SERVICE_LABELS[s]).join(', ')}
                          </div>
                          <div className="text-[11px] text-white/45 mt-0.5 tabular-nums">
                            Hingga {p.validUntil} · Data contoh
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => {
                            onPromosChange(
                              promos.map((item) =>
                                item.id === p.id ? { ...item, active: !item.active } : item
                              )
                            );
                            onLogAdminAction('promo', `${!p.active ? 'Aktifkan' : 'Nonaktifkan'} Promo ${p.code}`, p.title);
                            flashNotice(
                              `Promo ${p.code} ${!p.active ? 'diaktifkan' : 'dinonaktifkan'}.`
                            );
                          }}
                          className={`text-xs font-bold ${
                            p.active ? 'text-emerald-400' : 'text-white/45'
                          }`}
                        >
                          {p.active ? 'Aktif' : 'Nonaktif'}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPromo(p);
                              setPromoModalOpen(true);
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                title: 'Hapus promo?',
                                message: `Kode promo "${p.code}" akan dihapus dari penyimpanan lokal.`,
                                onConfirm: () => {
                                  onPromosChange(promos.filter((item) => item.id !== p.id));
                                  onLogAdminAction('promo', `Hapus Promo ${p.code}`, p.title);
                                  setDeleteTarget(null);
                                  flashNotice(`Promo ${p.code} dihapus.`);
                                },
                              })
                            }
                            className="w-9 h-9 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                            aria-label={`Hapus promo ${p.code}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* 9. TIM ADMIN (SUPER ADMIN) */}
            {tab === 'admin_team' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                      <ShieldCheck className="w-4 h-4 text-[#E51E2B]" />
                      <span>Manajemen Tim Web Admin · Admin 1 (Super Admin)</span>
                    </div>
                    <p className="text-[11px] text-white/60 leading-relaxed">
                      {isSuperAdmin
                        ? 'Anda masuk sebagai Super Admin. Anda dapat menambah admin baru, mengatur peran, menonaktifkan akses, dan membuat kode reset akses simulasi (tanpa password hardcoded).'
                        : `Anda masuk sebagai ${activeRoleMeta.label}. Hanya Super Admin (Admin 1) yang berhak menambah, mengubah peran, menghapus, atau mereset akses admin lain.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!isSuperAdmin}
                    onClick={() => {
                      setEditingAdminAccount(null);
                      setAdminAccountModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] disabled:bg-[#2A2A2A] disabled:text-white/45 disabled:cursor-not-allowed text-xs font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Tambah Admin</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {adminAccounts.map((acc) => {
                    const roleMeta = ADMIN_ROLE_META[acc.role];
                    const isCurrent = activeAdminAccount?.id === acc.id;
                    const isActive = acc.status === 'aktif';
                    return (
                      <article
                        key={acc.id}
                        className={`rounded-2xl bg-[#1A1A1A] border p-4 space-y-3 ${
                          isCurrent ? 'border-[#E51E2B]/60' : 'border-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {acc.isPrimarySuperAdmin && (
                                <span className="px-2 py-0.5 rounded bg-[#E51E2B] text-white text-[10px] font-extrabold">
                                  Admin 1 Utama
                                </span>
                              )}
                              <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${roleMeta.badgeClass}`}>
                                {roleMeta.label}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  isActive
                                    ? 'bg-[#16A34A]/15 text-emerald-400'
                                    : 'bg-[#331E20] text-[#FCA5A5]'
                                }`}
                              >
                                {isActive ? 'Aktif' : 'Nonaktif'}
                              </span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded bg-white/10 text-white text-[10px] font-bold">
                                  Sesi Saat Ini
                                </span>
                              )}
                            </div>
                            <h3 className="text-sm font-extrabold text-white truncate">{acc.name}</h3>
                            <div className="text-xs text-white/60 truncate">{acc.email}</div>
                            <div className="text-[11px] text-white/45 tabular-nums">
                              Dibuat: {formatShortDate(acc.createdAt)}
                              {acc.lastLoginAt ? ` · Masuk terakhir: ${formatShortDate(acc.lastLoginAt)}` : ''}
                            </div>
                          </div>
                        </div>

                        {acc.accessResetCodeSimulasi && (
                          <div className="rounded-xl bg-[#242424] border border-amber-500/35 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-amber-300 font-semibold">
                              Kode Reset Simulasi: <strong className="font-mono text-white">{acc.accessResetCodeSimulasi}</strong>
                            </span>
                            {acc.accessResetAt && (
                              <span className="text-white/50 tabular-nums shrink-0">
                                {formatShortDate(acc.accessResetAt)}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {onSelectActiveAdmin && isActive && !isCurrent && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectActiveAdmin(acc.id);
                                  flashNotice(`Beralih pratinjau sesi ke ${acc.name} (${roleMeta.label}).`);
                                }}
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#262626] hover:bg-[#343434] text-[11px] font-bold text-white"
                              >
                                Pakai Sesi Ini
                              </button>
                            )}
                            {isSuperAdmin && !acc.isPrimarySuperAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextStatus: AdminAccountStatus = isActive ? 'nonaktif' : 'aktif';
                                  onSaveAdminAccount({
                                    id: acc.id,
                                    name: acc.name,
                                    email: acc.email,
                                    role: acc.role,
                                    status: nextStatus,
                                  });
                                  flashNotice(
                                    `Akun ${acc.name} ${nextStatus === 'aktif' ? 'diaktifkan' : 'dinonaktifkan'}.`
                                  );
                                }}
                                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold ${
                                  isActive
                                    ? 'bg-[#262626] hover:bg-[#343434] text-amber-300'
                                    : 'bg-[#16A34A]/15 text-emerald-400'
                                }`}
                              >
                                {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = onResetAdminAccess(acc.id);
                                  if (updated?.accessResetCodeSimulasi) {
                                    flashNotice(
                                      `Kode reset simulasi dibuat untuk ${acc.name}: ${updated.accessResetCodeSimulasi}`
                                    );
                                  }
                                }}
                                title="Reset Akses Simulasi (tanpa password hardcoded)"
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#262626] hover:bg-[#343434] text-[11px] font-bold text-white flex items-center gap-1"
                              >
                                <KeyRound className="w-3.5 h-3.5 text-[#E51E2B]" />
                                <span>Reset Akses</span>
                              </button>
                            )}
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAdminAccount(acc);
                                  setAdminAccountModalOpen(true);
                                }}
                                aria-label={`Edit admin ${acc.name}`}
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#262626] hover:bg-[#343434] text-[11px] font-bold text-white flex items-center gap-1"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                            )}
                            {isSuperAdmin && !acc.isPrimarySuperAdmin && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    title: 'Hapus akun admin simulasi?',
                                    message: `Akun "${acc.name}" (${roleMeta.label}) akan dihapus dari daftar tim admin lokal.`,
                                    onConfirm: () => {
                                      onDeleteAdminAccount(acc.id);
                                      setDeleteTarget(null);
                                      flashNotice(`Akun admin ${acc.name} dihapus.`);
                                    },
                                  })
                                }
                                aria-label={`Hapus admin ${acc.name}`}
                                className="w-8 h-8 rounded-lg bg-[#331E20] hover:bg-[#46272A] flex items-center justify-center text-[#FCA5A5]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 10. RIWAYAT AKTIVITAS ADMIN */}
            {tab === 'aktivitas' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                    <div className="relative">
                      <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Cari aktor, aksi, atau detail log..."
                        className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                      />
                    </div>
                    <select
                      value={auditCategoryFilter}
                      onChange={(e) =>
                        setAuditCategoryFilter(e.target.value as 'semua' | AdminAuditCategory)
                      }
                      className="min-h-[42px] px-3 rounded-xl bg-[#1F1F1F] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#E51E2B]"
                    >
                      <option value="semua" className="bg-[#1A1A1A]">Semua kategori ({auditLogs.length})</option>
                      {(Object.keys(ADMIN_AUDIT_CATEGORY_LABELS) as AdminAuditCategory[]).map((cat) => (
                        <option key={cat} value={cat} className="bg-[#1A1A1A]">
                          {ADMIN_AUDIT_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                  {isSuperAdmin && onClearAuditLogs && auditLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          title: 'Reset riwayat aktivitas simulasi?',
                          message: 'Log aktivitas lokal akan dikembalikan ke daftar contoh awal.',
                          onConfirm: () => {
                            onClearAuditLogs();
                            setDeleteTarget(null);
                            flashNotice('Riwayat aktivitas simulasi direset.');
                          },
                        })
                      }
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#262626] hover:bg-[#343434] text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Log Contoh</span>
                    </button>
                  )}
                </div>

                <div className="rounded-2xl bg-[#1A1A1A] border border-white/[0.07] overflow-hidden">
                  {filteredAuditLogs.length === 0 ? (
                    <div className="p-8 text-center text-xs text-white/55">
                      Belum ada catatan aktivitas admin untuk filter ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {filteredAuditLogs.map((entry) => {
                        const roleMeta = ADMIN_ROLE_META[entry.actorRole];
                        return (
                          <div key={entry.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-[#242424] text-white/80 text-[10px] font-bold">
                                  {ADMIN_AUDIT_CATEGORY_LABELS[entry.category]}
                                </span>
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${roleMeta.badgeClass}`}>
                                  {entry.actorName} · {roleMeta.label}
                                </span>
                              </div>
                              <div className="font-extrabold text-white">{entry.action}</div>
                              <div className="text-white/65">{entry.detail}</div>
                            </div>
                            <div className="text-[11px] text-white/45 tabular-nums whitespace-nowrap shrink-0">
                              {formatShortDate(entry.timestamp)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ORDER DETAIL MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-[1200] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[460px] bg-[#1A1A1A] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 p-5 space-y-4 animate-slide-up">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-white/55">{selectedOrder.id}</div>
                <h3 className="text-base font-extrabold text-white truncate">
                  Detail Order · {ADMIN_SERVICE_LABELS[selectedOrder.service]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-9 h-9 rounded-full bg-[#2A2A2A] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-[#222222] divide-y divide-white/[0.06] text-xs">
              <div className="flex justify-between px-4 py-2.5 gap-3">
                <span className="text-white/55">Pelanggan</span>
                <span className="font-semibold text-white">{selectedOrder.customerName}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 gap-3">
                <span className="text-white/55">Sumber / Kota</span>
                <span className="text-white/85">{selectedOrder.cityOrMeta}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 gap-3">
                <span className="text-white/55">Nominal</span>
                <span className="font-extrabold text-white tabular-nums">{selectedOrder.amountLabel}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 gap-3">
                <span className="text-white/55">Pembayaran</span>
                <span className="font-semibold text-white">{selectedOrder.paymentLabel}</span>
              </div>
              {selectedOrder.driverName && (
                <div className="flex justify-between px-4 py-2.5 gap-3">
                  <span className="text-white/55">Driver</span>
                  <span className="font-semibold text-white">{selectedOrder.driverName}</span>
                </div>
              )}
              <div className="px-4 py-2.5 space-y-1">
                <div className="text-white/55">Detail</div>
                <div className="text-white/90">{selectedOrder.detail}</div>
              </div>
              {selectedOrder.notes && (
                <div className="px-4 py-2.5 space-y-1">
                  <div className="text-white/55">Catatan</div>
                  <div className="text-white/80">{selectedOrder.notes}</div>
                </div>
              )}
            </div>

            {selectedOrder.digitalDelivery && (
              <div
                className={`rounded-2xl border p-3.5 space-y-2 text-xs ${
                  selectedOrder.digitalDelivery.status === 'terkirim_simulasi'
                    ? 'bg-[#16A34A]/15 border-emerald-500/35'
                    : 'bg-[#F59E0B]/15 border-amber-500/35'
                }`}
              >
                <div
                  className={`flex items-center gap-2 font-extrabold ${
                    selectedOrder.digitalDelivery.status === 'terkirim_simulasi'
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>
                    {selectedOrder.digitalDelivery.status === 'terkirim_simulasi'
                      ? 'File dikirim ke email pembeli (Simulasi)'
                      : 'Menunggu pembayaran untuk kirim file (Simulasi)'}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-white/60">Email</span>
                    <span className="font-bold text-white truncate">
                      {selectedOrder.digitalDelivery.recipientEmail}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-white/60">Nama file</span>
                    <span className="font-mono font-semibold text-white truncate">
                      {selectedOrder.digitalDelivery.fileName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-white/60">Mode &amp; unduhan</span>
                    <span className="text-white/85 tabular-nums">
                      {selectedOrder.digitalDelivery.providerMode === 'backend_simulasi'
                        ? 'Backend Hook (Simulasi)'
                        : 'Simulasi Lokal'}{' '}
                      · {selectedOrder.digitalDelivery.downloadCount || 0}x unduh
                    </span>
                  </div>
                  {selectedOrder.digitalDelivery.deliveredAt && (
                    <div className="flex justify-between gap-2">
                      <span className="text-white/60">Waktu kirim</span>
                      <span className="text-white/85 tabular-nums">
                        {formatShortDate(selectedOrder.digitalDelivery.deliveredAt)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ADMIN_ORDER_STATUS_META) as AdminUnifiedOrderStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleChangeOrderStatus(selectedOrder, st)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                    selectedOrder.status === st
                      ? 'bg-[#E51E2B] text-white border-[#E51E2B]'
                      : 'bg-[#262626] text-white/80 border-white/[0.08] hover:bg-[#323232]'
                  }`}
                >
                  {ADMIN_ORDER_STATUS_META[st].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CRUD MODALS */}
      {driverModalOpen && (
        <DriverFormModal
          initial={editingDriver}
          onClose={() => setDriverModalOpen(false)}
          onSave={(payload) => {
            if (payload.id) {
              onDriversChange(
                drivers.map((d) =>
                  d.id === payload.id ? { ...d, ...payload, id: d.id, isSample: true } : d
                )
              );
              onLogAdminAction('driver', `Perbarui driver ${payload.name}`, `${payload.vehicle} (${payload.city})`);
              flashNotice(`Driver ${payload.name} diperbarui.`);
            } else {
              onDriversChange([
                { ...payload, id: `drv-${Date.now()}`, isSample: true },
                ...drivers,
              ]);
              onLogAdminAction('driver', `Tambah driver ${payload.name}`, `${payload.vehicle} (${payload.city})`);
              flashNotice(`Driver ${payload.name} ditambahkan.`);
            }
            setDriverModalOpen(false);
          }}
        />
      )}

      {editingReview && (
        <ReviewFormModal
          initial={editingReview}
          onClose={() => setEditingReview(null)}
          onSave={(updated) => {
            onReviewsChange(
              reviews.map((item) => (item.id === updated.id ? updated : item))
            );
            onLogAdminAction('rating', `Edit ulasan ${updated.orderId}`, `Rating ${updated.rating}/5 · ${updated.hidden ? 'Disembunyikan' : 'Ditampilkan'}`);
            setEditingReview(null);
            flashNotice(`Ulasan ${updated.orderId} diperbarui.`);
          }}
        />
      )}

      {designModalOpen && (
        <DesignItemFormModal
          initial={editingDesign}
          onClose={() => setDesignModalOpen(false)}
          onSave={(item) => {
            const exists = designCatalog.some((d) => d.id === item.id);
            onDesignCatalogChange(
              exists
                ? designCatalog.map((d) => (d.id === item.id ? item : d))
                : [item, ...designCatalog]
            );
            onLogAdminAction('produk', exists ? `Edit Produk Desain` : `Tambah Produk Desain`, `${item.title} (${item.deliveryFileName || 'simulasi otomatis'})`);
            setDesignModalOpen(false);
            flashNotice(`Produk "${item.title}" disimpan.`);
          }}
        />
      )}

      {serviceModalOpen && (
        <ServiceFormModal
          initial={editingService}
          onClose={() => setServiceModalOpen(false)}
          onSave={(pkg) => {
            const exists = designServices.some((s) => s.id === pkg.id);
            onDesignServicesChange(
              exists
                ? designServices.map((s) => (s.id === pkg.id ? pkg : s))
                : [...designServices, pkg]
            );
            onLogAdminAction('produk', exists ? `Edit Jasa Desain` : `Tambah Jasa Desain`, pkg.title);
            setServiceModalOpen(false);
            flashNotice(`Paket "${pkg.title}" disimpan.`);
          }}
        />
      )}

      {ebookModalOpen && (
        <EbookFormModal
          initial={editingEbook}
          onClose={() => setEbookModalOpen(false)}
          onSave={(ebook) => {
            const exists = ebookCatalog.some((e) => e.id === ebook.id);
            onEbookCatalogChange(
              exists
                ? ebookCatalog.map((e) => (e.id === ebook.id ? ebook : e))
                : [ebook, ...ebookCatalog]
            );
            onLogAdminAction('produk', exists ? `Edit Ebook` : `Tambah Ebook`, `${ebook.title} (${ebook.deliveryFileName || 'PDF simulasi'})`);
            setEbookModalOpen(false);
            flashNotice(`Ebook "${ebook.title}" disimpan.`);
          }}
        />
      )}

      {videoModalOpen && (
        <VideoItemFormModal
          initial={editingVideo}
          onClose={() => setVideoModalOpen(false)}
          onSave={(video) => {
            const exists = videoCatalog.some((v) => v.id === video.id);
            onVideoCatalogChange(
              exists
                ? videoCatalog.map((v) => (v.id === video.id ? video : v))
                : [video, ...videoCatalog]
            );
            onLogAdminAction('produk', exists ? `Edit Produk Video` : `Tambah Produk Video`, `${video.title} (${video.deliveryFileName || 'MP4 simulasi'})`);
            setVideoModalOpen(false);
            flashNotice(`Video "${video.title}" disimpan.`);
          }}
        />
      )}

      {videoServiceModalOpen && (
        <VideoServiceFormModal
          initial={editingVideoService}
          onClose={() => setVideoServiceModalOpen(false)}
          onSave={(pkg) => {
            const exists = videoServices.some((s) => s.id === pkg.id);
            onVideoServicesChange(
              exists
                ? videoServices.map((s) => (s.id === pkg.id ? pkg : s))
                : [...videoServices, pkg]
            );
            onLogAdminAction('produk', exists ? `Edit Jasa Video` : `Tambah Jasa Video`, pkg.title);
            setVideoServiceModalOpen(false);
            flashNotice(`Paket jasa video "${pkg.title}" disimpan.`);
          }}
        />
      )}

      {promoModalOpen && (
        <PromoFormModal
          initial={editingPromo}
          onClose={() => setPromoModalOpen(false)}
          onSave={(promo) => {
            const exists = promos.some((p) => p.id === promo.id);
            onPromosChange(
              exists
                ? promos.map((p) => (p.id === promo.id ? promo : p))
                : [promo, ...promos]
            );
            onLogAdminAction('promo', exists ? `Edit Promo ${promo.code}` : `Tambah Promo ${promo.code}`, `${promo.title} (${promo.discountPercent}%)`);
            setPromoModalOpen(false);
            flashNotice(`Promo ${promo.code} disimpan.`);
          }}
        />
      )}

      {adminAccountModalOpen && (
        <AdminAccountFormModal
          initial={editingAdminAccount}
          existingEmails={adminAccounts.map((a) => a.email)}
          onClose={() => setAdminAccountModalOpen(false)}
          onSave={(payload) => {
            onSaveAdminAccount(payload);
            setAdminAccountModalOpen(false);
            flashNotice(
              payload.id
                ? `Akun admin ${payload.name} diperbarui.`
                : `Admin baru ${payload.name} ditambahkan.`
            );
          }}
        />
      )}

      {selectedCustomer && (
        <CustomerDetailModal
          customer={selectedCustomer}
          onClose={() => setSelectedCustomer(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title={deleteTarget.title}
          message={deleteTarget.message}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={deleteTarget.onConfirm}
        />
      )}

      {previewDoc && (
        <div
          className="fixed inset-0 z-[1300] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#1A1A1A] border border-white/15 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate">
                  {previewDoc.title} · {previewDoc.applicantName}
                </div>
                <div className="text-[11px] text-white/55 truncate">
                  {previewDoc.fileName} · Dokumen contoh / simulasi
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Tutup pratinjau"
                className="w-9 h-9 rounded-full bg-[#2A2A2A] hover:bg-[#363636] flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden bg-[#121212] border border-white/10 max-h-[65dvh] flex items-center justify-center">
              <img
                src={previewDoc.dataUrl}
                alt={previewDoc.title}
                className="max-w-full max-h-[64dvh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
