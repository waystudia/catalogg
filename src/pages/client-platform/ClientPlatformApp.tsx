import { ClientAccountDetailsPage } from './ClientAccountDetailsPage';
import { compactStreetAddress, resolveDeliveryPoint } from '../../shared/resolveDeliveryPoint';
import { useOrderIntake } from '../../shared/api/useOrderIntake';
import { isOrderIntakePausedError, orderIntakePausedMessage } from '../../shared/orderIntake';
import { useDeliveryHousePoint } from '../../features/client-platform/useDeliveryHousePoint';
import { DeliveryAddressInput, readCatalogDeliveryAddress } from '../../features/client-platform/DeliveryAddressInput';
import { searchGarAddresses, type GarAddressSuggestion } from '../../features/client-platform/garAddressSearch';
import { getMyPartnerDemo } from '../../shared/api/partnerDemoApi';
import { PlaceInput } from '../../shared/PlaceInput';
import { useCartSheetDrag } from '../../features/checkout/useCartSheetDrag';
import { resolveDeliveryPricing } from '../../shared/deliveryPricing';
import { SafeImage } from '../../shared/SafeImage';
import { getNavigationScope } from '../../shared/navigationScope';
import { useExactBack, useEntrySnapshotState, useHistoryViewState, useBackAction } from '../../shared/ExactBackNavigation';
import { getOrderPlaceName } from '../../features/order/orderDetailPresentation';
import { serviceAreas } from '../../features/client-platform/serviceAreas';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { legalDocuments } from '../../shared/legalDocuments';
import {
  ArrowLeft,
  Flame,
  Tag,
  ArrowRight,
  Banknote,
  Bell,
  Bike,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Clock,
  ExternalLink,
  Heart,
  Home,
  LocateFixed,
  LogOut,
  MapPin,
  MessageCircle,
  Minus,
  PackageCheck,
  Phone,
  Plus,
  QrCode,
  ReceiptText,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  ShoppingCart,
  Star,
  Store,
  Truck,
  UserRoundCheck,
  X
} from 'lucide-react';
import type { CSSProperties, FormEvent } from 'react';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { buildOrderAfterClientPaymentNotice, buildRestaurantPublicPath, buildSupportWhatsappUrl, buildYandexMapsUrl, calculateCartSummary, filterRestaurantsWithCityFallback, getDeliveryProviderLabel, mergeClientOrderRealtimePatch, requireSavedRestaurantOrderId, resolveCheckoutSettlement, resolveClientOrderRealtimeStatus, selectClientOrderForStatus } from '../../features/client-platform/clientPlatformLogic';
import { fallbackPaymentSettings } from '../../features/client-platform/mockData';
import {
  CLIENT_ORDER_CONSENT_VERSION,
  selectCheckoutDraft,
  selectRestaurantCart,
  useClientPlatformStore
} from '../../features/client-platform/store';
import { selectCartCount, selectCartTotal, useCartStore } from '../../features/stores';
import type {
  ClientAddress,
  ClientCartLine,
  ClientCheckoutDraft,
  ClientDeliveryProvider,
  ClientDish,
  ClientOrderStatus,
  ClientOrderType,
  ClientPaymentMethod,
  ClientPlatformCategory,
  ClientPlatformSnapshot,
  ClientRestaurant,
  PlatformBanner
} from '../../features/client-platform/types';
import { getPhotoQualityFilter } from '../../shared/photoQuality';
import { getBusinessTerms } from '../../shared/businessTerminology';
import { getBusinessCategoryBySlug, selectBusinessesForDiscovery } from '../../features/client-platform/businessCategories';
import { ClientMarketplaceCategories } from './ClientMarketplaceCategories';
import { HomeActiveOrderCard } from './HomeActiveOrderCard';
import {
  createClientPlatformOrder,
  confirmClientOrderReceipt,
  getClientPlatformSnapshot,
  getClientPlatformProductImages,
  mergeClientPlatformProductImages,
  saveClientReview,
  subscribeClientOrderRealtime,
  subscribeClientPlatformSnapshotRealtime
} from '../../shared/api/clientPlatformApi';
import {
  buildClientAuthPath, getStoredClientSessionToken,
  hasStoredClientSession,
  logoutClientAccount,
  registerClientAccount,
  restoreClientAccountSession,
} from '../../shared/api/clientAccountApi';
import type { ClientAccountSession } from '../../shared/api/clientAccountApi';
import { getClientOrderConversation, sendClientOrderConversation, type OrderConversationMessage } from '../../shared/api/deliveryChatApi';
import { DeliveryMapPicker } from '../../shared/DeliveryMapPicker';
import type { DeliveryLocationSearchResult } from '../../shared/deliveryGeocoder';
import { submitSettlementRequest } from '../../shared/api/settlementsApi';
import { signOutPlatformAdmin } from '../../shared/api/platformAdminApi';
import { createRestaurantOrderIdempotencyKey } from '../../shared/api/restaurantOrderPayload';
import { getPromoAutoAdvanceDelay, getPromoLoopResetIndex } from '../../features/client-platform/promoCarousel';
import { getMarketplacePage, selectMarketplaceFeed, type MarketplaceBusinessFilter } from '../../features/client-platform/marketplaceFeed';
import {
  chooseMoreAccuratePosition,
  DELIVERY_GEOLOCATION_OPTIONS,
  DELIVERY_LOCATION_TIMEOUT_MS,
  DELIVERY_TARGET_ACCURACY_M,
  deliveryPositionIsAccurateEnough,
  getDeliveryGeolocationErrorMessage,
  getDeliveryLowAccuracyMessage,
  deliveryGeolocationTimeoutMessage,
  normalizeDeliveryCoordinates,
  type DeliveryCoordinates
} from '../../shared/deliveryLocation';
import { clearPwaResumePath, rememberPwaResumePath } from '../../shared/pwaSession';
import { resolveUnifiedLogin } from '../../shared/api/loginRedirectApi';
import {
  installGuideDismissedUntilKey,
  resolveInstallGuideDevice,
  shouldShowInstallGuide,
  type InstallDevice
} from '../../shared/pwaInstall';
import { MarketplaceBottomNavigation, MarketplaceFeedSkeleton, MarketplaceProductGrid } from './ClientMarketplaceHome';
import './client-platform.css';

const clientPlatformQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: 'always'
    }
  }
});

const emptyClientPlatformSnapshot: ClientPlatformSnapshot = {
  cities: [],
  categories: [],
  restaurants: [],
  reviews: [],
  restaurantCategories: [],
  dishes: [],
  paymentSettings: [],
  banners: [],
  contentPages: [],
  supportWhatsapp: '',
  supportPhone: '',
  supportEmail: '',
  supportTelegram: '',
  supportHours: '',
  supportHint: ''
};
const formatPrice = (value: number) => `${new Intl.NumberFormat('ru-RU').format(value)} ₽`;

const formatReviewCount = (count: number) => {
  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) return `${count} отзывов`;
  if (lastDigit === 1) return `${count} отзыв`;
  if (lastDigit >= 2 && lastDigit <= 4) return `${count} отзыва`;
  return `${count} отзывов`;
};

const orderTypeLabels: Record<ClientOrderType, string> = {
  dine_in: 'В зале',
  pickup: 'На вынос',
  delivery: 'Доставка'
};

const paymentMethodLabels: Record<ClientPaymentMethod, string> = {
  qr: 'QR-код',
  bank_transfer: 'Банковский перевод',
  cash: 'Наличными'
};

const statusLabels: Record<ClientOrderStatus, string> = {
  new: 'Ожидает принятия',
  waiting_payment_confirmation: 'Ожидает подтверждения оплаты',
  payment_confirmed: 'Оплата подтверждена',
  accepted: 'Принят',
  cooking: 'Готовится',
  ready: 'Готов',
  waiting_driver: 'Ожидает курьера',
  assigned_driver: 'Курьер назначен',
  picked_up: 'Заказ забран',
  on_the_way: 'В пути',
  completed: 'Доставлен',
  canceled: 'Отменён'
};

const providerIcons: Record<ClientDeliveryProvider, typeof Truck> = {
  restaurant: Store,
  platform: Bike,
  pickup: PackageCheck,
  dine_in: Home
};

const restaurantCssVars = (restaurant: ClientRestaurant) =>
  ({
    '--restaurant-accent': restaurant.theme.accentColor,
    '--restaurant-bg': restaurant.theme.backgroundColor,
    '--restaurant-button': restaurant.theme.buttonColor,
    '--restaurant-button-text': restaurant.theme.buttonTextColor,
    '--restaurant-card': restaurant.theme.cardColor,
    '--restaurant-text': restaurant.theme.textColor,
    '--restaurant-muted': restaurant.theme.mutedTextColor
  }) as CSSProperties;

const getRestaurantDishes = (snapshot: ClientPlatformSnapshot, slug: string) =>
  snapshot.dishes.filter((dish) => dish.restaurantSlug === slug);

const getRestaurantCategories = (snapshot: ClientPlatformSnapshot, slug: string) =>
  snapshot.restaurantCategories
    .filter((category) => category.restaurantSlug === slug)
    .sort((left, right) => left.sortOrder - right.sortOrder);

const getPaymentSettings = (snapshot: ClientPlatformSnapshot, restaurantSlug: string) =>
  snapshot.paymentSettings.find((settings) => settings.restaurantSlug === restaurantSlug) ?? {
    ...fallbackPaymentSettings,
    restaurantSlug
  };

const getRestaurantBySlug = (snapshot: ClientPlatformSnapshot, slug?: string) =>
  snapshot.restaurants.find((restaurant) => restaurant.slug === slug);

const getCityIdFromSearch = (snapshot: ClientPlatformSnapshot, citySlug: string | null) =>
  snapshot.cities.find((city) => city.slug === citySlug || city.id === citySlug)?.id;

const getPromoDetailPath = (banner: PlatformBanner) => `/promo/${encodeURIComponent(banner.id)}`;

const isVideoMediaUrl = (url: string) => /\.(mp4|webm|ogg|mov)(?:[?#].*)?$/i.test(url.trim());

const getDeliveryPricing = (restaurant: ClientRestaurant, draft: ClientCheckoutDraft, summary: { subtotal: number }) =>
  resolveDeliveryPricing({ isDelivery: draft.orderType === 'delivery', subtotal: summary.subtotal, freeDeliveryFrom: restaurant.freeDeliveryFrom, deliveryPricingMode: restaurant.deliveryPricingMode });


function usePlatformData() {
  const snapshotQuery = useQuery({
    queryKey: ['client-platform'],
    queryFn: getClientPlatformSnapshot,
    staleTime: 60_000,
    placeholderData: (previous) => previous
  });
  const productIds = snapshotQuery.data?.dishes.map((dish) => dish.id) ?? [];
  const imagesQuery = useQuery({
    queryKey: ['client-platform-product-images', productIds],
    queryFn: () => getClientPlatformProductImages(productIds),
    enabled: productIds.length > 0,
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous
  });

  return {
    ...snapshotQuery,
    data: snapshotQuery.data && imagesQuery.data
      ? mergeClientPlatformProductImages(snapshotQuery.data, imagesQuery.data)
      : snapshotQuery.data
  };
}

export function ClientPlatformApp() {
  return (
    <QueryClientProvider client={clientPlatformQueryClient}>
      <PwaInstallGuide />
      <ClientPlatformContent />
    </QueryClientProvider>
  );
}

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const installSlides: Record<Exclude<InstallDevice, null>, Array<{ image: string; title: string; text: string }>> = {
  ios: [
    {
      image: 'ios-share.jpg',
      title: 'Нажмите «Поделиться»',
      text: 'В Safari нажмите кнопку со стрелкой вверх в нижней панели.'
    },
    {
      image: 'ios-home.jpg',
      title: 'Выберите «На экран Домой»',
      text: 'Прокрутите меню и нажмите выделенный пункт.'
    },
    {
      image: 'ios-add.jpg',
      title: 'Нажмите «Добавить»',
      text: 'Значок WayYaam появится на экране телефона.'
    }
  ],
  android: [
    {
      image: 'android-menu.jpg',
      title: 'Откройте меню Chrome',
      text: 'Нажмите три точки в правом верхнем углу.'
    },
    {
      image: 'android-install.jpg',
      title: 'Нажмите «Установить приложение»',
      text: 'WayYaam появится среди приложений и на главном экране.'
    }
  ]
};

function PwaInstallGuide() {
  const [device, setDevice] = useState<InstallDevice>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const nextDevice = resolveInstallGuideDevice({
      userAgent: window.navigator.userAgent,
      platform: window.navigator.platform,
      maxTouchPoints: window.navigator.maxTouchPoints,
      viewportWidth: window.innerWidth
    });
    const navigatorStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    const installed = window.matchMedia('(display-mode: standalone)').matches || navigatorStandalone;
    const dismissedUntil = Number(window.localStorage.getItem(installGuideDismissedUntilKey) ?? 0);
    setDevice(nextDevice);
    setIsOpen(shouldShowInstallGuide({ device: nextDevice, installed, dismissedUntil, now: Date.now() }));

    const captureInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const finishInstall = () => {
      window.localStorage.setItem(installGuideDismissedUntilKey, String(Number.MAX_SAFE_INTEGER));
      setIsOpen(false);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', captureInstallPrompt);
    window.addEventListener('appinstalled', finishInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', captureInstallPrompt);
      window.removeEventListener('appinstalled', finishInstall);
    };
  }, []);

  if (!isOpen || !device) return null;
  const slides = installSlides[device];
  const slide = slides[slideIndex];
  const isLast = slideIndex === slides.length - 1;
  const completeGuide = () => {
    window.localStorage.setItem(installGuideDismissedUntilKey, String(Number.MAX_SAFE_INTEGER));
    setIsOpen(false);
  };
  const changeSlide = (nextIndex: number) => setSlideIndex(Math.max(0, Math.min(slides.length - 1, nextIndex)));
  const promptAndroidInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') completeGuide();
    setInstallPrompt(null);
  };

  return (
    <div className="install-guide-backdrop" role="presentation">
      <section className="install-guide" role="dialog" aria-modal="true" aria-labelledby="install-guide-title">
        <span className="install-guide__eyebrow">Конкурсы · скидки · акции</span>
        <h2 id="install-guide-title">Добавьте WayYaam на главный экран</h2>
        <p className="install-guide__lead">
          Чтобы участвовать в конкурсах WayYaam и быстрее узнавать о скидках и акциях, сохраните приложение на телефоне.
        </p>
        <div className="install-guide__devices" aria-label="Выберите телефон">
          <button
            className={device === 'ios' ? 'is-active' : ''}
            type="button"
            aria-pressed={device === 'ios'}
            onClick={() => { setDevice('ios'); setSlideIndex(0); }}
          >
            iPhone
          </button>
          <button
            className={device === 'android' ? 'is-active' : ''}
            type="button"
            aria-pressed={device === 'android'}
            onClick={() => { setDevice('android'); setSlideIndex(0); }}
          >
            Android
          </button>
        </div>
        <div
          className="install-guide__slide"
          onTouchStart={(event) => { touchStartX.current = event.touches[0]?.clientX ?? null; }}
          onTouchEnd={(event) => {
            const start = touchStartX.current;
            const end = event.changedTouches[0]?.clientX;
            touchStartX.current = null;
            if (start == null || end == null || Math.abs(end - start) < 45) return;
            changeSlide(slideIndex + (end < start ? 1 : -1));
          }}
        >
          <img
            src={`${import.meta.env.BASE_URL}assets/install-guide/${slide.image}`}
            alt={slide.title}
            width="575"
            height="900"
            loading={slideIndex === 0 ? 'eager' : 'lazy'}
          />
          <div>
            <strong>{slide.title}</strong>
            <small>{slide.text}</small>
          </div>
        </div>
        <div className="install-guide__dots" aria-label="Шаги установки">
          {slides.map((item, index) => (
            <button
              className={index === slideIndex ? 'is-active' : ''}
              type="button"
              onClick={() => changeSlide(index)}
              aria-label={`Шаг ${index + 1}: ${item.title}`}
              aria-current={index === slideIndex ? 'step' : undefined}
              key={item.image}
            />
          ))}
        </div>
        <div className="install-guide__actions">
          {slideIndex > 0 && (
            <button className="install-guide__secondary" type="button" onClick={() => changeSlide(slideIndex - 1)}>
              <ChevronLeft /> Назад
            </button>
          )}
          {!isLast ? (
            <button className="install-guide__primary" type="button" onClick={() => changeSlide(slideIndex + 1)}>
              Дальше <ArrowRight />
            </button>
          ) : device === 'android' && installPrompt ? (
            <button className="install-guide__primary" type="button" onClick={() => void promptAndroidInstall()}>
              Установить WayYaam <ArrowRight />
            </button>
          ) : null}
          {isLast && (
            <button className="install-guide__primary" type="button" onClick={completeGuide}>
              Продолжить на сайт
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function ClientPlatformContent() {
  const { data, isLoading, isError, refetch } = usePlatformData();
  const snapshot = data ?? emptyClientPlatformSnapshot;
  const queryClient = useQueryClient();
  const location = useLocation();
  const { slug } = useParams();

  useEffect(() => subscribeClientPlatformSnapshotRealtime(() => {
    void queryClient.invalidateQueries({ queryKey: ['client-platform'] });
  }), [queryClient]);

  if (location.pathname.startsWith('/r/')) {
    return <RestaurantArea snapshot={snapshot} slug={slug} />;
  }

  if (location.pathname.startsWith('/promo/')) {
    return (
      <PlatformLayout active="home">
        <PromoDetailPage snapshot={snapshot} bannerId={decodeURIComponent(location.pathname.replace('/promo/', ''))} />
      </PlatformLayout>
    );
  }

  if (location.pathname.startsWith('/pages/')) {
    return (
      <PlatformLayout active="home">
        <ContentPageScreen
          snapshot={snapshot}
          pageSlug={decodeURIComponent(location.pathname.replace('/pages/', ''))}
        />
      </PlatformLayout>
    );
  }

  if (location.pathname.startsWith('/profile')) {
    return <ProfileArea snapshot={snapshot} />;
  }

  if (location.pathname === '/city') {
    return (
      <div className="client-platform platform-theme">
        <main className="platform-page catalog-filter-page">
          <CityPage snapshot={snapshot} />
        </main>
      </div>
    );
  }

  if (location.pathname === '/categories') {
    return (
      <PlatformLayout active="categories">
        <ClientMarketplaceCategories
          snapshot={snapshot}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
        />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/restaurants') {
    return (
      <PlatformLayout active="categories">
        <RestaurantsPage snapshot={snapshot} />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/cart') {
    return (
      <PlatformLayout active="cart">
        <PlatformCartPage snapshot={snapshot} />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/notifications') {
    return (
      <PlatformLayout active="home">
        <NotificationsPage />
      </PlatformLayout>
    );
  }

  return (
    <PlatformLayout active="home">
      <HomePage snapshot={snapshot} isLoading={isLoading && !data} isError={isError && !data} onRetry={() => void refetch()} />
    </PlatformLayout>
  );
}

function PlatformLayout({
  active,
  children
}: {
  active: 'home' | 'categories' | 'cart' | 'orders' | 'profile';
  children: ReactNode;
}) {
  const platformCartCount = useClientPlatformStore((state) =>
    Object.entries(state.carts)
      .filter(([restaurantSlug]) => restaurantSlug !== 'mangal')
      .reduce(
        (total, [, lines]) => total + lines.reduce((quantity, line) => quantity + Math.max(0, line.quantity), 0),
        0
      )
  );
  const restaurantCartItems = useCartStore((state) => state.items);
  const cartCount = platformCartCount + selectCartCount(restaurantCartItems);

  return (
    <div className="client-platform platform-theme">
      <div className={`platform-page${active === 'home' ? ' platform-page--home' : ''}`}>{children}</div>
      {active === 'home' && <PlatformRestaurantCartDock />}
      <MarketplaceBottomNavigation active={active} cartCount={cartCount} />
    </div>
  );
}

function PlatformRestaurantCartDock() {
  const items = useCartStore((state) => state.items);
  const count = selectCartCount(items);
  const total = selectCartTotal(items);
  if (count === 0) return null;

  return (
    <Link className="platform-restaurant-cart-dock" to="/cart">
      <ShoppingCart />
      <span>
        <strong>В корзине · {count}</strong>
        <small>{items.map((item) => item.product.title).join(', ')}</small>
      </span>
      <b>{formatPrice(total)}</b>
      <ChevronRight />
    </Link>
  );
}

function PageHeader({
  title,
  backTo = '/',
  action
}: {
  title: string;
  backTo?: string;
  action?: ReactNode;
}) {
  const goBack = useExactBack(backTo);
  return (
    <header className="platform-header">
      <button type="button" className="icon-button" onClick={goBack} aria-label="Назад">
        <ArrowLeft />
      </button>
      <h1>{title}</h1>
      <div className="platform-header__action">
        {action ?? (
          <button className="icon-button" type="button" onClick={() => window.location.reload()} aria-label="Обновить">
            <RefreshCw />
          </button>
        )}
      </div>
    </header>
  );
}

export function HomeActiveOrders({ snapshot }: { snapshot?: ClientPlatformSnapshot } = {}) {
  const orders = useClientPlatformStore((state) => state.orders);
  const syncOrderPatch = useClientPlatformStore((state) => state.syncOrderPatch);
  const activeOrders = orders.filter((order) => !['completed', 'canceled'].includes(order.status));
  const orderIds = activeOrders.map((order) => order.id).sort().join('|');

  useEffect(() => {
    if (!orderIds) return undefined;
    const unsubscribes = orderIds.split('|').map((id) => subscribeClientOrderRealtime(id, (patch) => {
      syncOrderPatch(id, mergeClientOrderRealtimePatch({
        status: resolveClientOrderRealtimeStatus(patch.status, patch.deliveryStatus),
        paymentStatus: patch.paymentStatus,
        driverName: patch.driverName,
        driverPhone: patch.driverPhone,
        driverLat: patch.driverLat,
        driverLng: patch.driverLng,
        driverLocationAt: patch.driverLocationAt,
        driverHandedToClientAt: patch.driverHandedToClientAt,
        clientReceivedAt: patch.clientReceivedAt
      }));
    }));
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [orderIds, syncOrderPatch]);

  if (!activeOrders.length) return null;
  const order = activeOrders[0];
  return <section className="home-active-orders" aria-label="Активные заказы">
    <Link className="home-active-order" to="/profile/orders">
      <HomeActiveOrderCard order={order} snapshot={snapshot} status={statusLabels[order.status]} multiple={activeOrders.length > 1} />
    </Link>
  </section>;
}

function HomePage({ snapshot, isLoading, isError, onRetry }: { snapshot: ClientPlatformSnapshot; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const selectedCityId = useClientPlatformStore((state) => state.selectedCityId);
  const setSelectedCity = useClientPlatformStore((state) => state.setSelectedCity);
  const favoriteDishIds = useClientPlatformStore((state) => state.favoriteDishIds);
  const toggleFavoriteDish = useClientPlatformStore((state) => state.toggleFavoriteDish);
  const [businessFilter, setBusinessFilter] = useEntrySnapshotState<MarketplaceBusinessFilter>('marketplace.businessFilter', 'all');
  const [visibleCount, setVisibleCount] = useEntrySnapshotState('marketplace.visibleCount', 20);
  const [showLocationPrompt, setShowLocationPrompt, replaceLocationPrompt] = useHistoryViewState('marketplace.locationPrompt', false, { preserveScroll: true });
  const [locationPromptDismissed, setLocationPromptDismissed] = useState(() => {
    try { return window.sessionStorage.getItem('wayyaam:location-prompt-dismissed') === '1'; } catch { return false; }
  });
  const locationWatch = useRef<number | null>(null);
  const locationRequestGeneration = useRef(0);
  const stopLocationWatch = useCallback(() => {
    locationRequestGeneration.current += 1;
    if (locationWatch.current !== null) navigator.geolocation?.clearWatch(locationWatch.current);
    locationWatch.current = null;
  }, []);
  const closeLocationPromptHistory = useBackAction(() => replaceLocationPrompt(false));
  const closeLocationPrompt = () => {
    setLocationPromptDismissed(true);
    try { window.sessionStorage.setItem('wayyaam:location-prompt-dismissed', '1'); } catch { /* Keep the current mount dismissible without storage. */ }
    stopLocationWatch();
    setIsLocating(false);
    closeLocationPromptHistory();
  };
  const { sheetRef: locationPromptRef, offset: locationPromptOffset, motion: locationPromptMotion, suppressClick: suppressLocationClick, dismiss: dismissLocationPrompt } = useCartSheetDrag(showLocationPrompt, closeLocationPrompt, '.location-prompt__handle');
  const dismissLocationPromptRef = useRef(dismissLocationPrompt);
  dismissLocationPromptRef.current = dismissLocationPrompt;
  const locationCloseButton = useRef<HTMLButtonElement | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const city = snapshot.cities.find((item) => item.id === selectedCityId);
  const effectiveCityId = city?.id ?? selectedCityId;
  const savedFilters = useClientPlatformStore(state => state.catalogFilters);
  const params = new URLSearchParams(savedFilters);
  const place = params.get('place') ?? '';
  const deals = params.get('deals') === '1';
  const popular = params.get('popular') === '1';
  const allItems = useMemo(() => {
    const ids = new Set(snapshot.cities.filter(c => !place || placeMatches(c.name, place)).map(c => c.id));
    const restaurants = place ? snapshot.restaurants.filter(restaurant =>
      ids.has(restaurant.cityId) || (restaurant.orderTypes.includes('delivery') &&
        restaurant.serviceCityIds?.some(id => ids.has(id)))
    ) : snapshot.restaurants;
    return selectMarketplaceFeed({ ...snapshot, restaurants }, { cityId: place ? '' : effectiveCityId, businessType: 'all' })
      .filter(item => (!deals || (item.oldPrice ?? 0) > item.price) && (!popular || item.isPopular));
  }, [snapshot, place, deals, popular, effectiveCityId]);
  const marketplaceItems = allItems.filter(item => businessFilter === 'all' || item.businessType === businessFilter);
  const businessTypes = useMemo(() => Array.from(new Set(allItems.map((item) => item.businessType))), [allItems]);
  const marketplacePage = getMarketplacePage(marketplaceItems, visibleCount);
  const banners = snapshot.banners.filter((item) => item.isActive);

  const previousFeedSelection = useRef({ businessFilter, effectiveCityId });
  useEffect(() => {
    const previous = previousFeedSelection.current;
    if (previous.businessFilter !== businessFilter || previous.effectiveCityId !== effectiveCityId) {
      previousFeedSelection.current = { businessFilter, effectiveCityId };
      setVisibleCount(20);
    }
  }, [businessFilter, effectiveCityId, setVisibleCount]);

  useEffect(() => {
    if (savedFilters || selectedCityId) replaceLocationPrompt(false);
    else if (!locationPromptDismissed && snapshot.cities.length > 0) setShowLocationPrompt(true);
  }, [savedFilters, selectedCityId, snapshot.cities.length, locationPromptDismissed, setShowLocationPrompt, replaceLocationPrompt]);

  useEffect(() => stopLocationWatch, [stopLocationWatch]);

  useEffect(() => {
    if (!showLocationPrompt) { stopLocationWatch(); setIsLocating(false); return; }
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    locationCloseButton.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        dismissLocationPromptRef.current();
      } else if (event.key === 'Tab') {
        const buttons = locationPromptRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        if (!buttons?.length) return;
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [showLocationPrompt, locationPromptRef, stopLocationWatch]);

  const requestNearbyPlaces = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Геолокация недоступна в этом браузере. Выберите город вручную.');
      return;
    }
    stopLocationWatch();
    const generation = locationRequestGeneration.current;
    setIsLocating(true);
    setLocationMessage('');
    const finish = () => {
      stopLocationWatch();
      setIsLocating(false);
    };
    locationWatch.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (generation !== locationRequestGeneration.current) return;
        const distance = (lat: number, lng: number) => (lat - coords.latitude) ** 2 +
          ((lng - coords.longitude) * Math.cos(coords.latitude * Math.PI / 180)) ** 2;
        const nearest = snapshot.restaurants.flatMap(r =>
          r.lat !== null && r.lng !== null && (r.lat !== 0 || r.lng !== 0) && snapshot.cities.some(c => c.id === r.cityId)
            ? [{ cityId: r.cityId, distance: distance(r.lat, r.lng) }] : []
        ).sort((a, b) => a.distance - b.distance)[0];
        if (nearest) {
          setSelectedCity(nearest.cityId);
          setShowLocationPrompt(false);
          finish();
          return;
        }
        setLocationMessage('Пока нет доступных заведений рядом. Выберите населённый пункт вручную.');
        finish();
      },
      () => {
        if (generation !== locationRequestGeneration.current) return;
        setLocationMessage('Не удалось получить геолокацию. Разрешите доступ или выберите город вручную.');
        finish();
      },
      { enableHighAccuracy: false, maximumAge: 300_000, timeout: 10_000 }
    );
  };

  useEffect(() => {
    const restoreScrollY = (location.state as { restoreScrollY?: unknown } | null)?.restoreScrollY;
    if (typeof restoreScrollY !== 'number' || !Number.isFinite(restoreScrollY)) return;

    const restore = () => window.scrollTo({ top: Math.max(0, restoreScrollY), left: 0, behavior: 'auto' });
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(restore);
    });
  }, [location.key, location.state]);

  return (
    <>
      <header className="home-topbar">
        <Link className="city-pill" to="/city">
          <MapPin />
          <span>{place || city?.name || 'Выбрать место'}</span>
          <ChevronDown />
        </Link>
        <Link className="icon-button notification-button has-unread" to="/notifications" aria-label="Уведомления">
          <Bell />
        </Link>
      </header>

      <Link className="platform-search platform-search--home" to="/restaurants">
        <Search />
        <span>Что хотите заказать?</span>
      </Link>

      <PromoCarousel banners={banners.length > 0 ? banners : snapshot.banners.slice(0, 1)} />
      <HomeActiveOrders snapshot={snapshot} />

      {businessTypes.length > 1 && (
        <div className="marketplace-filter-row" aria-label="Фильтр ленты">
          <button className={businessFilter === 'all' ? 'is-active' : ''} type="button" onClick={() => setBusinessFilter('all')}>Всё</button>
          {businessTypes.map((type) => (
            <button className={businessFilter === type ? 'is-active' : ''} type="button" onClick={() => setBusinessFilter(type)} key={type}>
              {type === 'coffee_shop' ? '☕ Кофейни' : type === 'confectionery' ? '🍰 Кондитерские' : type === 'grocery' ? '🛒 Продукты' : '🍽 Рестораны'}
            </button>
          ))}
        </div>
      )}

      <div className="marketplace-section-heading"><h2>{deals ? 'Со скидкой' : popular ? 'Популярное' : place || 'Рядом с вами'}</h2>{!isLoading && !isError && <p>{marketplaceItems.length} позиций</p>}</div>
      {isLoading ? <MarketplaceFeedSkeleton /> : isError ? (
        <section className="empty-state empty-state--compact"><Store /><strong>Не удалось загрузить товары</strong><button className="marketplace-load-more" type="button" onClick={onRetry}>Повторить</button></section>
      ) : marketplaceItems.length > 0 ? (
        <>
          <MarketplaceProductGrid items={marketplacePage.items} favoriteIds={favoriteDishIds} onToggleFavorite={toggleFavoriteDish} />
          {marketplacePage.hasMore && <button className="marketplace-load-more" type="button" onClick={() => setVisibleCount((count) => count + 20)}>Показать ещё</button>}
        </>
      ) : (
        <section className="empty-state empty-state--compact">
          <Store />
          <strong>Товаров рядом пока нет</strong>
          <Link to="/city">Выбрать другое место</Link>
        </section>
      )}
      {showLocationPrompt && (
        <div className="location-prompt-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) dismissLocationPrompt(); }}>
          <section className="location-prompt" ref={locationPromptRef} data-motion={locationPromptMotion} data-navigation-scroll="location-prompt" style={{ transform: `translateY(${locationPromptOffset}px)` }} role="dialog" aria-modal="true" aria-labelledby="location-prompt-title"
            onClickCapture={(event) => { if (suppressLocationClick.current && event.detail > 0) { event.preventDefault(); event.stopPropagation(); } }}>
            <button className="location-prompt__handle" type="button" aria-label="Скрыть окно геолокации" onClick={dismissLocationPrompt}><span aria-hidden="true" /></button>
            <button className="location-prompt__close" ref={locationCloseButton} type="button" aria-label="Закрыть окно геолокации" onClick={dismissLocationPrompt}><X aria-hidden="true" /></button>
            <MapPin aria-hidden="true" />
            <h2 id="location-prompt-title">Найдём заведения рядом</h2>
            <p>Разрешите доступ к геолокации — покажем доступные места для заказа поблизости.</p>
            {locationMessage && <small role="status">{locationMessage}</small>}
            <button className="location-prompt__primary" type="button" disabled={isLocating} onClick={requestNearbyPlaces}>
              <LocateFixed />
              {isLocating ? 'Определяем место...' : 'Разрешить геолокацию'}
            </button>
            <button className="location-prompt__secondary" type="button" onClick={() => navigate('/city')}>
              Выбрать город вручную
            </button>
          </section>
        </div>
      )}
    </>
  );
}

const promoBannerGap = 12;

const getPromoBannerLeft = (track: HTMLDivElement, index: number) => {
  const banner = track.querySelector<HTMLElement>('.promo-band');
  if (!banner) return index * track.clientWidth;
  const centeredInset = (track.clientWidth - banner.offsetWidth) / 2;
  return index * (banner.offsetWidth + promoBannerGap) - centeredInset;
};

const getPromoBannerIndex = (track: HTMLDivElement) => {
  const banner = track.querySelector<HTMLElement>('.promo-band');
  if (!banner) return Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
  const centeredInset = (track.clientWidth - banner.offsetWidth) / 2;
  return Math.round((track.scrollLeft + centeredInset) / (banner.offsetWidth + promoBannerGap));
};

function PromoCarousel({ banners }: { banners: PlatformBanner[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [finishedVideoId, setFinishedVideoId] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const scrollEndRef = useRef<number | null>(null);
  const centeredDisplayedIndexRef = useRef(-1);
  const bannerIds = banners.map((banner) => banner.id).join('|');
  const displayedBanners = banners.length > 1
    ? [banners[banners.length - 1], ...banners, banners[0]]
    : banners;
  const activeBanner = banners[activeIndex];
  const autoAdvanceDelay = getPromoAutoAdvanceDelay({
    bannerCount: banners.length,
    isVideo: Boolean(activeBanner && isVideoMediaUrl(activeBanner.imageUrl)),
    videoPlayedToEnd: activeBanner?.id === finishedVideoId
  });

  const syncCenteredVideoPlayback = useCallback((track: HTMLDivElement, displayedIndex: number) => {
    if (centeredDisplayedIndexRef.current === displayedIndex) return;
    centeredDisplayedIndexRef.current = displayedIndex;
    setFinishedVideoId(null);
    track.querySelectorAll<HTMLVideoElement>('.promo-band video').forEach((video) => {
      if (Number(video.dataset.displayedIndex) === displayedIndex) {
        video.currentTime = 0;
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, []);

  useEffect(() => {
    setActiveIndex(0);
    setFinishedVideoId(null);
    centeredDisplayedIndexRef.current = -1;
    window.requestAnimationFrame(() => {
      const track = trackRef.current;
      if (track) {
        const displayedIndex = banners.length > 1 ? 1 : 0;
        track.scrollTo({ left: getPromoBannerLeft(track, displayedIndex) });
        syncCenteredVideoPlayback(track, displayedIndex);
      }
    });
  }, [bannerIds, banners.length, syncCenteredVideoPlayback]);

  useEffect(() => {
    if (autoAdvanceDelay === null) return undefined;
    const timer = window.setTimeout(() => {
      const track = trackRef.current;
      if (track) {
        const nextIndex = getPromoBannerIndex(track) + 1;
        track.scrollTo({ left: getPromoBannerLeft(track, nextIndex), behavior: 'smooth' });
      }
    }, autoAdvanceDelay);

    return () => window.clearTimeout(timer);
  }, [activeIndex, autoAdvanceDelay, banners.length]);

  useEffect(() => () => {
    if (scrollEndRef.current !== null) window.clearTimeout(scrollEndRef.current);
  }, []);

  if (banners.length === 0) return null;

  return (
    <section className="promo-carousel" aria-label="Баннеры">
      <div
        className="promo-carousel__track"
        ref={trackRef}
        onScroll={(event) => {
          const track = event.currentTarget;
          const rawIndex = getPromoBannerIndex(track);
          setActiveIndex(banners.length > 1 ? (rawIndex - 1 + banners.length) % banners.length : 0);
          syncCenteredVideoPlayback(track, rawIndex);
          if (scrollEndRef.current !== null) window.clearTimeout(scrollEndRef.current);
          scrollEndRef.current = window.setTimeout(() => {
            const resetIndex = getPromoLoopResetIndex(getPromoBannerIndex(track), banners.length);
            if (resetIndex === null) return;
            track.style.scrollBehavior = 'auto';
            track.scrollTo({ left: getPromoBannerLeft(track, resetIndex) });
            window.requestAnimationFrame(() => {
              track.style.scrollBehavior = '';
              syncCenteredVideoPlayback(track, resetIndex);
            });
          }, 360);
        }}
      >
        {displayedBanners.map((banner, displayedIndex) => {
          const hasActionLink = banner.linkUrl.trim().length > 0;
          const actionUrl = hasActionLink ? banner.linkUrl : getPromoDetailPath(banner);
          const actionIsExternal = /^https?:\/\//i.test(actionUrl);

          return (
          <article
            className={banner.imageUrl ? 'promo-band promo-band--media' : 'promo-band'}
            style={{ backgroundColor: banner.backgroundColor }}
            key={`${banner.id}-${displayedIndex}`}
          >
            {banner.imageUrl && (
              <span className="promo-band__media">
                {isVideoMediaUrl(banner.imageUrl)
                  ? (
                    <video
                      src={banner.imageUrl}
                      data-displayed-index={displayedIndex}
                      muted
                      playsInline
                      preload="metadata"
                      onEnded={() => {
                        const track = trackRef.current;
                        if (track && getPromoBannerIndex(track) === displayedIndex) {
                          setFinishedVideoId(banner.id);
                        }
                      }}
                      onError={() => {
                        const track = trackRef.current;
                        if (track && getPromoBannerIndex(track) === displayedIndex) {
                          setFinishedVideoId(banner.id);
                        }
                      }}
                    />
                  )
                  : <img src={banner.imageUrl} alt="" />}
              </span>
            )}
            <div className={`promo-band__copy promo-band__copy--${banner.contentPosition}`}>
              <strong>{banner.title}</strong>
              <span>{banner.subtitle}</span>
            </div>
            {actionIsExternal ? (
              <a className={`promo-band__action promo-band__action--${banner.buttonPosition}`} href={actionUrl} target="_blank" rel="noreferrer">{banner.actionLabel}</a>
            ) : (
              <Link className={`promo-band__action promo-band__action--${banner.buttonPosition}`} to={actionUrl}>{banner.actionLabel}</Link>
            )}
          </article>
          );
        })}
      </div>
      <div className="promo-carousel__dots" aria-label={`Баннер ${activeIndex + 1} из ${banners.length}`}>
        {banners.map((banner, index) => (
          <button
            className={index === activeIndex ? 'is-active' : ''}
            type="button"
            onClick={() => {
              setActiveIndex(index);
              const track = trackRef.current;
              if (track) track.scrollTo({
                left: getPromoBannerLeft(track, banners.length > 1 ? index + 1 : index),
                behavior: 'smooth'
              });
            }}
            aria-label={`Показать баннер ${index + 1}`}
            aria-current={index === activeIndex ? 'true' : undefined}
            key={banner.id}
          />
        ))}
      </div>
    </section>
  );
}

function PromoDetailPage({
  snapshot,
  bannerId
}: {
  snapshot: ClientPlatformSnapshot;
  bannerId: string;
}) {
  const banner = snapshot.banners.find((item) => item.id === bannerId);

  if (!banner) {
    return (
      <>
        <PageHeader title="Баннер" />
        <section className="empty-state">
          <Bell />
          <strong>Баннер не найден</strong>
          <Link to="/">На главную</Link>
        </section>
      </>
    );
  }

  const hasActionLink = banner.linkUrl.trim().length > 0;
  const actionIsExternal = /^https?:\/\//i.test(banner.linkUrl);

  return (
    <>
      <PageHeader title={banner.title} />
      <article className="promo-detail">
        {banner.imageUrl && (
          <div className="promo-detail__media">
            {isVideoMediaUrl(banner.imageUrl)
              ? <video src={banner.imageUrl} controls playsInline />
              : <img src={banner.imageUrl} alt="" />}
          </div>
        )}
        <span>{banner.kind}</span>
        <h2>{banner.title}</h2>
        <p>{banner.subtitle}</p>
        {hasActionLink && (
          actionIsExternal ? (
            <a href={banner.linkUrl} target="_blank" rel="noreferrer">
              Открыть
            </a>
          ) : (
            <Link to={banner.linkUrl}>
              Открыть
            </Link>
          )
        )}
      </article>
    </>
  );
}

function ContentPageScreen({
  snapshot,
  pageSlug
}: {
  snapshot: ClientPlatformSnapshot;
  pageSlug: string;
}) {
  const page = snapshot.contentPages.find((item) => item.slug === pageSlug);

  if (!page) {
    return (
      <>
        <PageHeader title="Страница" />
        <section className="empty-state">
          <Bell />
          <strong>Страница не найдена или ещё не опубликована</strong>
          <Link to="/">На главную</Link>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader title={page.name} />
      <article className="client-content-page">
        {page.blocks.map((block) => {
          if (block.type === 'heading') return <h1 key={block.id}>{block.content}</h1>;
          if (block.type === 'subheading') return <h2 key={block.id}>{block.content}</h2>;
          if (block.type === 'text') return <p key={block.id}>{block.content}</p>;
          if (block.type === 'divider') return <hr key={block.id} />;
          if (block.type === 'image') return <img src={block.url} alt={block.content} key={block.id} />;
          if (block.type === 'gallery') {
            return (
              <div className="client-content-page__gallery" key={block.id}>
                {block.url.split('\n').map((url) => url.trim()).filter(Boolean).map((url) => (
                  <img src={url} alt={block.content} key={url} />
                ))}
              </div>
            );
          }
          if (block.type === 'video') return <video src={block.url} controls playsInline key={block.id} />;
          if (block.type === 'button') {
            return <a className="client-content-page__button" href={block.url} key={block.id}>{block.label || block.content}</a>;
          }
          return <a href={block.url} key={block.id}>{block.label || block.content || block.url}</a>;
        })}
      </article>
    </>
  );
}

const areasByName = new Map(serviceAreas.map(area => [area.name, area]));
const placeKey = (name: string) => name.trim().toLowerCase().replace(/ё/g, 'е');
function placeMatches(name: string, value: string, partial = false) {
  return [name, areasByName.get(name)?.district ?? ''].some(part =>
    partial ? placeKey(part).includes(placeKey(value)) : placeKey(part) === placeKey(value));
}

function compactPlaceLabel(name: string) {
  return name.replace(/ район(?=\)|$)/gi, ' р-н');
}

function compactAddressLabel(settlement: string, detail: string) {
  return [compactPlaceLabel(settlement), compactStreetAddress(detail || '').replace(/пр-кт/gi, 'пр-т')].filter(Boolean).join(', ');
}

function CityPage({ snapshot }: { snapshot: ClientPlatformSnapshot }) {
  const navigate = useNavigate();
  const selectedCityId = useClientPlatformStore((state) => state.selectedCityId);
  const savedFilters = useClientPlatformStore(state => state.catalogFilters);
  const params = new URLSearchParams(savedFilters);
  const [place, setPlace] = useState(params.get('place') ?? snapshot.cities.find(c => c.id === selectedCityId)?.name ?? '');
  const [deals, setDeals] = useState(params.get('deals') === '1');
  const [popular, setPopular] = useState(params.get('popular') === '1');
  const [address, setAddress] = useState(params.get('address') ?? '');
  const [query, setQuery] = useState(() => compactAddressLabel(place, address));
  const [showSuggestions, setShowSuggestions] = useState(!place);
  const [settledQuery, setSettledQuery] = useState<string | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [addressResults, setAddressResults] = useState<GarAddressSuggestion[]>([]);
  const [addressMessage, setAddressMessage] = useState('');
  const [searching, setSearching] = useState(false);
  const [otherSettlement, setOtherSettlement] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const names = Array.from(new Set([...snapshot.cities.map(c => c.name), ...serviceAreas.map(p => p.name)]));
  const matches = showSuggestions
    ? !query.trim() ? names : settledQuery === query ? names.filter(name => placeMatches(name, query, true)) : []
    : [];
  const waitingForPause = showSuggestions && Boolean(query.trim()) && settledQuery !== query;
  useEffect(() => {
    const term = query.trim();
    if (!showSuggestions || !term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSettledQuery(query);
      if (term.length < 3) return;
      setSearching(true);
      try {
        const results = await searchGarAddresses(term.replace(/пр-т\s+/gi, 'пр-кт '), place, controller.signal);
        if (!controller.signal.aborted) setAddressResults(results);
      } catch {
        if (!controller.signal.aborted) setAddressMessage('Подсказки адресов временно недоступны.');
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 650);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, place, showSuggestions]);

  const updateQuery = (value: string) => {
    setQuery(value);
    setSettledQuery(null);
    setSearching(false);
    setAddressResults([]);
    setAddressMessage('');
  };

  const [mapOpen,setMapOpen] = useState(false);
  const [point,setPoint] = useState(readCatalogDeliveryAddress(savedFilters)?.point ?? null);
  const [guide,setGuide] = useState<{lat:number;lng:number}|null>(null);
  const [mapMessage,setMapMessage] = useState('');
  const mapRequest = useRef(0);
  const {locateHouse,cancelPointLookup,mapGuide} = useDeliveryHousePoint();
  useEffect(() => () => { mapRequest.current++; }, []);
  const pick = (settlement: string, detail = '', coords: {lat:number;lng:number}|null = null) => {
    mapRequest.current++;
    cancelPointLookup();
    setGuide(null);
    setPoint(coords);
    const saved = new URLSearchParams(useClientPlatformStore.getState().catalogFilters);
    for (const key of ['place','address','lat','lng']) saved.delete(key);
    if (settlement) saved.set('place',settlement);
    if (detail) saved.set('address',detail);
    if (coords) { saved.set('lat',String(coords.lat)); saved.set('lng',String(coords.lng)); }
    saved.set('applied','1');
    useClientPlatformStore.getState().setSelectedCity(snapshot.cities.find(c=>c.name===settlement)?.id ?? '');
    useClientPlatformStore.setState({catalogFilters:saved.toString()});
    setPlace(settlement);
    setAddress(detail);
    setShowSuggestions(!settlement);
    updateQuery(compactAddressLabel(settlement, detail));
    const input = searchInput.current;
    input?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (input && document.activeElement === input) input.setSelectionRange(input.value.length, input.value.length);
    });
  };

  const [gpsAccuracy,setGpsAccuracy] = useState<number|null>(null);
  const [gpsPending,setGpsPending] = useState(false);
  const stopGps = useRef<() => void>(() => {});
  useEffect(() => () => stopGps.current(), []);
  const choosePoint = async (coords:{lat:number;lng:number}, accuracy:number|null = null) => {
    stopGps.current(); setGpsPending(false); setGpsAccuracy(accuracy);
    cancelPointLookup();
    const version=++mapRequest.current;
    setGuide(coords);
    setMapMessage('Определяем адрес…');
    try {
      const result=await resolveDeliveryPoint(coords);
      if(version!==mapRequest.current)return;
      pick(result.settlement,result.address,coords);
      setMapMessage(result.hasHouse?'Адрес и точка сохранены.':'Точка сохранена. Номер дома можно уточнить при оформлении.');
    } catch {if(version===mapRequest.current)setMapMessage('Адрес точки не определён. Выберите адрес через поиск.');}
  };
  const apply = () => {
    const filters = new URLSearchParams();
    if(point && place){filters.set('lat',String(point.lat));filters.set('lng',String(point.lng));}
    if (place) filters.set('place', place);
    if (place && address) filters.set('address', address);
    if (deals) filters.set('deals', '1');
    if (popular) filters.set('popular', '1');
    const city = snapshot.cities.find(c => c.name === place);
    useClientPlatformStore.getState().setSelectedCity(city?.id ?? '');
    filters.set('applied', '1');
    useClientPlatformStore.setState({ catalogFilters: filters.toString() });
    navigate('/');
  };

  const submitOtherSettlement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = otherSettlement.trim();
    if (!value) return;
    setIsSubmittingRequest(true);
    setRequestMessage('');
    try {
      await submitSettlementRequest({ cityName: '', settlementName: value, source: 'city_picker' });
      setRequestMessage('Заявка отправлена суперадмину. Мы добавим населённый пункт в справочник.');
      setOtherSettlement('');
    } catch (error) {
      setRequestMessage(error instanceof Error ? error.message : 'Не удалось отправить заявку.');
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  return (
    <>
      <PageHeader title="Фильтры каталога" action={<span aria-hidden="true" />} />
      <section className="city-filter-card"><h2>Адрес доставки</h2>
      <label className="platform-search">
        <Search />
        <input ref={searchInput} type="search" aria-label="Город, район, село или адрес" placeholder="Город, район, село или адрес" value={query} onChange={event => {
          const value = event.target.value;
          mapRequest.current++; cancelPointLookup(); setPoint(null); setGuide(null);
          const selectedPrefix = compactPlaceLabel(place);
          if (!selectedPrefix || !placeKey(value).startsWith(placeKey(selectedPrefix))) setPlace('');
          setAddress('');
          setShowSuggestions(true);
          updateQuery(value);
        }} />
      </label>
      {addressMessage && <small role="status">{addressMessage}</small>}
      {showSuggestions && !waitingForPause && <div className="city-list catalog-filter-places" aria-label="Населённые пункты">
        {addressResults.filter(result => result.kind !== 'place' || !matches.some(name =>
          placeKey(name) === placeKey(result.settlement))).map(result => (
          <button type="button" className="city-row gar-address-row" key={result.object_id} onClick={() => {
            const settlement = names.find(name => placeKey(name) === placeKey(result.settlement)) ?? result.settlement;
            pick(settlement, result.kind === 'place' ? '' : result.detail);
          }}><strong>{compactAddressLabel(result.settlement, result.detail)}</strong></button>
        ))}
        {matches.map(name => (
          <button type="button" key={name} className="city-row" aria-pressed={place === name} onClick={() => pick(place === name ? '' : name)}>
            <strong>{compactPlaceLabel(name)}</strong>
            <span className="catalog-filter-choice" aria-hidden="true">{place === name && <Check />}</span>
          </button>
        ))}
        {!matches.length && !addressResults.length && <p className="city-list-empty">{searching ? 'Ищем адреса…' : query.trim().length >= 3 ? 'Уточните адрес' : 'Введите хотя бы 3 символа'}</p>}
      </div>}
      <button type="button" className="city-map-trigger" aria-expanded={mapOpen} onClick={()=>{
        if(mapOpen){stopGps.current();setGpsPending(false);mapRequest.current++;}
        setMapOpen(!mapOpen);
        if (!mapOpen && place && !point) void locateHouse(place,address,setGuide);
      }}><span className="city-map-icon"><MapPin /></span><strong>{mapOpen?'Скрыть карту':'Выбрать на карте'}</strong><ChevronDown className="city-map-chevron" /></button>
      {mapOpen && <DeliveryMapPicker lat={guide?.lat ?? point?.lat ?? mapGuide?.center?.lat ?? 43.3184} lng={guide?.lng ?? point?.lng ?? mapGuide?.center?.lng ?? 45.6927} initialZoom={mapGuide?.zoom} needsPoint={!point && !guide} accuracyM={gpsAccuracy} isLocating={gpsPending} onChange={choosePoint} onLocate={()=>{
        stopGps.current();
        if (!navigator.geolocation) {setMapMessage('Геолокация недоступна. Нажмите на карту.');return;}
        const version=++mapRequest.current;
        cancelPointLookup();
        setGpsAccuracy(null);
        setGpsPending(true);
        setMapMessage('Уточняем местоположение…');
        let best:DeliveryCoordinates|null=null;
        // Assigned after the cleanup callback is installed; the callback captures this binding.
        // eslint-disable-next-line prefer-const
        let watch:number|undefined;
        const finish=()=>{
          stopGps.current(); setGpsPending(false);
          if(version!==mapRequest.current)return;
          if(best) void choosePoint({lat:best.latitude,lng:best.longitude},Math.ceil(best.accuracy));
          else setMapMessage('Не удалось определить местоположение. Укажите точку на карте.');
        };
        const timeout=window.setTimeout(finish,DELIVERY_LOCATION_TIMEOUT_MS);
        stopGps.current=()=>{window.clearTimeout(timeout);if(watch!==undefined)navigator.geolocation.clearWatch(watch);stopGps.current=()=>{};};
        watch=navigator.geolocation.watchPosition(pos=>{
          if(version!==mapRequest.current)return;
          const previous=best;
          best=chooseMoreAccuratePosition(best,pos.coords);
          if(best!==previous){
            setGuide({lat:best.latitude,lng:best.longitude});
            setGpsAccuracy(Math.ceil(best.accuracy));
          }
          if(deliveryPositionIsAccurateEnough(best,DELIVERY_TARGET_ACCURACY_M))finish();
          else setMapMessage('Уточняем местоположение. Пока точность около '+Math.ceil(best.accuracy)+' м.');
        },finish,DELIVERY_GEOLOCATION_OPTIONS);
      }}/>}
      {mapOpen && mapMessage && <small role="status">{mapMessage}</small>}
      </section>
      <section className="city-filter-card"><h2>Предложения</h2>
      <div className="chip-row" aria-label="Предложения">
        <button type="button" className={'filter-chip' + (deals ? ' is-active' : '')} aria-pressed={deals} onClick={() => setDeals(!deals)}><Tag aria-hidden="true" />Со скидкой</button>
        <button type="button" className={'filter-chip' + (popular ? ' is-active' : '')} aria-pressed={popular} onClick={() => setPopular(!popular)}><Flame aria-hidden="true" />Популярное</button>
      </div>
      </section>
      {showSuggestions && !waitingForPause && !searching && query.trim().length >= 3 && !matches.length && !addressResults.length && <section className="plain-section city-other-section">
        <p>Не нашли свой населённый пункт? Напишите его, и суперадмин добавит его в справочник.</p>
        <form className="other-settlement-form" onSubmit={(event) => void submitOtherSettlement(event)}>
          <PlaceInput
            value={otherSettlement}
            onValueChange={setOtherSettlement}
            placeholder="Введите село или город"
            aria-label="Другое село или город"
          />
          <button type="submit" disabled={isSubmittingRequest || !otherSettlement.trim()}>
            {isSubmittingRequest ? 'Отправляем...' : 'Отправить заявку'}
          </button>
        </form>
        {requestMessage && <p className="form-message">{requestMessage}</p>}
      </section>}
      <div className="catalog-filter-actions">
        <button type="button" className="wide-action" onClick={apply}>Показать предложения</button>
        <button type="button" className="catalog-filter-reset" onClick={() => {
          pick('');
          setDeals(false);
          setPopular(false);
        }}>Сбросить</button>
      </div>
    </>
  );
}

function NotificationsPage() {
  return (
    <>
      <PageHeader title="Уведомления" backTo="/" />
      <section className="empty-state notification-empty-state">
        <Bell aria-hidden="true" />
        <strong>Уведомлений пока нет</strong>
        <p>Здесь появятся новости, акции и изменения по вашим заказам.</p>
      </section>
    </>
  );
}

function RestaurantsPage({ snapshot }: { snapshot: ClientPlatformSnapshot }) {
  const selectedCityId = useClientPlatformStore((state) => state.selectedCityId);
  const [searchParams, setSearchParams] = useSearchParams();
  const cityId = getCityIdFromSearch(snapshot, searchParams.get('city')) ?? selectedCityId;
  const categorySlug = searchParams.get('category') ?? 'all';
  const businessCategory = getBusinessCategoryBySlug(searchParams.get('businessCategory'));
  const queryParam = searchParams.get('query') ?? '';
  const [query, setQuery] = useState(queryParam);
  const normalizedQuery = query.trim().toLocaleLowerCase('ru-RU');
  const matchingDishRestaurantSlugs = useMemo(() => new Set(
    snapshot.dishes
      .filter((dish) => normalizedQuery.length > 0 && `${dish.name} ${dish.description} ${dish.tags.join(' ')}`.toLocaleLowerCase('ru-RU').includes(normalizedQuery))
      .map((dish) => dish.restaurantSlug)
  ), [normalizedQuery, snapshot.dishes]);
  const unfilteredRestaurants = businessCategory
    ? selectBusinessesForDiscovery(snapshot.restaurants, {
        cityId,
        categorySlug,
        query: '',
        businessTypes: businessCategory.businessTypes
      })
    : filterRestaurantsWithCityFallback(snapshot.restaurants, { cityId, categorySlug, query: '' });
  const matchingCategorySlugs = new Set(snapshot.restaurants
    .filter((restaurant) => !businessCategory || businessCategory.businessTypes.includes(restaurant.businessType ?? 'restaurant'))
    .flatMap((restaurant) => restaurant.categorySlugs));
  const discoveryCategories = businessCategory
    ? snapshot.categories.filter((category) => matchingCategorySlugs.has(category.slug))
    : snapshot.categories;
  const searchLabel = businessCategory?.slug === 'grocery' ? 'Поиск магазинов' : 'Поиск заведений';
  const restaurants = unfilteredRestaurants.filter((restaurant) =>
    normalizedQuery.length === 0 ||
    `${restaurant.name} ${restaurant.description}`.toLocaleLowerCase('ru-RU').includes(normalizedQuery) ||
    matchingDishRestaurantSlugs.has(restaurant.slug)
  );

  useEffect(() => {
    setQuery(queryParam);
  }, [queryParam]);

  const setCategory = (slug: string) => {
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') {
      next.delete('category');
    } else {
      next.set('category', slug);
    }
    setSearchParams(next);
  };

  return (
    <>
      <PageHeader title={businessCategory?.name ?? "Заведения"} />
      <label className="platform-search platform-search--restaurants">
        <Search />
        <input
          aria-label={searchLabel}
          value={query}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            const next = new URLSearchParams(searchParams);
            next.delete('focus');
            if (nextQuery.trim()) next.set('query', nextQuery);
            else next.delete('query');
            setSearchParams(next, { replace: true });
          }}
          placeholder={searchLabel}
          type="search"
        />
      </label>
      <div className="chip-row chip-row--scroll">
        <button className={categorySlug === 'all' ? 'filter-chip is-active' : 'filter-chip'} type="button" onClick={() => setCategory('all')}>
          Все
        </button>
        {discoveryCategories.map((category) => (
          <button
            className={categorySlug === category.slug ? 'filter-chip is-active' : 'filter-chip'}
            type="button"
            onClick={() => setCategory(category.slug)}
            key={category.id}
          >
            {category.name}
          </button>
        ))}
      </div>
      <div className="restaurant-list">
        {restaurants.map((restaurant) => (
          <RestaurantListItem restaurant={restaurant} categories={snapshot.categories} key={restaurant.id} />
        ))}
        {restaurants.length === 0 && (
          <section className="empty-state empty-state--compact">
            <Store />
            <strong>Ничего не нашли</strong>
            <p>Попробуйте название заведения, блюда или другую категорию.</p>
          </section>
        )}
      </div>
    </>
  );
}

function RestaurantCard({
  restaurant,
  categories
}: {
  restaurant: ClientRestaurant;
  categories: ClientPlatformCategory[];
}) {
  const categoryNames = categories
    .filter((category) => restaurant.categorySlugs.includes(category.slug))
    .map((category) => category.name)
    .slice(0, 3)
    .join(' · ');
  const isShop = restaurant.businessType === 'grocery';
  const hasDelivery = restaurant.orderTypes.includes('delivery') &&
    (restaurant.deliveryProvider === 'platform' || restaurant.deliveryProvider === 'restaurant');
  const favoriteRestaurantIds = useClientPlatformStore((state) => state.favoriteRestaurantIds);
  const toggleFavoriteRestaurant = useClientPlatformStore((state) => state.toggleFavoriteRestaurant);
  const isFavorite = favoriteRestaurantIds.includes(restaurant.id);

  return (
    <article className="restaurant-card">
      <Link className="restaurant-card__link" to={buildRestaurantPublicPath(restaurant)}>
        <span className="restaurant-card__media">
          <img src={restaurant.coverUrl} alt="" />
        </span>
        <span className="restaurant-card__body">
          <span className="restaurant-card__title">
            <strong>{restaurant.name}</strong>
            {(!isShop || restaurant.reviewCount > 0) && <small><Star /> {restaurant.rating.toFixed(1)}</small>}
          </span>
          {categoryNames && <small>{categoryNames}</small>}
          {isShop && !hasDelivery
            ? <small>{restaurant.addressLine || 'Магазин'}</small>
            : <b>{restaurant.deliveryTimeFrom}-{restaurant.deliveryTimeTo} мин · от {formatPrice(restaurant.minOrderAmount)}</b>}
          {hasDelivery && restaurant.freeDeliveryFrom > 0 && (
            <em>Бесплатно от {Math.round(restaurant.freeDeliveryFrom).toLocaleString('ru-RU').replace(/\s/g, '')}р</em>
          )}
        </span>
      </Link>
      <button
        className={isFavorite ? 'restaurant-card__favorite is-active' : 'restaurant-card__favorite'}
        type="button"
        onClick={() => toggleFavoriteRestaurant(restaurant.id)}
        aria-label={isFavorite ? `Удалить ${restaurant.name} из избранного` : `Добавить ${restaurant.name} в избранное`}
        aria-pressed={isFavorite}
      >
        <Heart />
      </button>
    </article>
  );
}

function RestaurantListItem({
  restaurant,
  categories
}: {
  restaurant: ClientRestaurant;
  categories: ClientPlatformCategory[];
}) {
  const isShop = restaurant.businessType === 'grocery';
  const showStoreAddress = isShop && (!restaurant.orderTypes.includes('delivery') || !['restaurant', 'platform'].includes(restaurant.deliveryProvider));
  const ProviderIcon = providerIcons[restaurant.deliveryProvider];
  const categoryNames = categories
    .filter((category) => restaurant.categorySlugs.includes(category.slug))
    .map((category) => category.name)
    .slice(0, 3)
    .join(' · ');

  return (
    <Link className="restaurant-list-item" to={buildRestaurantPublicPath(restaurant)}>
      <img src={restaurant.coverUrl} alt="" />
      <span className="restaurant-list-item__details">
        <span className="restaurant-list-item__heading">
          <strong>{restaurant.name}</strong>
          {(!isShop || restaurant.reviewCount > 0) && <b className="restaurant-list-item__rating" aria-label={`Рейтинг ${restaurant.rating}`}>
            <Star aria-hidden="true" /> {restaurant.rating}
          </b>}
        </span>
        {categoryNames && <small>{categoryNames}</small>}
        {showStoreAddress
          ? <small>{restaurant.addressLine}</small>
          : <small>{restaurant.deliveryTimeFrom}–{restaurant.deliveryTimeTo} мин · от {formatPrice(restaurant.minOrderAmount)}</small>}
        <em>
          {showStoreAddress ? <Store aria-hidden="true" /> : <ProviderIcon aria-hidden="true" />}
          {showStoreAddress ? 'Магазин' : getDeliveryProviderLabel(restaurant.deliveryProvider, undefined, restaurant.businessType)}
        </em>
      </span>
    </Link>
  );
}

function RestaurantArea({
  snapshot,
  slug
}: {
  snapshot: ClientPlatformSnapshot;
  slug?: string;
}) {
  const restaurant = getRestaurantBySlug(snapshot, slug);
  const location = useLocation();

  const intake = useOrderIntake(restaurant?.slug ?? '');

  if (!restaurant) {
    return (
      <div className="client-platform platform-theme">
        <div className="platform-page">
          <PageHeader title="Заведение не найдено" backTo="/restaurants" />
          <Link className="wide-link" to="/restaurants">
            <Store />
            К заведениям
          </Link>
        </div>
      </div>
    );
  }

  const routeSegments = location.pathname.split('/').filter(Boolean);
  const section = routeSegments[2] ?? 'catalog';
  const orderId = routeSegments[3];

  return (
    <div className="restaurant-client" style={restaurantCssVars(restaurant)}>
      {['checkout', 'address', 'payment'].includes(section) && !intake.accepting ? (
        <>
          <RestaurantTopbar restaurant={restaurant} title="Оформление" />
          <main className="restaurant-flow">
            <p role="status">{intake.notice}</p>
            <Link className="restaurant-primary-button" to={`/r/${restaurant.slug}/cart`}>В корзину</Link>
          </main>
        </>
      ) : section === 'cart' ? (
        <CartPage snapshot={snapshot} restaurant={restaurant} />
      ) : section === 'checkout' ? (
        <CheckoutPage snapshot={snapshot} restaurant={restaurant} />
      ) : section === 'address' ? (
        <AddressPage restaurant={restaurant} />
      ) : section === 'payment' && location.pathname.endsWith('/confirm') ? (
        <PaymentConfirmPage snapshot={snapshot} restaurant={restaurant} />
      ) : section === 'payment' ? (
        <PaymentPage snapshot={snapshot} restaurant={restaurant} />
      ) : section === 'order' ? (
        <OrderStatusPage snapshot={snapshot} restaurant={restaurant} orderId={orderId} />
      ) : section === 'reviews' ? (
        <RestaurantReviewsPage snapshot={snapshot} restaurant={restaurant} />
      ) : (
        <RestaurantCatalogPage snapshot={snapshot} restaurant={restaurant} />
      )}
    </div>
  );
}

function RestaurantTopbar({ restaurant, title }: { restaurant: ClientRestaurant; title?: string }) {
  const navigate = useNavigate();
  const location = useLocation();

  const returnToMarketplace = useExactBack(() => {
    const marketplaceReturn = (location.state as {
      marketplaceReturn?: { pathname?: unknown; scrollY?: unknown };
    } | null)?.marketplaceReturn;
    if (typeof marketplaceReturn?.pathname !== 'string' || getNavigationScope(marketplaceReturn.pathname) !== 'client') {
      navigate('/restaurants', { replace: true });
      return;
    }
    navigate(marketplaceReturn.pathname, {
      replace: true,
      state: {
        restoreScrollY: typeof marketplaceReturn.scrollY === 'number' ? marketplaceReturn.scrollY : 0
      }
    });
  });

  return (
    <header className="restaurant-topbar">
      <button className="restaurant-icon-button" type="button" onClick={returnToMarketplace} aria-label="Назад">
        <ArrowLeft />
      </button>
      <Link className="restaurant-home-link" to="/">
        <Home />
        Главное меню
      </Link>
      <strong>{title ?? restaurant.name}</strong>
    </header>
  );
}

function RestaurantCatalogPage({
  snapshot,
  restaurant
}: {
  snapshot: ClientPlatformSnapshot;
  restaurant: ClientRestaurant;
}) {
  const terms = getBusinessTerms(restaurant.businessType);
  const [searchParams, setSearchParams] = useSearchParams();
  const favoriteRestaurantIds = useClientPlatformStore((state) => state.favoriteRestaurantIds);
  const favoriteDishIds = useClientPlatformStore((state) => state.favoriteDishIds);
  const toggleFavoriteRestaurant = useClientPlatformStore((state) => state.toggleFavoriteRestaurant);
  const toggleFavoriteDish = useClientPlatformStore((state) => state.toggleFavoriteDish);
  const addDish = useClientPlatformStore((state) => state.addDish);
  const cartLines = useClientPlatformStore((state) => selectRestaurantCart(state.carts, restaurant.slug));
  const restaurantCategories = getRestaurantCategories(snapshot, restaurant.slug);
  const dishes = getRestaurantDishes(snapshot, restaurant.slug);
  const activeCategory = searchParams.get('category') ?? 'all';
  const focusDishId = searchParams.get('focusDish');
  const visibleDishes = dishes.filter((dish) =>
    activeCategory === 'all' || activeCategory === 'popular' ? dish.isPopular : dish.categorySlug === activeCategory
  );
  const summary = calculateCartSummary(cartLines, dishes, 0);
  const ProviderIcon = providerIcons[restaurant.deliveryProvider];
  const restaurantIsFavorite = favoriteRestaurantIds.includes(restaurant.id);

  useEffect(() => {
    if (!focusDishId || activeCategory !== 'all') return;
    const target = document.querySelector<HTMLElement>(`[data-dish-id="${CSS.escape(focusDishId)}"]`);
    if (!target) return;
    window.requestAnimationFrame(() => target.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' }));
  }, [activeCategory, focusDishId, visibleDishes.length]);

  return (
    <>
      <RestaurantTopbar restaurant={restaurant} />
      <section className="restaurant-hero">
        <img src={restaurant.coverUrl} alt="" />
        <div className="restaurant-hero__content">
          <span className="restaurant-logo">{restaurant.logoUrl ? <img src={restaurant.logoUrl} alt="" /> : restaurant.name.slice(0, 1)}</span>
          <button
            className={restaurantIsFavorite ? 'restaurant-round is-active' : 'restaurant-round'}
            type="button"
            onClick={() => toggleFavoriteRestaurant(restaurant.id)}
            aria-label={restaurantIsFavorite ? `Удалить ${terms.placeAccusative} из избранного` : `Добавить ${terms.placeAccusative} в избранное`}
            aria-pressed={restaurantIsFavorite}
          >
            <Heart />
          </button>
          <h1>{restaurant.name}</h1>
          <p>{restaurant.description}</p>
          <div className="restaurant-facts">
            <Link className="restaurant-rating-link" to={`/${restaurant.slug}/reviews`}>
              <Star /> {restaurant.rating.toFixed(1)}
              <small>{formatReviewCount(restaurant.reviewCount)}</small>
            </Link>
            <span>
              <Clock /> {restaurant.deliveryTimeFrom}-{restaurant.deliveryTimeTo} мин
            </span>
            <span>от {formatPrice(restaurant.minOrderAmount)}</span>
            <span>
              <ProviderIcon />
              {getDeliveryProviderLabel(restaurant.deliveryProvider, undefined, restaurant.businessType)}
            </span>
          </div>
        </div>
      </section>

      <main className="restaurant-content">
        <div className="restaurant-chip-row">
          <button className={activeCategory === 'all' ? 'is-active' : ''} type="button" onClick={() => setSearchParams({})}>
            Все
          </button>
          {restaurantCategories.map((category) => (
            <button
              className={activeCategory === category.slug ? 'is-active' : ''}
              type="button"
              onClick={() => setSearchParams({ category: category.slug })}
              key={category.id}
            >
              {category.name}
            </button>
          ))}
        </div>

        <section className="restaurant-section">
          <h2>Категории</h2>
          <div className="restaurant-category-grid">
            {restaurantCategories.map((category) => (
              <button type="button" onClick={() => setSearchParams({ category: category.slug })} key={category.id}>
                <img src={category.imageUrl} alt="" />
                <span>{category.name}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="restaurant-section">
          <h2>{activeCategory === 'all' ? 'Популярное' : restaurantCategories.find((category) => category.slug === activeCategory)?.name ?? terms.items}</h2>
          <div className="dish-grid">
            {visibleDishes.map((dish) => (
              <article className="dish-card" data-dish-id={dish.id} key={dish.id}>
                <button
                  className={favoriteDishIds.includes(dish.id) ? 'dish-card__favorite is-active' : 'dish-card__favorite'}
                  type="button"
                  onClick={() => toggleFavoriteDish(dish.id)}
                  aria-label={`Добавить ${terms.itemLower} в избранное`}
                >
                  <Heart />
                </button>
                <SafeImage preview src={dish.imageUrl} alt="" style={{ filter: getPhotoQualityFilter(dish.photoQuality) }} />
                <div>
                  <strong>{dish.name}</strong>
                  <small>{dish.tags.join(' · ')}</small>
                  <span>{formatPrice(dish.price)}</span>
                </div>
                <button className="dish-add" type="button" onClick={() => addDish(restaurant.slug, dish.id)} aria-label={`Добавить ${dish.name}`}>
                  <Plus />
                </button>
              </article>
            ))}
          </div>
        </section>

        <section className="restaurant-info-band">
          <a href="https://wa.me/79280000000" target="_blank" rel="noreferrer">WhatsApp</a>
          <a href="https://yandex.ru/maps/" target="_blank" rel="noreferrer">Местоположение</a>
        </section>
      </main>

      {summary.quantity > 0 && (
        <Link className="restaurant-cart-bar" to={`/r/${restaurant.slug}/cart`}>
          <ShoppingCart />
          <span>В корзине {summary.quantity} товара</span>
          <strong>{formatPrice(summary.total)}</strong>
          <ChevronRight />
        </Link>
      )}
    </>
  );
}

function RestaurantReviewsPage({
  snapshot,
  restaurant
}: {
  snapshot: ClientPlatformSnapshot;
  restaurant: ClientRestaurant;
}) {
  const reviews = snapshot.reviews.filter((review) => review.restaurantId === restaurant.id);

  return (
    <>
      <RestaurantTopbar restaurant={restaurant} title="Отзывы" />
      <main className="restaurant-content restaurant-reviews-page">
        <section className="restaurant-review-summary">
          <Star />
          <strong>{restaurant.rating.toFixed(1)}</strong>
          <span>{formatReviewCount(restaurant.reviewCount)}</span>
        </section>
        {reviews.length === 0 ? (
          <section className="restaurant-reviews-empty">
            <MessageCircle />
            <strong>Отзывов пока нет</strong>
            <p>Первый отзыв можно оставить в разделе «Мои заказы» после оформления заказа.</p>
          </section>
        ) : (
          <section className="restaurant-review-list" aria-label={`Отзывы о ${restaurant.name}`}>
            {reviews.map((review) => (
              <article className="restaurant-review-card" key={review.id}>
                <header>
                  <strong>{review.clientName || 'Клиент WayYaam'}</strong>
                  <span><Star /> {review.rating.toFixed(1)}</span>
                </header>
                <p>{review.comment}</p>
                <time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString('ru-RU')}</time>
              </article>
            ))}
          </section>
        )}
        <Link className="restaurant-primary-button restaurant-primary-button--soft" to={`/r/${restaurant.slug}`}>Вернуться в меню</Link>
      </main>
    </>
  );
}

function CartPage({
  snapshot,
  restaurant
}: {
  snapshot: ClientPlatformSnapshot;
  restaurant: ClientRestaurant;
}) {
  const dishes = getRestaurantDishes(snapshot, restaurant.slug);
  const lines = useClientPlatformStore((state) => selectRestaurantCart(state.carts, restaurant.slug));
  const increment = useClientPlatformStore((state) => state.addDish);
  const decrement = useClientPlatformStore((state) => state.decrementDish);
  const cartSummary = calculateCartSummary(lines, dishes, 0);
  const currentDraft = selectCheckoutDraft(useClientPlatformStore((state) => state.checkoutDrafts), restaurant.slug);
  const summary = { ...cartSummary, requiresQuote: getDeliveryPricing(restaurant, currentDraft, cartSummary).requiresQuote };
  const intake = useOrderIntake(restaurant.slug);
  const checkoutPath = `/r/${restaurant.slug}/checkout`;
  const checkoutTarget = hasStoredClientSession()
    ? checkoutPath
    : buildClientAuthPath(checkoutPath);

  return (
    <>
      <RestaurantTopbar restaurant={restaurant} title="Корзина" />
      <main className="restaurant-flow">
        {lines.length === 0 ? (
          <EmptyState title="Корзина пуста" linkTo={`/r/${restaurant.slug}`} linkText="Вернуться в каталог" />
        ) : (
          <>
            <CartLineList lines={lines} dishes={dishes} restaurantSlug={restaurant.slug} onIncrement={increment} onDecrement={decrement} />
            <CartTotal summary={summary} />
            {intake.notice && <p role="status">{intake.notice}</p>}
            {intake.accepting && <Link className="restaurant-primary-button" to={checkoutTarget}>
              {hasStoredClientSession() ? 'Оформить заказ' : 'Войти или зарегистрироваться'}
            </Link>}
          </>
        )}
      </main>
    </>
  );
}

function CartLineList({
  lines,
  dishes,
  restaurantSlug,
  onIncrement,
  onDecrement
}: {
  lines: ClientCartLine[];
  dishes: ClientDish[];
  restaurantSlug: string;
  onIncrement: (restaurantSlug: string, dishId: string) => void;
  onDecrement: (restaurantSlug: string, dishId: string) => void;
}) {
  return (
    <div className="cart-lines">
      {lines.map((line) => {
        const dish = dishes.find((item) => item.id === line.dishId);
        if (!dish) return null;

        return (
          <article className="cart-line" key={line.dishId}>
            <SafeImage src={dish.imageUrl} alt="" style={{ filter: getPhotoQualityFilter(dish.photoQuality) }} />
            <span>
              <strong>{dish.name}</strong>
              <small>{line.quantity} x {formatPrice(dish.price)}</small>
            </span>
            <div className="quantity-stepper">
              <button type="button" onClick={() => onDecrement(restaurantSlug, dish.id)} aria-label="Уменьшить количество">
                <Minus />
              </button>
              <b>{line.quantity}</b>
              <button type="button" onClick={() => onIncrement(restaurantSlug, dish.id)} aria-label="Увеличить количество">
                <Plus />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function CartTotal({ summary }: { summary: { subtotal: number; deliveryFee: number; total: number; requiresQuote?: boolean } }) {
  return (
    <section className="cart-total">
      <span>
        <small>Сумма блюд</small>
        <b>{formatPrice(summary.subtotal)}</b>
      </span>
      {summary.requiresQuote ? <span><small>Доставка</small><b>По тарифу курьера</b></span> : summary.deliveryFee > 0 && (
        <span>
          <small>Доставка</small>
          <b>{formatPrice(summary.deliveryFee)}</b>
        </span>
      )}
      <strong>
        {summary.requiresQuote ? 'Итого без доставки' : 'Итого'}
        <b>{formatPrice(summary.total)}</b>
      </strong>
    </section>
  );
}

function CheckoutPage({
  snapshot,
  restaurant
}: {
  snapshot: ClientPlatformSnapshot;
  restaurant: ClientRestaurant;
}) {
  const navigate = useNavigate();
  const profile = useClientPlatformStore((state) => state.profile);
  const saveProfile = useClientPlatformStore((state) => state.saveProfile);
  const drafts = useClientPlatformStore((state) => state.checkoutDrafts);
  const updateDraft = useClientPlatformStore((state) => state.updateCheckoutDraft);
  const selectedCityId = useClientPlatformStore((state) => state.selectedCityId);
  const setSelectedCity = useClientPlatformStore((state) => state.setSelectedCity);
  const setOrderType = useClientPlatformStore((state) => state.setDraftOrderType);
  const draft = selectCheckoutDraft(drafts, restaurant.slug);
  const selectedCity = snapshot.cities.find((city) => city.id === selectedCityId);
  const savedCatalogFilters = useClientPlatformStore(state => state.catalogFilters);
  const filters = new URLSearchParams(savedCatalogFilters);
  const pickedDelivery = readCatalogDeliveryAddress(savedCatalogFilters);
  const destination = filters.get('place') ?? '';
  const settlement = areasByName.get(destination)?.type !== 'district' ? destination : '';
  const checkoutSettlement = pickedDelivery && pickedDelivery.key !== draft.catalogDeliveryAddressKey ? pickedDelivery.settlement : resolveCheckoutSettlement(settlement || selectedCity?.name || '', draft.deliverySettlement);
  const [settlementInput, setSettlementInput] = useState(checkoutSettlement);
  const supportedOrderTypes = restaurant.orderTypes;
  const activeOrderType = supportedOrderTypes.includes(draft.orderType)
    ? draft.orderType
    : supportedOrderTypes[0] ?? 'pickup';
  const lines = useClientPlatformStore((state) => selectRestaurantCart(state.carts, restaurant.slug));
  const dishes = getRestaurantDishes(snapshot, restaurant.slug);
  const cartSummary = calculateCartSummary(lines, dishes, 0);
  const currentDraft = selectCheckoutDraft(useClientPlatformStore((state) => state.checkoutDrafts), restaurant.slug);
  const summary = { ...cartSummary, requiresQuote: getDeliveryPricing(restaurant, currentDraft, cartSummary).requiresQuote };
  const increment = useClientPlatformStore((state) => state.addDish);
  const decrement = useClientPlatformStore((state) => state.decrementDish);
  const hasClientAccount = hasStoredClientSession();
  const [isClientSessionReady, setIsClientSessionReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    void restoreClientAccountSession().then((session) => {
      if (!isMounted) return;
      if (!session) {
        navigate(buildClientAuthPath(`/r/${restaurant.slug}/checkout`), { replace: true });
        return;
      }
      saveProfile({ name: session.name, phone: session.phone });
      setIsClientSessionReady(true);
    });

    return () => {
      isMounted = false;
    };
  }, [hasClientAccount, navigate, restaurant.slug, saveProfile]);

  if (!isClientSessionReady) {
    return (
      <>
        <RestaurantTopbar restaurant={restaurant} title="Оформление заказа" />
        <main className="restaurant-flow">
          <section className="flow-section" aria-live="polite">
            <h2>Проверяем личный кабинет</h2>
            <p>Для заказа нужно один раз войти или создать аккаунт с паролем.</p>
          </section>
        </main>
      </>
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const usePickedAddress = activeOrderType === 'delivery' && pickedDelivery &&
      pickedDelivery.key !== draft.catalogDeliveryAddressKey &&
      placeKey(settlementInput) === placeKey(pickedDelivery.settlement);
    updateDraft(restaurant.slug, {
      orderType: activeOrderType,
      deliverySettlement: settlementInput.trim(),
      ...(usePickedAddress ? {
        catalogDeliveryAddressKey: pickedDelivery.key,
        deliveryAddress: pickedDelivery.address,
        addressId: '',
        deliveryLat: pickedDelivery.point?.lat ?? null,
        deliveryLng: pickedDelivery.point?.lng ?? null,
        deliveryAccuracyM: null,
        deliveryEntrance: '',
        deliveryFloor: '',
        deliveryApartment: '',
        deliveryIntercomCode: '',
        deliveryLandmark: '',
        deliveryComment: ''
      } : {})
    });
    saveProfile({ name: draft.clientName || profile.name, phone: draft.clientPhone || profile.phone });
    navigate(activeOrderType === 'delivery' ? `/r/${restaurant.slug}/address` : `/r/${restaurant.slug}/payment`);
  };

  return (
    <>
      <RestaurantTopbar restaurant={restaurant} title="Оформление заказа" />
      <form className="restaurant-flow" onSubmit={submit}>
        <div className="segment-control">
          {supportedOrderTypes.map((orderType) => (
            <button
              className={activeOrderType === orderType ? 'is-active' : ''}
              type="button"
              onClick={() => setOrderType(restaurant.slug, orderType)}
              key={orderType}
            >
              {orderTypeLabels[orderType]}
            </button>
          ))}
        </div>

        {activeOrderType === 'dine_in' && (
          <section className="flow-section">
            <h2>Выбор кабинки</h2>
            <div className="booth-grid">
              {['Кабинка №1', 'Кабинка №2', 'Большая кабинка'].map((booth) => (
                <button
                  className={draft.boothName === booth ? 'is-active' : ''}
                  type="button"
                  onClick={() => updateDraft(restaurant.slug, { boothName: booth })}
                  key={booth}
                >
                  <strong>{booth}</strong>
                  <small>до {booth === 'Большая кабинка' ? 10 : 4} гостей</small>
                </button>
              ))}
            </div>
          </section>
        )}

        {activeOrderType === 'delivery' && (
          <section className="flow-section">
            <label className="field-label">
              <span>Село или город доставки</span>
              <PlaceInput
                value={settlementInput}
                places={snapshot.cities.map((city) => city.name)}
                onValueChange={(nextSettlement) => {
                  setSettlementInput(nextSettlement);
                  const nextCity = snapshot.cities.find((city) => city.name === nextSettlement);
                  if (nextCity) setSelectedCity(nextCity.id);
                  updateDraft(restaurant.slug, { deliverySettlement: nextSettlement });
                }}
                required
              />
            </label>
            <h2>Контакты</h2>
            <label className="field-label">
              <span>Имя</span>
              <input
                required
                value={draft.clientName || profile.name}
                onChange={(event) => updateDraft(restaurant.slug, { clientName: event.target.value })}
                placeholder="Ваше имя"
              />
            </label>
            <label className="field-label">
              <span>Номер телефона</span>
              <input
                required
                value={draft.clientPhone || profile.phone}
                onChange={(event) => updateDraft(restaurant.slug, { clientPhone: event.target.value })}
                placeholder="+7"
                type="tel"
              />
            </label>
          </section>
        )}

        <section className="flow-section">
          <h2>Ваш заказ</h2>
          <CartLineList
            lines={lines}
            dishes={dishes}
            restaurantSlug={restaurant.slug}
            onIncrement={increment}
            onDecrement={decrement}
          />
          <CartTotal summary={summary} />
        </section>

        <button className="restaurant-primary-button" type="submit" disabled={summary.quantity === 0}>
          Далее
        </button>
      </form>
    </>
  );
}

function AddressPage({ restaurant }: { restaurant: ClientRestaurant }) {
  const navigate = useNavigate();
  const addresses = useClientPlatformStore((state) => state.addresses);
  const addAddress = useClientPlatformStore((state) => state.addAddress);
  const selectAddress = useClientPlatformStore((state) => state.selectDraftAddress);
  const drafts = useClientPlatformStore((state) => state.checkoutDrafts);
  const updateDraft = useClientPlatformStore((state) => state.updateCheckoutDraft);
  const draft = selectCheckoutDraft(drafts, restaurant.slug);
  const [tab, setTab] = useState<'address' | 'map'>('address');
  const [newAddress, setNewAddress] = useState('');
  const [geoError, setGeoError] = useState('');
  const { locateHouse, cancelPointLookup, pointMessage, mapGuide } = useDeliveryHousePoint();
  useEffect(() => {
    if (mapGuide) setTab('map');
  }, [mapGuide]);
  const catalogFilters = useClientPlatformStore(state => state.catalogFilters);
  const checkedPrefill = useRef('');
  useEffect(() => {
    const picked = readCatalogDeliveryAddress(catalogFilters);
    if (!picked || checkedPrefill.current === picked.key || picked.key !== draft.catalogDeliveryAddressKey ||
        draft.deliveryAddress !== picked.address || draft.deliveryLat !== null) return;
    checkedPrefill.current = picked.key;
    void locateHouse(picked.settlement, picked.address, ({ lat, lng }) =>
      updateDraft(restaurant.slug, { deliveryLat: lat, deliveryLng: lng, deliveryAccuracyM: null }));
  }, [catalogFilters, draft.catalogDeliveryAddressKey, draft.deliveryAddress, draft.deliveryLat, locateHouse, restaurant.slug, updateDraft]);
  const [liveFix,setLiveFix] = useState<DeliveryCoordinates|null>(null);
  const [addressHint,setAddressHint] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const locationSessionRef = useRef<{ watchId: number | null; timeoutId: number | null }>({
    watchId: null,
    timeoutId: null
  });

  const clearLocationSession = useCallback(() => {
    const { watchId, timeoutId } = locationSessionRef.current;
    if (watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId);
    }
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
    locationSessionRef.current = { watchId: null, timeoutId: null };
  }, []);

  const fillPointAddress = useCallback(async (lat:number,lng:number,initial:string) => {
    try {
      const result=await resolveDeliveryPoint({lat,lng});
      const current=useClientPlatformStore.getState().checkoutDrafts[restaurant.slug];
      if(current?.deliveryLat!==lat || current.deliveryLng!==lng || current.deliveryAddress!==initial)return;
      setAddressHint(result.hasHouse ? '' : 'Карта не указала номер дома. Допишите его в поле адреса.');
      const patch={deliverySettlement:result.settlement,deliveryAddress:result.address || result.settlement};
      updateDraft(restaurant.slug,patch);
    } catch { /* The selected coordinates remain usable without an address match. */ }
  }, [restaurant.slug,updateDraft]);
  const applyClientCoordinates = useCallback(
    (coordinates: DeliveryCoordinates) => {
      const { lat, lng, accuracyM } = normalizeDeliveryCoordinates(coordinates);
      updateDraft(restaurant.slug, {
        deliveryLat: lat,
        deliveryLng: lng,
        deliveryAccuracyM: accuracyM,
        deliveryAddress: draft.deliveryAddress || `${lat}, ${lng}`
      });
      void fillPointAddress(lat,lng,draft.deliveryAddress || `${lat}, ${lng}`);
      setTab('map');

      if (accuracyM > DELIVERY_TARGET_ACCURACY_M) {
        setGeoError(getDeliveryLowAccuracyMessage(accuracyM));
      }
    },
    [draft.deliveryAddress, restaurant.slug, updateDraft]
  );

  const locateClient = () => {
    cancelPointLookup();
    if (!navigator.geolocation) {
      setGeoError('Геолокация недоступна в этом браузере.');
      return;
    }

    clearLocationSession();
    setLiveFix(null);
    setAddressHint('');
    setIsLocating(true);
    setGeoError('');

    let bestCoordinates: DeliveryCoordinates | null = null;
    let finished = false;

    const finish = (coordinates: DeliveryCoordinates | null, message = '') => {
      if (finished) return;
      finished = true;
      clearLocationSession();

      if (coordinates) {
        applyClientCoordinates(coordinates);
      } else {
        setGeoError(message || 'Не удалось получить геолокацию. Проверьте разрешение браузера.');
      }

      setIsLocating(false);
    };

    const handlePosition = (position: GeolocationPosition) => {
      bestCoordinates = chooseMoreAccuratePosition(bestCoordinates, position.coords);
      setLiveFix(bestCoordinates);

      if (deliveryPositionIsAccurateEnough(bestCoordinates, DELIVERY_TARGET_ACCURACY_M)) {
        finish(bestCoordinates);
      }
    };

    const handleError = (error: GeolocationPositionError) => {
      if (bestCoordinates) {
        finish(bestCoordinates);
        return;
      }
      finish(null, getDeliveryGeolocationErrorMessage(error));
    };

    try {
      const watchId = navigator.geolocation.watchPosition(
        handlePosition,
        handleError,
        DELIVERY_GEOLOCATION_OPTIONS
      );
      const timeoutId = window.setTimeout(
        () => finish(bestCoordinates, deliveryGeolocationTimeoutMessage),
        DELIVERY_LOCATION_TIMEOUT_MS + 1_000
      );
      locationSessionRef.current = { watchId, timeoutId };
    } catch {
      finish(null, 'Не удалось запустить геолокацию. Проверьте разрешение браузера.');
    }
  };

  useEffect(() => clearLocationSession, [clearLocationSession]);

  const selectMapPoint = ({ lat, lng }: { lat: number; lng: number }) => {
    cancelPointLookup();
    clearLocationSession();
    setIsLocating(false);
    const nextLat = Number(lat.toFixed(7));
    const nextLng = Number(lng.toFixed(7));
    setGeoError('');
    updateDraft(restaurant.slug, {
      deliveryLat: nextLat,
      deliveryLng: nextLng,
      deliveryAccuracyM: null,
      deliveryAddress: draft.deliveryAddress || `${nextLat}, ${nextLng}`
    });
      void fillPointAddress(nextLat,nextLng,draft.deliveryAddress || `${nextLat}, ${nextLng}`);
  };

  const selectSearchedMapPoint = (result: DeliveryLocationSearchResult) => {
    updateDraft(restaurant.slug, { deliveryAddress: result.label });
  };

  const saveNewAddress = () => {
    if (!newAddress.trim()) return;
    if (draft.deliveryLat === null || draft.deliveryLng === null) {
      setGeoError('Укажите точку на карте, чтобы сохранить адрес.');
      return;
    }
    const address: ClientAddress = {
      id: `address-${Date.now().toString(36)}`,
      title: 'Новый адрес',
      addressLine: newAddress.trim(),
      lat: draft.deliveryLat,
      lng: draft.deliveryLng,
      accuracyM: draft.deliveryAccuracyM,
      entrance: draft.deliveryEntrance,
      floor: draft.deliveryFloor,
      apartment: draft.deliveryApartment,
      intercomCode: draft.deliveryIntercomCode,
      landmark: draft.deliveryLandmark,
      comment: draft.deliveryComment,
      isDefault: true
    };
    addAddress(address);
    selectAddress(restaurant.slug, address);
    setNewAddress('');
  };

  return (
    <>
      <RestaurantTopbar restaurant={restaurant} title="Адрес доставки" />
      <main className="restaurant-flow">
        <section className="flow-section">
          <button className="secondary-flow-button" type="button" onClick={locateClient} disabled={isLocating}>
            <LocateFixed />
            {isLocating ? 'Определяем...' : 'Определить моё местоположение'}
          </button>
          <small className="location-hint">
            {draft.deliveryLat !== null && draft.deliveryLng !== null ? `${draft.deliveryLat.toFixed(7)}, ${draft.deliveryLng.toFixed(7)}` : 'Точка доставки не выбрана'}
            {draft.deliveryAccuracyM ? ` · точность ${draft.deliveryAccuracyM} м` : ''}
          </small>
          {draft.deliveryAccuracyM && draft.deliveryAccuracyM > 100 && (
            <p className="geo-warning">Точность слабая. Проверьте точку и адрес перед оплатой.</p>
          )}
          {pointMessage && <p role="status">{pointMessage}</p>}
          {geoError && <p className="geo-warning">{geoError}</p>}
        </section>

        <div className="segment-control">
          <button className={tab === 'address' ? 'is-active' : ''} type="button" onClick={() => setTab('address')}>
            Адрес
          </button>
          <button className={tab === 'map' ? 'is-active' : ''} type="button" onClick={() => setTab('map')}>
            На карте
          </button>
        </div>

        {tab === 'address' ? (
          <section className="flow-section">
            <div className="address-list">
              {addresses.map((address) => (
                <button
                  className={draft.addressId === address.id ? 'address-card is-active' : 'address-card'}
                  type="button"
                  onClick={() => { cancelPointLookup(); selectAddress(restaurant.slug, address); }}
                  key={address.id}
                >
                  <span>
                    <strong>{address.title}</strong>
                    <small>{address.addressLine}</small>
                  </span>
                  {draft.addressId === address.id ? <Check /> : <span />}
                </button>
              ))}
            </div>
            <label className="field-label">
              <span>Добавить новый адрес</span>
              <input value={newAddress} onChange={(event) => setNewAddress(event.target.value)} placeholder="Улица, дом, квартира" />
            </label>
            <div className="address-details-grid">
              <label className="field-label">
                <span>Подъезд</span>
                <input value={draft.deliveryEntrance} onChange={(event) => updateDraft(restaurant.slug, { deliveryEntrance: event.target.value })} />
              </label>
              <label className="field-label">
                <span>Этаж</span>
                <input value={draft.deliveryFloor} onChange={(event) => updateDraft(restaurant.slug, { deliveryFloor: event.target.value })} />
              </label>
              <label className="field-label">
                <span>Квартира</span>
                <input value={draft.deliveryApartment} onChange={(event) => updateDraft(restaurant.slug, { deliveryApartment: event.target.value })} />
              </label>
              <label className="field-label">
                <span>Домофон</span>
                <input value={draft.deliveryIntercomCode} onChange={(event) => updateDraft(restaurant.slug, { deliveryIntercomCode: event.target.value })} />
              </label>
            </div>
            <label className="field-label">
              <span>Ориентир</span>
              <input value={draft.deliveryLandmark} onChange={(event) => updateDraft(restaurant.slug, { deliveryLandmark: event.target.value })} placeholder="Например: вход со двора" />
            </label>
            <button className="secondary-flow-button" type="button" onClick={saveNewAddress}>
              <Plus />
              Сохранить адрес
            </button>
          </section>
        ) : (
          <section className="map-panel">
            <DeliveryMapPicker
              lat={(isLocating ? liveFix?.latitude : null) ?? draft.deliveryLat ?? mapGuide?.center?.lat ?? restaurant.lat ?? 43.3184}
              lng={(isLocating ? liveFix?.longitude : null) ?? draft.deliveryLng ?? mapGuide?.center?.lng ?? restaurant.lng ?? 45.6927}
              initialZoom={mapGuide?.zoom}
              needsPoint={!(isLocating && liveFix) && Boolean(mapGuide) && draft.deliveryLat === null}
              guideLabel={mapGuide?.label}
              accuracyM={isLocating ? liveFix?.accuracy ?? null : draft.deliveryAccuracyM}
              isLocating={isLocating}
              error={geoError}
              onLocate={locateClient}
              onChange={selectMapPoint}
              onSearchSelect={selectSearchedMapPoint}
            />
          </section>
        )}

        <div className="field-label">
          <span>Адрес</span>
          {addressHint && <small role="status">{addressHint}</small>}
              <DeliveryAddressInput
            value={draft.deliveryAddress}
            settlement={draft.deliverySettlement}
            onChange={address => {
                  setAddressHint('');
              cancelPointLookup();
              updateDraft(restaurant.slug, { deliveryAddress: address });
            }}
            onPick={result => {
              clearLocationSession();
              setIsLocating(false);
              updateDraft(restaurant.slug, {
                deliverySettlement: result.settlement,
                deliveryAddress: result.detail,
                ...(result.detail !== draft.deliveryAddress || result.settlement !== draft.deliverySettlement
                  ? { addressId: '', deliveryLat: null, deliveryLng: null, deliveryAccuracyM: null } : {})
              });
              void locateHouse(result.settlement, result.detail, ({ lat, lng }) =>
                updateDraft(restaurant.slug, { deliveryLat: lat, deliveryLng: lng, deliveryAccuracyM: null }));
            }}
          />
        </div>

        <label className="field-label">
          <span>Комментарий курьеру</span>
          <textarea
            value={draft.deliveryComment}
            onChange={(event) => updateDraft(restaurant.slug, { deliveryComment: event.target.value })}
            placeholder="Позвоните перед подъездом"
          />
        </label>
        <button className="restaurant-primary-button" type="button" onClick={() => navigate(`/r/${restaurant.slug}/payment`)}>
          Продолжить
        </button>
      </main>
    </>
  );
}

function PaymentPage({
  snapshot,
  restaurant
}: {
  snapshot: ClientPlatformSnapshot;
  restaurant: ClientRestaurant;
}) {
  const terms = getBusinessTerms(restaurant.businessType);
  const navigate = useNavigate();
  const drafts = useClientPlatformStore((state) => state.checkoutDrafts);
  const setPaymentMethod = useClientPlatformStore((state) => state.setDraftPaymentMethod);
  const draft = selectCheckoutDraft(drafts, restaurant.slug);
  const paymentSettings = getPaymentSettings(snapshot, restaurant.slug);
  const allowedMethods = restaurant.paymentMethods.filter((method) => {
    if (method === 'qr') return paymentSettings.enableQr;
    if (method === 'bank_transfer') return paymentSettings.enableBankTransfer;
    return paymentSettings.enableCash;
  });
  const selectedMethod = allowedMethods.includes(draft.paymentMethod) ? draft.paymentMethod : allowedMethods[0] ?? 'cash';
  const lines = useClientPlatformStore((state) => selectRestaurantCart(state.carts, restaurant.slug));
  const dishes = getRestaurantDishes(snapshot, restaurant.slug);
  const summaryWithoutDelivery = calculateCartSummary(lines, dishes, 0);
  const pricing = getDeliveryPricing(restaurant, draft, summaryWithoutDelivery);
  const summary = { ...summaryWithoutDelivery, ...pricing, total: summaryWithoutDelivery.subtotal + pricing.deliveryFee };

  return (
    <>
      <RestaurantTopbar restaurant={restaurant} title="Способ оплаты" />
      <main className="restaurant-flow">
        <section className="payment-total">
          <span>{summary.requiresQuote ? 'Сумма без доставки' : 'К оплате'}</span>
          <strong>{formatPrice(summary.total)}</strong>
          {summary.requiresQuote && <small>Доставка: По тарифу курьера</small>}
        </section>
        <div className="payment-method-list">
          {allowedMethods.map((method) => (
            <button
              className={selectedMethod === method ? 'payment-method is-active' : 'payment-method'}
              type="button"
              onClick={() => setPaymentMethod(restaurant.slug, method)}
              key={method}
            >
              {method === 'qr' ? <QrCode /> : method === 'bank_transfer' ? <Building2 /> : <Banknote />}
              <span>
                <strong>{paymentMethodLabels[method]}</strong>
                <small>{method === 'cash' ? 'Оплата при получении' : `${terms.place} подтвердит оплату вручную`}</small>
              </span>
            </button>
          ))}
        </div>
        <button
          className="restaurant-primary-button"
          type="button"
          onClick={() => {
            setPaymentMethod(restaurant.slug, selectedMethod);
            navigate(`/r/${restaurant.slug}/payment/confirm`);
          }}
        >
          Перейти к оплате
        </button>
      </main>
    </>
  );
}

function PaymentConfirmPage({
  snapshot,
  restaurant
}: {
  snapshot: ClientPlatformSnapshot;
  restaurant: ClientRestaurant;
}) {
  const navigate = useNavigate();
  const drafts = useClientPlatformStore((state) => state.checkoutDrafts);
  const profile = useClientPlatformStore((state) => state.profile);
  const submitOrder = useClientPlatformStore((state) => state.submitOrder);
  const orderConsent = useClientPlatformStore((state) => state.orderConsent);
  const recordOrderConsent = useClientPlatformStore((state) => state.recordOrderConsent);
  const draft = selectCheckoutDraft(drafts, restaurant.slug);
  const paymentSettings = getPaymentSettings(snapshot, restaurant.slug);
  const lines = useClientPlatformStore((state) => selectRestaurantCart(state.carts, restaurant.slug));
  const dishes = getRestaurantDishes(snapshot, restaurant.slug);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const hasCurrentOrderConsent = orderConsent?.version === CLIENT_ORDER_CONSENT_VERSION;
  const [acceptedOrderData, setAcceptedOrderData] = useState(hasCurrentOrderConsent);
  const [acceptedOrderTransfer, setAcceptedOrderTransfer] = useState(hasCurrentOrderConsent);
  const submitLockRef = useRef(false);
  const orderAttemptRef = useRef<{ fingerprint: string; idempotencyKey: string } | null>(null);
  const summaryWithoutDelivery = calculateCartSummary(lines, dishes, 0);
  const pricing = getDeliveryPricing(restaurant, draft, summaryWithoutDelivery);
  const summary = { ...summaryWithoutDelivery, ...pricing, total: summaryWithoutDelivery.subtotal + pricing.deliveryFee };
  const orderItems = lines.flatMap((line) => {
    const dish = dishes.find((item) => item.id === line.dishId);
    return dish ? [{ dishId: dish.id, name: dish.name, price: dish.price, quantity: line.quantity }] : [];
  });
  const getOrderIdempotencyKey = () => {
    const fingerprint = JSON.stringify({
      restaurantSlug: restaurant.slug,
      orderType: draft.orderType,
      paymentMethod: draft.paymentMethod,
      clientName: (draft.clientName || profile.name).trim(),
      clientPhone: (draft.clientPhone || profile.phone).replace(/\D/g, ''),
      deliveryAddress: draft.orderType === 'delivery' ? draft.deliveryAddress.trim() : '',
      boothName: draft.orderType === 'dine_in' ? draft.boothName.trim() : '',
      lines: lines
        .map((line) => ({ dishId: line.dishId, quantity: Math.max(1, line.quantity) }))
        .sort((left, right) => left.dishId.localeCompare(right.dishId))
    });

    if (orderAttemptRef.current?.fingerprint !== fingerprint) {
      orderAttemptRef.current = {
        fingerprint,
        idempotencyKey: createRestaurantOrderIdempotencyKey(fingerprint)
      };
    }

    return orderAttemptRef.current.idempotencyKey;
  };

  const confirmPayment = async () => {
    if (!acceptedOrderData || !acceptedOrderTransfer) {
      setOrderError('Подтвердите оба обязательных согласия перед оформлением заказа.');
      return;
    }
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    setOrderError('');
    let orderId = '';

    try {
      const remoteOrderId = await createClientPlatformOrder({
        restaurant,
        profile,
        draft,
        lines,
        dishes,
        subtotal: summary.subtotal,
        deliveryFee: summary.deliveryFee,
        total: summary.total,
        idempotencyKey: getOrderIdempotencyKey()
      });
      orderId = requireSavedRestaurantOrderId(remoteOrderId);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'неизвестная ошибка';
      setOrderError(isOrderIntakePausedError(error) ? orderIntakePausedMessage : `Заказ не создан в системе ресторана. Supabase: ${message}`);
      return;
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }

    const order = buildOrderAfterClientPaymentNotice({
      id: orderId,
      restaurantSlug: restaurant.slug,
      restaurantName: restaurant.name,
      orderType: draft.orderType,
      deliveryProvider: draft.orderType === 'delivery' ? restaurant.deliveryProvider : draft.orderType === 'pickup' ? 'pickup' : 'dine_in',
      paymentMethod: draft.paymentMethod,
      totalAmount: summary.total,
      addressLine: draft.orderType === 'delivery' ? draft.deliveryAddress : draft.boothName,
      deliveryLat: draft.orderType === 'delivery' ? draft.deliveryLat : null,
      deliveryLng: draft.orderType === 'delivery' ? draft.deliveryLng : null,
      clientName: draft.clientName || profile.name,
      clientPhone: draft.clientPhone || profile.phone,
      items: orderItems,
      estimatedTimeMin: restaurant.deliveryTimeFrom,
      estimatedTimeMax: restaurant.deliveryTimeTo
    });

    recordOrderConsent();
    submitOrder(order);
    navigate(`/r/${restaurant.slug}/order/${order.id}`);
  };

  return (
    <>
      <RestaurantTopbar restaurant={restaurant} title="Оплата заказа" />
      <main className="restaurant-flow payment-confirm">
        <p>{summary.requiresQuote ? 'Сумма без доставки' : 'Сумма к оплате'}</p>
        <strong>{formatPrice(summary.total)}</strong>
        {summary.requiresQuote && <p>Доставка: По тарифу курьера</p>}
        {draft.paymentMethod === 'qr' && paymentSettings.qrImageUrl && <img className="qr-image" src={paymentSettings.qrImageUrl} alt="QR-код оплаты" />}
        {draft.paymentMethod !== 'cash' && (
          <section className="payment-requisites">
            <span>{paymentSettings.recipientFullName}</span>
            <span>{paymentSettings.bankName}</span>
            <span>{paymentSettings.recipientPhone}</span>
            <small>{paymentSettings.paymentComment}</small>
          </section>
        )}
        <section className="legal-checkboxes" aria-label="Согласия для заказа">
          <label className="legal-checkbox">
            <input type="checkbox" checked={acceptedOrderData} onChange={(event) => setAcceptedOrderData(event.target.checked)} />
            <span>Даю <a href={legalDocuments.clientConsent} target="_blank" rel="noreferrer">согласие на обработку данных</a> этого заказа.</span>
          </label>
          <label className="legal-checkbox">
            <input type="checkbox" checked={acceptedOrderTransfer} onChange={(event) => setAcceptedOrderTransfer(event.target.checked)} />
            <span>Разрешаю <a href={legalDocuments.orderTransferConsent} target="_blank" rel="noreferrer">передать данные выбранному ресторану и назначенному водителю</a> для исполнения заказа.</span>
          </label>
        </section>
        {orderError && <small className="form-error">{orderError}</small>}
        <button className="restaurant-primary-button" type="button" onClick={() => void confirmPayment()} disabled={summary.quantity === 0 || isSubmitting || !acceptedOrderData || !acceptedOrderTransfer}>
          {isSubmitting ? 'Отправляем заказ...' : draft.paymentMethod === 'cash' ? 'Подтвердить заказ' : 'Я оплатил(а) заказ'}
        </button>
      </main>
    </>
  );
}

function OrderStatusPage({
  snapshot,
  restaurant,
  orderId
}: {
  snapshot: ClientPlatformSnapshot;
  restaurant: ClientRestaurant;
  orderId?: string;
}) {
  const terms = getBusinessTerms(restaurant.businessType);
  const orders = useClientPlatformStore((state) => state.orders);
  const syncOrderPatch = useClientPlatformStore((state) => state.syncOrderPatch);
  const profile = useClientPlatformStore((state) => state.profile);
  const order = selectClientOrderForStatus(orders, restaurant.slug, orderId);
  const restaurantImage = snapshot.restaurants.find((item) => item.slug === restaurant.slug)?.coverUrl;
  const [isConfirmingReceipt, setIsConfirmingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [showReceiptReview, setShowReceiptReview] = useState(false);
  const [receiptReviewRating, setReceiptReviewRating] = useState(5);
  const [receiptReviewComment, setReceiptReviewComment] = useState('');
  const [receiptReviewMessage, setReceiptReviewMessage] = useState('');
  const [isReceiptReviewSending, setIsReceiptReviewSending] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);

  useEffect(() => {
    if (!order?.id) return undefined;

    return subscribeClientOrderRealtime(order.id, (patch) => {
      syncOrderPatch(order.id, mergeClientOrderRealtimePatch({
        status: resolveClientOrderRealtimeStatus(patch.status, patch.deliveryStatus),
        paymentStatus: patch.paymentStatus,
        driverName: patch.driverName,
        driverPhone: patch.driverPhone,
        driverLat: patch.driverLat,
        driverLng: patch.driverLng,
        driverLocationAt: patch.driverLocationAt,
        driverHandedToClientAt: patch.driverHandedToClientAt,
        clientReceivedAt: patch.clientReceivedAt
      }));
    });
  }, [order?.id, syncOrderPatch]);

  const confirmReceipt = async () => {
    if (!order || isConfirmingReceipt) return;
    setReceiptError('');
    setIsConfirmingReceipt(true);
    try {
      const handoffState = await confirmClientOrderReceipt(order.id);
      syncOrderPatch(order.id, handoffState);
    } catch (error) {
      setReceiptError(error instanceof Error ? error.message : 'Не удалось подтвердить получение заказа.');
    } finally {
      setIsConfirmingReceipt(false);
    }
  };

  const submitReceiptReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!order || isReceiptReviewSending) return;
    setReceiptError('');
    setReceiptReviewMessage('');
    setIsReceiptReviewSending(true);
    try {
      await saveClientReview({
        orderId: order.id,
        restaurantId: restaurant.id,
        clientName: profile.name || order.clientName,
        clientPhone: profile.phone || order.clientPhone,
        rating: receiptReviewRating,
        comment: receiptReviewComment
      });
      setReceiptReviewMessage('Спасибо! Отзыв отправлен.');
      setShowReceiptReview(false);
    } catch (error) {
      setReceiptError(error instanceof Error ? error.message : 'Не удалось отправить отзыв.');
    } finally {
      setIsReceiptReviewSending(false);
    }
  };

  if (!order) {
    return (
      <>
        <RestaurantTopbar restaurant={restaurant} title="Статус заказа" />
        <main className="restaurant-flow">
          <EmptyState title="Заказ не найден" linkTo={`/r/${restaurant.slug}`} linkText="Открыть ресторан" />
        </main>
      </>
    );
  }

  return (
    <>
      <RestaurantTopbar restaurant={restaurant} title="Заказ" />
      <main className="restaurant-flow">
        <section className="order-status-head">
          <span className="restaurant-logo">{restaurant.name.slice(0, 1)}</span>
          <span>
            <strong>{getOrderPlaceName(order.restaurantName, restaurant.businessTypeRaw || restaurant.businessType)}</strong>
            <small>Заказ №{order.id}</small>
            <small>{orderTypeLabels[order.orderType]}</small>
          </span>
          {restaurantImage && <img src={restaurantImage} alt="" />}
        </section>
        <section className="status-panel">
          <small>Статус заказа</small>
          <h1>{statusLabels[order.status]}</h1>
          {order.status === 'waiting_payment_confirmation' && <p>{terms.paymentConfirmation}</p>}
          <OrderProgress status={order.status} />
        </section>
        <section className="order-detail-items" aria-label="Состав заказа">
          <h2>Состав заказа</h2>
          {order.items.map((item, index) => <div key={`${item.dishId}-${index}`}><span>{item.name} × {item.quantity}</span><strong>{formatPrice(item.price * item.quantity)}</strong></div>)}
          <div className="order-detail-items__total"><strong>Итого</strong><strong>{formatPrice(order.totalAmount)}</strong></div>
        </section>
        <section className="delivery-info">
          <h2>Информация о заказе</h2>
          <span>
            <strong>Кто доставляет</strong>
            <small>{getDeliveryProviderLabel(order.deliveryProvider, order.orderType, restaurant.businessType)}</small>
          </span>
          {order.driverName && (
            <span>
              <strong>{order.driverName}</strong>
              <span className="client-driver-contact-actions"><a href={`tel:${order.driverPhone}`}>
                <Phone />
                Позвонить
              </a><button type="button" onClick={() => setIsChatOpen(true)}><MessageCircle />Написать</button></span>
            </span>
          )}
          {order.driverName && (
            <span>
              <strong>{order.driverHandedToClientAt ? 'Водитель передал заказ' : 'Водитель в пути'}</strong>
              {order.driverLocationAt && <small>Обновлено {new Date(order.driverLocationAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</small>}
            </span>
          )}
          <span>
            <strong>Время</strong>
            <small>{order.estimatedTimeMin}-{order.estimatedTimeMax} мин</small>
          </span>
          <span>
            <strong>Адрес</strong>
            <small>{order.addressLine}</small>
          </span>
        </section>
        {isChatOpen && <ClientDeliveryChat orderId={order.id} onClose={() => setIsChatOpen(false)} />}
        {order.orderType === 'delivery' && order.driverHandedToClientAt && !order.clientReceivedAt && (
          <section className="client-receipt-panel" role="dialog" aria-labelledby="client-receipt-title">
            <PackageCheck />
            <h2 id="client-receipt-title">Вы получили заказ?</h2>
            <p>Подтвердите получение, чтобы водитель мог завершить доставку.</p>
            {receiptError && <small className="form-error">{receiptError}</small>}
            <button className="client-receipt-panel__confirm" type="button" disabled={isConfirmingReceipt} onClick={() => void confirmReceipt()}>
              <Check />
              {isConfirmingReceipt ? 'Подтверждаем...' : 'Получил заказ'}
            </button>
            <a className="client-receipt-panel__problem" href={buildSupportWhatsappUrl(snapshot.supportWhatsapp)} target="_blank" rel="noreferrer">
              Сообщить о проблеме
            </a>
          </section>
        )}
        {order.orderType === 'delivery' && order.clientReceivedAt && (
          <section className="client-receipt-panel client-receipt-panel--confirmed">
            <Check />
            <h2>Получение подтверждено</h2>
            <p>Водитель теперь может завершить доставку.</p>
            {!receiptReviewMessage && (
              <button className="client-receipt-panel__review" type="button" onClick={() => setShowReceiptReview((value) => !value)}>
                <Star /> Оставить отзыв
              </button>
            )}
            {showReceiptReview && (
              <form className="order-review-form" onSubmit={(event) => void submitReceiptReview(event)}>
                <label>
                  Оценка
                  <select value={receiptReviewRating} onChange={(event) => setReceiptReviewRating(Number(event.target.value))}>
                    {[5, 4, 3, 2, 1].map((rating) => <option value={rating} key={rating}>{rating}</option>)}
                  </select>
                </label>
                <label>
                  Отзыв
                  <textarea value={receiptReviewComment} onChange={(event) => setReceiptReviewComment(event.target.value)} rows={3} />
                </label>
                {receiptError && <small className="form-error">{receiptError}</small>}
                <button type="submit" disabled={isReceiptReviewSending}>
                  {isReceiptReviewSending ? 'Отправляем...' : 'Отправить отзыв'}
                </button>
              </form>
            )}
            {receiptReviewMessage && <small className="form-success">{receiptReviewMessage}</small>}
          </section>
        )}
        <a
          className="secondary-flow-button"
          href={buildSupportWhatsappUrl(snapshot.supportWhatsapp)}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle />
          Связаться с поддержкой
        </a>
        <Link className="restaurant-primary-button restaurant-primary-button--soft" to="/">
          Вернуться на главную
        </Link>
      </main>
    </>
  );
}

function ClientDeliveryChat({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const token = getStoredClientSessionToken();
  const [messages, setMessages] = useState<OrderConversationMessage[]>([]);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { if (token) void getClientOrderConversation(token, orderId).then(setMessages).catch(() => setError('Не удалось открыть чат.')); }, [orderId, token]);
  const send = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!body.trim() || !token) return; try { await sendClientOrderConversation(token, orderId, body); setBody(''); setMessages(await getClientOrderConversation(token, orderId)); } catch { setError('Не удалось отправить сообщение.'); } };
  return <section className="client-delivery-chat" role="dialog"><header><strong>Чат с водителем</strong><button type="button" onClick={onClose}><X /></button></header><div>{messages.map((message) => <p data-own={message.senderRole === 'client'} key={message.id}>{message.body}</p>)}</div>{error && <small className="form-error">{error}</small>}<form onSubmit={send}><input value={body} onChange={(event) => setBody(event.target.value)} placeholder="Сообщение" maxLength={1000} /><button type="submit">Отправить</button></form></section>;
}

function OrderProgress({ status }: { status: ClientOrderStatus }) {
  const steps: Array<{ id: ClientOrderStatus; label: string }> = [
    { id: 'accepted', label: 'Принят' },
    { id: 'cooking', label: 'Готовится' },
    { id: 'ready', label: 'Подтверждён' },
    { id: 'assigned_driver', label: 'Курьер' },
    { id: 'picked_up', label: 'Забран' },
    { id: 'on_the_way', label: 'В пути' },
    { id: 'completed', label: 'Доставлен' }
  ];
  const normalizedStatus = status === 'payment_confirmed' ? 'accepted' : status === 'waiting_driver' ? 'ready' : status;
  const statusIndex = steps.findIndex((step) => step.id === normalizedStatus);
  const activeIndex = status === 'waiting_payment_confirmation' || status === 'new' ? 0 : Math.max(statusIndex, 0);

  return (
    <div className="order-progress">
      {steps.map((step, index) => (
        <span className={index <= activeIndex ? 'is-active' : ''} key={step.id}>
          <b>{index <= activeIndex ? <Check /> : null}</b>
          <small>{step.label}</small>
        </span>
      ))}
    </div>
  );
}

function ProfileArea({ snapshot }: { snapshot: ClientPlatformSnapshot }) {
  const location = useLocation();

  if (location.pathname === '/profile/account' || location.pathname.startsWith('/profile/account/')) {
    const field = location.pathname.slice('/profile/account/'.length);
    const title = field === 'name' ? 'Имя' : field === 'phone' ? 'Номер телефона' : field === 'password' ? 'Пароль' : 'Личные данные';
    return <div className="client-platform platform-theme"><main className="platform-page account-details-page"><PageHeader title={title} backTo={location.pathname === '/profile/account' ? '/profile' : '/profile/account'} action={<span />} /><ClientAccountDetailsPage /></main></div>;
  }

  if (location.pathname === '/profile/orders') {
    return (
      <PlatformLayout active="orders">
        <OrdersPage snapshot={snapshot} />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/profile/favorites') {
    return (
      <PlatformLayout active="profile">
        <FavoritesPage snapshot={snapshot} />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/profile/addresses') {
    return (
      <PlatformLayout active="profile">
        <AddressesPage />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/profile/payments') {
    return (
      <PlatformLayout active="profile">
        <ProfilePaymentsPage />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/profile/support') {
    return (
      <PlatformLayout active="profile">
        <SupportPage snapshot={snapshot} />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/profile/settings') {
    return (
      <PlatformLayout active="profile">
        <ClientSettingsPage />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/profile/partners') {
    return (
      <PlatformLayout active="profile">
        <PartnerEntryPage />
      </PlatformLayout>
    );
  }

  if (location.pathname === '/profile/partners/business') {
    return (
      <PlatformLayout active="profile">
        <PartnerBusinessTypePage />
      </PlatformLayout>
    );
  }

  return (
    <PlatformLayout active="profile">
      <ProfilePage />
    </PlatformLayout>
  );
}

function PartnerEntryPage() {
  return (
    <>
      <PageHeader title="Для бизнеса и курьеров" backTo="/profile" />
      <section className="profile-partner-intro">
        <h2>Работайте с WayYaam</h2>
        <p>Выберите, как вы хотите пользоваться платформой.</p>
      </section>
      <nav className="profile-menu" aria-label="Выбор направления">
        <Link to="/profile/partners/business">
          <Store />
          <span><strong>Для бизнеса</strong><small>Подать заявку для ресторана или магазина</small></span>
          <ChevronRight />
        </Link>
        <Link to="/registration-preview?start=courier">
          <Bike />
          <span><strong>Для курьеров</strong><small>Подать заявку на подключение</small></span>
          <ChevronRight />
        </Link>
      </nav>
      <p className="profile-partner-note">После регистрации сразу откроется демо-кабинет. Работа с реальными заказами станет доступна после одобрения WayYaam.</p>
    </>
  );
}

function PartnerBusinessTypePage() {
  return (
    <>
      <PageHeader title="Выберите бизнес" backTo="/profile/partners" />
      <section className="profile-partner-intro"><h2>Какой у вас бизнес?</h2><p>Выберите тип и заполните короткую заявку.</p></section>
      <nav className="profile-menu" aria-label="Тип бизнеса">
        <Link to="/registration-preview?start=restaurant"><Store /><span><strong>Ресторан</strong><small>Заведение с готовыми блюдами</small></span><ChevronRight /></Link>
        <Link to="/registration-preview?start=shop"><Building2 /><span><strong>Магазин</strong><small>Продажа товаров</small></span><ChevronRight /></Link>
      </nav>
      <p className="profile-partner-note">Обычно проверка заявки занимает до одного рабочего дня.</p>
    </>
  );
}

function ClientSettingsPage() {
  const [advertising, setAdvertising] = useState(() => window.localStorage.getItem('wayyaam:advertising-preference:1.0') === 'granted');
  return (
    <>
      <PageHeader title="Настройки" backTo="/profile" />
      <section className="client-settings-card">
        <label>
          <span><strong>Акции и предложения</strong><small>Получать рекламные уведомления WayYaam</small></span>
          <input type="checkbox" checked={advertising} onChange={(event) => {
            setAdvertising(event.target.checked);
            window.localStorage.setItem('wayyaam:advertising-preference:1.0', event.target.checked ? 'granted' : 'denied');
          }} />
        </label>
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('wayyaam:open-cookie-settings'))}>Настройки cookies</button>
      </section>
    </>
  );
}

function SupportPage({ snapshot }: { snapshot: ClientPlatformSnapshot }) {
  return (
    <>
      <PageHeader title="Поддержка" backTo="/profile" />
      <section className="empty-state client-support-card">
        <MessageCircle />
        <strong>Поддержка WayYaam</strong>
        {snapshot.supportHint && <p>{snapshot.supportHint}</p>}
        {snapshot.supportHours && <small>Время работы: {snapshot.supportHours}</small>}
        <a href={buildSupportWhatsappUrl(snapshot.supportWhatsapp)} target="_blank" rel="noreferrer">
          Написать в WhatsApp
        </a>
        {snapshot.supportPhone && <a href={`tel:${snapshot.supportPhone}`}>Позвонить: {snapshot.supportPhone}</a>}
        {snapshot.supportEmail && <a href={`mailto:${snapshot.supportEmail}`}>{snapshot.supportEmail}</a>}
        {snapshot.supportTelegram && (
          <a href={`https://t.me/${snapshot.supportTelegram.replace(/^@/, '')}`} target="_blank" rel="noreferrer">
            Telegram: {snapshot.supportTelegram}
          </a>
        )}
      </section>
    </>
  );
}

export function ProfilePage() {
  const partnerDemo = useQuery({ queryKey: ['my-partner-demo'], queryFn: getMyPartnerDemo, staleTime: 0, refetchOnMount: 'always', retry: false });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const profile = useClientPlatformStore((state) => state.profile);
  const saveProfile = useClientPlatformStore((state) => state.saveProfile);
  const [clientName, setClientName] = useState(profile.name);
  const [accountIdentifier, setAccountIdentifier] = useState(profile.phone);
  const [clientPassword, setClientPassword] = useState('');
  const [acceptedClientAgreement, setAcceptedClientAgreement] = useState(false);
  const [acceptedClientConsent, setAcceptedClientConsent] = useState(false);
  const [acceptedAdvertising, setAcceptedAdvertising] = useState(false);
  const clientAuthRequested = searchParams.get('clientAuth') === '1';
  const loginRequested = searchParams.get('login') === '1';
  const [clientAuthMode, setClientAuthMode] = useState<'login' | 'register'>(
    clientAuthRequested && !hasStoredClientSession() ? 'register' : 'login'
  );
  const [clientMessage, setClientMessage] = useState('');
  const [clientError, setClientError] = useState('');
  const [accountOpen, setAccountOpen] = useState(clientAuthRequested || loginRequested);
  const [isSavingClient, setIsSavingClient] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [clientSession, setClientSession] = useState<ClientAccountSession | null>(null);
  const [isClientSessionChecking, setIsClientSessionChecking] = useState(true);
  const items = [
    ...(partnerDemo.data ? [{ to: '/partner-demo', label: 'Мой кабинет', Icon: Building2 }] : []),
    { to: '/profile/orders', label: 'Мои заказы', Icon: ReceiptText },
    { to: '/profile/addresses', label: 'Адреса доставки', Icon: MapPin },
    { to: '/profile/favorites', label: 'Избранное', Icon: Heart },
    { to: '/profile/support', label: 'Поддержка', Icon: MessageCircle },
    { to: '/profile/settings', label: 'Настройки', Icon: SettingsIcon },
    { to: '/profile/partners', label: 'Для бизнеса и курьеров', Icon: Building2 }
  ];
  const displayName = profile.name || 'Гость WayYaam';
  const displayPhone = profile.phone || 'Телефон не указан';
  const returnToValue = searchParams.get('returnTo') ?? '';
  const clientReturnTo = returnToValue.startsWith('/') && !returnToValue.startsWith('//')
    ? returnToValue
    : '/profile';

  useEffect(() => {
    void restoreClientAccountSession().then((session) => {
      setClientSession(session);
      setIsClientSessionChecking(false);
      if (session) {
        saveProfile({ name: session.name, phone: session.phone });
        setClientName(session.name);
        setAccountIdentifier(session.phone);
        setClientMessage('Вы вошли в аккаунт');
      }
    });
  }, [saveProfile]);

  const submitAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const identifier = accountIdentifier.trim();
    const nextProfile = { name: clientName.trim(), phone: identifier };

    setClientError('');
    setClientMessage('');
    setIsSavingClient(true);

    if (!identifier || !clientPassword) {
      setClientError(clientAuthMode === 'register'
        ? 'Введите номер телефона и пароль.'
        : 'Введите телефон или почту и пароль.');
      setIsSavingClient(false);
      return;
    }
    if (clientAuthMode === 'register' && !nextProfile.name) {
      setClientError('Введите имя.');
      setIsSavingClient(false);
      return;
    }
    if (clientAuthMode === 'register' && (!acceptedClientAgreement || !acceptedClientConsent)) {
      setClientError('Для регистрации примите соглашение и отдельное согласие на обработку данных.');
      setIsSavingClient(false);
      return;
    }

    try {
      if (clientAuthMode === 'login') {
        const redirect = await resolveUnifiedLogin(identifier, clientPassword);
        if (!redirect) throw new Error('Неверный телефон, email или пароль.');
        const target = redirect === '/admin' ? '/admin/clients' : redirect === '/profile' ? clientReturnTo : redirect;
        if (redirect === '/profile') {
          const session = await restoreClientAccountSession();
          if (session) {
            saveProfile({ name: session.name, phone: session.phone });
            setClientSession(session);
            setClientName(session.name);
            setAccountIdentifier(session.phone);
          }
        }
        setClientPassword('');
        rememberPwaResumePath(target);
        navigate(target, { replace: true });
        return;
      }
      const session = await registerClientAccount({
          ...nextProfile,
          password: clientPassword,
          acceptedAgreement: acceptedClientAgreement,
          acceptedPersonalData: acceptedClientConsent,
          acceptedAdvertising
        });
      saveProfile({ name: session.name, phone: session.phone });
      setClientSession(session);
      setClientName(session.name);
      setAccountIdentifier(session.phone);
      setClientPassword('');
      window.localStorage.setItem('wayyaam:advertising-preference:1.0', acceptedAdvertising ? 'granted' : 'denied');
      setClientMessage('Аккаунт создан');
      navigate(clientReturnTo, { replace: true });
    } catch (error) {
      setClientError(error instanceof Error ? error.message : 'Не удалось войти.');
    } finally {
      setIsSavingClient(false);
    }
  };

  const logout = async () => {
    setIsSigningOut(true);
    clearPwaResumePath();
    saveProfile({ name: '', phone: '' });
    setClientName('');
    setAccountIdentifier('');
    setClientPassword('');
    setClientMessage('');
    setClientError('');
    setClientSession(null);
    setIsClientSessionChecking(false);
    setAccountOpen(false);
    await Promise.allSettled([logoutClientAccount(), signOutPlatformAdmin()]);
    setIsSigningOut(false);
    navigate('/profile', { replace: true });
  };

  if (clientAuthRequested || loginRequested) return <Navigate replace to={`${clientAuthRequested ? '/register' : '/login'}?returnTo=${encodeURIComponent(clientReturnTo)}`} />;

  return (
    <>
      <PageHeader title="Профиль" />
      {clientSession && (
      <section className="profile-identity">
        <Link className="profile-identity__summary" to="/profile/account" aria-label="Открыть личные данные">
          <span className="profile-identity__avatar" aria-hidden="true">{displayName.trim().charAt(0).toLocaleUpperCase('ru') || 'W'}</span>
          <span className="profile-identity__details"><strong>{displayName}</strong><small>{displayPhone}</small></span>
        </Link>
      </section>
      )}

      {!clientSession && accountOpen && (
        <section className="profile-account-panel">
          <button className="profile-account-close" type="button" onClick={() => setAccountOpen(false)}>Закрыть форму</button>
          <form className="profile-inline-form" onSubmit={submitAccount}>
            <div className="segment-control">
              <button
                className={clientAuthMode === 'login' ? 'is-active' : ''}
                type="button"
                onClick={() => {
                  setClientAuthMode('login');
                  setClientError('');
                }}
              >
                Войти
              </button>
              <button
                className={clientAuthMode === 'register' ? 'is-active' : ''}
                type="button"
                onClick={() => {
                  setClientAuthMode('register');
                  setClientError('');
                }}
              >
                Регистрация
              </button>
            </div>
            {clientAuthMode === 'register' && (
              <label className="field-label">
                <span>Имя</span>
                <input
                  value={clientName}
                  onChange={(event) => setClientName(event.target.value)}
                  placeholder="Ваше имя"
                  autoComplete="name"
                  required
                />
              </label>
            )}
            {(
              <>
                <label className="field-label">
                  <span>{clientAuthMode === 'login' ? 'Телефон или почта' : 'Телефон'}</span>
                  <input
                    value={accountIdentifier}
                    onChange={(event) => setAccountIdentifier(event.target.value)}
                    placeholder={clientAuthMode === 'login' ? 'Телефон или email' : '+7'}
                    inputMode={clientAuthMode === 'login' ? 'text' : 'tel'}
                    autoComplete="username"
                    required
                  />
                </label>
                <label className="field-label">
                  <span>Пароль</span>
                  <input
                    value={clientPassword}
                    onChange={(event) => setClientPassword(event.target.value)}
                    type="password"
                    autoComplete={clientAuthMode === 'register' ? 'new-password' : 'current-password'}
                    minLength={clientAuthMode === 'register' ? 6 : undefined}
                    maxLength={clientAuthMode === 'register' ? 72 : undefined}
                    required
                  />
                </label>
              </>
            )}
            {clientAuthMode === 'register' && (
              <section className="legal-checkboxes" aria-label="Условия регистрации">
                <label className="legal-checkbox">
                  <input type="checkbox" checked={acceptedClientAgreement} onChange={(event) => setAcceptedClientAgreement(event.target.checked)} required />
                  <span>Принимаю <a href={legalDocuments.agreement} target="_blank" rel="noreferrer">Пользовательское соглашение</a>.</span>
                </label>
                <label className="legal-checkbox">
                  <input type="checkbox" checked={acceptedClientConsent} onChange={(event) => setAcceptedClientConsent(event.target.checked)} required />
                  <span>Даю отдельное <a href={legalDocuments.clientConsent} target="_blank" rel="noreferrer">согласие на обработку персональных данных</a>.</span>
                </label>
                <label className="legal-checkbox">
                  <input type="checkbox" checked={acceptedAdvertising} onChange={(event) => setAcceptedAdvertising(event.target.checked)} />
                  <span>Согласен(на) получать <a href={legalDocuments.advertisingConsent} target="_blank" rel="noreferrer">рекламные и акционные уведомления</a>. Это необязательно.</span>
                </label>
                <a href={legalDocuments.policy} target="_blank" rel="noreferrer">Политика обработки персональных данных</a>
              </section>
            )}
            {clientError && <small className="form-error">{clientError}</small>}
            {clientMessage && <small className="form-success">{clientMessage}</small>}
            <button className="wide-action" type="submit" disabled={isSavingClient}>
              <UserRoundCheck />
              {isSavingClient ? 'Проверяем...' : clientAuthMode === 'login' ? 'Войти' : 'Зарегистрироваться'}
            </button>
            {clientAuthMode === 'register' && (
              <small className="form-muted">
                Регистрация создаёт аккаунт клиента. Аккаунты ресторанов и водителей выдаёт администратор.
              </small>
            )}
          </form>
        </section>
      )}

      <nav className="profile-menu">
        {!clientSession && <button className="profile-menu__signin" type="button" disabled={isClientSessionChecking} onClick={() => navigate('/login')}>
          <CircleUserRound aria-hidden="true" /><span>{isClientSessionChecking ? 'Проверяем вход…' : 'Войти в аккаунт'}</span><ChevronRight aria-hidden="true" />
        </button>}
        {items.map(({ to, label, Icon }) => (
          <Link to={to} key={to}>
            <Icon />
            <span>{label}</span>
            <ChevronRight />
          </Link>
        ))}
        {clientSession && <button type="button" onClick={() => void logout()} disabled={isSigningOut}>
          <LogOut />
          <span>{isSigningOut ? 'Выходим…' : 'Выйти'}</span>
          <ChevronRight />
        </button>}
      </nav>
    </>
  );
}

export function OrdersPage({ snapshot }: { snapshot: ClientPlatformSnapshot }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const manageOrderId = searchParams.get('manage');
  const history = searchParams.get('tab') === 'history';
  useEffect(() => {
    const key = `wayyaam:orders-return:${location.key}`;
    try {
      const position = window.sessionStorage.getItem(key);
      if (position !== null) {
        window.sessionStorage.removeItem(key);
        window.requestAnimationFrame(() => window.scrollTo(0, Number(position) || 0));
      }
    } catch { /* Navigation remains available when storage is disabled. */ }
  }, [location.key]);
  const orders = useClientPlatformStore((state) => state.orders);
  const syncOrderPatch = useClientPlatformStore((state) => state.syncOrderPatch);
  const currentOrders = orders.filter((order) => !['completed', 'canceled'].includes(order.status));
  const currentOrderIds = currentOrders.map((order) => order.id).sort().join('|');
  const finishedOrders = orders.filter((order) => order.status === 'completed');
  const canceledOrders = orders.filter((order) => order.status === 'canceled');

  useEffect(() => {
    if (!currentOrderIds) return undefined;

    const unsubscribes = currentOrderIds.split('|').map((orderId) =>
      subscribeClientOrderRealtime(orderId, (patch) => {
        syncOrderPatch(orderId, mergeClientOrderRealtimePatch({
          status: resolveClientOrderRealtimeStatus(patch.status, patch.deliveryStatus),
          paymentStatus: patch.paymentStatus,
          driverName: patch.driverName,
          driverPhone: patch.driverPhone,
          driverLat: patch.driverLat,
          driverLng: patch.driverLng,
          driverLocationAt: patch.driverLocationAt,
          driverHandedToClientAt: patch.driverHandedToClientAt,
          clientReceivedAt: patch.clientReceivedAt
        }));
      })
    );

    return () => {
      unsubscribes.forEach((unsubscribe) => unsubscribe());
    };
  }, [currentOrderIds, syncOrderPatch]);

  const managedOrder = orders.find(order => order.id === manageOrderId);
  if (managedOrder) return <Navigate replace to={`/${managedOrder.restaurantSlug}/order/${managedOrder.id}`} />;

  return (
    <>
      <PageHeader title="Мои заказы" backTo="/profile" />
          <div className="orders-view-tabs" role="tablist" aria-label="Заказы">
            <button type="button" role="tab" aria-selected={!history} className={!history ? 'is-active' : ''} onClick={() => setSearchParams({}, { replace: true })}>Текущие · {currentOrders.length}</button>
            <button type="button" role="tab" aria-selected={history} className={history ? 'is-active' : ''} onClick={() => setSearchParams({ tab: 'history' }, { replace: true })}>Завершённые</button>
          </div>
          <section className="plain-section">
            <h2>{history ? 'Завершённые' : 'Текущие'}</h2>
            <div className="order-list">{(history ? [...finishedOrders, ...canceledOrders] : currentOrders).map((order) => (
              <Link className="order-card order-compact-link" to={`/${order.restaurantSlug}/order/${order.id}`} key={order.id} state={{ ordersOriginKey: location.key, ordersOriginPath: location.pathname + location.search }} onClick={() => {
                try { window.sessionStorage.setItem(`wayyaam:orders-return:${location.key}`, String(window.scrollY)); } catch { /* Direct-entry fallback remains available. */ }
              }}>
                <span className="order-card__summary"><strong>{order.restaurantName}</strong><small>№{order.id.slice(0, 8).toUpperCase()} · {formatPrice(order.totalAmount)}</small><em>{statusLabels[order.status]}</em></span><HomeActiveOrderCard order={order} snapshot={snapshot} status={statusLabels[order.status]} previewOnly /><ArrowRight aria-hidden="true" />
              </Link>
            ))}</div>
            {(history ? finishedOrders.length + canceledOrders.length : currentOrders.length) === 0 && <p className="orders-empty">{history ? 'Завершённых заказов пока нет' : 'Текущих заказов пока нет'}</p>}
          </section>
    </>
  );
}

function FavoritesPage({ snapshot }: { snapshot: ClientPlatformSnapshot }) {
  const favoriteRestaurantIds = useClientPlatformStore((state) => state.favoriteRestaurantIds);
  const favoriteDishIds = useClientPlatformStore((state) => state.favoriteDishIds);
  const restaurants = snapshot.restaurants.filter((restaurant) => favoriteRestaurantIds.includes(restaurant.id));
  const dishes = snapshot.dishes.filter((dish) => favoriteDishIds.includes(dish.id));

  return (
    <>
      <PageHeader title="Избранное" backTo="/profile" />
      <section className="plain-section">
        <h2>Любимые рестораны</h2>
        <div className="restaurant-grid">
          {restaurants.map((restaurant) => (
            <RestaurantCard restaurant={restaurant} categories={snapshot.categories} key={restaurant.id} />
          ))}
        </div>
      </section>
      <section className="plain-section">
        <h2>Любимые блюда</h2>
        <div className="favorite-dish-list">
          {dishes.map((dish) => (
            <Link to={`/${dish.restaurantSlug}`} key={dish.id}>
              <SafeImage preview src={dish.imageUrl} alt="" style={{ filter: getPhotoQualityFilter(dish.photoQuality) }} />
              <span>
                <strong>{dish.name}</strong>
                <small>{formatPrice(dish.price)}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

function AddressesPage() {
  const addresses = useClientPlatformStore((state) => state.addresses);
  const addAddress = useClientPlatformStore((state) => state.addAddress);
  const [addressLine, setAddressLine] = useState('');

  return (
    <>
      <PageHeader title="Мои адреса" backTo="/profile" />
      <div className="address-list">
        {addresses.map((address) => (
          <article className="address-card" key={address.id}>
            <span>
              <strong>{address.title}</strong>
              <small>{address.addressLine}</small>
            </span>
            <div className="address-actions">
              {address.isDefault && <Check />}
              <a href={buildYandexMapsUrl(address)} target="_blank" rel="noreferrer" aria-label="Открыть адрес в Яндекс Картах">
                <ExternalLink />
                Яндекс
              </a>
            </div>
          </article>
        ))}
      </div>
      <section className="plain-section">
        <label className="field-label">
          <span>Новый адрес</span>
          <input value={addressLine} onChange={(event) => setAddressLine(event.target.value)} placeholder="Улица, дом, квартира" />
        </label>
        <button
          className="wide-action"
          type="button"
          onClick={() => {
            if (!addressLine.trim()) return;
            addAddress({
              id: `address-${Date.now().toString(36)}`,
              title: 'Новый адрес',
              addressLine: addressLine.trim(),
              lat: 43.3184,
              lng: 45.6927,
              accuracyM: 15,
              entrance: '',
              floor: '',
              apartment: '',
              intercomCode: '',
              landmark: '',
              comment: '',
              isDefault: true
            });
            setAddressLine('');
          }}
        >
          <Plus />
          Добавить адрес
        </button>
        <a
          className="wide-action wide-action--secondary"
          href={buildYandexMapsUrl({ addressLine: addressLine.trim(), lat: Number.NaN, lng: Number.NaN })}
          target="_blank"
          rel="noreferrer"
        >
          <MapPin />
          Открыть Яндекс Карты
        </a>
      </section>
    </>
  );
}

function ProfilePaymentsPage() {
  return (
    <>
      <PageHeader title="Способы оплаты" backTo="/profile" />
      <div className="payment-method-list">
        <article className="payment-method is-active">
          <QrCode />
          <span>
            <strong>QR-код</strong>
            <small>Оплата по QR-коду ресторана</small>
          </span>
        </article>
        <article className="payment-method">
          <Building2 />
          <span>
            <strong>Банковский перевод</strong>
            <small>Перевод по реквизитам ресторана</small>
          </span>
        </article>
        <article className="payment-method">
          <Banknote />
          <span>
            <strong>Наличными</strong>
            <small>Если ресторан разрешил этот способ</small>
          </span>
        </article>
      </div>
    </>
  );
}

function PlatformCartPage({ snapshot }: { snapshot: ClientPlatformSnapshot }) {
  const carts = useClientPlatformStore((state) => state.carts);
  const restaurantCartItems = useCartStore((state) => state.items);
  const restaurantCartCount = selectCartCount(restaurantCartItems);
  const restaurantCartTotal = selectCartTotal(restaurantCartItems);
  const platformCarts = Object.entries(carts).flatMap(([restaurantSlug, lines]) => {
    if (restaurantSlug === 'mangal') return [];
    const restaurant = getRestaurantBySlug(snapshot, restaurantSlug);
    const dishes = getRestaurantDishes(snapshot, restaurantSlug);
    const summary = calculateCartSummary(lines, dishes, 0);
    if (!restaurant || summary.quantity <= 0) return [];
    return [{
      restaurantSlug,
      restaurantName: restaurant.name,
      quantity: summary.quantity,
      total: summary.total,
      href: `/r/${restaurantSlug}/cart`
    }];
  });
  const activeCarts = [
    ...(restaurantCartCount > 0
      ? [{
          restaurantSlug: 'mangal',
          restaurantName: getRestaurantBySlug(snapshot, 'mangal')?.name ?? 'Мангал',
          quantity: restaurantCartCount,
          total: restaurantCartTotal,
          href: '/mangal?cart=1'
        }]
      : []),
    ...platformCarts
  ];

  return (
    <>
      <PageHeader title="Корзина" />
      {activeCarts.length === 0 ? (
        <EmptyState title="Корзина пуста" linkTo="/restaurants" linkText="Выбрать ресторан" />
      ) : (
        <div className="order-list">
          {activeCarts.map((cart) => (
              <Link className="order-card order-card--link cart-overview-card" to={cart.href} state={cart.href === '/mangal?cart=1' ? { cartReturn: '/cart' } : undefined} key={cart.restaurantSlug}>
                <span>
                  <strong>{cart.restaurantName}</strong>
                  <small>{cart.quantity} товара · {formatPrice(cart.total)}</small>
                  <em>Открыть корзину</em>
                </span>
                <ChevronRight />
              </Link>
          ))}
        </div>
      )}
    </>
  );
}

function EmptyState({ title, linkTo, linkText }: { title: string; linkTo: string; linkText: string }) {
  return (
    <section className="empty-state">
      <Store />
      <strong>{title}</strong>
      <Link to={linkTo}>{linkText}</Link>
    </section>
  );
}
