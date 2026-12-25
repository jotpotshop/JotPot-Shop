/**
 * Server-side Privacy-Safe Guest Order Tracking API Handler
 * Route: POST /api/orders/track
 *
 * Security & Privacy Invariants:
 * - Requires BOTH valid Order ID AND matching 11-digit Bangladeshi mobile number.
 * - Computes SHA-256(NORMALIZED_ORDER_ID + ':' + NORMALIZED_PHONE) and performs an exact
 *   single-document lookup in `/order_tracking/{hash}` (NEVER reads `/orders` publicly).
 * - Enforces sliding-window rate limiting per IP AND per normalized Order ID.
 * - Returns strictly generic error messages on missing/mismatched records (zero enumeration).
 * - Strips/allowlists output fields so zero PII (phone, email, name, full address, trxId) leaks.
 * - Uses strict same-origin / ALLOWED_ORIGINS CORS headers.
 */

import { PublicOrderTrackingRecord } from '../types';
import { isValidBangladeshiMobile, normalizeBangladeshiPhone } from '../utils/cart';
import { computeOrderTrackingHash, normalizeTrackingOrderId } from '../utils/tracking';
import { buildStrictCorsHeaders, isRateLimited } from './couponHandler';

export interface OrderTrackingHandlerEnv {
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
  ALLOWED_ORIGINS?: string;
  [key: string]: any;
}

const DEFAULT_PROJECT_ID = 'jotpotshop';
const DEFAULT_DATABASE_ID = 'ai-studio-jotpotshop-389ae0a3-7bb3-43e0-a886-7d4d77268b7f';

const TRACKING_WINDOW_MS = 5 * 60_000; // 5 minutes
const TRACKING_MAX_PER_IP = 15;
const TRACKING_MAX_PER_ORDER = 8;

const GENERIC_NOT_FOUND_BN = 'সঠিক Order ID ও মোবাইল নম্বর দিন। তথ্য মিলছে না।';
const GENERIC_NOT_FOUND_EN = 'Order ID and mobile number do not match.';

function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'local-client';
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

function sanitizeTrackingOutput(docJson: any): PublicOrderTrackingRecord | null {
  const fields = docJson?.fields;
  if (!fields || typeof fields !== 'object') return null;

  const raw: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    raw[k] = decodeFirestoreValue(v);
  }

  if (typeof raw.orderId !== 'string' || !raw.orderId.trim()) return null;

  const items = Array.isArray(raw.items)
    ? raw.items.slice(0, 100).map((it: any) => ({
        productId: String(it?.productId || ''),
        name: String(it?.name || 'Product'),
        nameBn: String(it?.nameBn || it?.name || 'পণ্য'),
        image: typeof it?.image === 'string' ? it.image : '',
        quantity: Math.max(1, Math.floor(Number(it?.quantity) || 1)),
        unitPrice: Math.max(0, Math.round(Number(it?.unitPrice) || 0)),
        ...(typeof it?.selectedColor === 'string' && it.selectedColor
          ? { selectedColor: it.selectedColor }
          : {}),
        ...(typeof it?.selectedSize === 'string' && it.selectedSize
          ? { selectedSize: it.selectedSize }
          : {}),
        ...(it?.isBundle ? { isBundle: true } : {}),
        ...(typeof it?.bundleTitle === 'string' && it.bundleTitle
          ? { bundleTitle: it.bundleTitle }
          : {}),
        ...(typeof it?.bundleTitleBn === 'string' && it.bundleTitleBn
          ? { bundleTitleBn: it.bundleTitleBn }
          : {}),
        ...(typeof it?.itemStatus === 'string' && it.itemStatus
          ? { itemStatus: it.itemStatus }
          : {}),
      }))
    : [];

  const timeline = Array.isArray(raw.timeline)
    ? raw.timeline.slice(0, 100).map((step: any) => ({
        status: String(step?.status || 'Pending') as PublicOrderTrackingRecord['status'],
        statusBn: String(step?.statusBn || step?.status || ''),
        date: String(step?.date || ''),
        completed: Boolean(step?.completed),
        description: String(step?.note || step?.description || step?.status || ''),
        descriptionBn: String(step?.note || step?.descriptionBn || step?.statusBn || step?.status || ''),
        ...(typeof step?.isoTimestamp === 'string' && step.isoTimestamp
          ? { isoTimestamp: step.isoTimestamp }
          : {}),
        ...(typeof step?.note === 'string' && step.note ? { note: step.note } : {}),
      }))
    : [];

  const courierRaw = raw.courierInfo && typeof raw.courierInfo === 'object' ? raw.courierInfo : null;
  const courierInfo = courierRaw
    ? {
        courierName: String(courierRaw.courierName || ''),
        ...(typeof courierRaw.consignmentId === 'string' && courierRaw.consignmentId
          ? { consignmentId: courierRaw.consignmentId }
          : {}),
        ...(typeof courierRaw.trackingCode === 'string' && courierRaw.trackingCode
          ? { trackingCode: courierRaw.trackingCode }
          : {}),
        ...(typeof courierRaw.trackingUrl === 'string' && courierRaw.trackingUrl
          ? { trackingUrl: courierRaw.trackingUrl }
          : {}),
        ...(typeof courierRaw.courierStatus === 'string' && courierRaw.courierStatus
          ? { courierStatus: courierRaw.courierStatus }
          : {}),
        ...(typeof courierRaw.dispatchedDate === 'string' && courierRaw.dispatchedDate
          ? { dispatchedDate: courierRaw.dispatchedDate }
          : {}),
      }
    : undefined;

  return {
    orderId: raw.orderId,
    orderDate: typeof raw.orderDate === 'string' ? raw.orderDate : '',
    status: String(raw.status || 'Pending') as PublicOrderTrackingRecord['status'],
    timeline,
    items,
    subtotal: Math.max(0, Math.round(Number(raw.subtotal) || 0)),
    discount: Math.max(0, Math.round(Number(raw.discount) || 0)),
    ...(typeof raw.couponCode === 'string' && raw.couponCode ? { couponCode: raw.couponCode } : {}),
    deliveryFee: Math.max(0, Math.round(Number(raw.deliveryFee) || 0)),
    totalAmount: Math.max(0, Math.round(Number(raw.totalAmount) || 0)),
    paymentMethod: raw.paymentMethod || 'cod',
    paymentStatus: raw.paymentStatus === 'Paid' ? 'Paid' : 'Pending',
    deliveryArea: typeof raw.deliveryArea === 'string' ? raw.deliveryArea : '',
    deliveryDistrict: typeof raw.deliveryDistrict === 'string' ? raw.deliveryDistrict : '',
    ...(courierInfo && (courierInfo.courierName || courierInfo.consignmentId || courierInfo.trackingCode)
      ? { courierInfo }
      : {}),
    ...(typeof raw.cancelReason === 'string' && raw.cancelReason
      ? { cancelReason: raw.cancelReason }
      : {}),
    ...(typeof raw.holdReason === 'string' && raw.holdReason
      ? { holdReason: raw.holdReason }
      : {}),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export async function fetchOrderTrackingFromFirestoreRest(
  orderId: string,
  phone: string,
  env: OrderTrackingHandlerEnv = {}
): Promise<PublicOrderTrackingRecord | null> {
  const cleanId = normalizeTrackingOrderId(orderId);
  const cleanPhone = normalizeBangladeshiPhone(phone);

  if (!cleanId || cleanId.length < 4 || cleanId.length > 128) return null;
  if (!/^[A-Z0-9._-]+$/.test(cleanId)) return null;
  if (!isValidBangladeshiMobile(cleanPhone)) return null;

  const trackingHash = await computeOrderTrackingHash(cleanId, cleanPhone);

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
  )}/databases/${encodeURIComponent(databaseId)}/documents/order_tracking/${encodeURIComponent(
    trackingHash
  )}`;

  const res = await fetch(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Order tracking lookup unavailable (${res.status})`);
  }

  const json = await res.json();
  const sanitized = sanitizeTrackingOutput(json);
  if (!sanitized) return null;

  // Double-check normalized order ID matches requested order ID
  if (normalizeTrackingOrderId(sanitized.orderId) !== cleanId) {
    return null;
  }

  return sanitized;
}

export async function handleOrderTrackingRequest(
  request: Request,
  env: OrderTrackingHandlerEnv = {}
): Promise<Response> {
  const corsHeaders = buildStrictCorsHeaders(request, env);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return new Response(
      JSON.stringify({
        found: false,
        message: 'Method not allowed',
        messageEn: 'Method not allowed',
      }),
      { status: 405, headers: corsHeaders }
    );
  }

  const clientIp = getClientIp(request);
  if (isRateLimited(`track:ip:${clientIp}`, TRACKING_MAX_PER_IP, TRACKING_WINDOW_MS)) {
    return new Response(
      JSON.stringify({
        found: false,
        message: 'অনেকবার চেষ্টা করা হয়েছে। অনুগ্রহ করে ৫ মিনিট পর আবার চেষ্টা করুন।',
        messageEn: 'Too many tracking attempts. Please try again in 5 minutes.',
      }),
      { status: 429, headers: corsHeaders }
    );
  }

  let body: { orderId?: string; phone?: string };
  try {
    body = (await request.json()) as { orderId?: string; phone?: string };
  } catch {
    return new Response(
      JSON.stringify({
        found: false,
        message: 'অবৈধ অনুরোধ ফরম্যাট।',
        messageEn: 'Invalid JSON request.',
      }),
      { status: 400, headers: corsHeaders }
    );
  }

  const cleanOrderId = normalizeTrackingOrderId(body?.orderId).slice(0, 128);
  const cleanPhone = normalizeBangladeshiPhone(body?.phone);

  if (!cleanOrderId || cleanOrderId.length < 4 || !/^[A-Z0-9._-]+$/.test(cleanOrderId)) {
    return new Response(
      JSON.stringify({
        found: false,
        message: 'সঠিক Order ID লিখুন (যেমন: JPS-2026-XXXXXX)।',
        messageEn: 'Please enter a valid Order ID (e.g. JPS-2026-XXXXXX).',
      }),
      { status: 400, headers: corsHeaders }
    );
  }

  if (!isValidBangladeshiMobile(cleanPhone)) {
    return new Response(
      JSON.stringify({
        found: false,
        message: 'অর্ডারে দেওয়া সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।',
        messageEn: 'Please enter the valid 11-digit mobile number used on the order (e.g. 017XXXXXXXX).',
      }),
      { status: 400, headers: corsHeaders }
    );
  }

  if (isRateLimited(`track:ord:${cleanOrderId}`, TRACKING_MAX_PER_ORDER, TRACKING_WINDOW_MS)) {
    return new Response(
      JSON.stringify({
        found: false,
        message: 'এই Order ID-তে অনেকবার চেষ্টা করা হয়েছে। অনুগ্রহ করে ৫ মিনিট পর চেষ্টা করুন।',
        messageEn: 'Too many attempts for this Order ID. Please try again in 5 minutes.',
      }),
      { status: 429, headers: corsHeaders }
    );
  }

  try {
    const tracking = await fetchOrderTrackingFromFirestoreRest(cleanOrderId, cleanPhone, env);
    if (!tracking) {
      return new Response(
        JSON.stringify({
          found: false,
          message: GENERIC_NOT_FOUND_BN,
          messageEn: GENERIC_NOT_FOUND_EN,
        }),
        { status: 404, headers: corsHeaders }
      );
    }

    return new Response(
      JSON.stringify({
        found: true,
        tracking,
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err: any) {
    console.error('Guest order tracking API error:', err);
    return new Response(
      JSON.stringify({
        found: false,
        message: 'অর্ডার ট্র্যাকিং সার্ভারে সাময়িক সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।',
        messageEn: 'Order tracking is temporarily unavailable. Please try again shortly.',
      }),
      { status: 503, headers: corsHeaders }
    );
  }
}
