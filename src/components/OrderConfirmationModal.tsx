import React, { useEffect, useState } from 'react';
import { CheckCircle2, Truck, Printer, ShoppingBag, Copy, Check, Clock, X } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { inferDeliveryZone } from '../utils/cart';

export const OrderConfirmationModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    selectedOrderForInvoice,
    setTrackingOrderId,
    deliverySettings,
    t,
    formatPrice,
  } = useShop();

  const [copiedId, setCopiedId] = useState(false);

  const isOpen = activeModal === 'orderConfirmation' && Boolean(selectedOrderForInvoice);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, setActiveModal]);

  if (!isOpen || !selectedOrderForInvoice) return null;

  const order = selectedOrderForInvoice;

  const handleTrackNow = () => {
    setTrackingOrderId(order.id);
    setActiveModal('tracking');
  };

  const handleOpenInvoice = () => {
    setActiveModal('invoice');
  };

  const handleCopyId = () => {
    navigator.clipboard?.writeText(order.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const isPendingManualPayment =
    order.paymentMethod !== 'cod' && order.paymentStatus === 'Pending';

  const deliveryZone = inferDeliveryZone(order.address.district || '');
  const deliveryEta =
    deliveryZone === 'chattogram'
      ? deliverySettings?.chattogramDays || '১-২ দিন'
      : deliveryZone === 'inside'
      ? deliverySettings?.insideDhakaDays || '১-২ দিন'
      : deliverySettings?.outsideDhakaDays || '২-৩ দিন';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) setActiveModal(null);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('আপনার অর্ডার সফলভাবে সম্পন্ন হয়েছে', 'Order Placed Successfully')}
        className="relative bg-white rounded-xl w-full max-w-lg max-h-[92dvh] overflow-y-auto my-auto border border-[#e6e3dd] text-center p-5 sm:p-8 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <button
          type="button"
          onClick={() => setActiveModal(null)}
          aria-label={t('বন্ধ করুন', 'Close')}
          className="absolute top-3.5 right-3.5 p-2 min-w-[38px] min-h-[38px] flex items-center justify-center text-gray-400 hover:text-[#111827] hover:bg-[#faf9f7] rounded-lg cursor-pointer transition-colors"
        >
          <X className="w-4.5 h-4.5" />
        </button>

        {/* Success Icon */}
        <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-[#15803d] flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#111827] leading-snug">
          {t('আপনার অর্ডার সফলভাবে সম্পন্ন হয়েছে', 'Order Placed Successfully')}
        </h3>
        <p className="text-xs sm:text-sm text-gray-600 mt-1.5 max-w-sm mx-auto leading-relaxed">
          {t(
            'ঝটপটশপ-এ কেনাকাটা করার জন্য ধন্যবাদ। আপনার পার্সেলটি দ্রুত ডেলিভারির জন্য প্রস্তুত করা হচ্ছে।',
            'Thank you for shopping at JotPotShop. Your order is now being prepared for dispatch.'
          )}
        </p>

        {/* Order Details Card */}
        <div className="bg-[#faf9f7] rounded-xl p-4 my-5 border border-[#e6e3dd] text-left space-y-2.5 text-xs tabular-nums">
          <div className="flex flex-wrap justify-between items-center gap-2 pb-2.5 border-b border-[#e6e3dd]">
            <span className="text-gray-500 font-medium">{t('অর্ডার আইডি:', 'Order ID:')}</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-bold text-[#15803d] text-xs sm:text-sm break-all">
                {order.id}
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                aria-label={t('অর্ডার আইডি কপি করুন', 'Copy Order ID')}
                className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] bg-white border border-[#e6e3dd] hover:border-[#111827] rounded-md text-[11px] font-medium text-[#111827] cursor-pointer transition-colors shrink-0"
              >
                {copiedId ? (
                  <>
                    <Check className="w-3 h-3 text-[#15803d]" />
                    <span className="text-[#15803d]">{t('কপি হয়েছে', 'Copied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>{t('কপি', 'Copy')}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-gray-500 shrink-0">{t('গ্রাহকের নাম:', 'Customer:')}</span>
            <span className="font-semibold text-[#111827] text-right break-words">
              {order.customerName}
            </span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-gray-500 shrink-0">{t('মোবাইল নম্বর:', 'Phone:')}</span>
            <span className="font-mono text-[#111827] text-right">{order.phone}</span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-gray-500 shrink-0">{t('ডেলিভারি ঠিকানা:', 'Address:')}</span>
            <span className="font-medium text-[#111827] text-right break-words leading-snug">
              {order.address.area}, {order.address.district}
            </span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-gray-500 shrink-0">{t('পেমেন্ট মাধ্যম:', 'Payment:')}</span>
            <span className="font-semibold uppercase text-[#111827] text-right">
              {order.paymentMethod}
            </span>
          </div>

          <div className="pt-2.5 border-t border-[#e6e3dd] space-y-1.5">
            <div className="flex justify-between gap-3 text-gray-600">
              <span>{t('পণ্যের মূল্য (সাবটোটাল):', 'Subtotal:')}</span>
              <span className="font-semibold text-[#111827] text-right">
                {formatPrice(
                  typeof order.subtotal === 'number' && Number.isFinite(order.subtotal) && order.subtotal > 0
                    ? order.subtotal
                    : Math.max(0, order.totalAmount - (Number(order.deliveryFee) || 0) + (Number(order.discount) || 0))
                )}
              </span>
            </div>

            {Number(order.discount) > 0 && (
              <div className="flex justify-between gap-3 text-[#15803d] font-medium">
                <span>
                  {t('ডিসকাউন্ট:', 'Discount:')}
                  {order.couponCode ? ` (${order.couponCode})` : ''}
                </span>
                <span className="text-right">−{formatPrice(Number(order.discount) || 0)}</span>
              </div>
            )}

            <div className="flex justify-between gap-3 text-gray-600">
              <span>{t('ডেলিভারি চার্জ:', 'Delivery Charge:')}</span>
              <span className="font-semibold text-[#111827] text-right">
                {(Number(order.deliveryFee) || 0) === 0
                  ? t('ফ্রি', 'Free')
                  : formatPrice(Number(order.deliveryFee) || 0)}
              </span>
            </div>

            <div className="flex justify-between gap-3 pt-2 border-t border-[#e6e3dd] text-sm font-bold text-[#111827]">
              <span>{t('সর্বমোট মূল্য:', 'Total Amount:')}</span>
              <span className="price-highlight text-base text-right break-words">
                {formatPrice(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Pending Verification Notice for bKash / Nagad */}
        {isPendingManualPayment && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl text-xs flex items-start gap-2 text-left mb-3 leading-relaxed">
            <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {t(
                'আপনার পেমেন্ট তথ্য/TrxID আমাদের টিম যাচাই করার পর পেমেন্ট স্ট্যাটাস Paid হিসেবে আপডেট হবে।',
                'Our team will verify your payment details / TrxID and update status to Paid.'
              )}
            </span>
          </div>
        )}

        {/* Delivery Estimate */}
        <div className="bg-white border border-[#e6e3dd] text-[#111827] p-3 rounded-xl text-xs flex items-center justify-center gap-2 mb-5">
          <Truck className="w-4 h-4 text-[#15803d] shrink-0" />
          <span>
            {t(`আনুমানিক ডেলিভারি সময়: ${deliveryEta}`, `Estimated delivery: ${deliveryEta}`)}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleTrackNow}
            className="w-full bg-[#15803d] hover:bg-[#166534] text-white font-semibold text-sm py-3 min-h-[46px] rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Truck className="w-4 h-4" />
            <span>{t('অর্ডার ট্র্যাক করুন', 'Track Order Status')}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleOpenInvoice}
              className="bg-[#faf9f7] hover:bg-white border border-[#e6e3dd] hover:border-[#111827] text-[#111827] font-semibold text-xs py-2.5 min-h-[42px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>{t('ইনভয়েস দেখুন', 'View Invoice')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="bg-[#faf9f7] hover:bg-white border border-[#e6e3dd] hover:border-[#111827] text-[#111827] font-semibold text-xs py-2.5 min-h-[42px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>{t('আরো কিনুন', 'Keep Shopping')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
