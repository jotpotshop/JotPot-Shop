import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Search,
  Truck,
  CheckCircle2,
  Package,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  Lock,
  LogIn,
  ShoppingBag,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Banknote,
  FileText,
  Box,
  Bike,
  ClipboardCheck,
  PackageCheck,
  XCircle,
  RotateCcw,
  PauseCircle,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Order, OrderStatus } from '../types';
import {
  getPreferredProductImage,
  inferDeliveryZone,
  isBundleCartItem,
  isValidBangladeshiMobile,
  isValidCustomerPhone,
  normalizeBangladeshiPhone,
  sanitizePhoneForDialer,
} from '../utils/cart';
import {
  DELIVERY_LABEL_INSIDE_BN,
  DELIVERY_LABEL_INSIDE_EN,
  DELIVERY_LABEL_OUTSIDE_BN,
  DELIVERY_LABEL_OUTSIDE_EN,
  formatDeliveryEtaForZone,
} from '../utils/deliveryTime';
import {
  buildCanonicalTimeline,
  buildOrderFromPublicTracking,
  formatTrackingOrderStatusLabel,
  formatTrackingPaymentMethodLabel,
  formatTrackingPaymentStatusLabel,
  getRealCourierTracking,
  mapCourierRawStatus,
  normalizeTrackingOrderId,
} from '../utils/tracking';
import { fetchSteadfastTracking } from '../services/courierService';
import { getLocalizedProductName, toLocalizedDigits } from '../utils/localize';

type LiveCourierState = {
  loading: boolean;
  checkedAt?: string;
  rawStatus?: string;
  labelEn?: string;
  labelBn?: string;
  error?: string;
};

const STEP_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Pending: ShoppingBag,
  Confirmed: ClipboardCheck,
  Processing: Package,
  Packed: PackageCheck,
  Shipped: Truck,
  'Out for Delivery': Bike,
  Delivered: CheckCircle2,
};

function getOrderStatusTextClass(status: OrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'text-[#15803d]';
    case 'Cancelled':
    case 'Returned':
      return 'text-[#b91c1c]';
    case 'On Hold':
      return 'text-[#b45309]';
    case 'Shipped':
    case 'Out for Delivery':
      return 'text-[#c2410c]';
    default:
      return 'text-[#111827]';
  }
}

function getOrderStatusIcon(status: OrderStatus) {
  switch (status) {
    case 'Delivered':
      return CheckCircle2;
    case 'Cancelled':
      return XCircle;
    case 'Returned':
      return RotateCcw;
    case 'On Hold':
      return PauseCircle;
    case 'Shipped':
      return Truck;
    case 'Out for Delivery':
      return Bike;
    case 'Packed':
      return PackageCheck;
    case 'Confirmed':
      return ClipboardCheck;
    default:
      return Clock;
  }
}

const TrackingItemThumb: React.FC<{ src: string; alt: string; sizeClass?: string }> = ({
  src,
  alt,
  sizeClass = 'w-14 h-14 sm:w-16 sm:h-16',
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`${sizeClass} rounded-xl border border-[#e6e3dd] bg-[#faf9f7] overflow-hidden flex items-center justify-center shrink-0`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Package className="w-6 h-6 text-[#9ca3af]" />
      )}
    </div>
  );
};

export const OrderTrackingModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    user,
    orders,
    trackingOrderId,
    setTrackingOrderId,
    selectedOrderForInvoice,
    setSelectedOrderForInvoice,
    websiteSettings,
    deliverySettings,
    t,
    formatPrice,
    language,
  } = useShop();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchError, setSearchError] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [liveCourierByOrder, setLiveCourierByOrder] = useState<Record<string, LiveCourierState>>({});

  // Guest order tracking state (NO login required — requires BOTH Order ID + Mobile Number)
  const [guestOrderId, setGuestOrderId] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestLookupLoading, setGuestLookupLoading] = useState(false);
  const [guestLookupError, setGuestLookupError] = useState('');
  const [guestTrackedOrder, setGuestTrackedOrder] = useState<Order | null>(null);

  // Pre-fill Order ID if navigated from confirmation/link
  useEffect(() => {
    if (activeModal === 'tracking' && !user.isLoggedIn && trackingOrderId && !guestOrderId) {
      setGuestOrderId(trackingOrderId);
    }
  }, [activeModal, user.isLoggedIn, trackingOrderId, guestOrderId]);

  // Strictly filter only orders belonging to the authenticated customer or verified guest lookup
  const customerOrders = useMemo(() => {
    if (!user.isLoggedIn) {
      if (guestTrackedOrder && !guestTrackedOrder.isDeleted) {
        return [guestTrackedOrder];
      }
      // Allow showing the exact order a guest just placed in THIS session (in-memory only)
      if (
        selectedOrderForInvoice &&
        trackingOrderId &&
        selectedOrderForInvoice.id === trackingOrderId &&
        !selectedOrderForInvoice.isDeleted
      ) {
        return [selectedOrderForInvoice];
      }
      return [];
    }

    return orders.filter(o => {
      if (o.isDeleted) return false;
      return Boolean(user.uid && o.customerUid && o.customerUid === user.uid);
    });
  }, [
    orders,
    user.isLoggedIn,
    user.uid,
    guestTrackedOrder,
    selectedOrderForInvoice,
    trackingOrderId,
  ]);

  const isGuestVerifiedView = !user.isLoggedIn && Boolean(guestTrackedOrder);
  const isGuestSessionPreview =
    !user.isLoggedIn && !guestTrackedOrder && customerOrders.length > 0;

  useEffect(() => {
    if (activeModal !== 'tracking') return;
    if (customerOrders.length === 0) {
      setExpandedOrderId(null);
      return;
    }
    if (trackingOrderId && customerOrders.some(o => o.id === trackingOrderId)) {
      setExpandedOrderId(trackingOrderId);
    } else if (!expandedOrderId || !customerOrders.some(o => o.id === expandedOrderId)) {
      setExpandedOrderId(customerOrders[0].id);
    }
  }, [activeModal, trackingOrderId, customerOrders]);

  useEffect(() => {
    if (activeModal !== 'tracking') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrackingOrderId(null);
        setActiveModal(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [activeModal, setActiveModal, setTrackingOrderId]);

  if (activeModal !== 'tracking') return null;

  const displayedOrders = customerOrders.filter(o => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toUpperCase();
    const courier = getRealCourierTracking(o);
    return (
      o.id.toUpperCase().includes(q) ||
      courier.trackingCode.toUpperCase().includes(q) ||
      courier.consignmentId.toUpperCase().includes(q) ||
      o.items.some(i => {
        const title = isBundleCartItem(i)
          ? i.bundleTitleBn || i.bundleTitle || i.product.nameBn || i.product.name
          : i.product.nameBn || i.product.name;
        return title.toUpperCase().includes(q);
      })
    );
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError('');
    if (!searchQuery.trim()) return;

    const clean = searchQuery.trim().toUpperCase();
    const found = customerOrders.find(o => {
      const courier = getRealCourierTracking(o);
      return (
        o.id.toUpperCase() === clean ||
        courier.trackingCode.toUpperCase() === clean ||
        courier.consignmentId.toUpperCase() === clean
      );
    });

    if (found) {
      setExpandedOrderId(found.id);
      setTrackingOrderId(found.id);
    } else if (displayedOrders.length === 1) {
      setExpandedOrderId(displayedOrders[0].id);
      setTrackingOrderId(displayedOrders[0].id);
    } else if (displayedOrders.length === 0) {
      setSearchError(
        t(
          'আপনার অ্যাকাউন্টে এই অর্ডার আইডি বা ট্র্যাকিং কোডের কোনো অর্ডার পাওয়া যায়নি।',
          'No order matching this ID or tracking code was found in your account.'
        )
      );
    }
  };

  const handleGuestTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestLookupError('');

    const cleanId = normalizeTrackingOrderId(guestOrderId);
    const cleanPhone = normalizeBangladeshiPhone(guestPhone);

    if (!cleanId || cleanId.length < 4 || !/^[A-Z0-9._-]+$/.test(cleanId)) {
      setGuestLookupError(
        t(
          'সঠিক Order ID লিখুন (যেমন: JPS-2026-XXXXXX)।',
          'Please enter a valid Order ID (e.g. JPS-2026-XXXXXX).'
        )
      );
      return;
    }

    if (!isValidBangladeshiMobile(cleanPhone)) {
      setGuestLookupError(
        t(
          'অর্ডারে দেওয়া সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।',
          'Please enter the valid 11-digit mobile number used for this order.'
        )
      );
      return;
    }

    setGuestLookupLoading(true);
    try {
      const response = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: cleanId, phone: cleanPhone }),
      });

      const data = (await response.json().catch(() => null)) as {
        found?: boolean;
        tracking?: any;
        message?: string;
        messageEn?: string;
      } | null;
      if (!response.ok || !data?.found || !data?.tracking) {
        setGuestTrackedOrder(null);
        setGuestLookupError(
          language === 'bn'
            ? data?.message || 'সঠিক Order ID ও মোবাইল নম্বর দিন। তথ্য মিলছে না।'
            : data?.messageEn || 'Order ID and mobile number do not match.'
        );
        return;
      }

      const mappedOrder = buildOrderFromPublicTracking(data.tracking);
      setGuestTrackedOrder(mappedOrder);
      setExpandedOrderId(mappedOrder.id);
      setTrackingOrderId(mappedOrder.id);
    } catch {
      setGuestTrackedOrder(null);
      setGuestLookupError(
        t(
          'এই মুহূর্তে অর্ডার ট্র্যাকিং সার্ভারে সংযোগ করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।',
          'Unable to reach the tracking server right now. Please try again shortly.'
        )
      );
    } finally {
      setGuestLookupLoading(false);
    }
  };

  const handleRefreshCourier = async (order: Order) => {
    const courier = getRealCourierTracking(order);
    if (!courier.lookupCode) return;

    setLiveCourierByOrder(prev => ({
      ...prev,
      [order.id]: { loading: true },
    }));

    const result = await fetchSteadfastTracking(courier.lookupCode);
    const checkedAt = new Date().toLocaleTimeString(language === 'bn' ? 'bn-BD' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (result.success && result.delivery_status) {
      const mapped = mapCourierRawStatus(result.delivery_status);
      setLiveCourierByOrder(prev => ({
        ...prev,
        [order.id]: {
          loading: false,
          checkedAt,
          rawStatus: result.delivery_status,
          labelEn: mapped?.labelEn || result.delivery_status,
          labelBn: mapped?.labelBn || result.delivery_status,
        },
      }));
      return;
    }

    setLiveCourierByOrder(prev => ({
      ...prev,
      [order.id]: {
        loading: false,
        checkedAt,
        error: t(
          'কুরিয়ার ট্র্যাকিং তথ্য এই মুহূর্তে পাওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।',
          'Courier tracking is not available right now. Please try again shortly.'
        ),
      },
    }));
  };

  const closeModal = () => {
    setTrackingOrderId(null);
    setActiveModal(null);
  };

  const hasHotline =
    Boolean(websiteSettings.hotline?.trim()) && isValidCustomerPhone(websiteSettings.hotline || '');
  const fmtNum = (n: number) => toLocalizedDigits(String(n), language);

  const renderItemDisplayName = (item: Order['items'][number]) => {
    const bundle = isBundleCartItem(item);
    return bundle
      ? language === 'bn'
        ? item.bundleTitleBn || item.bundleTitle || getLocalizedProductName(item.product, language)
        : item.bundleTitle || item.bundleTitleBn || getLocalizedProductName(item.product, language)
      : getLocalizedProductName(item.product, language);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-5 bg-black/55 overflow-hidden"
      onClick={closeModal}
    >
      <div
        className="bg-[#faf9f7] w-full h-[97dvh] sm:h-auto sm:max-h-[94dvh] sm:max-w-4xl rounded-t-2xl sm:rounded-2xl border border-[#e6e3dd] overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('আপনার অর্ডার ট্র্যাক করুন', 'Track Your Order')}
      >
        {/* Clean Bold Header */}
        <div className="bg-white border-b border-[#e6e3dd] px-5 sm:px-8 py-4 sm:py-5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center text-[#15803d] shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-editorial text-xl sm:text-2xl font-extrabold text-[#111827] leading-tight">
                {t('আপনার অর্ডার ট্র্যাক করুন', 'Track Your Order')}
              </h2>
              <p className="text-sm font-medium text-[#4b5563] mt-0.5 leading-snug">
                {t(
                  'আপনার অর্ডারের বর্তমান অবস্থা এখানে দেখতে পারবেন।',
                  'You can check your order status right here.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label={t('বন্ধ করুন', 'Close')}
            className="w-11 h-11 flex items-center justify-center rounded-xl text-[#4b5563] hover:text-[#111827] hover:bg-[#faf9f7] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d]"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto overflow-x-hidden flex-1 px-4 sm:px-8 py-5 sm:py-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] space-y-5">
          {!user.isLoggedIn && !isGuestSessionPreview && !isGuestVerifiedView ? (
            /* Privacy-Safe Guest Order Tracking Form — NO Login Required (Order ID + Mobile Number ONLY) */
            <div className="bg-white border border-[#e6e3dd] rounded-2xl p-5 sm:p-8 space-y-5">
              <div className="space-y-1.5">
                <h3 className="font-editorial text-xl sm:text-2xl font-extrabold text-[#111827]">
                  {t('লগইন ছাড়াই অর্ডার ট্র্যাক করুন', 'Track Your Order Without Login')}
                </h3>
                <p className="text-sm sm:text-base font-medium text-[#4b5563] leading-relaxed">
                  {t(
                    'আপনার Order ID এবং অর্ডারে দেওয়া ১১ ডিজিটের মোবাইল নম্বর দিন।',
                    'Enter your Order ID and the 11-digit mobile number used when placing the order.'
                  )}
                </p>
              </div>

              <form onSubmit={handleGuestTrackSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="guest-track-order-id"
                      className="block text-sm font-bold text-[#111827]"
                    >
                      {t('Order ID', 'Order ID')}
                    </label>
                    <input
                      id="guest-track-order-id"
                      type="text"
                      required
                      autoComplete="off"
                      value={guestOrderId}
                      onChange={e => {
                        setGuestOrderId(e.target.value);
                        if (guestLookupError) setGuestLookupError('');
                      }}
                      placeholder={t('আপনার Order ID লিখুন', 'Enter your Order ID')}
                      className="w-full min-h-[54px] bg-[#faf9f7] focus:bg-white border border-[#c7c3bc] focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15 rounded-xl px-4 py-3 text-base font-bold text-[#111827] placeholder:text-[#9ca3af] placeholder:font-medium font-mono focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="guest-track-phone"
                      className="block text-sm font-bold text-[#111827]"
                    >
                      {t('মোবাইল নম্বর', 'Mobile Number')}
                    </label>
                    <input
                      id="guest-track-phone"
                      type="tel"
                      required
                      inputMode="numeric"
                      autoComplete="tel"
                      value={guestPhone}
                      onChange={e => {
                        setGuestPhone(e.target.value);
                        if (guestLookupError) setGuestLookupError('');
                      }}
                      placeholder={t(
                        'অর্ডারে দেওয়া মোবাইল নম্বর লিখুন',
                        'Enter order mobile number'
                      )}
                      className="w-full min-h-[54px] bg-[#faf9f7] focus:bg-white border border-[#c7c3bc] focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15 rounded-xl px-4 py-3 text-base font-bold text-[#111827] placeholder:text-[#9ca3af] placeholder:font-medium tabular-nums focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {guestLookupError && (
                  <div
                    role="alert"
                    className="bg-[#fef2f2] border border-[#fecaca] rounded-xl px-4 py-3 text-sm font-bold text-[#991b1b] flex items-start gap-2"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>{guestLookupError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={guestLookupLoading}
                  className="w-full bg-[#15803d] hover:bg-[#166534] disabled:opacity-60 text-white text-base sm:text-lg font-extrabold px-7 py-3.5 min-h-[56px] rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2.5"
                >
                  <Search className="w-5 h-5" />
                  <span>
                    {guestLookupLoading
                      ? t('যাচাই করা হচ্ছে...', 'Checking Order...')
                      : t('অর্ডার ট্র্যাক করুন', 'Track My Order')}
                  </span>
                </button>
              </form>

              <div className="pt-4 border-t border-[#f0ede7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#4b5563]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Lock className="w-4 h-4 text-[#15803d] shrink-0" />
                  <span>
                    {t(
                      'Order ID ও মোবাইল নম্বর মিললেই শুধু অর্ডারের অবস্থা দেখানো হয়।',
                      'Order status is only shown when both Order ID and phone match.'
                    )}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveModal('login')}
                  className="inline-flex items-center gap-1.5 font-bold text-[#15803d] hover:underline cursor-pointer shrink-0"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t('অ্যাকাউন্টে লগইন', 'Sign In')}</span>
                </button>
              </div>
            </div>
          ) : customerOrders.length === 0 ? (
            /* Empty Orders State */
            <div className="bg-white border border-[#e6e3dd] rounded-2xl p-7 sm:p-10 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-[#faf9f7] border border-[#e6e3dd] flex items-center justify-center text-[#6b7280] mx-auto">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h3 className="font-editorial text-xl sm:text-2xl font-extrabold text-[#111827]">
                  {t('এখনো কোনো অর্ডার নেই', 'No Orders Yet')}
                </h3>
                <p className="text-sm sm:text-base font-medium text-[#4b5563] leading-relaxed">
                  {t(
                    'আপনার অ্যাকাউন্টে এখনো কোনো অর্ডার পাওয়া যায়নি। অর্ডার করলে এখানে প্রতিটি ধাপ দেখতে পারবেন।',
                    'There are no orders linked to your account yet. Once you order, you can track every step here.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex items-center justify-center gap-2 bg-[#15803d] hover:bg-[#166534] text-white text-base font-bold px-7 py-3.5 min-h-[52px] rounded-xl transition-colors cursor-pointer"
              >
                <span>{t('কেনাকাটা শুরু করুন', 'Browse Products')}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <>
              {/* Notice when viewing a verified guest lookup */}
              {isGuestVerifiedView && (
                <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-sm font-medium text-[#1f2937]">
                    <ShieldCheck className="w-5 h-5 text-[#15803d] shrink-0 mt-0.5" />
                    <span>
                      {t(
                        'আপনার Order ID ও মোবাইল নম্বর যাচাই হয়েছে। নিরাপত্তার জন্য পূর্ণ ঠিকানা ও ব্যক্তিগত তথ্য লুকানো রয়েছে।',
                        'Verified by Order ID and mobile number. Full street address and personal info are kept private.'
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setGuestTrackedOrder(null);
                      setGuestLookupError('');
                    }}
                    className="bg-white hover:bg-[#faf9f7] border border-[#15803d] text-[#15803d] font-bold text-sm px-4 py-2 min-h-[40px] rounded-lg cursor-pointer shrink-0 transition-colors"
                  >
                    {t('অন্য অর্ডার খুঁজুন', 'Track Another')}
                  </button>
                </div>
              )}

              {/* Gentle Notice when viewing a just-placed guest order in current session */}
              {isGuestSessionPreview && (
                <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-sm font-medium text-[#1f2937]">
                    <ShieldCheck className="w-5 h-5 text-[#15803d] shrink-0 mt-0.5" />
                    <span>
                      {t(
                        'এটি এই সেশনে আপনার সদ্য সম্পন্ন করা অর্ডার। পরবর্তীতে লগইন ছাড়াই Order ID ও মোবাইল নম্বর দিয়ে ট্র্যাক করতে পারবেন।',
                        'This is the order you just placed. Anytime later, track it using your Order ID and mobile number — no login needed.'
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackingOrderId(null);
                      setSelectedOrderForInvoice(null);
                    }}
                    className="bg-white hover:bg-[#faf9f7] border border-[#15803d] text-[#15803d] font-bold text-sm px-4 py-2 min-h-[40px] rounded-lg cursor-pointer shrink-0 transition-colors"
                  >
                    {t('অন্য অর্ডার খুঁজুন', 'Track Another')}
                  </button>
                </div>
              )}

              {/* Large Clear Search Bar (signed-in customers with orders) */}
              {user.isLoggedIn && (
                <form onSubmit={handleSearchSubmit} className="space-y-2">
                  <label htmlFor="tracking-search-input" className="block text-sm font-bold text-[#111827]">
                    {t('অর্ডার খুঁজুন (অর্ডার আইডি বা ট্র্যাকিং কোড)', 'Search Order (Order ID or Tracking Code)')}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-5 h-5 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="tracking-search-input"
                        type="text"
                        value={searchQuery}
                        onChange={e => {
                          setSearchQuery(e.target.value);
                          if (searchError) setSearchError('');
                        }}
                        placeholder={t(
                          'অর্ডার আইডি লিখুন (যেমন: JPS-12345)',
                          'Enter Order ID (e.g. JPS-12345)'
                        )}
                        className="w-full min-h-[52px] bg-white border border-[#c7c3bc] focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15 rounded-xl pl-11 pr-4 py-3 text-base font-medium text-[#111827] placeholder:text-[#9ca3af] focus:outline-none transition-colors"
                      />
                    </div>
                    <button
                      type="submit"
                      className="bg-[#15803d] hover:bg-[#166534] text-white text-base font-extrabold px-7 min-h-[52px] rounded-xl transition-colors cursor-pointer shrink-0"
                    >
                      {t('খুঁজুন', 'Search')}
                    </button>
                  </div>
                  {searchError && (
                    <p className="text-sm font-semibold text-[#b91c1c] flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{searchError}</span>
                    </p>
                  )}
                </form>
              )}

              {/* Orders Count & Security Line */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#4b5563] px-0.5">
                <span className="font-bold text-[#111827] tabular-nums">
                  {t(
                    `মোট ${fmtNum(displayedOrders.length)}টি অর্ডার`,
                    `${displayedOrders.length} order${displayedOrders.length === 1 ? '' : 's'}`
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#15803d] font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{t('শুধু আপনার অর্ডার দেখাচ্ছে', 'Your private orders')}</span>
                </span>
              </div>

              {/* Order Cards */}
              {displayedOrders.length === 0 ? (
                <div className="bg-white border border-[#e6e3dd] rounded-2xl p-8 text-center text-base font-semibold text-[#4b5563]">
                  {t('অনুসন্ধানের সাথে মিলছে এমন কোনো অর্ডার নেই।', 'No orders match your search.')}
                </div>
              ) : (
                <div className="space-y-4">
                  {displayedOrders.map(order => {
                    const isExpanded = expandedOrderId === order.id;
                    const courier = getRealCourierTracking(order);
                    const timeline = buildCanonicalTimeline(order);
                    const live = liveCourierByOrder[order.id];
                    const StatusIcon = getOrderStatusIcon(order.status);

                    const totalQty = order.items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
                    const firstItem = order.items[0];
                    const firstItemName = firstItem ? renderItemDisplayName(firstItem) : t('পণ্য', 'Product');
                    const firstItemImg = firstItem ? getPreferredProductImage(firstItem.product) : '';
                    const extraItemsCount = Math.max(0, order.items.length - 1);

                    const subtotalVal =
                      typeof order.subtotal === 'number' && Number.isFinite(order.subtotal)
                        ? order.subtotal
                        : order.items.reduce((sum, i) => {
                            const unit =
                              typeof i.unitPrice === 'number' && Number.isFinite(i.unitPrice)
                                ? i.unitPrice
                                : Number(i.product.price) || 0;
                            return sum + unit * (Number(i.quantity) || 1);
                          }, 0);
                    const discountVal = Number(order.discount) || 0;
                    const deliveryVal = Number(order.deliveryFee) || 0;
                    const totalVal =
                      Number(order.totalAmount) || Math.max(0, subtotalVal - discountVal + deliveryVal);

                    const completedRatio =
                      timeline.isException
                        ? timeline.lastCompletedIndex >= 0
                          ? (timeline.lastCompletedIndex / (timeline.steps.length - 1)) * 100
                          : 0
                        : Math.max(0, (timeline.currentStepIndex / (timeline.steps.length - 1)) * 100);

                    const currentStepDef =
                      !timeline.isException && timeline.currentStepIndex >= 0
                        ? timeline.steps[timeline.currentStepIndex]
                        : null;

                    return (
                      <article
                        key={order.id}
                        className="bg-white border border-[#e6e3dd] rounded-2xl overflow-hidden"
                      >
                        {/* Order Summary Card Top */}
                        <div className="p-4 sm:p-6 space-y-4">
                          {/* Row 1: Order ID + Date + Status */}
                          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#f0ede7]">
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                <span className="font-mono text-base sm:text-lg font-extrabold text-[#111827] tabular-nums break-all">
                                  #{order.id}
                                </span>
                                {order.orderDate && (
                                  <>
                                    <span className="text-[#d1d5db]" aria-hidden="true">·</span>
                                    <span className="text-sm font-medium text-[#4b5563] tabular-nums">
                                      {order.orderDate}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1.5 text-sm sm:text-[15px] font-extrabold ${getOrderStatusTextClass(
                                order.status
                              )} shrink-0`}
                            >
                              <StatusIcon className="w-4.5 h-4.5 shrink-0" />
                              <span>{formatTrackingOrderStatusLabel(order.status, language)}</span>
                            </span>
                          </div>

                          {/* Row 2: Product Thumbnail + Name + Qty + Total Amount */}
                          <div className="flex items-start justify-between gap-3.5">
                            <div className="flex items-start gap-3.5 min-w-0">
                              <TrackingItemThumb src={firstItemImg} alt={firstItemName} />
                              <div className="min-w-0 space-y-1">
                                <p className="text-base font-bold text-[#111827] leading-snug line-clamp-2">
                                  {firstItemName}
                                  {extraItemsCount > 0 && (
                                    <span className="text-sm font-semibold text-[#4b5563] ml-1.5">
                                      {t(`+ আরও ${fmtNum(extraItemsCount)}টি`, `+ ${extraItemsCount} more`)}
                                    </span>
                                  )}
                                </p>
                                <p className="text-sm font-semibold text-[#4b5563] tabular-nums">
                                  {t(
                                    `মোট পরিমাণ: ${fmtNum(totalQty)}টি`,
                                    `Quantity: ${totalQty}`
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-xs font-semibold text-[#6b7280]">
                                {t('সর্বমোট', 'Total')}
                              </p>
                              <p className="price-highlight text-xl sm:text-2xl font-extrabold tabular-nums">
                                {formatPrice(totalVal)}
                              </p>
                            </div>
                          </div>

                          {/* Row 3: Clean Unboxed Metadata (Payment, Status, Address) */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-sm text-[#374151]">
                            <div className="flex items-center gap-2">
                              <Banknote className="w-4 h-4 text-[#15803d] shrink-0" />
                              <span className="font-semibold">
                                {formatTrackingPaymentMethodLabel(order.paymentMethod, language)}
                              </span>
                              <span className="text-[#d1d5db]" aria-hidden="true">·</span>
                              <span
                                className={`font-bold ${
                                  order.paymentStatus === 'Paid' ? 'text-[#15803d]' : 'text-[#b45309]'
                                }`}
                              >
                                {formatTrackingPaymentStatusLabel(order.paymentStatus, language)}
                              </span>
                            </div>

                            <div className="flex items-start gap-2 min-w-0">
                              <MapPin className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
                              <span className="font-medium leading-snug break-words">
                                {[order.address?.area, order.address?.district]
                                  .filter(Boolean)
                                  .join(', ') || order.address?.fullAddress}
                              </span>
                            </div>
                          </div>

                          {/* Expand / Collapse Action Button */}
                          <div className="pt-1">
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => {
                                const nextId = isExpanded ? null : order.id;
                                setExpandedOrderId(nextId);
                                setTrackingOrderId(nextId);
                              }}
                              className={`w-full min-h-[46px] rounded-xl px-4 py-2.5 text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer border ${
                                isExpanded
                                  ? 'bg-[#faf9f7] border-[#d6d3cd] text-[#111827] hover:bg-[#f0ede7]'
                                  : 'bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d] hover:bg-[#dcfce7]'
                              }`}
                            >
                              <span>
                                {isExpanded
                                  ? t('বিস্তারিত লুকান', 'Hide Details')
                                  : t('বিস্তারিত দেখুন', 'View Details')}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-5 h-5" />
                              ) : (
                                <ChevronDown className="w-5 h-5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Expanded Section: Timeline, Courier, Product Details, Price Breakdown, Address */}
                        {isExpanded && (
                          <div className="border-t border-[#e6e3dd] bg-[#faf9f7] p-4 sm:p-6 space-y-5">
                            {/* Cancelled / Returned / On Hold Banner */}
                            {timeline.isException && timeline.exceptionStatus && (
                              <div
                                className={`rounded-xl border p-4 sm:p-5 flex items-start gap-3.5 ${
                                  timeline.exceptionStatus === 'On Hold'
                                    ? 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
                                    : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
                                }`}
                              >
                                {timeline.exceptionStatus === 'Cancelled' ? (
                                  <XCircle className="w-6 h-6 shrink-0 mt-0.5" />
                                ) : timeline.exceptionStatus === 'Returned' ? (
                                  <RotateCcw className="w-6 h-6 shrink-0 mt-0.5" />
                                ) : (
                                  <PauseCircle className="w-6 h-6 shrink-0 mt-0.5" />
                                )}
                                <div className="min-w-0 space-y-1">
                                  <p className="font-extrabold text-base sm:text-lg">
                                    {formatTrackingOrderStatusLabel(timeline.exceptionStatus, language)}
                                  </p>
                                  {timeline.exceptionEntry?.date && (
                                    <p className="text-sm font-semibold opacity-90 tabular-nums">
                                      {t('তারিখ:', 'Date:')} {timeline.exceptionEntry.date}
                                    </p>
                                  )}
                                  {(order.cancelReason ||
                                    order.holdReason ||
                                    timeline.exceptionEntry?.note ||
                                    timeline.exceptionEntry?.description ||
                                    timeline.exceptionEntry?.descriptionBn) && (
                                    <p className="text-sm font-medium leading-relaxed">
                                      {t('কারণ:', 'Reason:')}{' '}
                                      {language === 'bn'
                                        ? timeline.exceptionEntry?.note ||
                                          order.cancelReason ||
                                          order.holdReason ||
                                          timeline.exceptionEntry?.descriptionBn ||
                                          timeline.exceptionEntry?.description
                                        : timeline.exceptionEntry?.note ||
                                          order.cancelReason ||
                                          order.holdReason ||
                                          timeline.exceptionEntry?.description ||
                                          timeline.exceptionEntry?.descriptionBn}
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Visual 7-Step Order Timeline */}
                            <section className="bg-white border border-[#e6e3dd] rounded-2xl p-5 sm:p-6 space-y-5">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f0ede7]">
                                <h3 className="text-base sm:text-lg font-extrabold text-[#111827] flex items-center gap-2">
                                  <Clock className="w-5 h-5 text-[#15803d] shrink-0" />
                                  <span>{t('অর্ডারের অগ্রগতি', 'Order Timeline')}</span>
                                </h3>
                                <span
                                  className={`text-sm font-extrabold ${getOrderStatusTextClass(order.status)}`}
                                >
                                  {timeline.isException && timeline.exceptionStatus !== 'On Hold'
                                    ? t('ডেলিভারি সম্পন্ন হয়নি', 'Not Delivered')
                                    : formatTrackingOrderStatusLabel(order.status, language)}
                                </span>
                              </div>

                              {/* Desktop Horizontal 7-Step Stepper */}
                              <div className="hidden md:block space-y-4">
                                <div className="relative pt-1">
                                  {/* Background rail */}
                                  <div
                                    aria-hidden="true"
                                    className="absolute left-[7%] right-[7%] top-[25px] h-1 bg-[#e5e7eb] rounded-full"
                                  />
                                  {/* Active green progress rail */}
                                  <div
                                    aria-hidden="true"
                                    className="absolute left-[7%] top-[25px] h-1 bg-[#15803d] rounded-full transition-all"
                                    style={{
                                      width: `${Math.max(0, Math.min(86, completedRatio * 0.86))}%`,
                                    }}
                                  />

                                  <ol className="relative grid grid-cols-7 gap-2">
                                    {timeline.steps.map(step => {
                                      const Icon = STEP_ICON_MAP[step.status] || Box;
                                      const isCompleted = step.state === 'completed';
                                      const isCurrent = step.state === 'current';
                                      const isDeliveredCurrent = isCurrent && step.status === 'Delivered';

                                      return (
                                        <li key={step.status} className="flex flex-col items-center text-center">
                                          <div
                                            className={`relative z-10 w-11 h-11 rounded-full border-2 flex items-center justify-center transition-colors ${
                                              isCompleted || isDeliveredCurrent
                                                ? 'bg-[#15803d] border-[#15803d] text-white'
                                                : isCurrent
                                                  ? 'bg-[#fff7ed] border-[#ea580c] text-[#ea580c]'
                                                  : 'bg-[#f3f4f6] border-[#d1d5db] text-[#9ca3af]'
                                            }`}
                                          >
                                            <Icon className="w-5 h-5" />
                                          </div>
                                          <p
                                            className={`mt-2.5 text-xs leading-snug ${
                                              isCurrent
                                                ? isDeliveredCurrent
                                                  ? 'font-extrabold text-[#15803d]'
                                                  : 'font-extrabold text-[#c2410c]'
                                                : isCompleted
                                                  ? 'font-bold text-[#111827]'
                                                  : 'font-semibold text-[#9ca3af]'
                                            }`}
                                          >
                                            {language === 'bn' ? step.labelBn : step.labelEn}
                                          </p>
                                          {step.date && (isCompleted || isCurrent) && (
                                            <span className="mt-1 text-[11px] font-medium text-[#6b7280] tabular-nums leading-tight">
                                              {step.date}
                                            </span>
                                          )}
                                        </li>
                                      );
                                    })}
                                  </ol>
                                </div>

                                {currentStepDef && (
                                  <div
                                    className={`rounded-xl px-4 py-3 text-sm font-medium flex flex-wrap items-center justify-between gap-2 border ${
                                      currentStepDef.status === 'Delivered'
                                        ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]'
                                        : 'bg-[#fff7ed] border-[#fed7aa] text-[#9a3412]'
                                    }`}
                                  >
                                    <span>
                                      <strong className="font-extrabold">
                                        {language === 'bn' ? currentStepDef.labelBn : currentStepDef.labelEn}:
                                      </strong>{' '}
                                      {currentStepDef.note ||
                                        (language === 'bn' ? currentStepDef.descBn : currentStepDef.descEn)}
                                    </span>
                                    {currentStepDef.date && (
                                      <span className="font-mono text-xs font-bold tabular-nums opacity-90">
                                        {currentStepDef.date}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Mobile Vertical 7-Step Timeline */}
                              <ol className="md:hidden relative space-y-0">
                                {timeline.steps.map((step, idx) => {
                                  const Icon = STEP_ICON_MAP[step.status] || Box;
                                  const isLast = idx === timeline.steps.length - 1;
                                  const isCompleted = step.state === 'completed';
                                  const isCurrent = step.state === 'current';
                                  const isDeliveredCurrent = isCurrent && step.status === 'Delivered';

                                  return (
                                    <li key={step.status} className="relative flex gap-4 pb-5 last:pb-0">
                                      {!isLast && (
                                        <span
                                          aria-hidden="true"
                                          className={`absolute left-[19px] top-10 bottom-0 w-0.5 ${
                                            isCompleted ? 'bg-[#15803d]' : 'bg-[#e5e7eb]'
                                          }`}
                                        />
                                      )}

                                      <div
                                        className={`relative z-10 w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                          isCompleted || isDeliveredCurrent
                                            ? 'bg-[#15803d] border-[#15803d] text-white'
                                            : isCurrent
                                              ? 'bg-[#fff7ed] border-[#ea580c] text-[#ea580c]'
                                              : 'bg-[#f3f4f6] border-[#d1d5db] text-[#9ca3af]'
                                        }`}
                                      >
                                        <Icon className="w-5 h-5" />
                                      </div>

                                      <div className="min-w-0 flex-1 pt-0.5 space-y-0.5">
                                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                                          <p
                                            className={`text-[15px] leading-snug ${
                                              isCurrent
                                                ? isDeliveredCurrent
                                                  ? 'font-extrabold text-[#15803d]'
                                                  : 'font-extrabold text-[#c2410c]'
                                                : isCompleted
                                                  ? 'font-bold text-[#111827]'
                                                  : 'font-semibold text-[#9ca3af]'
                                            }`}
                                          >
                                            {language === 'bn' ? step.labelBn : step.labelEn}
                                          </p>
                                          {step.date && (isCompleted || isCurrent) && (
                                            <span className="text-xs font-semibold text-[#6b7280] tabular-nums shrink-0">
                                              {step.date}
                                            </span>
                                          )}
                                        </div>
                                        <p
                                          className={`text-sm leading-relaxed ${
                                            isCompleted || isCurrent ? 'text-[#374151] font-medium' : 'text-[#9ca3af]'
                                          }`}
                                        >
                                          {isCompleted || isCurrent
                                            ? step.note ||
                                              (language === 'bn' ? step.descBn : step.descEn)
                                            : language === 'bn'
                                              ? step.descBn
                                              : step.descEn}
                                        </p>
                                      </div>
                                    </li>
                                  );
                                })}
                              </ol>

                              {/* Real Staff Tracking Notes */}
                              {timeline.extraNotes.length > 0 && (
                                <div className="pt-3 border-t border-[#f0ede7] space-y-2">
                                  <p className="text-sm font-bold text-[#374151]">
                                    {t('ট্র্যাকিং আপডেট নোট', 'Tracking Notes')}
                                  </p>
                                  {timeline.extraNotes.map((entry, i) => (
                                    <div
                                      key={i}
                                      className="text-sm text-[#374151] flex flex-wrap justify-between gap-2"
                                    >
                                      <span className="font-medium">
                                        {entry.note ||
                                          (language === 'bn'
                                            ? entry.descriptionBn || entry.description
                                            : entry.description || entry.descriptionBn)}
                                      </span>
                                      {entry.date && (
                                        <span className="font-mono text-xs text-[#6b7280] tabular-nums shrink-0">
                                          {entry.date}
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </section>

                            {/* Real Courier Tracking Block */}
                            <section className="bg-white border border-[#e6e3dd] rounded-2xl p-5 space-y-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#f0ede7]">
                                <h3 className="text-base font-extrabold text-[#111827] flex items-center gap-2">
                                  <Truck className="w-5 h-5 text-[#15803d] shrink-0" />
                                  <span>{t('কুরিয়ার ট্র্যাকিং', 'Courier Tracking')}</span>
                                </h3>
                                {courier.isSteadfast && courier.lookupCode && (
                                  <button
                                    type="button"
                                    disabled={live?.loading}
                                    onClick={() => handleRefreshCourier(order)}
                                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#15803d] hover:text-[#166534] border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-2 min-h-[40px] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                                  >
                                    <RefreshCw
                                      className={`w-4 h-4 ${live?.loading ? 'animate-spin' : ''}`}
                                    />
                                    <span>
                                      {live?.loading
                                        ? t('যাচাই হচ্ছে...', 'Checking...')
                                        : t('স্ট্যাটাস রিফ্রেশ', 'Refresh Status')}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {courier.hasAnyTracking ? (
                                <div className="space-y-3 text-sm">
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                      <p className="text-xs font-semibold text-[#6b7280]">
                                        {t('কুরিয়ার', 'Courier')}
                                      </p>
                                      <p className="font-bold text-[#111827] mt-0.5">
                                        {courier.courierName || t('নির্ধারিত হয়নি', 'Not specified')}
                                      </p>
                                    </div>
                                    {courier.consignmentId && (
                                      <div>
                                        <p className="text-xs font-semibold text-[#6b7280]">
                                          {t('কনসাইনমেন্ট আইডি', 'Consignment ID')}
                                        </p>
                                        <p className="font-mono font-bold text-[#111827] tabular-nums mt-0.5">
                                          {courier.consignmentId}
                                        </p>
                                      </div>
                                    )}
                                    {courier.trackingCode && (
                                      <div>
                                        <p className="text-xs font-semibold text-[#6b7280]">
                                          {t('ট্র্যাকিং কোড', 'Tracking Code')}
                                        </p>
                                        <p className="font-mono font-bold text-[#111827] tabular-nums mt-0.5">
                                          {courier.trackingCode}
                                        </p>
                                      </div>
                                    )}
                                  </div>

                                  {live && !live.loading && (
                                    <div
                                      className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                                        live.error
                                          ? 'bg-[#faf9f7] border-[#e6e3dd] text-[#4b5563]'
                                          : 'bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]'
                                      }`}
                                    >
                                      {live.error ? (
                                        <p>{live.error}</p>
                                      ) : (
                                        <p>
                                          {t('কুরিয়ার স্ট্যাটাস:', 'Courier Status:')}{' '}
                                          {language === 'bn' ? live.labelBn : live.labelEn}
                                          {live.checkedAt && (
                                            <span className="font-normal opacity-80 ml-2 tabular-nums">
                                              ({live.checkedAt})
                                            </span>
                                          )}
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  {courier.trackingUrl && (
                                    <a
                                      href={courier.trackingUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center justify-center gap-2 bg-[#111827] hover:bg-black text-white text-sm font-bold px-4 py-2.5 min-h-[44px] rounded-xl transition-colors"
                                    >
                                      <span>
                                        {t('কুরিয়ার ওয়েবসাইটে ট্র্যাক করুন', 'Track on Courier Website')}
                                      </span>
                                      <ExternalLink className="w-4 h-4" />
                                    </a>
                                  )}
                                </div>
                              ) : (
                                <p className="text-sm font-medium text-[#4b5563] leading-relaxed">
                                  {t(
                                    'পার্সেলটি কুরিয়ারে পাঠানো হলে কনসাইনমেন্ট আইডি ও ট্র্যাকিং তথ্য এখানে দেখা যাবে।',
                                    'Once your parcel is handed to the courier, the real consignment ID and tracking details will appear here.'
                                  )}
                                </p>
                              )}
                            </section>

                            {/* Delivery Address & Payment Details */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="bg-white border border-[#e6e3dd] rounded-2xl p-5 space-y-1.5 text-sm">
                                <p className="font-extrabold text-[#111827] flex items-center gap-2 mb-2">
                                  <MapPin className="w-4.5 h-4.5 text-[#15803d] shrink-0" />
                                  <span>{t('ডেলিভারি এলাকা', 'Delivery Area')}</span>
                                </p>
                                {order.customerName && (
                                  <p className="font-bold text-[#111827]">{order.customerName}</p>
                                )}
                                {order.phone && (
                                  <p className="font-mono font-semibold text-[#374151] tabular-nums">
                                    {order.phone}
                                  </p>
                                )}
                                {order.address?.fullAddress && (
                                  <p className="text-[#374151] leading-relaxed font-medium">
                                    {order.address.fullAddress}
                                  </p>
                                )}
                                <p className="text-[#111827] font-semibold">
                                  {[order.address?.area, order.address?.district]
                                    .filter(Boolean)
                                    .join(', ') || t('উল্লেখ নেই', 'Not provided')}
                                </p>
                                {(() => {
                                  const orderZone = inferDeliveryZone(order.address?.district || '');
                                  const orderEta = formatDeliveryEtaForZone(
                                    orderZone,
                                    deliverySettings,
                                    language
                                  );
                                  const orderZoneLabel =
                                    orderZone === 'chattogram'
                                      ? t(DELIVERY_LABEL_INSIDE_BN, DELIVERY_LABEL_INSIDE_EN)
                                      : t(DELIVERY_LABEL_OUTSIDE_BN, DELIVERY_LABEL_OUTSIDE_EN);
                                  return (
                                    <p className="text-xs sm:text-sm font-semibold text-[#15803d] pt-1 tabular-nums flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        {t(
                                          `ডেলিভারি সময় (${orderZoneLabel}): ${orderEta}`,
                                          `Delivery Time (${orderZoneLabel}): ${orderEta}`
                                        )}
                                      </span>
                                    </p>
                                  );
                                })()}
                                {isGuestVerifiedView && (
                                  <p className="text-xs font-medium text-[#6b7280] pt-1">
                                    {t(
                                      'নিরাপত্তার জন্য নাম, ফোন নম্বর ও পূর্ণ ঠিকানা লুকানো হয়েছে।',
                                      'Name, phone number, and street address are hidden for privacy.'
                                    )}
                                  </p>
                                )}
                              </div>

                              <div className="bg-white border border-[#e6e3dd] rounded-2xl p-5 space-y-2 text-sm">
                                <p className="font-extrabold text-[#111827] flex items-center gap-2 mb-2">
                                  <Banknote className="w-4.5 h-4.5 text-[#15803d] shrink-0" />
                                  <span>{t('পেমেন্ট তথ্য', 'Payment Details')}</span>
                                </p>
                                <div className="flex justify-between gap-2">
                                  <span className="text-[#4b5563] font-medium">
                                    {t('মাধ্যম:', 'Method:')}
                                  </span>
                                  <span className="font-bold text-[#111827]">
                                    {formatTrackingPaymentMethodLabel(order.paymentMethod, language)}
                                  </span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-[#4b5563] font-medium">
                                    {t('পেমেন্ট অবস্থা:', 'Payment Status:')}
                                  </span>
                                  <span
                                    className={`font-bold ${
                                      order.paymentStatus === 'Paid' ? 'text-[#15803d]' : 'text-[#b45309]'
                                    }`}
                                  >
                                    {formatTrackingPaymentStatusLabel(order.paymentStatus, language)}
                                  </span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-[#4b5563] font-medium">
                                    {t('অর্ডার অবস্থা:', 'Order Status:')}
                                  </span>
                                  <span className={`font-bold ${getOrderStatusTextClass(order.status)}`}>
                                    {formatTrackingOrderStatusLabel(order.status, language)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Ordered Items & Price Breakdown */}
                            <section className="bg-white border border-[#e6e3dd] rounded-2xl overflow-hidden">
                              <div className="px-5 py-3.5 border-b border-[#f0ede7]">
                                <h3 className="text-base font-extrabold text-[#111827] flex items-center gap-2">
                                  <Package className="w-5 h-5 text-[#15803d] shrink-0" />
                                  <span>
                                    {t('অর্ডারকৃত পণ্যসমূহ', 'Ordered Items')} ({fmtNum(totalQty)})
                                  </span>
                                </h3>
                              </div>

                              <ul className="divide-y divide-[#f0ede7]">
                                {order.items.map((item, idx) => {
                                  const bundle = isBundleCartItem(item);
                                  const unitPrice =
                                    typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
                                      ? item.unitPrice
                                      : Number(item.product.price) || 0;
                                  const qty = Number(item.quantity) || 1;
                                  const lineTotal = unitPrice * qty;
                                  const img = getPreferredProductImage(item.product);
                                  const name = renderItemDisplayName(item);
                                  const variants = [
                                    item.selectedSize && `${t('সাইজ:', 'Size:')} ${item.selectedSize}`,
                                    item.selectedColor && `${t('রঙ:', 'Color:')} ${item.selectedColor}`,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ');

                                  return (
                                    <li
                                      key={`${item.product.id}-${idx}`}
                                      className="p-4 sm:px-5 flex items-center gap-3.5"
                                    >
                                      <TrackingItemThumb src={img} alt={name} />

                                      <div className="min-w-0 flex-1 space-y-0.5">
                                        <p className="text-sm sm:text-[15px] font-bold text-[#111827] leading-snug break-words">
                                          {name}
                                        </p>
                                        {bundle && (
                                          <p className="text-xs font-bold text-[#15803d]">
                                            {t('কম্বো বান্ডেল', 'Combo Bundle')}
                                          </p>
                                        )}
                                        {variants && (
                                          <p className="text-xs font-medium text-[#6b7280]">{variants}</p>
                                        )}
                                        <p className="text-sm font-semibold text-[#4b5563] tabular-nums">
                                          {formatPrice(unitPrice)} × {fmtNum(qty)}
                                        </p>
                                        <p
                                          className={`text-xs font-bold mt-0.5 ${getOrderStatusTextClass(
                                            item.itemStatus || order.status
                                          )}`}
                                        >
                                          {t('অবস্থা:', 'Status:')}{' '}
                                          {formatTrackingOrderStatusLabel(
                                            item.itemStatus || order.status,
                                            language
                                          )}
                                        </p>
                                      </div>

                                      <p className="text-base sm:text-lg font-extrabold text-[#111827] tabular-nums shrink-0 text-right">
                                        {formatPrice(lineTotal)}
                                      </p>
                                    </li>
                                  );
                                })}
                              </ul>

                              <div className="bg-[#faf9f7] border-t border-[#e6e3dd] px-5 py-4 space-y-2 text-sm sm:text-base tabular-nums">
                                <div className="flex justify-between text-[#374151]">
                                  <span className="font-semibold">{t('পণ্যের মোট মূল্য', 'Subtotal')}</span>
                                  <span className="font-bold text-[#111827]">
                                    {formatPrice(subtotalVal)}
                                  </span>
                                </div>
                                {discountVal > 0 && (
                                  <div className="flex justify-between text-[#15803d] font-bold">
                                    <span>
                                      {t('কুপন ছাড়', 'Discount')}
                                      {order.couponCode ? ` (${order.couponCode})` : ''}
                                    </span>
                                    <span>−{formatPrice(discountVal)}</span>
                                  </div>
                                )}
                                <div className="flex justify-between text-[#374151]">
                                  <span className="font-semibold">{t('ডেলিভারি চার্জ', 'Delivery Charge')}</span>
                                  <span className="font-bold text-[#111827]">
                                    {deliveryVal === 0 ? t('ফ্রি', 'Free') : formatPrice(deliveryVal)}
                                  </span>
                                </div>
                                <div className="flex justify-between items-baseline pt-3 border-t-2 border-[#d6d3cd]">
                                  <span className="text-base sm:text-lg font-extrabold text-[#111827]">
                                    {t('সর্বমোট মূল্য', 'Total Amount')}
                                  </span>
                                  <span className="price-highlight text-xl sm:text-2xl font-extrabold">
                                    {formatPrice(totalVal)}
                                  </span>
                                </div>
                              </div>
                            </section>

                            {/* Actions Row */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              {!isGuestVerifiedView && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedOrderForInvoice(order);
                                    setActiveModal('invoice');
                                  }}
                                  className="inline-flex items-center gap-2 bg-white hover:bg-[#faf9f7] border border-[#d6d3cd] hover:border-[#111827] text-[#111827] text-sm font-bold px-4 py-2.5 min-h-[44px] rounded-xl transition-colors cursor-pointer"
                                >
                                  <FileText className="w-4 h-4 text-[#15803d]" />
                                  <span>{t('ইনভয়েস দেখুন / প্রিন্ট', 'View / Print Invoice')}</span>
                                </button>
                              )}

                              {hasHotline && (
                                <a
                                  href={`tel:${sanitizePhoneForDialer(websiteSettings.hotline || '')}`}
                                  className="inline-flex items-center gap-2 text-sm font-bold text-[#15803d] hover:text-[#166534] min-h-[44px] px-2"
                                >
                                  <Phone className="w-4 h-4" />
                                  <span className="tabular-nums">{websiteSettings.hotline}</span>
                                </a>
                              )}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
