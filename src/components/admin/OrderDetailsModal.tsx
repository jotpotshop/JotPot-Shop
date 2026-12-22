import React, { useEffect, useState } from 'react';
import {
  X,
  Phone,
  PhoneOff,
  MessageCircle,
  MapPin,
  Package,
  Truck,
  Printer,
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Save,
  CreditCard,
  User,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { Order, OrderStatus } from '../../types';
import { buildInvoiceData } from '../../utils/invoice';
import {
  buildWhatsAppUrl,
  getPreferredProductImage,
  isValidCustomerPhone,
  sanitizePhoneForDialer,
} from '../../utils/cart';
import { getLocalizedProductName, toLocalizedDigits } from '../../utils/localize';

interface OrderDetailsModalProps {
  order: Order | null;
  onClose: () => void;
}

const ORDER_STATUS_OPTIONS: { value: OrderStatus; labelBn: string; labelEn: string }[] = [
  { value: 'Pending', labelBn: 'নতুন (Pending)', labelEn: 'Pending' },
  { value: 'Confirmed', labelBn: 'কনফার্মড (Confirmed)', labelEn: 'Confirmed' },
  { value: 'Processing', labelBn: 'প্রসেসিং (Processing)', labelEn: 'Processing' },
  { value: 'Packed', labelBn: 'ডিসপ্যাচে প্রস্তুত (Packed)', labelEn: 'Packed' },
  { value: 'Shipped', labelBn: 'শিপড / কুরিয়ারে পাঠানো (Shipped)', labelEn: 'Shipped' },
  { value: 'Out for Delivery', labelBn: 'ডেলিভারির পথে (Out for Delivery)', labelEn: 'Out for Delivery' },
  { value: 'Delivered', labelBn: 'ডেলিভার্ড (Delivered)', labelEn: 'Delivered' },
  { value: 'On Hold', labelBn: 'হোল্ডে রাখা (On Hold)', labelEn: 'On Hold' },
  { value: 'Cancelled', labelBn: 'বাতিল (Cancelled)', labelEn: 'Cancelled' },
  { value: 'Returned', labelBn: 'রিটার্ন (Returned)', labelEn: 'Returned' },
];

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({ order, onClose }) => {
  const {
    currentRole,
    adminUser,
    websiteSettings,
    updateOrderStatus,
    updateOrderTrackingInfo,
    updateOrderAdminNotes,
    softDeleteOrders,
    setOrderForCourier,
    setSelectedOrderForInvoice,
    setOrderForShippingLabel,
    setActiveModal,
    formatPrice,
    showToast,
    t,
    language,
  } = useShop();

  const [pendingStatus, setPendingStatus] = useState<OrderStatus>('Pending');
  const [statusReason, setStatusReason] = useState('');
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  const [adminNotes, setAdminNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [courierNameInput, setCourierNameInput] = useState('Steadfast');
  const [consignmentIdInput, setConsignmentIdInput] = useState('');
  const [trackingCodeInput, setTrackingCodeInput] = useState('');
  const [trackingUrlInput, setTrackingUrlInput] = useState('');
  const [trackingNoteInput, setTrackingNoteInput] = useState('');
  const [savingTracking, setSavingTracking] = useState(false);
  const [showTrackingForm, setShowTrackingForm] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteStepTwo, setDeleteStepTwo] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (order) {
      setPendingStatus(order.status);
      setAdminNotes(order.adminNotes || '');
      setStatusReason('');
      setConfirmingStatus(false);
      setShowDeleteConfirm(false);
      setDeleteStepTwo(false);
      setDeleteReason('');
      setCourierNameInput(order.courierInfo?.courierName || order.courier || 'Steadfast');
      setConsignmentIdInput(order.courierInfo?.consignmentId || '');
      setTrackingCodeInput(order.courierInfo?.trackingCode || order.trackingNumber || '');
      setTrackingUrlInput(order.courierInfo?.trackingUrl || '');
      setTrackingNoteInput('');
      setShowTrackingForm(false);
    }
  }, [order]);

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [order, onClose]);

  if (!order) return null;

  const isSuperAdmin = (adminUser?.role || currentRole) === 'SUPER_ADMIN';
  const hasValidPhone = isValidCustomerPhone(order.phone);
  const telHref = hasValidPhone ? `tel:${sanitizePhoneForDialer(order.phone)}` : undefined;
  const storeLabel = (
    language === 'bn'
      ? websiteSettings.storeNameBn || websiteSettings.storeName
      : websiteSettings.storeName || websiteSettings.storeNameBn
  ).trim();
  const whatsappUrl = buildWhatsAppUrl(
    order.phone,
    language === 'bn'
      ? `আসসালামু আলাইকুম ${order.customerName},${storeLabel ? ` ${storeLabel} থেকে` : ''} আপনার অর্ডার #${order.id} সম্পর্কে যোগাযোগ করছি।`
      : `Assalamu Alaikum ${order.customerName}, contacting you${storeLabel ? ` from ${storeLabel}` : ''} regarding your order #${order.id}.`
  );

  const invoiceSummary = buildInvoiceData(order, websiteSettings, language);
  const totalItemsQty = invoiceSummary.totalQuantity;
  const fmtQty = (n: number) => toLocalizedDigits(String(n), language);

  const handleRequestStatusSave = () => {
    if (pendingStatus === order.status) return;
    setConfirmingStatus(true);
  };

  const handleSaveTracking = async () => {
    setSavingTracking(true);
    try {
      const res = await updateOrderTrackingInfo(order.id, {
        courierName: courierNameInput,
        consignmentId: consignmentIdInput,
        trackingCode: trackingCodeInput,
        trackingUrl: trackingUrlInput,
        note: trackingNoteInput,
      });
      if (res.success) {
        showToast(t('কুরিয়ার ও ট্র্যাকিং তথ্য সংরক্ষিত হয়েছে', 'Courier tracking info saved'));
        setTrackingNoteInput('');
        setShowTrackingForm(false);
      } else {
        showToast(res.error || t('সংরক্ষণ করা যায়নি', 'Failed to save tracking info'), 'error');
      }
    } finally {
      setSavingTracking(false);
    }
  };

  const handleConfirmStatusSave = async () => {
    setSavingStatus(true);
    try {
      const res = await updateOrderStatus(order.id, pendingStatus, statusReason.trim() || undefined);
      if (res.success) {
        showToast(
          t(
            `অর্ডার #${order.id} এর স্ট্যাটাস "${pendingStatus}" আপডেট হয়েছে।`,
            `Order #${order.id} status updated to "${pendingStatus}".`
          ),
          'success'
        );
        setConfirmingStatus(false);
        setStatusReason('');
      } else {
        showToast(
          t(
            `স্ট্যাটাস আপডেট ব্যর্থ: ${res.error || 'অজানা ত্রুটি'}`,
            `Failed to update status: ${res.error || 'Unknown error'}`
          ),
          'error'
        );
      }
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      const res = await updateOrderAdminNotes(order.id, adminNotes.trim());
      if (res.success) {
        showToast(t('অ্যাডমিন নোট সংরক্ষণ করা হয়েছে।', 'Admin note saved.'), 'success');
      } else {
        showToast(
          t(
            `নোট সংরক্ষণ ব্যর্থ: ${res.error || 'অজানা ত্রুটি'}`,
            `Failed to save note: ${res.error || 'Unknown error'}`
          ),
          'error'
        );
      }
    } finally {
      setSavingNotes(false);
    }
  };

  const handleConfirmSoftDelete = async () => {
    setDeleting(true);
    try {
      const res = await softDeleteOrders([order.id], deleteReason);
      if (res.success) {
        setShowDeleteConfirm(false);
        onClose();
      } else {
        showToast(res.error || t('অর্ডার আর্কাইভ করা যায়নি।', 'Failed to archive order.'), 'error');
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white rounded-xl w-full max-w-4xl border border-[#e6e3dd] overflow-hidden my-auto max-h-[94dvh] flex flex-col"
      >
        {/* 1. Order Overview Header */}
        <div className="px-5 py-4 bg-[#111827] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <h3 className="font-bold text-base font-mono tabular-nums">#{order.id}</h3>
              <span className="text-white/40">·</span>
              <span className="font-semibold text-[#86efac]">{order.status}</span>
              {order.isDeleted && (
                <>
                  <span className="text-white/40">·</span>
                  <span className="font-semibold text-[#fca5a5]">{t('আর্কাইভ করা', 'Archived')}</span>
                </>
              )}
            </div>
            <p className="text-[11px] text-gray-300 mt-0.5 tabular-nums">
              {t('তারিখ:', 'Date:')} {order.orderDate} · {t('সোর্স:', 'Source:')} {order.orderSource || 'Website'} · {t('মোট পণ্য:', 'Items:')} {t(`${fmtQty(totalItemsQty)}টি`, `${totalItemsQty}`)} · {t('সর্বমোট:', 'Total:')} {formatPrice(invoiceSummary.grandTotal)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('বন্ধ করুন', 'Close')}
            className="p-2 text-gray-300 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs bg-[#faf9f7]">
          {/* Action Panel */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {hasValidPhone ? (
              <a
                href={telHref}
                className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3.5 py-2.5 min-h-[40px] rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>{t('কল করুন', 'Call')}</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                title={t('গ্রাহকের সঠিক ফোন নম্বর পাওয়া যায়নি', 'Valid phone number unavailable')}
                className="bg-white border border-[#e6e3dd] text-[#9ca3af] font-semibold px-3.5 py-2.5 min-h-[40px] rounded-lg flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <PhoneOff className="w-4 h-4 shrink-0" />
                <span>{t('নম্বর নেই', 'No Phone')}</span>
              </button>
            )}

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white hover:bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] font-semibold px-3.5 py-2.5 min-h-[40px] rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="bg-white text-[#9ca3af] border border-[#e6e3dd] font-semibold px-3.5 py-2.5 min-h-[40px] rounded-lg flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t('WhatsApp নেই', 'No WhatsApp')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedOrderForInvoice(order);
                setActiveModal('invoice');
              }}
              className="bg-white hover:bg-[#f6f5f2] border border-[#e6e3dd] text-[#111827] font-semibold px-3.5 py-2.5 min-h-[40px] rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>{t('ইনভয়েস প্রিন্ট', 'Print Invoice')}</span>
            </button>

            <button
              type="button"
              onClick={() => setOrderForShippingLabel(order)}
              className="bg-white hover:bg-[#f6f5f2] border border-[#e6e3dd] text-[#111827] font-semibold px-3.5 py-2.5 min-h-[40px] rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>{t('শিপিং লেবেল', 'Shipping Label')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column */}
            <div className="lg:col-span-7 space-y-4">
              {/* 2. Customer Information */}
              <section className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-2.5">
                <h4 className="font-semibold text-[#111827] flex items-center gap-1.5 text-xs pb-2 border-b border-[#f0ede7]">
                  <User className="w-3.5 h-3.5 text-[#15803d]" />
                  <span>{t('গ্রাহকের তথ্য', 'Customer Information')}</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <span className="text-[11px] text-[#6b7280] block">{t('নাম', 'Name')}</span>
                    <span className="font-semibold text-[#111827]">{order.customerName}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#6b7280] block">{t('মোবাইল', 'Phone')}</span>
                    <span className="font-mono font-semibold text-[#111827] tabular-nums">
                      {order.phone || t('দেওয়া নেই', 'Not provided')}
                    </span>
                    {order.alternativePhone && (
                      <span className="block font-mono text-[11px] text-[#6b7280] tabular-nums">
                        {t('বিকল্প:', 'Alt:')} {order.alternativePhone}
                      </span>
                    )}
                  </div>
                </div>
                <div className="pt-1 flex items-start gap-1.5 text-[#374151]">
                  <MapPin className="w-3.5 h-3.5 text-[#6b7280] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    {[order.address?.fullAddress, order.address?.area, order.address?.district]
                      .filter(Boolean)
                      .join(', ') || t('ঠিকানা দেওয়া নেই', 'No address provided')}
                  </span>
                </div>
                {order.customerNote && (
                  <p className="bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-3 py-2 text-[11px] text-[#374151]">
                    <strong className="text-[#111827]">{t('গ্রাহকের নোট:', 'Customer Note:')}</strong> {order.customerNote}
                  </p>
                )}
              </section>

              {/* 3. Product Information & 4. Price Breakdown */}
              <section className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-3">
                <h4 className="font-semibold text-[#111827] flex items-center gap-1.5 text-xs pb-2 border-b border-[#f0ede7]">
                  <Package className="w-3.5 h-3.5 text-[#15803d]" />
                  <span>
                    {t(`অর্ডারকৃত পণ্যসমূহ (${fmtQty(totalItemsQty)}টি)`, `Ordered Items (${totalItemsQty})`)}
                  </span>
                </h4>

                <div className="divide-y divide-[#f0ede7]">
                  {(Array.isArray(order.items) ? order.items : []).map((item, idx) => {
                    const img = getPreferredProductImage(item.product);
                    const lineItem = invoiceSummary.items[idx];
                    const unitPrice = lineItem ? lineItem.unitPrice : Number(item.product?.price) || 0;
                    const qty = lineItem ? lineItem.quantity : Number(item.quantity) || 1;
                    const prodName = lineItem
                      ? lineItem.name
                      : item.product
                      ? getLocalizedProductName(item.product, language)
                      : t('পণ্য', 'Product');
                    const isBundle = Boolean(item.isBundle && item.bundleId);
                    return (
                      <div key={`${item.bundleId || item.product?.id || idx}-${idx}`} className="py-2.5 first:pt-0 flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg border border-[#e6e3dd] bg-[#faf9f7] overflow-hidden shrink-0 flex items-center justify-center">
                          {img ? (
                            <img
                              src={img}
                              alt={prodName}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <Package className="w-4 h-4 text-[#9ca3af]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#111827] leading-snug break-words">
                            {prodName}
                          </p>
                          <p className="text-[11px] text-[#6b7280] mt-0.5 tabular-nums">
                            {formatPrice(unitPrice)} × {fmtQty(qty)}
                            {isBundle ? ` · ${t('কম্বো বান্ডেল', 'Combo Bundle')}` : ''}
                            {!isBundle && item.selectedColor ? ` · ${item.selectedColor}` : ''}
                            {!isBundle && item.selectedSize ? ` · ${t('সাইজ:', 'Size:')} ${item.selectedSize}` : ''}
                          </p>
                        </div>
                        <span className="price-highlight shrink-0">
                          {formatPrice(unitPrice * qty)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Price Breakdown */}
                <div className="border-t border-[#e6e3dd] pt-3 space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-[#374151]">
                    <span>{t('সাবটোটাল', 'Subtotal')}</span>
                    <span className="font-medium text-[#111827]">{formatPrice(invoiceSummary.subtotal)}</span>
                  </div>
                  {(invoiceSummary.discount > 0 || invoiceSummary.couponCode) && (
                    <div className="flex justify-between text-[#15803d]">
                      <span>
                        {invoiceSummary.couponCode
                          ? `${t('কুপন ছাড়', 'Coupon Discount')} (${invoiceSummary.couponCode})`
                          : t('ডিসকাউন্ট', 'Discount')}
                      </span>
                      <span className="font-medium">−{formatPrice(invoiceSummary.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#374151]">
                    <span>{t('ডেলিভারি চার্জ', 'Delivery Charge')}</span>
                    <span className="font-medium text-[#111827]">
                      {invoiceSummary.deliveryFee === 0 ? t('ফ্রি', 'Free') : formatPrice(invoiceSummary.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-[#111827] pt-2 border-t border-[#111827]">
                    <span>{t('সর্বমোট', 'Grand Total')}</span>
                    <span className="price-highlight">{formatPrice(invoiceSummary.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-[#374151]">
                    <span>{t('পরিশোধিত', 'Paid')}</span>
                    <span className="font-semibold text-[#15803d]">{formatPrice(invoiceSummary.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-semibold">
                    <span className="text-[#111827]">{t('বাকি (Due)', 'Due')}</span>
                    <span className={invoiceSummary.dueAmount > 0 ? 'text-[#b45309]' : 'text-[#15803d]'}>
                      {formatPrice(invoiceSummary.dueAmount)}
                    </span>
                  </div>
                </div>
              </section>

              {/* 5. Payment Information & 6. Delivery Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <section className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-1.5">
                  <h5 className="font-semibold text-[#111827] flex items-center gap-1.5 pb-2 border-b border-[#f0ede7]">
                    <CreditCard className="w-3.5 h-3.5 text-[#15803d]" />
                    <span>{t('পেমেন্ট তথ্য', 'Payment Information')}</span>
                  </h5>
                  <p className="text-[#374151]">
                    {t('মাধ্যম:', 'Method:')} <strong className="text-[#111827]">{invoiceSummary.payment.methodLabel}</strong>
                  </p>
                  <p className="text-[#374151]">
                    {t('স্ট্যাটাস:', 'Status:')}{' '}
                    <strong className={order.paymentStatus === 'Paid' ? 'text-[#15803d]' : 'text-[#b45309]'}>
                      {order.paymentStatus === 'Paid' ? t('পরিশোধিত (Paid)', 'Paid') : t('বাকি / যাচাই বাকি (Pending)', 'Pending Verification')}
                    </strong>
                  </p>
                  {order.paymentDetails?.senderNumber && (
                    <p className="font-mono text-[11px] text-[#374151] tabular-nums">
                      {t('প্রেরক:', 'Sender:')} {order.paymentDetails.senderNumber}
                    </p>
                  )}
                  {order.paymentDetails?.trxId && (
                    <p className="font-mono text-[11px] text-[#111827] font-semibold">
                      TrxID: {order.paymentDetails.trxId}
                    </p>
                  )}
                  {typeof order.paymentDetails?.amount === 'number' && order.paymentDetails.amount > 0 && (
                    <p className="text-[11px] text-[#374151] tabular-nums">
                      {t('প্রেরিত পরিমাণ:', 'Sent Amount:')} {formatPrice(order.paymentDetails.amount)}
                    </p>
                  )}
                </section>

                <section className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#f0ede7]">
                    <h5 className="font-semibold text-[#111827] flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#15803d]" />
                      <span>{t('ডেলিভারি ও ট্র্যাকিং তথ্য', 'Delivery & Tracking')}</span>
                    </h5>
                    {!order.isDeleted && (
                      <button
                        type="button"
                        onClick={() => setShowTrackingForm(prev => !prev)}
                        className="text-[11px] font-semibold text-[#15803d] hover:text-[#166534] cursor-pointer"
                      >
                        {showTrackingForm ? t('বন্ধ করুন', 'Cancel') : t('সম্পাদনা', 'Edit')}
                      </button>
                    )}
                  </div>

                  {!showTrackingForm ? (
                    <>
                      <p className="text-[#374151]">
                        {t('কুরিয়ার:', 'Courier:')}{' '}
                        <strong className="text-[#111827]">
                          {invoiceSummary.delivery.courierName || t('নির্ধারিত হয়নি', 'Not assigned')}
                        </strong>
                      </p>
                      {(order.courierInfo?.consignmentId || order.courierInfo?.trackingCode || order.trackingNumber) && (
                        <div className="space-y-1">
                          {order.courierInfo?.consignmentId && (
                            <p className="font-mono text-[11px] text-[#374151] tabular-nums">
                              Consignment: {order.courierInfo.consignmentId}
                            </p>
                          )}
                          {(order.courierInfo?.trackingCode || order.trackingNumber) && (
                            <p className="font-mono text-[11px] text-[#374151] tabular-nums">
                              Tracking Code: {order.courierInfo?.trackingCode || order.trackingNumber}
                            </p>
                          )}
                          {order.courierInfo?.courierStatus && (
                            <p className="text-[11px] font-semibold text-[#15803d]">
                              {t('স্ট্যাটাস:', 'Status:')} {order.courierInfo.courierStatus}
                            </p>
                          )}
                          {order.courierInfo?.trackingUrl && (
                            <a
                              href={order.courierInfo.trackingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-[#15803d] font-semibold underline inline-block"
                            >
                              {t('ট্র্যাকিং লিংক খুলুন', 'Open Tracking Link')}
                            </a>
                          )}
                        </div>
                      )}
                      {!order.courierInfo?.consignmentId && !order.isDeleted && (
                        <button
                          type="button"
                          onClick={() => setOrderForCourier(order)}
                          className="mt-1 bg-[#111827] hover:bg-black text-white font-semibold px-3 py-1.5 rounded-lg text-[11px] cursor-pointer"
                        >
                          {t('কুরিয়ারে বুক করুন', 'Book Courier')}
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="space-y-2 text-[11px]">
                      <div>
                        <label className="block text-[#6b7280] font-medium mb-1">
                          {t('কুরিয়ার নাম', 'Courier Name')}
                        </label>
                        <select
                          value={courierNameInput}
                          onChange={e => setCourierNameInput(e.target.value)}
                          className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-[#111827] focus:outline-hidden focus:border-[#15803d]"
                        >
                          <option value="Steadfast">Steadfast</option>
                          <option value="Pathao">Pathao</option>
                          <option value="RedX">RedX</option>
                          <option value="Paperfly">Paperfly</option>
                          <option value="Sundarban">Sundarban</option>
                          <option value="eCourier">eCourier</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={consignmentIdInput}
                        onChange={e => setConsignmentIdInput(e.target.value)}
                        placeholder={t('কনসাইনমেন্ট আইডি', 'Consignment ID')}
                        className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 font-mono text-[#111827] focus:outline-hidden focus:border-[#15803d]"
                      />
                      <input
                        type="text"
                        value={trackingCodeInput}
                        onChange={e => setTrackingCodeInput(e.target.value)}
                        placeholder={t('ট্র্যাকিং কোড', 'Tracking Code')}
                        className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 font-mono text-[#111827] focus:outline-hidden focus:border-[#15803d]"
                      />
                      <input
                        type="url"
                        value={trackingUrlInput}
                        onChange={e => setTrackingUrlInput(e.target.value)}
                        placeholder={t('ট্র্যাকিং URL (ঐচ্ছিক)', 'Tracking URL (optional)')}
                        className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-[#111827] focus:outline-hidden focus:border-[#15803d]"
                      />
                      <input
                        type="text"
                        value={trackingNoteInput}
                        onChange={e => setTrackingNoteInput(e.target.value)}
                        placeholder={t('ট্র্যাকিং নোট (গ্রাহক দেখতে পাবেন)', 'Tracking Note (visible in history)')}
                        className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-[#111827] focus:outline-hidden focus:border-[#15803d]"
                      />
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          disabled={savingTracking}
                          onClick={handleSaveTracking}
                          className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3 h-3" />
                          <span>{savingTracking ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('সেভ করুন', 'Save Tracking')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-5 space-y-4">
              {/* Status Update */}
              {!order.isDeleted && (
                <section className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-2.5">
                  <h4 className="font-semibold text-[#111827] flex items-center gap-1.5 pb-2 border-b border-[#f0ede7]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#15803d]" />
                    <span>{t('অর্ডার স্ট্যাটাস আপডেট', 'Update Order Status')}</span>
                  </h4>
                  <div className="flex gap-2">
                    <select
                      value={pendingStatus}
                      onChange={e => {
                        setPendingStatus(e.target.value as OrderStatus);
                        setConfirmingStatus(false);
                      }}
                      className="flex-1 bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2.5 py-2 font-medium text-[#111827] focus:outline-none focus:border-[#15803d]"
                    >
                      {ORDER_STATUS_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>
                          {language === 'bn' ? opt.labelBn : opt.labelEn}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={pendingStatus === order.status || savingStatus}
                      onClick={handleRequestStatusSave}
                      className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3.5 py-2 rounded-lg cursor-pointer disabled:opacity-40"
                    >
                      {t('আপডেট', 'Update')}
                    </button>
                  </div>

                  {confirmingStatus && (
                    <div className="bg-[#fffbeb] border border-[#fde68a] rounded-lg p-3 space-y-2">
                      <p className="font-semibold text-[#92400e] text-[11px]">
                        {t(
                          `নিশ্চিত করুন: "${order.status}" থেকে "${pendingStatus}"-এ পরিবর্তন করবেন?`,
                          `Confirm changing status from "${order.status}" to "${pendingStatus}"?`
                        )}
                      </p>
                      <input
                        type="text"
                        value={statusReason}
                        onChange={e => setStatusReason(e.target.value)}
                        placeholder={t('কারণ বা মন্তব্য (ঐচ্ছিক)', 'Reason or note (optional)')}
                        className="w-full bg-white border border-[#fde68a] rounded-lg px-2.5 py-1.5 text-[11px] text-[#111827]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingStatus(false)}
                          className="bg-white border border-[#e6e3dd] text-[#374151] font-semibold px-3 py-1 rounded-lg cursor-pointer"
                        >
                          {t('না', 'No')}
                        </button>
                        <button
                          type="button"
                          disabled={savingStatus}
                          onClick={handleConfirmStatusSave}
                          className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3 py-1 rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          {savingStatus ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('হ্যাঁ, পরিবর্তন করুন', 'Confirm Change')}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 8. Admin Notes */}
              <section className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-2">
                <h4 className="font-semibold text-[#111827] pb-2 border-b border-[#f0ede7]">
                  {t('অ্যাডমিন নোট', 'Admin Notes')}
                </h4>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={e => setAdminNotes(e.target.value)}
                  placeholder={t('গ্রাহকের কল নোট বা ডেলিভারি নির্দেশনা লিখুন...', 'Add call notes or delivery instructions...')}
                  className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs text-[#111827] focus:outline-none focus:border-[#15803d]"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={handleSaveNotes}
                    className="bg-[#111827] hover:bg-black text-white font-semibold px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingNotes ? t('সেভ হচ্ছে...', 'Saving...') : t('নোট সেভ করুন', 'Save Note')}</span>
                  </button>
                </div>
              </section>

              {/* 7. Order Timeline */}
              <section className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-2.5">
                <h4 className="font-semibold text-[#111827] flex items-center gap-1.5 pb-2 border-b border-[#f0ede7]">
                  <Clock className="w-3.5 h-3.5 text-[#15803d]" />
                  <span>{t('অর্ডার টাইমলাইন', 'Order Timeline')}</span>
                </h4>
                <div className="divide-y divide-[#f0ede7] max-h-52 overflow-y-auto pr-1">
                  {(Array.isArray(order.timeline) ? order.timeline : []).map((step, idx) => (
                    <div key={`${step.status}-${idx}`} className="py-2 first:pt-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#111827]">
                          {language === 'bn' ? step.statusBn || step.status : step.status || step.statusBn}
                        </span>
                        <span className="text-[10px] text-[#6b7280] font-mono tabular-nums shrink-0">
                          {step.date}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4b5563] leading-snug">
                        {language === 'bn'
                          ? step.descriptionBn || step.description
                          : step.description || step.descriptionBn}
                      </p>
                      {step.note && (
                        <p className="text-[11px] text-[#111827] bg-[#faf9f7] border border-[#f0ede7] rounded px-2 py-1">
                          {step.note}
                        </p>
                      )}
                      {(step.actor || step.actorUid) && (
                        <p className="text-[10px] text-[#15803d] font-medium font-mono">
                          {step.actor || t('স্টাফ', 'Staff')}
                          {step.actorRole ? ` · ${step.actorRole}` : ''}
                          {step.actorUid ? ` · ID: ${step.actorUid.slice(0, 10)}` : ''}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* 9. Invoice Quick Section */}
              <section className="bg-white border border-[#e6e3dd] rounded-xl p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#111827]">{t('অর্ডার ইনভয়েস', 'Order Invoice')}</p>
                  <p className="text-[11px] text-[#6b7280] font-mono tabular-nums truncate">
                    {invoiceSummary.invoiceNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrderForInvoice(order);
                    setActiveModal('invoice');
                  }}
                  className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t('দেখুন ও প্রিন্ট', 'View & Print')}</span>
                </button>
              </section>

              {/* 10. Super Admin Soft Delete / Archive */}
              {isSuperAdmin && !order.isDeleted && (
                <section className="bg-[#fef2f2] border border-[#fecaca] rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#b91c1c] flex items-center gap-1.5 text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{t('সুপার অ্যাডমিন আর্কাইভ', 'Super Admin Archive')}</span>
                    </span>
                    {!showDeleteConfirm && (
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="bg-white hover:bg-[#fee2e2] border border-[#fca5a5] text-[#b91c1c] font-semibold px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer text-[11px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('আর্কাইভ করুন', 'Archive')}</span>
                      </button>
                    )}
                  </div>

                  {showDeleteConfirm && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] text-[#991b1b] leading-snug">
                        {t(
                          `অর্ডার #${order.id} সাধারণ তালিকা থেকে সরিয়ে সুপার অ্যাডমিন আর্কাইভে রাখা হবে।`,
                          `Order #${order.id} will be moved from active orders to the Super Admin Archive.`
                        )}
                      </p>
                      <input
                        type="text"
                        value={deleteReason}
                        onChange={e => setDeleteReason(e.target.value)}
                        placeholder={t('আর্কাইভ করার কারণ (ঐচ্ছিক)', 'Archive reason (optional)')}
                        className="w-full bg-white border border-[#fecaca] rounded-lg px-2.5 py-1.5 text-[11px]"
                      />
                      <label className="flex items-center gap-2 text-[11px] text-[#991b1b] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={deleteStepTwo}
                          onChange={e => setDeleteStepTwo(e.target.checked)}
                          className="accent-[#b91c1c]"
                        />
                        <span>{t('আমি নিশ্চিত যে অর্ডারটি আর্কাইভে সরাতে চাই', 'I confirm moving this order to archive')}</span>
                      </label>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowDeleteConfirm(false);
                            setDeleteStepTwo(false);
                          }}
                          className="bg-white border border-[#e6e3dd] text-[#374151] font-semibold px-3 py-1 rounded-lg cursor-pointer"
                        >
                          {t('বাতিল', 'Cancel')}
                        </button>
                        <button
                          type="button"
                          disabled={!deleteStepTwo || deleting}
                          onClick={handleConfirmSoftDelete}
                          className="bg-[#b91c1c] text-white font-semibold px-3 py-1 rounded-lg cursor-pointer disabled:opacity-40"
                        >
                          {deleting ? t('আর্কাইভ হচ্ছে...', 'Archiving...') : t('আর্কাইভে সরান', 'Move to Archive')}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
