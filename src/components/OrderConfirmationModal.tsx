import React, { useEffect, useState } from 'react';
import { CheckCircle2, Truck, Printer, ShoppingBag, Copy, Check, X } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { inferDeliveryZone } from '../utils/cart';
import { toLocalizedDigits } from '../utils/localize';
import { formatDeliveryEtaForZone, DELIVERY_LABEL_INSIDE_BN, DELIVERY_LABEL_INSIDE_EN, DELIVERY_LABEL_OUTSIDE_BN, DELIVERY_LABEL_OUTSIDE_EN } from '../utils/deliveryTime';

export const OrderConfirmationModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    selectedOrderForInvoice,
    setTrackingOrderId,
    deliverySettings,
    language,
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
  const fmtNum = (n: number) => toLocalizedDigits(String(n), language);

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

  const deliveryZone = inferDeliveryZone(order.address.district || '');
  const deliveryEta = formatDeliveryEtaForZone(deliveryZone, deliverySettings, language);
  const deliveryZoneTitle =
    deliveryZone === 'chattogram'
      ? t(DELIVERY_LABEL_INSIDE_BN, DELIVERY_LABEL_INSIDE_EN)
      : t(DELIVERY_LABEL_OUTSIDE_BN, DELIVERY_LABEL_OUTSIDE_EN);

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
        className="relative bg-white rounded-2xl w-full max-w-xl max-h-[94dvh] overflow-y-auto my-auto border border-[#e6e3dd] text-center p-6 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <button
          type="button"
          onClick={() => setActiveModal(null)}
          aria-label={t('বন্ধ করুন', 'Close')}
          className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center text-[#4b5563] hover:text-[#111827] hover:bg-[#faf9f7] rounded-xl cursor-pointer transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Success Icon */}
        <div className="w-16 h-16 rounded-full bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <h3 className="font-editorial text-2xl sm:text-3xl font-extrabold text-[#111827] leading-tight">
          {t('আপনার অর্ডার সম্পন্ন হয়েছে', 'Order Confirmed')}
        </h3>
        <p className="text-sm sm:text-base font-medium text-[#4b5563] mt-2 max-w-md mx-auto leading-relaxed">
          {t(
            'ধন্যবাদ! আপনার অর্ডারটি আমরা গ্রহণ করেছি। শীঘ্রই ডেলিভারির জন্য প্রস্তুত করা হবে।',
            'Thank you! We have received your order and will prepare it shortly.'
          )}
        </p>

        {/* Prominent Order ID Box */}
        <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl px-4 py-4 mt-5 flex flex-wrap items-center justify-center gap-3">
          <span className="text-sm font-bold text-[#374151]">
            {t('অর্ডার আইডি:', 'Order ID:')}
          </span>
          <span className="font-mono font-extrabold text-[#15803d] text-lg sm:text-xl tracking-wide break-all tabular-nums">
            {order.id}
          </span>
          <button
            type="button"
            onClick={handleCopyId}
            aria-label={t('অর্ডার আইডি কপি করুন', 'Copy Order ID')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] bg-white border border-[#bbf7d0] hover:border-[#15803d] rounded-lg text-sm font-bold text-[#111827] cursor-pointer transition-colors shrink-0"
          >
            {copiedId ? (
              <>
                <Check className="w-4 h-4 text-[#15803d]" />
                <span className="text-[#15803d]">{t('কপি হয়েছে', 'Copied')}</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>{t('কপি', 'Copy')}</span>
              </>
            )}
          </button>
        </div>

        {/* Order Details Card */}
        <div className="bg-[#faf9f7] rounded-xl p-5 my-5 border border-[#e6e3dd] text-left space-y-3 text-sm tabular-nums">
          <div className="flex justify-between gap-3">
            <span className="text-[#4b5563] font-medium shrink-0">{t('নাম:', 'Customer:')}</span>
            <span className="font-bold text-[#111827] text-right break-words">
              {order.customerName}
            </span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-[#4b5563] font-medium shrink-0">{t('মোবাইল নম্বর:', 'Phone:')}</span>
            <span className="font-mono font-bold text-[#111827] text-right">{order.phone}</span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-[#4b5563] font-medium shrink-0">{t('ঠিকানা:', 'Address:')}</span>
            <span className="font-semibold text-[#111827] text-right break-words leading-snug">
              {order.address.area}, {order.address.district}
            </span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-[#4b5563] font-medium shrink-0">{t('পেমেন্ট মাধ্যম:', 'Payment:')}</span>
            <span className="font-bold text-[#111827] text-right">
              {order.paymentMethod === 'cod'
                ? t('ক্যাশ অন ডেলিভারি', 'Cash on Delivery')
                : order.paymentMethod.toUpperCase()}
            </span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-[#4b5563] font-medium shrink-0">{t('পেমেন্ট অবস্থা:', 'Payment Status:')}</span>
            <span
              className={`font-bold text-right ${
                order.paymentStatus === 'Paid' ? 'text-[#15803d]' : 'text-[#b45309]'
              }`}
            >
              {order.paymentStatus === 'Paid'
                ? t('পরিশোধিত', 'Paid')
                : t('অপরিশোধিত', 'Unpaid')}
            </span>
          </div>

          {Array.isArray(order.items) && order.items.length > 0 && (
            <div className="pt-3 border-t border-[#e6e3dd] space-y-2">
              <div className="text-sm font-bold text-[#374151]">
                {t('অর্ডারকৃত পণ্যসমূহ:', 'Ordered Items:')}
              </div>
              {order.items.map((item, idx) => {
                const unitPrice =
                  typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
                    ? item.unitPrice
                    : Number(item.product?.price) || 0;
                const itemName = item.isBundle
                  ? item.bundleTitleBn || item.bundleTitle || item.product?.nameBn || item.product?.name
                  : item.product?.nameBn || item.product?.name;
                return (
                  <div key={`${item.product?.id || idx}-${idx}`} className="flex justify-between gap-3 text-sm">
                    <span className="font-semibold text-[#111827] break-words min-w-0">
                      {itemName} × {fmtNum(item.quantity)}
                    </span>
                    <span className="font-bold text-[#111827] shrink-0">
                      {formatPrice(unitPrice * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[#e6e3dd] space-y-2">
            <div className="flex justify-between gap-3 text-[#374151]">
              <span className="font-medium">{t('পণ্যের মূল্য:', 'Subtotal:')}</span>
              <span className="font-bold text-[#111827] text-right">
                {formatPrice(
                  typeof order.subtotal === 'number' && Number.isFinite(order.subtotal) && order.subtotal > 0
                    ? order.subtotal
                    : Math.max(0, order.totalAmount - (Number(order.deliveryFee) || 0) + (Number(order.discount) || 0))
                )}
              </span>
            </div>

            {Number(order.discount) > 0 && (
              <div className="flex justify-between gap-3 text-[#15803d] font-bold">
                <span>
                  {t('কুপন ছাড়:', 'Discount:')}
                  {order.couponCode ? ` (${order.couponCode})` : ''}
                </span>
                <span className="text-right">−{formatPrice(Number(order.discount) || 0)}</span>
              </div>
            )}

            <div className="flex justify-between gap-3 text-[#374151]">
              <span className="font-medium">{t('ডেলিভারি চার্জ:', 'Delivery Charge:')}</span>
              <span className="font-bold text-[#111827] text-right">
                {(Number(order.deliveryFee) || 0) === 0
                  ? t('ফ্রি', 'Free')
                  : formatPrice(Number(order.deliveryFee) || 0)}
              </span>
            </div>

            <div className="flex justify-between items-baseline gap-3 pt-2.5 border-t-2 border-[#d6d3cd]">
              <span className="text-base sm:text-lg font-extrabold text-[#111827]">
                {t('সর্বমোট মূল্য:', 'Total Amount:')}
              </span>
              <span className="price-highlight text-xl sm:text-2xl font-extrabold text-right">
                {formatPrice(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Delivery Estimate */}
        {deliveryEta && (
          <div className="bg-white border border-[#e6e3dd] text-[#111827] p-3.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 mb-5">
            <Truck className="w-5 h-5 text-[#15803d] shrink-0" />
            <span>
              {t(
                `আনুমানিক ডেলিভারি সময় (${deliveryZoneTitle}): ${deliveryEta}`,
                `Estimated delivery (${deliveryZoneTitle}): ${deliveryEta}`
              )}
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleTrackNow}
            className="w-full bg-[#15803d] hover:bg-[#166534] text-white font-extrabold text-base sm:text-lg py-3.5 min-h-[54px] rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Truck className="w-5 h-5" />
            <span>{t('অর্ডার ট্র্যাক করুন', 'Track Your Order')}</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleOpenInvoice}
              className="bg-[#faf9f7] hover:bg-white border border-[#d6d3cd] hover:border-[#111827] text-[#111827] font-bold text-sm py-3 min-h-[48px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>{t('ইনভয়েস দেখুন', 'View Invoice')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="bg-[#faf9f7] hover:bg-white border border-[#d6d3cd] hover:border-[#111827] text-[#111827] font-bold text-sm py-3 min-h-[48px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>{t('আরো কিনুন', 'Keep Shopping')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
