/**
 * Server-side AI Shopping & Order Support Handler for JotPotShop
 * Powered by Google Gemini (@google/genai) Interactions API (`ai.interactions.create`)
 * Model: gemini-4-hydrogen (stateless, store: false)
 *
 * Security & Privacy Invariants:
 * - GEMINI_API_KEY stays strictly on the server (Cloudflare Worker Secret / server env).
 * - Never leaks secret Admin coupon codes; checks only a single customer-provided code via exact lookup.
 * - Order tracking uses strictly the authenticated customer's own orders provided by the verified session.
 * - AI NEVER auto-adds items or places orders; emits confirmed UI action proposals only.
 * - Enforces sliding-window per-IP rate limiting, input length caps, and strict CORS allowlist.
 */

import { GoogleGenAI } from '@google/genai';
import {
  buildStrictCorsHeaders,
  CouponHandlerEnv,
  isRateLimited,
  validateCouponServerSide,
} from './couponHandler';

export interface AiChatEnv extends CouponHandlerEnv {
  GEMINI_API_KEY?: string;
  [key: string]: any;
}

export interface ChatMessageContext {
  sender: 'customer' | 'ai' | 'staff';
  text: string;
}

export interface ProductContextSummary {
  id: string;
  name: string;
  nameBn?: string;
  category: string;
  subcategory?: string;
  price: number;
  oldPrice?: number;
  stock: number;
  description?: string;
  image?: string;
  colors?: string[];
  sizes?: string[];
}

export interface CustomerOrderContextSummary {
  orderId: string;
  status: string;
  totalAmount: number;
  paymentMethod?: string;
  paymentStatus?: string;
  trackingNumber?: string;
  courier?: string;
  trackingUrl?: string;
  items?: string[];
  orderDate?: string;
}

export interface AiChatRequestPayload {
  message: string;
  conversationHistory?: ChatMessageContext[];
  customerInfo?: {
    name?: string;
    isAuthenticated?: boolean;
  };
  customerOrders?: CustomerOrderContextSummary[];
  customerOrder?: {
    orderId?: string;
    status?: string;
    totalAmount?: number;
    items?: string[];
  };
  cartSummary?: {
    itemCount: number;
    subtotal: number;
    items?: { name: string; quantity: number; price: number }[];
  };
  productsCatalog?: ProductContextSummary[];
  storeSettings?: {
    storeName?: string;
    hotline?: string;
    whatsapp?: string;
    deliveryInsideDhakaFee?: number;
    deliveryChattogramFee?: number;
    deliveryOutsideDhakaFee?: number;
    deliveryOutsideChattogramFee?: number;
    deliveryChattogramDays?: string;
    deliveryOutsideChattogramDays?: string;
    freeDeliveryThreshold?: number;
    chattogramFreeDeliveryOffer?: boolean;
    businessHours?: string;
  };
}

export interface AiSuggestedProductPayload {
  id: string;
  name: string;
  nameBn?: string;
  price: number;
  originalPrice?: number;
  image?: string;
  stock: number;
  category?: string;
  colors?: string[];
  sizes?: string[];
}

export interface AiChatResponsePayload {
  reply: string;
  transferToHuman?: boolean;
  aiUnavailable?: boolean;
  suggestedProduct?: {
    id: string;
    name: string;
    price: number;
    image?: string;
  };
  suggestedProducts?: AiSuggestedProductPayload[];
  proposedBagAction?: {
    productId: string;
    quantity: number;
    selectedColor?: string;
    selectedSize?: string;
  };
  openBag?: boolean;
  openCheckout?: boolean;
  error?: string;
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Plain, concise, helpful Bangla/English/Banglish customer support reply. Never pretend to be a human staff member; never use AI hype or robotic buzzwords.',
    },
    transferToHuman: {
      type: 'boolean',
      description: 'True when customer requests a human support agent, reports a complaint/return/damaged item, or the answer is uncertain.',
    },
    suggestedProductIds: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 3 exact IDs from the provided real product catalog to show as product cards.',
    },
    proposedBagAction: {
      type: 'object',
      properties: {
        productId: { type: 'string' },
        quantity: { type: 'integer' },
        selectedColor: { type: 'string' },
        selectedSize: { type: 'string' },
      },
      required: ['productId', 'quantity'],
      description: 'Optional add-to-bag proposal requiring explicit customer button confirmation.',
    },
    openBag: {
      type: 'boolean',
      description: 'True if customer asks to view/open their shopping bag.',
    },
    openCheckout: {
      type: 'boolean',
      description: 'True if customer says they want to checkout or complete order now.',
    },
  },
  required: ['reply', 'transferToHuman'],
};

function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'local-client';
}

function detectHumanRequest(lowerMsg: string): boolean {
  const phrases = [
    'কথা বলব',
    'কথা বলতে চাই',
    'মানুষ',
    'এজেন্ট',
    'প্রতিনিধি',
    'স্টাফ',
    'অ্যাডমিন',
    'অফিসার',
    'কল দিন',
    'সরাসরি কথা',
    'সরাসরি কাস্টমার সাপোর্ট',
    'অভিযোগ',
    'রিটার্ন',
    'রিফান্ড',
    'ভাঙা',
    'নষ্ট',
    'ভুল পণ্য',
    'human',
    'agent',
    'representative',
    'staff',
    'live agent',
    'real person',
    'call me',
    'support team',
    'complaint',
    'refund',
    'damaged',
    'wrong item',
  ];
  return phrases.some(p => lowerMsg.includes(p));
}

function extractCandidateCouponCode(message: string): string | null {
  const lower = message.toLowerCase();
  const mentionsCoupon =
    lower.includes('coupon') ||
    lower.includes('promo') ||
    lower.includes('code') ||
    lower.includes('কুপন') ||
    lower.includes('কোড') ||
    lower.includes('ডিসকাউন্ট');
  if (!mentionsCoupon) return null;
  const matches = message.match(/\b[A-Za-z][A-Za-z0-9_-]{3,24}\b/g) || [];
  const ignored = new Set([
    'coupon',
    'promo',
    'code',
    'discount',
    'offer',
    'please',
    'check',
    'apply',
    'have',
    'give',
    'need',
    'want',
    'valid',
    'order',
    'jotpot',
    'jotpotshop',
  ]);
  for (const m of matches) {
    if (!ignored.has(m.toLowerCase()) && /^[A-Z0-9_-]+$/.test(m)) {
      return m.toUpperCase();
    }
  }
  return null;
}

function sanitizeProductCatalog(raw?: ProductContextSummary[]): ProductContextSummary[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(p => p && typeof p.id === 'string' && typeof p.name === 'string')
    .slice(0, 40)
    .map(p => ({
      id: p.id.slice(0, 120),
      name: p.name.slice(0, 140),
      nameBn: p.nameBn ? p.nameBn.slice(0, 140) : undefined,
      category: String(p.category || '').slice(0, 60),
      subcategory: p.subcategory ? String(p.subcategory).slice(0, 60) : undefined,
      price: Math.max(0, Number(p.price) || 0),
      oldPrice: p.oldPrice ? Math.max(0, Number(p.oldPrice) || 0) : undefined,
      stock: Math.max(0, Math.round(Number(p.stock) || 0)),
      description: p.description ? String(p.description).slice(0, 180) : undefined,
      image: p.image ? String(p.image).slice(0, 500) : undefined,
      colors: Array.isArray(p.colors) ? p.colors.slice(0, 8).map(c => String(c).slice(0, 32)) : undefined,
      sizes: Array.isArray(p.sizes) ? p.sizes.slice(0, 8).map(s => String(s).slice(0, 24)) : undefined,
    }));
}

export async function handleAiChatRequest(
  request: Request,
  env: AiChatEnv = {}
): Promise<Response> {
  const corsHeaders = buildStrictCorsHeaders(request, env);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  const clientIp = getClientIp(request);
  if (isRateLimited(`aichat:${clientIp}`, 20, 60_000)) {
    return new Response(
      JSON.stringify({
        reply: 'আপনি খুব দ্রুত অনেকগুলো বার্তা পাঠিয়েছেন। অনুগ্রহ করে ১ মিনিট অপেক্ষা করে আবার চেষ্টা করুন।',
        transferToHuman: false,
        error: 'Rate limit exceeded',
      } satisfies AiChatResponsePayload),
      { status: 429, headers: corsHeaders }
    );
  }

  const apiKey = (
    env.GEMINI_API_KEY ||
    (typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY : '') ||
    ''
  ).trim();

  let body: AiChatRequestPayload;
  try {
    body = (await request.json()) as AiChatRequestPayload;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON request payload' }), {
      status: 400,
      headers: corsHeaders,
    });
  }

  const userMessage = String(body.message || '').trim().slice(0, 1000);
  if (!userMessage) {
    return new Response(JSON.stringify({ error: 'Message cannot be empty' }), {
      status: 400,
      headers: corsHeaders,
    });
  }

  const lowerMsg = userMessage.toLowerCase();
  const asksForHuman = detectHumanRequest(lowerMsg);
  const storeHotline = body.storeSettings?.hotline || '01800-568768';

  // Honest response if GEMINI_API_KEY is not configured on the server (NO fake/demo answers!)
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        reply: asksForHuman
          ? `আপনার অনুরোধটি আমাদের কাস্টমার সাপোর্ট টিমের অপেক্ষমাণ তালিকায় যুক্ত করা হয়েছে। একজন প্রতিনিধি যুক্ত হলে এই চ্যাটেই উত্তর দেবেন। জরুরি প্রয়োজনে কল করুন: ${storeHotline}।`
          : `স্বয়ংক্রিয় সহায়তা সেবাটি বর্তমানে চালু নেই। সরাসরি সহায়তার জন্য "সরাসরি কাস্টমার সাপোর্ট" নির্বাচন করুন অথবা কল করুন: ${storeHotline}।`,
        transferToHuman: true,
        aiUnavailable: true,
        error: asksForHuman ? undefined : 'Automated support service is not configured on the server',
      } satisfies AiChatResponsePayload),
      { status: asksForHuman ? 200 : 503, headers: corsHeaders }
    );
  }

  const productsCatalog = sanitizeProductCatalog(body.productsCatalog);

  // If customer explicitly asks about a single candidate coupon code, validate it server-side WITHOUT exposing any other codes
  let couponCheckNote =
    'কুপন নীতি: গোপন কোনো কুপন কোড কখনোই প্রকাশ করবেন না বা বানিয়ে বলবেন না। গ্রাহক চাইলে শপিং ব্যাগ বা চেকআউটে নিজস্ব কুপন কোড ব্যবহার করতে পারবেন।';
  const candidateCode = extractCandidateCouponCode(userMessage);
  if (candidateCode) {
    try {
      const checkRes = await validateCouponServerSide(
        {
          code: candidateCode,
          subtotal: Math.max(0, Number(body.cartSummary?.subtotal) || 0),
        },
        env
      );
      if (checkRes.valid && checkRes.coupon) {
        couponCheckNote += `\nগ্রাহকের দেওয়া কোড "${candidateCode}" যাচাই করা হয়েছে: এটি বৈধ। বর্তমান ব্যাগের সাবটোটাল ৳${body.cartSummary?.subtotal || 0} এর জন্য ছাড় ৳${checkRes.discount}। (অন্য কোনো কোড উল্লেখ করবেন না।)`;
      } else {
        couponCheckNote += `\nগ্রাহকের দেওয়া কোড "${candidateCode}" যাচাই করা হয়েছে: বৈধ নয় / প্রযোজ্য নয় — কারণ: ${checkRes.message}। (অন্য কোনো গোপন কোড উল্লেখ করবেন না।)`;
      }
    } catch {
      couponCheckNote += `\nগ্রাহকের দেওয়া কোড "${candidateCode}" এই মুহূর্তে সার্ভারে যাচাই করা যায়নি; চেকআউট পেজে আবার চেষ্টা করতে বলুন।`;
    }
  }

  // Real catalog context
  const catalogSnippet = productsCatalog
    .map(p => {
      const title = p.nameBn ? `${p.nameBn} (${p.name})` : p.name;
      const discountPct =
        p.oldPrice && p.oldPrice > p.price
          ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)
          : 0;
      const variantParts: string[] = [];
      if (p.colors?.length) variantParts.push(`রঙ: ${p.colors.join('/')}`);
      if (p.sizes?.length) variantParts.push(`সাইজ: ${p.sizes.join('/')}`);
      return `- ID:${p.id} | ${title} | দাম: ৳${p.price}${
        discountPct > 0 ? ` (আগের দাম ৳${p.oldPrice}, ${discountPct}% ছাড়)` : ''
      } | ক্যাটাগরি: ${p.category} | স্টক: ${p.stock > 0 ? `${p.stock} পিস` : 'স্টক শেষ'}${
        variantParts.length ? ` | ${variantParts.join(', ')}` : ''
      }${p.description ? ` | বিবরণ: ${p.description}` : ''}`;
    })
    .join('\n');

  // Store delivery settings
  const storeInfo = body.storeSettings || {};
  const deliveryPolicy = `
- প্রধান ডেলিভারি লোকেশন: চট্টগ্রাম, বাংলাদেশ।
- ডেলিভারি সময়: চট্টগ্রাম শহরের ভিতরে: ${storeInfo.deliveryChattogramDays || '২৪–৪৮ ঘণ্টা'}, চট্টগ্রামের বাইরে: ${storeInfo.deliveryOutsideChattogramDays || '৩–৫ দিন'}।
- ডেলিভারি চার্জ: চট্টগ্রাম শহরের ভিতরে ৳${
    storeInfo.chattogramFreeDeliveryOffer ? 0 : storeInfo.deliveryChattogramFee ?? 80
  }, চট্টগ্রামের বাইরে ৳${
    storeInfo.deliveryOutsideChattogramFee ?? storeInfo.deliveryOutsideDhakaFee ?? 120
  }।
${
  storeInfo.chattogramFreeDeliveryOffer
    ? '- বিশেষ অফার: চট্টগ্রামের অর্ডারে ডেলিভারি সম্পূর্ণ ফ্রি (৳০)!\n'
    : ''
}${
  Number(storeInfo.freeDeliveryThreshold) > 0
    ? `- ফ্রি ডেলিভারি শর্ত: ন্যূনতম ৳${Math.round(Number(storeInfo.freeDeliveryThreshold))} টাকার অর্ডারে সারা দেশে ফ্রি ডেলিভারি।\n`
    : ''
}- পেমেন্ট মাধ্যম: শুধুমাত্র ক্যাশ অন ডেলিভারি (COD) — পণ্য হাতে পেয়ে টাকা পরিশোধ করবেন।
- রিটার্ন/এক্সচেঞ্জ: পণ্য পাওয়ার পর ৭ দিনের মধ্যে সহজ রিটার্ন/এক্সচেঞ্জ সুবিধা।
- হটলাইন: ${storeHotline} (${storeInfo.businessHours || 'সকাল ৯টা - রাত ১১টা'})।
`;

  // Strictly isolated customer order context (ONLY authenticated user's own orders sent from client)
  const customerOrders: CustomerOrderContextSummary[] = Array.isArray(body.customerOrders)
    ? body.customerOrders.slice(0, 5)
    : body.customerOrder?.orderId
    ? [
        {
          orderId: body.customerOrder.orderId,
          status: body.customerOrder.status || 'Pending',
          totalAmount: Number(body.customerOrder.totalAmount) || 0,
          items: body.customerOrder.items,
        },
      ]
    : [];

  let orderContext =
    'গ্রাহকের কোনো অর্ডার তথ্য এই সেশনে যুক্ত নেই। অর্ডার ট্র্যাক করতে গ্রাহককে লগইন করতে অথবা অর্ডার ট্র্যাকিং পেজে (Order ID দিয়ে) দেখতে বলুন।';
  if (body.customerInfo?.isAuthenticated && customerOrders.length > 0) {
    orderContext =
      'লগইনকৃত গ্রাহকের নিজস্ব সাম্প্রতিক অর্ডারসমূহ (শুধুমাত্র এই গ্রাহকের):\n' +
      customerOrders
        .map(
          o =>
            `- অর্ডার #${o.orderId} | স্ট্যাটাস: ${o.status} | মোট: ৳${o.totalAmount} | পেমেন্ট: ${
              o.paymentMethod || 'cod'
            } (${o.paymentStatus || 'Pending'})${
              o.trackingNumber ? ` | কুরিয়ার: ${o.courier || 'Steadfast'}, ট্র্যাকিং: ${o.trackingNumber}` : ''
            }`
        )
        .join('\n');
  } else if (!body.customerInfo?.isAuthenticated) {
    orderContext =
      'গ্রাহক এখনো লগইন করেননি। ব্যক্তিগত নিরাপত্তা ও গোপনীয়তার জন্য অন্য কারো অর্ডার তথ্য প্রকাশ করবেন না। অর্ডার স্ট্যাটাস জানতে চাইলে অ্যাকাউন্টে লগইন করতে বা উপরের "অর্ডার ট্র্যাক করুন" অপশন ব্যবহার করতে বলুন।';
  }

  const cartContext = body.cartSummary?.itemCount
    ? `বর্তমান শপিং ব্যাগ: ${body.cartSummary.itemCount}টি পণ্য, সাবটোটাল ৳${body.cartSummary.subtotal}।`
    : 'বর্তমান শপিং ব্যাগ খালি।';

  const systemInstruction = `
আপনি "JotPotShop Customer Support"-এর স্বয়ংক্রিয় সহায়তা (Automated Support) ব্যবস্থা।
পরিচয় নিয়ম: কখনোই নিজেকে মানুষ বা মানব কর্মী হিসেবে পরিচয় দেবেন না। "AI", "Smart AI", "এআই", "বট" বা রোবট জাতীয় শব্দ ব্যবহার করবেন না — প্রয়োজন হলে নিজেকে "স্বয়ংক্রিয় সহায়তা" বলুন।

ভাষা ও আচরণ:
1. গ্রাহক বাংলা, ইংরেজি বা বাংলিশ যেভাবে লিখবেন, সেই ভাষাতেই সংক্ষিপ্ত, সহজ, ভদ্র ও পরিষ্কার উত্তর দিন।
2. অযথা লম্বা সালাম বা অতিরিক্ত কথা লিখবেন না।
3. কোনো তথ্য নিশ্চিত না হলে অনুমান করে উত্তর দেবেন না — "transferToHuman": true দিয়ে সরাসরি কাস্টমার সাপোর্ট টিমে পাঠান।

পণ্য ও শপিং ব্যাগ নিয়ম:
1. শুধুমাত্র নিচে দেওয়া রিয়েল ক্যাটালগ থেকে পণ্যের নাম, দাম, ছাড়, সাইজ, রঙ ও স্টক বলুন। কখনোই কাল্পনিক পণ্য, মিথ্যা দাম বা ভুয়া স্টক বলবেন না।
2. কোনো পণ্য রেফার করলে JSON-এর "suggestedProductIds"-এ সঠিক ID দিন (সর্বোচ্চ ৩টি)।
3. গ্রাহক যদি নির্দিষ্ট কোনো পণ্য ব্যাগে যোগ করতে চান এবং পণ্যটি স্টকে থাকে, তবে শুধু "proposedBagAction" পূরণ করুন — এটি স্বয়ংক্রিয়ভাবে ব্যাগে যোগ করবে না, গ্রাহকের অনুমতির বাটন দেখাবে।
4. কখনোই গ্রাহকের অনুমতি ছাড়া অর্ডার নিশ্চিত করবেন না। গ্রাহক অর্ডার সম্পন্ন করতে চাইলে "openCheckout": true অথবা ব্যাগ দেখতে চাইলে "openBag": true দিন।

কুপন গোপনীয়তা:
${couponCheckNote}

মানব সাপোর্ট হ্যান্ডওভার (অত্যন্ত জরুরি):
গ্রাহক সরাসরি কাস্টমার সাপোর্ট/প্রতিনিধির সাথে কথা বলতে চাইলে, অভিযোগ/রিটার্ন/রিফান্ড/ভাঙা বা ভুল পণ্যের কথা বললে, অথবা উত্তর নিশ্চিত না হলে "transferToHuman": true দিন এবং স্পষ্টভাবে জানান যে তার বার্তাটি সাপোর্ট টিমের অপেক্ষমাণ তালিকায় পাঠানো হচ্ছে।

স্টোর ও ডেলিভারি তথ্য:
${deliveryPolicy}

${cartContext}

অর্ডার ট্র্যাকিং তথ্য:
${orderContext}

রিয়েল প্রডাক্ট ক্যাটালগ:
${catalogSnippet || 'বর্তমানে ক্যাটালগে পণ্য লোড হয়নি।'}
`;

  // Format recent conversation history cleanly for Interactions API input string
  const historyLines = (body.conversationHistory || [])
    .slice(-8)
    .map(h => {
      const label = h.sender === 'customer' ? 'Customer' : h.sender === 'staff' ? 'Support Staff' : 'Automated Support';
      return `${label}: ${String(h.text || '').slice(0, 400)}`;
    })
    .join('\n');

  const inputPrompt = historyLines
    ? `Recent Conversation:\n${historyLines}\n\nLatest Customer Message:\n${userMessage}`
    : userMessage;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const interaction: any = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      system_instruction: systemInstruction,
      input: inputPrompt,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RESPONSE_SCHEMA,
      },
    });

    const responseText: string =
      (interaction?.output_text && String(interaction.output_text)) ||
      (Array.isArray(interaction?.outputs)
        ? interaction.outputs
            .filter((o: any) => o?.type === 'text' && typeof o?.text === 'string')
            .map((o: any) => o.text)
            .join('')
        : '') ||
      '';

    let parsed: {
      reply?: string;
      transferToHuman?: boolean;
      suggestedProductIds?: string[];
      proposedBagAction?: {
        productId?: string;
        quantity?: number;
        selectedColor?: string;
        selectedSize?: string;
      };
      openBag?: boolean;
      openCheckout?: boolean;
    } = {};

    try {
      parsed = JSON.parse(responseText);
    } catch {
      parsed = {
        reply: responseText.trim(),
        transferToHuman: asksForHuman,
      };
    }

    // Validate suggested products strictly against real catalog
    const suggestedProducts: AiSuggestedProductPayload[] = [];
    if (Array.isArray(parsed.suggestedProductIds)) {
      const seen = new Set<string>();
      for (const rawId of parsed.suggestedProductIds.slice(0, 3)) {
        const id = String(rawId || '').trim();
        if (!id || seen.has(id)) continue;
        const match = productsCatalog.find(p => p.id === id);
        if (match) {
          seen.add(id);
          suggestedProducts.push({
            id: match.id,
            name: match.name,
            nameBn: match.nameBn,
            price: match.price,
            originalPrice: match.oldPrice,
            image: match.image,
            stock: match.stock,
            category: match.category,
            colors: match.colors,
            sizes: match.sizes,
          });
        }
      }
    }

    // Validate proposedBagAction strictly against real catalog + live stock (never auto-executes)
    let proposedBagAction: AiChatResponsePayload['proposedBagAction'] = undefined;
    if (parsed.proposedBagAction?.productId) {
      const target = productsCatalog.find(p => p.id === parsed.proposedBagAction!.productId);
      if (target && target.stock > 0) {
        const requestedQty = Math.max(1, Math.min(target.stock, Math.round(Number(parsed.proposedBagAction.quantity) || 1)));
        const color =
          parsed.proposedBagAction.selectedColor &&
          target.colors?.includes(parsed.proposedBagAction.selectedColor)
            ? parsed.proposedBagAction.selectedColor
            : target.colors?.[0];
        const size =
          parsed.proposedBagAction.selectedSize &&
          target.sizes?.includes(parsed.proposedBagAction.selectedSize)
            ? parsed.proposedBagAction.selectedSize
            : target.sizes?.[0];
        proposedBagAction = {
          productId: target.id,
          quantity: requestedQty,
          selectedColor: color,
          selectedSize: size,
        };
      }
    }

    const finalReply =
      (parsed.reply || '').trim() ||
      (asksForHuman
        ? 'আপনাকে আমাদের সাপোর্ট টিমের অপেক্ষমাণ তালিকায় যুক্ত করা হচ্ছে। একজন প্রতিনিধি অনলাইনে এলে এখানেই উত্তর দেবেন।'
        : 'আমি আপনাকে JotPotShop-এর পণ্য, ডেলিভারি বা অর্ডার বিষয়ে কীভাবে সাহায্য করতে পারি?');

    const firstProduct = suggestedProducts[0];

    return new Response(
      JSON.stringify({
        reply: finalReply,
        transferToHuman: Boolean(parsed.transferToHuman || asksForHuman),
        suggestedProduct: firstProduct
          ? {
              id: firstProduct.id,
              name: firstProduct.nameBn || firstProduct.name,
              price: firstProduct.price,
              image: firstProduct.image,
            }
          : undefined,
        suggestedProducts: suggestedProducts.length > 0 ? suggestedProducts : undefined,
        proposedBagAction,
        openBag: Boolean(parsed.openBag),
        openCheckout: Boolean(parsed.openCheckout),
      } satisfies AiChatResponsePayload),
      { status: 200, headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('Automated Support Handler Error:', error);
    const isQuota = error?.message?.includes('429') || error?.status === 429;
    return new Response(
      JSON.stringify({
        reply: isQuota
          ? 'এই মুহূর্তে স্বয়ংক্রিয় সহায়তায় বেশি অনুরোধ আসছে। অনুগ্রহ করে একটু পর আবার চেষ্টা করুন অথবা "সরাসরি কাস্টমার সাপোর্ট" নির্বাচন করুন।'
          : `দুঃখিত, এই মুহূর্তে স্বয়ংক্রিয় উত্তর দেওয়া যাচ্ছে না। আপনি পুনরায় চেষ্টা করতে পারেন, "সরাসরি কাস্টমার সাপোর্ট"-এ বার্তা পাঠাতে পারেন, অথবা হটলাইনে কল করুন: ${storeHotline}।`,
        transferToHuman: asksForHuman,
        aiUnavailable: true,
        error: isQuota ? 'Support rate limit reached (429)' : 'Automated support temporarily unavailable',
      } satisfies AiChatResponsePayload),
      { status: isQuota ? 429 : 502, headers: corsHeaders }
    );
  }
}
