/**
 * Server-side Private Coupon Validation API Handler
 * Route: POST /api/coupons/validate
 *
 * Security & Privacy Invariants:
 * - NEVER lists or returns all coupon codes from Firestore.
 * - Looks up strictly ONE exact normalized code at `/coupons/{CODE}`.
 * - Enforces sliding-window per-IP rate limiting to deter brute-force code guessing.
 * - Restricts CORS to same-origin or configured ALLOWED_ORIGINS (no wildcard '*').
 * - Computes authoritative discount server-side using shared coupon rules.
 */

import { Coupon } from '../types';
import {
  CouponValidationItem,
  normalizeCouponCode,
  validateCoupon,
} from '../utils/cart';

export interface CouponHandlerEnv {
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
  ALLOWED_ORIGINS?: string;
  [key: string]: any;
}

export interface CouponValidateRequestBody {
  code?: string;
  subtotal?: number;
  items?: CouponValidationItem[];
  customerKey?: string;
}

const DEFAULT_PROJECT_ID = 'jotpotshop';
const DEFAULT_DATABASE_ID = 'ai-studio-jotpotshop-389ae0a3-7bb3-43e0-a886-7d4d77268b7f';
const DEFAULT_ALLOWED_ORIGINS = [
  'https://jotpotshop.com',
  'https://www.jotpotshop.com',
];

// Simple sliding-window rate limiter per client IP (20 requests / 60s)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const ipRequestLog = new Map<string, number[]>();

function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'local-client';
}

export function isRateLimited(
  bucketKey: string,
  maxRequests = RATE_LIMIT_MAX_REQUESTS,
  windowMs = RATE_LIMIT_WINDOW_MS
): boolean {
  const now = Date.now();
  const timestamps = (ipRequestLog.get(bucketKey) || []).filter(t => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    ipRequestLog.set(bucketKey, timestamps);
    return true;
  }
  timestamps.push(now);
  ipRequestLog.set(bucketKey, timestamps);
  // Periodic memory guard
  if (ipRequestLog.size > 2000) {
    for (const [k, list] of ipRequestLog.entries()) {
      const fresh = list.filter(t => now - t < windowMs);
      if (fresh.length === 0) ipRequestLog.delete(k);
      else ipRequestLog.set(k, fresh);
    }
  }
  return false;
}

export function buildStrictCorsHeaders(
  request: Request,
  env: { ALLOWED_ORIGINS?: string } = {}
): Record<string, string> {
  const requestUrl = new URL(request.url);
  const origin = request.headers.get('Origin');
  const isLocalHost =
    requestUrl.hostname === 'localhost' || requestUrl.hostname === '127.0.0.1';

  const rawConfigured = (
    env.ALLOWED_ORIGINS ||
    (typeof process !== 'undefined' ? process.env?.ALLOWED_ORIGINS : '') ||
    ''
  ).trim();
  const configured = (rawConfigured ? rawConfigured.split(',') : DEFAULT_ALLOWED_ORIGINS)
    .map(s => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  let allowedOrigin: string | null = null;
  if (origin) {
    if (origin === requestUrl.origin) allowedOrigin = origin;
    else if (configured.includes(origin)) allowedOrigin = origin;
    else if (
      isLocalHost &&
      (origin === 'http://localhost:3000' || origin === 'http://127.0.0.1:3000')
    ) {
      allowedOrigin = origin;
    }
  }

  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }
  return headers;
}

function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map((v: any) => decodeFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreCouponDoc(docJson: any): Coupon | null {
  const fields = docJson?.fields;
  if (!fields || typeof fields !== 'object') return null;

  const raw: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    raw[k] = decodeFirestoreValue(v);
  }

  const code = normalizeCouponCode(raw.code);
  if (!code) return null;

  return {
    code,
    discountType: raw.discountType === 'percentage' ? 'percentage' : 'fixed',
    discountValue: Math.max(0, Number(raw.discountValue) || 0),
    minPurchase: Math.max(0, Number(raw.minPurchase) || 0),
    maxDiscount: raw.maxDiscount !== undefined ? Math.max(0, Number(raw.maxDiscount) || 0) : undefined,
    startDate: typeof raw.startDate === 'string' ? raw.startDate : undefined,
    expiryDate: typeof raw.expiryDate === 'string' ? raw.expiryDate : '',
    usageLimit: raw.usageLimit !== undefined ? Math.max(0, Number(raw.usageLimit) || 0) : undefined,
    perCustomerUsageLimit:
      raw.perCustomerUsageLimit !== undefined
        ? Math.max(0, Number(raw.perCustomerUsageLimit) || 0)
        : undefined,
    usageCount: raw.usageCount !== undefined ? Math.max(0, Number(raw.usageCount) || 0) : 0,
    customerUsage:
      raw.customerUsage && typeof raw.customerUsage === 'object' ? raw.customerUsage : undefined,
    applicableProductIds: Array.isArray(raw.applicableProductIds)
      ? raw.applicableProductIds.map((x: any) => String(x))
      : undefined,
    applicableCategories: Array.isArray(raw.applicableCategories)
      ? raw.applicableCategories.map((x: any) => String(x))
      : undefined,
    description: typeof raw.description === 'string' ? raw.description : '',
    descriptionBn: typeof raw.descriptionBn === 'string' ? raw.descriptionBn : '',
    active: Boolean(raw.active),
  };
}

export async function fetchExactCouponFromFirestoreRest(
  rawCode: string,
  env: CouponHandlerEnv = {}
): Promise<Coupon | null> {
  const code = normalizeCouponCode(rawCode);
  if (!code || code.length < 3 || code.length > 40) return null;

  const projectId = (
    env.FIREBASE_PROJECT_ID ||
    (typeof process !== 'undefined' ? process.env?.FIREBASE_PROJECT_ID : '') ||
    DEFAULT_PROJECT_ID
  ).trim();
  const databaseId = (
    env.FIREBASE_DATABASE_ID ||
    (typeof process !== 'undefined' ? process.env?.FIREBASE_DATABASE_ID : '') ||
    DEFAULT_DATABASE_ID
  ).trim();

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/coupons/${encodeURIComponent(code)}`;

  const res = await fetch(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Coupon lookup unavailable (${res.status})`);
  }

  const json = await res.json();
  return decodeFirestoreCouponDoc(json);
}

export async function validateCouponServerSide(
  input: {
    code: string;
    subtotal: number;
    items?: CouponValidationItem[];
    customerKey?: string;
  },
  env: CouponHandlerEnv = {}
) {
  const code = normalizeCouponCode(input.code);
  if (!code) {
    return {
      valid: false,
      discount: 0,
      message: 'অনুগ্রহ করে একটি সঠিক কুপন কোড লিখুন।',
      messageEn: 'Please enter a valid coupon code.',
      errorCode: 'INVALID_CODE' as const,
      coupon: null as Coupon | null,
    };
  }

  const coupon = await fetchExactCouponFromFirestoreRest(code, env);
  const result = validateCoupon(coupon, input.subtotal, {
    items: input.items,
    customerKey: input.customerKey,
  });

  if (!result.valid || !coupon) {
    return {
      ...result,
      coupon: null as Coupon | null,
    };
  }

  // Return strictly safe fields for the single validated coupon ONLY (never leak customerUsage map)
  const safeCoupon: Coupon = {
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    minPurchase: coupon.minPurchase,
    maxDiscount: coupon.maxDiscount,
    startDate: coupon.startDate,
    expiryDate: coupon.expiryDate,
    applicableProductIds: coupon.applicableProductIds,
    applicableCategories: coupon.applicableCategories,
    description: coupon.description,
    descriptionBn: coupon.descriptionBn,
    active: coupon.active,
  };

  return {
    ...result,
    coupon: safeCoupon,
  };
}

export async function handleCouponRequest(
  request: Request,
  env: CouponHandlerEnv = {}
): Promise<Response> {
  const corsHeaders = buildStrictCorsHeaders(request, env);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ valid: false, message: 'Method not allowed' }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  const clientIp = getClientIp(request);
  if (isRateLimited(`coupon:${clientIp}`, 20, 60_000)) {
    return new Response(
      JSON.stringify({
        valid: false,
        discount: 0,
        message: 'অনেকবার চেষ্টা করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর আবার চেষ্টা করুন।',
        messageEn: 'Too many attempts. Please wait a minute and try again.',
      }),
      { status: 429, headers: corsHeaders }
    );
  }

  let body: CouponValidateRequestBody;
  try {
    body = (await request.json()) as CouponValidateRequestBody;
  } catch {
    return new Response(
      JSON.stringify({
        valid: false,
        discount: 0,
        message: 'অবৈধ অনুরোধ ফরম্যাট।',
        messageEn: 'Invalid JSON request.',
      }),
      { status: 400, headers: corsHeaders }
    );
  }

  const rawCode = String(body.code || '').trim().slice(0, 48);
  const subtotal = Math.max(0, Number(body.subtotal) || 0);
  const items = Array.isArray(body.items)
    ? body.items.slice(0, 50).map(item => ({
        productId: String(item.productId || '').slice(0, 128),
        category: item.category ? String(item.category).slice(0, 128) : undefined,
        price: Math.max(0, Number(item.price) || 0),
        quantity: Math.max(0, Math.min(999, Number(item.quantity) || 0)),
      }))
    : undefined;
  const customerKey = body.customerKey ? String(body.customerKey).trim().slice(0, 128) : undefined;

  try {
    const result = await validateCouponServerSide(
      { code: rawCode, subtotal, items, customerKey },
      env
    );
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: corsHeaders,
    });
  } catch (err: any) {
    console.error('Coupon validation API error:', err);
    return new Response(
      JSON.stringify({
        valid: false,
        discount: 0,
        message: 'কুপন যাচাই করতে সার্ভারে সাময়িক সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।',
        messageEn: 'Unable to validate coupon right now. Please try again shortly.',
      }),
      { status: 503, headers: corsHeaders }
    );
  }
}
