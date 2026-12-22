import { CartItem, Order, Product, RegisteredCustomer, WebsiteSettings } from '../types';
import { getDhakaCalendarParts } from './bangladeshDate';

export interface InvoiceLineItem {
  sl: number;
  productId: string;
  name: string;
  variantText: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface InvoiceStoreInfo {
  storeName: string;
  logoUrl: string;
  domain: string;
  tagline: string;
  hotline: string;
  supportEmail: string;
  address: string;
}

export interface InvoiceData {
  invoiceNumber: string;
  orderId: string;
  invoiceDate: string;
  orderDate: string;
  store: InvoiceStoreInfo;
  customer: {
    name: string;
    phone: string;
    alternativePhone: string;
    email: string;
    fullAddress: string;
    area: string;
    district: string;
  };
  payment: {
    methodLabel: string;
    methodRaw: string;
    status: 'Paid' | 'Pending';
    statusLabelBn: string;
    statusLabelEn: string;
    trxId: string;
    senderNumber: string;
  };
  delivery: {
    courierName: string;
    trackingNumber: string;
    consignmentId: string;
    courierStatus: string;
  };
  items: InvoiceLineItem[];
  totalQuantity: number;
  subtotal: number;
  discount: number;
  couponCode: string;
  deliveryFee: number;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  customerNote: string;
}

export interface DashboardMetrics {
  activeOrdersCount: number;
  todaysOrdersCount: number;
  newPendingCount: number;
  confirmedCount: number;
  processingPackedCount: number;
  shippedCount: number;
  deliveredCount: number;
  cancelledCount: number;
  onHoldCount: number;
  todaysSales: number;
  totalSales: number;
  totalCustomersCount: number;
  registeredCustomersCount: number;
  guestCustomersCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  paymentSummary: {
    paidAmount: number;
    paidCount: number;
    pendingAmount: number;
    pendingCount: number;
    bkashTotal: number;
    nagadTotal: number;
    rocketTotal: number;
    codTotal: number;
  };
}

function safeNonNegativeNumber(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

function formatIsoToReadableDate(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function getTodayDhakaIso(now: Date = new Date()): string {
  const { year, month, day } = getDhakaCalendarParts(now);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Parses common stored order dates into YYYY-MM-DD (Asia/Dhaka local calendar format).
 * Supports "dd/mm/yyyy", "dd-mm-yyyy", ISO strings "yyyy-mm-dd...", and JS parseable dates.
 */
export function parseOrderDateToIso(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoMatch = trimmed.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  const gbSlashMatch = trimmed.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (gbSlashMatch) {
    const day = gbSlashMatch[1].padStart(2, '0');
    const month = gbSlashMatch[2].padStart(2, '0');
    return `${gbSlashMatch[3]}-${month}-${day}`;
  }

  const gbDashMatch = trimmed.match(/(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (gbDashMatch) {
    const day = gbDashMatch[1].padStart(2, '0');
    const month = gbDashMatch[2].padStart(2, '0');
    return `${gbDashMatch[3]}-${month}-${day}`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return getTodayDhakaIso(parsed);
  }
  return null;
}

export function isOrderTodayInDhaka(orderDate?: string, now: Date = new Date()): boolean {
  const orderIso = parseOrderDateToIso(orderDate);
  if (!orderIso) return false;
  return orderIso === getTodayDhakaIso(now);
}

/**
 * Deterministic invoice number derived strictly from the Order ID so opening/printing
 * an invoice never creates duplicate orders or mutates order records.
 */
export function buildInvoiceNumber(orderId: string): string {
  const clean = String(orderId || '').trim().replace(/^#+/, '');
  if (!clean) return 'INV-UNKNOWN';
  return clean.toUpperCase().startsWith('INV-') ? clean.toUpperCase() : `INV-${clean}`;
}

function getPaymentMethodLabel(method: Order['paymentMethod']): string {
  switch (method) {
    case 'cod':
      return 'Cash on Delivery (COD)';
    case 'bkash':
      return 'bKash';
    case 'nagad':
      return 'Nagad';
    case 'rocket':
      return 'Rocket';
    default:
      return String(method || '').toUpperCase() || '—';
  }
}

function resolveLineItemUnitPrice(item: CartItem): number {
  // Prefer historical snapshot unitPrice if present on order item
  const snapshotPrice = (item as CartItem & { unitPrice?: number }).unitPrice;
  if (typeof snapshotPrice === 'number' && Number.isFinite(snapshotPrice) && snapshotPrice >= 0) {
    return snapshotPrice;
  }
  return safeNonNegativeNumber(item?.product?.price);
}

/**
 * Pure invoice builder using ONLY actual order & websiteSettings fields.
 * Never injects fake store address, phone, email, or tracking IDs.
 * Never double-counts coupon discounts: `order.discount` is treated as the single
 * applied discount total, labeled with `order.couponCode` when present.
 */
export function buildInvoiceData(
  order: Order,
  websiteSettings?: Partial<WebsiteSettings> | null,
  language: 'bn' | 'en' = 'bn',
  now: Date = new Date()
): InvoiceData {
  const rawItems = Array.isArray(order.items) ? order.items : [];
  const items: InvoiceLineItem[] = rawItems.map((it, idx) => {
    const qty = Math.max(1, Math.floor(Number(it?.quantity) || 0) || 1);
    const unitPrice = resolveLineItemUnitPrice(it);
    const isBundle = Boolean(it?.isBundle && it?.bundleId);
    const baseProdName =
      language === 'bn'
        ? (it?.product?.nameBn || it?.product?.name || 'পণ্য').trim()
        : (it?.product?.name || it?.product?.nameBn || 'Product').trim();
    const name = isBundle
      ? (language === 'bn'
          ? (it?.bundleTitleBn || it?.bundleTitle || baseProdName).trim()
          : (it?.bundleTitle || it?.bundleTitleBn || baseProdName).trim())
      : baseProdName;
    const parts: string[] = [];
    if (isBundle) {
      const count = Array.isArray(it?.bundleProductIds) ? it.bundleProductIds.length : 0;
      parts.push(
        language === 'bn'
          ? (count > 0 ? `কম্বো বান্ডেল (${count}টি পণ্য)` : 'কম্বো বান্ডেল')
          : (count > 0 ? `Combo Bundle (${count} items)` : 'Combo Bundle')
      );
    }
    if (it?.selectedColor && String(it.selectedColor).trim()) {
      parts.push(String(it.selectedColor).trim());
    }
    if (it?.selectedSize && String(it.selectedSize).trim()) {
      parts.push(language === 'bn' ? `সাইজ: ${String(it.selectedSize).trim()}` : `Size: ${String(it.selectedSize).trim()}`);
    }
    return {
      sl: idx + 1,
      productId: String(isBundle ? it.bundleId : it?.product?.id || `item-${idx}`),
      name,
      variantText: parts.join(' · '),
      sku: isBundle ? 'BUNDLE' : String(it?.product?.sku || '').trim(),
      quantity: qty,
      unitPrice,
      lineTotal: unitPrice * qty,
    };
  });

  const computedSubtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const storedSubtotal = Number(order.subtotal);
  const subtotal =
    Number.isFinite(storedSubtotal) && storedSubtotal > 0 ? storedSubtotal : computedSubtotal;

  // Single discount value — never subtract coupon separately to prevent double counting
  const discount = Math.min(subtotal, safeNonNegativeNumber(order.discount));
  const deliveryFee = safeNonNegativeNumber(order.deliveryFee);

  const computedGrandTotal = Math.max(0, subtotal - discount + deliveryFee);
  const storedGrandTotal = Number(order.totalAmount);
  const grandTotal =
    Number.isFinite(storedGrandTotal) && storedGrandTotal >= 0 && storedSubtotal > 0
      ? storedGrandTotal
      : computedGrandTotal;

  // Honest paid & due calculation from actual payment status / verified amount
  let paidAmount = 0;
  if (order.paymentStatus === 'Paid') {
    paidAmount = grandTotal;
  } else if (
    order.paymentMethod !== 'cod' &&
    typeof order.paymentDetails?.amount === 'number' &&
    Number.isFinite(order.paymentDetails.amount) &&
    order.paymentDetails.amount > 0
  ) {
    // Customer submitted advance transfer amount awaiting/pending final confirmation;
    // keep due transparent until paymentStatus is marked Paid.
    paidAmount = 0;
  }
  const dueAmount = Math.max(0, grandTotal - paidAmount);

  const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);

  const invoiceDateIso = parseOrderDateToIso(order.orderDate) || getTodayDhakaIso(now);
  const rawTracking = String(order.trackingNumber || '').trim();
  const validTracking =
    rawTracking && rawTracking.toUpperCase() !== 'PENDING' ? rawTracking : '';
  const validConsignment = String(order.courierInfo?.consignmentId || '').trim();
  const rawCourier = String(order.courierInfo?.courierName || order.courier || '').trim();
  const validCourier = rawCourier && rawCourier.toUpperCase() !== 'PENDING' ? rawCourier : '';

  const storeName =
    language === 'bn'
      ? (websiteSettings?.storeNameBn || websiteSettings?.storeName || '').trim()
      : (websiteSettings?.storeName || websiteSettings?.storeNameBn || '').trim();

  const address =
    language === 'bn'
      ? (websiteSettings?.officeAddressBn || websiteSettings?.officeAddress || '').trim()
      : (websiteSettings?.officeAddress || websiteSettings?.officeAddressBn || '').trim();

  const tagline =
    language === 'bn'
      ? (websiteSettings?.taglineBn || websiteSettings?.tagline || '').trim()
      : (websiteSettings?.tagline || websiteSettings?.taglineBn || '').trim();

  return {
    invoiceNumber: buildInvoiceNumber(order.id),
    orderId: String(order.id || '').trim(),
    invoiceDate: formatIsoToReadableDate(invoiceDateIso),
    orderDate: String(order.orderDate || formatIsoToReadableDate(invoiceDateIso)).trim(),
    store: {
      storeName,
      logoUrl: String(websiteSettings?.logoUrl || '').trim(),
      domain: String(websiteSettings?.domain || '').trim(),
      tagline,
      hotline: String(websiteSettings?.hotline || '').trim(),
      supportEmail: String(websiteSettings?.supportEmail || '').trim(),
      address,
    },
    customer: {
      name: String(order.customerName || '').trim(),
      phone: String(order.phone || '').trim(),
      alternativePhone: String(order.alternativePhone || '').trim(),
      email: String(order.email || '').trim(),
      fullAddress: String(order.address?.fullAddress || '').trim(),
      area: String(order.address?.area || '').trim(),
      district: String(order.address?.district || '').trim(),
    },
    payment: {
      methodLabel: getPaymentMethodLabel(order.paymentMethod),
      methodRaw: String(order.paymentMethod || '').toLowerCase(),
      status: order.paymentStatus === 'Paid' ? 'Paid' : 'Pending',
      statusLabelBn: order.paymentStatus === 'Paid' ? 'পরিশোধিত (Paid)' : 'বাকি / যাচাই বাকি (Pending)',
      statusLabelEn: order.paymentStatus === 'Paid' ? 'Paid' : 'Pending',
      trxId: String(order.paymentDetails?.trxId || '').trim(),
      senderNumber: String(order.paymentDetails?.senderNumber || '').trim(),
    },
    delivery: {
      courierName: validCourier,
      trackingNumber: validTracking,
      consignmentId: validConsignment,
      courierStatus: String(order.courierInfo?.courierStatus || '').trim(),
    },
    items,
    totalQuantity,
    subtotal,
    discount,
    couponCode: String(order.couponCode || '').trim(),
    deliveryFee,
    grandTotal,
    paidAmount,
    dueAmount,
    customerNote: String(order.customerNote || '').trim(),
  };
}

/**
 * Computes strictly real, zero-fabricated KPI metrics from live Firebase data.
 */
export function computeDashboardMetrics(
  orders: Order[],
  products: Product[],
  registeredCustomers: RegisteredCustomer[],
  now: Date = new Date()
): DashboardMetrics {
  const activeOrders = orders.filter(o => !o.isDeleted);
  const nonCancelled = activeOrders.filter(o => o.status !== 'Cancelled');

  const todayIso = getTodayDhakaIso(now);
  const todaysOrders = activeOrders.filter(o => parseOrderDateToIso(o.orderDate) === todayIso);
  const todaysSales = todaysOrders
    .filter(o => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + safeNonNegativeNumber(o.totalAmount), 0);

  const totalSales = nonCancelled.reduce((sum, o) => sum + safeNonNegativeNumber(o.totalAmount), 0);

  const seenRegistered = new Set<string>();
  registeredCustomers.forEach(c => {
    const cleanPh = (c.phone || '').replace(/\D/g, '');
    if (cleanPh) seenRegistered.add(`ph:${cleanPh}`);
    if (c.email) seenRegistered.add(`em:${c.email.toLowerCase()}`);
  });
  const guestKeys = new Set<string>();
  activeOrders.forEach(o => {
    const cleanPh = (o.phone || '').replace(/\D/g, '');
    const cleanEm = (o.email || '').toLowerCase();
    if ((cleanPh && seenRegistered.has(`ph:${cleanPh}`)) || (cleanEm && seenRegistered.has(`em:${cleanEm}`))) {
      return;
    }
    const key = cleanPh ? `ph:${cleanPh}` : cleanEm ? `em:${cleanEm}` : `ord:${o.id}`;
    guestKeys.add(key);
  });

  const paymentSummary = {
    paidAmount: 0,
    paidCount: 0,
    pendingAmount: 0,
    pendingCount: 0,
    bkashTotal: 0,
    nagadTotal: 0,
    rocketTotal: 0,
    codTotal: 0,
  };

  nonCancelled.forEach(o => {
    const amt = safeNonNegativeNumber(o.totalAmount);
    if (o.paymentStatus === 'Paid') {
      paymentSummary.paidAmount += amt;
      paymentSummary.paidCount += 1;
    } else {
      paymentSummary.pendingAmount += amt;
      paymentSummary.pendingCount += 1;
    }
    if (o.paymentMethod === 'bkash') paymentSummary.bkashTotal += amt;
    else if (o.paymentMethod === 'nagad') paymentSummary.nagadTotal += amt;
    else if (o.paymentMethod === 'rocket') paymentSummary.rocketTotal += amt;
    else paymentSummary.codTotal += amt;
  });

  return {
    activeOrdersCount: activeOrders.length,
    todaysOrdersCount: todaysOrders.length,
    newPendingCount: activeOrders.filter(o => o.status === 'Pending').length,
    confirmedCount: activeOrders.filter(o => o.status === 'Confirmed').length,
    processingPackedCount: activeOrders.filter(o => o.status === 'Processing' || o.status === 'Packed').length,
    shippedCount: activeOrders.filter(o => o.status === 'Shipped' || o.status === 'Out for Delivery').length,
    deliveredCount: activeOrders.filter(o => o.status === 'Delivered').length,
    cancelledCount: activeOrders.filter(o => o.status === 'Cancelled').length,
    onHoldCount: activeOrders.filter(o => o.status === 'On Hold').length,
    todaysSales,
    totalSales,
    totalCustomersCount: registeredCustomers.length + guestKeys.size,
    registeredCustomersCount: registeredCustomers.length,
    guestCustomersCount: guestKeys.size,
    lowStockCount: products.filter(p => p.stock <= p.lowStockThreshold).length,
    outOfStockCount: products.filter(p => p.stock === 0).length,
    paymentSummary,
  };
}
