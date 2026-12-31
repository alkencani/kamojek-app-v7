import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  Search,
  MapPin,
  ArrowLeft,
  Plus,
  Minus,
  ChevronRight,
  SlidersHorizontal,
  Banknote,
  Users,
  X,
  PhoneCall,
  CheckCircle2,
  Star,
  ShieldCheck,
  Sun,
  Moon,
  LocateFixed,
  Loader2,
  Bell,
} from 'lucide-react';
import {
  DEFAULT_INDONESIA_TARIFFS,
  PARCEL_SIZES,
  VEHICLE_OPTIONS,
  calculateRecommendedFare,
  estimateDurationMinutes,
  findNearestRegion,
  getEffectiveTariffTable,
  getRegionById,
  getSimulatedDriverPool,
  normalizeVehicleId,
  sanitizeTariffOverrides,
} from './data/indonesia';
import { DESIGN_CATALOG, DESIGN_SERVICE_PACKAGES } from './data/design';
import { EBOOK_CATALOG } from './data/ebooks';
import { VIDEO_CATALOG, VIDEO_SERVICE_PACKAGES } from './data/videos';
import {
  DEFAULT_ADMIN_ACCOUNTS,
  DEFAULT_ADMIN_AUDIT_LOGS,
  DEFAULT_ADMIN_DRIVERS,
  DEFAULT_ADMIN_PROMOS,
  DEFAULT_ADMIN_SEED_ORDERS,
  DEFAULT_APP_COMMISSION_PERCENT,
  DEFAULT_DRIVER_APPLICATIONS,
  createSimulatedResetCode,
} from './data/admin';
import {
  AdminAccount,
  AdminAccountStatus,
  AdminAuditCategory,
  AdminAuditLogEntry,
  AdminDriver,
  AdminPromo,
  AdminRole,
  AdminSeedOrder,
  AdminUnifiedOrderStatus,
  AppNotification,
  BookingStage,
  CartItem,
  Coordinates,
  CourierDetails,
  DesignItem,
  DesignOrder,
  DesignOrderStatus,
  DesignServicePackage,
  DriverApplication,
  DriverOffer,
  DriverReview,
  EbookItem,
  FareBidSteps,
  FoodOrder,
  FoodOrderStatus,
  FoodPaymentMethod,
  NotificationOrderType,
  PaymentMethod,
  PaymentStatus,
  Place,
  RegionCity,
  RegionTariffTable,
  RememberedUser,
  Restaurant,
  RideOrder,
  SidebarPage,
  UserProfile,
  VehicleId,
  VideoItem,
  VideoServicePackage,
} from './types';
import {
  formatDistance,
  formatRupiah,
  haversineKm,
  loadStorage,
  roundToStep,
  saveStorage,
} from './utils/format';
import { fetchRoadRoute, reverseGeocodeIndonesia } from './utils/osmTiles';
import {
  KAMOJ_SOCIAL_LINKS,
  KamOjEmblem,
  KamOjekLogo,
  QrisBadge,
  ServiceLineIcon,
  VehicleIcon,
  WhatsAppBrandIcon,
} from './components/Icons';
import { MapView } from './components/MapView';
import { OnboardingFlow, OnboardingStep } from './components/OnboardingFlow';
import { RouteSearchModal } from './components/RouteSearchModal';
import { SidebarDrawer } from './components/SidebarDrawer';
import { CourierDetailsSheet, CourierPromoBanner } from './components/CourierFlow';
import { DriverBidsSheet } from './components/DriverBidsSheet';
import { SecondaryViews } from './components/SecondaryViews';
import { CityPickerModal } from './components/CityPickerModal';
import { FoodFlow } from './components/FoodFlow';
import { DesignFlow } from './components/DesignFlow';
import {
  buildDeliveredDigitalRecord,
  isDigitalInstantKind,
} from './utils/digitalDelivery';
import { AdminDashboard } from './components/AdminDashboard';
import { DriverDashboard } from './components/DriverDashboard';
import { SessionGateScreen } from './components/SessionGateScreen';
import { FingerprintLockModal } from './components/FingerprintLockModal';
import { FingerprintSetupPromptModal } from './components/FingerprintSetupPromptModal';
import { QrisPaymentModal } from './components/QrisPaymentModal';
import { RideRatingModal } from './components/RideRatingModal';
import { DriverRegistrationModal } from './components/DriverRegistrationModal';
import { DriverModeHubModal } from './components/DriverModeHubModal';
import { exitNativeApp, isNativeAndroidOrIos, registerNativeBackButton } from './utils/nativeApp';
import { isNativeBiometricPlatform } from './utils/biometric';
import { resolveBackAction } from './utils/backNavigation';
import { DEFAULT_ADMIN_REVIEWS, getDriverDisplayedRating } from './data/admin';
import { getAuthToken, isBackendConfigured, kamojekApi, setAuthToken } from './lib/api';
import {
  AudioReadinessState,
  NotificationPermissionState,
  dispatchOrderNotification,
  ensureAndroidOrderChannel,
  getNotificationAudioStatus,
  getNotificationPermissionStatus,
  playNotificationChime,
  registerFirstInteractionAudioUnlock,
  requestAppNotificationPermission,
  startOfferRingtoneLoop,
  stopOfferRingtoneLoop,
  subscribeAudioStatusChange,
  subscribeNativeNotificationTap,
  triggerNotificationVibration,
  triggerShortBackVibration,
  unlockNotificationAudio,
} from './lib/notifications';
import { useTheme } from './hooks/useTheme';

const DEFAULT_USER: UserProfile = {
  name: '',
  email: '',
  phone: '',
  rating: 5.0,
  tripCount: 0,
  hasPasskey: false,
  locationEnabled: false,
  onboardingDone: false,
  loggedIn: false,
};

const INITIAL_PICKUP: Place = {
  id: 'city-jakarta',
  name: 'Pusat Jakarta',
  address: 'Jakarta, DKI Jakarta',
  lat: -6.2088,
  lng: 106.8456,
  category: 'Pusat Kota',
};

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-welcome',
    title: 'Selamat datang di KamOjek',
    body: 'Tawar tarif perjalanan sesuai kesepakatan dengan driver di kota mana pun di Indonesia.',
    time: new Date().toISOString(),
    read: false,
  },
];

const DEFAULT_COURIER: CourierDetails = {
  dropMode: 'bangunan',
  pickupPhotoNote: '',
  senderPhone: '',
  destPhotoNote: '',
  receiverPhone: '',
  extraStop: '',
  parcelSize: 'S',
  tags: ['Paket'],
  comment: '',
};

const STORAGE_KEYS = {
  user: 'kamoj_v3_user',
  orders: 'kamoj_v3_orders',
  savedPlaces: 'kamoj_v3_saved_places',
  notifications: 'kamoj_v3_notifications',
  notificationSound: 'kamoj_v3_notification_sound',
  notificationVibrate: 'kamoj_v3_notification_vibrate',
  driverOnline: 'kamoj_v3_driver_online',
  autoLocationEnabled: 'kamoj_v3_auto_location_enabled',
  regionId: 'kamoj_v3_region_id',
  cityLabel: 'kamoj_v3_city_label',
  citySelected: 'kamoj_v3_city_selected',
  pickup: 'kamoj_v3_pickup',
  tariffOverrides: 'kamoj_v3_tariff_overrides',
  foodCart: 'kamoj_v3_food_cart',
  foodOrders: 'kamoj_v3_food_orders',
  activeFoodOrderId: 'kamoj_v3_active_food_order_id',
  designOrders: 'kamoj_v3_design_orders',
  adminLoggedIn: 'kamoj_v3_admin_logged_in',
  adminName: 'kamoj_v3_admin_name',
  adminSeedOrders: 'kamoj_v3_admin_seed_orders',
  adminDrivers: 'kamoj_v3_admin_drivers',
  adminReviews: 'kamoj_v3_driver_reviews',
  adminPromos: 'kamoj_v3_admin_promos',
  designCatalog: 'kamoj_v3_design_catalog',
  designServices: 'kamoj_v3_design_services',
  ebookCatalog: 'kamoj_v3_ebook_catalog',
  videoCatalog: 'kamoj_v3_video_catalog',
  videoServices: 'kamoj_v3_video_services',
  foodServiceFee: 'kamoj_v3_food_service_fee',
  fareBidStep: 'kamoj_v3_fare_bid_step',
  fareBidSteps: 'kamoj_v3_fare_bid_steps_v2',
  rememberedUser: 'kamoj_v3_remembered_user',
  rememberEnabled: 'kamoj_v3_remember_enabled',
  loggedOutGate: 'kamoj_v3_logged_out_gate',
  fingerprintLockEnabled: 'kamoj_v3_fingerprint_lock_sim_v1',
  fingerprintSetupPromptSeen: 'kamoj_v3_fingerprint_prompt_seen_v1',
  appCommissionPercent: 'kamoj_v3_app_commission_percent',
  driverApplications: 'kamoj_v3_driver_applications',
  activeDriverApplicationId: 'kamoj_v3_active_driver_app_id',
  adminAccounts: 'kamoj_v3_admin_accounts',
  currentAdminId: 'kamoj_v3_current_admin_id',
  adminAuditLogs: 'kamoj_v3_admin_audit_logs',
};

const DEFAULT_FARE_BID_STEPS: FareBidSteps = {
  motor: 1000,
  kurir: 1000,
  mobil: 2000,
};

function isDriverRegisterWebRoute(): boolean {
  if (typeof window === 'undefined' || isNativeAndroidOrIos()) return false;
  const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return hash === '#/daftar-driver' || pathname === '/daftar-driver';
}

function isAdminRouteLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return (
    hash === '#/admin' ||
    hash.startsWith('#/admin/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  );
}

function clearAdminRouteLocation(): void {
  if (typeof window === 'undefined') return;
  const cleanHash = window.location.hash.toLowerCase().startsWith('#/admin')
    ? ''
    : window.location.hash;
  const cleanPath =
    window.location.pathname.toLowerCase() === '/admin' ||
    window.location.pathname.toLowerCase().startsWith('/admin/')
      ? '/'
      : window.location.pathname;
  if (cleanHash !== window.location.hash || cleanPath !== window.location.pathname) {
    window.history.replaceState(null, '', `${cleanPath}${window.location.search}${cleanHash}`);
  }
}

function isDriverRouteLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return (
    hash === '#/driver' ||
    hash.startsWith('#/driver/') ||
    pathname === '/driver' ||
    pathname.startsWith('/driver/')
  );
}

function clearDriverRouteLocation(): void {
  if (typeof window === 'undefined') return;
  const cleanHash = window.location.hash.toLowerCase().startsWith('#/driver')
    ? ''
    : window.location.hash;
  const cleanPath =
    window.location.pathname.toLowerCase() === '/driver' ||
    window.location.pathname.toLowerCase().startsWith('/driver/')
      ? '/'
      : window.location.pathname;
  if (cleanHash !== window.location.hash || cleanPath !== window.location.pathname) {
    window.history.replaceState(null, '', `${cleanPath}${window.location.search}${cleanHash}`);
  }
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<UserProfile>(() => {
    const saved = loadStorage<Partial<UserProfile>>(STORAGE_KEYS.user, DEFAULT_USER);
    return {
      ...DEFAULT_USER,
      ...(saved && typeof saved === 'object' ? saved : {}),
      name: typeof saved?.name === 'string' ? saved.name : '',
      email: typeof saved?.email === 'string' ? saved.email : '',
      phone: typeof saved?.phone === 'string' ? saved.phone : '',
      rating:
        typeof saved?.rating === 'number' && Number.isFinite(saved.rating)
          ? saved.rating
          : DEFAULT_USER.rating,
      tripCount:
        typeof saved?.tripCount === 'number' && Number.isFinite(saved.tripCount)
          ? saved.tripCount
          : DEFAULT_USER.tripCount,
      hasPasskey: Boolean(saved?.hasPasskey),
      locationEnabled: Boolean(saved?.locationEnabled),
      onboardingDone: Boolean(saved?.onboardingDone),
      loggedIn: Boolean(saved?.loggedIn),
    };
  });
  const [orders, setOrders] = useState<RideOrder[]>(() => {
    const raw = loadStorage<RideOrder[]>(STORAGE_KEYS.orders, []);
    if (!Array.isArray(raw)) return [];
    return raw.map((o) => {
      const normalized = normalizeVehicleId(o.vehicleId);
      const vehicleName =
        normalized === 'mobil' ? 'Mobil' : normalized === 'kurir' ? 'Kurir' : 'Motor';
      return {
        ...o,
        vehicleId: normalized,
        vehicleName: o.vehicleId === normalized ? o.vehicleName : vehicleName,
      };
    });
  });
  const [savedPlaces, setSavedPlaces] = useState<Place[]>(() =>
    loadStorage(STORAGE_KEYS.savedPlaces, [])
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    loadStorage(STORAGE_KEYS.notifications, INITIAL_NOTIFICATIONS)
  );
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>('default');
  const [notificationAudioStatus, setNotificationAudioStatus] =
    useState<AudioReadinessState>(() => getNotificationAudioStatus());
  const [notificationSoundEnabled, setNotificationSoundEnabled] = useState<boolean>(() =>
    loadStorage(STORAGE_KEYS.notificationSound, true)
  );
  const [notificationVibrateEnabled, setNotificationVibrateEnabled] = useState<boolean>(() =>
    loadStorage(STORAGE_KEYS.notificationVibrate, true)
  );
  const [driverOnline, setDriverOnline] = useState<boolean>(() =>
    loadStorage(STORAGE_KEYS.driverOnline, false)
  );
  const [autoLocationEnabled, setAutoLocationEnabled] = useState<boolean>(() =>
    loadStorage(STORAGE_KEYS.autoLocationEnabled, false)
  );
  const [autoLocationBusy, setAutoLocationBusy] = useState(false);
  const [autoLocationError, setAutoLocationError] = useState<string | null>(null);
  const [activeRegionId, setActiveRegionId] = useState<string>(() =>
    loadStorage(STORAGE_KEYS.regionId, 'jakarta')
  );
  const [activeCityLabel, setActiveCityLabel] = useState<string>(() => {
    const saved = loadStorage<string>(STORAGE_KEYS.cityLabel, 'Jakarta');
    return !saved || saved === 'Indonesia' ? 'Jakarta' : saved;
  });
  const [citySelected, setCitySelected] = useState<boolean>(() =>
    loadStorage(STORAGE_KEYS.citySelected, false)
  );
  const [tariffOverrides, setTariffOverrides] = useState<
    Record<string, Partial<RegionTariffTable>>
  >(() => sanitizeTariffOverrides(loadStorage(STORAGE_KEYS.tariffOverrides, {})));

  // Navigation & overlay state
  const [rememberedUser, setRememberedUser] = useState<RememberedUser | null>(() => {
    const raw = loadStorage<RememberedUser | null>(STORAGE_KEYS.rememberedUser, null);
    if (!raw || typeof raw !== 'object' || (!raw.name && !raw.email)) return null;
    return raw;
  });
  const [rememberEnabled, setRememberEnabled] = useState<boolean>(() =>
    loadStorage<boolean>(STORAGE_KEYS.rememberEnabled, true)
  );
  const [justLoggedOut, setJustLoggedOut] = useState<boolean>(false);
  const [forceSwitchAccountForm, setForceSwitchAccountForm] = useState<boolean>(false);
  const [sessionGateOpen, setSessionGateOpen] = useState<boolean>(false);
  const [fingerprintLockEnabled, setFingerprintLockEnabled] = useState<boolean>(() =>
    loadStorage<boolean>(STORAGE_KEYS.fingerprintLockEnabled, false)
  );
  const [fingerprintLockOpen, setFingerprintLockOpen] = useState<boolean>(() => {
    const hasAccount = Boolean(
      user.loggedIn || user.onboardingDone || (rememberedUser && (rememberedUser.name || rememberedUser.email))
    );
    return hasAccount && loadStorage<boolean>(STORAGE_KEYS.fingerprintLockEnabled, false);
  });
  const [fingerprintSetupPromptSeen, setFingerprintSetupPromptSeen] = useState<boolean>(() =>
    loadStorage<boolean>(STORAGE_KEYS.fingerprintSetupPromptSeen, false)
  );
  const [fingerprintSetupPromptOpen, setFingerprintSetupPromptOpen] = useState<boolean>(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    const hasAccount = Boolean(
      user.loggedIn || user.onboardingDone || (rememberedUser && (rememberedUser.name || rememberedUser.email))
    );
    // Pertama buka APK tampil Onboarding (Google / Ponsel -> Kunci Sandi Simulasi -> Aktifkan Lokasi -> Beranda/Peta)
    // Buka kembali langsung masuk otomatis tanpa onboarding/login ulang
    return !hasAccount;
  });
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>('welcome');
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [stage, setStage] = useState<BookingStage>(() =>
    isAdminRouteLocation() ? 'admin' : isDriverRouteLocation() ? 'driver' : 'home'
  );
  const [routeFocusField, setRouteFocusField] = useState<'pickup' | 'destination'>('destination');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [secondaryPage, setSecondaryPage] = useState<SidebarPage | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [autoAcceptNearest, setAutoAcceptNearest] = useState(false);
  const [quietRide, setQuietRide] = useState(false);
  const stageHistoryRef = useRef<BookingStage[]>([]);
  const prevStageRef = useRef<BookingStage>(stage);
  const poppingStageRef = useRef<boolean>(false);
  const lastHomeBackAtRef = useRef<number>(0);
  const [activeOfferCount, setActiveOfferCount] = useState<number>(0);
  const notifSoundRef = useRef<boolean>(notificationSoundEnabled);
  const notifVibrateRef = useRef<boolean>(notificationVibrateEnabled);
  const backActionRef = useRef<() => void>(() => {});

  // Booking state
  const [pickup, setPickup] = useState<Place>(() => {
    const saved = loadStorage<Place>(STORAGE_KEYS.pickup, INITIAL_PICKUP);
    if (!saved || saved.id === 'indonesia-overview' || !Number.isFinite(saved.lat) || !Number.isFinite(saved.lng)) {
      return INITIAL_PICKUP;
    }
    return saved;
  });
  const [destination, setDestination] = useState<Place | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleId>('motor');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [isFallbackRoute, setIsFallbackRoute] = useState<boolean>(false);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number>(0);
  const [routeDurationMin, setRouteDurationMin] = useState<number>(0);
  const [customFare, setCustomFare] = useState<number | null>(null);
  const [courierDetails, setCourierDetails] = useState<CourierDetails>(DEFAULT_COURIER);

  // Active bidding & trip state
  const [isDraggingPickupPin, setIsDraggingPickupPin] = useState(false);
  const [recenterSeq, setRecenterSeq] = useState(0);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [driverOffers, setDriverOffers] = useState<DriverOffer[]>([]);
  const [pendingRideQris, setPendingRideQris] = useState<{
    fare: number;
    courier?: CourierDetails;
    refCode: string;
  } | null>(null);
  const [ratingTargetOrder, setRatingTargetOrder] = useState<RideOrder | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    title: string;
    body?: string;
    orderId?: string;
    orderType?: NotificationOrderType;
    serviceLabel?: string;
    statusLabel?: string;
    isSample?: boolean;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const bidTimersRef = useRef<number[]>([]);

  // Food state
  const [foodCart, setFoodCart] = useState<CartItem[]>(() => loadStorage(STORAGE_KEYS.foodCart, []));
  const [foodOrders, setFoodOrders] = useState<FoodOrder[]>(() =>
    loadStorage(STORAGE_KEYS.foodOrders, [])
  );
  const [activeFoodOrderId, setActiveFoodOrderId] = useState<string | null>(() =>
    loadStorage(STORAGE_KEYS.activeFoodOrderId, null)
  );
  const returnToFoodRef = useRef(false);

  // Design state (localStorage simulation)
  const [designOrders, setDesignOrders] = useState<DesignOrder[]>(() =>
    loadStorage(STORAGE_KEYS.designOrders, [])
  );
  const [designInitialTab, setDesignInitialTab] = useState<
    'jual' | 'jasa' | 'ebook' | 'video' | 'jasa_video' | 'pesanan'
  >('jual');

  // Admin & shared editable catalog state
  // When backend API is configured, always require fresh server login (role = 'admin', JWT in memory only)
  const [adminLoggedIn, setAdminLoggedIn] = useState<boolean>(() =>
    isBackendConfigured() ? false : loadStorage(STORAGE_KEYS.adminLoggedIn, false)
  );
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>(() => {
    const saved = loadStorage<AdminAccount[]>(
      STORAGE_KEYS.adminAccounts,
      DEFAULT_ADMIN_ACCOUNTS
    );
    if (!Array.isArray(saved) || saved.length === 0) return DEFAULT_ADMIN_ACCOUNTS;
    const hasPrimary = saved.some((a) => a.isPrimarySuperAdmin);
    return hasPrimary ? saved : [DEFAULT_ADMIN_ACCOUNTS[0], ...saved];
  });
  const [currentAdminId, setCurrentAdminId] = useState<string>(() =>
    loadStorage<string>(STORAGE_KEYS.currentAdminId, 'adm-01')
  );
  const [adminName, setAdminName] = useState<string>(() =>
    loadStorage(STORAGE_KEYS.adminName, 'Admin 1 KamOjek')
  );
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLogEntry[]>(() => {
    const saved = loadStorage<AdminAuditLogEntry[]>(
      STORAGE_KEYS.adminAuditLogs,
      DEFAULT_ADMIN_AUDIT_LOGS
    );
    return Array.isArray(saved) ? saved : DEFAULT_ADMIN_AUDIT_LOGS;
  });
  const [adminSeedOrders, setAdminSeedOrders] = useState<AdminSeedOrder[]>(() =>
    loadStorage(STORAGE_KEYS.adminSeedOrders, DEFAULT_ADMIN_SEED_ORDERS)
  );
  const [adminDrivers, setAdminDrivers] = useState<AdminDriver[]>(() =>
    loadStorage(STORAGE_KEYS.adminDrivers, DEFAULT_ADMIN_DRIVERS)
  );
  const [driverReviews, setDriverReviews] = useState<DriverReview[]>(() =>
    loadStorage(STORAGE_KEYS.adminReviews, DEFAULT_ADMIN_REVIEWS)
  );
  const [adminPromos, setAdminPromos] = useState<AdminPromo[]>(() =>
    loadStorage(STORAGE_KEYS.adminPromos, DEFAULT_ADMIN_PROMOS)
  );
  const [designCatalog, setDesignCatalog] = useState<DesignItem[]>(() => {
    const saved = loadStorage<DesignItem[]>(STORAGE_KEYS.designCatalog, DESIGN_CATALOG);
    if (!Array.isArray(saved)) return DESIGN_CATALOG;
    return saved.map((item) => {
      if (item.originalPrice !== undefined && item.promoPrice !== undefined) return item;
      const sample = DESIGN_CATALOG.find((d) => d.id === item.id);
      if (!sample) return item;
      return {
        ...item,
        originalPrice: item.originalPrice ?? sample.originalPrice,
        promoPrice: item.promoPrice ?? sample.promoPrice ?? item.price,
      };
    });
  });
  const [designServices, setDesignServices] = useState<DesignServicePackage[]>(() => {
    const saved = loadStorage<DesignServicePackage[]>(
      STORAGE_KEYS.designServices,
      DESIGN_SERVICE_PACKAGES
    );
    if (!Array.isArray(saved)) return DESIGN_SERVICE_PACKAGES;
    return saved.map((pkg) => {
      if (pkg.originalPriceMin !== undefined && pkg.originalPriceMax !== undefined) return pkg;
      const sample = DESIGN_SERVICE_PACKAGES.find((s) => s.id === pkg.id);
      if (!sample) return pkg;
      return {
        ...pkg,
        originalPriceMin: pkg.originalPriceMin ?? sample.originalPriceMin,
        originalPriceMax: pkg.originalPriceMax ?? sample.originalPriceMax,
      };
    });
  });
  const [ebookCatalog, setEbookCatalog] = useState<EbookItem[]>(() => {
    const saved = loadStorage<EbookItem[]>(STORAGE_KEYS.ebookCatalog, EBOOK_CATALOG);
    if (!Array.isArray(saved)) return EBOOK_CATALOG;
    return saved.map((item) => {
      if (item.originalPrice !== undefined && item.promoPrice !== undefined) return item;
      const sample = EBOOK_CATALOG.find((e) => e.id === item.id);
      if (!sample) return item;
      return {
        ...item,
        originalPrice: item.originalPrice ?? sample.originalPrice,
        promoPrice: item.promoPrice ?? sample.promoPrice ?? item.price,
      };
    });
  });
  const [videoCatalog, setVideoCatalog] = useState<VideoItem[]>(() =>
    loadStorage(STORAGE_KEYS.videoCatalog, VIDEO_CATALOG)
  );
  const [videoServices, setVideoServices] = useState<VideoServicePackage[]>(() =>
    loadStorage(STORAGE_KEYS.videoServices, VIDEO_SERVICE_PACKAGES)
  );
  const [foodServiceFee, setFoodServiceFee] = useState<number>(() =>
    loadStorage(STORAGE_KEYS.foodServiceFee, 2000)
  );
  const [fareBidSteps, setFareBidSteps] = useState<FareBidSteps>(() => {
    const saved = loadStorage<Partial<FareBidSteps> | null>(STORAGE_KEYS.fareBidSteps, null);
    if (saved && typeof saved === 'object') {
      const motor = Number(saved.motor);
      const kurir = Number(saved.kurir);
      const mobil = Number(saved.mobil);
      return {
        motor: Number.isFinite(motor) && motor > 0 ? Math.round(motor) : DEFAULT_FARE_BID_STEPS.motor,
        kurir: Number.isFinite(kurir) && kurir > 0 ? Math.round(kurir) : DEFAULT_FARE_BID_STEPS.kurir,
        mobil: Number.isFinite(mobil) && mobil > 0 ? Math.round(mobil) : DEFAULT_FARE_BID_STEPS.mobil,
      };
    }
    return DEFAULT_FARE_BID_STEPS;
  });
  const [appCommissionPercent, setAppCommissionPercent] = useState<number>(() => {
    const saved = loadStorage<number>(
      STORAGE_KEYS.appCommissionPercent,
      DEFAULT_APP_COMMISSION_PERCENT
    );
    return Number.isFinite(saved) && saved >= 0 && saved <= 50
      ? Math.round(saved * 10) / 10
      : DEFAULT_APP_COMMISSION_PERCENT;
  });
  const [driverApplications, setDriverApplications] = useState<DriverApplication[]>(() => {
    const saved = loadStorage<DriverApplication[]>(
      STORAGE_KEYS.driverApplications,
      DEFAULT_DRIVER_APPLICATIONS
    );
    return Array.isArray(saved) ? saved : DEFAULT_DRIVER_APPLICATIONS;
  });
  const [activeDriverApplicationId, setActiveDriverApplicationId] = useState<string | null>(() =>
    loadStorage<string | null>(STORAGE_KEYS.activeDriverApplicationId, null)
  );
  const [driverRegModalOpen, setDriverRegModalOpen] = useState<boolean>(() =>
    isDriverRegisterWebRoute()
  );
  const [driverModeHubOpen, setDriverModeHubOpen] = useState<boolean>(false);

  // Persist user data
  useEffect(() => saveStorage(STORAGE_KEYS.user, user), [user]);
  useEffect(() => saveStorage(STORAGE_KEYS.orders, orders), [orders]);
  useEffect(() => saveStorage(STORAGE_KEYS.savedPlaces, savedPlaces), [savedPlaces]);
  useEffect(() => saveStorage(STORAGE_KEYS.notifications, notifications), [notifications]);
  useEffect(
    () => {
      notifSoundRef.current = notificationSoundEnabled;
      saveStorage(STORAGE_KEYS.notificationSound, notificationSoundEnabled);
      if (!notificationSoundEnabled && !notifVibrateRef.current) {
        stopOfferRingtoneLoop();
      }
    },
    [notificationSoundEnabled]
  );
  useEffect(
    () => {
      notifVibrateRef.current = notificationVibrateEnabled;
      saveStorage(STORAGE_KEYS.notificationVibrate, notificationVibrateEnabled);
      if (!notificationVibrateEnabled && !notifSoundRef.current) {
        stopOfferRingtoneLoop();
      }
    },
    [notificationVibrateEnabled]
  );
  // Repeating incoming-call ringtone (KamOjek Tone #2) + vibration while Pilih pengemudi / offers are active
  useEffect(() => {
    const shouldRing =
      stage === 'driver_bids' &&
      activeOfferCount > 0 &&
      (notificationSoundEnabled || notificationVibrateEnabled);
    if (shouldRing) {
      startOfferRingtoneLoop(() => ({
        soundEnabled: notifSoundRef.current,
        vibrateEnabled: notifVibrateRef.current,
      }));
    } else {
      stopOfferRingtoneLoop();
    }
    return () => {
      stopOfferRingtoneLoop();
    };
  }, [stage, activeOfferCount, notificationSoundEnabled, notificationVibrateEnabled]);
  useEffect(() => saveStorage(STORAGE_KEYS.driverOnline, driverOnline), [driverOnline]);
  useEffect(
    () => saveStorage(STORAGE_KEYS.autoLocationEnabled, autoLocationEnabled),
    [autoLocationEnabled]
  );
  useEffect(() => saveStorage(STORAGE_KEYS.regionId, activeRegionId), [activeRegionId]);
  useEffect(() => saveStorage(STORAGE_KEYS.cityLabel, activeCityLabel), [activeCityLabel]);
  useEffect(() => saveStorage(STORAGE_KEYS.citySelected, citySelected), [citySelected]);
  useEffect(() => saveStorage(STORAGE_KEYS.pickup, pickup), [pickup]);
  useEffect(() => saveStorage(STORAGE_KEYS.tariffOverrides, tariffOverrides), [tariffOverrides]);
  useEffect(() => saveStorage(STORAGE_KEYS.foodCart, foodCart), [foodCart]);
  useEffect(() => saveStorage(STORAGE_KEYS.foodOrders, foodOrders), [foodOrders]);
  useEffect(() => saveStorage(STORAGE_KEYS.activeFoodOrderId, activeFoodOrderId), [activeFoodOrderId]);
  useEffect(() => saveStorage(STORAGE_KEYS.designOrders, designOrders), [designOrders]);
  useEffect(() => {
    if (!isBackendConfigured()) {
      saveStorage(STORAGE_KEYS.adminLoggedIn, adminLoggedIn);
    }
  }, [adminLoggedIn]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminName, adminName), [adminName]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminAccounts, adminAccounts), [adminAccounts]);
  useEffect(() => saveStorage(STORAGE_KEYS.currentAdminId, currentAdminId), [currentAdminId]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminAuditLogs, adminAuditLogs), [adminAuditLogs]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminSeedOrders, adminSeedOrders), [adminSeedOrders]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminDrivers, adminDrivers), [adminDrivers]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminReviews, driverReviews), [driverReviews]);
  useEffect(() => saveStorage(STORAGE_KEYS.adminPromos, adminPromos), [adminPromos]);
  useEffect(() => saveStorage(STORAGE_KEYS.designCatalog, designCatalog), [designCatalog]);
  useEffect(() => saveStorage(STORAGE_KEYS.designServices, designServices), [designServices]);
  useEffect(() => saveStorage(STORAGE_KEYS.ebookCatalog, ebookCatalog), [ebookCatalog]);
  useEffect(() => saveStorage(STORAGE_KEYS.videoCatalog, videoCatalog), [videoCatalog]);
  useEffect(() => saveStorage(STORAGE_KEYS.videoServices, videoServices), [videoServices]);
  useEffect(() => saveStorage(STORAGE_KEYS.foodServiceFee, foodServiceFee), [foodServiceFee]);
  useEffect(() => saveStorage(STORAGE_KEYS.fareBidSteps, fareBidSteps), [fareBidSteps]);
  useEffect(() => saveStorage(STORAGE_KEYS.rememberedUser, rememberedUser), [rememberedUser]);
  useEffect(() => saveStorage(STORAGE_KEYS.rememberEnabled, rememberEnabled), [rememberEnabled]);
  useEffect(
    () => saveStorage(STORAGE_KEYS.fingerprintLockEnabled, fingerprintLockEnabled),
    [fingerprintLockEnabled]
  );
  useEffect(
    () => saveStorage(STORAGE_KEYS.fingerprintSetupPromptSeen, fingerprintSetupPromptSeen),
    [fingerprintSetupPromptSeen]
  );
  useEffect(() => {
    // Jika pengguna punya akun tersimpan dari versi sebelumnya, pastikan loggedOutGate selalu false
    const hasAccount = Boolean(
      user.loggedIn || user.onboardingDone || (rememberedUser && (rememberedUser.name || rememberedUser.email))
    );
    if (hasAccount && !user.loggedIn) {
      const restored: UserProfile = {
        ...user,
        name: user.name || rememberedUser?.name || 'Pengguna KamOjek',
        email: user.email || rememberedUser?.email || '',
        phone: user.phone || rememberedUser?.phone || '',
        onboardingDone: true,
        loggedIn: true,
      };
      setUser(restored);
      saveStorage(STORAGE_KEYS.user, restored);
    }
    saveStorage(STORAGE_KEYS.loggedOutGate, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(
    () => saveStorage(STORAGE_KEYS.appCommissionPercent, appCommissionPercent),
    [appCommissionPercent]
  );
  useEffect(
    () => saveStorage(STORAGE_KEYS.driverApplications, driverApplications),
    [driverApplications]
  );
  useEffect(
    () => saveStorage(STORAGE_KEYS.activeDriverApplicationId, activeDriverApplicationId),
    [activeDriverApplicationId]
  );

  // Auto-advance simulated active_trip from menuju_jemput -> dalam_perjalanan so dashed route trail & driver label progress smoothly
  useEffect(() => {
    if (stage !== 'active_trip' || !activeOrderId) return;
    const currentOrder = orders.find((o) => o.id === activeOrderId);
    if (!currentOrder || currentOrder.status !== 'menuju_jemput') return;
    const timer = window.setTimeout(() => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === activeOrderId && o.status === 'menuju_jemput'
            ? { ...o, status: 'dalam_perjalanan' }
            : o
        )
      );
      pushToast(
        'Perjalanan dimulai',
        `${currentOrder.driverName || 'Driver'} sedang mengantar Anda ke tujuan.`
      );
    }, 7500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, activeOrderId, orders]);

  // Listen for separate Admin (#/admin) and Driver (#/driver) routes
  useEffect(() => {
    const syncSpecialRoutes = () => {
      if (isAdminRouteLocation()) {
        setSidebarOpen(false);
        setSecondaryPage(null);
        setCityPickerOpen(false);
        setStage('admin');
      } else if (isDriverRouteLocation()) {
        setSidebarOpen(false);
        setSecondaryPage(null);
        setCityPickerOpen(false);
        setStage('driver');
      } else if (isDriverRegisterWebRoute()) {
        setSidebarOpen(false);
        setDriverRegModalOpen(true);
      } else {
        setStage((curr) => (curr === 'admin' || curr === 'driver' ? 'home' : curr));
      }
    };
    window.addEventListener('hashchange', syncSpecialRoutes);
    window.addEventListener('popstate', syncSpecialRoutes);
    return () => {
      window.removeEventListener('hashchange', syncSpecialRoutes);
      window.removeEventListener('popstate', syncSpecialRoutes);
    };
  }, []);

  // Track navigation history stack for Android Back button
  useEffect(() => {
    const prev = prevStageRef.current;
    if (prev !== stage) {
      if (poppingStageRef.current) {
        poppingStageRef.current = false;
      } else if (stage === 'home') {
        stageHistoryRef.current = [];
      } else {
        const last = stageHistoryRef.current[stageHistoryRef.current.length - 1];
        if (last !== prev) {
          stageHistoryRef.current = [...stageHistoryRef.current.slice(-19), prev];
        }
      }
      prevStageRef.current = stage;
    }
  }, [stage]);

  // Register Android hardware / gesture Back button listener via Capacitor @capacitor/app
  backActionRef.current = () => {
    const hasSavedAccount = Boolean(
      user.loggedIn || user.onboardingDone || (rememberedUser && (rememberedUser.name || rememberedUser.email))
    );
    const action = resolveBackAction({
      exitConfirmOpen,
      hasRatingModal: Boolean(ratingTargetOrder),
      hasPendingRideQris: Boolean(pendingRideQris),
      paymentModalOpen,
      filterModalOpen,
      driverRegModalOpen,
      cityPickerOpen,
      fingerprintSetupPromptOpen,
      fingerprintLockOpen,
      sessionGateOpen,
      forceSwitchAccountForm,
      showOnboarding,
      onboardingStep,
      hasSavedAccount,
      sidebarOpen,
      secondaryPage,
      stage,
      stageHistory: stageHistoryRef.current,
      selectedVehicle,
      lastHomeBackAt: lastHomeBackAtRef.current,
      now: Date.now(),
      doubleBackWindowMs: 2200,
    });

    if (action.type !== 'double_back_warn' && action.type !== 'exit_app_now') {
      lastHomeBackAtRef.current = 0;
    }

    switch (action.type) {
      case 'close_exit_confirm':
        setExitConfirmOpen(false);
        break;
      case 'close_rating_modal':
        setRatingTargetOrder(null);
        break;
      case 'close_ride_qris':
        setPendingRideQris(null);
        break;
      case 'close_payment_modal':
        setPaymentModalOpen(false);
        break;
      case 'close_filter_modal':
        setFilterModalOpen(false);
        break;
      case 'close_driver_reg_modal':
        setDriverRegModalOpen(false);
        if (typeof window !== 'undefined' && window.location.hash.toLowerCase().startsWith('#/daftar-driver')) {
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
        }
        break;
      case 'close_city_picker':
        setCityPickerOpen(false);
        break;
      case 'skip_fingerprint_setup':
        setFingerprintLockEnabled(false);
        setFingerprintSetupPromptSeen(true);
        saveStorage(STORAGE_KEYS.fingerprintLockEnabled, false);
        saveStorage(STORAGE_KEYS.fingerprintSetupPromptSeen, true);
        setFingerprintSetupPromptOpen(false);
        break;
      case 'locked_noop':
        pushToast('Layar terkunci (Simulasi)', 'Gunakan scan sidik jari simulasi atau kata sandi cadangan.');
        break;
      case 'cancel_switch_account':
        setForceSwitchAccountForm(false);
        setSessionGateOpen(false);
        break;
      case 'onboarding_welcome':
        setOnboardingStep('welcome');
        break;
      case 'close_onboarding':
        setShowOnboarding(false);
        break;
      case 'close_sidebar':
        setSidebarOpen(false);
        break;
      case 'close_secondary_page':
        setSecondaryPage(null);
        break;
      case 'navigate_stage':
        if (action.leavingDriver) clearDriverRouteLocation();
        if (action.leavingAdmin) clearAdminRouteLocation();
        stageHistoryRef.current = action.nextHistory;
        poppingStageRef.current = true;
        setStage(action.target);
        break;
      case 'double_back_warn':
        lastHomeBackAtRef.current = Date.now();
        triggerShortBackVibration(notifVibrateRef.current)
          .then((res) => {
            if (res.mode === 'simulated') {
              pushToast(
                'Tekan sekali lagi untuk keluar',
                'Getar simulasi (browser tidak mendukung getar).'
              );
            } else {
              pushToast('Tekan sekali lagi untuk keluar');
            }
          })
          .catch(() => {
            pushToast('Tekan sekali lagi untuk keluar');
          });
        break;
      case 'exit_app_now':
        lastHomeBackAtRef.current = 0;
        handleUserLogout();
        break;
      case 'open_exit_confirm':
        setExitConfirmOpen(true);
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    let mounted = true;
    let cleanup: () => void = () => {};
    registerNativeBackButton(() => {
      backActionRef.current();
    }).then((removeFn) => {
      if (mounted) {
        cleanup = removeFn;
      } else {
        removeFn();
      }
    });
    return () => {
      mounted = false;
      cleanup();
    };
  }, []);

  // Auto-detect GPS on mount when user enabled auto-location OR has not selected a city yet
  useEffect(() => {
    if (stage === 'admin' || stage === 'driver' || showOnboarding) return;
    if (!autoLocationEnabled && citySelected) return;
    if (!navigator.geolocation) {
      if (!citySelected) setCityPickerOpen(true);
      return;
    }
    const handleSuccess = (pos: GeolocationPosition) => {
      setAutoLocationEnabled(true);
      setUser((prev) => ({ ...prev, locationEnabled: true }));
      applyGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }, false);
    };
    navigator.geolocation.getCurrentPosition(
      handleSuccess,
      (err) => {
        if (err?.code === 2 || err?.code === 3) {
          navigator.geolocation.getCurrentPosition(
            handleSuccess,
            () => {
              if (!citySelected) setCityPickerOpen(true);
            },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
          );
          return;
        }
        if (!citySelected) setCityPickerOpen(true);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep notification permission & audio status synced + Android channel + native tap routing
  useEffect(() => {
    let mounted = true;
    ensureAndroidOrderChannel().catch(() => {});
    getNotificationPermissionStatus().then((status) => {
      if (mounted) setNotificationPermission(status);
    });
    const unsubAudio = subscribeAudioStatusChange((status) => {
      if (mounted) setNotificationAudioStatus(status);
    });
    const unsubGestureUnlock = registerFirstInteractionAudioUnlock();
    const unsubscribe = subscribeNativeNotificationTap(({ orderId, orderType }) => {
      if (!orderType && !orderId) return;
      if (orderType === 'design') {
        handleOpenDesign('pesanan');
        return;
      }
      if (orderType === 'food') {
        if (orderId) setActiveFoodOrderId(orderId);
        setStage('food');
        return;
      }
      if (orderType === 'ride') {
        setSecondaryPage('riwayat');
      }
    });
    return () => {
      mounted = false;
      unsubAudio();
      unsubGestureUnlock();
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Helper toast notification (KamOj top banner, stays visible above modals/panels)
  const pushToast = (
    title: string,
    body?: string,
    meta?: {
      orderId?: string;
      orderType?: NotificationOrderType;
      serviceLabel?: string;
      statusLabel?: string;
      isSample?: boolean;
    }
  ) => {
    const id = Date.now() + Math.floor(Math.random() * 100);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id, title, body, ...meta });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  };

  const pushAppNotification = (
    title: string,
    body: string,
    meta?: {
      orderId?: string;
      orderType?: NotificationOrderType;
      serviceLabel?: string;
      statusLabel?: string;
      isSample?: boolean;
    }
  ) => {
    const item: AppNotification = {
      id: `n-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      body,
      time: new Date().toISOString(),
      read: false,
      orderId: meta?.orderId,
      orderType: meta?.orderType,
      serviceLabel: meta?.serviceLabel,
      statusLabel: meta?.statusLabel,
      isSample: meta?.isSample,
    };
    setNotifications((prev) => [item, ...prev].slice(0, 50));
    pushToast(title, body, meta);
    dispatchOrderNotification({
      title,
      body,
      orderId: meta?.orderId,
      orderType: meta?.orderType,
      serviceLabel: meta?.serviceLabel,
      statusLabel: meta?.statusLabel,
      soundEnabled: notificationSoundEnabled,
      vibrateEnabled: notificationVibrateEnabled,
    }).catch(() => {});
  };

  const handleOpenNotificationOrder = (n: AppNotification) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
    );
    setSecondaryPage(null);
    if (n.orderType === 'design') {
      handleOpenDesign('pesanan');
      return;
    }
    if (n.orderType === 'food') {
      const exists = n.orderId && foodOrders.some((o) => o.id === n.orderId);
      if (exists && n.orderId) {
        setActiveFoodOrderId(n.orderId);
        setStage('food');
      } else {
        setSecondaryPage('riwayat');
      }
      return;
    }
    if (n.orderType === 'ride') {
      const matched = n.orderId ? orders.find((o) => o.id === n.orderId) : undefined;
      if (
        matched &&
        (matched.status === 'menuju_jemput' || matched.status === 'dalam_perjalanan')
      ) {
        setActiveOrderId(matched.id);
        setStage('active_trip');
      } else if (matched && matched.status === 'mencari') {
        setActiveOrderId(matched.id);
        setStage('driver_bids');
      } else {
        setSecondaryPage('riwayat');
      }
      return;
    }
    setSecondaryPage('riwayat');
  };

  const handleRequestNotificationPermission = async () => {
    await unlockNotificationAudio();
    const next = await requestAppNotificationPermission();
    setNotificationPermission(next);
    if (next === 'granted') {
      if (notificationSoundEnabled) {
        playNotificationChime().catch(() => {});
      }
      if (notificationVibrateEnabled) {
        triggerNotificationVibration().catch(() => {});
      }
      pushToast(
        'Notifikasi & suara KamOjek aktif',
        'Order baru & perubahan status siap tampil dengan suara dan getar.'
      );
    } else if (next === 'denied') {
      pushToast(
        'Izin notifikasi ditolak',
        'Banner, suara, dan getar in-app tetap aktif. Izin sistem bisa diubah di pengaturan HP/browser.'
      );
    } else {
      pushToast(
        'Notifikasi in-app aktif',
        'Perangkat ini memakai banner, suara KamOj, dan getar di dalam aplikasi.'
      );
    }
  };

  const testNotifCounterRef = useRef(0);
  const handleTestNotification = () => {
    unlockNotificationAudio().catch(() => {});
    const samples: Array<{
      title: string;
      body: string;
      orderId: string;
      orderType: NotificationOrderType;
      serviceLabel: string;
      statusLabel: string;
    }> = [
      {
        title: 'Test notifikasi: Driver menuju jemput',
        body: 'Contoh simulasi — Budi Santoso (Honda Vario) menuju lokasi Anda dalam ±3 menit.',
        orderId: 'KMO-TEST01',
        orderType: 'ride',
        serviceLabel: 'Motor',
        statusLabel: 'Menuju jemput',
      },
      {
        title: 'Test notifikasi: Pesanan Food disiapkan',
        body: 'Contoh simulasi — Warung KamOj sedang menyiapkan pesanan Anda.',
        orderId: 'KMF-TEST02',
        orderType: 'food',
        serviceLabel: 'Food',
        statusLabel: 'Disiapkan',
      },
      {
        title: 'Test notifikasi: Pesanan Video baru',
        body: 'Contoh simulasi — Video Promo Flash 15s masuk antrian menunggu konfirmasi.',
        orderId: 'KMV-TEST03',
        orderType: 'design',
        serviceLabel: 'Jual Video',
        statusLabel: 'Menunggu konfirmasi',
      },
    ];
    const sample = samples[testNotifCounterRef.current % samples.length];
    testNotifCounterRef.current += 1;
    pushAppNotification(sample.title, sample.body, {
      orderId: sample.orderId,
      orderType: sample.orderType,
      serviceLabel: sample.serviceLabel,
      statusLabel: sample.statusLabel,
      isSample: true,
    });
  };

  // Fetch road route from free public OSRM with instant straight-line fallback
  useEffect(() => {
    if (!destination) {
      setRouteCoords([]);
      setIsFallbackRoute(false);
      setRouteDistanceKm(0);
      setRouteDurationMin(0);
      return;
    }

    const fallbackLine: [number, number][] = [
      [pickup.lat, pickup.lng],
      [destination.lat, destination.lng],
    ];
    const fallbackDist = Math.max(0.6, haversineKm(pickup, destination) * 1.28);
    setRouteDistanceKm(fallbackDist);
    setRouteDurationMin(estimateDurationMinutes(fallbackDist, selectedVehicle));
    setRouteCoords(fallbackLine);
    setIsFallbackRoute(true);

    let cancelled = false;
    const controller = new AbortController();

    fetchRoadRoute(pickup, destination, selectedVehicle, controller.signal)
      .then((res) => {
        if (cancelled) return;
        if (res && res.coords.length >= 2) {
          setRouteCoords(res.coords);
          setIsFallbackRoute(false);
          if (res.distanceKm > 0) setRouteDistanceKm(res.distanceKm);
          setRouteDurationMin(res.durationMin);
        } else {
          setRouteCoords(fallbackLine);
          setIsFallbackRoute(true);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRouteCoords(fallbackLine);
        setIsFallbackRoute(true);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    pickup.lat,
    pickup.lng,
    destination?.id,
    destination?.lat,
    destination?.lng,
    selectedVehicle,
  ]);

  const activeRegion = useMemo(() => getRegionById(activeRegionId), [activeRegionId]);

  const effectiveTariffTable = useMemo(
    () => getEffectiveTariffTable(activeRegionId, tariffOverrides),
    [activeRegionId, tariffOverrides]
  );

  const activeVehicleObj = useMemo(() => {
    const base = VEHICLE_OPTIONS.find((v) => v.id === selectedVehicle) || VEHICLE_OPTIONS[0];
    const t = effectiveTariffTable[base.id];
    return { ...base, ...t };
  }, [selectedVehicle, effectiveTariffTable]);

  const parcelExtra = useMemo(() => {
    if (selectedVehicle !== 'kurir') return 0;
    return PARCEL_SIZES.find((s) => s.id === courierDetails.parcelSize)?.extra || 0;
  }, [selectedVehicle, courierDetails.parcelSize]);

  const recommendedFare = useMemo(() => {
    const km = routeDistanceKm || 2.5;
    return calculateRecommendedFare(selectedVehicle, km, parcelExtra, effectiveTariffTable);
  }, [selectedVehicle, routeDistanceKm, parcelExtra, effectiveTariffTable]);

  const activeFareBidStep = useMemo(() => {
    if (selectedVehicle === 'mobil') return fareBidSteps.mobil;
    if (selectedVehicle === 'kurir') return fareBidSteps.kurir;
    return fareBidSteps.motor;
  }, [selectedVehicle, fareBidSteps]);

  const currentFare = customFare ?? recommendedFare;

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === activeOrderId) || null,
    [orders, activeOrderId]
  );

  // Sync active order status from backend when connected to a real server order (UUID)
  useEffect(() => {
    if (!activeOrderId || !isBackendConfigured() || !getAuthToken()) return;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      activeOrderId
    );
    if (!isUuid) return;

    const mapServerStatus = (
      s: 'baru' | 'diterima' | 'menuju_jemput' | 'berjalan' | 'selesai' | 'dibatalkan'
    ): RideOrder['status'] => {
      if (s === 'baru') return 'mencari';
      if (s === 'diterima' || s === 'menuju_jemput') return 'menuju_jemput';
      if (s === 'berjalan') return 'dalam_perjalanan';
      return s;
    };

    const poll = () => {
      kamojekApi
        .getOrderStatus(activeOrderId)
        .then((res) => {
          const nextStatus = mapServerStatus(res.status);
          const prevOrder = orders.find((o) => o.id === activeOrderId);
          setOrders((prev) =>
            prev.map((o) => (o.id === activeOrderId ? { ...o, status: nextStatus } : o))
          );
          if (prevOrder && prevOrder.status !== nextStatus) {
            const labelMap: Record<RideOrder['status'], string> = {
              mencari: 'Mencari driver',
              menuju_jemput: 'Menuju jemput',
              dalam_perjalanan: 'Dalam perjalanan',
              selesai: 'Selesai',
              dibatalkan: 'Dibatalkan',
            };
            pushAppNotification(
              `Status order ${prevOrder.vehicleName} diperbarui`,
              `Pesanan ${prevOrder.id} sekarang: ${labelMap[nextStatus]}.`,
              {
                orderId: prevOrder.id,
                orderType: 'ride',
                serviceLabel: prevOrder.vehicleName,
                statusLabel: labelMap[nextStatus],
              }
            );
          }
          if (nextStatus === 'menuju_jemput' || nextStatus === 'dalam_perjalanan') {
            setStage('active_trip');
          }
        })
        .catch(() => {
          // Ignore transient polling failures
        });
    };

    poll();
    const timer = window.setInterval(poll, 5000);
    return () => window.clearInterval(timer);
  }, [activeOrderId]);

  const activeFoodOrder = useMemo(
    () => foodOrders.find((o) => o.id === activeFoodOrderId) || null,
    [foodOrders, activeFoodOrderId]
  );

  const hasOngoingFoodOrder = Boolean(
    activeFoodOrder &&
      activeFoodOrder.status !== 'selesai' &&
      activeFoodOrder.status !== 'dibatalkan'
  );

  const foodCartCount = useMemo(
    () => foodCart.reduce((acc, item) => acc + item.quantity, 0),
    [foodCart]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Clean up simulated bid timers
  const clearBidTimers = () => {
    bidTimersRef.current.forEach((id) => window.clearTimeout(id));
    bidTimersRef.current = [];
  };

  useEffect(() => () => clearBidTimers(), []);

  // Reverse-geocode GPS coords to update real Indonesian city label & nearest region
  const applyGpsCoords = async (coords: Coordinates, notify = true) => {
    const matched = findNearestRegion(coords);
    setActiveRegionId(matched?.id || 'default');
    setCitySelected(true);
    setPickup({
      id: 'gps-live',
      name: 'Lokasi Anda',
      address: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
      lat: coords.lat,
      lng: coords.lng,
      category: 'GPS',
    });
    if (matched) {
      setActiveCityLabel(matched.name);
    }
    try {
      const res = await reverseGeocodeIndonesia(
        coords.lat,
        coords.lng,
        17,
        matched?.name || 'Indonesia'
      );
      if (!res) throw new Error('rev failed');
      const street = res.street || 'Lokasi Anda';
      const city = res.city || matched?.name || 'Indonesia';
      const area = res.area || 'Indonesia';
      setActiveCityLabel(city);
      setPickup({
        id: 'gps-live',
        name: street,
        address: area,
        lat: coords.lat,
        lng: coords.lng,
        category: 'GPS',
      });
      if (notify) {
        pushToast('Lokasi terdeteksi', `${city} · Tarif menyesuaikan wilayah.`);
      }
    } catch {
      if (!matched) {
        setActiveCityLabel('Lokasi GPS');
      }
      if (notify) {
        pushToast('Lokasi GPS aktif', matched ? matched.name : 'Tarif default Indonesia dipakai.');
      }
    }
  };

  // Spawn 1-3 random simulated incoming driver offers matching regional plate prefix
  const startDriverBidSimulation = (
    vehicleId: VehicleId,
    offeredPrice: number,
    orderIdOverride?: string
  ) => {
    const targetOrderId = orderIdOverride ?? activeOrderId;
    clearBidTimers();
    setDriverOffers([]);

    const isCar = vehicleId === 'mobil';
    const baseSimPool = getSimulatedDriverPool(activeRegionId);
    const matchingAdminDrivers = adminDrivers.filter((d) => {
      if (d.status === 'offline') return false;
      const v = d.vehicle.toLowerCase();
      return isCar
        ? v.includes('mobil') || v.includes('avanza') || v.includes('xenia')
        : !v.includes('mobil');
    });

    const avatarColors = ['#2563EB', '#059669', '#7C3AED', '#D97706'];
    const adminCandidates = matchingAdminDrivers.map((d, i) => ({
      name: d.name,
      rating: getDriverDisplayedRating(d, driverReviews),
      trips: 240 + i * 115,
      vehicleModel: d.vehicle.replace(/\s*\([^)]*\)\s*/g, ''),
      plate: d.plate,
      initials: d.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase())
        .join(''),
      color: avatarColors[i % avatarColors.length],
      platinum: getDriverDisplayedRating(d, driverReviews) >= 4.92,
    }));

    const simCandidates = baseSimPool.map((d) => {
      const matched = adminDrivers.find(
        (ad) => ad.name.trim().toLowerCase() === d.name.trim().toLowerCase()
      );
      const resolvedRating = matched
        ? getDriverDisplayedRating(matched, driverReviews)
        : d.rating;
      return {
        name: d.name,
        rating: resolvedRating,
        trips: d.trips,
        vehicleModel: isCar ? d.mobil : d.motor,
        plate: d.plate,
        initials: d.initials,
        color: d.color,
        platinum: d.platinum,
      };
    });

    const seenNames = new Set(adminCandidates.map((c) => c.name.trim().toLowerCase()));
    const mergedPool = [
      ...adminCandidates,
      ...simCandidates.filter((c) => !seenNames.has(c.name.trim().toLowerCase())),
    ];

    const shuffled = [...mergedPool].sort(() => Math.random() - 0.5);
    const offerCount = 1 + Math.floor(Math.random() * 3); // acak 1-3 driver masuk

    const makeOffer = (idx: number, priceOverride?: number, badge?: DriverOffer['badge']): DriverOffer => {
      const drv = shuffled[idx % shuffled.length];
      const durationMs = 45000;
      return {
        id: `offer-${Date.now()}-${idx}`,
        driverName: drv.name,
        rating: drv.rating,
        trips: drv.trips,
        vehicleModel: drv.vehicleModel,
        plateNumber: drv.plate,
        badge: badge ?? (drv.platinum ? 'Pengemudi Platinum' : undefined),
        price: priceOverride ?? offeredPrice,
        etaMin: idx + 1 + Math.floor(Math.random() * 3),
        avatarInitials: drv.initials,
        avatarColor: drv.color,
        expiresAt: Date.now() + durationMs,
        durationMs,
        status: 'active',
      };
    };

    // Hitung harga tiap driver agar BEDA-BEDA dengan selisih Rp100 atau Rp200 antar-driver (tidak ada yang sama)
    const baseRounded = roundToStep(offeredPrice, 100);
    const offerPrices: number[] = [];
    for (let i = 0; i < offerCount; i += 1) {
      if (i === 0) {
        offerPrices.push(baseRounded);
      } else {
        const prevPrice = offerPrices[i - 1];
        const stepDelta = Math.random() > 0.5 ? 200 : 100;
        offerPrices.push(prevPrice + stepDelta);
      }
    }

    const scheduledTimers: number[] = [];
    const delays = [700, 1500, 2300];

    for (let i = 0; i < offerCount; i += 1) {
      const idx = i;
      const timerId = window.setTimeout(() => {
        const offerPrice = offerPrices[idx];
        const badge: DriverOffer['badge'] =
          offerPrice === baseRounded ? 'Tarif Anda' : 'Pengemudi Platinum';
        const offer = makeOffer(idx, offerPrice, badge);

        if (idx === 0 && autoAcceptNearest) {
          clearBidTimers();
          setDriverOffers([]);
          setOrders((prev) =>
            prev.map((o) =>
              o.id === targetOrderId
                ? {
                    ...o,
                    fareOffered: offer.price,
                    status: 'menuju_jemput',
                    driverName: offer.driverName,
                    driverVehicle: offer.vehicleModel,
                    driverPlate: offer.plateNumber,
                    driverRating: offer.rating,
                  }
                : o
            )
          );
          setStage('active_trip');
          pushAppNotification(
            'Driver otomatis ditemukan',
            `${offer.driverName} (${offer.vehicleModel}) menerima tarif ${formatRupiah(offer.price)}.`,
            {
              orderId: targetOrderId || undefined,
              orderType: 'ride',
              serviceLabel: vehicleId === 'mobil' ? 'Mobil' : vehicleId === 'kurir' ? 'Kurir' : 'Motor',
              statusLabel: 'Menuju jemput',
              isSample: true,
            }
          );
          return;
        }

        setDriverOffers((prev) => [...prev, offer]);
        // Dering berulang KamOjek Nada #2 + getar ditangani oleh loop selama layar Pilih pengemudi tampil
      }, delays[idx]);
      scheduledTimers.push(timerId);
    }

    // Reminder notification if still searching after 14s
    const reminderTimer = window.setTimeout(() => {
      pushToast('KamOjek', 'Masih mencari perjalanan?');
    }, 14000);
    scheduledTimers.push(reminderTimer);

    bidTimersRef.current = scheduledTimers;
  };

  // Handlers
  const handleOnboardingComplete = (
    updates: Partial<UserProfile>,
    coords?: Coordinates,
    openCityPicker = false
  ) => {
    const mergedName = (updates.name ?? user.name).trim();
    const mergedEmail = (updates.email ?? user.email).trim();
    const mergedPhone = (updates.phone ?? user.phone).trim();
    setUser((prev) => ({ ...prev, ...updates, loggedIn: true, onboardingDone: true }));
    if (rememberEnabled && (mergedName || mergedEmail)) {
      const saved: RememberedUser = {
        name: mergedName || 'Pengguna KamOjek',
        email: mergedEmail,
        phone: mergedPhone,
        savedAt: new Date().toISOString(),
      };
      setRememberedUser(saved);
      saveStorage(STORAGE_KEYS.rememberedUser, saved);
    }
    saveStorage(STORAGE_KEYS.loggedOutGate, false);
    setFingerprintSetupPromptSeen(true);
    saveStorage(STORAGE_KEYS.fingerprintSetupPromptSeen, true);
    setFingerprintSetupPromptOpen(false);
    setJustLoggedOut(false);
    setForceSwitchAccountForm(false);
    setSessionGateOpen(false);
    setShowOnboarding(false);
    if (coords) {
      applyGpsCoords(coords, true);
    } else if (openCityPicker) {
      setCityPickerOpen(true);
    }
  };

  const handleUserLogout = () => {
    clearBidTimers();
    setDriverOffers([]);
    setActiveOrderId(null);
    setPendingRideQris(null);
    setDriverOnline(false);
    setSecondaryPage(null);
    setCityPickerOpen(false);
    setDriverRegModalOpen(false);
    setRatingTargetOrder(null);
    setSidebarOpen(false);
    clearDriverRouteLocation();
    clearAdminRouteLocation();

    // Pertahankan akun tetap tersimpan agar saat APK dibuka kembali langsung masuk otomatis (TANPA pilihan / login ulang)
    const savedAccount: RememberedUser | null =
      user.name || user.email || user.phone
        ? {
            name: user.name || 'Pengguna KamOjek',
            email: user.email || '',
            phone: user.phone || '',
            savedAt: new Date().toISOString(),
          }
        : rememberedUser;

    const persistedUser: UserProfile = {
      ...user,
      onboardingDone: true,
      loggedIn: true,
    };

    // Simpan sinkron sebelum native exitApp() menutup proses APK
    saveStorage(STORAGE_KEYS.user, persistedUser);
    saveStorage(STORAGE_KEYS.loggedOutGate, false);
    saveStorage(STORAGE_KEYS.rememberEnabled, true);
    if (savedAccount) {
      saveStorage(STORAGE_KEYS.rememberedUser, savedAccount);
      setRememberedUser(savedAccount);
    }

    setUser(persistedUser);
    setRememberEnabled(true);
    setJustLoggedOut(false);
    setForceSwitchAccountForm(false);
    setSessionGateOpen(false);
    setShowOnboarding(false);

    // Keluar / tutup APK Android native via Capacitor App.exitApp()
    exitNativeApp().then((exited) => {
      if (!exited) {
        pushToast(
          'Aplikasi ditutup (simulasi web)',
          'Di APK Android aplikasi langsung tertutup. Akun tetap tersimpan & langsung masuk saat dibuka kembali.'
        );
      }
    });
  };

  const handleUserLogin = (info: { name: string; email: string; phone?: string; remember?: boolean }) => {
    const shouldRemember = info.remember ?? true;
    setRememberEnabled(shouldRemember);
    const nextUser: UserProfile = {
      ...user,
      name: info.name,
      email: info.email,
      phone: info.phone ?? user.phone,
      onboardingDone: true,
      loggedIn: true,
    };
    setUser(nextUser);
    saveStorage(STORAGE_KEYS.user, nextUser);
    saveStorage(STORAGE_KEYS.loggedOutGate, false);
    if (shouldRemember) {
      const remembered: RememberedUser = {
        name: info.name,
        email: info.email,
        phone: info.phone ?? user.phone,
        savedAt: new Date().toISOString(),
      };
      setRememberedUser(remembered);
      saveStorage(STORAGE_KEYS.rememberedUser, remembered);
    } else {
      setRememberedUser(null);
      saveStorage(STORAGE_KEYS.rememberedUser, null);
    }
    setJustLoggedOut(false);
    setForceSwitchAccountForm(false);
    setSessionGateOpen(false);
    setShowOnboarding(false);
    if (!fingerprintSetupPromptSeen && !fingerprintLockEnabled) {
      setFingerprintSetupPromptOpen(true);
    }
    pushToast(
      `Selamat datang, ${info.name}!`,
      'Berhasil masuk ke KamOjek.'
    );
  };

  const requestAutoLocation = (options?: { closePickerOnSuccess?: boolean }) => {
    if (autoLocationBusy) return;
    setAutoLocationError(null);

    if (!navigator.geolocation) {
      const msg =
        'Browser atau perangkat ini belum mendukung deteksi GPS. Silakan pilih kota manual.';
      setAutoLocationEnabled(false);
      setAutoLocationError(msg);
      setUser((prev) => ({ ...prev, locationEnabled: false }));
      pushToast('GPS tidak tersedia', 'Silakan pilih kota secara manual.');
      return;
    }

    setAutoLocationBusy(true);

    const onGeoSuccess = (pos: GeolocationPosition) => {
      setAutoLocationBusy(false);
      setAutoLocationEnabled(true);
      setAutoLocationError(null);
      setUser((prev) => ({ ...prev, locationEnabled: true }));
      if (options?.closePickerOnSuccess) {
        setCityPickerOpen(false);
      }
      setRecenterSeq((s) => s + 1);
      applyGpsCoords(
        { lat: pos.coords.latitude, lng: pos.coords.longitude },
        true
      );
    };

    const onGeoFailure = (err: GeolocationPositionError) => {
      setAutoLocationBusy(false);
      setAutoLocationEnabled(false);
      setUser((prev) => ({ ...prev, locationEnabled: false }));
      const msg =
        err?.code === 1
          ? 'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser/HP Anda, atau pilih kota manual.'
          : err?.code === 2
            ? 'Sinyal GPS sedang tidak tersedia. Pastikan GPS aktif atau pilih kota manual.'
            : 'Waktu pencarian lokasi GPS habis. Coba ketuk lagi atau pilih kota manual.';
      setAutoLocationError(msg);
      pushToast('Pencarian lokasi otomatis gagal', msg);
    };

    navigator.geolocation.getCurrentPosition(
      onGeoSuccess,
      (err) => {
        if (err?.code === 2 || err?.code === 3) {
          navigator.geolocation.getCurrentPosition(
            onGeoSuccess,
            onGeoFailure,
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
          );
          return;
        }
        onGeoFailure(err);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  const handleToggleAutoLocation = (closePickerOnSuccess = false) => {
    if (autoLocationEnabled) {
      setAutoLocationEnabled(false);
      setAutoLocationError(null);
      setUser((prev) => ({ ...prev, locationEnabled: false }));
      pushToast(
        'Pencarian lokasi otomatis dimatikan',
        'Anda tetap bisa memilih kota atau menggeser pin jemput manual.'
      );
      return;
    }
    requestAutoLocation({ closePickerOnSuccess });
  };

  const handleRecenter = () => {
    setRecenterSeq((s) => s + 1);
    requestAutoLocation({ closePickerOnSuccess: false });
  };

  const handleSelectPresetRegion = (region: RegionCity) => {
    setActiveRegionId(region.id);
    setActiveCityLabel(region.name);
    setCitySelected(true);
    setDestination(null);
    setCustomFare(null);
    setPickup({
      id: `city-${region.id}`,
      name: `Pusat ${region.name}`,
      address: `${region.name}, ${region.province}`,
      lat: region.center.lat,
      lng: region.center.lng,
      category: 'Pusat Kota',
    });
    setCityPickerOpen(false);
    pushToast(`Wilayah diatur ke ${region.name}`, 'Peta & tarif sudah disesuaikan.');
  };

  const handleSelectCustomCity = (name: string, province: string, coords: Coordinates) => {
    const matched = findNearestRegion(coords);
    setActiveRegionId(matched?.id || 'default');
    setActiveCityLabel(name);
    setCitySelected(true);
    setDestination(null);
    setCustomFare(null);
    setPickup({
      id: `custom-city-${Date.now()}`,
      name,
      address: province || 'Indonesia',
      lat: coords.lat,
      lng: coords.lng,
      category: 'Kota',
    });
    setCityPickerOpen(false);
    pushToast(
      `Wilayah diatur ke ${name}`,
      matched ? `Tarif preset ${matched.name} dipakai.` : 'Menggunakan Tarif Default Indonesia.'
    );
  };

  const handleSelectVehicle = (id: VehicleId) => {
    if (id === 'food') {
      setStage('food');
      return;
    }
    setSelectedVehicle(id);
    setCustomFare(null);
    if (id === 'kurir') {
      setStage('courier_map');
    } else if (stage === 'courier_map') {
      setStage('home');
    }
  };

  const handleSelectDestination = (place: Place) => {
    setDestination(place);
    setCustomFare(null);
    if (selectedVehicle === 'kurir') {
      setStage('courier_details');
    } else {
      setStage('fare_offer');
    }
  };

  const handleToggleSavePlace = (place: Place) => {
    setSavedPlaces((prev) => {
      const exists = prev.some((p) => p.id === place.id);
      if (exists) {
        pushToast('Dihapus dari alamat tersimpan');
        return prev.filter((p) => p.id !== place.id);
      }
      pushToast('Disimpan ke Alamat saya', place.name);
      return [place, ...prev];
    });
  };

  const handleAdjustFare = (delta: number) => {
    const min = activeVehicleObj.minFare;
    const next = Math.max(min, Math.round(currentFare + delta));
    setCustomFare(next);
  };

  const handleCreateOrder = (
    overrideCourier?: CourierDetails,
    paymentOverride?: { method: PaymentMethod; status: PaymentStatus }
  ) => {
    if (!destination) return;
    const fare =
      currentFare +
      (overrideCourier ? PARCEL_SIZES.find((s) => s.id === overrideCourier.parcelSize)?.extra || 0 : 0);
    const chosenMethod = paymentOverride?.method ?? paymentMethod;

    if (!paymentOverride && chosenMethod === 'qris') {
      setPendingRideQris({
        fare,
        courier: overrideCourier,
        refCode: `KMO-${Date.now().toString().slice(-6)}`,
      });
      return;
    }

    const orderId = `KMO-${Date.now().toString().slice(-6)}`;
    const newOrder: RideOrder = {
      id: orderId,
      createdAt: new Date().toISOString(),
      vehicleId: selectedVehicle,
      vehicleName: activeVehicleObj.name,
      pickup,
      destination,
      distanceKm: routeDistanceKm || haversineKm(pickup, destination) * 1.25,
      durationMin: routeDurationMin || 8,
      fareOffered: fare,
      paymentMethod: chosenMethod,
      paymentStatus: paymentOverride?.status ?? 'unpaid',
      status: 'mencari',
      regionName: activeCityLabel,
      courier: overrideCourier,
    };

    setOrders((prev) => [newOrder, ...prev]);
    setActiveOrderId(orderId);
    setStage('driver_bids');
    pushAppNotification(
      'Order baru dikirim',
      `Mencari driver ${activeVehicleObj.name} dengan tarif ${formatRupiah(fare)}${
        newOrder.paymentStatus === 'paid_simulasi' ? ' (QRIS Lunas Simulasi)' : ''
      }.`,
      {
        orderId,
        orderType: 'ride',
        serviceLabel: activeVehicleObj.name,
        statusLabel: 'Mencari driver',
        isSample: true,
      }
    );

    // Optional real backend sync when VITE_API_URL is configured and user has an active session token.
    // Falls back seamlessly to local simulation mode otherwise.
    if (
      isBackendConfigured() &&
      getAuthToken() &&
      (selectedVehicle === 'motor' || selectedVehicle === 'mobil' || selectedVehicle === 'kurir')
    ) {
      kamojekApi
        .createOrder({
          serviceType: selectedVehicle,
          regionCode: activeRegionId || 'default',
          paymentMethod: chosenMethod,
          pickup: {
            name: pickup.name,
            address: pickup.address,
            lat: pickup.lat,
            lng: pickup.lng,
          },
          destination: {
            name: destination.name,
            address: destination.address,
            lat: destination.lat,
            lng: destination.lng,
          },
          parcelSize: overrideCourier?.parcelSize,
          notes: overrideCourier?.comment,
        })
        .then(({ order: serverOrder }) => {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    id: serverOrder.id,
                    fareOffered: serverOrder.total_amount,
                    distanceKm: serverOrder.distance_km || o.distanceKm,
                  }
                : o
            )
          );
          setActiveOrderId(serverOrder.id);
          pushToast('Order tersimpan di server', `Kode: ${serverOrder.order_code}`);
        })
        .catch(() => {
          // Preview stays functional in local simulation mode if backend is unreachable
          pushToast('Mode simulasi aktif', 'Backend tidak terjangkau; order dilanjutkan lokal.');
          startDriverBidSimulation(selectedVehicle, fare, orderId);
        });
      return;
    }

    startDriverBidSimulation(selectedVehicle, fare, orderId);
  };

  const handleAcceptOffer = (offer: DriverOffer) => {
    clearBidTimers();
    stopOfferRingtoneLoop();
    setActiveOfferCount(0);
    if (!activeOrderId) return;
    setOrders((prev) =>
      prev.map((o) =>
        o.id === activeOrderId
          ? {
              ...o,
              fareOffered: offer.price,
              status: 'menuju_jemput',
              driverName: offer.driverName,
              driverVehicle: offer.vehicleModel,
              driverPlate: offer.plateNumber,
              driverRating: offer.rating,
            }
          : o
      )
    );
    setStage('active_trip');
    pushAppNotification(
      'Driver menuju lokasi Anda',
      `${offer.driverName} (${offer.vehicleModel}) tiba dalam ±${offer.etaMin} menit.`,
      {
        orderId: activeOrderId,
        orderType: 'ride',
        serviceLabel: activeVehicleObj.name,
        statusLabel: 'Menuju jemput',
        isSample: true,
      }
    );
  };

  const handleDeclineOffer = (offerId: string) => {
    setDriverOffers((prev) =>
      prev.map((o) => (o.id === offerId ? { ...o, status: 'declined' } : o))
    );
  };

  const handleCancelRequest = (reason: string) => {
    clearBidTimers();
    stopOfferRingtoneLoop();
    setActiveOfferCount(0);
    const cancelledId = activeOrderId;
    const cancelledOrder = cancelledId ? orders.find((o) => o.id === cancelledId) : undefined;
    if (cancelledId) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === cancelledId
            ? { ...o, status: 'dibatalkan', cancelReason: reason }
            : o
        )
      );
    }
    setActiveOrderId(null);
    setDriverOffers([]);
    setStage('home');
    pushAppNotification(
      'Pesanan dibatalkan',
      reason,
      {
        orderId: cancelledId || undefined,
        orderType: 'ride',
        serviceLabel: cancelledOrder?.vehicleName || activeVehicleObj.name,
        statusLabel: 'Dibatalkan',
        isSample: true,
      }
    );
  };

  const handleCompleteTrip = () => {
    clearBidTimers();
    stopOfferRingtoneLoop();
    setActiveOfferCount(0);
    setDriverOffers([]);
    if (!activeOrderId) return;
    const completedOrder = orders.find((o) => o.id === activeOrderId);
    setOrders((prev) =>
      prev.map((o) => (o.id === activeOrderId ? { ...o, status: 'selesai' } : o))
    );
    setUser((prev) => ({ ...prev, tripCount: prev.tripCount + 1 }));
    pushAppNotification(
      'Perjalanan selesai',
      'Terima kasih telah menggunakan KamOjek! Yuk beri rating driver.',
      {
        orderId: activeOrderId,
        orderType: 'ride',
        serviceLabel: completedOrder?.vehicleName || activeVehicleObj.name,
        statusLabel: 'Selesai',
        isSample: true,
      }
    );
    setActiveOrderId(null);
    setDestination(null);
    setCustomFare(null);
    setStage('home');
    if (
      completedOrder &&
      (completedOrder.vehicleId === 'motor' ||
        completedOrder.vehicleId === 'mobil' ||
        completedOrder.vehicleId === 'kurir')
    ) {
      setRatingTargetOrder({ ...completedOrder, status: 'selesai' });
    }
  };

  const handleSubmitDriverApplication = (application: DriverApplication) => {
    setDriverApplications((prev) => {
      const exists = prev.some((item) => item.id === application.id);
      return exists
        ? prev.map((item) => (item.id === application.id ? application : item))
        : [application, ...prev];
    });
    setActiveDriverApplicationId(application.id);
    pushAppNotification(
      'Pendaftaran driver simulasi dikirim',
      `Berkas contoh atas nama ${application.fullName} berstatus Menunggu Verifikasi admin.`,
      {
        serviceLabel: 'Daftar Driver (Simulasi)',
        statusLabel: 'Menunggu verifikasi',
        isSample: true,
      }
    );
    pushToast(
      'Pendaftaran driver terkirim (Simulasi)',
      'Cek status verifikasi atau buka Panel Admin → Driver.'
    );
  };

  const handleReviewDriverApplication = (
    appId: string,
    decision: 'disetujui' | 'ditolak',
    adminNote?: string
  ) => {
    const target = driverApplications.find((a) => a.id === appId);
    const reviewedAt = new Date().toISOString();
    setDriverApplications((prev) =>
      prev.map((a) =>
        a.id === appId
          ? { ...a, status: decision, adminNote: adminNote ?? a.adminNote, reviewedAt }
          : a
      )
    );

    if (target && decision === 'disetujui') {
      const serviceText =
        target.serviceType === 'mobil'
          ? 'Mobil'
          : target.serviceType === 'kurir'
            ? 'Kurir'
            : 'Motor';
      const newDriverId = `drv-app-${target.id}`;
      const newDriverObj: AdminDriver = {
        id: newDriverId,
        name: target.fullName,
        email: target.email,
        phone: target.phone,
        city: target.city,
        vehicle: `${target.vehicleModel} (${serviceText})`,
        plate: target.plateNumber,
        rating: 4.95,
        status: 'online',
        isSample: true,
      };
      setAdminDrivers((prev) => {
        const exists = prev.some(
          (d) =>
            d.id === newDriverId ||
            d.plate.trim().toLowerCase() === target.plateNumber.trim().toLowerCase()
        );
        return exists
          ? prev.map((d) =>
              d.id === newDriverId ||
              d.plate.trim().toLowerCase() === target.plateNumber.trim().toLowerCase()
                ? { ...d, ...newDriverObj, id: d.id }
                : d
            )
          : [newDriverObj, ...prev];
      });
    }

    if (target) {
      pushAppNotification(
        decision === 'disetujui'
          ? 'Pendaftaran driver simulasi disetujui'
          : 'Pendaftaran driver simulasi ditolak',
        decision === 'disetujui'
          ? `${target.fullName} (${target.plateNumber}) aktif di daftar driver contoh.`
          : `${target.fullName}: ${adminNote || 'Silakan perbaiki berkas contoh Anda.'}`,
        {
          serviceLabel: 'Verifikasi Driver',
          statusLabel: decision === 'disetujui' ? 'Disetujui' : 'Ditolak',
          isSample: true,
        }
      );
    }
  };

  const handleSubmitRideRating = ({
    orderId,
    rating,
    tags,
    comment,
  }: {
    orderId: string;
    rating: 1 | 2 | 3 | 4 | 5;
    tags: string[];
    comment: string;
  }) => {
    const targetOrder = orders.find((o) => o.id === orderId) || ratingTargetOrder;
    const ratedAt = new Date().toISOString();

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              ratingGiven: rating,
              ratingTags: tags,
              ratingComment: comment,
              ratedAt,
            }
          : o
      )
    );

    if (targetOrder) {
      const drvName = targetOrder.driverName || 'Driver KamOjek';
      const matchedAdmin = adminDrivers.find(
        (d) => d.name.trim().toLowerCase() === drvName.trim().toLowerCase()
      );
      const service: 'motor' | 'mobil' | 'kurir' =
        targetOrder.vehicleId === 'mobil'
          ? 'mobil'
          : targetOrder.vehicleId === 'kurir'
            ? 'kurir'
            : 'motor';

      const reviewEntry: DriverReview = {
        id: `rev-${Date.now()}`,
        orderId,
        service,
        driverId: matchedAdmin?.id,
        driverName: drvName,
        customerName: (user.name || '').trim() || 'Pengguna KamOjek',
        rating,
        tags,
        comment,
        createdAt: ratedAt,
        hidden: false,
        isSample: true,
      };

      setDriverReviews((prev) => {
        const filtered = prev.filter((r) => r.orderId !== orderId);
        return [reviewEntry, ...filtered];
      });
    }
    pushToast('Terima kasih atas rating Anda!', 'Penilaian tersimpan di riwayat & driver.');
  };

  const handleStartIntercity = (r: { from: string; to: string; distanceKm: number; estPrice: number }) => {
    const destLandmark =
      (activeRegion?.suggestedPlaces || []).find((l) =>
        l.name.toLowerCase().includes(r.to.toLowerCase().split(' ')[0])
      ) || null;
    if (destLandmark) {
      setSelectedVehicle('mobil');
      setDestination(destLandmark);
      setCustomFare(r.estPrice);
      setStage('fare_offer');
      return;
    }
    // Otherwise let user pick exact destination via nationwide search
    setSelectedVehicle('mobil');
    setCustomFare(r.estPrice);
    setRouteFocusField('destination');
    setStage('route_search');
    pushToast(`Rute ${r.from} → ${r.to}`, 'Ketik alamat tujuan spesifik untuk estimasi akurat.');
  };

  // Food handlers
  const handlePlaceFoodOrder = (params: {
    restaurant: Restaurant;
    items: CartItem[];
    subtotal: number;
    deliveryFee: number;
    serviceFee: number;
    total: number;
    distanceKm: number;
    etaMin: number;
    paymentMethod: FoodPaymentMethod;
    paymentStatus?: PaymentStatus;
    note?: string;
  }) => {
    const pool = getSimulatedDriverPool(activeRegionId);
    const drv = pool[Math.floor(Math.random() * pool.length)];
    const matchedAdmin = adminDrivers.find(
      (d) => d.name.trim().toLowerCase() === drv.name.trim().toLowerCase()
    );
    const resolvedDriverRating = matchedAdmin
      ? getDriverDisplayedRating(matchedAdmin, driverReviews)
      : drv.rating;
    const orderId = `KMF-${Date.now().toString().slice(-6)}`;
    const newOrder: FoodOrder = {
      id: orderId,
      createdAt: new Date().toISOString(),
      restaurantId: params.restaurant.id,
      restaurantName: params.restaurant.name,
      restaurantCoords: {
        lat: params.restaurant.lat,
        lng: params.restaurant.lng,
      },
      items: params.items,
      deliveryAddress: pickup,
      regionName: activeCityLabel,
      subtotal: params.subtotal,
      deliveryFee: params.deliveryFee,
      serviceFee: params.serviceFee,
      total: params.total,
      distanceKm: params.distanceKm,
      etaMin: params.etaMin,
      paymentMethod: params.paymentMethod,
      paymentStatus: params.paymentStatus,
      status: 'diterima',
      note: params.note,
      driverName: drv.name,
      driverVehicle: drv.motor,
      driverPlate: drv.plate,
      driverRating: resolvedDriverRating,
    };
    setFoodOrders((prev) => [newOrder, ...prev]);
    setActiveFoodOrderId(orderId);
    setFoodCart([]);
    pushAppNotification(
      'Pesanan Food diterima',
      `${params.restaurant.name} sedang memproses pesanan ${formatRupiah(params.total)}.`,
      {
        orderId,
        orderType: 'food',
        serviceLabel: 'Food',
        statusLabel: 'Diterima',
        isSample: true,
      }
    );
  };

  const handleAdvanceFoodOrderStatus = (orderId: string, nextStatus: FoodOrderStatus) => {
    const target = foodOrders.find((o) => o.id === orderId);
    setFoodOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    if (!target) return;
    if (nextStatus === 'disiapkan') {
      pushAppNotification(
        'Pesanan Food disiapkan',
        `${target.restaurantName} menyiapkan makanan Anda.`,
        {
          orderId,
          orderType: 'food',
          serviceLabel: 'Food',
          statusLabel: 'Disiapkan',
          isSample: true,
        }
      );
    } else if (nextStatus === 'diambil') {
      pushAppNotification(
        'Driver mengambil pesanan Food',
        `${target.driverName || 'Driver KamOjek'} sudah di restoran.`,
        {
          orderId,
          orderType: 'food',
          serviceLabel: 'Food',
          statusLabel: 'Diambil',
          isSample: true,
        }
      );
    } else if (nextStatus === 'diantar') {
      pushAppNotification(
        'Pesanan Food sedang diantar',
        `${target.driverName || 'Driver'} menuju alamat Anda di ${target.deliveryAddress.name}.`,
        {
          orderId,
          orderType: 'food',
          serviceLabel: 'Food',
          statusLabel: 'Diantar',
          isSample: true,
        }
      );
    } else if (nextStatus === 'selesai') {
      setUser((prev) => ({ ...prev, tripCount: prev.tripCount + 1 }));
      pushAppNotification(
        'Pesanan Food selesai',
        `Selamat menikmati hidangan dari ${target.restaurantName}!`,
        {
          orderId,
          orderType: 'food',
          serviceLabel: 'Food',
          statusLabel: 'Selesai',
          isSample: true,
        }
      );
    }
  };

  const handleCancelFoodOrder = (orderId: string) => {
    const target = foodOrders.find((o) => o.id === orderId);
    setFoodOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'dibatalkan' } : o))
    );
    setActiveFoodOrderId(null);
    pushAppNotification(
      'Pesanan Food dibatalkan',
      target ? `${target.restaurantName} dibatalkan.` : 'Pesanan Food Anda dibatalkan.',
      {
        orderId,
        orderType: 'food',
        serviceLabel: 'Food',
        statusLabel: 'Dibatalkan',
        isSample: true,
      }
    );
  };

  // Design handlers (localStorage simulation)
  const activeDesignOrders = useMemo(
    () =>
      designOrders.filter(
        (o) => o.status === 'menunggu_konfirmasi' || o.status === 'diproses'
      ),
    [designOrders]
  );
  const latestActiveDesignOrder = activeDesignOrders[0] || null;

  const activeAdminAccount = useMemo(
    () =>
      adminAccounts.find((a) => a.id === currentAdminId) ||
      adminAccounts.find((a) => a.isPrimarySuperAdmin) ||
      adminAccounts[0] ||
      null,
    [adminAccounts, currentAdminId]
  );

  const appendAdminAuditLog = (
    category: AdminAuditCategory,
    action: string,
    detail: string,
    actorOverride?: { name: string; role: AdminRole }
  ) => {
    const actorName = actorOverride?.name || activeAdminAccount?.name || adminName || 'Admin KamOj';
    const actorRole: AdminRole = actorOverride?.role || activeAdminAccount?.role || 'super_admin';
    const entry: AdminAuditLogEntry = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      actorName,
      actorRole,
      category,
      action,
      detail,
      isSample: true,
    };
    setAdminAuditLogs((prev) => [entry, ...prev].slice(0, 120));
  };

  const handleSaveAdminAccount = (payload: {
    id?: string;
    name: string;
    email: string;
    role: AdminRole;
    status: AdminAccountStatus;
  }) => {
    if (payload.id) {
      setAdminAccounts((prev) =>
        prev.map((a) => {
          if (a.id !== payload.id) return a;
          const isPrimary = Boolean(a.isPrimarySuperAdmin);
          return {
            ...a,
            name: payload.name,
            email: payload.email,
            role: isPrimary ? 'super_admin' : payload.role,
            status: isPrimary ? 'aktif' : payload.status,
          };
        })
      );
      if (payload.id === currentAdminId) {
        setAdminName(payload.name);
      }
      appendAdminAuditLog(
        'akses',
        `Edit akun admin ${payload.name}`,
        `Email ${payload.email} · Peran ${payload.role} · Status ${payload.status}`
      );
    } else {
      const created: AdminAccount = {
        id: `adm-${Date.now().toString().slice(-6)}`,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        status: payload.status,
        createdAt: new Date().toISOString(),
        isSample: true,
      };
      setAdminAccounts((prev) => [...prev, created]);
      appendAdminAuditLog(
        'akses',
        `Tambah admin ${payload.name}`,
        `Email ${payload.email} · Peran ${payload.role} (${payload.status})`
      );
    }
  };

  const handleDeleteAdminAccount = (accountId: string) => {
    const target = adminAccounts.find((a) => a.id === accountId);
    if (!target || target.isPrimarySuperAdmin) return;
    setAdminAccounts((prev) => prev.filter((a) => a.id !== accountId));
    if (currentAdminId === accountId) {
      const primary = adminAccounts.find((a) => a.isPrimarySuperAdmin) || adminAccounts[0];
      if (primary) {
        setCurrentAdminId(primary.id);
        setAdminName(primary.name);
      }
    }
    appendAdminAuditLog(
      'akses',
      `Hapus akun admin ${target.name}`,
      `${target.email} (${target.role}) dihapus dari daftar tim.`
    );
  };

  const handleResetAdminAccess = (accountId: string): AdminAccount | null => {
    const target = adminAccounts.find((a) => a.id === accountId);
    if (!target) return null;
    const updated: AdminAccount = {
      ...target,
      accessResetAt: new Date().toISOString(),
      accessResetCodeSimulasi: createSimulatedResetCode(),
    };
    setAdminAccounts((prev) => prev.map((a) => (a.id === accountId ? updated : a)));
    appendAdminAuditLog(
      'akses',
      `Reset akses simulasi ${target.name}`,
      `Kode reset sementara dibuat (${updated.accessResetCodeSimulasi}) tanpa password hardcoded.`
    );
    return updated;
  };

  const resolveCatalogDeliveryAsset = (o: DesignOrder) => {
    if (o.kind === 'jual_desain' && o.designItemId) {
      const found = designCatalog.find((d) => d.id === o.designItemId);
      if (found) {
        return {
          customFileName: found.deliveryFileName,
          customMime: found.deliveryFileMime,
          customSizeBytes: found.deliveryFileSizeBytes,
          customDataUrl: found.deliveryFileDataUrl,
        };
      }
    }
    if (o.kind === 'jual_ebook' && o.ebookId) {
      const found = ebookCatalog.find((e) => e.id === o.ebookId);
      if (found) {
        return {
          customFileName: found.deliveryFileName,
          customMime: found.deliveryFileMime,
          customSizeBytes: found.deliveryFileSizeBytes,
          customDataUrl: found.deliveryFileDataUrl,
        };
      }
    }
    if (o.kind === 'jual_video' && o.videoId) {
      const found = videoCatalog.find((v) => v.id === o.videoId);
      if (found) {
        return {
          customFileName: found.deliveryFileName,
          customMime: found.deliveryFileMime,
          customSizeBytes: found.deliveryFileSizeBytes,
          customDataUrl: found.deliveryFileDataUrl,
        };
      }
    }
    return {};
  };

  const handleOpenDesign = (
    tab: 'jual' | 'jasa' | 'ebook' | 'video' | 'jasa_video' | 'pesanan' = 'jual'
  ) => {
    setDesignInitialTab(tab);
    setStage('desain');
  };

  const handleCreateDesignOrder = (
    input: Omit<DesignOrder, 'id' | 'createdAt' | 'status' | 'isSample'>
  ): DesignOrder => {
    const prefix =
      input.kind === 'jual_ebook'
        ? 'KME'
        : input.kind === 'jual_video'
          ? 'KMV'
          : input.kind === 'jasa_video'
            ? 'KMJV'
            : input.kind === 'jual_desain'
              ? 'KMD'
              : 'KMJ';
    const isPaidDigitalInstant =
      isDigitalInstantKind(input.kind) &&
      input.paymentStatus === 'paid_simulasi' &&
      input.digitalDelivery?.status === 'terkirim_simulasi';

    const order: DesignOrder = {
      ...input,
      id: `${prefix}-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      status: isPaidDigitalInstant ? 'selesai' : 'menunggu_konfirmasi',
      isSample: true,
    };
    setDesignOrders((prev) => [order, ...prev]);

    // Decrement product stock when finite stock is set on Desain / Ebook / Video catalog items
    if (input.kind === 'jual_desain' && input.designItemId) {
      setDesignCatalog((prev) =>
        prev.map((d) =>
          d.id === input.designItemId && typeof d.stock === 'number' && d.stock > 0
            ? { ...d, stock: Math.max(0, d.stock - 1) }
            : d
        )
      );
    } else if (input.kind === 'jual_ebook' && input.ebookId) {
      setEbookCatalog((prev) =>
        prev.map((e) =>
          e.id === input.ebookId && typeof e.stock === 'number' && e.stock > 0
            ? { ...e, stock: Math.max(0, e.stock - 1) }
            : e
        )
      );
    } else if (input.kind === 'jual_video' && input.videoId) {
      setVideoCatalog((prev) =>
        prev.map((v) =>
          v.id === input.videoId && typeof v.stock === 'number' && v.stock > 0
            ? { ...v, stock: Math.max(0, v.stock - 1) }
            : v
        )
      );
    }

    const serviceLabel =
      input.kind === 'jual_ebook'
        ? 'Jual Ebook'
        : input.kind === 'jual_video'
          ? 'Jual Video'
          : input.kind === 'jasa_video'
            ? 'Jasa Video'
            : input.kind === 'jual_desain'
              ? 'Jual Desain'
              : 'Jasa Desain';

    if (isPaidDigitalInstant && order.digitalDelivery) {
      pushAppNotification(
        `File dikirim ke email pembeli (Simulasi)`,
        `${order.digitalDelivery.fileName} dikirim ke ${order.digitalDelivery.recipientEmail}.`,
        {
          orderId: order.id,
          orderType: 'design',
          serviceLabel,
          statusLabel: 'Terkirim (Simulasi)',
          isSample: true,
        }
      );
    } else {
      pushAppNotification(
        `Pesanan ${serviceLabel} dibuat`,
        `${order.title} — status menunggu konfirmasi (simulasi).`,
        {
          orderId: order.id,
          orderType: 'design',
          serviceLabel,
          statusLabel: 'Menunggu konfirmasi',
          isSample: true,
        }
      );
    }
    return order;
  };

  const handleAdvanceDesignOrderStatus = (orderId: string, nextStatus: DesignOrderStatus) => {
    const target = designOrders.find((o) => o.id === orderId);
    setDesignOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (
          nextStatus === 'selesai' &&
          isDigitalInstantKind(o.kind) &&
          (o.buyerEmail || o.digitalDelivery?.recipientEmail) &&
          o.digitalDelivery?.status !== 'terkirim_simulasi'
        ) {
          const email = (o.digitalDelivery?.recipientEmail || o.buyerEmail || '').trim();
          const asset = resolveCatalogDeliveryAsset(o);
          return {
            ...o,
            status: nextStatus,
            paymentStatus: 'paid_simulasi',
            digitalDelivery: buildDeliveredDigitalRecord({
              kind: o.kind,
              title: o.title,
              recipientEmail: email,
              formats: o.formats,
              pageCount: o.pageCount,
              duration: o.duration,
              ...asset,
            }),
          };
        }
        return { ...o, status: nextStatus };
      })
    );
    if (!target) return;
    const serviceLabel =
      target.kind === 'jual_ebook'
        ? 'Jual Ebook'
        : target.kind === 'jual_video'
          ? 'Jual Video'
          : target.kind === 'jasa_video'
            ? 'Jasa Video'
            : target.kind === 'jual_desain'
              ? 'Jual Desain'
              : 'Jasa Desain';
    if (nextStatus === 'diproses') {
      pushAppNotification(
        `Pesanan ${serviceLabel} diproses`,
        `${target.title} sedang dikerjakan (simulasi).`,
        {
          orderId: target.id,
          orderType: 'design',
          serviceLabel,
          statusLabel: 'Diproses',
          isSample: true,
        }
      );
    } else if (nextStatus === 'selesai') {
      const targetEmail = target.digitalDelivery?.recipientEmail || target.buyerEmail;
      if (isDigitalInstantKind(target.kind) && targetEmail) {
        pushAppNotification(
          `File dikirim ke email pembeli (Simulasi)`,
          `${target.digitalDelivery?.fileName || target.title} → ${targetEmail}.`,
          {
            orderId: target.id,
            orderType: 'design',
            serviceLabel,
            statusLabel: 'Terkirim (Simulasi)',
            isSample: true,
          }
        );
      } else {
        pushAppNotification(
          `Pesanan ${serviceLabel} selesai`,
          `${target.title} ditandai selesai (simulasi).`,
          {
            orderId: target.id,
            orderType: 'design',
            serviceLabel,
            statusLabel: 'Selesai',
            isSample: true,
          }
        );
      }
    }
  };

  const handleRecordDigitalDownload = (orderId: string) => {
    setDesignOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId || !o.digitalDelivery) return o;
        return {
          ...o,
          digitalDelivery: {
            ...o.digitalDelivery,
            downloadCount: (o.digitalDelivery.downloadCount || 0) + 1,
            lastDownloadedAt: new Date().toISOString(),
          },
        };
      })
    );
  };

  const handleCancelDesignOrder = (orderId: string) => {
    const target = designOrders.find((o) => o.id === orderId);
    setDesignOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'dibatalkan' } : o))
    );
    const serviceLabel = target
      ? target.kind === 'jual_ebook'
        ? 'Jual Ebook'
        : target.kind === 'jual_video'
          ? 'Jual Video'
          : target.kind === 'jasa_video'
            ? 'Jasa Video'
            : target.kind === 'jual_desain'
              ? 'Jual Desain'
              : 'Jasa Desain'
      : 'Desain';
    pushAppNotification(
      `Pesanan ${serviceLabel} dibatalkan`,
      target ? `${target.title} dibatalkan (simulasi).` : 'Pesanan dibatalkan.',
      {
        orderId,
        orderType: 'design',
        serviceLabel,
        statusLabel: 'Dibatalkan',
        isSample: true,
      }
    );
  };

  const quickSuggestions: Place[] = useMemo(() => {
    if (activeRegion?.suggestedPlaces?.length) {
      return activeRegion.suggestedPlaces.slice(0, 4);
    }
    return savedPlaces.slice(0, 4);
  }, [activeRegion, savedPlaces]);

  return (
    <div className="relative w-full h-[100dvh] bg-[#141414] text-white overflow-hidden select-none sm:select-auto">
      {/* FULL-VIEWPORT INTERACTIVE BRIGHT OPENSTREETMAP */}
      <MapView
        pickup={pickup}
        destination={destination}
        locationEnabled={user.locationEnabled}
        citySelected={citySelected}
        activeCityLabel={activeCityLabel}
        stage={stage}
        selectedVehicle={selectedVehicle}
        activeOrder={activeOrder}
        routeCoords={routeCoords}
        isFallbackRoute={isFallbackRoute}
        recenterSeq={recenterSeq}
        onPickupChange={setPickup}
        onPickupCardClick={() => {
          setRouteFocusField('pickup');
          setStage('route_search');
        }}
        onRecenter={handleRecenter}
        onDraggingChange={setIsDraggingPickupPin}
      />

      {/* TOP ORDER NOTIFICATION BANNER / TOAST */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[1400] w-[min(390px,92vw)] rounded-2xl bg-[#262626]/95 backdrop-blur-md px-4 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.6)] flex items-start gap-3 transition-opacity duration-200 ease-out border ${
            toast.orderId ? 'border-[#E51E2B]/65' : 'border-white/12'
          } ${isDraggingPickupPin ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
        >
          <KamOjEmblem className="w-8 h-8 shrink-0 mt-0.5" />
          <button
            type="button"
            onClick={() => {
              const target = toast;
              setToast(null);
              if (target.orderType || target.orderId) {
                handleOpenNotificationOrder({
                  id: `toast-${target.id}`,
                  title: target.title,
                  body: target.body || '',
                  time: new Date().toISOString(),
                  read: true,
                  orderId: target.orderId,
                  orderType: target.orderType,
                  serviceLabel: target.serviceLabel,
                  statusLabel: target.statusLabel,
                  isSample: target.isSample,
                });
              }
            }}
            className="flex-1 min-w-0 text-left"
          >
            <div className="text-sm font-bold text-white leading-tight">{toast.title}</div>
            {(toast.orderId || toast.serviceLabel || toast.statusLabel || toast.isSample) && (
              <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px] font-bold">
                {toast.orderId && (
                  <span className="px-1.5 py-0.5 rounded bg-[#181818] text-white/90 border border-white/10 tabular-nums">
                    {toast.orderId}
                  </span>
                )}
                {toast.serviceLabel && (
                  <span className="px-1.5 py-0.5 rounded bg-[#2E1417] text-[#FF6B74] border border-[#E51E2B]/35">
                    {toast.serviceLabel}
                  </span>
                )}
                {toast.statusLabel && (
                  <span className="px-1.5 py-0.5 rounded bg-[#181818] text-white/75 border border-white/10">
                    {toast.statusLabel}
                  </span>
                )}
                {toast.isSample && <span className="text-white/50 font-semibold">Simulasi</span>}
              </div>
            )}
            {toast.body && (
              <div className="text-xs text-white/75 mt-1 leading-snug">{toast.body}</div>
            )}
          </button>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setToast(null)}
            className="text-white/45 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TOP LEFT HAMBURGER MENU / BACK BUTTON */}
      {stage === 'home' || stage === 'courier_map' ? (
        <div
          className={`fixed top-4 left-4 z-[600] flex items-center gap-3 transition-opacity duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (stage === 'courier_map') {
                setSelectedVehicle('motor');
                setStage('home');
              } else {
                setSidebarOpen(true);
              }
            }}
            aria-label={stage === 'courier_map' ? 'Kembali ke beranda' : 'Buka menu KamOjek'}
            className="relative w-12 h-12 rounded-full bg-[#1F1F1F]/95 backdrop-blur-md text-white border border-white/12 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex items-center justify-center hover:bg-[#2C2C2C] active:scale-95 transition-all"
          >
            {stage === 'courier_map' ? (
              <ArrowLeft className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
            {stage === 'home' && unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#141414]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Desktop subtle brand lockup */}
          <div className="hidden lg:flex items-center px-3.5 py-2 rounded-full bg-[#1F1F1F]/90 backdrop-blur-md border border-white/10 shadow-lg">
            <KamOjekLogo className="scale-90 origin-left" />
          </div>

          {/* Active city selector pill */}
          <button
            type="button"
            onClick={() => setCityPickerOpen(true)}
            className="flex items-center gap-1.5 px-3.5 h-10 rounded-full bg-[#1F1F1F]/95 backdrop-blur-md border border-white/12 shadow-lg text-xs font-bold text-white hover:bg-[#2C2C2C] transition-colors max-w-[175px]"
          >
            <MapPin className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
            <span className="truncate">{activeCityLabel}</span>
          </button>
        </div>
      ) : null}

      {/* Notification Bell + Theme Toggle (top-right, home only — clean customer header) */}
      {stage === 'home' && (
        <div
          className={`fixed top-4 right-4 z-[600] flex items-center gap-2 transition-opacity duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setSecondaryPage('notifikasi')}
            aria-label={
              unreadCount > 0
                ? `Notifikasi (${unreadCount} belum dibaca)`
                : 'Buka notifikasi'
            }
            title="Notifikasi Order"
            className="relative w-10 h-10 rounded-full bg-[#1F1F1F]/95 backdrop-blur-md border border-white/12 shadow-lg text-white hover:bg-[#2C2C2C] flex items-center justify-center transition-colors"
          >
            <Bell className="w-4 h-4 shrink-0" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E51E2B] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#141414] leading-none tabular-nums kamoj-keep-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
            title={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
            className="h-10 px-3.5 rounded-full bg-[#1F1F1F]/95 backdrop-blur-md border border-white/12 shadow-lg text-xs font-bold text-white hover:bg-[#2C2C2C] flex items-center gap-1.5 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
            )}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
          </button>
        </div>
      )}

      {/* Orange Auto-Location Button (below header on home/map; hidden while dragging pin) */}
      {stage === 'home' && (
        <div
          className={`fixed top-[66px] inset-x-4 lg:left-5 lg:right-auto z-[590] flex justify-center lg:justify-start pointer-events-none transition-opacity duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            disabled={autoLocationBusy}
            onClick={() => handleToggleAutoLocation(false)}
            aria-pressed={autoLocationEnabled}
            title={
              autoLocationEnabled
                ? 'Ketuk untuk mematikan pencarian lokasi otomatis'
                : 'Aktifkan pencarian lokasi otomatis dengan GPS'
            }
            className={`kamoj-keep-white ${
              isDraggingPickupPin ? 'pointer-events-none' : 'pointer-events-auto'
            } min-h-[38px] px-3.5 rounded-full text-white text-xs font-extrabold shadow-[0_8px_22px_rgba(15,23,42,0.28)] border border-white/30 flex items-center gap-2 transition-all active:scale-[0.98] disabled:opacity-80 ${
              autoLocationEnabled
                ? 'bg-[#16A34A] hover:bg-[#15803D]'
                : 'bg-[#F97316] hover:bg-[#EA580C]'
            }`}
          >
            {autoLocationBusy ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : autoLocationEnabled ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {autoLocationBusy
                ? 'Mendeteksi lokasi...'
                : autoLocationEnabled
                  ? 'Pencarian lokasi otomatis aktif'
                  : 'Aktifkan pencarian lokasi otomatis'}
            </span>
          </button>
        </div>
      )}

      {/* HOME BOTTOM SHEET / DESKTOP DOCK */}
      {stage === 'home' && (
        <section
          aria-label="Pilih kendaraan dan tujuan"
          className={`fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[376px] z-[650] bg-[#181818] lg:bg-[#181818]/98 backdrop-blur-md rounded-t-[26px] lg:rounded-[26px] border-t lg:border border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.55)] pt-2 pb-3.5 px-3.5 sm:px-4 max-h-[46dvh] lg:max-h-[78dvh] flex flex-col transition-all duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'
          }`}
        >
          {/* Handle bar (mobile) */}
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2 lg:hidden" aria-hidden="true" />

          {/* Ongoing Food order banner */}
          {hasOngoingFoodOrder && activeFoodOrder && (
            <button
              type="button"
              onClick={() => setStage('food')}
              className="w-full mb-2 px-3 py-2 rounded-2xl bg-[#2E1417] border border-[#E51E2B]/60 flex items-center justify-between gap-2.5 text-left hover:bg-[#3A191D] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-full bg-[#E51E2B] text-white flex items-center justify-center shrink-0">
                  <ServiceLineIcon service="food" size={16} strokeWidth={2} accent={false} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">
                    Pesanan Food aktif · {activeFoodOrder.restaurantName}
                  </div>
                  <div className="text-[11px] text-[#FF8A92] capitalize">
                    Status: {activeFoodOrder.status} · Ketuk untuk lacak
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-white/70 shrink-0" />
            </button>
          )}

          {/* Ongoing Design order banner */}
          {latestActiveDesignOrder && (
            <button
              type="button"
              onClick={() => handleOpenDesign('pesanan')}
              className="w-full mb-2 px-3 py-2 rounded-2xl bg-[#241618] border border-white/15 flex items-center justify-between gap-2.5 text-left hover:bg-[#2F1B1E] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-full bg-[#E51E2B] text-white flex items-center justify-center shrink-0">
                  <ServiceLineIcon service="desain" size={16} strokeWidth={2} accent={false} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">
                    {latestActiveDesignOrder.kind === 'jual_ebook'
                      ? 'Pesanan Ebook'
                      : latestActiveDesignOrder.kind === 'jual_video'
                        ? 'Pesanan Video'
                        : latestActiveDesignOrder.kind === 'jasa_video'
                          ? 'Pesanan Jasa Video'
                          : 'Pesanan Desain'}{' '}
                    · {latestActiveDesignOrder.title}
                  </div>
                  <div className="text-[11px] text-white/70 truncate">
                    {latestActiveDesignOrder.id} ·{' '}
                    {latestActiveDesignOrder.status === 'diproses'
                      ? 'Diproses'
                      : 'Menunggu konfirmasi'}{' '}
                    (simulasi)
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-white/70 shrink-0" />
            </button>
          )}

          {/* Primary 5 Equal Luxury Services: Motor, Mobil, Kurir, Food, Desain */}
          <div className="grid grid-cols-5 gap-1.5 pb-1.5">
            {(['motor', 'mobil', 'kurir', 'food'] as VehicleId[]).map((vid) => {
              const v = VEHICLE_OPTIONS.find((item) => item.id === vid);
              if (!v) return null;
              const active = vid !== 'food' && selectedVehicle === v.id;
              const showFoodBadge = vid === 'food' && (hasOngoingFoodOrder || foodCartCount > 0);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => handleSelectVehicle(v.id)}
                  className={`relative h-[76px] flex flex-col items-center justify-center gap-1.5 px-1 py-2 rounded-2xl transition-all duration-150 active:scale-[0.97] ${
                    active
                      ? 'bg-[#2B1518] text-white border-[1.5px] border-[#E51E2B] shadow-[0_6px_16px_rgba(229,30,43,0.18)]'
                      : vid === 'food' && hasOngoingFoodOrder
                        ? 'bg-[#2A1517] text-white border border-[#E51E2B]/65'
                        : 'bg-[#222222] text-white hover:bg-[#2C2C2C] border border-white/10'
                  }`}
                >
                  {showFoodBadge && (
                    <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E51E2B] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#181818] leading-none tabular-nums shadow-sm">
                      {hasOngoingFoodOrder ? '•' : foodCartCount}
                    </span>
                  )}
                  <span className="w-8 h-8 flex items-center justify-center shrink-0">
                    <ServiceLineIcon service={v.id} size={30} />
                  </span>
                  <span className="text-[11.5px] font-extrabold tracking-tight leading-none whitespace-nowrap">
                    {v.shortName}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleOpenDesign('jual')}
              className={`relative h-[76px] flex flex-col items-center justify-center gap-1.5 px-1 py-2 rounded-2xl transition-all duration-150 active:scale-[0.97] ${
                latestActiveDesignOrder
                  ? 'bg-[#2A1517] text-white border border-[#E51E2B]/65'
                  : 'bg-[#222222] text-white hover:bg-[#2C2C2C] border border-white/10'
              }`}
            >
              {activeDesignOrders.length > 0 && (
                <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E51E2B] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#181818] leading-none tabular-nums shadow-sm">
                  {activeDesignOrders.length}
                </span>
              )}
              <span className="w-8 h-8 flex items-center justify-center shrink-0">
                <ServiceLineIcon service="desain" size={30} />
              </span>
              <span className="text-[11.5px] font-extrabold tracking-tight leading-none whitespace-nowrap">
                Desain
              </span>
            </button>
          </div>

          {/* Search trigger ("Mau pergi kemana hari ini?") */}
          <button
            type="button"
            onClick={() => {
              setRouteFocusField('destination');
              setStage('route_search');
            }}
            className="w-full min-h-[48px] mt-1.5 px-3.5 rounded-2xl bg-[#272727] hover:bg-[#313131] flex items-center gap-3 text-left transition-colors"
          >
            <Search className="w-4 h-4 text-white/85 shrink-0" />
            <span className="text-[15px] font-semibold text-white/90 truncate">
              Mau pergi kemana hari ini?
            </span>
          </button>

          {/* Suggested destinations (local to active city, or nationwide prompt) */}
          <div className="mt-1.5 overflow-y-auto divide-y divide-white/[0.06] flex-1">
            {quickSuggestions.length === 0 ? (
              <div className="py-3 px-2 text-xs text-white/55 text-center leading-relaxed">
                Ketik alamat, jalan, mall, stasiun, atau bandara di mana saja di Indonesia lewat kolom pencarian di atas.
              </div>
            ) : (
              quickSuggestions.map((place) => {
                const dist = haversineKm(pickup, place);
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => handleSelectDestination(place)}
                    className="w-full flex items-center gap-3 py-2.5 px-1 hover:bg-white/[0.04] rounded-xl transition-colors text-left"
                  >
                    <MapPin className="w-4 h-4 text-white/55 shrink-0" />
                    <span className="flex-1 text-base font-semibold text-white">
                      {place.name}
                    </span>
                    {(user.locationEnabled || citySelected) && (
                      <span className="text-xs font-medium text-white/55 tabular-nums whitespace-nowrap shrink-0">
                        {formatDistance(dist)}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* COURIER MAP SHEET (matches screenshot 18) */}
      {stage === 'courier_map' && (
        <section
          aria-label="Pengantaran oleh kurir"
          className={`fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[376px] z-[650] bg-[#181818] rounded-t-[26px] lg:rounded-[26px] border-t lg:border border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.55)] pt-2.5 pb-4 px-4 space-y-3 transition-all duration-200 ease-out ${
            isDraggingPickupPin ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'
          }`}
        >
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto lg:hidden" aria-hidden="true" />
          <h2 className="text-[22px] font-extrabold text-white tracking-tight">
            Pengantaran oleh kurir
          </h2>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setRouteFocusField('pickup');
                setStage('route_search');
              }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#242424] hover:bg-[#2D2D2D] text-left transition-colors"
            >
              <span className="w-4 h-4 rounded-full border-[4px] border-[#E51E2B] shrink-0" />
              <span className="text-[15px] font-semibold text-white truncate">{pickup.name}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRouteFocusField('destination');
                setStage('route_search');
              }}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#242424] hover:bg-[#2D2D2D] text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Search className="w-4 h-4 text-white/65 shrink-0" />
                <span className="text-[15px] text-white/75 truncate">
                  {destination ? destination.name : 'Ke · Tambahkan perhentian'}
                </span>
              </div>
              <Plus className="w-5 h-5 text-white/70 shrink-0" />
            </button>
          </div>

          <CourierPromoBanner onClick={() => setStage('courier_details')} />

          <button
            type="button"
            onClick={() => setStage('courier_details')}
            className="w-full min-h-[54px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-[16px] shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99]"
          >
            Masukkan detail
          </button>
        </section>
      )}

      {/* FARE OFFER / VEHICLE SELECTION SHEET (matches screenshot 12) */}
      {stage === 'fare_offer' && destination && (
        <>
          {/* Top Route Summary Pill */}
          <div
            className={`fixed top-4 inset-x-4 lg:left-5 lg:right-auto lg:w-[376px] z-[660] flex items-start gap-2.5 transition-opacity duration-200 ease-out ${
              isDraggingPickupPin ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setDestination(null);
                setCustomFare(null);
                setStage('home');
              }}
              aria-label="Kembali ke beranda"
              className="w-11 h-11 rounded-full bg-[#1F1F1F]/95 border border-white/12 shadow-lg flex items-center justify-center text-white shrink-0 hover:bg-[#2E2E2E]"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setRouteFocusField('destination');
                setStage('route_search');
              }}
              className="flex-1 bg-[#1E1E1E]/95 backdrop-blur-md border border-white/10 rounded-2xl px-4 py-2.5 shadow-xl text-left hover:bg-[#282828] transition-colors min-w-0"
            >
              <div className="flex items-center gap-2.5 text-sm text-white/90">
                <span className="w-3 h-3 rounded-full border-[3px] border-white shrink-0" />
                <span className="truncate font-medium">{pickup.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1.5 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
                  <span className="font-bold text-white truncate">{destination.name}</span>
                  <span className="text-xs text-white/55 whitespace-nowrap shrink-0 tabular-nums">
                    ~{routeDurationMin} mnt
                  </span>
                </div>
                <Plus className="w-4 h-4 text-white/60 shrink-0" />
              </div>
            </button>
          </div>

          {/* Bottom Fare Bidding Panel */}
          <section
            aria-label="Pilih kendaraan dan tawar tarif"
            className={`fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[376px] z-[660] bg-[#181818] rounded-t-[26px] lg:rounded-[26px] border-t lg:border border-white/12 shadow-[0_-14px_45px_rgba(0,0,0,0.65)] pt-2 pb-3.5 px-3.5 sm:px-4 flex flex-col max-h-[min(560px,68dvh)] lg:max-h-[calc(100dvh-124px)] overflow-hidden transition-all duration-200 ease-out ${
              isDraggingPickupPin ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'
            }`}
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2 shrink-0 lg:hidden" aria-hidden="true" />

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2.5 pr-0.5">
              {/* Both Motor & Mobil visible side-by-side so neither gets hidden or clipped */}
              <div className="grid grid-cols-2 gap-2">
                {VEHICLE_OPTIONS.filter((v) => v.id === 'motor' || v.id === 'mobil').map((v) => {
                  const isSelected = v.id === selectedVehicle;
                  const est = calculateRecommendedFare(
                    v.id,
                    routeDistanceKm || 2.5,
                    0,
                    effectiveTariffTable
                  );
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVehicle(v.id);
                        setCustomFare(null);
                      }}
                      aria-pressed={isSelected}
                      className={`flex items-center gap-2.5 p-2.5 rounded-2xl text-left transition-all active:scale-[0.98] ${
                        isSelected
                          ? 'bg-[#2B1518] border-[1.5px] border-[#E51E2B] shadow-[0_6px_16px_rgba(229,30,43,0.18)]'
                          : 'bg-[#242424] hover:bg-[#2E2E2E] border border-white/12'
                      }`}
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#181818] border border-white/12 flex items-center justify-center shrink-0">
                        <VehicleIcon id={v.id} size={26} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-white leading-tight truncate">
                          {v.name}
                        </div>
                        <div className="text-[11px] font-semibold text-white/75 tabular-nums truncate mt-0.5">
                          {v.capacity} kursi · {v.etaBaseMin} mnt
                        </div>
                        <div className="text-xs font-extrabold text-white tabular-nums truncate mt-0.5">
                          {isSelected ? formatRupiah(currentFare) : `~${formatRupiah(est)}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Vehicle Details + Fare Bidding Stepper (- Rp +) */}
              <div className="rounded-2xl bg-[#242424] border border-white/12 px-3.5 py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-white/80">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Users className="w-3.5 h-3.5 text-[#E51E2B] shrink-0" />
                    <span className="font-bold text-white shrink-0">{activeVehicleObj.name}</span>
                    <span className="text-white/50">·</span>
                    <span className="truncate font-medium text-white/75">
                      {activeVehicleObj.tagline}
                    </span>
                  </div>
                  <span className="font-bold text-white/85 tabular-nums shrink-0">
                    {formatDistance(routeDistanceKm)}
                  </span>
                </div>

                {/* Fare Bidding Stepper (- Rp15.000 +) */}
                <div className="flex items-center justify-between gap-2.5 pt-0.5">
                  <button
                    type="button"
                    aria-label={`Kurangi tarif ${formatRupiah(activeFareBidStep)}`}
                    onClick={() => handleAdjustFare(-activeFareBidStep)}
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#181818] hover:bg-[#2C2C2C] border border-white/20 text-white flex items-center justify-center active:scale-95 transition-all shrink-0 shadow-xs"
                  >
                    <Minus className="w-5 h-5" />
                  </button>

                  <div className="text-center min-w-0 flex-1">
                    <div className="text-2xl sm:text-[26px] font-extrabold text-white tracking-tight tabular-nums leading-none">
                      {formatRupiah(currentFare)}
                    </div>
                    <div className="text-xs font-semibold text-white/85 mt-1 leading-snug">
                      {customFare === null || customFare === recommendedFare
                        ? 'Tarif yang direkomendasikan'
                        : customFare < recommendedFare
                          ? 'Penawaran lebih hemat'
                          : 'Peluang lebih cepat diterima'}
                    </div>
                    <div className="text-[11px] font-semibold text-white/75 mt-0.5 tabular-nums">
                      Langkah tawar: ±{formatRupiah(activeFareBidStep)}
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`Tambah tarif ${formatRupiah(activeFareBidStep)}`}
                    onClick={() => handleAdjustFare(activeFareBidStep)}
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#181818] hover:bg-[#2C2C2C] border border-white/20 text-white flex items-center justify-center active:scale-95 transition-all shrink-0 shadow-xs"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Payment Row + Primary CTA ("Cari driver") — always anchored cleanly below without overlapping */}
            <div className="pt-2.5 mt-2 border-t border-white/12 space-y-2.5 shrink-0 bg-[#181818]">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="w-full flex items-center justify-between gap-3 py-1 hover:opacity-90 transition-opacity"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {paymentMethod === 'qris' ? (
                    <QrisBadge />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center shrink-0">
                      <Banknote className="w-4 h-4" />
                    </span>
                  )}
                  <span className="text-base font-semibold text-white">
                    {paymentMethod === 'qris'
                      ? 'Simulasi Bayar QRIS'
                      : 'Pembayaran tunai langsung ke driver'}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-white/55 shrink-0" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Pilih metode pembayaran"
                  onClick={() => setPaymentModalOpen(true)}
                  className="w-12 h-12 sm:h-[52px] rounded-2xl bg-[#262626] hover:bg-[#323232] border border-white/10 flex items-center justify-center text-[#22C55E] shrink-0 transition-colors"
                >
                  <Banknote className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleCreateOrder()}
                  className="flex-1 min-h-[48px] sm:min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-base sm:text-[17px] shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99] kamoj-keep-white"
                >
                  Cari driver
                </button>

                <button
                  type="button"
                  aria-label="Pengaturan pencarian"
                  onClick={() => setFilterModalOpen(true)}
                  className="w-12 h-12 sm:h-[52px] rounded-2xl bg-[#262626] hover:bg-[#323232] border border-white/10 flex items-center justify-center text-white shrink-0 transition-colors"
                >
                  <SlidersHorizontal className="w-5 h-5" />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ACTIVE TRIP TRACKING CARD */}
      {stage === 'active_trip' && activeOrder && (
        <section
          aria-label="Perjalanan aktif"
          className="fixed inset-x-0 bottom-0 lg:inset-x-auto lg:left-5 lg:bottom-5 lg:w-[376px] z-[700] bg-[#1A1A1A] rounded-t-[26px] lg:rounded-[26px] border-t lg:border border-white/15 shadow-[0_-14px_45px_rgba(0,0,0,0.65)] p-4 sm:p-5 space-y-3.5 animate-slide-up"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF6B74]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {activeOrder.status === 'dalam_perjalanan'
                    ? 'Dalam perjalanan · Rute strip aktif'
                    : 'Driver menuju titik jemput'}
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-white mt-0.5 tabular-nums truncate">
                {activeOrder.status === 'dalam_perjalanan'
                  ? `Menuju ${activeOrder.destination.name}`
                  : 'Tiba jemput ±2 mnt'}
              </h2>
            </div>
            <div className="text-right shrink-0">
              <div className="text-lg font-extrabold text-white tabular-nums">
                {formatRupiah(activeOrder.fareOffered)}
              </div>
              <div className="text-xs font-medium text-white/80">
                {activeOrder.paymentMethod.toUpperCase()}
                {activeOrder.paymentStatus === 'paid_simulasi' ? ' · Lunas (Simulasi)' : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#242424] border border-white/12">
            <div className="w-12 h-12 rounded-full bg-[#E51E2B] flex items-center justify-center font-extrabold text-white shrink-0 kamoj-keep-white">
              {(activeOrder.driverName || 'D').charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                <span className="truncate">{activeOrder.driverName || 'Driver KamOjek'}</span>
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                <span className="tabular-nums font-bold text-white">
                  {(activeOrder.driverRating || 4.9).toFixed(2)}
                </span>
              </div>
              <div className="text-xs font-medium text-white/85 truncate mt-0.5 tabular-nums">
                {activeOrder.driverVehicle || activeOrder.vehicleName} ·{' '}
                {activeOrder.driverPlate || '-'} · {formatDistance(activeOrder.distanceKm)}
              </div>
            </div>
          </div>

          {activeOrder.status === 'menuju_jemput' && (
            <button
              type="button"
              onClick={() => {
                setOrders((prev) =>
                  prev.map((o) =>
                    o.id === activeOrder.id ? { ...o, status: 'dalam_perjalanan' } : o
                  )
                );
                pushToast('Sudah naik · Mulai perjalanan', 'Jejak rute strip putus-putus aktif di peta.');
              }}
              className="w-full min-h-[44px] rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-extrabold text-xs transition-colors kamoj-keep-white"
            >
              Simulasi: Driver Sudah Jemput &amp; Jalan ke Tujuan
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={KAMOJ_SOCIAL_LINKS.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp KamOjek"
              className="min-h-[48px] rounded-2xl bg-[#2A2A2A] hover:bg-[#353535] border border-white/15 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <WhatsAppBrandIcon size={20} />
              <span>Chat Driver</span>
            </a>
            <a
              href="tel:081234567890"
              className="min-h-[48px] rounded-2xl bg-[#2A2A2A] hover:bg-[#353535] border border-white/15 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <PhoneCall className="w-4 h-4 text-[#E51E2B]" />
              <span>Telepon</span>
            </a>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => handleCancelRequest('Dibatalkan penumpang')}
              className="min-h-[50px] rounded-2xl bg-[#3A2020] hover:bg-[#4A2828] border border-[#E51E2B]/30 text-[#FCA5A5] font-bold text-sm transition-colors"
            >
              Batalkan
            </button>
            <button
              type="button"
              onClick={handleCompleteTrip}
              className="min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 transition-colors kamoj-keep-white"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Selesai</span>
            </button>
          </div>
        </section>
      )}

      {/* ROUTE SEARCH MODAL */}
      {stage === 'route_search' && (
        <RouteSearchModal
          pickup={pickup}
          suggestedPlaces={activeRegion?.suggestedPlaces || []}
          activeCityLabel={activeCityLabel}
          hasCityCenter={user.locationEnabled || citySelected}
          initialDestination={destination}
          savedPlaces={savedPlaces}
          focusField={routeFocusField}
          onClose={() => {
            if (returnToFoodRef.current) {
              returnToFoodRef.current = false;
              setStage('food');
              return;
            }
            setStage(selectedVehicle === 'kurir' ? 'courier_map' : 'home');
          }}
          onSelectPickup={(p) => {
            setPickup(p);
            setCitySelected(true);
            const matched = findNearestRegion(p);
            if (matched) {
              setActiveRegionId(matched.id);
              setActiveCityLabel(matched.name);
            }
            if (returnToFoodRef.current) {
              returnToFoodRef.current = false;
              setStage('food');
            }
          }}
          onSelectDestination={handleSelectDestination}
          onToggleSavePlace={handleToggleSavePlace}
          onShowOnMap={() => {
            if (returnToFoodRef.current) {
              returnToFoodRef.current = false;
              setStage('food');
              return;
            }
            setStage(selectedVehicle === 'kurir' ? 'courier_map' : 'home');
          }}
        />
      )}

      {/* KAMOJEK FOOD FLOW */}
      {stage === 'food' && (
        <FoodFlow
          deliveryAddress={pickup}
          activeRegionId={activeRegionId}
          activeCityLabel={activeCityLabel}
          tariffTable={effectiveTariffTable}
          cart={foodCart}
          activeFoodOrder={activeFoodOrder}
          onCartChange={setFoodCart}
          onClose={() => {
            returnToFoodRef.current = false;
            setStage('home');
          }}
          onOpenCityPicker={() => setCityPickerOpen(true)}
          onChangeDeliveryAddress={() => {
            returnToFoodRef.current = true;
            setRouteFocusField('pickup');
            setStage('route_search');
          }}
          onPlaceFoodOrder={handlePlaceFoodOrder}
          onAdvanceFoodOrderStatus={handleAdvanceFoodOrderStatus}
          onCancelFoodOrder={handleCancelFoodOrder}
          onFinishViewingFoodOrder={() => {
            setActiveFoodOrderId(null);
          }}
          onTriggerToast={pushToast}
        />
      )}

      {/* KAMOJEK DESAIN FLOW */}
      {stage === 'desain' && (
        <DesignFlow
          user={user}
          designOrders={designOrders}
          designCatalog={designCatalog}
          designServices={designServices}
          ebookCatalog={ebookCatalog}
          videoCatalog={videoCatalog}
          videoServices={videoServices}
          initialTab={designInitialTab}
          onClose={() => setStage('home')}
          onCreateDesignOrder={handleCreateDesignOrder}
          onAdvanceDesignOrderStatus={handleAdvanceDesignOrderStatus}
          onCancelDesignOrder={handleCancelDesignOrder}
          onRecordDigitalDownload={handleRecordDigitalDownload}
          onTriggerToast={pushToast}
        />
      )}

      {/* ADMIN DASHBOARD (SEPARATE FULL-SCREEN AREA, SIMULATED AUTH) */}
      {stage === 'admin' && (
        <AdminDashboard
          adminLoggedIn={adminLoggedIn}
          adminName={adminName}
          adminAccounts={adminAccounts}
          currentAdminId={activeAdminAccount?.id || currentAdminId}
          theme={theme}
          onToggleTheme={toggleTheme}
          onAdminLogin={(name, accountId) => {
            const matched =
              (accountId && adminAccounts.find((a) => a.id === accountId)) ||
              adminAccounts.find((a) => a.name.toLowerCase() === name.trim().toLowerCase()) ||
              adminAccounts.find((a) => a.isPrimarySuperAdmin) ||
              adminAccounts[0];
            if (matched) {
              setCurrentAdminId(matched.id);
              const nowIso = new Date().toISOString();
              setAdminAccounts((prev) =>
                prev.map((a) =>
                  a.id === matched.id
                    ? { ...a, lastLoginAt: nowIso, name: name.trim() || a.name }
                    : a
                )
              );
              appendAdminAuditLog(
                'akses',
                'Masuk panel Web Admin (Simulasi)',
                `${name.trim() || matched.name} (${matched.role}) masuk ke dashboard.`,
                { name: name.trim() || matched.name, role: matched.role }
              );
            }
            setAdminName(name);
            setAdminLoggedIn(true);
            pushToast(
              isBackendConfigured() ? 'Login Admin berhasil' : 'Masuk Admin (Simulasi)',
              isBackendConfigured()
                ? 'Sesi admin aktif terverifikasi dari backend.'
                : 'Data disimpan lokal di perangkat Anda.'
            );
          }}
          onSelectActiveAdmin={(accountId) => {
            const target = adminAccounts.find((a) => a.id === accountId);
            if (!target || target.status === 'nonaktif') return;
            const nowIso = new Date().toISOString();
            setCurrentAdminId(target.id);
            setAdminName(target.name);
            setAdminAccounts((prev) =>
              prev.map((a) => (a.id === target.id ? { ...a, lastLoginAt: nowIso } : a))
            );
            appendAdminAuditLog(
              'akses',
              'Ganti sesi admin aktif (Simulasi)',
              `Sesi aktif beralih ke ${target.name} (${target.role}).`,
              { name: target.name, role: target.role }
            );
          }}
          onSaveAdminAccount={handleSaveAdminAccount}
          onDeleteAdminAccount={handleDeleteAdminAccount}
          onResetAdminAccess={handleResetAdminAccess}
          auditLogs={adminAuditLogs}
          onLogAdminAction={appendAdminAuditLog}
          onClearAuditLogs={() => setAdminAuditLogs(DEFAULT_ADMIN_AUDIT_LOGS)}
          currentUserProfile={{
            name: user.name,
            phone: user.phone,
            email: user.email,
            city: activeCityLabel,
          }}
          onAdminLogout={() => {
            appendAdminAuditLog(
              'akses',
              'Keluar dari Web Admin',
              `${activeAdminAccount?.name || adminName} mengakhiri sesi admin.`
            );
            setAuthToken(null);
            setAdminLoggedIn(false);
            clearAdminRouteLocation();
            setStage('home');
            pushToast('Keluar dari Admin');
          }}
          onExitToApp={() => {
            clearAdminRouteLocation();
            setStage('home');
          }}
          rideOrders={orders}
          foodOrders={foodOrders}
          designOrders={designOrders}
          onUpdateRideOrderStatus={(id, status: AdminUnifiedOrderStatus) => {
            const mapped: RideOrder['status'] =
              status === 'selesai'
                ? 'selesai'
                : status === 'dibatalkan'
                  ? 'dibatalkan'
                  : status === 'baru'
                    ? 'mencari'
                    : 'dalam_perjalanan';
            const target = orders.find((o) => o.id === id);
            setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: mapped } : o)));
            if (target) {
              const stLabel =
                status === 'selesai'
                  ? 'Selesai'
                  : status === 'dibatalkan'
                    ? 'Dibatalkan'
                    : status === 'baru'
                      ? 'Mencari driver'
                      : 'Dalam perjalanan';
              pushAppNotification(
                `Status ${target.vehicleName} diperbarui`,
                `Pesanan ${id} sekarang: ${stLabel}.`,
                {
                  orderId: id,
                  orderType: 'ride',
                  serviceLabel: target.vehicleName,
                  statusLabel: stLabel,
                  isSample: true,
                }
              );
            }
          }}
          onUpdateFoodOrderStatus={(id, status: AdminUnifiedOrderStatus) => {
            const mapped: FoodOrder['status'] =
              status === 'selesai'
                ? 'selesai'
                : status === 'dibatalkan'
                  ? 'dibatalkan'
                  : status === 'baru'
                    ? 'diterima'
                    : 'disiapkan';
            const target = foodOrders.find((o) => o.id === id);
            setFoodOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: mapped } : o)));
            if (target) {
              const stLabel =
                status === 'selesai'
                  ? 'Selesai'
                  : status === 'dibatalkan'
                    ? 'Dibatalkan'
                    : status === 'baru'
                      ? 'Diterima'
                      : 'Disiapkan';
              pushAppNotification(
                'Status pesanan Food diperbarui',
                `${target.restaurantName} sekarang: ${stLabel}.`,
                {
                  orderId: id,
                  orderType: 'food',
                  serviceLabel: 'Food',
                  statusLabel: stLabel,
                  isSample: true,
                }
              );
            }
          }}
          onUpdateDesignOrderStatus={(id, status: AdminUnifiedOrderStatus) => {
            const mapped: DesignOrder['status'] =
              status === 'selesai'
                ? 'selesai'
                : status === 'dibatalkan'
                  ? 'dibatalkan'
                  : status === 'baru'
                    ? 'menunggu_konfirmasi'
                    : 'diproses';
            const target = designOrders.find((o) => o.id === id);
            setDesignOrders((prev) =>
              prev.map((o) => {
                if (o.id !== id) return o;
                if (
                  mapped === 'selesai' &&
                  isDigitalInstantKind(o.kind) &&
                  (o.buyerEmail || o.digitalDelivery?.recipientEmail) &&
                  o.digitalDelivery?.status !== 'terkirim_simulasi'
                ) {
                  const email = (o.digitalDelivery?.recipientEmail || o.buyerEmail || '').trim();
                  const asset = resolveCatalogDeliveryAsset(o);
                  return {
                    ...o,
                    status: mapped,
                    paymentStatus: 'paid_simulasi',
                    digitalDelivery: buildDeliveredDigitalRecord({
                      kind: o.kind,
                      title: o.title,
                      recipientEmail: email,
                      formats: o.formats,
                      pageCount: o.pageCount,
                      duration: o.duration,
                      ...asset,
                    }),
                  };
                }
                return { ...o, status: mapped };
              })
            );
            if (target) {
              const serviceLabel =
                target.kind === 'jual_ebook'
                  ? 'Jual Ebook'
                  : target.kind === 'jual_video'
                    ? 'Jual Video'
                    : target.kind === 'jasa_video'
                      ? 'Jasa Video'
                      : target.kind === 'jual_desain'
                        ? 'Jual Desain'
                        : 'Jasa Desain';
              const stLabel =
                status === 'selesai'
                  ? 'Selesai'
                  : status === 'dibatalkan'
                    ? 'Dibatalkan'
                    : status === 'baru'
                      ? 'Menunggu konfirmasi'
                      : 'Diproses';
              pushAppNotification(
                `Status ${serviceLabel} diperbarui`,
                `${target.title} sekarang: ${stLabel} (simulasi).`,
                {
                  orderId: id,
                  orderType: 'design',
                  serviceLabel,
                  statusLabel: stLabel,
                  isSample: true,
                }
              );
            }
          }}
          seedOrders={adminSeedOrders}
          onUpdateSeedOrderStatus={(id, status) => {
            setAdminSeedOrders((prev) =>
              prev.map((o) => (o.id === id ? { ...o, status } : o))
            );
          }}
          drivers={adminDrivers}
          onDriversChange={setAdminDrivers}
          reviews={driverReviews}
          onReviewsChange={setDriverReviews}
          designCatalog={designCatalog}
          onDesignCatalogChange={setDesignCatalog}
          designServices={designServices}
          onDesignServicesChange={setDesignServices}
          ebookCatalog={ebookCatalog}
          onEbookCatalogChange={setEbookCatalog}
          videoCatalog={videoCatalog}
          onVideoCatalogChange={setVideoCatalog}
          videoServices={videoServices}
          onVideoServicesChange={setVideoServices}
          defaultTariffs={
            tariffOverrides.default
              ? { ...DEFAULT_INDONESIA_TARIFFS, ...tariffOverrides.default }
              : DEFAULT_INDONESIA_TARIFFS
          }
          foodServiceFee={foodServiceFee}
          fareBidSteps={fareBidSteps}
          appCommissionPercent={appCommissionPercent}
          onSaveDefaultTariffs={(table, fee, steps, commission) => {
            setTariffOverrides((prev) => ({ ...prev, default: table }));
            setFoodServiceFee(fee);
            setFareBidSteps(steps);
            setAppCommissionPercent(commission);
          }}
          onResetDefaultTariffs={() => {
            setTariffOverrides((prev) => {
              const next = { ...prev };
              delete next.default;
              return next;
            });
            setFoodServiceFee(2000);
            setFareBidSteps(DEFAULT_FARE_BID_STEPS);
            setAppCommissionPercent(DEFAULT_APP_COMMISSION_PERCENT);
          }}
          driverApplications={driverApplications}
          onReviewDriverApplication={handleReviewDriverApplication}
          onDeleteDriverApplication={(appId) => {
            setDriverApplications((prev) => prev.filter((a) => a.id !== appId));
            if (activeDriverApplicationId === appId) {
              setActiveDriverApplicationId(null);
            }
          }}
          promos={adminPromos}
          onPromosChange={setAdminPromos}
        />
      )}

      {/* HALAMAN DRIVER SIMULASI TERPISAH (#/driver atau Mode Driver Sidebar) */}
      {stage === 'driver' && (
        <DriverDashboard
          online={driverOnline}
          onToggleOnline={() => {
            unlockNotificationAudio().catch(() => {});
            setDriverOnline((v) => {
              const next = !v;
              pushToast(
                next ? 'Mode Driver: Online' : 'Mode Driver: Offline',
                next
                  ? 'Order simulasi akan masuk otomatis saat Anda Online.'
                  : 'Status driver dimatikan.'
              );
              return next;
            });
          }}
          activeCityLabel={activeCityLabel}
          activeRegion={activeRegion || null}
          drivers={adminDrivers}
          reviews={driverReviews}
          customerRideOrders={orders}
          appCommissionPercent={appCommissionPercent}
          driverApplications={driverApplications}
          activeApplicationId={activeDriverApplicationId}
          theme={theme}
          onToggleTheme={toggleTheme}
          onExitToCustomer={() => {
            clearDriverRouteLocation();
            setStage('home');
          }}
          onNotify={(title, body, opts) => {
            pushAppNotification(title, body, {
              orderId: opts?.orderId,
              orderType: 'ride',
              serviceLabel: opts?.serviceLabel || 'Mode Driver',
              statusLabel: opts?.statusLabel || 'Simulasi',
              isSample: true,
            });
          }}
          onAcceptCustomerOrder={(orderId, driver) => {
            const target = orders.find((o) => o.id === orderId);
            setOrders((prev) =>
              prev.map((o) =>
                o.id === orderId
                  ? {
                      ...o,
                      status: 'menuju_jemput',
                      driverName: driver.name,
                      driverVehicle: driver.vehicle,
                      driverPlate: driver.plate,
                      driverRating: driver.ratingOverride ?? driver.rating,
                    }
                  : o
              )
            );
            pushAppNotification(
              'Order customer diterima (Simulasi Driver)',
              `${driver.name} (${driver.plate}) menuju titik jemput.`,
              {
                orderId,
                orderType: 'ride',
                serviceLabel: target?.vehicleName || 'Motor',
                statusLabel: 'Menuju jemput',
                isSample: true,
              }
            );
          }}
          onCompleteCustomerOrder={(orderId) => {
            const target = orders.find((o) => o.id === orderId);
            setOrders((prev) =>
              prev.map((o) => (o.id === orderId ? { ...o, status: 'selesai' } : o))
            );
            pushAppNotification(
              'Trip selesai (Simulasi Driver)',
              'Pendapatan & ulasan simulasi diperbarui.',
              {
                orderId,
                orderType: 'ride',
                serviceLabel: target?.vehicleName || 'Motor',
                statusLabel: 'Selesai',
                isSample: true,
              }
            );
          }}
          onAddSimulatedReview={(rev) => {
            setDriverReviews((prev) => [rev, ...prev]);
          }}
          onUpdateDriverStatus={(driverId, status) => {
            setAdminDrivers((prev) =>
              prev.map((d) => (d.id === driverId ? { ...d, status } : d))
            );
          }}
        />
      )}

      {/* COURIER DETAILS SHEET */}
      {stage === 'courier_details' && (
        <CourierDetailsSheet
          pickup={pickup}
          destination={destination}
          senderDefaultPhone={user.phone}
          estimatedFare={calculateRecommendedFare(
            'kurir',
            routeDistanceKm || 3,
            0,
            effectiveTariffTable
          )}
          initialDetails={courierDetails}
          onBack={() => setStage('courier_map')}
          onPickDestination={() => {
            setRouteFocusField('destination');
            setStage('route_search');
          }}
          onSubmitOrder={(details) => {
            setCourierDetails(details);
            handleCreateOrder(details);
          }}
        />
      )}

      {/* DRIVER BIDS SHEET */}
      {stage === 'driver_bids' && (
        <DriverBidsSheet
          offers={driverOffers}
          fareOffered={currentFare}
          distanceKm={routeDistanceKm || undefined}
          activeCityLabel={activeCityLabel}
          pickup={activeOrder?.pickup || pickup}
          destination={activeOrder?.destination || destination}
          vehicleName={activeOrder?.vehicleName || activeVehicleObj.name}
          paymentMethod={activeOrder?.paymentMethod ?? paymentMethod}
          paymentStatus={activeOrder?.paymentStatus}
          soundEnabled={notificationSoundEnabled}
          vibrateEnabled={notificationVibrateEnabled}
          audioStatus={notificationAudioStatus}
          onUnlockAudio={() => {
            unlockNotificationAudio().catch(() => {});
          }}
          onActiveOffersCountChange={setActiveOfferCount}
          onAcceptOffer={handleAcceptOffer}
          onDeclineOffer={handleDeclineOffer}
          onCancelRequest={handleCancelRequest}
        />
      )}

      {/* PAYMENT METHOD MODAL */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-[1050] bg-black/65 backdrop-blur-xs flex items-end lg:items-center justify-center animate-fade-in">
          <div className="w-full max-w-[420px] bg-[#1E1E1E] rounded-t-3xl lg:rounded-3xl p-5 border-t lg:border border-white/10 space-y-3 animate-slide-up">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-extrabold text-white">Metode pembayaran</h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setPaymentModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#2D2D2D] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('qris');
                setPaymentModalOpen(false);
              }}
              className={`w-full p-4 rounded-2xl border-2 flex items-center gap-3 text-left transition-colors ${
                paymentMethod === 'qris'
                  ? 'bg-[#2E1417] border-[#E51E2B]'
                  : 'bg-[#262626] border-transparent hover:bg-[#2F2F2F]'
              }`}
            >
              <QrisBadge />
              <div className="flex-1">
                <div className="text-sm font-bold text-white">Simulasi Bayar QRIS</div>
                <div className="text-xs text-white/60">Simulasi QRIS — bukan pembayaran nyata</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('tunai');
                setPaymentModalOpen(false);
              }}
              className={`w-full p-4 rounded-2xl border-2 flex items-center gap-3 text-left transition-colors ${
                paymentMethod === 'tunai'
                  ? 'bg-[#2E1417] border-[#E51E2B]'
                  : 'bg-[#262626] border-transparent hover:bg-[#2F2F2F]'
              }`}
            >
              <span className="w-8 h-8 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center shrink-0">
                <Banknote className="w-4 h-4" />
              </span>
              <div className="flex-1">
                <div className="text-sm font-bold text-white">Tunai</div>
                <div className="text-xs text-white/60">Bayar langsung ke driver saat tiba</div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* FILTER / OPTIONS MODAL */}
      {filterModalOpen && (
        <div className="fixed inset-0 z-[1050] bg-black/65 backdrop-blur-xs flex items-end lg:items-center justify-center animate-fade-in">
          <div className="w-full max-w-[420px] bg-[#1E1E1E] rounded-t-3xl lg:rounded-3xl p-5 border-t lg:border border-white/10 space-y-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white">Preferensi perjalanan</h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setFilterModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#2D2D2D] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#262626] cursor-pointer">
              <div>
                <div className="text-sm font-bold text-white">Terima otomatis tawaran terdekat</div>
                <div className="text-xs text-white/55">Jika tarif sesuai penawaran Anda</div>
              </div>
              <input
                type="checkbox"
                checked={autoAcceptNearest}
                onChange={(e) => setAutoAcceptNearest(e.target.checked)}
                className="w-5 h-5 accent-[#E51E2B]"
              />
            </label>
            <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#262626] cursor-pointer">
              <div>
                <div className="text-sm font-bold text-white">Perjalanan tenang</div>
                <div className="text-xs text-white/55">Beri tahu driver agar mengurangi obrolan</div>
              </div>
              <input
                type="checkbox"
                checked={quietRide}
                onChange={(e) => setQuietRide(e.target.checked)}
                className="w-5 h-5 accent-[#E51E2B]"
              />
            </label>
            <button
              type="button"
              onClick={() => setFilterModalOpen(false)}
              className="w-full min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm"
            >
              Simpan preferensi
            </button>
          </div>
        </div>
      )}

      {/* SIDEBAR DRAWER */}
      <SidebarDrawer
        open={sidebarOpen}
        user={user}
        unreadCount={unreadCount}
        driverOnline={driverOnline}
        activeCityLabel={activeCityLabel}
        theme={theme}
        onToggleTheme={toggleTheme}
        onClose={() => setSidebarOpen(false)}
        onGoHome={() => {
          setSelectedVehicle('motor');
          setStage('home');
        }}
        onOpenCourier={() => {
          setSelectedVehicle('kurir');
          setStage('courier_map');
        }}
        onOpenFood={() => setStage('food')}
        onOpenDesign={() => handleOpenDesign('jual')}
        onOpenCityPicker={() => setCityPickerOpen(true)}
        onOpenPage={(p) => {
          if (p === 'tarif') return;
          setSecondaryPage(p);
        }}
        onOpenDriverMode={() => {
          unlockNotificationAudio().catch(() => {});
          setSecondaryPage(null);
          setSidebarOpen(false);
          setDriverModeHubOpen(true);
        }}
        onLogout={handleUserLogout}
      />

      {/* SECONDARY PAGES (Tarif & wilayah disembunyikan dari APK user — hanya Admin Web) */}
      {secondaryPage && secondaryPage !== 'tarif' && (
        <SecondaryViews
          page={secondaryPage}
          user={user}
          orders={orders}
          foodOrders={foodOrders}
          designOrders={designOrders}
          savedPlaces={savedPlaces}
          notifications={notifications}
          driverOnline={driverOnline}
          activeRegionId={activeRegionId}
          activeCityLabel={activeCityLabel}
          tariffOverrides={tariffOverrides}
          onClose={() => setSecondaryPage(null)}
          onRemoveSavedPlace={(id) =>
            setSavedPlaces((prev) => prev.filter((p) => p.id !== id))
          }
          onPickSavedPlace={(place) => handleSelectDestination(place)}
          onMarkNotificationsRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onMarkSingleNotificationRead={(id) =>
            setNotifications((prev) =>
              prev.map((n) => (n.id === id ? { ...n, read: true } : n))
            )
          }
          onDeleteNotification={(id) =>
            setNotifications((prev) => prev.filter((n) => n.id !== id))
          }
          onClearAllNotifications={() => {
            setNotifications([]);
            pushToast('Semua notifikasi dihapus');
          }}
          onOpenNotificationOrder={handleOpenNotificationOrder}
          notificationPermission={notificationPermission}
          notificationAudioStatus={notificationAudioStatus}
          notificationSoundEnabled={notificationSoundEnabled}
          notificationVibrateEnabled={notificationVibrateEnabled}
          onToggleNotificationSound={() => {
            const next = !notificationSoundEnabled;
            setNotificationSoundEnabled(next);
            if (next) {
              unlockNotificationAudio()
                .then(() => playNotificationChime())
                .catch(() => {});
              pushToast('Suara notifikasi aktif', 'Nada ding-dong KamOjek siap berbunyi saat ada order.');
            } else {
              pushToast('Suara notifikasi dimatikan');
            }
          }}
          onToggleNotificationVibrate={() => {
            const next = !notificationVibrateEnabled;
            setNotificationVibrateEnabled(next);
            if (next) {
              triggerNotificationVibration().catch(() => {});
              pushToast('Getar notifikasi aktif');
            } else {
              pushToast('Getar notifikasi dimatikan');
            }
          }}
          onRequestNotificationPermission={() => {
            handleRequestNotificationPermission().catch(() => {});
          }}
          onTestNotification={handleTestNotification}
          onUpdateUser={(updates) => setUser((prev) => ({ ...prev, ...updates }))}
          onSaveTariffOverride={(regionKey, table) => {
            setTariffOverrides((prev) => ({ ...prev, [regionKey]: table }));
          }}
          onResetTariffOverride={(regionKey) => {
            setTariffOverrides((prev) => {
              const next = { ...prev };
              delete next[regionKey];
              return next;
            });
          }}
          onOpenCityPicker={() => setCityPickerOpen(true)}
          onResetOnboarding={() => {
            setSecondaryPage(null);
            setOnboardingStep('welcome');
            setShowOnboarding(true);
          }}
          onSwitchAccount={() => {
            setSecondaryPage(null);
            setForceSwitchAccountForm(true);
            setSessionGateOpen(true);
          }}
          fingerprintLockEnabled={fingerprintLockEnabled}
          onToggleFingerprintLock={() => {
            const isNativeBio = isNativeBiometricPlatform();
            setFingerprintLockEnabled((prev) => {
              const next = !prev;
              pushToast(
                next
                  ? isNativeBio
                    ? 'Kunci Biometrik Perangkat aktif'
                    : 'Kunci Sidik Jari (Simulasi) aktif'
                  : isNativeBio
                    ? 'Kunci Biometrik Perangkat nonaktif'
                    : 'Kunci Sidik Jari (Simulasi) nonaktif',
                next
                  ? isNativeBio
                    ? 'Akan meminta sidik jari / wajah / PIN / pola saat aplikasi dibuka kembali.'
                    : 'Akan meminta scan sidik jari simulasi / sandi cadangan saat dibuka kembali.'
                  : 'Aplikasi langsung masuk otomatis tanpa layar kunci.'
              );
              return next;
            });
          }}
          onTestFingerprintLock={() => {
            setSecondaryPage(null);
            setFingerprintLockOpen(true);
          }}
          onToggleDriverOnline={() => {
            setDriverOnline((v) => {
              const next = !v;
              pushToast(next ? 'Mode pengemudi aktif' : 'Mode pengemudi offline');
              return next;
            });
          }}
          onDriverAcceptOrder={(orderId) => {
            const target = orders.find((o) => o.id === orderId);
            setOrders((prev) =>
              prev.map((o) =>
                o.id === orderId
                  ? { ...o, status: 'menuju_jemput', driverName: user.name || 'Anda' }
                  : o
              )
            );
            pushAppNotification(
              'Order diambil driver',
              'Segera menuju titik penjemputan.',
              {
                orderId,
                orderType: 'ride',
                serviceLabel: target?.vehicleName || 'Motor',
                statusLabel: 'Menuju jemput',
                isSample: true,
              }
            );
          }}
          onDriverCompleteOrder={(orderId) => {
            const target = orders.find((o) => o.id === orderId);
            setOrders((prev) =>
              prev.map((o) => (o.id === orderId ? { ...o, status: 'selesai' } : o))
            );
            pushAppNotification(
              'Order selesai',
              'Terima kasih sudah melayani penumpang KamOjek.',
              {
                orderId,
                orderType: 'ride',
                serviceLabel: target?.vehicleName || 'Motor',
                statusLabel: 'Selesai',
                isSample: true,
              }
            );
          }}
          onRateRideOrder={(order) => {
            setSecondaryPage(null);
            setRatingTargetOrder(order);
          }}
          onStartIntercity={handleStartIntercity}
          onTriggerToast={(msg) => pushToast(msg)}
        />
      )}

      {/* SIMULASI BAYAR QRIS (MOTOR / MOBIL / KURIR) */}
      <QrisPaymentModal
        open={Boolean(pendingRideQris)}
        title={
          selectedVehicle === 'kurir'
            ? 'KamOjek Kurir'
            : selectedVehicle === 'mobil'
              ? 'KamOjek Mobil'
              : 'KamOjek Motor'
        }
        subtitle={
          destination
            ? `${pickup.name} → ${destination.name}`
            : `Layanan ${activeVehicleObj.name}`
        }
        amount={pendingRideQris?.fare || currentFare}
        referenceCode={pendingRideQris?.refCode || 'KMO-SIM'}
        allowSwitchToCash
        cashButtonLabel="Ganti ke Tunai"
        onConfirmPaid={() => {
          const pending = pendingRideQris;
          setPendingRideQris(null);
          if (pending) {
            handleCreateOrder(pending.courier, { method: 'qris', status: 'paid_simulasi' });
          }
        }}
        onSwitchToCash={() => {
          const pending = pendingRideQris;
          setPendingRideQris(null);
          setPaymentMethod('tunai');
          if (pending) {
            handleCreateOrder(pending.courier, { method: 'tunai', status: 'unpaid' });
          }
        }}
        onCancel={() => setPendingRideQris(null)}
      />

      {/* RATING & ULASAN SETELAH SELESAI (MOTOR / MOBIL / KURIR) */}
      <RideRatingModal
        order={ratingTargetOrder}
        onSubmit={handleSubmitRideRating}
        onClose={() => setRatingTargetOrder(null)}
      />

      {/* MANUAL CITY / REGION PICKER MODAL */}
      {cityPickerOpen && stage !== 'admin' && stage !== 'driver' && (
        <CityPickerModal
          activeRegionId={activeRegionId}
          activeCityLabel={activeCityLabel}
          autoLocationEnabled={autoLocationEnabled}
          autoLocationBusy={autoLocationBusy}
          autoLocationError={autoLocationError}
          onClose={() => setCityPickerOpen(false)}
          onToggleAutoLocation={() => handleToggleAutoLocation(true)}
          onSelectPreset={handleSelectPresetRegion}
          onSelectCustomCity={handleSelectCustomCity}
        />
      )}

      {/* SESSION GATE SCREEN (hanya muncul bila belum pernah masuk / data dihapus / ganti akun) */}
      {sessionGateOpen && stage !== 'admin' && stage !== 'driver' && !showOnboarding && (
        <SessionGateScreen
          open={sessionGateOpen}
          justLoggedOut={justLoggedOut}
          rememberedUser={rememberedUser}
          rememberEnabled={rememberEnabled}
          forceLoginForm={forceSwitchAccountForm}
          onCancel={
            forceSwitchAccountForm
              ? () => {
                  setForceSwitchAccountForm(false);
                  setSessionGateOpen(false);
                }
              : undefined
          }
          onToggleRemember={setRememberEnabled}
          onQuickLogin={(account) => {
            handleUserLogin({
              name: account.name,
              email: account.email || 'user@kamojek.id',
              phone: account.phone,
              remember: true,
            });
          }}
          onForgetRemembered={() => {
            setRememberedUser(null);
            saveStorage(STORAGE_KEYS.rememberedUser, null);
          }}
          onManualLogin={(info) => handleUserLogin(info)}
          onOpenOnboarding={() => {
            setForceSwitchAccountForm(false);
            setSessionGateOpen(false);
            setOnboardingStep('welcome');
            setShowOnboarding(true);
          }}
        />
      )}

      {/* PILIHAN AWAL AKTIFKAN KUNCI SIDIK JARI / SANDI (SIMULASI) — HANYA PERTAMA MASUK, BISA LEWATI */}
      {fingerprintSetupPromptOpen &&
        !sessionGateOpen &&
        !showOnboarding &&
        stage !== 'admin' &&
        stage !== 'driver' && (
          <FingerprintSetupPromptModal
            open={fingerprintSetupPromptOpen}
            userName={user.name || rememberedUser?.name}
            onEnable={() => {
              setFingerprintLockEnabled(true);
              setFingerprintSetupPromptSeen(true);
              saveStorage(STORAGE_KEYS.fingerprintLockEnabled, true);
              saveStorage(STORAGE_KEYS.fingerprintSetupPromptSeen, true);
              setFingerprintSetupPromptOpen(false);
              pushToast(
                'Kunci Sidik Jari (Simulasi) aktif',
                'Saat aplikasi dibuka kembali akan meminta scan simulasi atau sandi cadangan.'
              );
            }}
            onSkip={() => {
              setFingerprintLockEnabled(false);
              setFingerprintSetupPromptSeen(true);
              saveStorage(STORAGE_KEYS.fingerprintLockEnabled, false);
              saveStorage(STORAGE_KEYS.fingerprintSetupPromptSeen, true);
              setFingerprintSetupPromptOpen(false);
              pushToast(
                'Dilewati — tanpa kunci',
                'Buka aplikasi lagi langsung masuk otomatis tanpa login atau sidik jari.'
              );
            }}
          />
        )}

      {/* LAYAR KUNCI SIDIK JARI (SIMULASI) */}
      {fingerprintLockOpen &&
        !sessionGateOpen &&
        !showOnboarding &&
        stage !== 'admin' &&
        stage !== 'driver' && (
          <FingerprintLockModal
            open={fingerprintLockOpen}
            userName={user.name || rememberedUser?.name}
            userEmail={user.email || rememberedUser?.email}
            onUnlock={() => {
              setFingerprintLockOpen(false);
              pushToast(
                isNativeBiometricPlatform() ? 'Berhasil dibuka' : 'Berhasil dibuka (Simulasi)',
                'Selamat datang kembali di KamOjek.'
              );
            }}
          />
        )}

      {/* ONBOARDING & AUTH OVERLAY */}
      {showOnboarding && stage !== 'admin' && stage !== 'driver' && (
        <OnboardingFlow
          initialStep={onboardingStep}
          user={user}
          onComplete={handleOnboardingComplete}
          onPasskeyChoice={(enabled) => {
            setFingerprintLockEnabled(enabled);
            setFingerprintSetupPromptSeen(true);
            saveStorage(STORAGE_KEYS.fingerprintLockEnabled, enabled);
            saveStorage(STORAGE_KEYS.fingerprintSetupPromptSeen, true);
          }}
          onOpenSupport={() => {
            setShowOnboarding(false);
            setSecondaryPage('dukungan');
          }}
        />
      )}

      {/* FORM DAFTAR JADI DRIVER TERPISAH (WEB ONLY #/daftar-driver — TIDAK TAMPIL DI APK USER) */}
      {!isNativeAndroidOrIos() && driverRegModalOpen && (
        <DriverRegistrationModal
          open={driverRegModalOpen}
          onClose={() => {
            setDriverRegModalOpen(false);
            if (typeof window !== 'undefined' && window.location.hash.toLowerCase().startsWith('#/daftar-driver')) {
              window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
            }
          }}
          activeCityLabel={activeCityLabel}
          userDefaults={{
            name: user.name,
            email: user.email,
            phone: user.phone,
          }}
          applications={driverApplications}
          activeApplicationId={activeDriverApplicationId}
          onSubmitApplication={handleSubmitDriverApplication}
        />
      )}

      {driverModeHubOpen && (
        <DriverModeHubModal
          open={driverModeHubOpen}
          onClose={() => setDriverModeHubOpen(false)}
          onOpenLogin={() => {
            setDriverModeHubOpen(false);
            setStage('driver');
          }}
          onExitToCustomer={() => {
            setDriverModeHubOpen(false);
            setStage('home');
          }}
          activeCityLabel={activeCityLabel}
          userDefaults={{
            name: user.name,
            email: user.email,
            phone: user.phone,
          }}
          onSubmitApplication={handleSubmitDriverApplication}
        />
      )}

      {/* KONFIRMASI KELUAR APK (HANYA SAAT TOMBOL KEMBALI DITEKAN DI BERANDA UTAMA) */}
      {exitConfirmOpen && (
        <div
          className="fixed inset-0 z-[1400] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kamoj-back-exit-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setExitConfirmOpen(false);
            }
          }}
        >
          <div className="w-full max-w-[340px] rounded-3xl bg-[#1E1E1E] border border-white/12 p-5 shadow-2xl space-y-4">
            <div className="space-y-1.5">
              <h3 id="kamoj-back-exit-title" className="text-base font-extrabold text-white">
                Keluar dari KamOjek?
              </h3>
              <p className="text-xs text-white/70 leading-relaxed">
                Akun Anda tetap tersimpan di perangkat dan akan langsung masuk otomatis saat aplikasi dibuka kembali.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="min-h-[44px] rounded-2xl bg-[#2C2C2C] hover:bg-[#383838] text-white font-bold text-sm transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  handleUserLogout();
                }}
                className="min-h-[44px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm transition-colors kamoj-keep-white"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
