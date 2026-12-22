import { Category, Language, Product } from '../types';

/**
 * Returns the product title in the active language, falling back strictly
 * to the other real language field without inventing placeholder text.
 */
export function getLocalizedProductName(
  product: Pick<Product, 'name' | 'nameBn'> | null | undefined,
  language: Language
): string {
  if (!product) return '';
  const bn = (product.nameBn || '').trim();
  const en = (product.name || '').trim();
  if (language === 'bn') return bn || en;
  return en || bn;
}

/**
 * Returns the product description in the active language, falling back strictly
 * to the other real language field without fabricating copy.
 */
export function getLocalizedProductDescription(
  product: Pick<Product, 'description' | 'descriptionBn'> | null | undefined,
  language: Language
): string {
  if (!product) return '';
  const bn = (product.descriptionBn || '').trim();
  const en = (product.description || '').trim();
  if (language === 'bn') return bn || en;
  return en || bn;
}

/**
 * Returns the category label in the active language, falling back cleanly
 * to the other real field if one language is blank.
 */
export function getLocalizedCategoryName(
  category: Pick<Category, 'name' | 'nameBn'> | null | undefined,
  language: Language
): string {
  if (!category) return '';
  const bn = (category.nameBn || '').trim();
  const en = (category.name || '').trim();
  if (language === 'bn') return bn || en;
  return en || bn;
}

export interface DiscountInfo {
  hasDiscount: boolean;
  currentPrice: number;
  originalPrice: number | null;
  saveAmount: number;
  discountPercent: number;
}

/**
 * Computes honest discount figures from real product prices.
 * Never fabricates an original price or negative savings.
 */
export function computeDiscountInfo(
  price: number,
  oldPrice?: number | null,
  storedPercent?: number | null
): DiscountInfo {
  const safePrice = Number.isFinite(Number(price)) ? Math.max(0, Number(price)) : 0;
  const safeOld =
    oldPrice !== undefined && oldPrice !== null && Number.isFinite(Number(oldPrice))
      ? Math.max(0, Number(oldPrice))
      : 0;

  if (safeOld > safePrice && safePrice > 0) {
    const saveAmount = Math.round(safeOld - safePrice);
    const pct = Math.max(1, Math.round(((safeOld - safePrice) / safeOld) * 100));
    return {
      hasDiscount: true,
      currentPrice: safePrice,
      originalPrice: safeOld,
      saveAmount,
      discountPercent: pct,
    };
  }

  const safeStoredPct =
    storedPercent !== undefined && storedPercent !== null && Number.isFinite(Number(storedPercent))
      ? Math.max(0, Math.round(Number(storedPercent)))
      : 0;

  return {
    hasDiscount: safeStoredPct > 0,
    currentPrice: safePrice,
    originalPrice: null,
    saveAmount: 0,
    discountPercent: safeStoredPct,
  };
}

/**
 * Converts ASCII digits to Bangla numerals when rendering Bangla UI copy.
 */
export function toLocalizedDigits(value: number | string, language: Language): string {
  const text = String(value);
  if (language !== 'bn') return text;
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return text.replace(/[0-9]/g, digit => banglaDigits[Number(digit)]);
}
