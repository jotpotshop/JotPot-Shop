/**
 * Server-side AI Vision Image Search Handler for JotPotShop
 * Powered by Google Gemini (@google/genai) Interactions API (`ai.interactions.create`)
 * Model: gemini-4-hydrogen (stateless, store: false — customer images are NEVER retained)
 *
 * Security & Privacy Invariants:
 * - GEMINI_API_KEY stays strictly on the server (Cloudflare Worker Secret / server env).
 * - Customer image is NEVER persisted to Firestore, R2, or server disk.
 * - Matches strictly against exact product IDs from the provided real product catalog.
 * - Never returns fake, mock, or hallucinated products. If AI Vision is unconfigured or fails,
 *   returns an honest error response so the UI can fall back to text search.
 */

import { GoogleGenAI } from '@google/genai';
import {
  buildStrictCorsHeaders,
  CouponHandlerEnv,
  isRateLimited,
} from './couponHandler';

export interface ImageSearchEnv extends CouponHandlerEnv {
  GEMINI_API_KEY?: string;
  [key: string]: any;
}

export interface ImageSearchCatalogItem {
  id: string;
  name: string;
  nameBn?: string;
  category: string;
  subcategory?: string;
  price: number;
  stock?: number;
  colors?: string[];
  sizes?: string[];
  description?: string;
}

export interface ImageSearchMatch {
  productId: string;
  confidence: number;
  reason: string;
  reasonBn: string;
}

export interface ImageSearchResponse {
  success: boolean;
  aiUnavailable?: boolean;
  detectedItem?: string;
  detectedItemBn?: string;
  matches: ImageSearchMatch[];
  message?: string;
  messageBn?: string;
  error?: string;
  errorBn?: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_BASE64_LENGTH = 5_000_000; // ~3.75MB decoded image hard limit
const MAX_CATALOG_ITEMS = 120;

const IMAGE_SEARCH_SCHEMA = {
  type: 'object',
  properties: {
    detectedItem: {
      type: 'string',
      description: 'Short English description of the main product visible in the image (e.g., "Black cotton shirt", "Digital wristwatch").',
    },
    detectedItemBn: {
      type: 'string',
      description: 'Short Bangla description of the main product visible in the image.',
    },
    matches: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          productId: {
            type: 'string',
            description: 'Exact product id from the provided catalog JSON.',
          },
          confidence: {
            type: 'integer',
            description: 'Match score from 1 to 100 based on visual type, color, category, and attributes.',
          },
          reason: {
            type: 'string',
            description: 'Concise English explanation of why this product matches the photo.',
          },
          reasonBn: {
            type: 'string',
            description: 'Concise Bangla explanation of why this product matches the photo.',
          },
        },
        required: ['productId', 'confidence', 'reason', 'reasonBn'],
      },
      description: 'Up to 8 closest matching products ordered by highest confidence first. Return empty array [] if nothing genuinely matches.',
    },
  },
  required: ['detectedItem', 'detectedItemBn', 'matches'],
};

function sanitizeCatalog(raw: unknown): ImageSearchCatalogItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ImageSearchCatalogItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!id || !name) continue;
    items.push({
      id,
      name: name.slice(0, 120),
      nameBn: typeof obj.nameBn === 'string' ? obj.nameBn.trim().slice(0, 120) : undefined,
      category: typeof obj.category === 'string' ? obj.category.trim().slice(0, 60) : '',
      subcategory:
        typeof obj.subcategory === 'string' ? obj.subcategory.trim().slice(0, 60) : undefined,
      price: Number.isFinite(Number(obj.price)) ? Number(obj.price) : 0,
      stock: Number.isFinite(Number(obj.stock)) ? Number(obj.stock) : undefined,
      colors: Array.isArray(obj.colors)
        ? obj.colors.filter((c): c is string => typeof c === 'string').slice(0, 8)
        : undefined,
      sizes: Array.isArray(obj.sizes)
        ? obj.sizes.filter((s): s is string => typeof s === 'string').slice(0, 8)
        : undefined,
      description:
        typeof obj.description === 'string'
          ? obj.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140)
          : undefined,
    });
    if (items.length >= MAX_CATALOG_ITEMS) break;
  }
  return items;
}

function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

function jsonResponse(body: ImageSearchResponse, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

export async function handleImageSearchRequest(
  request: Request,
  env: ImageSearchEnv
): Promise<Response> {
  const corsHeaders = buildStrictCorsHeaders(request, env);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return jsonResponse(
      {
        success: false,
        matches: [],
        error: 'Method not allowed. Use POST.',
        errorBn: 'অনুরোধের পদ্ধতি সঠিক নয়।',
      },
      405,
      corsHeaders
    );
  }

  const clientIp = getClientIp(request);
  if (isRateLimited(`img_search:${clientIp}`, 12, 60_000)) {
    return jsonResponse(
      {
        success: false,
        matches: [],
        error: 'Too many image search requests. Please wait a minute and try again.',
        errorBn: 'অনেকবার ছবি সার্চ করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর আবার চেষ্টা করুন।',
      },
      429,
      corsHeaders
    );
  }

  const apiKey = (env?.GEMINI_API_KEY || (typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY : '') || '').trim();
  if (!apiKey) {
    return jsonResponse(
      {
        success: false,
        aiUnavailable: true,
        matches: [],
        error: 'Image search AI service is not configured on the server right now. Please use text search.',
        errorBn: 'ছবি দিয়ে সার্চ সেবাটি এই মুহূর্তে সার্ভারে কনফিগার করা নেই। অনুগ্রহ করে পণ্যের নাম লিখে খুঁজুন।',
      },
      503,
      corsHeaders
    );
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      {
        success: false,
        matches: [],
        error: 'Invalid JSON request body.',
        errorBn: 'অবৈধ অনুরোধ। আবার চেষ্টা করুন।',
      },
      400,
      corsHeaders
    );
  }

  const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const rawBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return jsonResponse(
      {
        success: false,
        matches: [],
        error: 'Unsupported image format. Please upload JPG, PNG, or WebP.',
        errorBn: 'শুধুমাত্র JPG, JPEG, PNG অথবা WebP ছবি ব্যবহার করুন।',
      },
      400,
      corsHeaders
    );
  }

  if (!cleanBase64 || cleanBase64.length > MAX_BASE64_LENGTH) {
    return jsonResponse(
      {
        success: false,
        matches: [],
        error: cleanBase64 ? 'Image is too large. Please choose a smaller photo.' : 'No image data provided.',
        errorBn: cleanBase64 ? 'ছবির আকার অনেক বড়। অনুগ্রহ করে ছোট ছবি নির্বাচন করুন।' : 'কোনো ছবি পাওয়া যায়নি।',
      },
      400,
      corsHeaders
    );
  }

  const catalog = sanitizeCatalog(body?.productsCatalog);
  if (catalog.length === 0) {
    return jsonResponse(
      {
        success: true,
        matches: [],
        message: 'There are no published products in the catalog to match against.',
        messageBn: 'মেলানোর জন্য ক্যাটালগে কোনো প্রকাশিত পণ্য নেই।',
      },
      200,
      corsHeaders
    );
  }

  const validIds = new Set(catalog.map(item => item.id));

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const promptText = [
      'Analyze the product shown in the customer photo and compare it against the real store catalog below.',
      'Rules:',
      '1. Return ONLY product IDs that appear verbatim in the catalog JSON below.',
      '2. Match by product type, category, subcategory, color, material, style, and keywords.',
      '3. Rank the closest matches first (up to 8 matches). Include only genuinely relevant matches (confidence >= 35).',
      '4. If nothing in the catalog reasonably resembles the photo, return an empty matches array [].',
      '5. Provide short honest reasons in both English and Bangla.',
      '',
      `Real Store Catalog (${catalog.length} products):`,
      JSON.stringify(catalog),
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        'You are a strict visual product matching engine for JotPotShop.com. Never invent products or IDs outside the provided catalog JSON. Respond strictly with valid JSON matching the schema.',
      input: [
        {
          type: 'image',
          mime_type: mimeType as 'image/jpeg' | 'image/png' | 'image/webp',
          data: cleanBase64,
        },
        {
          type: 'text',
          text: promptText,
        },
      ],
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: IMAGE_SEARCH_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() || '';
    if (!rawText) {
      throw new Error('Empty vision response');
    }

    const parsed = JSON.parse(rawText) as {
      detectedItem?: string;
      detectedItemBn?: string;
      matches?: Array<{
        productId?: string;
        confidence?: number;
        reason?: string;
        reasonBn?: string;
      }>;
    };

    const seen = new Set<string>();
    const verifiedMatches: ImageSearchMatch[] = [];

    for (const m of Array.isArray(parsed.matches) ? parsed.matches : []) {
      const pid = typeof m?.productId === 'string' ? m.productId.trim() : '';
      if (!pid || !validIds.has(pid) || seen.has(pid)) continue;
      const confidence = Math.max(0, Math.min(100, Math.round(Number(m.confidence) || 0)));
      if (confidence < 30) continue;
      seen.add(pid);
      verifiedMatches.push({
        productId: pid,
        confidence,
        reason: typeof m.reason === 'string' ? m.reason.trim().slice(0, 140) : 'Similar item in catalog',
        reasonBn: typeof m.reasonBn === 'string' ? m.reasonBn.trim().slice(0, 140) : 'ক্যাটালগের অনুরূপ পণ্য',
      });
      if (verifiedMatches.length >= 8) break;
    }

    verifiedMatches.sort((a, b) => b.confidence - a.confidence);

    return jsonResponse(
      {
        success: true,
        detectedItem: typeof parsed.detectedItem === 'string' ? parsed.detectedItem.trim().slice(0, 100) : '',
        detectedItemBn: typeof parsed.detectedItemBn === 'string' ? parsed.detectedItemBn.trim().slice(0, 100) : '',
        matches: verifiedMatches,
        message:
          verifiedMatches.length === 0
            ? 'No closely matching products were found in our current catalog.'
            : undefined,
        messageBn:
          verifiedMatches.length === 0
            ? 'আমাদের বর্তমান ক্যাটালগে এই ছবির সাথে মিলছে এমন কোনো পণ্য পাওয়া যায়নি।'
            : undefined,
      },
      200,
      corsHeaders
    );
  } catch (err: any) {
    const errMsg = String(err?.message || 'Image search failed');
    const statusCode =
      err?.status === 429 || errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')
        ? 429
        : 502;
    return jsonResponse(
      {
        success: false,
        aiUnavailable: true,
        matches: [],
        error:
          statusCode === 429
            ? 'Image search quota reached temporarily. Please use text search.'
            : 'Unable to analyze this image right now. Please try again or use text search.',
        errorBn:
          statusCode === 429
            ? 'এই মুহূর্তে ইমেজ সার্চের সীমা শেষ হয়েছে। অনুগ্রহ করে পণ্যের নাম লিখে খুঁজুন।'
            : 'এই মুহূর্তে ছবি বিশ্লেষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন অথবা পণ্যের নাম লিখে খুঁজুন।',
      },
      statusCode,
      corsHeaders
    );
  }
}
