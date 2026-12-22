/**
 * Lightweight, reliable History API & Scroll Restoration router utilities for JotPotShop.
 * Supports:
 *  - /                       (Home)
 *  - /category/:categoryId   (Category listing with URL-synced query filters)
 *  - /product/:productId     (Dedicated Product Details Page)
 *  - /bondhame               (Admin Portal — strictly preserved)
 *  - /admin                  (Obsolete route — renders 404)
 */

export type InfoRouteMode = 'contact' | 'help' | 'faq' | 'privacy' | 'terms';
export type ModalRouteTarget =
  | 'cart'
  | 'checkout'
  | 'tracking'
  | 'login'
  | 'register'
  | 'forgot'
  | 'account'
  | 'myOrders'
  | 'livechat';

export type AppRoute =
  | { type: 'home'; rawPath: string }
  | { type: 'products'; params: URLSearchParams; rawPath: string }
  | { type: 'product'; productId: string; rawPath: string }
  | { type: 'category'; categoryId: string; params: URLSearchParams; rawPath: string }
  | { type: 'info'; mode: InfoRouteMode; rawPath: string }
  | { type: 'modal_route'; modal: ModalRouteTarget; rawPath: string }
  | { type: 'bondhame'; rawPath: string }
  | { type: 'admin_blocked'; rawPath: string }
  | { type: 'not_found'; rawPath: string };

const SCROLL_STORAGE_PREFIX = 'jps_scroll_pos:';
export const NAV_EVENT_NAME = 'jps:navigate';

function getCurrentFullKey(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.pathname}${window.location.search}`;
}

export function saveScrollPosition(key?: string): void {
  if (typeof window === 'undefined') return;
  const targetKey = key || getCurrentFullKey();
  try {
    sessionStorage.setItem(`${SCROLL_STORAGE_PREFIX}${targetKey}`, String(Math.max(0, Math.round(window.scrollY))));
  } catch {
    // Ignore sessionStorage quota issues gracefully
  }
}

export function readSavedScrollPosition(key?: string): number | null {
  if (typeof window === 'undefined') return null;
  const targetKey = key || getCurrentFullKey();
  try {
    const raw = sessionStorage.getItem(`${SCROLL_STORAGE_PREFIX}${targetKey}`);
    if (raw === null) return null;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function parseCurrentRoute(): AppRoute {
  if (typeof window === 'undefined') return { type: 'home', rawPath: '/' };

  const pathname = window.location.pathname || '/';
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  const lowerPath = normalizedPath.toLowerCase();
  const hash = (window.location.hash || '').toLowerCase();
  const params = new URLSearchParams(window.location.search || '');

  if (
    lowerPath === '/bondhame' ||
    lowerPath.startsWith('/bondhame/') ||
    hash === '#bondhame' ||
    hash.startsWith('#bondhame')
  ) {
    return { type: 'bondhame', rawPath: normalizedPath };
  }

  if (
    lowerPath === '/admin' ||
    lowerPath.startsWith('/admin/') ||
    hash === '#admin' ||
    hash.startsWith('#admin')
  ) {
    return { type: 'admin_blocked', rawPath: normalizedPath };
  }

  if (lowerPath === '/' || lowerPath === '') {
    // Support legacy ?category= or ?need= query params cleanly
    if (params.get('category') || params.get('need')) {
      return {
        type: 'category',
        categoryId: params.get('category') || 'all',
        params,
        rawPath: normalizedPath,
      };
    }
    return { type: 'home', rawPath: '/' };
  }

  if (lowerPath === '/products') {
    return { type: 'products', params, rawPath: normalizedPath };
  }

  if (lowerPath.startsWith('/product/')) {
    const rest = normalizedPath.slice('/product/'.length).split('/')[0] || '';
    let decodedId = rest;
    try {
      decodedId = decodeURIComponent(rest);
    } catch {
      decodedId = rest;
    }
    if (!decodedId) {
      return { type: 'not_found', rawPath: normalizedPath };
    }
    return { type: 'product', productId: decodedId, rawPath: normalizedPath };
  }

  if (lowerPath === '/category' || lowerPath.startsWith('/category/')) {
    const rest = lowerPath.startsWith('/category/')
      ? normalizedPath.slice('/category/'.length).split('/')[0] || 'all'
      : 'all';
    let decodedCat = rest;
    try {
      decodedCat = decodeURIComponent(rest);
    } catch {
      decodedCat = rest;
    }
    return { type: 'category', categoryId: decodedCat || 'all', params, rawPath: normalizedPath };
  }

  // Dedicated Info & Policy Pages
  if (lowerPath === '/contact') return { type: 'info', mode: 'contact', rawPath: normalizedPath };
  if (lowerPath === '/help' || lowerPath === '/support') return { type: 'info', mode: 'help', rawPath: normalizedPath };
  if (lowerPath === '/faq') return { type: 'info', mode: 'faq', rawPath: normalizedPath };
  if (lowerPath === '/privacy' || lowerPath === '/privacy-policy') return { type: 'info', mode: 'privacy', rawPath: normalizedPath };
  if (lowerPath === '/terms' || lowerPath === '/terms-and-conditions') return { type: 'info', mode: 'terms', rawPath: normalizedPath };

  // Modal-backed Customer Routes (direct URL access & refresh safe)
  if (lowerPath === '/cart') return { type: 'modal_route', modal: 'cart', rawPath: normalizedPath };
  if (lowerPath === '/checkout') return { type: 'modal_route', modal: 'checkout', rawPath: normalizedPath };
  if (lowerPath === '/track-order') return { type: 'modal_route', modal: 'tracking', rawPath: normalizedPath };
  if (lowerPath === '/login') return { type: 'modal_route', modal: 'login', rawPath: normalizedPath };
  if (lowerPath === '/register') return { type: 'modal_route', modal: 'register', rawPath: normalizedPath };
  if (lowerPath === '/forgot-password') return { type: 'modal_route', modal: 'forgot', rawPath: normalizedPath };
  if (lowerPath === '/profile' || lowerPath === '/account') return { type: 'modal_route', modal: 'account', rawPath: normalizedPath };
  if (lowerPath === '/my-orders') return { type: 'modal_route', modal: 'myOrders', rawPath: normalizedPath };
  if (lowerPath === '/live-chat') return { type: 'modal_route', modal: 'livechat', rawPath: normalizedPath };

  return { type: 'not_found', rawPath: normalizedPath };
}

export interface NavigateOptions {
  replace?: boolean;
  preserveScroll?: boolean;
  scrollToTop?: boolean;
}

export function buildCategoryUrl(
  categoryId: string,
  filters?: {
    sub?: string | null;
    sort?: string | null;
    min?: number | null;
    max?: number | null;
    inStock?: boolean;
    q?: string | null;
    need?: string | null;
    page?: number | null;
  }
): string {
  const safeId = encodeURIComponent((categoryId || 'all').trim() || 'all');
  const qs = new URLSearchParams();
  if (filters?.sub) qs.set('sub', filters.sub);
  if (filters?.sort && filters.sort !== 'featured') qs.set('sort', filters.sort);
  if (typeof filters?.min === 'number' && filters.min > 0) qs.set('min', String(Math.floor(filters.min)));
  if (typeof filters?.max === 'number' && filters.max > 0) qs.set('max', String(Math.floor(filters.max)));
  if (filters?.inStock) qs.set('inStock', '1');
  if (filters?.q && filters.q.trim()) qs.set('q', filters.q.trim());
  if (filters?.need) qs.set('need', filters.need);
  if (typeof filters?.page === 'number' && filters.page > 1) qs.set('page', String(filters.page));
  const queryStr = qs.toString();
  return `/category/${safeId}${queryStr ? `?${queryStr}` : ''}`;
}

export function buildProductUrl(productId: string): string {
  return `/product/${encodeURIComponent(productId)}`;
}

/**
 * Navigates inside the SPA without duplicate history entries.
 * Saves the departing route's scroll position before pushing state.
 */
export function navigateTo(url: string, options: NavigateOptions = {}): void {
  if (typeof window === 'undefined') return;

  const target = new URL(url, window.location.origin);
  const nextFull = `${target.pathname}${target.search}`;
  const currentFull = getCurrentFullKey();

  // Save current scroll position before leaving the page
  if (!options.replace && currentFull !== nextFull) {
    saveScrollPosition(currentFull);
  }

  const isSameUrl = currentFull === nextFull;

  if (options.replace || isSameUrl) {
    window.history.replaceState({ jpsRoute: nextFull, scrollKey: nextFull }, '', nextFull);
  } else {
    window.history.pushState({ jpsRoute: nextFull, scrollKey: nextFull }, '', nextFull);
  }

  window.dispatchEvent(
    new CustomEvent(NAV_EVENT_NAME, {
      detail: {
        url: nextFull,
        isPush: !options.replace && !isSameUrl,
        preserveScroll: Boolean(options.preserveScroll),
        scrollToTop: options.scrollToTop !== undefined ? options.scrollToTop : !options.preserveScroll && !options.replace,
      },
    })
  );
}
