import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Phone } from 'lucide-react';
import { useShop } from '../../context/ShopContext';

export const ShippingLabelModal: React.FC = () => {
  const {
    orderForShippingLabel,
    setOrderForShippingLabel,
    websiteSettings,
    t,
    formatPrice,
  } = useShop();

  const cleanupTimerRef = useRef<number | null>(null);
  const originalTitleRef = useRef<string>('');
  const isOpen = Boolean(orderForShippingLabel);

  const clearPrintState = () => {
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    delete document.body.dataset.jpsPrint;
    if (originalTitleRef.current) {
      document.title = originalTitleRef.current;
      originalTitleRef.current = '';
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleAfterPrint = () => clearPrintState();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOrderForShippingLabel(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    document.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.removeEventListener('keydown', handleKey);
      clearPrintState();
    };
  }, [isOpen, setOrderForShippingLabel]);

  if (!orderForShippingLabel || typeof document === 'undefined') return null;

  const order = orderForShippingLabel;
  const rawTracking = String(order.trackingNumber || '').trim();
  const validTracking = rawTracking && rawTracking.toUpperCase() !== 'PENDING' ? rawTracking : '';
  const consignmentId = String(order.courierInfo?.consignmentId || validTracking || '').trim();
  const courierName = String(
    order.courierInfo?.courierName || (order.courier && order.courier.toUpperCase() !== 'PENDING' ? order.courier : '')
  ).trim();
  const hubName = String(order.courierInfo?.hubName || order.address?.district || '').trim();
  const weightKg = order.courierInfo?.weightKg;
  const codAmount =
    typeof order.courierInfo?.codAmount === 'number'
      ? order.courierInfo.codAmount
      : order.paymentMethod === 'cod' && order.paymentStatus !== 'Paid'
      ? order.totalAmount
      : 0;
  const storeName = (websiteSettings.storeNameBn || websiteSettings.storeName || '').trim();
  const storeAddress = (websiteSettings.officeAddressBn || websiteSettings.officeAddress || '').trim();
  const storeHotline = (websiteSettings.hotline || '').trim();

  const handlePrint = () => {
    originalTitleRef.current = document.title;
    document.title = `Shipping-Label-${order.id}`;
    document.body.dataset.jpsPrint = 'label';
    requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
        cleanupTimerRef.current = window.setTimeout(() => clearPrintState(), 4000);
      }, 60);
    });
  };

  return createPortal(
    <div
      id="jps-label-portal"
      className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) setOrderForShippingLabel(null);
      }}
    >
      <div
        id="jps-label-dialog"
        role="dialog"
        aria-modal="true"
        className="bg-white rounded-xl w-full max-w-2xl overflow-hidden my-auto border border-[#e6e3dd] flex flex-col max-h-[94dvh]"
      >
        {/* Top actions */}
        <div className="px-5 py-3 border-b border-[#e6e3dd] flex items-center justify-between bg-[#faf9f7] jps-no-print">
          <span className="text-xs font-semibold text-[#111827]">
            {t('কুরিয়ার শিপিং লেবেল', 'Courier Shipping Label')}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold px-3.5 py-2 min-h-[36px] rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('লেবেল প্রিন্ট করুন', 'Print Label')}</span>
            </button>

            <button
              type="button"
              onClick={() => setOrderForShippingLabel(null)}
              aria-label={t('বন্ধ করুন', 'Close')}
              className="p-2 text-[#6b7280] hover:text-[#111827] rounded-lg hover:bg-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Label */}
        <div id="jps-label-sheet" className="p-5 sm:p-6 overflow-y-auto text-[#111827] text-xs tabular-nums">
          <div className="border-2 border-[#111827] rounded-lg p-5 space-y-4 bg-white">
            {/* Top Bar */}
            <div className="flex items-start justify-between border-b-2 border-[#111827] pb-3 gap-4">
              <div>
                <span className="inline-block bg-[#111827] text-white font-bold text-xs px-2.5 py-1 rounded uppercase tracking-wider">
                  {courierName || t('কুরিয়ার নির্ধারিত হয়নি', 'Courier Unassigned')}
                </span>
                {hubName && (
                  <p className="text-[11px] text-[#374151] mt-1 font-mono">
                    Hub: {hubName}
                  </p>
                )}
              </div>

              <div className="text-right">
                <span className="text-[10px] text-[#6b7280] font-semibold uppercase tracking-wider block">
                  CONSIGNMENT ID
                </span>
                <p className="font-mono text-base font-bold text-[#111827]">
                  {consignmentId || t('বরাদ্দ হয়নি', 'Not assigned')}
                </p>
              </div>
            </div>

            {/* Sender and Receiver */}
            <div className="grid grid-cols-2 gap-4 border-b border-[#e6e3dd] pb-3.5">
              <div className="pr-3 border-r border-[#e6e3dd] space-y-0.5">
                <span className="text-[10px] text-[#6b7280] font-semibold uppercase tracking-wider block mb-1">
                  FROM (প্রেরক)
                </span>
                {storeName && <h4 className="font-bold text-xs text-[#111827]">{storeName}</h4>}
                {storeAddress && (
                  <p className="text-[11px] text-[#374151] leading-snug">{storeAddress}</p>
                )}
                {storeHotline && (
                  <p className="font-mono text-[11px] text-[#111827] font-semibold mt-1 flex items-center gap-1">
                    <Phone className="w-3 h-3 shrink-0" />
                    <span>{storeHotline}</span>
                  </p>
                )}
              </div>

              <div className="pl-1 space-y-0.5">
                <span className="text-[10px] text-[#6b7280] font-semibold uppercase tracking-wider block mb-1">
                  DELIVER TO (প্রাপক)
                </span>
                <h4 className="font-bold text-sm text-[#111827]">{order.customerName}</h4>
                {order.phone && (
                  <p className="font-mono font-bold text-xs text-[#111827] flex items-center gap-1">
                    <Phone className="w-3 h-3 shrink-0" />
                    <span>{order.phone}</span>
                  </p>
                )}
                {order.alternativePhone && (
                  <p className="font-mono text-[10px] text-[#6b7280]">Alt: {order.alternativePhone}</p>
                )}
                <p className="text-[11px] text-[#111827] mt-1 leading-snug">
                  {order.address?.fullAddress}
                </p>
                <p className="font-semibold text-[#111827]">
                  {[order.address?.area, order.address?.district].filter(Boolean).join(', ')}
                </p>
              </div>
            </div>

            {/* COD Summary */}
            <div className="bg-[#faf9f7] border border-[#111827] p-3.5 rounded-lg flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#6b7280] block tracking-wider">
                  {t('ক্যাশ অন ডেলিভারি (COD)', 'CASH TO COLLECT (COD)')}
                </span>
                <span className="text-xl font-bold text-[#111827]">
                  {codAmount > 0 ? formatPrice(codAmount) : t('পরিশোধিত (৳০)', 'PAID (৳0 COD)')}
                </span>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-[#6b7280] uppercase block">{t('পেমেন্ট', 'Payment')}</span>
                <span className="font-mono font-semibold uppercase text-xs text-[#111827]">
                  {order.paymentMethod} · {order.paymentStatus}
                </span>
              </div>
            </div>

            {/* Items */}
            <div className="border border-[#e6e3dd] rounded-lg p-3 bg-[#faf9f7] space-y-1.5 text-[11px]">
              <div className="flex justify-between font-semibold text-[#111827] pb-1 border-b border-[#e6e3dd]">
                <span>পণ্য তালিকা ({Array.isArray(order.items) ? order.items.length : 0})</span>
                {typeof weightKg === 'number' && weightKg > 0 && <span>ওজন: {weightKg} KG</span>}
              </div>
              {(Array.isArray(order.items) ? order.items : []).map((item, idx) => {
                const isBundle = Boolean(item.isBundle && item.bundleId);
                const labelName = isBundle
                  ? item.bundleTitleBn || item.bundleTitle || item.product?.nameBn || item.product?.name
                  : item.product?.nameBn || item.product?.name;
                return (
                  <div key={idx} className="flex justify-between gap-2 text-[#374151]">
                    <span className="break-words">
                      {item.quantity}× {labelName}
                      {isBundle ? ' (Bundle)' : item.selectedSize ? ` (${item.selectedSize})` : ''}
                    </span>
                    {(isBundle || item.product?.sku) && (
                      <span className="font-mono shrink-0 text-[#6b7280]">
                        {isBundle ? 'BUNDLE' : item.product.sku}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="pt-1 text-[10px] text-[#374151] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-semibold text-[#111827]">{t('বিশেষ নোট: ', 'Note: ')}</span>
                <span>
                  {order.customerNote ||
                    order.courierInfo?.specialInstructions ||
                    t('পণ্য গ্রহণের আগে যাচাই করে নিন।', 'Inspect parcel before accepting.')}
                </span>
              </div>
              <span className="font-mono font-semibold text-[#111827] shrink-0">
                Order #{order.id}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
