import { BundleOffer, CartItem, Coupon, DeliverySettings, Product } from '../types';
import { getAvailableStock } from './inventory';

export const DEFAULT_FREE_DELIVERY_THRESHOLD = 1500;

/**
 * Returns the active free-delivery threshold in BDT, or 0 when threshold-based
 * free delivery is explicitly turned off (`freeDeliveryEnabled === false`) or set to <= 0.
 * Compatible with legacy Firestore docs that omit `freeDeliveryEnabled`.
 */
export function getEffectiveFreeDeliveryThreshold(
  settings?: Partial<DeliverySettings> | null
): number {
  if (!settings) return 0;
  if (settings.freeDeliveryEnabled === false) return 0;
  const raw = Number(settings.freeDeliveryThreshold);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.round(raw);
}

export function isFreeDeliveryThresholdActive(
  settings?: Partial<DeliverySettings> | null
): boolean {
  return getEffectiveFreeDeliveryThreshold(settings) > 0;
}

export function normalizeVariant(value?: string | null): string {
  return (value || '').trim();
}

export function isBundleCartItem(item?: Partial<CartItem> | null): boolean {
  return Boolean(item && item.isBundle && item.bundleId);
}

export function getCartItemKey(
  productId: string,
  color?: string | null,
  size?: string | null,
  bundleId?: string | null
): string {
  const cleanBundleId = normalizeVariant(bundleId);
  if (cleanBundleId) {
    return `bundle__${cleanBundleId}`;
  }
  return `${productId}__${normalizeVariant(color)}__${normalizeVariant(size)}`;
}

export function isSameCartVariant(
  item: Pick<CartItem, 'product' | 'selectedColor' | 'selectedSize' | 'isBundle' | 'bundleId'>,
  productId: string,
  color?: string | null,
  size?: string | null,
  bundleId?: string | null
): boolean {
  const cleanTargetBundleId = normalizeVariant(bundleId);
  const cleanItemBundleId = item.isBundle ? normalizeVariant(item.bundleId) : '';
  if (cleanTargetBundleId || cleanItemBundleId) {
    return Boolean(cleanTargetBundleId && cleanItemBundleId && cleanTargetBundleId === cleanItemBundleId);
  }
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

export interface ResolvedCartItemPricing {
  product: Product;
  isBundle: boolean;
  bundle?: BundleOffer;
  bundleProducts: Product[];
  unitPrice: number;
  regularPrice: number;
  displayName: string;
  displayNameBn: string;
  existsInCatalog: boolean;
  isUnpublished: boolean;
  availableStock: number;
  outOfStockNames: string[];
  isStalePrice: boolean;
  missingBundleItems: string[];
}

/**
 * Resolves authoritative live pricing, availability, and stock for both regular products
 * and combo bundle cart items. Never blindly trusts client-supplied `item.unitPrice` when
 * live catalog / bundles are present.
 */
export function resolveCartItemPricing(
  item: CartItem,
  liveProducts: Product[],
  liveBundles: BundleOffer[] = [],
  hasAuthoritativeBundles = false
): ResolvedCartItemPricing {
  if (isBundleCartItem(item)) {
    const bundleId = normalizeVariant(item.bundleId);
    const liveBundle = liveBundles.find(b => b.id === bundleId);
    const fallbackIds = Array.isArray(item.bundleProductIds) && item.bundleProductIds.length > 0
      ? item.bundleProductIds
      : item.product?.id
      ? [item.product.id]
      : [];
    const targetIds = liveBundle && Array.isArray(liveBundle.productIds) && liveBundle.productIds.length > 0
      ? liveBundle.productIds
      : fallbackIds;

    // Count required quantity of each product ID per 1 bundle unit (handles duplicates safely)
    const countPerProduct = new Map<string, number>();
    for (const pid of targetIds) {
      countPerProduct.set(pid, (countPerProduct.get(pid) || 0) + 1);
    }

    const bundleProducts: Product[] = [];
    const missingBundleItems: string[] = [];
    const outOfStockNames: string[] = [];
    let anyUnpublished = false;
    let minAvailableBundles = Infinity;

    for (const [pid, requiredPerBundle] of countPerProduct.entries()) {
      const found = liveProducts.find(p => p.id === pid);
      if (!found) {
        if (liveProducts.length > 0) {
          missingBundleItems.push(pid);
          minAvailableBundles = 0;
        }
        continue;
      }
      bundleProducts.push(found);
      if (found.isPublished === false) {
        anyUnpublished = true;
      }
      const stock = getAvailableStock(found);
      const possibleBundles = Math.floor(stock / requiredPerBundle);
      if (possibleBundles <= 0) {
        outOfStockNames.push(found.nameBn || found.name);
      }
      minAvailableBundles = Math.min(minAvailableBundles, possibleBundles);
    }

    if (liveProducts.length === 0 && bundleProducts.length === 0) {
      minAvailableBundles = Infinity;
    }

    const primaryProduct = bundleProducts[0] || item.product;
    const regularFromProducts = targetIds.reduce((sum, pid) => {
      const p = liveProducts.find(prod => prod.id === pid);
      return sum + Math.max(0, Number(p?.price) || 0);
    }, 0);
    const liveRegularPrice =
      liveBundle && Number(liveBundle.regularPrice) > 0
        ? Math.max(0, Number(liveBundle.regularPrice))
        : regularFromProducts > 0
        ? regularFromProducts
        : Math.max(0, Number(item.bundleRegularPrice || item.product?.price) || 0);

    const hasLiveBundleList = hasAuthoritativeBundles || liveBundles.length > 0;
    const bundleExists = Boolean(liveBundle) || !hasLiveBundleList;
    const bundleActive = liveBundle ? liveBundle.isActive !== false : true;

    const liveBundlePrice =
      liveBundle && Number(liveBundle.bundlePrice) > 0
        ? Math.max(0, Math.round(Number(liveBundle.bundlePrice)))
        : typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice) && item.unitPrice > 0
        ? Math.max(0, Math.round(item.unitPrice))
        : regularFromProducts;

    const recordedPrice =
      typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
        ? Math.round(item.unitPrice)
        : Math.round(Number(item.product?.price) || 0);

    const displayName = (liveBundle?.title || item.bundleTitle || primaryProduct?.name || 'Bundle').trim();
    const displayNameBn = (liveBundle?.titleBn || item.bundleTitleBn || primaryProduct?.nameBn || displayName).trim();

    return {
      product: primaryProduct,
      isBundle: true,
      bundle: liveBundle,
      bundleProducts,
      unitPrice: liveBundlePrice,
      regularPrice: liveRegularPrice,
      displayName,
      displayNameBn,
      existsInCatalog: bundleExists && missingBundleItems.length === 0,
      isUnpublished: !bundleActive || anyUnpublished,
      availableStock: minAvailableBundles === Infinity ? 0 : Math.max(0, minAvailableBundles),
      outOfStockNames,
      isStalePrice: bundleExists && recordedPrice > 0 && recordedPrice !== Math.round(liveBundlePrice),
      missingBundleItems,
    };
  }

  // Regular standalone product
  const resolved = resolveLiveProduct(item, liveProducts);
  const liveProd = resolved.product;
  const unitPrice = Math.max(0, Number(liveProd.price) || 0);
  const recordedPrice = Math.round(Number(item.product?.price) || 0);
  const available = getAvailableStock(liveProd, item.selectedColor, item.selectedSize);

  return {
    product: liveProd,
    isBundle: false,
    bundleProducts: [liveProd],
    unitPrice,
    regularPrice: unitPrice,
    displayName: liveProd.name || liveProd.nameBn || 'Product',
    displayNameBn: liveProd.nameBn || liveProd.name || 'পণ্য',
    existsInCatalog: resolved.existsInCatalog,
    isUnpublished: resolved.isUnpublished,
    availableStock: available,
    outOfStockNames: available <= 0 ? [liveProd.nameBn || liveProd.name] : [],
    isStalePrice: resolved.existsInCatalog && recordedPrice !== Math.round(unitPrice),
    missingBundleItems: [],
  };
}

export interface ExpandedStockDemand {
  productId: string;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
  isBundleComponent: boolean;
}

/**
 * Expands cart/order items (including combo bundles) into per-product stock demand entries
 * so stock validation, atomic deduction, and optimistic local updates account for every
 * constituent product in a bundle.
 */
export function expandOrderItemsForStock(items: CartItem[]): ExpandedStockDemand[] {
  const expanded: ExpandedStockDemand[] = [];
  for (const item of items) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (qty <= 0) continue;

    if (isBundleCartItem(item) && Array.isArray(item.bundleProductIds) && item.bundleProductIds.length > 0) {
      for (const pid of item.bundleProductIds) {
        if (!pid) continue;
        expanded.push({
          productId: pid,
          quantity: qty,
          isBundleComponent: true,
        });
      }
    } else if (item.product?.id) {
      expanded.push({
        productId: item.product.id,
        quantity: qty,
        selectedColor: normalizeVariant(item.selectedColor) || undefined,
        selectedSize: normalizeVariant(item.selectedSize) || undefined,
        isBundleComponent: false,
      });
    }
  }
  return expanded;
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
 * Merges two cart arrays by (bundleId OR productId+color+size) without
 * dropping guest items or creating duplicate rows. Clamps quantities to live stock
 * when liveProducts are available.
 */
export function mergeCartItems(
  primary: CartItem[],
  secondary: CartItem[],
  liveProducts: Product[] = [],
  liveBundles: BundleOffer[] = []
): CartItem[] {
  const merged = new Map<string, CartItem>();

  const ingest = (list: CartItem[]) => {
    if (!Array.isArray(list)) return;
    for (const raw of list) {
      if (!raw || !raw.product || !raw.product.id) continue;
      const qty = Math.floor(Number(raw.quantity) || 0);
      if (qty <= 0) continue;

      const isBundle = isBundleCartItem(raw);
      const bundleId = isBundle ? normalizeVariant(raw.bundleId) : '';
      const color = isBundle ? '' : normalizeVariant(raw.selectedColor);
      const size = isBundle ? '' : normalizeVariant(raw.selectedSize);
      const key = getCartItemKey(raw.product.id, color, size, bundleId || undefined);

      const liveProd = liveProducts.find(p => p.id === raw.product.id) || raw.product;
      const available =
        liveProducts.length > 0
          ? isBundle
            ? resolveCartItemPricing(raw, liveProducts, liveBundles).availableStock
            : getAvailableStock(liveProd, color || undefined, size || undefined)
          : Infinity;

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
          ...raw,
          product: liveProd,
          quantity: clampedQty,
          selectedColor: color || undefined,
          selectedSize: size || undefined,
          ...(isBundle ? { isBundle: true, bundleId } : {}),
        });
      }
    }
  };

  ingest(primary);
  ingest(secondary);

  return Array.from(merged.values());
}

export interface ConfiguredDeliveryFees {
  chattogramFee: number | null;
  outsideChattogramFee: number | null;
  isConfigured: boolean;
}

/**
 * Extracts configured Chattogram and Outside Chattogram fees from authoritative settings
 * without inventing arbitrary hardcoded prices.
 */
export function resolveConfiguredDeliveryFees(
  settings?: Partial<DeliverySettings> | null
): ConfiguredDeliveryFees {
  const chattogramFee =
    typeof settings?.chattogramFee === 'number' &&
    Number.isFinite(settings.chattogramFee) &&
    settings.chattogramFee >= 0
      ? Math.round(settings.chattogramFee)
      : null;

  const rawOutside =
    typeof settings?.outsideChattogramFee === 'number' &&
    Number.isFinite(settings.outsideChattogramFee) &&
    settings.outsideChattogramFee >= 0
      ? settings.outsideChattogramFee
      : typeof settings?.outsideDhakaFee === 'number' &&
        Number.isFinite(settings.outsideDhakaFee) &&
        settings.outsideDhakaFee >= 0
      ? settings.outsideDhakaFee
      : null;

  const outsideChattogramFee = rawOutside !== null ? Math.round(rawOutside) : null;

  return {
    chattogramFee,
    outsideChattogramFee,
    isConfigured: chattogramFee !== null && outsideChattogramFee !== null,
  };
}

/**
 * Strictly derives delivery zone from the selected district:
 * - 'chattogram' for Chattogram district
 * - 'outside' for all other districts (including Dhaka)
 */
export function inferDeliveryZone(
  district?: string,
  _explicitOption?: 'inside' | 'outside' | 'chattogram'
): 'chattogram' | 'outside' {
  const raw = district || '';
  const lower = raw.toLowerCase();
  if (lower.includes('chattogram') || lower.includes('chittagong') || raw.includes('চট্টগ্রাম')) {
    return 'chattogram';
  }
  return 'outside';
}

export function calculateDeliveryFee(
  subtotal: number,
  district: string,
  _deliveryOption: 'inside' | 'outside' | 'chattogram' | undefined,
  settings?: Partial<DeliverySettings> | null,
  itemCount = 1
): number {
  if (itemCount <= 0) return 0;

  const threshold = getEffectiveFreeDeliveryThreshold(settings);
  if (threshold > 0 && subtotal >= threshold) {
    return 0;
  }

  const zone = inferDeliveryZone(district);
  const fees = resolveConfiguredDeliveryFees(settings);

  if (zone === 'chattogram') {
    if (settings?.chattogramFreeDeliveryOffer) {
      return 0;
    }
    return fees.chattogramFee ?? 0;
  }

  return fees.outsideChattogramFee ?? 0;
}

export interface CouponValidationItem {
  productId: string;
  category?: string;
  /** Optional constituent product IDs when validating a combo bundle (counted once at bundle price). */
  bundleProductIds?: string[];
  /** Optional constituent categories when validating a combo bundle (counted once at bundle price). */
  bundleCategories?: string[];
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
    const matchesProduct =
      hasProductScope &&
      (productSet.has(String(item.productId).trim()) ||
        (Array.isArray(item.bundleProductIds) &&
          item.bundleProductIds.some(pid => productSet.has(String(pid).trim()))));
    const matchesCategory =
      hasCategoryScope &&
      ((item.category && categorySet.has(item.category.trim().toLowerCase())) ||
        (Array.isArray(item.bundleCategories) &&
          item.bundleCategories.some(cat => Boolean(cat && categorySet.has(cat.trim().toLowerCase())))));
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

/**
 * Normalizes a Bangladeshi mobile number to 11 digits (e.g. +8801712345678 -> 01712345678)
 * and checks exact 11-digit BD mobile format.
 */
export function normalizeBangladeshiPhone(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidBangladeshiMobile(phone?: string): boolean {
  const normalized = normalizeBangladeshiPhone(phone);
  return /^01[3-9]\d{8}$/.test(normalized);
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
