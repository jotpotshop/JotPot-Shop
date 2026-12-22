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
  CreditCard,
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
  isBundleCartItem,
  isValidCustomerPhone,
  sanitizePhoneForDialer,
} from '../utils/cart';
import {
  buildCanonicalTimeline,
  formatTrackingOrderStatusLabel,
  formatTrackingPaymentMethodLabel,
  formatTrackingPaymentStatusLabel,
  getRealCourierTracking,
  mapCourierRawStatus,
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
      return 'text-[#0369a1]';
    default:
      return 'text-[#111827]';
  }
}

export const OrderTrackingModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    user,
    orders,
    trackingOrderId,
    setTrackingOrderId,
    setSelectedOrderForInvoice,
    websiteSettings,
    t,
    formatPrice,
    language,
  } = useShop();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchError, setSearchError] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [liveCourierByOrder, setLiveCourierByOrder] = useState<Record<string, LiveCourierState>>({});

  // Strictly filter only orders belonging to the authenticated customer
  const customerOrders = useMemo(() => {
    if (!user.isLoggedIn) return [];
    const cleanUserPhone = (user.phone || '').replace(/\D/g, '');
    const cleanUserEmail = (user.email || '').trim().toLowerCase();
    const userUid = user.uid || '';

    return orders.filter(o => {
      if (o.isDeleted) return false;
      if (userUid && o.customerUid && o.customerUid === userUid) return true;
      if (cleanUserPhone && o.phone) {
        const orderPhone = o.phone.replace(/\D/g, '');
        if (
          orderPhone &&
          (orderPhone === cleanUserPhone ||
            orderPhone.endsWith(cleanUserPhone) ||
            cleanUserPhone.endsWith(orderPhone))
        ) {
          return true;
        }
      }
      if (cleanUserEmail && o.email && o.email.trim().toLowerCase() === cleanUserEmail) return true;
      return false;
    });
  }, [orders, user.isLoggedIn, user.uid, user.phone, user.email]);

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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrackingOrderId(null);
        setActiveModal(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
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
          'আপনার অ্যাকাউন্টে এই আইডি বা ট্র্যাকিং কোডের কোনো অর্ডার পাওয়া যায়নি।',
          'No order matching this ID or tracking code was found in your account.'
        )
      );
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
          'কুরিয়ার ট্র্যাকিং তথ্য এই মুহূর্তে পাওয়া যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#111827]/60 backdrop-blur-[2px]"
      onClick={closeModal}
    >
      <div
        className="bg-[#faf9f7] w-full max-w-3xl max-h-[92vh] rounded-xl border border-[#e6e3dd] shadow-lg overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('অর্ডার ট্র্যাকিং', 'Order Tracking')}
      >
        {/* Header */}
        <div className="bg-white border-b border-[#e6e3dd] px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] flex items-center justify-center text-[#15803d] shrink-0">
              <Truck className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#111827] leading-tight truncate">
                {t('অর্ডার ট্র্যাকিং', 'Order Tracking')}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#6b7280] mt-0.5 truncate">
                {t(
                  'আপনার অর্ডারের বর্তমান অবস্থা ও ডেলিভারি অগ্রগতি দেখুন',
                  'Track your order status, items, and delivery progress'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label={t('বন্ধ করুন', 'Close')}
            className="p-2 rounded-lg text-[#4b5563] hover:text-[#111827] hover:bg-[#faf9f7] border border-transparent hover:border-[#e6e3dd] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-4 sm:p-6 space-y-4">
          {!user.isLoggedIn ? (
            /* Auth Gate */
            <div className="bg-white border border-[#e6e3dd] rounded-xl p-6 sm:p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#faf9f7] border border-[#e6e3dd] flex items-center justify-center text-[#111827] mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-base font-bold text-[#111827]">
                  {t('অর্ডার দেখতে লগইন করুন', 'Sign in to Track Your Orders')}
                </h3>
                <p className="text-xs sm:text-sm text-[#6b7280] leading-relaxed">
                  {t(
                    'আপনার ব্যক্তিগত তথ্য ও অর্ডারের নিরাপত্তার জন্য শুধুমাত্র লগইন করা গ্রাহক নিজের অর্ডার ট্র্যাক করতে পারবেন।',
                    'For your privacy and security, only signed-in customers can view and track their own orders.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('login')}
                className="inline-flex items-center justify-center gap-2 bg-[#15803d] hover:bg-[#166534] text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{t('লগইন / অ্যাকাউন্টে প্রবেশ করুন', 'Sign In to Account')}</span>
              </button>
            </div>
          ) : customerOrders.length === 0 ? (
            /* No Orders State */
            <div className="bg-white border border-[#e6e3dd] rounded-xl p-6 sm:p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#faf9f7] border border-[#e6e3dd] flex items-center justify-center text-[#6b7280] mx-auto">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-base font-bold text-[#111827]">
                  {t('এখনো কোনো অর্ডার নেই', 'No Orders Yet')}
                </h3>
                <p className="text-xs sm:text-sm text-[#6b7280]">
                  {t(
                    'আপনার অ্যাকাউন্টে এখনো কোনো অর্ডার পাওয়া যায়নি। কেনাকাটা শুরু করলে এখানে সব অর্ডার ট্র্যাক করতে পারবেন।',
                    'There are no orders linked to your account yet. Once you place an order, you can track every step here.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex items-center justify-center gap-1.5 bg-[#15803d] hover:bg-[#166534] text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                <span>{t('কেনাকাটা শুরু করুন', 'Browse Products')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              {/* Search Bar */}
              <form onSubmit={handleSearchSubmit} className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => {
                        setSearchQuery(e.target.value);
                        if (searchError) setSearchError('');
                      }}
                      placeholder={t(
                        'অর্ডার আইডি, ট্র্যাকিং কোড বা পণ্যের নাম লিখুন...',
                        'Search by Order ID, Tracking Code, or product name...'
                      )}
                      className="w-full bg-white border border-[#e6e3dd] focus:border-[#15803d] rounded-lg pl-9 pr-3 py-2.5 text-xs sm:text-sm text-[#111827] placeholder:text-[#9ca3af] focus:outline-hidden transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    className="bg-[#111827] hover:bg-black text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    {t('খুঁজুন', 'Track')}
                  </button>
                </div>
                {searchError && (
                  <p className="text-xs text-[#b91c1c] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{searchError}</span>
                  </p>
                )}
              </form>

              {/* Count Summary */}
              <div className="flex items-center justify-between text-xs text-[#6b7280] px-0.5">
                <span className="tabular-nums">
                  {t(
                    `মোট ${fmtNum(displayedOrders.length)}টি অর্ডার`,
                    `${displayedOrders.length} order${displayedOrders.length === 1 ? '' : 's'}`
                  )}
                </span>
                <span className="inline-flex items-center gap-1 text-[#15803d] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t('নিরাপদ গ্রাহক ভিউ', 'Verified customer view')}</span>
                </span>
              </div>

              {/* Orders List (Expand / Collapse) */}
              {displayedOrders.length === 0 ? (
                <div className="bg-white border border-[#e6e3dd] rounded-xl p-6 text-center text-xs sm:text-sm text-[#6b7280]">
                  {t('অনুসন্ধানের সাথে মিলছে এমন কোনো অর্ডার নেই।', 'No orders match your search.')}
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedOrders.map(order => {
                    const isExpanded = expandedOrderId === order.id;
                    const courier = getRealCourierTracking(order);
                    const timeline = buildCanonicalTimeline(order);
                    const live = liveCourierByOrder[order.id];
                    const totalQty = order.items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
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
                    const totalVal = Number(order.totalAmount) || Math.max(0, subtotalVal - discountVal + deliveryVal);

                    return (
                      <article
                        key={order.id}
                        className="bg-white border border-[#e6e3dd] rounded-xl overflow-hidden transition-colors"
                      >
                        {/* Accordion Header */}
                        <button
                          type="button"
                          onClick={() => {
                            const nextId = isExpanded ? null : order.id;
                            setExpandedOrderId(nextId);
                            setTrackingOrderId(nextId);
                          }}
                          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#faf9f7] transition-colors cursor-pointer"
                          aria-expanded={isExpanded}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="font-mono text-xs sm:text-sm font-bold text-[#111827] tabular-nums">
                                #{order.id}
                              </span>
                              <span className="text-[11px] text-[#6b7280] tabular-nums">
                                {order.orderDate}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                              <span className={`font-semibold ${getOrderStatusTextClass(order.status)}`}>
                                {formatTrackingOrderStatusLabel(order.status, language)}
                              </span>
                              <span className="text-[#d1d5db]">•</span>
                              <span className="text-[#6b7280] tabular-nums">
                                {t(`${fmtNum(totalQty)}টি পণ্য`, `${totalQty} item${totalQty === 1 ? '' : 's'}`)}
                              </span>
                              <span className="text-[#d1d5db]">•</span>
                              <span className="font-bold text-[#9f1239] tabular-nums">
                                {formatPrice(totalVal)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="hidden sm:inline text-[11px] font-semibold text-[#4b5563]">
                              {isExpanded ? t('সংক্ষিপ্ত করুন', 'Hide') : t('বিস্তারিত', 'Details')}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[#4b5563]" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#4b5563]" />
                            )}
                          </div>
                        </button>

                        {/* Expanded Body */}
                        {isExpanded && (
                          <div className="border-t border-[#e6e3dd] p-4 sm:p-5 space-y-5 bg-[#faf9f7]/50">
                            {/* Summary Grid: Customer, Payment, Delivery */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              {/* Order & Customer */}
                              <div className="bg-white border border-[#e6e3dd] rounded-lg p-3.5 space-y-1.5 text-xs">
                                <p className="text-[11px] font-semibold text-[#6b7280] uppercase tracking-wider">
                                  {t('অর্ডার ও গ্রাহক', 'Order & Customer')}
                                </p>
                                <p className="font-bold text-[#111827]">{order.customerName}</p>
                                <p className="text-[#4b5563] font-mono text-[11px] tabular-nums">
                                  {order.phone}
                                </p>
                                <p className="text-[#6b7280] text-[11px] tabular-nums">
                                  {t('তারিখ:', 'Date:')} {order.orderDate}
                                </p>
                              </div>

                              {/* Payment Info (separate from Order Status!) */}
                              <div className="bg-white border border-[#e6e3dd] rounded-lg p-3.5 space-y-1.5 text-xs">
                                <p className="text-[11px] font-semibold text-[#6b7280] uppercase tracking-wider flex items-center gap-1">
                                  <CreditCard className="w-3 h-3" />
                                  <span>{t('পেমেন্ট তথ্য', 'Payment')}</span>
                                </p>
                                <p className="font-semibold text-[#111827]">
                                  {formatTrackingPaymentMethodLabel(order.paymentMethod, language)}
                                </p>
                                <p className="text-[11px] text-[#4b5563]">
                                  {t('পেমেন্ট স্ট্যাটাস:', 'Payment Status:')}{' '}
                                  <strong
                                    className={
                                      order.paymentStatus === 'Paid'
                                        ? 'text-[#15803d]'
                                        : 'text-[#b45309]'
                                    }
                                  >
                                    {formatTrackingPaymentStatusLabel(order.paymentStatus, language)}
                                  </strong>
                                </p>
                                <p className="text-[11px] text-[#4b5563]">
                                  {t('অর্ডার স্ট্যাটাস:', 'Order Status:')}{' '}
                                  <strong className={getOrderStatusTextClass(order.status)}>
                                    {formatTrackingOrderStatusLabel(order.status, language)}
                                  </strong>
                                </p>
                              </div>

                              {/* Delivery Address */}
                              <div className="bg-white border border-[#e6e3dd] rounded-lg p-3.5 space-y-1.5 text-xs">
                                <p className="text-[11px] font-semibold text-[#6b7280] uppercase tracking-wider flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  <span>{t('ডেলিভারি ঠিকানা', 'Delivery Address')}</span>
                                </p>
                                <p className="text-[#111827] leading-relaxed">
                                  {order.address?.fullAddress}
                                </p>
                                <p className="text-[11px] text-[#6b7280]">
                                  {[order.address?.area, order.address?.district]
                                    .filter(Boolean)
                                    .join(', ')}
                                </p>
                              </div>
                            </div>

                            {/* Exception Banner: Cancelled / Returned / On Hold */}
                            {timeline.isException && timeline.exceptionStatus && (
                              <div
                                className={`rounded-lg border p-3.5 sm:p-4 flex items-start gap-3 ${
                                  timeline.exceptionStatus === 'On Hold'
                                    ? 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
                                    : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
                                }`}
                              >
                                {timeline.exceptionStatus === 'Cancelled' ? (
                                  <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                                ) : timeline.exceptionStatus === 'Returned' ? (
                                  <RotateCcw className="w-5 h-5 shrink-0 mt-0.5" />
                                ) : (
                                  <PauseCircle className="w-5 h-5 shrink-0 mt-0.5" />
                                )}
                                <div className="min-w-0 space-y-1 text-xs">
                                  <p className="font-bold text-sm">
                                    {formatTrackingOrderStatusLabel(timeline.exceptionStatus, language)}
                                  </p>
                                  {timeline.exceptionEntry?.date && (
                                    <p className="text-[11px] opacity-85 tabular-nums">
                                      {timeline.exceptionEntry.date}
                                    </p>
                                  )}
                                  {(order.cancelReason ||
                                    order.holdReason ||
                                    timeline.exceptionEntry?.note ||
                                    timeline.exceptionEntry?.description ||
                                    timeline.exceptionEntry?.descriptionBn) && (
                                    <p className="leading-relaxed opacity-95">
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

                            {/* 7-Step Visual Timeline */}
                            <section className="bg-white border border-[#e6e3dd] rounded-lg p-4 sm:p-5 space-y-4">
                              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#f0ede7]">
                                <h3 className="text-xs sm:text-sm font-bold text-[#111827] flex items-center gap-2">
                                  <Clock className="w-4 h-4 text-[#15803d]" />
                                  <span>{t('অর্ডারের অগ্রগতি (৭ ধাপ)', 'Order Progress (7 Steps)')}</span>
                                </h3>
                                <span
                                  className={`text-[11px] font-bold ${getOrderStatusTextClass(order.status)}`}
                                >
                                  {formatTrackingOrderStatusLabel(order.status, language)}
                                </span>
                              </div>

                              <ol className="relative space-y-0">
                                {timeline.steps.map((step, idx) => {
                                  const Icon = STEP_ICON_MAP[step.status] || Box;
                                  const isLast = idx === timeline.steps.length - 1;
                                  const isCompleted = step.state === 'completed';
                                  const isCurrent = step.state === 'current';

                                  return (
                                    <li key={step.status} className="relative flex gap-3.5 pb-4 last:pb-0">
                                      {/* Vertical connector line */}
                                      {!isLast && (
                                        <span
                                          aria-hidden="true"
                                          className={`absolute left-[15px] top-8 bottom-0 w-px ${
                                            isCompleted ? 'bg-[#15803d]' : 'bg-[#e6e3dd]'
                                          }`}
                                        />
                                      )}

                                      {/* Step Icon Circle */}
                                      <div
                                        className={`relative z-10 w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                          isCompleted
                                            ? 'bg-[#15803d] border-[#15803d] text-white'
                                            : isCurrent
                                              ? 'bg-[#f0fdf4] border-[#15803d] text-[#15803d] ring-4 ring-[#15803d]/10'
                                              : 'bg-[#faf9f7] border-[#e6e3dd] text-[#9ca3af]'
                                        }`}
                                      >
                                        <Icon className="w-3.5 h-3.5" />
                                      </div>

                                      {/* Step Content */}
                                      <div className="min-w-0 flex-1 pt-0.5 space-y-0.5">
                                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                                          <p
                                            className={`text-xs sm:text-[13px] leading-snug ${
                                              isCurrent
                                                ? 'font-bold text-[#15803d]'
                                                : isCompleted
                                                  ? 'font-semibold text-[#111827]'
                                                  : 'font-medium text-[#9ca3af]'
                                            }`}
                                          >
                                            {language === 'bn' ? step.labelBn : step.labelEn}
                                            {isCurrent && (
                                              <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-[#15803d]">
                                                • {t('বর্তমান ধাপ', 'Current')}
                                              </span>
                                            )}
                                          </p>
                                          {step.date && (isCompleted || isCurrent) && (
                                            <span className="text-[10px] sm:text-[11px] font-mono text-[#6b7280] tabular-nums shrink-0">
                                              {step.date}
                                            </span>
                                          )}
                                        </div>
                                        <p
                                          className={`text-[11px] leading-relaxed ${
                                            isCompleted || isCurrent ? 'text-[#4b5563]' : 'text-[#9ca3af]'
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

                              {/* Additional Tracking Notes recorded by staff */}
                              {timeline.extraNotes.length > 0 && (
                                <div className="pt-3 border-t border-[#f0ede7] space-y-2">
                                  <p className="text-[11px] font-semibold text-[#6b7280]">
                                    {t('ট্র্যাকিং আপডেট নোট', 'Tracking Notes')}
                                  </p>
                                  {timeline.extraNotes.map((entry, i) => (
                                    <div key={i} className="text-[11px] text-[#374151] flex justify-between gap-2">
                                      <span>
                                        {entry.note ||
                                          (language === 'bn'
                                            ? entry.descriptionBn || entry.description
                                            : entry.description || entry.descriptionBn)}
                                      </span>
                                      {entry.date && (
                                        <span className="font-mono text-[#6b7280] tabular-nums shrink-0">
                                          {entry.date}
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </section>

                            {/* Real Courier Tracking Block */}
                            <section className="bg-white border border-[#e6e3dd] rounded-lg p-4 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#f0ede7]">
                                <h3 className="text-xs sm:text-sm font-bold text-[#111827] flex items-center gap-2">
                                  <Truck className="w-4 h-4 text-[#15803d]" />
                                  <span>{t('কুরিয়ার ট্র্যাকিং', 'Courier Tracking')}</span>
                                </h3>
                                {courier.isSteadfast && courier.lookupCode && (
                                  <button
                                    type="button"
                                    disabled={live?.loading}
                                    onClick={() => handleRefreshCourier(order)}
                                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#15803d] hover:text-[#166534] border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                                  >
                                    <RefreshCw
                                      className={`w-3.5 h-3.5 ${live?.loading ? 'animate-spin' : ''}`}
                                    />
                                    <span>
                                      {live?.loading
                                        ? t('যাচাই হচ্ছে...', 'Checking...')
                                        : t('লাইভ স্ট্যাটাস রিফ্রেশ', 'Refresh Status')}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {courier.hasAnyTracking ? (
                                <div className="space-y-2.5 text-xs">
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div>
                                      <p className="text-[11px] text-[#6b7280]">{t('কুরিয়ার', 'Courier')}</p>
                                      <p className="font-semibold text-[#111827]">
                                        {courier.courierName || t('নির্ধারিত হয়নি', 'Not specified')}
                                      </p>
                                    </div>
                                    {courier.consignmentId && (
                                      <div>
                                        <p className="text-[11px] text-[#6b7280]">
                                          {t('কনসাইনমেন্ট আইডি', 'Consignment ID')}
                                        </p>
                                        <p className="font-mono font-semibold text-[#111827] tabular-nums">
                                          {courier.consignmentId}
                                        </p>
                                      </div>
                                    )}
                                    {courier.trackingCode && (
                                      <div>
                                        <p className="text-[11px] text-[#6b7280]">
                                          {t('ট্র্যাকিং কোড', 'Tracking Code')}
                                        </p>
                                        <p className="font-mono font-semibold text-[#111827] tabular-nums">
                                          {courier.trackingCode}
                                        </p>
                                      </div>
                                    )}
                                  </div>

                                  {live && !live.loading && (
                                    <div
                                      className={`rounded-lg border px-3 py-2 text-[11px] ${
                                        live.error
                                          ? 'bg-[#faf9f7] border-[#e6e3dd] text-[#4b5563]'
                                          : 'bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]'
                                      }`}
                                    >
                                      {live.error ? (
                                        <p>{live.error}</p>
                                      ) : (
                                        <p className="font-semibold">
                                          {t('কুরিয়ার লাইভ স্ট্যাটাস:', 'Live Courier Status:')}{' '}
                                          {language === 'bn' ? live.labelBn : live.labelEn}
                                          {live.checkedAt && (
                                            <span className="font-normal opacity-80 ml-1.5 tabular-nums">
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
                                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803d] hover:text-[#166534] underline underline-offset-2"
                                    >
                                      <span>
                                        {t('কুরিয়ার ওয়েবসাইটে ট্র্যাক করুন', 'Track on Courier Website')}
                                      </span>
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </div>
                              ) : (
                                <p className="text-xs text-[#6b7280] leading-relaxed">
                                  {t(
                                    'কুরিয়ার ট্র্যাকিং তথ্য এখনো পাওয়া যায়নি। পার্সেলটি কুরিয়ারে হস্তান্তর হলে কনসাইনমেন্ট আইডি ও ট্র্যাকিং কোড এখানে যুক্ত হবে।',
                                    'Courier tracking is not available yet. Once your parcel is handed over to the courier, the real consignment ID and tracking code will appear here.'
                                  )}
                                </p>
                              )}
                            </section>

                            {/* Ordered Items List (Bundle-aware) */}
                            <section className="bg-white border border-[#e6e3dd] rounded-lg overflow-hidden">
                              <div className="px-4 py-3 border-b border-[#f0ede7]">
                                <h3 className="text-xs sm:text-sm font-bold text-[#111827] flex items-center gap-2">
                                  <Package className="w-4 h-4 text-[#15803d]" />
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
                                  const name = bundle
                                    ? language === 'bn'
                                      ? item.bundleTitleBn || item.bundleTitle || getLocalizedProductName(item.product, language)
                                      : item.bundleTitle || item.bundleTitleBn || getLocalizedProductName(item.product, language)
                                    : getLocalizedProductName(item.product, language);
                                  const variants = [
                                    item.selectedSize && `${t('সাইজ:', 'Size:')} ${item.selectedSize}`,
                                    item.selectedColor && `${t('রঙ:', 'Color:')} ${item.selectedColor}`,
                                  ]
                                    .filter(Boolean)
                                    .join(' • ');

                                  return (
                                    <li key={`${item.product.id}-${idx}`} className="p-3.5 sm:px-4 flex items-center gap-3">
                                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg border border-[#e6e3dd] bg-[#faf9f7] overflow-hidden flex items-center justify-center shrink-0">
                                        {img ? (
                                          <img
                                            src={img}
                                            alt={name}
                                            referrerPolicy="no-referrer"
                                            className="w-full h-full object-cover"
                                          />
                                        ) : (
                                          <Package className="w-5 h-5 text-[#9ca3af]" />
                                        )}
                                      </div>

                                      <div className="min-w-0 flex-1 space-y-0.5">
                                        <p className="text-xs sm:text-[13px] font-semibold text-[#111827] leading-snug line-clamp-2">
                                          {name}
                                        </p>
                                        {bundle && (
                                          <p className="text-[10px] font-semibold text-[#15803d]">
                                            {t('বান্ডেল অফার', 'Bundle Offer')}
                                          </p>
                                        )}
                                        {variants && (
                                          <p className="text-[11px] text-[#6b7280]">{variants}</p>
                                        )}
                                        <p className="text-[11px] text-[#4b5563] tabular-nums">
                                          {formatPrice(unitPrice)} × {fmtNum(qty)}
                                        </p>
                                      </div>

                                      <div className="text-right shrink-0">
                                        <p className="text-xs sm:text-sm font-bold text-[#111827] tabular-nums">
                                          {formatPrice(lineTotal)}
                                        </p>
                                      </div>
                                    </li>
                                  );
                                })}
                              </ul>

                              {/* Price Breakdown */}
                              <div className="bg-[#faf9f7] border-t border-[#e6e3dd] px-4 py-3.5 space-y-1.5 text-xs">
                                <div className="flex justify-between text-[#4b5563]">
                                  <span>{t('পণ্যের মোট মূল্য', 'Subtotal')}</span>
                                  <span className="tabular-nums font-medium text-[#111827]">
                                    {formatPrice(subtotalVal)}
                                  </span>
                                </div>
                                {discountVal > 0 && (
                                  <div className="flex justify-between text-[#15803d]">
                                    <span>
                                      {t('ছাড়', 'Discount')}
                                      {order.couponCode ? ` (${order.couponCode})` : ''}
                                    </span>
                                    <span className="tabular-nums font-semibold">
                                      -{formatPrice(discountVal)}
                                    </span>
                                  </div>
                                )}
                                <div className="flex justify-between text-[#4b5563]">
                                  <span>{t('ডেলিভারি চার্জ', 'Delivery Charge')}</span>
                                  <span className="tabular-nums font-medium text-[#111827]">
                                    {deliveryVal === 0 ? t('ফ্রি', 'Free') : formatPrice(deliveryVal)}
                                  </span>
                                </div>
                                <div className="flex justify-between pt-2 border-t border-[#e6e3dd] text-sm font-bold">
                                  <span className="text-[#111827]">{t('সর্বমোট', 'Total Amount')}</span>
                                  <span className="text-[#9f1239] tabular-nums">
                                    {formatPrice(totalVal)}
                                  </span>
                                </div>
                              </div>
                            </section>

                            {/* Actions Row */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedOrderForInvoice(order);
                                  setActiveModal('invoice');
                                }}
                                className="inline-flex items-center gap-1.5 bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] hover:border-[#9ca3af] text-[#111827] text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5 text-[#15803d]" />
                                <span>{t('ইনভয়েস দেখুন / প্রিন্ট', 'View / Print Invoice')}</span>
                              </button>

                              {hasHotline && (
                                <a
                                  href={`tel:${sanitizePhoneForDialer(websiteSettings.hotline || '')}`}
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803d] hover:text-[#166534]"
                                >
                                  <Phone className="w-3.5 h-3.5" />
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
