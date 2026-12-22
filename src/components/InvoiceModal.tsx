import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Download, ShieldCheck } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { buildInvoiceData } from '../utils/invoice';

type PaperFormat = 'a4' | '80mm' | '58mm';

const PAGE_CSS: Record<PaperFormat, string> = {
  a4: '@page { size: A4 portrait; margin: 12mm; }',
  '80mm': '@page { size: 80mm auto; margin: 2mm; }',
  '58mm': '@page { size: 58mm auto; margin: 2mm; }',
};

export const InvoiceModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    selectedOrderForInvoice,
    websiteSettings,
    t,
    formatPrice,
    language,
  } = useShop();

  const [paperFormat, setPaperFormat] = useState<PaperFormat>('a4');
  const [pdfHintVisible, setPdfHintVisible] = useState(false);
  const cleanupTimerRef = useRef<number | null>(null);
  const originalTitleRef = useRef<string>('');

  const isOpen = activeModal === 'invoice' && Boolean(selectedOrderForInvoice);

  const invoice = useMemo(() => {
    if (!selectedOrderForInvoice) return null;
    return buildInvoiceData(selectedOrderForInvoice, websiteSettings, language);
  }, [selectedOrderForInvoice, websiteSettings, language]);

  // Inject dynamic @page rule for the selected paper format while modal is open
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-jps-invoice-page', 'true');
    styleEl.textContent = PAGE_CSS[paperFormat];
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, [isOpen, paperFormat]);

  // Escape key closes preview cleanly
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, setActiveModal]);

  // Cleanup print attributes & document title safely
  const clearPrintState = () => {
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    delete document.body.dataset.jpsPrint;
    delete document.body.dataset.jpsPaper;
    if (originalTitleRef.current) {
      document.title = originalTitleRef.current;
      originalTitleRef.current = '';
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setPdfHintVisible(false);
      return;
    }
    const handleAfterPrint = () => {
      clearPrintState();
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      clearPrintState();
    };
  }, [isOpen]);

  if (!isOpen || !invoice || typeof document === 'undefined') return null;

  const triggerPrint = (mode: 'print' | 'pdf') => {
    if (mode === 'pdf') {
      setPdfHintVisible(true);
    } else {
      setPdfHintVisible(false);
    }

    originalTitleRef.current = document.title;
    document.title = `${invoice.invoiceNumber}`;
    document.body.dataset.jpsPrint = 'invoice';
    document.body.dataset.jpsPaper = paperFormat;

    // Wait one paint frame so portal layout & @page styles are active before print dialog opens
    requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
        // Fallback cleanup in case a browser does not fire afterprint reliably
        cleanupTimerRef.current = window.setTimeout(() => {
          clearPrintState();
        }, 4000);
      }, 60);
    });
  };

  const isThermal = paperFormat === '80mm' || paperFormat === '58mm';
  const is58mm = paperFormat === '58mm';

  const modalContent = (
    <div
      id="jps-invoice-portal"
      className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) setActiveModal(null);
      }}
    >
      <div
        id="jps-invoice-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('অর্ডার ইনভয়েস প্রিভিউ', 'Order Invoice Preview')}
        className={`bg-white rounded-xl w-full ${
          paperFormat === 'a4' ? 'max-w-[820px]' : paperFormat === '80mm' ? 'max-w-[420px]' : 'max-w-[360px]'
        } overflow-hidden my-auto border border-[#e6e3dd] flex flex-col max-h-[94dvh] transition-all`}
      >
        {/* Action Toolbar (Hidden in print) */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#e6e3dd] bg-[#faf9f7] flex flex-wrap items-center justify-between gap-2.5 shrink-0 jps-no-print">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#111827] whitespace-nowrap">
              {t('ইনভয়েস প্রিভিউ', 'Invoice Preview')}
            </span>

            {/* Paper format switcher */}
            <div
              className="inline-flex items-center rounded-lg border border-[#e6e3dd] bg-white p-0.5 text-[11px] font-semibold"
              role="group"
              aria-label={t('পেপার সাইজ নির্বাচন করুন', 'Select paper format')}
            >
              {(
                [
                  { id: 'a4', label: 'A4' },
                  { id: '80mm', label: '80mm' },
                  { id: '58mm', label: '58mm' },
                ] as const
              ).map(fmt => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setPaperFormat(fmt.id)}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                    paperFormat === fmt.id
                      ? 'bg-[#15803d] text-white'
                      : 'text-[#374151] hover:bg-[#faf9f7]'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => triggerPrint('print')}
              className="bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold px-3 py-2 min-h-[36px] rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('ইনভয়েস প্রিন্ট', 'Print Invoice')}</span>
            </button>

            <button
              type="button"
              onClick={() => triggerPrint('pdf')}
              className="bg-white hover:bg-[#f6f5f2] border border-[#e6e3dd] text-[#111827] text-xs font-semibold px-3 py-2 min-h-[36px] rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('PDF ডাউনলোড', 'Download PDF')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              aria-label={t('বন্ধ করুন', 'Close Preview')}
              className="p-2 text-[#6b7280] hover:text-[#111827] rounded-lg hover:bg-white border border-transparent hover:border-[#e6e3dd] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Helpful PDF Save note */}
        {pdfHintVisible && (
          <div className="px-4 sm:px-5 py-2 bg-[#f0fdf4] border-b border-[#bbf7d0] text-[11px] text-[#166534] flex items-center justify-between gap-2 jps-no-print">
            <span>
              {t(
                `প্রিন্ট ডায়ালগে Destination থেকে "Save as PDF" নির্বাচন করে "${invoice.invoiceNumber}.pdf" নামে সংরক্ষণ করুন।`,
                `Choose "Save as PDF" in the print dialog to save as "${invoice.invoiceNumber}.pdf".`
              )}
            </span>
            <button
              type="button"
              onClick={() => setPdfHintVisible(false)}
              className="text-[#166534] hover:underline font-semibold cursor-pointer shrink-0"
            >
              {t('ঠিক আছে', 'OK')}
            </button>
          </div>
        )}

        {/* Scrollable Preview Body */}
        <div className="flex-1 overflow-y-auto bg-[#f6f5f2] p-3 sm:p-6 print:p-0 print:bg-white">
          <div
            id="jps-invoice-sheet"
            className={`mx-auto bg-white text-[#111827] border border-[#e6e3dd] print:border-none ${
              isThermal
                ? is58mm
                  ? 'w-full max-w-[260px] p-3 text-[10px] leading-snug'
                  : 'w-full max-w-[330px] p-4 text-[11px] leading-snug'
                : 'w-full p-6 sm:p-9 text-xs leading-relaxed'
            }`}
          >
            {isThermal ? (
              /* ============================================================ */
              /* THERMAL RECEIPT LAYOUT (80mm / 58mm)                         */
              /* ============================================================ */
              <div className="space-y-3 tabular-nums">
                {/* Store Header */}
                <div className="text-center border-b border-dashed border-[#9ca3af] pb-2.5 space-y-0.5">
                  {invoice.store.logoUrl && (
                    <img
                      src={invoice.store.logoUrl}
                      alt={invoice.store.storeName || 'Store Logo'}
                      referrerPolicy="no-referrer"
                      className={`${is58mm ? 'h-7' : 'h-9'} max-w-[120px] object-contain mx-auto mb-1`}
                    />
                  )}
                  {invoice.store.storeName && (
                    <h2 className={`${is58mm ? 'text-sm' : 'text-base'} font-bold text-[#111827]`}>
                      {invoice.store.storeName}
                    </h2>
                  )}
                  {invoice.store.address && (
                    <p className="text-[#374151]">{invoice.store.address}</p>
                  )}
                  {invoice.store.hotline && (
                    <p className="font-mono text-[#111827]">{invoice.store.hotline}</p>
                  )}
                  {invoice.store.domain && (
                    <p className="text-[#6b7280]">{invoice.store.domain}</p>
                  )}
                </div>

                {/* Invoice & Order Meta */}
                <div className="border-b border-dashed border-[#9ca3af] pb-2 space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6b7280]">{t('ইনভয়েস:', 'Invoice:')}</span>
                    <span className="font-mono font-bold text-right break-all">{invoice.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6b7280]">{t('অর্ডার নং:', 'Order:')}</span>
                    <span className="font-mono font-semibold text-right break-all">#{invoice.orderId}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6b7280]">{t('তারিখ:', 'Date:')}</span>
                    <span className="font-mono text-right">{invoice.orderDate}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6b7280]">{t('পেমেন্ট:', 'Payment:')}</span>
                    <span className="font-semibold text-right">
                      {invoice.payment.methodRaw.toUpperCase()} · {invoice.payment.status}
                    </span>
                  </div>
                  {invoice.payment.trxId && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6b7280]">TrxID:</span>
                      <span className="font-mono font-semibold text-right break-all">{invoice.payment.trxId}</span>
                    </div>
                  )}
                </div>

                {/* Customer Info */}
                <div className="border-b border-dashed border-[#9ca3af] pb-2 space-y-0.5">
                  <p className="font-bold text-[#111827]">{invoice.customer.name || '—'}</p>
                  {invoice.customer.phone && (
                    <p className="font-mono text-[#111827]">{invoice.customer.phone}</p>
                  )}
                  {(invoice.customer.fullAddress || invoice.customer.area || invoice.customer.district) && (
                    <p className="text-[#374151] break-words">
                      {[invoice.customer.fullAddress, invoice.customer.area, invoice.customer.district]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  )}
                  {invoice.delivery.courierName && (
                    <p className="text-[#374151]">
                      {t('কুরিয়ার:', 'Courier:')} {invoice.delivery.courierName}
                      {invoice.delivery.consignmentId || invoice.delivery.trackingNumber
                        ? ` (${invoice.delivery.consignmentId || invoice.delivery.trackingNumber})`
                        : ''}
                    </p>
                  )}
                </div>

                {/* Items List */}
                <div className="border-b border-dashed border-[#9ca3af] pb-2">
                  <div className="flex justify-between font-bold border-b border-[#d1d5db] pb-1 mb-1.5">
                    <span>{t('পণ্য', 'Item')}</span>
                    <span>{t('মোট', 'Total')}</span>
                  </div>
                  <div className="space-y-1.5">
                    {invoice.items.length === 0 ? (
                      <p className="text-center text-[#6b7280] py-2">{t('কোনো পণ্য নেই', 'No items')}</p>
                    ) : (
                      invoice.items.map(item => (
                        <div key={`${item.sl}-${item.productId}`} className="jps-avoid-break">
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-[#111827] break-words">
                              {item.sl}. {item.name}
                            </span>
                            <span className="font-semibold whitespace-nowrap shrink-0">
                              {formatPrice(item.lineTotal)}
                            </span>
                          </div>
                          <div className="text-[#6b7280] flex justify-between gap-2 pl-3">
                            <span>
                              {item.quantity} × {formatPrice(item.unitPrice)}
                              {item.variantText ? ` (${item.variantText})` : ''}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Totals */}
                <div className="space-y-1 border-b border-dashed border-[#9ca3af] pb-2.5 jps-avoid-break">
                  <div className="flex justify-between">
                    <span className="text-[#374151]">{t('সাবটোটাল', 'Subtotal')}</span>
                    <span>{formatPrice(invoice.subtotal)}</span>
                  </div>
                  {(invoice.discount > 0 || invoice.couponCode) && (
                    <div className="flex justify-between text-[#15803d]">
                      <span>
                        {invoice.couponCode
                          ? `${t('কুপন ছাড়', 'Coupon')} (${invoice.couponCode})`
                          : t('ডিসকাউন্ট', 'Discount')}
                      </span>
                      <span>−{formatPrice(invoice.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#374151]">{t('ডেলিভারি চার্জ', 'Delivery')}</span>
                    <span>{invoice.deliveryFee === 0 ? t('ফ্রি', 'Free') : formatPrice(invoice.deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#111827] border-t border-[#111827] pt-1.5 mt-1">
                    <span>{t('সর্বমোট', 'Grand Total')}</span>
                    <span>{formatPrice(invoice.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#374151]">
                    <span>{t('পরিশোধিত', 'Paid')}</span>
                    <span>{formatPrice(invoice.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#111827]">
                    <span>{t('বাকি (Due)', 'Due')}</span>
                    <span>{formatPrice(invoice.dueAmount)}</span>
                  </div>
                </div>

                {/* Footer */}
                <div className="text-center text-[#6b7280] space-y-1 pt-0.5">
                  <p className="font-semibold text-[#111827]">
                    {t('আমাদের থেকে কেনাকাটার জন্য ধন্যবাদ।', 'Thank you for shopping with us.')}
                  </p>
                  {invoice.store.supportEmail && <p className="break-all">{invoice.store.supportEmail}</p>}
                  <p className="text-[9px]">
                    {t('পণ্য গ্রহণের আগে যাচাই করে নিন।', 'Please inspect parcel upon delivery.')}
                  </p>
                </div>
              </div>
            ) : (
              /* ============================================================ */
              /* A4 PROFESSIONAL BUSINESS INVOICE LAYOUT                      */
              /* ============================================================ */
              <div className="space-y-6 tabular-nums">
                {/* Header */}
                <div className="flex items-start justify-between gap-6 border-b border-[#111827] pb-5">
                  <div className="space-y-1.5 min-w-0">
                    {invoice.store.logoUrl && (
                      <img
                        src={invoice.store.logoUrl}
                        alt={invoice.store.storeName || 'Store Logo'}
                        referrerPolicy="no-referrer"
                        className="h-11 max-w-[180px] object-contain mb-1.5"
                      />
                    )}
                    {invoice.store.storeName && (
                      <h2 className="text-xl font-bold tracking-tight text-[#111827]">
                        {invoice.store.storeName}
                      </h2>
                    )}
                    {invoice.store.tagline && (
                      <p className="text-[11px] text-[#6b7280]">{invoice.store.tagline}</p>
                    )}
                    <div className="text-[11px] text-[#374151] space-y-0.5 pt-0.5">
                      {invoice.store.address && <p>{invoice.store.address}</p>}
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {invoice.store.hotline && (
                          <span className="font-mono">{invoice.store.hotline}</span>
                        )}
                        {invoice.store.hotline && invoice.store.supportEmail && (
                          <span aria-hidden="true" className="text-[#9ca3af]">·</span>
                        )}
                        {invoice.store.supportEmail && <span>{invoice.store.supportEmail}</span>}
                        {(invoice.store.hotline || invoice.store.supportEmail) && invoice.store.domain && (
                          <span aria-hidden="true" className="text-[#9ca3af]">·</span>
                        )}
                        {invoice.store.domain && <span>{invoice.store.domain}</span>}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#15803d]">
                      {t('ইনভয়েস', 'INVOICE')}
                    </p>
                    <p className="font-mono text-sm font-bold text-[#111827]">
                      {invoice.invoiceNumber}
                    </p>
                    <div className="text-[11px] text-[#6b7280] space-y-0.5 pt-1">
                      <p>
                        {t('অর্ডার নং:', 'Order #:')}{' '}
                        <span className="font-mono font-semibold text-[#111827]">#{invoice.orderId}</span>
                      </p>
                      <p>
                        {t('ইনভয়েস তারিখ:', 'Invoice Date:')}{' '}
                        <span className="font-mono text-[#111827]">{invoice.invoiceDate}</span>
                      </p>
                      <p>
                        {t('অর্ডার তারিখ:', 'Order Date:')}{' '}
                        <span className="font-mono text-[#111827]">{invoice.orderDate}</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bill To & Order/Payment Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 jps-avoid-break">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6b7280]">
                      {t('গ্রাহকের তথ্য (Bill To)', 'Bill To')}
                    </p>
                    <p className="text-sm font-bold text-[#111827]">{invoice.customer.name || '—'}</p>
                    {invoice.customer.phone && (
                      <p className="font-mono text-xs text-[#111827]">{invoice.customer.phone}</p>
                    )}
                    {invoice.customer.alternativePhone && (
                      <p className="font-mono text-[11px] text-[#6b7280]">
                        {t('বিকল্প:', 'Alt:')} {invoice.customer.alternativePhone}
                      </p>
                    )}
                    {invoice.customer.email && (
                      <p className="text-[11px] text-[#374151]">{invoice.customer.email}</p>
                    )}
                    {(invoice.customer.fullAddress || invoice.customer.area || invoice.customer.district) && (
                      <p className="text-xs text-[#374151] leading-relaxed pt-0.5 break-words">
                        {[invoice.customer.fullAddress, invoice.customer.area, invoice.customer.district]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="sm:text-right space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6b7280]">
                      {t('পেমেন্ট ও ডেলিভারি', 'Payment & Delivery')}
                    </p>
                    <p className="text-xs text-[#374151]">
                      {t('পেমেন্ট মাধ্যম:', 'Method:')}{' '}
                      <strong className="text-[#111827]">{invoice.payment.methodLabel}</strong>
                    </p>
                    <p className="text-xs text-[#374151]">
                      {t('পেমেন্ট স্ট্যাটাস:', 'Payment Status:')}{' '}
                      <strong
                        className={
                          invoice.payment.status === 'Paid' ? 'text-[#15803d]' : 'text-[#b45309]'
                        }
                      >
                        {language === 'bn'
                          ? invoice.payment.statusLabelBn
                          : invoice.payment.statusLabelEn}
                      </strong>
                    </p>
                    {invoice.payment.trxId && (
                      <p className="text-[11px] font-mono text-[#111827]">
                        TrxID: {invoice.payment.trxId}
                      </p>
                    )}
                    {invoice.payment.senderNumber && (
                      <p className="text-[11px] font-mono text-[#6b7280]">
                        {t('প্রেরক নম্বর:', 'Sender:')} {invoice.payment.senderNumber}
                      </p>
                    )}
                    {invoice.delivery.courierName && (
                      <p className="text-[11px] text-[#374151] pt-1">
                        {t('কুরিয়ার:', 'Courier:')} <strong>{invoice.delivery.courierName}</strong>
                      </p>
                    )}
                    {(invoice.delivery.consignmentId || invoice.delivery.trackingNumber) && (
                      <p className="text-[11px] font-mono text-[#6b7280]">
                        {t('ট্র্যাকিং / কনসাইনমেন্ট:', 'Tracking:')}{' '}
                        {invoice.delivery.consignmentId || invoice.delivery.trackingNumber}
                      </p>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="border border-[#e6e3dd] overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#faf9f7] text-[#111827] border-b border-[#e6e3dd]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold w-10 text-center">
                          {t('SL', 'SL')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t('পণ্যের নাম', 'Product Name')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-center w-16">
                          {t('পরিমাণ', 'Qty')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right w-28">
                          {t('একক মূল্য', 'Unit Price')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right w-28">
                          {t('মোট', 'Total')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6e3dd]">
                      {invoice.items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-[#6b7280]">
                            {t('এই অর্ডারে কোনো পণ্যের তথ্য পাওয়া যায়নি।', 'No item records found for this order.')}
                          </td>
                        </tr>
                      ) : (
                        invoice.items.map(item => (
                          <tr key={`${item.sl}-${item.productId}`}>
                            <td className="py-2.5 px-3 text-center text-[#6b7280] align-top">
                              {item.sl}
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <p className="font-semibold text-[#111827] break-words">
                                {item.name}
                              </p>
                              {(item.variantText || item.sku) && (
                                <p className="text-[11px] text-[#6b7280] mt-0.5 break-words">
                                  {[item.variantText, item.sku ? `SKU: ${item.sku}` : '']
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-medium text-[#111827] align-top">
                              {item.quantity}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#374151] whitespace-nowrap align-top">
                              {formatPrice(item.unitPrice)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-[#111827] whitespace-nowrap align-top">
                              {formatPrice(item.lineTotal)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Totals & Customer Note */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start jps-avoid-break">
                  <div className="sm:col-span-6 space-y-2">
                    {invoice.customerNote && (
                      <div className="bg-[#faf9f7] border border-[#e6e3dd] rounded-lg p-3 text-[11px] text-[#374151]">
                        <p className="font-semibold text-[#111827] mb-0.5">
                          {t('গ্রাহকের নোট', 'Customer Note')}
                        </p>
                        <p className="break-words">{invoice.customerNote}</p>
                      </div>
                    )}
                    <p className="text-[11px] text-[#6b7280]">
                      {t('মোট আইটেম সংখ্যা:', 'Total Quantity:')}{' '}
                      <strong className="text-[#111827]">{invoice.totalQuantity}</strong>
                    </p>
                  </div>

                  <div className="sm:col-span-6 space-y-1.5 text-xs">
                    <div className="flex justify-between gap-3 text-[#374151]">
                      <span>{t('সাবটোটাল', 'Subtotal')}</span>
                      <span className="font-medium text-[#111827]">{formatPrice(invoice.subtotal)}</span>
                    </div>

                    {(invoice.discount > 0 || invoice.couponCode) && (
                      <div className="flex justify-between gap-3 text-[#15803d]">
                        <span>
                          {invoice.couponCode
                            ? `${t('কুপন ছাড়', 'Coupon Discount')} (${invoice.couponCode})`
                            : t('ডিসকাউন্ট', 'Discount')}
                        </span>
                        <span className="font-medium">−{formatPrice(invoice.discount)}</span>
                      </div>
                    )}

                    <div className="flex justify-between gap-3 text-[#374151]">
                      <span>{t('ডেলিভারি চার্জ', 'Delivery Charge')}</span>
                      <span className="font-medium text-[#111827]">
                        {invoice.deliveryFee === 0 ? t('ফ্রি', 'Free') : formatPrice(invoice.deliveryFee)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3 text-sm font-bold text-[#111827] border-t border-[#111827] pt-2 mt-1">
                      <span>{t('সর্বমোট (Grand Total)', 'Grand Total')}</span>
                      <span className="text-[#9f1239] print:text-[#111827]">{formatPrice(invoice.grandTotal)}</span>
                    </div>

                    <div className="flex justify-between gap-3 text-[#374151] pt-1">
                      <span>{t('পরিশোধিত (Paid)', 'Paid Amount')}</span>
                      <span className="font-semibold text-[#15803d]">{formatPrice(invoice.paidAmount)}</span>
                    </div>

                    <div className="flex justify-between gap-3 font-bold text-[#111827] border-t border-[#e6e3dd] pt-1.5">
                      <span>{t('বাকি (Due Amount)', 'Due Amount')}</span>
                      <span className={invoice.dueAmount > 0 ? 'text-[#b45309]' : 'text-[#15803d]'}>
                        {formatPrice(invoice.dueAmount)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="border-t border-[#e6e3dd] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#6b7280] jps-avoid-break">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#111827]">
                      {t('আমাদের থেকে কেনাকাটার জন্য ধন্যবাদ।', 'Thank you for shopping with us.')}
                    </p>
                    <p className="flex items-center gap-1.5 text-[#15803d]">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {t(
                          'কম্পিউটার জেনারেটেড ইনভয়েস · কোনো স্বাক্ষরের প্রয়োজন নেই',
                          'System-generated invoice · No signature required'
                        )}
                      </span>
                    </p>
                  </div>
                  <div className="sm:text-right space-y-0.5">
                    {invoice.store.hotline && <p className="font-mono">{invoice.store.hotline}</p>}
                    {invoice.store.supportEmail && <p>{invoice.store.supportEmail}</p>}
                    {invoice.store.domain && <p>{invoice.store.domain}</p>}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
