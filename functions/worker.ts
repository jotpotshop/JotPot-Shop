import { handleSteadfastRequest, SteadfastEnv } from '../src/server/steadfastHandler';
import { handleAiChatRequest, AiChatEnv } from '../src/server/aiChatHandler';
import { handleImageSearchRequest, ImageSearchEnv } from '../src/server/imageSearchHandler';
import { handleStorageRequest, StorageEnv } from '../src/server/storageHandler';
import { handleCouponRequest, CouponHandlerEnv } from '../src/server/couponHandler';
import {
  handleOrderTrackingRequest,
  OrderTrackingHandlerEnv,
} from '../src/server/orderTrackingHandler';

export default {
  async fetch(
    request: Request,
    env: SteadfastEnv &
      AiChatEnv &
      ImageSearchEnv &
      StorageEnv &
      CouponHandlerEnv &
      OrderTrackingHandlerEnv & { ASSETS?: { fetch: (req: Request) => Promise<Response> } },
    _ctx: any
  ) {
    const url = new URL(request.url);

    // Route Cloudflare R2 Storage API requests
    if (url.pathname.startsWith('/api/storage')) {
      return handleStorageRequest(request, env);
    }

    // Route Private Coupon Validation API requests
    if (url.pathname.startsWith('/api/coupons')) {
      return handleCouponRequest(request, env);
    }

    // Route Privacy-Safe Guest Order Tracking API requests
    if (url.pathname.startsWith('/api/orders/track')) {
      return handleOrderTrackingRequest(request, env);
    }

    // Route AI Visual Product Search API requests
    if (url.pathname.startsWith('/api/image-search')) {
      return handleImageSearchRequest(request, env);
    }

    // Route AI Chat API requests
    if (url.pathname.startsWith('/api/ai-chat') || url.pathname.startsWith('/api/chat')) {
      return handleAiChatRequest(request, env);
    }

    // Route Steadfast server-side API requests
    if (url.pathname.startsWith('/api/steadfast')) {
      return handleSteadfastRequest(request, env);
    }

    // Fall back to Cloudflare Static Assets (dist)
    if (env.ASSETS) {
      const response = await env.ASSETS.fetch(request);
      // SPA Fallback: Serve index.html with 200 for page navigation routes (/product/:id, /category/:id, /bondhame, etc.)
      const accept = request.headers.get('accept') || '';
      const isStaticAsset = /\.(js|mjs|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|json|xml|txt)$/i.test(url.pathname);
      if (
        response.status === 404 &&
        request.method === 'GET' &&
        !url.pathname.startsWith('/api') &&
        !isStaticAsset &&
        (!url.pathname.includes('.') || accept.includes('text/html'))
      ) {
        const indexUrl = new URL('/', request.url);
        return env.ASSETS.fetch(new Request(indexUrl.toString(), request));
      }
      return response;
    }

    return new Response('Not Found', { status: 404 });
  },
};
