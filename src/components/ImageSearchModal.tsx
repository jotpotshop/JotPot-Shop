import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  Camera,
  Upload,
  Search,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Image as ImageIcon,
  SwitchCamera,
  Package,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Product } from '../types';
import { ProductCard } from './ProductCard';
import { getAvailableStock } from '../utils/inventory';
import { toLocalizedDigits } from '../utils/localize';

interface MatchedResultItem {
  product: Product;
  confidence: number;
  reason: string;
  reasonBn: string;
}

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_OPTIMIZED_DIM = 1024;

/**
 * Optimizes large customer photos client-side while preserving exact aspect ratio (zero cropping).
 * Output stays strictly in browser memory and is never persisted to R2 or Firebase.
 */
async function optimizePhotoForSearch(
  source: File | Blob
): Promise<{ base64: string; mimeType: 'image/jpeg' | 'image/webp' | 'image/png'; previewUrl: string }> {
  const objectUrl = URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file'));
      el.src = objectUrl;
    });

    const origW = img.naturalWidth;
    const origH = img.naturalHeight;
    let targetW = origW;
    let targetH = origH;

    if (origW > MAX_OPTIMIZED_DIM || origH > MAX_OPTIMIZED_DIM) {
      if (origW >= origH) {
        targetW = MAX_OPTIMIZED_DIM;
        targetH = Math.round((origH * MAX_OPTIMIZED_DIM) / origW);
      } else {
        targetH = MAX_OPTIMIZED_DIM;
        targetW = Math.round((origW * MAX_OPTIMIZED_DIM) / origH);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, targetW);
    canvas.height = Math.max(1, targetH);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Prefer lightweight JPEG for wide vision API compatibility
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
    return {
      base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const ImageSearchModal: React.FC = () => {
  const { activeModal, setActiveModal, products, language, t } = useShop();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [mode, setMode] = useState<'pick' | 'camera' | 'preview'>('pick');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState('');
  const [cameraLoading, setCameraLoading] = useState(false);

  const [previewUrl, setPreviewUrl] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [imageMime, setImageMime] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');

  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [detectedLabel, setDetectedLabel] = useState('');
  const [emptyMessage, setEmptyMessage] = useState('');
  const [matchedItems, setMatchedItems] = useState<MatchedResultItem[]>([]);

  const publishedProducts = useMemo(
    () => products.filter(p => p.isPublished !== false),
    [products]
  );

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraLoading(false);
  }, []);

  const resetAll = useCallback(() => {
    stopCamera();
    setMode('pick');
    setCameraError('');
    setPreviewUrl('');
    setImageBase64('');
    setSearching(false);
    setHasSearched(false);
    setSearchError('');
    setDetectedLabel('');
    setEmptyMessage('');
    setMatchedItems([]);
  }, [stopCamera]);

  const closeModal = useCallback(() => {
    stopCamera();
    setActiveModal(null);
  }, [stopCamera, setActiveModal]);

  useEffect(() => {
    if (activeModal !== 'imageSearch') {
      stopCamera();
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      stopCamera();
    };
  }, [activeModal, closeModal, stopCamera]);

  if (activeModal !== 'imageSearch') return null;

  const startCamera = async (desiredFacing: 'environment' | 'user' = facingMode) => {
    setCameraError('');
    setSearchError('');
    setHasSearched(false);
    setMatchedItems([]);
    stopCamera();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        t(
          'এই ব্রাউজারে সরাসরি ক্যামেরা ব্যবহার করা যাচ্ছে না। অনুগ্রহ করে গ্যালারি থেকে ছবি আপলোড করুন অথবা নিচের ক্যামেরা বাটন ব্যবহার করুন।',
          'Live camera is not available in this browser. Please upload from gallery or use the native camera option below.'
        )
      );
      return;
    }

    setMode('camera');
    setCameraLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: desiredFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setFacingMode(desiredFacing);
    } catch (err: any) {
      stopCamera();
      setMode('pick');
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setCameraError(
        denied
          ? t(
              'ক্যামেরার অনুমতি দেওয়া হয়নি। গ্যালারি থেকে ছবি আপলোড করে পণ্য খুঁজতে পারেন।',
              'Camera permission was denied. You can still upload a photo from your gallery to search.'
            )
          : t(
              'ক্যামেরা চালু করা যায়নি। অনুগ্রহ করে গ্যালারি থেকে ছবি নির্বাচন করুন।',
              'Could not start camera. Please choose a photo from your gallery instead.'
            )
      );
    } finally {
      setCameraLoading(false);
    }
  };

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    let targetW = video.videoWidth;
    let targetH = video.videoHeight;
    if (targetW > MAX_OPTIMIZED_DIM || targetH > MAX_OPTIMIZED_DIM) {
      if (targetW >= targetH) {
        targetW = MAX_OPTIMIZED_DIM;
        targetH = Math.round((video.videoHeight * MAX_OPTIMIZED_DIM) / video.videoWidth);
      } else {
        targetH = MAX_OPTIMIZED_DIM;
        targetW = Math.round((video.videoWidth * MAX_OPTIMIZED_DIM) / video.videoHeight);
      }
    }
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, targetW, targetH);

    stopCamera();
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    setPreviewUrl(dataUrl);
    setImageBase64(dataUrl.replace(/^data:image\/jpeg;base64,/, ''));
    setImageMime('image/jpeg');
    setMode('preview');
    setHasSearched(false);
    setSearchError('');
    setMatchedItems([]);
    setDetectedLabel('');
    setEmptyMessage('');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const type = file.type.toLowerCase();
    if (!ACCEPTED_TYPES.has(type)) {
      setSearchError(
        t(
          'শুধুমাত্র JPG, JPEG, PNG অথবা WebP ছবি আপলোড করুন।',
          'Please select a JPG, JPEG, PNG, or WebP image.'
        )
      );
      return;
    }

    stopCamera();
    setCameraError('');
    setSearchError('');
    setHasSearched(false);
    setMatchedItems([]);
    setDetectedLabel('');
    setEmptyMessage('');

    try {
      const optimized = await optimizePhotoForSearch(file);
      setPreviewUrl(optimized.previewUrl);
      setImageBase64(optimized.base64);
      setImageMime(optimized.mimeType);
      setMode('preview');
    } catch {
      setSearchError(
        t(
          'ছবিটি পড়া যায়নি। অনুগ্রহ করে অন্য একটি ছবি নির্বাচন করুন।',
          'Could not read this image. Please try another photo.'
        )
      );
    }
  };

  const handleRunImageSearch = async () => {
    if (!imageBase64 || searching) return;
    setSearching(true);
    setSearchError('');
    setHasSearched(false);
    setMatchedItems([]);
    setDetectedLabel('');
    setEmptyMessage('');

    try {
      const catalogPayload = publishedProducts.slice(0, 120).map(p => ({
        id: p.id,
        name: p.name,
        nameBn: p.nameBn,
        category: p.category,
        subcategory: p.subcategory,
        price: p.price,
        stock: getAvailableStock(p),
        colors: p.colors,
        sizes: p.sizes,
        description: p.description,
      }));

      const res = await fetch('/api/image-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: imageMime,
          productsCatalog: catalogPayload,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
        errorBn?: string;
        detectedItem?: string;
        detectedItemBn?: string;
        message?: string;
        messageBn?: string;
        matches?: Array<{
          productId: string;
          confidence: number;
          reason?: string;
          reasonBn?: string;
        }>;
      } | null;
      if (!res.ok || !data?.success) {
        setSearchError(
          language === 'bn'
            ? data?.errorBn || 'এই মুহূর্তে ছবি দিয়ে সার্চ করা যায়নি। পণ্যের নাম লিখে খুঁজুন।'
            : data?.error || 'Could not search by image right now. Please try text search.'
        );
        return;
      }

      const productMap = new Map(publishedProducts.map(p => [p.id, p]));
      const verified: MatchedResultItem[] = [];
      for (const m of Array.isArray(data.matches) ? data.matches : []) {
        const prod = productMap.get(m.productId);
        if (!prod) continue;
        verified.push({
          product: prod,
          confidence: Number(m.confidence) || 0,
          reason: m.reason || '',
          reasonBn: m.reasonBn || '',
        });
      }

      setDetectedLabel(
        language === 'bn'
          ? data.detectedItemBn || data.detectedItem || ''
          : data.detectedItem || data.detectedItemBn || ''
      );
      setMatchedItems(verified);
      setHasSearched(true);
      if (verified.length === 0) {
        setEmptyMessage(
          language === 'bn'
            ? data.messageBn || 'আমাদের ক্যাটালগে এই ছবির সাথে মিলছে এমন কোনো পণ্য পাওয়া যায়নি।'
            : data.message || 'No closely matching products were found in our current catalog.'
        );
      }
    } catch {
      setSearchError(
        t(
          'সার্ভারের সাথে সংযোগ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন অথবা পণ্যের নাম লিখে খুঁজুন।',
          'Network error while analyzing image. Please retry or use text search.'
        )
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/65 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('ছবি দিয়ে পণ্য খুঁজুন', 'Search Products by Image')}
        className="bg-[#faf9f7] border border-[#e6e3dd] rounded-xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col shadow-lg my-auto"
      >
        {/* Modal Header */}
        <div className="bg-white border-b border-[#e6e3dd] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-[#08783D] flex items-center justify-center shrink-0">
              <Camera className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#111827] leading-tight truncate">
                {t('ছবি দিয়ে পণ্য খুঁজুন', 'Visual Product Search')}
              </h2>
              <p className="text-[11px] text-[#6b7280] truncate">
                {t(
                  'ছবি তুলুন অথবা গ্যালারি থেকে আপলোড করে মিল থাকা পণ্য খুঁজুন',
                  'Take a photo or upload an image to find matching products'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label={t('বন্ধ করুন', 'Close')}
            className="p-2 rounded-lg text-[#4b5563] hover:text-[#111827] hover:bg-[#faf9f7] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-4 sm:p-6 space-y-4">
          {/* Hidden File Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelected}
            className="hidden"
          />
          <input
            ref={mobileCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />

          {/* Privacy Note */}
          <div className="flex items-center gap-2 text-[11px] text-[#4b5563] bg-white border border-[#e6e3dd] rounded-lg px-3 py-2">
            <ShieldCheck className="w-4 h-4 text-[#08783D] shrink-0" />
            <span>
              {t(
                'আপনার ছবি শুধু মিল থাকা পণ্য খোঁজার জন্য ব্যবহার করা হয়—কোথাও সংরক্ষণ করা হয় না।',
                'Your photo is processed only to find matching products and is never saved.'
              )}
            </span>
          </div>

          {/* Mode: Pick Option */}
          {mode === 'pick' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => startCamera('environment')}
                className="bg-white hover:bg-[#f0fdf4] border border-[#e6e3dd] hover:border-[#08783D] rounded-xl p-6 text-center space-y-2.5 transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-full bg-[#f0fdf4] border border-[#bbf7d0] text-[#08783D] flex items-center justify-center mx-auto">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111827]">
                    {t('ক্যামেরা দিয়ে ছবি তুলুন', 'Take Photo with Camera')}
                  </p>
                  <p className="text-xs text-[#6b7280] mt-1">
                    {t(
                      'অনুমতি দিয়ে সরাসরি পণ্যের ছবি তুলুন',
                      'Uses your camera only after you grant permission'
                    )}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="bg-white hover:bg-[#fff7ed] border border-[#e6e3dd] hover:border-[#F07818] rounded-xl p-6 text-center space-y-2.5 transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-full bg-[#fff7ed] border border-[#fed7aa] text-[#F07818] flex items-center justify-center mx-auto">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111827]">
                    {t('গ্যালারি থেকে ছবি আপলোড', 'Upload from Gallery')}
                  </p>
                  <p className="text-xs text-[#6b7280] mt-1">
                    JPG, JPEG, PNG, WebP
                  </p>
                </div>
              </button>
            </div>
          )}

          {/* Camera Error Alert + Fallback */}
          {cameraError && (
            <div className="bg-[#fffbeb] border border-[#fde68a] text-[#92400e] rounded-lg p-3 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{cameraError}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-white border border-[#fde68a] text-[#92400e] font-semibold px-3 py-1.5 rounded-lg text-[11px] cursor-pointer"
                >
                  {t('গ্যালারি খুলুন', 'Choose from Gallery')}
                </button>
                <button
                  type="button"
                  onClick={() => mobileCameraInputRef.current?.click()}
                  className="bg-white border border-[#fde68a] text-[#92400e] font-semibold px-3 py-1.5 rounded-lg text-[11px] cursor-pointer"
                >
                  {t('ডিভাইস ক্যামেরা খুলুন', 'Open Device Camera')}
                </button>
              </div>
            </div>
          )}

          {/* Mode: Live Camera */}
          {mode === 'camera' && (
            <div className="bg-white border border-[#e6e3dd] rounded-xl overflow-hidden space-y-3 p-3">
              <div className="relative bg-[#0f172a] rounded-lg overflow-hidden aspect-[4/3] max-h-[380px] mx-auto flex items-center justify-center">
                {cameraLoading && (
                  <div className="text-white text-xs flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{t('ক্যামেরা চালু হচ্ছে...', 'Starting camera...')}</span>
                  </div>
                )}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  disabled={cameraLoading}
                  className="bg-[#08783D] hover:bg-[#066232] disabled:opacity-50 text-white text-xs sm:text-sm font-bold px-5 py-2.5 rounded-lg inline-flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{t('ছবি তুলুন', 'Capture Photo')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => startCamera(facingMode === 'environment' ? 'user' : 'environment')}
                  className="bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] text-xs font-semibold px-3 py-2.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <SwitchCamera className="w-4 h-4" />
                  <span>{t('ক্যামেরা বদলান', 'Flip')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setMode('pick');
                  }}
                  className="bg-white border border-[#e6e3dd] text-[#4b5563] text-xs font-semibold px-3 py-2.5 rounded-lg cursor-pointer"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
              </div>
            </div>
          )}

          {/* Mode: Preview & Search Trigger */}
          {mode === 'preview' && previewUrl && (
            <div className="bg-white border border-[#e6e3dd] rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row gap-4 items-center">
              <div className="w-full sm:w-48 aspect-square rounded-lg border border-[#e6e3dd] bg-[#faf9f7] overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={previewUrl}
                  alt={t('নির্বাচিত ছবির প্রিভিউ', 'Selected photo preview')}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
                <div>
                  <p className="text-sm font-bold text-[#111827] flex items-center justify-center sm:justify-start gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#08783D]" />
                    <span>{t('ছবি প্রস্তুত আছে', 'Photo Ready to Search')}</span>
                  </p>
                  <p className="text-xs text-[#6b7280] mt-1">
                    {t(
                      'সার্চ বাটনে ক্লিক করলে আমাদের প্রকৃত পণ্য তালিকা থেকে মিল থাকা পণ্য খোঁজা হবে।',
                      'Click Search to compare against our real product catalog.'
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={handleRunImageSearch}
                    disabled={searching}
                    className="bg-[#08783D] hover:bg-[#066232] disabled:opacity-60 text-white text-xs sm:text-sm font-bold px-5 py-2.5 rounded-lg inline-flex items-center gap-2 cursor-pointer"
                  >
                    {searching ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>{t('মিল খোঁজা হচ্ছে...', 'Searching catalog...')}</span>
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" />
                        <span>{t('একই রকম পণ্য খুঁজুন', 'Search Similar Products')}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => startCamera('environment')}
                    disabled={searching}
                    className="bg-[#faf9f7] hover:bg-[#f0ede7] border border-[#e6e3dd] text-[#111827] text-xs font-semibold px-3 py-2.5 rounded-lg cursor-pointer"
                  >
                    {t('আবার ছবি তুলুন', 'Retake')}
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={searching}
                    className="bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-[#374151] text-xs font-semibold px-3 py-2.5 rounded-lg cursor-pointer"
                  >
                    {t('অন্য ছবি', 'Change Photo')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Error Banner with fallback to Text Search */}
          {searchError && (
            <div className="bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] rounded-xl p-3.5 text-xs space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{searchError}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal('search')}
                  className="bg-white border border-[#fecaca] text-[#991b1b] font-semibold px-3 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{t('পণ্যের নাম লিখে খুঁজুন', 'Use Text Search Instead')}</span>
                </button>
                {previewUrl && (
                  <button
                    type="button"
                    onClick={handleRunImageSearch}
                    className="bg-[#991b1b] text-white font-semibold px-3 py-1.5 rounded-lg text-[11px] cursor-pointer"
                  >
                    {t('আবার চেষ্টা করুন', 'Try Again')}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Results Section */}
          {hasSearched && (
            <section className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#e6e3dd]">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    {t(
                      `পাওয়া গেছে ${toLocalizedDigits(String(matchedItems.length), language)}টি সম্ভাব্য পণ্য`,
                      `${matchedItems.length} Matching Product${matchedItems.length === 1 ? '' : 's'}`
                    )}
                  </h3>
                  {detectedLabel && (
                    <p className="text-[11px] text-[#6b7280] mt-0.5">
                      {t('শনাক্তকৃত পণ্য:', 'Detected in photo:')}{' '}
                      <strong className="text-[#111827]">{detectedLabel}</strong>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-xs font-semibold text-[#08783D] hover:underline cursor-pointer"
                >
                  {t('নতুন ছবি দিয়ে খুঁজুন', 'Search Another Photo')}
                </button>
              </div>

              {matchedItems.length === 0 ? (
                <div className="bg-white border border-[#e6e3dd] rounded-xl p-6 text-center space-y-2.5">
                  <Package className="w-8 h-8 text-[#9ca3af] mx-auto" />
                  <p className="text-sm font-semibold text-[#111827]">
                    {t('কোনো মিল পাওয়া যায়নি', 'No matching products found')}
                  </p>
                  <p className="text-xs text-[#6b7280] max-w-md mx-auto">
                    {emptyMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveModal('search')}
                    className="inline-flex items-center gap-1.5 bg-[#08783D] text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{t('নাম লিখে খুঁজুন', 'Try Text Search')}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {matchedItems.map(item => (
                    <div key={item.product.id} className="flex flex-col space-y-1">
                      <div className="text-[10px] font-semibold text-[#08783D] px-0.5 truncate tabular-nums">
                        {t(
                          `মিল: ${toLocalizedDigits(String(item.confidence), language)}%`,
                          `${item.confidence}% match`
                        )}
                        {(language === 'bn' ? item.reasonBn : item.reason)
                          ? ` · ${language === 'bn' ? item.reasonBn : item.reason}`
                          : ''}
                      </div>
                      <ProductCard product={item.product} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
