import { CartItem, Coupon, DeliverySettings, Product } from '../types';
import { getAvailableStock } from './inventory';

export const DEFAULT_FREE_DELIVERY_THRESHOLD = 1500;

export function normalizeVariant(value?: string | null): string {
  return (value || '').trim();
}

export function getCartItemKey(productId: string, color?: string | null, size?: string | null): string {
  return `${productId}__${normalizeVariant(color)}__${normalizeVariant(size)}`;
}

export function isSameCartVariant(
  item: Pick<CartItem, 'product' | 'selectedColor' | 'selectedSize'>,
  productId: string,
  color?: string | null,
  size?: string | null
): boolean {
  return (
    item.product.id === productId &&
    normalizeVariant(item.selectedColor) === normalizeVariant(color) &&
    normalizeVariant(item.selectedSize) === normalizeVariant(size)
  );
}

export function resolveLiveProduct(item: CartItem, liveProducts: Product[]): {
  product: Product;
  existsInCatalog: boolean;
  isUnpublished: boolean;
} {
  const found = liveProducts.find(p => p.id === item.product.id);
  if (!found) {
    return {
      product: item.product,
      existsInCatalog: liveProducts.length === 0,
      isUnpublished: false,
    };
  }
  return {
    product: found,
    existsInCatalog: true,
    isUnpublished: found.isPublished === false,
  };
}

export function getPreferredProductImage(product: Product): string {
  const primaryMeta =
    product.productImages?.find(m => m.isPrimary) || product.productImages?.[0];
  return (
    (primaryMeta?.thumbnailUrl || '').trim() ||
    (primaryMeta?.imageUrl || '').trim() ||
    (product.images?.[0] || '').trim()
  );
}

/**
 * Merges two cart arrays by (productId, normalizedColor, normalizedSize) without
 * dropping guest items or creating duplicate rows. Clamps quantities to live stock
 * when liveProducts are available.
 */
export function mergeCartItems(
  primary: CartItem[],
  secondary: CartItem[],
  liveProducts: Product[] = []
): CartItem[] {
  const merged = new Map<string, CartItem>();

  const ingest = (list: CartItem[]) => {
    if (!Array.isArray(list)) return;
    for (const raw of list) {
      if (!raw || !raw.product || !raw.product.id) continue;
      const qty = Math.floor(Number(raw.quantity) || 0);
      if (qty <= 0) continue;

      const color = normalizeVariant(raw.selectedColor);
      const size = normalizeVariant(raw.selectedSize);
      const key = getCartItemKey(raw.product.id, color, size);
      const liveProd = liveProducts.find(p => p.id === raw.product.id) || raw.product;
      const available =
        liveProducts.length > 0 ? getAvailableStock(liveProd, color || undefined, size || undefined) : Infinity;

      const existing = merged.get(key);
      if (existing) {
        const combinedQty = existing.quantity + qty;
        const clampedQty = available === Infinity ? combinedQty : Math.min(combinedQty, Math.max(available, 0));
        merged.set(key, {
          ...existing,
          product: liveProd,
          quantity: clampedQty > 0 ? clampedQty : existing.quantity,
          selectedColor: color || undefined,
          selectedSize: size || undefined,
        });
      } else {
        const clampedQty = available === Infinity ? qty : available > 0 ? Math.min(qty, available) : qty;
        merged.set(key, {
          product: liveProd,
          quantity: clampedQty,
          selectedColor: color || undefined,
          selectedSize: size || undefined,
        });
      }
    }
  };

  ingest(primary);
  ingest(secondary);

  return Array.from(merged.values());
}

export function inferDeliveryZone(
  district?: string,
  explicitOption?: 'inside' | 'outside' | 'chattogram'
): 'inside' | 'outside' | 'chattogram' {
  if (explicitOption === 'chattogram' || explicitOption === 'inside' || explicitOption === 'outside') {
    return explicitOption;
  }
  const raw = district || '';
  const lower = raw.toLowerCase();
  if (lower.includes('chattogram') || lower.includes('chittagong') || raw.includes('চট্টগ্রাম')) {
    return 'chattogram';
  }
  if (lower.includes('dhaka') || raw.includes('ঢাকা')) {
    return 'inside';
  }
  return 'outside';
}

export function calculateDeliveryFee(
  subtotal: number,
  district: string,
  deliveryOption: 'inside' | 'outside' | 'chattogram' | undefined,
  settings?: Partial<DeliverySettings> | null,
  itemCount = 1
): number {
  if (itemCount <= 0) return 0;

  const freeThreshold =
    typeof settings?.freeDeliveryThreshold === 'number' && settings.freeDeliveryThreshold > 0
      ? settings.freeDeliveryThreshold
      : DEFAULT_FREE_DELIVERY_THRESHOLD;

  if (subtotal >= freeThreshold) {
    return 0;
  }

  const zone = inferDeliveryZone(district, deliveryOption);
  if (zone === 'chattogram') {
    return settings?.chattogramFreeDeliveryOffer
      ? 0
      : typeof settings?.chattogramFee === 'number'
      ? Math.max(0, settings.chattogramFee)
      : 80;
  }
  if (zone === 'inside') {
    return settings?.dhakaFreeDeliveryOffer
      ? 0
      : typeof settings?.insideDhakaFee === 'number'
      ? Math.max(0, settings.insideDhakaFee)
      : 60;
  }
  return typeof settings?.outsideDhakaFee === 'number'
    ? Math.max(0, settings.outsideDhakaFee)
    : 120;
}

export interface CouponValidationItem {
  productId: string;
  category?: string;
  price: number;
  quantity: number;
}

export interface CouponValidationResult {
  valid: boolean;
  discount: number;
  eligibleSubtotal: number;
  message: string;
  messageEn: string;
  errorCode?:
    | 'INVALID_CODE'
    | 'INACTIVE'
    | 'NOT_STARTED'
    | 'EXPIRED'
    | 'USAGE_LIMIT'
    | 'PER_CUSTOMER_LIMIT'
    | 'MIN_PURCHASE'
    | 'NOT_APPLICABLE'
    | 'EMPTY_CART';
}

export function normalizeCouponCode(code?: string): string {
  return (code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function isCouponStarted(coupon?: Coupon | null): boolean {
  if (!coupon?.startDate) return true;
  const trimmed = coupon.startDate.trim();
  if (!trimmed) return true;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    parsed.setHours(0, 0, 0, 0);
  }
  return parsed.getTime() <= Date.now();
}

export function isCouponExpired(coupon?: Coupon | null): boolean {
  if (!coupon?.expiryDate) return false;
  const trimmed = coupon.expiryDate.trim();
  if (!trimmed) return false;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return false;
  // Treat date-only expiry strings as valid through end of that day
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    parsed.setHours(23, 59, 59, 999);
  }
  return parsed.getTime() < Date.now();
}

export function computeCouponEligibleSubtotal(
  subtotal: number,
  coupon?: Coupon | null,
  items?: CouponValidationItem[]
): number {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  if (!coupon) return safeSubtotal;

  const hasProductScope =
    Array.isArray(coupon.applicableProductIds) && coupon.applicableProductIds.length > 0;
  const hasCategoryScope =
    Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0;

  if (!hasProductScope && !hasCategoryScope) {
    return safeSubtotal;
  }

  if (!items || items.length === 0) {
    return safeSubtotal;
  }

  const productSet = new Set(
    (coupon.applicableProductIds || []).map(id => String(id).trim()).filter(Boolean)
  );
  const categorySet = new Set(
    (coupon.applicableCategories || []).map(c => String(c).trim().toLowerCase()).filter(Boolean)
  );

  return items.reduce((sum, item) => {
    const matchesProduct = hasProductScope && productSet.has(String(item.productId).trim());
    const matchesCategory =
      hasCategoryScope &&
      Boolean(item.category && categorySet.has(item.category.trim().toLowerCase()));
    if (matchesProduct || matchesCategory) {
      return sum + Math.max(0, Number(item.price) || 0) * Math.max(0, Number(item.quantity) || 0);
    }
    return sum;
  }, 0);
}

export function validateCoupon(
  coupon: Coupon | null | undefined,
  subtotal: number,
  options?: {
    items?: CouponValidationItem[];
    customerKey?: string;
  }
): CouponValidationResult {
  if (!coupon || !coupon.code) {
    return {
      valid: false,
      discount: 0,
      eligibleSubtotal: 0,
      errorCode: 'INVALID_CODE',
      message: 'দুঃখিত, এই কুপন কোডটি সঠিক নয়।',
      messageEn: 'Sorry, this coupon code is invalid.',
    };
  }

  if (!coupon.active) {
    return {
      valid: false,
      discount: 0,
      eligibleSubtotal: 0,
      errorCode: 'INACTIVE',
      message: 'এই কুপন কোডটি বর্তমানে বন্ধ রয়েছে।',
      messageEn: 'This coupon code is currently inactive.',
    };
  }

  if (!isCouponStarted(coupon)) {
    return {
      valid: false,
      discount: 0,
      eligibleSubtotal: 0,
      errorCode: 'NOT_STARTED',
      message: `এই কুপন কোডটি ${coupon.startDate} তারিখ থেকে কার্যকর হবে।`,
      messageEn: `This coupon will be valid starting ${coupon.startDate}.`,
    };
  }

  if (isCouponExpired(coupon)) {
    return {
      valid: false,
      discount: 0,
      eligibleSubtotal: 0,
      errorCode: 'EXPIRED',
      message: 'দুঃখিত, এই কুপন কোডটির মেয়াদ শেষ হয়ে গেছে।',
      messageEn: 'Sorry, this coupon code has expired.',
    };
  }

  const usageLimit = Number(coupon.usageLimit) || 0;
  const usageCount = Number(coupon.usageCount) || 0;
  if (usageLimit > 0 && usageCount >= usageLimit) {
    return {
      valid: false,
      discount: 0,
      eligibleSubtotal: 0,
      errorCode: 'USAGE_LIMIT',
      message: 'দুঃখিত, এই কুপন কোডটির সর্বোচ্চ ব্যবহার সীমা শেষ হয়ে গেছে।',
      messageEn: 'This coupon has reached its maximum usage limit.',
    };
  }

  const perCustomerLimit = Number(coupon.perCustomerUsageLimit) || 0;
  const customerKey = options?.customerKey?.trim();
  if (perCustomerLimit > 0 && customerKey && coupon.customerUsage) {
    const usedByCustomer = Number(coupon.customerUsage[customerKey]) || 0;
    if (usedByCustomer >= perCustomerLimit) {
      return {
        valid: false,
        discount: 0,
        eligibleSubtotal: 0,
        errorCode: 'PER_CUSTOMER_LIMIT',
        message: 'আপনি ইতিমধ্যে এই কুপন কোডটি সর্বোচ্চ সংখ্যকবার ব্যবহার করেছেন।',
        messageEn: 'You have already reached the usage limit for this coupon.',
      };
    }
  }

  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  if (safeSubtotal <= 0) {
    return {
      valid: false,
      discount: 0,
      eligibleSubtotal: 0,
      errorCode: 'EMPTY_CART',
      message: 'কুপন ব্যবহারের আগে ব্যাগে পণ্য যোগ করুন।',
      messageEn: 'Add items to your bag before applying a coupon.',
    };
  }

  const eligibleSubtotal = computeCouponEligibleSubtotal(safeSubtotal, coupon, options?.items);
  const hasScope =
    (Array.isArray(coupon.applicableProductIds) && coupon.applicableProductIds.length > 0) ||
    (Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0);
  if (hasScope && eligibleSubtotal <= 0) {
    return {
      valid: false,
      discount: 0,
      eligibleSubtotal: 0,
      errorCode: 'NOT_APPLICABLE',
      message: 'এই কুপন কোডটি আপনার ব্যাগের নির্বাচিত পণ্যের জন্য প্রযোজ্য নয়।',
      messageEn: 'This coupon is not applicable to the items in your bag.',
    };
  }

  const minPurchase = Math.max(0, Number(coupon.minPurchase) || 0);
  if (safeSubtotal < minPurchase) {
    return {
      valid: false,
      discount: 0,
      eligibleSubtotal,
      errorCode: 'MIN_PURCHASE',
      message: `এই কুপনটি ব্যবহারের জন্য ন্যূনতম ৳${minPurchase.toLocaleString('en-US')} টাকার কেনাকাটা করতে হবে।`,
      messageEn: `Minimum order of ৳${minPurchase.toLocaleString('en-US')} is required for this coupon.`,
    };
  }

  const value = Math.max(0, Number(coupon.discountValue) || 0);
  let rawDiscount =
    coupon.discountType === 'percentage'
      ? Math.round((eligibleSubtotal * Math.min(value, 100)) / 100)
      : Math.round(value);

  const maxDiscount = Number(coupon.maxDiscount) || 0;
  if (coupon.discountType === 'percentage' && maxDiscount > 0 && rawDiscount > maxDiscount) {
    rawDiscount = Math.round(maxDiscount);
  }

  const discount = Math.max(0, Math.min(eligibleSubtotal, rawDiscount));

  return {
    valid: discount > 0,
    discount,
    eligibleSubtotal,
    message:
      discount > 0
        ? `অভিনন্দন! কুপন প্রয়োগ হয়েছে — ৳${discount.toLocaleString('en-US')} ছাড়।`
        : 'এই কুপনে কোনো ছাড় প্রযোজ্য হয়নি।',
    messageEn:
      discount > 0
        ? `Coupon applied! You saved ৳${discount.toLocaleString('en-US')}.`
        : 'No discount applies for this coupon.',
  };
}

export function calculateCouponDiscount(
  subtotal: number,
  coupon?: Coupon | null,
  items?: CouponValidationItem[]
): number {
  const res = validateCoupon(coupon, subtotal, { items });
  return res.valid ? res.discount : 0;
}

export function sanitizePhoneForDialer(phone?: string): string {
  if (!phone) return '';
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned;
}

export function isValidCustomerPhone(phone?: string): boolean {
  const cleaned = sanitizePhoneForDialer(phone);
  const digitsOnly = cleaned.replace(/\D/g, '');
  return digitsOnly.length >= 10 && digitsOnly.length <= 15;
}

export function buildWhatsAppUrl(phone?: string, message?: string): string | null {
  if (!isValidCustomerPhone(phone)) return null;
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('01') && digits.length === 11) {
    digits = `88${digits}`;
  } else if (digits.startsWith('0') && digits.length === 10) {
    digits = `88${digits}`;
  }
  const encodedMsg = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${encodedMsg}`;
}

export function generateSafeOrderId(now = new Date()): string {
  const year = now.getFullYear();
  const timeSuffix = String(Date.now()).slice(-6);
  let randPart = '';
  try {
    if (typeof globalThis.crypto?.getRandomValues === 'function') {
      const bytes = new Uint8Array(3);
      globalThis.crypto.getRandomValues(bytes);
      randPart = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    }
  } catch {}
  if (!randPart) {
    randPart = Math.floor(0x100000 + Math.random() * 0xefffff)
      .toString(16)
      .toUpperCase();
  }
  return `JPS-${year}-${timeSuffix}${randPart}`;
}
