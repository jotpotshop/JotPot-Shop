import type { Order, OrderStatus, OrderTimelineStep } from '../types';

export type TrackingLanguage = 'bn' | 'en';

export interface CanonicalTrackingStepDef {
  status: Exclude<OrderStatus, 'Cancelled' | 'Returned' | 'On Hold'>;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
}

export const ORDER_TRACKING_STEPS: readonly CanonicalTrackingStepDef[] = [
  {
    status: 'Pending',
    labelBn: 'অর্ডার গ্রহণ করা হয়েছে',
    labelEn: 'Order Placed',
    descBn: 'আপনার অর্ডার সফলভাবে গ্রহণ করা হয়েছে।',
    descEn: 'Your order has been received successfully.',
  },
  {
    status: 'Confirmed',
    labelBn: 'অর্ডার নিশ্চিত করা হয়েছে',
    labelEn: 'Confirmed',
    descBn: 'আমাদের টিম আপনার অর্ডার নিশ্চিত করেছে।',
    descEn: 'Our team has confirmed your order.',
  },
  {
    status: 'Processing',
    labelBn: 'প্রস্তুত করা হচ্ছে',
    labelEn: 'Processing',
    descBn: 'আপনার পণ্য যাচাই ও প্রস্তুত করা হচ্ছে।',
    descEn: 'Your items are being checked and prepared.',
  },
  {
    status: 'Packed',
    labelBn: 'প্যাকেজিং সম্পন্ন',
    labelEn: 'Packed',
    descBn: 'পণ্য নিরাপদে প্যাক করে শিপমেন্টের জন্য তৈরি রাখা হয়েছে।',
    descEn: 'Your parcel is securely packed and ready for dispatch.',
  },
  {
    status: 'Shipped',
    labelBn: 'কুরিয়ারে হস্তান্তর',
    labelEn: 'Shipped',
    descBn: 'পার্সেলটি ডেলিভারি পার্টনারের কাছে হস্তান্তর করা হয়েছে।',
    descEn: 'Handed over to the courier partner for transit.',
  },
  {
    status: 'Out for Delivery',
    labelBn: 'ডেলিভারির জন্য বের হয়েছে',
    labelEn: 'Out for Delivery',
    descBn: 'ডেলিভারি প্রতিনিধি আপনার ঠিকানার উদ্দেশ্যে রওনা দিয়েছেন।',
    descEn: 'The delivery rider is on the way to your address.',
  },
  {
    status: 'Delivered',
    labelBn: 'ডেলিভারি সম্পন্ন',
    labelEn: 'Delivered',
    descBn: 'আপনার অর্ডার সফলভাবে পৌঁছে দেওয়া হয়েছে।',
    descEn: 'Your order has been delivered successfully.',
  },
] as const;

export const EXCEPTION_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'Cancelled',
  'Returned',
  'On Hold',
]);

const PLACEHOLDER_TRACKING_VALUES = new Set([
  '',
  'pending',
  'n/a',
  'na',
  'none',
  'null',
  'undefined',
  'not assigned',
  'not available',
  '-',
  '—',
]);

export function isValidTrackingValue(value?: string | null): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_TRACKING_VALUES.has(trimmed.toLowerCase());
}

export function isValidTrackingUrl(value?: string | null): value is string {
  if (!isValidTrackingValue(value)) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface CourierMappedStatus {
  orderStatus: OrderStatus | null;
  labelEn: string;
  labelBn: string;
  raw: string;
}

/**
 * Maps real Steadfast / courier raw delivery status values to canonical order statuses.
 * Returns null when the raw status is empty or unrecognized — never guesses.
 */
export function mapCourierRawStatus(raw?: string | null): CourierMappedStatus | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const normalized = cleaned.toLowerCase().replace(/[\s-]+/g, '_');

  switch (normalized) {
    case 'delivered':
    case 'delivered_approval_pending':
      return {
        orderStatus: 'Delivered',
        labelEn: normalized === 'delivered' ? 'Delivered' : 'Delivered (Pending Confirmation)',
        labelBn: normalized === 'delivered' ? 'ডেলিভারি সম্পন্ন' : 'ডেলিভারি সম্পন্ন (নিশ্চিতকরণ প্রক্রিয়াধীন)',
        raw: cleaned,
      };
    case 'partial_delivered':
    case 'partial_delivered_approval_pending':
      return {
        orderStatus: 'Delivered',
        labelEn: 'Partially Delivered',
        labelBn: 'আংশিক ডেলিভারি সম্পন্ন',
        raw: cleaned,
      };
    case 'cancelled':
    case 'cancelled_approval_pending':
      return {
        orderStatus: 'Cancelled',
        labelEn: 'Cancelled by Courier',
        labelBn: 'কুরিয়ারে বাতিল হয়েছে',
        raw: cleaned,
      };
    case 'returned':
    case 'return':
    case 'returned_approval_pending':
      return {
        orderStatus: 'Returned',
        labelEn: 'Returned',
        labelBn: 'রিটার্ন হয়েছে',
        raw: cleaned,
      };
    case 'hold':
    case 'on_hold':
      return {
        orderStatus: 'On Hold',
        labelEn: 'On Hold at Courier',
        labelBn: 'কুরিয়ারে হোল্ড রয়েছে',
        raw: cleaned,
      };
    case 'in_review':
      return {
        orderStatus: 'Packed',
        labelEn: 'Courier Reviewing Parcel',
        labelBn: 'কুরিয়ার পার্সেল যাচাই করছে',
        raw: cleaned,
      };
    case 'pending':
      return {
        orderStatus: 'Shipped',
        labelEn: 'Picked / Pending Dispatch',
        labelBn: 'কুরিয়ারে এন্ট্রি হয়েছে',
        raw: cleaned,
      };
    case 'in_transit':
    case 'shipped':
    case 'transit':
      return {
        orderStatus: 'Shipped',
        labelEn: 'In Transit',
        labelBn: 'ট্রানজিটে রয়েছে',
        raw: cleaned,
      };
    case 'out_for_delivery':
    case 'rider_assigned':
      return {
        orderStatus: 'Out for Delivery',
        labelEn: 'Out for Delivery',
        labelBn: 'ডেলিভারির জন্য বের হয়েছে',
        raw: cleaned,
      };
    default:
      return {
        orderStatus: null,
        labelEn: cleaned.replace(/_/g, ' '),
        labelBn: cleaned.replace(/_/g, ' '),
        raw: cleaned,
      };
  }
}

export function formatTrackingOrderStatusLabel(
  status: OrderStatus,
  lang: TrackingLanguage
): string {
  const step = ORDER_TRACKING_STEPS.find((s) => s.status === status);
  if (step) return lang === 'bn' ? step.labelBn : step.labelEn;

  switch (status) {
    case 'Cancelled':
      return lang === 'bn' ? 'অর্ডার বাতিল করা হয়েছে' : 'Order Cancelled';
    case 'Returned':
      return lang === 'bn' ? 'অর্ডার রিটার্ন করা হয়েছে' : 'Order Returned';
    case 'On Hold':
      return lang === 'bn' ? 'অর্ডার হোল্ডে রাখা হয়েছে' : 'Order On Hold';
    default:
      return status;
  }
}

export function formatTrackingPaymentStatusLabel(
  status: Order['paymentStatus'],
  lang: TrackingLanguage
): string {
  switch (status) {
    case 'Paid':
      return lang === 'bn' ? 'পরিশোধিত' : 'Paid';
    case 'Pending':
    default:
      return lang === 'bn' ? 'বাকি / অপেক্ষমাণ' : 'Pending';
  }
}

export function formatTrackingPaymentMethodLabel(
  method: Order['paymentMethod'],
  lang: TrackingLanguage
): string {
  switch (method) {
    case 'cod':
      return lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery';
    case 'bkash':
      return 'bKash';
    case 'nagad':
      return 'Nagad';
    case 'rocket':
      return 'Rocket';
    default:
      return String(method);
  }
}

export interface MergedTimelineStep {
  status: CanonicalTrackingStepDef['status'];
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  state: 'completed' | 'current' | 'pending';
  date?: string;
  time?: string;
  description?: string;
  note?: string;
  actor?: string;
  actorRole?: string;
}

export interface CanonicalTimelineResult {
  steps: MergedTimelineStep[];
  isException: boolean;
  exceptionStatus: 'Cancelled' | 'Returned' | 'On Hold' | null;
  exceptionEntry: OrderTimelineStep | null;
  currentStepIndex: number;
  lastCompletedIndex: number;
  extraNotes: OrderTimelineStep[];
}

function normalizeStatusKey(raw?: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ');
}

function matchStepStatus(step: OrderTimelineStep): OrderStatus | null {
  const s = normalizeStatusKey(step.status);
  const matchExact = ORDER_TRACKING_STEPS.find(
    (def) => normalizeStatusKey(def.status) === s
  );
  if (matchExact) return matchExact.status;
  if (s === 'order placed' || s === 'placed') return 'Pending';
  if (s === 'cancelled' || s === 'canceled') return 'Cancelled';
  if (s === 'returned' || s === 'return') return 'Returned';
  if (s === 'on hold' || s === 'hold') return 'On Hold';
  if (s === 'in transit') return 'Shipped';
  return null;
}

/**
 * Builds the canonical 7-step progress timeline merged with real historical entries
 * from `order.timeline`. Preserves all real timestamps/notes and never invents dates.
 */
export function buildCanonicalTimeline(
  order: Pick<Order, 'status' | 'timeline' | 'orderDate'>
): CanonicalTimelineResult {
  const rawTimeline = Array.isArray(order.timeline) ? order.timeline : [];
  const stepEntries = new Map<OrderStatus, OrderTimelineStep>();
  const extraNotes: OrderTimelineStep[] = [];

  for (const entry of rawTimeline) {
    const matched = matchStepStatus(entry);
    if (matched) {
      const prev = stepEntries.get(matched);
      stepEntries.set(matched, {
        ...prev,
        ...entry,
        date: entry.date || prev?.date || '',
      });
    } else if (entry.description || entry.note || entry.status) {
      extraNotes.push(entry);
    }
  }

  const isException = EXCEPTION_ORDER_STATUSES.has(order.status);
  const exceptionStatus = isException
    ? (order.status as 'Cancelled' | 'Returned' | 'On Hold')
    : null;
  const exceptionEntry = exceptionStatus ? stepEntries.get(exceptionStatus) || null : null;

  const statusIdx = ORDER_TRACKING_STEPS.findIndex((s) => s.status === order.status);

  let highestHistoricalIdx = -1;
  ORDER_TRACKING_STEPS.forEach((def, idx) => {
    if (stepEntries.has(def.status)) {
      highestHistoricalIdx = Math.max(highestHistoricalIdx, idx);
    }
  });

  const activeIndex = isException ? highestHistoricalIdx : Math.max(statusIdx, 0);

  const steps: MergedTimelineStep[] = ORDER_TRACKING_STEPS.map((def, idx) => {
    const hist = stepEntries.get(def.status);
    let state: MergedTimelineStep['state'] = 'pending';

    if (isException) {
      state = idx <= highestHistoricalIdx ? 'completed' : 'pending';
    } else if (order.status === 'Delivered') {
      state = idx < ORDER_TRACKING_STEPS.length - 1 ? 'completed' : 'current';
    } else if (idx < activeIndex) {
      state = 'completed';
    } else if (idx === activeIndex) {
      state = 'current';
    }

    const fallbackDate =
      idx === 0 && !hist?.date && order.orderDate ? order.orderDate : hist?.date || undefined;

    return {
      status: def.status,
      labelBn: def.labelBn,
      labelEn: def.labelEn,
      descBn: def.descBn,
      descEn: def.descEn,
      state,
      date: fallbackDate,
      description: hist?.description || undefined,
      note: hist?.note || undefined,
      actor: hist?.actor || undefined,
      actorRole: hist?.actorRole || undefined,
    };
  });

  return {
    steps,
    isException,
    exceptionStatus,
    exceptionEntry,
    currentStepIndex: isException ? -1 : activeIndex,
    lastCompletedIndex: isException ? highestHistoricalIdx : Math.max(activeIndex, 0),
    extraNotes,
  };
}

export function getRealCourierTracking(order: Order): {
  courierName: string;
  consignmentId: string;
  trackingCode: string;
  trackingUrl: string;
  lookupCode: string;
  hasAnyTracking: boolean;
  isSteadfast: boolean;
} {
  const courierNameRaw = order.courierInfo?.courierName || order.courier || '';
  const courierName = isValidTrackingValue(courierNameRaw) ? courierNameRaw.trim() : '';

  const cidRaw = order.courierInfo?.consignmentId || '';
  const consignmentId = isValidTrackingValue(cidRaw) ? cidRaw.trim() : '';

  const codeRaw = order.courierInfo?.trackingCode || order.trackingNumber || '';
  const trackingCode = isValidTrackingValue(codeRaw) ? codeRaw.trim() : '';

  const rawUrl = order.courierInfo?.trackingUrl || '';
  const trackingUrl = isValidTrackingUrl(rawUrl)
    ? rawUrl.trim()
    : courierName.toLowerCase().includes('steadfast') && isValidTrackingValue(trackingCode)
      ? `https://steadfast.com.bd/t/${encodeURIComponent(trackingCode)}`
      : '';

  const lookupCode = trackingCode || consignmentId;
  const isSteadfast = courierName.toLowerCase().includes('steadfast');
  const hasAnyTracking = Boolean(consignmentId || trackingCode || trackingUrl);

  return {
    courierName,
    consignmentId,
    trackingCode,
    trackingUrl,
    lookupCode,
    hasAnyTracking,
    isSteadfast,
  };
}

export function formatOrderDateDisplay(date?: string, time?: string): string {
  const parts = [date?.trim(), time?.trim()].filter(Boolean);
  return parts.join(' • ');
}
