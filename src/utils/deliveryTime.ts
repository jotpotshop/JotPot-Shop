import type { DeliverySettings } from '../types';
import {
  DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN,
  DEFAULT_CHATTOGRAM_DELIVERY_DAYS_EN,
  DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN,
  DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_EN,
} from '../data/adminSettings';

export const DELIVERY_LABEL_INSIDE_BN = 'চট্টগ্রাম শহরের ভিতরে';
export const DELIVERY_LABEL_OUTSIDE_BN = 'চট্টগ্রামের বাইরে';
export const DELIVERY_LABEL_INSIDE_EN = 'Inside Chattogram';
export const DELIVERY_LABEL_OUTSIDE_EN = 'Outside Chattogram';

export interface StandardizedDeliveryTimes {
  inside: string;
  outside: string;
  insideLabeled: string;
  outsideLabeled: string;
  summaryLine: string;
}

const LEGACY_DHAKA_PATTERN = /dhaka|ঢাকা/i;
const HAS_BANGLA_SCRIPT = /[\u0980-\u09FF]/;

/**
 * Replaces obsolete Dhaka-based delivery wording in informational/ETA text only.
 * NEVER call this on customer order addresses or historical order records.
 */
export function replaceLegacyDhakaDeliveryText(raw: string, language: 'bn' | 'en'): string {
  const input = String(raw || '').trim();
  if (!input) return '';

  let next = input;

  if (language === 'bn') {
    next = next
      .replace(/inside\s+dhaka\s*:?\s*24\s*[-–]\s*48\s*(?:hours?|hrs?|h)/gi, `${DELIVERY_LABEL_INSIDE_BN}: ${DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN}`)
      .replace(/outside\s+dhaka\s*:?\s*3\s*[-–]\s*5\s*days?/gi, `${DELIVERY_LABEL_OUTSIDE_BN}: ${DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN}`)
      .replace(/ঢাকা(?:র|\s+শহরের)?\s*(?:ভিতরে|ভেতরে)/g, DELIVERY_LABEL_INSIDE_BN)
      .replace(/ঢাকার\s*বাইরে/g, DELIVERY_LABEL_OUTSIDE_BN)
      .replace(/inside\s+dhaka/gi, DELIVERY_LABEL_INSIDE_BN)
      .replace(/outside\s+dhaka/gi, DELIVERY_LABEL_OUTSIDE_BN)
      .replace(/inside\s+chattogram/gi, DELIVERY_LABEL_INSIDE_BN)
      .replace(/outside\s+chattogram/gi, DELIVERY_LABEL_OUTSIDE_BN)
      .replace(/24\s*[-–]\s*48\s*(?:hours?|hrs?|h)/gi, DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN)
      .replace(/3\s*[-–]\s*5\s*days?/gi, DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN);
  } else {
    next = next
      .replace(/inside\s+dhaka\s*:?\s*(?:২৪|24)\s*[-–]\s*(?:৪৮|48)\s*(?:ঘণ্টা|ঘন্টা|hours?|hrs?|h)/gi, `${DELIVERY_LABEL_INSIDE_EN}: ${DEFAULT_CHATTOGRAM_DELIVERY_DAYS_EN}`)
      .replace(/outside\s+dhaka\s*:?\s*(?:৩|3)\s*[-–]\s*(?:৫|5)\s*(?:দিন|days?)/gi, `${DELIVERY_LABEL_OUTSIDE_EN}: ${DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_EN}`)
      .replace(/ঢাকা(?:র|\s+শহরের)?\s*(?:ভিতরে|ভেতরে)\s*:?\s*(?:২৪|24)\s*[-–]\s*(?:৪৮|48)\s*(?:ঘণ্টা|ঘন্টা|hours?|hrs?|h)/gi, `${DELIVERY_LABEL_INSIDE_EN}: ${DEFAULT_CHATTOGRAM_DELIVERY_DAYS_EN}`)
      .replace(/ঢাকার\s*বাইরে\s*:?\s*(?:৩|3)\s*[-–]\s*(?:৫|5)\s*(?:দিন|days?)/gi, `${DELIVERY_LABEL_OUTSIDE_EN}: ${DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_EN}`)
      .replace(/চট্টগ্রাম(?:ের|\s+শহরের)?\s*(?:ভিতরে|ভেতরে)/g, DELIVERY_LABEL_INSIDE_EN)
      .replace(/চট্টগ্রামের\s*বাইরে/g, DELIVERY_LABEL_OUTSIDE_EN)
      .replace(/ঢাকা(?:র|\s+শহরের)?\s*(?:ভিতরে|ভেতরে)/g, DELIVERY_LABEL_INSIDE_EN)
      .replace(/ঢাকার\s*বাইরে/g, DELIVERY_LABEL_OUTSIDE_EN)
      .replace(/inside\s+dhaka/gi, DELIVERY_LABEL_INSIDE_EN)
      .replace(/outside\s+dhaka/gi, DELIVERY_LABEL_OUTSIDE_EN)
      .replace(/(?:২৪|24)\s*[-–]\s*(?:৪৮|48)\s*(?:ঘণ্টা|ঘন্টা|hours?|hrs?|h)/gi, DEFAULT_CHATTOGRAM_DELIVERY_DAYS_EN)
      .replace(/(?:৩|3)\s*[-–]\s*(?:৫|5)\s*(?:দিন|days?)/gi, DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_EN);
  }

  return next;
}

function cleanZoneDuration(
  raw: string | undefined,
  language: 'bn' | 'en',
  fallbackBn: string,
  fallbackEn: string
): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || LEGACY_DHAKA_PATTERN.test(trimmed)) {
    return language === 'bn' ? fallbackBn : fallbackEn;
  }

  const normalized = replaceLegacyDhakaDeliveryText(trimmed, language);

  if (language === 'en') {
    // Avoid leaking Bangla script on English views
    if (HAS_BANGLA_SCRIPT.test(normalized)) {
      return fallbackEn;
    }
    return normalized;
  }

  return normalized;
}

/**
 * Single source of truth for storefront delivery time copy across Homepage,
 * Product Details, Checkout, Order Confirmation, Order Tracking, Help Page, and Footer.
 */
export function getDeliveryTimeValues(
  deliverySettings: Partial<DeliverySettings> | null | undefined,
  language: 'bn' | 'en'
): StandardizedDeliveryTimes {
  const rawInside = deliverySettings?.chattogramDays;
  const rawOutside = deliverySettings?.outsideChattogramDays || deliverySettings?.outsideDhakaDays;

  const inside = cleanZoneDuration(
    rawInside,
    language,
    DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN,
    DEFAULT_CHATTOGRAM_DELIVERY_DAYS_EN
  );
  const outside = cleanZoneDuration(
    rawOutside,
    language,
    DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN,
    DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_EN
  );

  const insideLabel = language === 'bn' ? DELIVERY_LABEL_INSIDE_BN : DELIVERY_LABEL_INSIDE_EN;
  const outsideLabel = language === 'bn' ? DELIVERY_LABEL_OUTSIDE_BN : DELIVERY_LABEL_OUTSIDE_EN;

  const insideLabeled = `${insideLabel}: ${inside}`;
  const outsideLabeled = `${outsideLabel}: ${outside}`;

  return {
    inside,
    outside,
    insideLabeled,
    outsideLabeled,
    summaryLine: `${insideLabeled} · ${outsideLabeled}`,
  };
}

/**
 * Returns the standardized delivery ETA for a specific delivery zone.
 */
export function formatDeliveryEtaForZone(
  zone: 'chattogram' | 'outside',
  deliverySettings: Partial<DeliverySettings> | null | undefined,
  language: 'bn' | 'en'
): string {
  const values = getDeliveryTimeValues(deliverySettings, language);
  return zone === 'chattogram' ? values.inside : values.outside;
}

/**
 * Normalizes product-level delivery copy for display on Product Details, Quick View,
 * Smart Search, and Product Comparison so legacy Dhaka wording is never shown.
 */
export function normalizeProductDeliveryText(
  rawText: string | undefined | null,
  deliverySettings: Partial<DeliverySettings> | null | undefined,
  language: 'bn' | 'en'
): string {
  const standard = getDeliveryTimeValues(deliverySettings, language).summaryLine;
  const trimmed = typeof rawText === 'string' ? rawText.trim() : '';

  if (!trimmed) {
    return standard;
  }

  const sanitized = replaceLegacyDhakaDeliveryText(trimmed, language);

  // If legacy text still contains Dhaka after replacement or lacks clear zone context in English
  if (LEGACY_DHAKA_PATTERN.test(sanitized)) {
    return standard;
  }

  if (language === 'en' && HAS_BANGLA_SCRIPT.test(sanitized)) {
    return standard;
  }

  return sanitized;
}
