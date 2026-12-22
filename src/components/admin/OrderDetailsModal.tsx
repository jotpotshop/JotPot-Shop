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
  Tag,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { Order, OrderStatus } from '../../types';
import {
  buildWhatsAppUrl,
  getPreferredProductImage,
  isValidCustomerPhone,
  sanitizePhoneForDialer,
} from '../../utils/cart';

interface OrderDetailsModalProps {
  order: Order | null;
  onClose: () => void;
}

const ORDER_STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'Pending', label: 'নতুন (Pending)' },
  { value: 'Confirmed', label: 'কনফার্মড (Confirmed)' },
  { value: 'Processing', label: 'প্রসেসিং (Processing)' },
  { value: 'Packed', label: 'প্যাকড / ডিসপ্যাচে প্রস্তুত (Packed)' },
  { value: 'Shipped', label: 'শিপড / কুরিয়ারে দেওয়া হয়েছে (Shipped)' },
  { value: 'Out for Delivery', label: 'ডেলিভারির পথে (Out for Delivery)' },
  { value: 'Delivered', label: 'ডেলিভার্ড (Delivered)' },
  { value: 'On Hold', label: 'হোল্ডে রাখা (On Hold)' },
  { value: 'Cancelled', label: 'বাতিল (Cancelled)' },
  { value: 'Returned', label: 'রিটার্ন (Returned)' },
];

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({ order, onClose }) => {
  const {
    currentRole,
    adminUser,
    updateOrderStatus,
    updateOrderAdminNotes,
    softDeleteOrders,
    setOrderForCourier,
    setSelectedOrderForInvoice,
    setOrderForShippingLabel,
    setActiveModal,
    formatPrice,
    showToast,
  } = useShop();

  const [pendingStatus, setPendingStatus] = useState<OrderStatus>('Pending');
  const [statusReason, setStatusReason] = useState('');
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  const [adminNotes, setAdminNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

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
  const whatsappUrl = buildWhatsAppUrl(
    order.phone,
    `আসসালামু আলাইকুম ${order.customerName}, JotPotShop থেকে আপনার অর্ডার #${order.id} সম্পর্কে যোগাযোগ করছি।`
  );

  const handleRequestStatusSave = () => {
    if (pendingStatus === order.status) return;
    setConfirmingStatus(true);
  };

  const handleConfirmStatusSave = async () => {
    setSavingStatus(true);
    try {
      const res = await updateOrderStatus(order.id, pendingStatus, statusReason.trim() || undefined);
      if (res.success) {
        showToast(`অর্ডার #${order.id} এর স্ট্যাটাস "${pendingStatus}" আপডেট হয়েছে।`, 'success');
        setConfirmingStatus(false);
        setStatusReason('');
      } else {
        showToast(`স্ট্যাটাস আপডেট ব্যর্থ: ${res.error || 'অজানা ত্রুটি'}`, 'error');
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
        showToast('অ্যাডমিন নোট সংরক্ষণ করা হয়েছে।', 'success');
      } else {
        showToast(`নোট সংরক্ষণ ব্যর্থ: ${res.error || 'অজানা ত্রুটি'}`, 'error');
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
        showToast(res.error || 'অর্ডার আর্কাইভ করা যায়নি।', 'error');
      }
    } finally {
      setDeleting(false);
    }
  };

  const totalItemsQty = order.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-[#e6e3dd] overflow-hidden my-auto max-h-[94dvh] flex flex-col"
      >
        {/* Top Bar */}
        <div className="px-5 py-4 bg-[#111827] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-base font-mono tabular-nums">#{order.id}</h3>
              <span className="bg-white/15 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                {order.status}
              </span>
              {order.isDeleted && (
                <span className="bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  আর্কাইভ করা
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-300 mt-0.5 tabular-nums">
              তারিখ: {order.orderDate} • সোর্স: {order.orderSource || 'Website'} • মোট পণ্য: {totalItemsQty}টি
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-2 text-gray-300 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
          {/* Quick Direct Call & WhatsApp Action Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {hasValidPhone ? (
              <a
                href={telHref}
                className="bg-[#15803d] hover:bg-[#166534] text-white font-bold px-4 py-2.5 min-h-[42px] rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>গ্রাহককে কল করুন</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                title="গ্রাহকের সঠিক ফোন নম্বর পাওয়া যায়নি"
                className="bg-gray-200 text-gray-500 font-bold px-4 py-2.5 min-h-[42px] rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <PhoneOff className="w-4 h-4 shrink-0" />
                <span>কল করা সম্ভব নয় (নম্বর নেই)</span>
              </button>
            )}

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#f0fdf4] hover:bg-emerald-100 border border-[#bbf7d0] text-[#15803d] font-bold px-4 py-2.5 min-h-[42px] rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp মেসেজ</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="bg-gray-100 text-gray-400 border border-gray-200 font-semibold px-4 py-2.5 min-h-[42px] rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp অনুপলব্ধ</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedOrderForInvoice(order);
                setActiveModal('invoice');
              }}
              className="bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-[#111827] font-bold px-4 py-2.5 min-h-[42px] rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>ইনভয়েস প্রিন্ট</span>
            </button>

            <button
              type="button"
              onClick={() => setOrderForShippingLabel(order)}
              className="bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-[#111827] font-bold px-4 py-2.5 min-h-[42px] rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>শিপিং লেবেল</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Column */}
            <div className="lg:col-span-7 space-y-4">
              {/* Customer & Delivery Info */}
              <div className="bg-[#faf9f7] border border-[#e6e3dd] rounded-2xl p-4 space-y-2">
                <h4 className="font-bold text-[#111827] flex items-center gap-1.5 text-xs">
                  <User className="w-4 h-4 text-[#881337]" />
                  <span>গ্রাহক ও ডেলিভারি ঠিকানা</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-[11px] text-gray-500 block">নাম</span>
                    <span className="font-bold text-[#111827]">{order.customerName}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500 block">মোবাইল নম্বর</span>
                    <span className="font-mono font-bold text-[#111827] tabular-nums">
                      {order.phone || 'দেওয়া নেই'}
                    </span>
                    {order.alternativePhone && (
                      <span className="block font-mono text-[11px] text-gray-600 tabular-nums">
                        বিকল্প: {order.alternativePhone}
                      </span>
                    )}
                  </div>
                </div>
                <div className="pt-1 flex items-start gap-1.5 text-gray-700">
                  <MapPin className="w-3.5 h-3.5 text-[#881337] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    {order.address.fullAddress}, {order.address.area}, {order.address.district}
                  </span>
                </div>
                {order.customerNote && (
                  <p className="bg-white border border-[#e6e3dd] rounded-lg px-3 py-2 text-[11px] text-gray-700">
                    <strong>গ্রাহকের নোট:</strong> {order.customerNote}
                  </p>
                )}
              </div>

              {/* Ordered Products */}
              <div className="bg-white border border-[#e6e3dd] rounded-2xl p-4 space-y-3">
                <h4 className="font-bold text-[#111827] flex items-center gap-1.5 text-xs">
                  <Package className="w-4 h-4 text-[#881337]" />
                  <span>অর্ডারকৃত পণ্যসমূহ ({totalItemsQty}টি)</span>
                </h4>

                <div className="divide-y divide-[#e6e3dd]">
                  {order.items.map((item, idx) => {
                    const img = getPreferredProductImage(item.product);
                    const unitPrice = Number(item.product.price) || 0;
                    return (
                      <div key={`${item.product.id}-${idx}`} className="py-2.5 first:pt-0 flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg border border-[#e6e3dd] bg-[#faf9f7] overflow-hidden shrink-0 flex items-center justify-center">
                          {img ? (
                            <img src={img} alt={item.product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <Package className="w-4 h-4 text-gray-300" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#111827] leading-snug break-words">
                            {item.product.nameBn || item.product.name}
                          </p>
                          <p className="text-[11px] text-gray-500 mt-0.5 tabular-nums">
                            {formatPrice(unitPrice)} × {item.quantity}
                            {item.selectedColor ? ` • রঙ: ${item.selectedColor}` : ''}
                            {item.selectedSize ? ` • সাইজ: ${item.selectedSize}` : ''}
                          </p>
                        </div>
                        <span className="font-bold text-[#111827] tabular-nums shrink-0">
                          {formatPrice(unitPrice * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Price Breakdown */}
                <div className="border-t border-[#e6e3dd] pt-3 space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-gray-600">
                    <span>সাবটোটাল</span>
                    <span className="font-semibold text-[#111827]">{formatPrice(order.subtotal)}</span>
                  </div>
                  {(order.discount > 0 || order.couponCode) && (
                    <div className="flex justify-between text-[#15803d] font-medium">
                      <span className="flex items-center gap-1">
                        <Tag className="w-3.5 h-3.5" />
                        <span>ডিসকাউন্ট{order.couponCode ? ` (কুপন: ${order.couponCode})` : ''}</span>
                      </span>
                      <span>−{formatPrice(order.discount || 0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-gray-600">
                    <span>ডেলিভারি চার্জ</span>
                    <span className="font-semibold text-[#111827]">
                      {order.deliveryFee === 0 ? 'ফ্রি' : formatPrice(order.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-[#111827] pt-2 border-t border-[#e6e3dd]">
                    <span>সর্বমোট বিল</span>
                    <span className="text-[#881337]">{formatPrice(order.totalAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Payment & Courier Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-[#faf9f7] border border-[#e6e3dd] rounded-2xl p-3.5 space-y-1.5">
                  <h5 className="font-bold text-[#111827] flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#881337]" />
                    <span>পেমেন্ট তথ্য</span>
                  </h5>
                  <p className="text-gray-700">
                    মাধ্যম: <strong className="uppercase">{order.paymentMethod}</strong>
                  </p>
                  <p className="text-gray-700">
                    স্ট্যাটাস:{' '}
                    <span
                      className={`font-bold ${
                        order.paymentStatus === 'Paid' ? 'text-[#15803d]' : 'text-amber-700'
                      }`}
                    >
                      {order.paymentStatus === 'Paid' ? 'Paid (পরিশোধিত)' : 'Pending (বাকি / যাচাই বাকি)'}
                    </span>
                  </p>
                  {order.paymentDetails?.senderNumber && (
                    <p className="font-mono text-[11px] text-gray-600 tabular-nums">
                      প্রেরক: {order.paymentDetails.senderNumber}
                    </p>
                  )}
                  {order.paymentDetails?.trxId && (
                    <p className="font-mono text-[11px] text-[#881337] font-bold">
                      TrxID: {order.paymentDetails.trxId}
                    </p>
                  )}
                </div>

                <div className="bg-[#faf9f7] border border-[#e6e3dd] rounded-2xl p-3.5 space-y-1.5">
                  <h5 className="font-bold text-[#111827] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#881337]" />
                    <span>কুরিয়ার তথ্য</span>
                  </h5>
                  <p className="text-gray-700">
                    কুরিয়ার: <strong>{order.courier || 'নির্ধারিত হয়নি'}</strong>
                  </p>
                  {order.courierInfo ? (
                    <>
                      <p className="font-mono text-[11px] text-gray-700 tabular-nums">
                        Consignment: #{order.courierInfo.consignmentId}
                      </p>
                      <p className="text-[11px] text-[#15803d] font-bold">
                        স্ট্যাটাস: {order.courierInfo.courierStatus}
                      </p>
                      {order.courierInfo.trackingUrl && (
                        <a
                          href={order.courierInfo.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-[#881337] font-semibold underline inline-block"
                        >
                          ট্র্যাকিং লিংক খুলুন
                        </a>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setOrderForCourier(order)}
                      className="mt-1 bg-[#111827] hover:bg-black text-white font-bold px-3 py-1.5 rounded-lg text-[11px] cursor-pointer"
                    >
                      কুরিয়ারে বুক করুন
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Status, Admin Notes, Timeline, Super Admin Archive */}
            <div className="lg:col-span-5 space-y-4">
              {/* Status Change Box */}
              {!order.isDeleted && (
                <div className="bg-white border border-[#e6e3dd] rounded-2xl p-4 space-y-2.5">
                  <h4 className="font-bold text-[#111827] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#881337]" />
                    <span>অর্ডার স্ট্যাটাস পরিবর্তন</span>
                  </h4>
                  <div className="flex gap-2">
                    <select
                      value={pendingStatus}
                      onChange={e => {
                        setPendingStatus(e.target.value as OrderStatus);
                        setConfirmingStatus(false);
                      }}
                      className="flex-1 bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 font-semibold focus:outline-none focus:border-[#881337]"
                    >
                      {ORDER_STATUS_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={pendingStatus === order.status || savingStatus}
                      onClick={handleRequestStatusSave}
                      className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-bold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-40"
                    >
                      আপডেট
                    </button>
                  </div>

                  {confirmingStatus && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                      <p className="font-bold text-amber-900 text-[11px]">
                        নিশ্চিত করুন: স্ট্যাটাস "{order.status}" থেকে "{pendingStatus}"-এ পরিবর্তন করবেন?
                      </p>
                      <input
                        type="text"
                        value={statusReason}
                        onChange={e => setStatusReason(e.target.value)}
                        placeholder="কারণ / মন্তব্য (ঐচ্ছিক)"
                        className="w-full bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 text-[11px]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingStatus(false)}
                          className="bg-white border border-[#e6e3dd] text-gray-700 font-semibold px-3 py-1 rounded-lg cursor-pointer"
                        >
                          না
                        </button>
                        <button
                          type="button"
                          disabled={savingStatus}
                          onClick={handleConfirmStatusSave}
                          className="bg-[#881337] text-white font-bold px-3 py-1 rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          {savingStatus ? 'সংরক্ষণ হচ্ছে...' : 'হ্যাঁ, পরিবর্তন করুন'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Admin Notes */}
              <div className="bg-white border border-[#e6e3dd] rounded-2xl p-4 space-y-2">
                <h4 className="font-bold text-[#111827]">অভ্যন্তরীণ অ্যাডমিন নোট</h4>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={e => setAdminNotes(e.target.value)}
                  placeholder="গ্রাহকের বিশেষ অনুরোধ, কল নোট বা ডেলিভারি নির্দেশনা লিখুন..."
                  className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#881337]"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={handleSaveNotes}
                    className="bg-[#111827] hover:bg-black text-white font-bold px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingNotes ? 'সেভ হচ্ছে...' : 'নোট সেভ করুন'}</span>
                  </button>
                </div>
              </div>

              {/* Order Timeline */}
              <div className="bg-[#faf9f7] border border-[#e6e3dd] rounded-2xl p-4 space-y-2.5">
                <h4 className="font-bold text-[#111827] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#881337]" />
                  <span>অর্ডার টাইমলাইন</span>
                </h4>
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {order.timeline.map((step, idx) => (
                    <div key={`${step.status}-${idx}`} className="border-l-2 border-[#881337] pl-3 py-0.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#111827]">{step.statusBn || step.status}</span>
                        <span className="text-[10px] text-gray-500 font-mono tabular-nums shrink-0">{step.date}</span>
                      </div>
                      <p className="text-[11px] text-gray-600 leading-snug">
                        {step.descriptionBn || step.description}
                      </p>
                      {step.actor && (
                        <p className="text-[10px] text-[#881337] font-semibold">
                          আপডেট করেছেন: {step.actor}
                          {step.actorRole ? ` (${step.actorRole})` : ''}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Super Admin Soft Delete / Archive Control */}
              {isSuperAdmin && !order.isDeleted && (
                <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#881337] flex items-center gap-1.5 text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>সুপার অ্যাডমিন: পুরোনো অর্ডার আর্কাইভ</span>
                    </span>
                    {!showDeleteConfirm && (
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="bg-white hover:bg-rose-100 border border-rose-300 text-[#881337] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer text-[11px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ডিলিট / আর্কাইভ</span>
                      </button>
                    )}
                  </div>

                  {showDeleteConfirm && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] text-rose-900 leading-snug">
                        অর্ডার <strong>#{order.id}</strong> ({order.customerName}) সাধারণ তালিকা থেকে সরিয়ে সুপার অ্যাডমিন আর্কাইভে রাখা হবে। গ্রাহক অ্যাকাউন্ট বা পণ্য মুছবে না।
                      </p>
                      <input
                        type="text"
                        value={deleteReason}
                        onChange={e => setDeleteReason(e.target.value)}
                        placeholder="আর্কাইভ করার কারণ (ঐচ্ছিক)"
                        className="w-full bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 text-[11px]"
                      />
                      <label className="flex items-center gap-2 text-[11px] text-rose-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={deleteStepTwo}
                          onChange={e => setDeleteStepTwo(e.target.checked)}
                          className="accent-[#881337]"
                        />
                        <span>আমি নিশ্চিত যে এই অর্ডারটি আর্কাইভে সরাতে চাই</span>
                      </label>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowDeleteConfirm(false);
                            setDeleteStepTwo(false);
                          }}
                          className="bg-white border border-[#e6e3dd] text-gray-700 font-semibold px-3 py-1 rounded-lg cursor-pointer"
                        >
                          বাতিল
                        </button>
                        <button
                          type="button"
                          disabled={!deleteStepTwo || deleting}
                          onClick={handleConfirmSoftDelete}
                          className="bg-[#881337] text-white font-bold px-3 py-1 rounded-lg cursor-pointer disabled:opacity-40"
                        >
                          {deleting ? 'আর্কাইভ হচ্ছে...' : 'আর্কাইভে সরান'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
