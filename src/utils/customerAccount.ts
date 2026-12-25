import type { Order, OrderStatus, SavedAddress } from '../types';

export type OrderHistoryFilter = 'all' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

export interface CustomerOrderStats {
  total: number;
  active: number;
  delivered: number;
  cancelled: number;
}

/**
 * Strictly returns orders owned by the authenticated Firebase UID.
 * NEVER auto-links orders by matching phone number or email alone.
 */
export function filterCustomerOwnedOrders(orders: Order[], userUid?: string | null): Order[] {
  const cleanUid = typeof userUid === 'string' ? userUid.trim() : '';
  if (!cleanUid) return [];
  return orders.filter(
    order => !order.isDeleted && typeof order.customerUid === 'string' && order.customerUid.trim() === cleanUid
  );
}

/**
 * Strictly returns saved addresses owned by the authenticated Firebase UID.
 */
export function filterCustomerOwnedAddresses(
  addresses: SavedAddress[],
  userUid?: string | null
): SavedAddress[] {
  const cleanUid = typeof userUid === 'string' ? userUid.trim() : '';
  if (!cleanUid) return [];
  return addresses.filter(
    addr => typeof addr.customerUid === 'string' && addr.customerUid.trim() === cleanUid
  );
}

function getOrderTimestampMs(order: Order): number {
  const timeline = Array.isArray(order.timeline) ? order.timeline : [];
  for (let i = 0; i < timeline.length; i++) {
    const iso = timeline[i]?.isoTimestamp;
    if (iso) {
      const parsed = Date.parse(iso);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  if (order.orderDate) {
    const parsedDate = Date.parse(order.orderDate);
    if (Number.isFinite(parsedDate)) return parsedDate;
  }
  // Fallback: extract embedded timestamp from JPS-... order ID if numeric
  const idMatch = String(order.id || '').match(/(\d{10,13})/);
  if (idMatch) {
    const num = Number(idMatch[1]);
    if (Number.isFinite(num)) return num;
  }
  return 0;
}

/**
 * Returns a new array of orders sorted newest-first without mutating the input.
 */
export function sortOrdersNewestFirst(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => {
    const timeDiff = getOrderTimestampMs(b) - getOrderTimestampMs(a);
    if (timeDiff !== 0) return timeDiff;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

export function getOrderHistoryBucket(
  status: OrderStatus
): Exclude<OrderHistoryFilter, 'all'> {
  switch (status) {
    case 'Shipped':
    case 'Out for Delivery':
      return 'shipped';
    case 'Delivered':
      return 'delivered';
    case 'Cancelled':
    case 'Returned':
      return 'cancelled';
    case 'Pending':
    case 'Confirmed':
    case 'Processing':
    case 'Packed':
    case 'On Hold':
    default:
      return 'processing';
  }
}

export function filterOrderHistory(orders: Order[], filter: OrderHistoryFilter): Order[] {
  if (filter === 'all') return orders;
  return orders.filter(order => getOrderHistoryBucket(order.status) === filter);
}

export function computeCustomerOrderStats(orders: Order[]): CustomerOrderStats {
  let active = 0;
  let delivered = 0;
  let cancelled = 0;

  for (const order of orders) {
    const bucket = getOrderHistoryBucket(order.status);
    if (bucket === 'delivered') {
      delivered += 1;
    } else if (bucket === 'cancelled') {
      cancelled += 1;
    } else {
      active += 1;
    }
  }

  return {
    total: orders.length,
    active,
    delivered,
    cancelled,
  };
}

export function getOrderTotalQuantity(order: Order): number {
  if (!Array.isArray(order.items)) return 0;
  return order.items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
}

export function getOrderStatusBadgeClasses(status: OrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'bg-[#dcfce7] text-[#166534] border-[#bbf7d0]';
    case 'Shipped':
    case 'Out for Delivery':
      return 'bg-[#e0f2fe] text-[#075985] border-[#bae6fd]';
    case 'Confirmed':
    case 'Processing':
    case 'Packed':
      return 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]';
    case 'Cancelled':
    case 'Returned':
      return 'bg-[#fee2e2] text-[#991b1b] border-[#fecaca]';
    case 'On Hold':
    case 'Pending':
    default:
      return 'bg-[#f3f4f6] text-[#374151] border-[#e5e7eb]';
  }
}
