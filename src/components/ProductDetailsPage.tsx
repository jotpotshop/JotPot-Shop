import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  Package,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { Product } from '../types';
import { useShop } from '../context/ShopContext';
import { fetchSingleProductFromFirestore } from '../lib/firebase';
import { getAvailableStock, getStockStatusInfo } from '../utils/inventory';
import { renderFormattedDescription } from '../utils/sanitizeHtml';
import { buildCategoryUrl, navigateTo } from '../utils/navigation';
import { ProductCard } from './ProductCard';

interface GalleryItem {
  id: string;
  url: string;
  thumbnailUrl: string;
  isPrimary: boolean;
}

interface ProductDetailsPageProps {
  productId: string;
}

function buildOrderedGallery(product: Product): GalleryItem[] {
  const seen = new Set<string>();
  const items: GalleryItem[] = [];

  if (Array.isArray(product.productImages) && product.productImages.length > 0) {
    const sorted = [...product.productImages].sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1;
      if (!a.isPrimary && b.isPrimary) return 1;
      return (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
    });
    for (const meta of sorted) {
      const url = (meta.imageUrl || '').trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      items.push({
        id: meta.imageId || url,
        url,
        thumbnailUrl: (meta.thumbnailUrl || '').trim() || url,
        isPrimary: Boolean(meta.isPrimary),
      });
    }
  }

  if (Array.isArray(product.images)) {
    for (let i = 0; i < product.images.length; i++) {
      const url = (product.images[i] || '').trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      items.push({
        id: `legacy-${i}-${url}`,
        url,
        thumbnailUrl: url,
        isPrimary: items.length === 0,
      });
    }
  }

  return items.slice(0, 10);
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({ productId }) => {
  const {
    products,
    productsLoaded,
    categories,
    language,
    t,
    formatPrice,
    addToCart,
    startBuyNow,
    toggleWishlist,
    isInWishlist,
    setActiveModal,
    addToRecentlyViewed,
    websiteSettings,
  } = useShop();

  const localProduct = useMemo(
    () => products.find(p => p.id === productId || (p.slug && p.slug === productId)) || null,
    [products, productId]
  );

  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [fetchStatus, setFetchStatus] = useState<'idle' | 'loading' | 'found' | 'not_found' | 'error'>('idle');
  const [fetchErrorMsg, setFetchErrorMsg] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState(0);

  // Gallery / Lightbox / Zoom state
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  // Variant / purchase state
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'details' | 'specs' | 'reviews'>('details');
  const [copiedLink, setCopiedLink] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Touch swipe tracking
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  const product = localProduct || fetchedProduct;

  // Reset UI state when productId changes
  useEffect(() => {
    setSelectedIdx(0);
    setFailedImages({});
    setLightboxOpen(false);
    setZoomActive(false);
    setSelectedColor('');
    setSelectedSize('');
    setQuantity(1);
    setActiveTab('details');
    setCopiedLink(false);
    setAddedFeedback(false);
    setFetchedProduct(null);
    setFetchErrorMsg('');
    setFetchStatus('idle');
  }, [productId]);

  // Direct Firestore lookup when product is not yet available locally (direct link / refresh)
  useEffect(() => {
    if (localProduct && reloadNonce === 0) {
      setFetchStatus('found');
      return;
    }

    let cancelled = false;
    setFetchStatus('loading');
    setFetchErrorMsg('');

    fetchSingleProductFromFirestore(productId).then(result => {
      if (cancelled) return;
      if (result.status === 'found') {
        setFetchedProduct(result.product);
        setFetchStatus('found');
      } else if (result.status === 'error') {
        setFetchErrorMsg(result.error || '');
        setFetchStatus('error');
      } else {
        setFetchStatus('not_found');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [productId, localProduct, reloadNonce]);

  // Track recently viewed & page title
  useEffect(() => {
    if (!product || product.isPublished === false) return;
    addToRecentlyViewed(product.id);
    const titleName = language === 'bn' ? product.nameBn || product.name : product.name || product.nameBn;
    document.title = `${titleName} | ${websiteSettings.storeName || 'JotPotShop'}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, product?.isPublished, language, websiteSettings.storeName]);

  const gallery = useMemo(() => (product ? buildOrderedGallery(product) : []), [product]);

  // Clamp selectedIdx if gallery shrinks
  useEffect(() => {
    if (selectedIdx >= gallery.length && gallery.length > 0) {
      setSelectedIdx(0);
    }
  }, [gallery.length, selectedIdx]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!lightboxOpen || gallery.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowRight') {
        setSelectedIdx(prev => (prev + 1) % gallery.length);
      } else if (e.key === 'ArrowLeft') {
        setSelectedIdx(prev => (prev - 1 + gallery.length) % gallery.length);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, gallery.length]);

  const handleBackNavigation = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    } else if (product?.category) {
      navigateTo(buildCategoryUrl(product.category));
    } else {
      navigateTo('/');
    }
  };

  // Loading state
  if (!product && (fetchStatus === 'idle' || fetchStatus === 'loading' || (!productsLoaded && fetchStatus !== 'error' && fetchStatus !== 'not_found'))) {
    return (
      <div className="my-6 sm:my-8" aria-busy="true">
        <div className="h-5 w-48 bg-gray-200/70 rounded animate-pulse mb-5" />
        <div className="bg-white rounded-2xl border border-[#e6e3dd] p-4 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10">
          <div className="space-y-3">
            <div className="aspect-square w-full bg-[#faf9f7] rounded-xl border border-[#e6e3dd] animate-pulse" />
            <div className="flex gap-2">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="w-16 h-16 rounded-lg bg-[#faf9f7] border border-[#e6e3dd] animate-pulse" />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div className="h-4 w-32 bg-gray-200/70 rounded animate-pulse" />
            <div className="h-8 w-3/4 bg-gray-200/70 rounded animate-pulse" />
            <div className="h-10 w-40 bg-gray-200/70 rounded animate-pulse" />
            <div className="h-5 w-52 bg-gray-200/70 rounded animate-pulse" />
            <div className="h-24 w-full bg-[#faf9f7] rounded-xl border border-[#e6e3dd] animate-pulse" />
            <div className="grid grid-cols-2 gap-3 pt-4">
              <div className="h-12 bg-gray-200/70 rounded-xl animate-pulse" />
              <div className="h-12 bg-gray-200/70 rounded-xl animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Firestore error state
  if (!product && fetchStatus === 'error') {
    return (
      <div className="my-12 max-w-lg mx-auto bg-white rounded-2xl border border-[#e6e3dd] p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-[#881337] border border-rose-100 flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-semibold text-[#111827] mb-2">
          {t('পণ্যের তথ্য লোড করা যায়নি', 'Unable to load product')}
        </h1>
        <p className="text-sm text-gray-600 mb-6 leading-relaxed">
          {t(
            'ইন্টারনেট সংযোগ বা সার্ভার সমস্যার কারণে তথ্যটি পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
            'We could not fetch this product right now. Please try again.'
          )}
          {fetchErrorMsg ? (
            <span className="block text-xs text-gray-400 mt-2 break-words">{fetchErrorMsg}</span>
          ) : null}
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
          <button
            onClick={() => setReloadNonce(n => n + 1)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#111827] hover:bg-[#1f2937] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t('পুনরায় চেষ্টা করুন', 'Retry')}</span>
          </button>
          <button
            onClick={() => navigateTo('/')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-[#111827] text-xs font-semibold rounded-xl cursor-pointer transition-colors"
          >
            <span>{t('হোমপেজে ফিরে যান', 'Return Home')}</span>
          </button>
        </div>
      </div>
    );
  }

  // Not found or unpublished
  if (!product || product.isPublished === false) {
    const isUnpublished = product && product.isPublished === false;
    return (
      <div className="my-12 max-w-lg mx-auto bg-white rounded-2xl border border-[#e6e3dd] p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#faf9f7] text-gray-500 border border-[#e6e3dd] flex items-center justify-center mx-auto mb-4">
          <Package className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-semibold text-[#111827] mb-2">
          {isUnpublished
            ? t('এই পণ্যটি বর্তমানে উপলব্ধ নয়', 'This product is currently unavailable')
            : t('পণ্যটি পাওয়া যায়নি', 'Product not found')}
        </h1>
        <p className="text-sm text-gray-600 mb-6 leading-relaxed">
          {isUnpublished
            ? t(
                'পণ্যটি সাময়িকভাবে স্টোর থেকে সরানো হয়েছে। অনুগ্রহ করে অন্যান্য পণ্য দেখুন।',
                'This item is temporarily unpublished. Please explore our other collections.'
              )
            : t(
                'আপনি যে পণ্যের লিংকে প্রবেশ করেছেন তা খুঁজে পাওয়া যায়নি বা সরানো হয়ে থাকতে পারে।',
                'The product link you opened does not exist or may have been removed.'
              )}
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
          <a
            href={buildCategoryUrl('all')}
            onClick={e => {
              e.preventDefault();
              navigateTo(buildCategoryUrl('all'));
            }}
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] bg-[#881337] hover:bg-[#6d0f2c] text-white text-xs font-semibold rounded-xl transition-colors"
          >
            {t('সব পণ্য দেখুন', 'Browse All Products')}
          </a>
          <a
            href="/"
            onClick={e => {
              e.preventDefault();
              navigateTo('/');
            }}
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-[#111827] text-xs font-semibold rounded-xl transition-colors"
          >
            {t('হোমপেজে ফিরে যান', 'Return Home')}
          </a>
        </div>
      </div>
    );
  }

  const currentColor = selectedColor || product.colors?.[0] || '';
  const currentSize = selectedSize || product.sizes?.[0] || '';
  const availableStock = getAvailableStock(product, currentColor, currentSize);
  const stockInfo = getStockStatusInfo(product, currentColor, currentSize, language);
  const isOutOfStock = stockInfo.isOutOfStock;
  const isLowStock = stockInfo.isLowStock;
  const validQuantity = isOutOfStock ? 0 : Math.min(Math.max(1, quantity), availableStock);
  const isWished = isInWishlist(product.id);

  const categoryObj = categories.find(c => c.id === product.category);
  const categoryLabel = categoryObj
    ? language === 'bn' ? categoryObj.nameBn : categoryObj.name
    : language === 'bn' ? product.categoryBn || product.category : product.category;

  const displayName = language === 'bn' ? product.nameBn || product.name : product.name || product.nameBn;
  const descriptionText = language === 'bn'
    ? (product.descriptionBn || product.description || '').trim()
    : (product.description || product.descriptionBn || '').trim();
  const specsEntries = Object.entries(product.specifications || {}).filter(
    ([k, v]) => k.trim() !== '' && String(v ?? '').trim() !== ''
  );
  const realReviews = Array.isArray(product.reviews) ? product.reviews : [];
  const hasRealReviews = realReviews.length > 0;
  const averageRating = hasRealReviews
    ? (realReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / realReviews.length).toFixed(1)
    : null;

  const deliveryText = (language === 'bn' ? product.deliveryDaysBn : product.deliveryDays) || product.deliveryDaysBn || product.deliveryDays || '';
  const returnText = (language === 'bn' ? product.returnPolicyBn : product.returnPolicy) || product.returnPolicyBn || product.returnPolicy || '';
  const warrantyText = (language === 'bn' ? product.warrantyBn : product.warranty) || product.warrantyBn || product.warranty || '';
  const hasFulfillmentInfo = Boolean(deliveryText.trim() || returnText.trim() || warrantyText.trim());

  const saveAmount = product.oldPrice && product.oldPrice > product.price
    ? product.oldPrice - product.price
    : 0;
  const discountPct = product.oldPrice && product.oldPrice > product.price
    ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
    : product.discountPercent && product.discountPercent > 0
    ? product.discountPercent
    : 0;

  const relatedProducts = products
    .filter(p => p.isPublished !== false && p.id !== product.id && p.category === product.category)
    .slice(0, 4);

  const activeImage = gallery[selectedIdx] || gallery[0] || null;
  const activeImageBroken = Boolean(failedImages[selectedIdx]);

  const goPrev = () => {
    if (gallery.length <= 1) return;
    setSelectedIdx(prev => (prev - 1 + gallery.length) % gallery.length);
  };

  const goNext = () => {
    if (gallery.length <= 1) return;
    setSelectedIdx(prev => (prev + 1) % gallery.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchEndX.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 45) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const handleMouseMoveZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const handleAddToCart = () => {
    if (isOutOfStock || validQuantity <= 0) return;
    const added = addToCart(product, validQuantity, currentColor, currentSize);
    if (added) {
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 1800);
      setActiveModal('cart');
    }
  };

  const handleBuyNow = () => {
    if (isOutOfStock || validQuantity <= 0) return;
    startBuyNow(product, validQuantity, currentColor, currentSize);
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const availableTabs: Array<{ id: 'details' | 'specs' | 'reviews'; label: string }> = [
    ...(descriptionText ? [{ id: 'details' as const, label: t('পণ্যের বিবরণ', 'Description') }] : []),
    ...(specsEntries.length > 0 ? [{ id: 'specs' as const, label: t('স্পেসিফিকেশন', 'Specifications') }] : []),
    { id: 'reviews' as const, label: t(`কাস্টমার রিভিউ (${realReviews.length})`, `Reviews (${realReviews.length})`) },
  ];

  const effectiveTab = availableTabs.some(tab => tab.id === activeTab)
    ? activeTab
    : availableTabs[0]?.id || 'reviews';

  return (
    <div className="my-4 sm:my-6 pb-20 md:pb-6">
      {/* Top Breadcrumb & Back */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-gray-500 min-w-0">
          <button
            type="button"
            onClick={handleBackNavigation}
            className="inline-flex items-center gap-1 text-[#111827] hover:text-[#881337] font-medium mr-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('পিছনে', 'Back')}</span>
          </button>
          <span className="text-gray-300">|</span>
          <a
            href="/"
            onClick={e => {
              e.preventDefault();
              navigateTo('/');
            }}
            className="hover:text-[#881337] transition-colors"
          >
            {t('হোম', 'Home')}
          </a>
          {product.category && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <a
                href={buildCategoryUrl(product.category)}
                onClick={e => {
                  e.preventDefault();
                  navigateTo(buildCategoryUrl(product.category));
                }}
                className="hover:text-[#881337] transition-colors truncate max-w-[160px]"
              >
                {categoryLabel}
              </a>
            </>
          )}
          {product.subcategory && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0 hidden sm:inline" />
              <a
                href={buildCategoryUrl(product.category, { sub: product.subcategory })}
                onClick={e => {
                  e.preventDefault();
                  navigateTo(buildCategoryUrl(product.category, { sub: product.subcategory }));
                }}
                className="hover:text-[#881337] transition-colors hidden sm:inline truncate max-w-[160px]"
              >
                {language === 'bn' ? product.subcategoryBn || product.subcategory : product.subcategory}
              </a>
            </>
          )}
        </nav>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl bg-white border border-[#e6e3dd] hover:border-gray-400 text-xs font-medium text-gray-700 cursor-pointer shrink-0 transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{copiedLink ? t('লিংক কপি হয়েছে', 'Link copied') : t('শেয়ার', 'Share')}</span>
        </button>
      </div>

      {/* Main Product Container */}
      <div className="bg-white rounded-2xl border border-[#e6e3dd] p-4 sm:p-7 lg:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 lg:gap-10">
        {/* Left Column: Image Gallery */}
        <div className="space-y-3.5 min-w-0">
          <div
            className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#faf9f7] border border-[#e6e3dd] flex items-center justify-center select-none group"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onMouseEnter={() => {
              if (activeImage && !activeImageBroken) setZoomActive(true);
            }}
            onMouseLeave={() => setZoomActive(false)}
            onMouseMove={handleMouseMoveZoom}
          >
            {activeImage && !activeImageBroken ? (
              <img
                src={activeImage.url}
                alt={displayName}
                loading="eager"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                onClick={() => setLightboxOpen(true)}
                onError={() => setFailedImages(prev => ({ ...prev, [selectedIdx]: true }))}
                className="w-full h-full object-cover object-center cursor-zoom-in transition-transform duration-150"
                style={
                  zoomActive
                    ? {
                        transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        transform: 'scale(1.65)',
                      }
                    : undefined
                }
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-gray-400 p-8 text-center">
                <Package className="w-14 h-14 mb-2.5 text-gray-300 stroke-[1.5]" />
                <span className="text-xs font-medium text-gray-500">
                  {t('ছবি উপলব্ধ নেই', 'No image available')}
                </span>
              </div>
            )}

            {/* Status / Discount badge */}
            {isOutOfStock ? (
              <span className="absolute top-3 left-3 bg-[#111827] text-white text-[11px] font-semibold px-2.5 py-1 rounded-md pointer-events-none">
                {t('স্টক আউট', 'Out of Stock')}
              </span>
            ) : discountPct > 0 ? (
              <span className="absolute top-3 left-3 bg-[#881337] text-white text-[11px] font-semibold px-2.5 py-1 rounded-md tabular-nums pointer-events-none">
                -{discountPct}%
              </span>
            ) : null}

            {/* Fullscreen trigger */}
            {activeImage && !activeImageBroken && (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={t('ছবি বড় করে দেখুন', 'Open fullscreen viewer')}
                className="absolute bottom-3 right-3 bg-white/95 hover:bg-white border border-[#e6e3dd] text-[#111827] p-2 rounded-lg shadow-xs cursor-pointer transition-colors"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}

            {/* Counter badge when multiple images */}
            {gallery.length > 1 && (
              <span className="absolute bottom-3 left-3 bg-[#111827]/75 text-white text-[11px] font-medium px-2.5 py-1 rounded-md tabular-nums pointer-events-none">
                {selectedIdx + 1} / {gallery.length}
              </span>
            )}

            {/* Prev/Next arrows for multiple images */}
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    goPrev();
                  }}
                  aria-label={t('আগের ছবি', 'Previous image')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#e6e3dd] text-[#111827] flex items-center justify-center shadow-xs cursor-pointer transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    goNext();
                  }}
                  aria-label={t('পরের ছবি', 'Next image')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#e6e3dd] text-[#111827] flex items-center justify-center shadow-xs cursor-pointer transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Thumbnail Strip (only shown when > 1 image) */}
          {gallery.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {gallery.map((item, idx) => {
                const isActive = idx === selectedIdx;
                const thumbBroken = Boolean(failedImages[idx]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    aria-label={t(`ছবি ${idx + 1}`, `Image ${idx + 1}`)}
                    className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl overflow-hidden border shrink-0 bg-[#faf9f7] flex items-center justify-center cursor-pointer transition-all ${
                      isActive
                        ? 'border-[#111827] ring-1 ring-[#111827]'
                        : 'border-[#e6e3dd] opacity-75 hover:opacity-100 hover:border-gray-400'
                    }`}
                  >
                    {!thumbBroken ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={`${displayName} ${idx + 1}`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages(prev => ({ ...prev, [idx]: true }))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-5 h-5 text-gray-300" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Fulfillment & Policies (only non-empty real fields) */}
          {hasFulfillmentInfo && (
            <div className="bg-[#faf9f7] rounded-xl p-4 space-y-2.5 border border-[#e6e3dd] text-xs text-gray-700">
              {deliveryText.trim() && (
                <div className="flex items-start gap-2.5 text-[#111827] font-medium">
                  <Truck className="w-4 h-4 text-[#881337] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{deliveryText}</span>
                </div>
              )}
              {returnText.trim() && (
                <div className="flex items-start gap-2.5">
                  <RotateCcw className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{returnText}</span>
                </div>
              )}
              {warrantyText.trim() && (
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#111827] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{warrantyText}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Product Info & Purchase Controls */}
        <div className="flex flex-col space-y-5 min-w-0">
          <div>
            {/* Brand & Real Rating */}
            {(product.brand?.trim() || hasRealReviews) && (
              <div className="flex items-center justify-between gap-2 mb-2 text-xs text-gray-500">
                {product.brand?.trim() ? (
                  <span>
                    {t('ব্র্যান্ড:', 'Brand:')}{' '}
                    <strong className="text-[#111827] font-semibold">{product.brand}</strong>
                  </span>
                ) : (
                  <span />
                )}
                {hasRealReviews && averageRating && (
                  <div className="flex items-center gap-1 text-[#111827] font-semibold tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    <span>{averageRating}</span>
                    <span className="text-gray-500 font-normal">({realReviews.length})</span>
                  </div>
                )}
              </div>
            )}

            <h1 className="font-editorial text-2xl sm:text-[28px] font-semibold text-[#111827] leading-[1.35]">
              {displayName}
            </h1>

            {product.sku?.trim() && (
              <p className="text-xs text-gray-500 mt-1.5 tabular-nums">
                SKU: <span className="font-mono text-gray-700">{product.sku}</span>
              </p>
            )}

            {/* Price */}
            <div className="mt-4 flex flex-wrap items-baseline gap-3 tabular-nums">
              <span className="text-2xl sm:text-3xl font-bold text-[#111827]">
                {formatPrice(product.price)}
              </span>
              {product.oldPrice && product.oldPrice > product.price && (
                <span className="text-base text-gray-400 line-through">
                  {formatPrice(product.oldPrice)}
                </span>
              )}
              {saveAmount > 0 && (
                <span className="text-xs font-semibold text-[#881337]">
                  {t(
                    `সাশ্রয় ${formatPrice(saveAmount)}`,
                    `Save ${formatPrice(saveAmount)}`
                  )}
                </span>
              )}
            </div>

            {/* Real Stock Status */}
            <div className="mt-3">
              {isOutOfStock ? (
                <span className="inline-flex items-center gap-1.5 text-[#881337] text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{t('বর্তমানে স্টক নেই', 'Currently out of stock')}</span>
                </span>
              ) : isLowStock ? (
                <span className="inline-flex items-center gap-1.5 text-amber-800 text-xs font-semibold tabular-nums">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{t(`মাত্র ${availableStock}টি স্টকে আছে`, `Only ${availableStock} left in stock`)}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#15803d] text-xs font-semibold tabular-nums">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{t(`স্টকে আছে (${availableStock}টি উপলব্ধ)`, `In stock (${availableStock} available)`)}</span>
                </span>
              )}
            </div>
          </div>

          {/* Color Variants */}
          {Array.isArray(product.colors) && product.colors.length > 0 && (
            <div className="pt-4 border-t border-gray-100">
              <div className="flex items-center justify-between text-xs font-semibold text-[#111827] mb-2.5">
                <span>{t('রং নির্বাচন করুন:', 'Select Color:')}</span>
                <span className="text-[#881337]">{currentColor}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.colors.map(col => {
                  const colStock = getAvailableStock(product, col, currentSize || undefined);
                  const colOut = colStock <= 0;
                  const active = currentColor === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => {
                        setSelectedColor(col);
                        const nextStock = getAvailableStock(product, col, currentSize || undefined);
                        setQuantity(q => (nextStock <= 0 ? 1 : Math.min(q, nextStock)));
                      }}
                      className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border transition-colors cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'border-[#111827] bg-[#111827] text-white'
                          : colOut
                          ? 'border-[#e6e3dd] bg-[#faf9f7] text-gray-400'
                          : 'border-[#e6e3dd] bg-white text-[#111827] hover:border-gray-400'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{col}</span>
                      {colOut && <span className="text-[10px] opacity-80">({t('শেষ', 'Out')})</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Variants */}
          {Array.isArray(product.sizes) && product.sizes.length > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#111827] mb-2.5">
                <span>{t('সাইজ নির্বাচন করুন:', 'Select Size:')}</span>
                <span className="text-[#881337]">{currentSize}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map(sz => {
                  const szStock = getAvailableStock(product, currentColor || undefined, sz);
                  const szOut = szStock <= 0;
                  const active = currentSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setSelectedSize(sz);
                        const nextStock = getAvailableStock(product, currentColor || undefined, sz);
                        setQuantity(q => (nextStock <= 0 ? 1 : Math.min(q, nextStock)));
                      }}
                      className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border transition-colors cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'border-[#111827] bg-[#111827] text-white'
                          : szOut
                          ? 'border-[#e6e3dd] bg-[#faf9f7] text-gray-400'
                          : 'border-[#e6e3dd] bg-white text-[#111827] hover:border-gray-400'
                      }`}
                    >
                      <span>{sz}</span>
                      {szOut && <span className="text-[10px] opacity-80">({t('শেষ', 'Out')})</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity Picker */}
          <div className="flex items-center gap-3 pt-2">
            <span className="text-xs font-semibold text-[#111827]">{t('পরিমাণ:', 'Quantity:')}</span>
            <div className="inline-flex items-center border border-[#e6e3dd] rounded-xl overflow-hidden bg-[#faf9f7]">
              <button
                type="button"
                disabled={isOutOfStock || validQuantity <= 1}
                onClick={() => setQuantity(Math.max(1, validQuantity - 1))}
                aria-label={t('পরিমাণ কমান', 'Decrease quantity')}
                className={`px-3.5 py-2 min-h-[42px] text-base font-semibold transition-colors ${
                  isOutOfStock || validQuantity <= 1
                    ? 'text-gray-300 cursor-not-allowed'
                    : 'text-[#111827] hover:bg-gray-200/70 cursor-pointer'
                }`}
              >
                −
              </button>
              <span className={`px-4 py-2 text-sm font-bold bg-white tabular-nums ${isOutOfStock ? 'text-gray-400' : 'text-[#111827]'}`}>
                {validQuantity}
              </span>
              <button
                type="button"
                disabled={isOutOfStock || validQuantity >= availableStock}
                onClick={() => setQuantity(Math.min(availableStock, validQuantity + 1))}
                aria-label={t('পরিমাণ বাড়ান', 'Increase quantity')}
                className={`px-3.5 py-2 min-h-[42px] text-base font-semibold transition-colors ${
                  isOutOfStock || validQuantity >= availableStock
                    ? 'text-gray-300 cursor-not-allowed'
                    : 'text-[#111827] hover:bg-gray-200/70 cursor-pointer'
                }`}
              >
                +
              </button>
            </div>
            {availableStock > 0 && (
              <span className="text-xs text-gray-500 tabular-nums">
                {t(`সর্বোচ্চ ${availableStock}টি`, `Max ${availableStock}`)}
              </span>
            )}
          </div>

          {/* Primary Purchase Buttons */}
          <div className="space-y-2.5 pt-4 border-t border-[#e6e3dd]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className={`w-full font-semibold text-sm py-3 min-h-[48px] rounded-xl flex items-center justify-center gap-2 border transition-colors ${
                  isOutOfStock
                    ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-[#faf9f7] border-[#e6e3dd] hover:border-[#111827] text-[#111827] cursor-pointer'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>
                  {isOutOfStock
                    ? t('স্টক আউট', 'Out of Stock')
                    : addedFeedback
                    ? t('ব্যাগে যোগ হয়েছে', 'Added to Cart')
                    : t('ব্যাগে যোগ করুন', 'Add to Cart')}
                </span>
              </button>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleBuyNow}
                className={`w-full font-semibold text-sm py-3 min-h-[48px] rounded-xl flex items-center justify-center gap-2 transition-colors ${
                  isOutOfStock
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-[#881337] hover:bg-[#6d0f2c] text-white cursor-pointer'
                }`}
              >
                <span>{isOutOfStock ? t('স্টক নেই', 'Unavailable') : t('এখনই কিনুন', 'Buy Now')}</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-[#881337] py-2 cursor-pointer transition-colors"
              >
                <Heart className={`w-4 h-4 ${isWished ? 'fill-[#881337] text-[#881337]' : ''}`} />
                <span>
                  {isWished
                    ? t('উইশলিস্ট থেকে বাদ দিন', 'Remove from Wishlist')
                    : t('উইশলিস্টে রাখুন', 'Save to Wishlist')}
                </span>
              </button>

              {product.sellerName?.trim() && (
                <div className="inline-flex items-center gap-1.5 text-xs text-gray-500">
                  <Store className="w-3.5 h-3.5 text-gray-400" />
                  <span>{product.sellerName}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Details / Specifications / Reviews Section */}
      <div className="mt-6 bg-white rounded-2xl border border-[#e6e3dd] overflow-hidden">
        <div className="flex items-center border-b border-[#e6e3dd] px-4 sm:px-7 bg-[#faf9f7] gap-6 overflow-x-auto scrollbar-none">
          {availableTabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                effectiveTab === tab.id
                  ? 'border-[#881337] text-[#881337]'
                  : 'border-transparent text-gray-500 hover:text-[#111827]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-7">
          {effectiveTab === 'details' && descriptionText && (
            <div className="rich-description-preview text-sm text-[#374151] leading-[1.8] max-w-4xl">
              {renderFormattedDescription(descriptionText)}
            </div>
          )}

          {effectiveTab === 'specs' && specsEntries.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              {specsEntries.map(([key, val]) => (
                <div
                  key={key}
                  className="bg-[#faf9f7] px-4 py-3 rounded-xl border border-[#e6e3dd] flex justify-between gap-4"
                >
                  <span className="text-gray-500 font-medium">{key}</span>
                  <span className="text-[#111827] font-semibold text-right">{val}</span>
                </div>
              ))}
            </div>
          )}

          {effectiveTab === 'reviews' && (
            <div className="space-y-3">
              {realReviews.length === 0 ? (
                <p className="text-xs sm:text-sm text-gray-500 text-center py-6">
                  {t(
                    'এই পণ্যের জন্য এখনো কোনো কাস্টমার রিভিউ যুক্ত হয়নি।',
                    'No customer reviews have been added for this product yet.'
                  )}
                </p>
              ) : (
                realReviews.map(rev => (
                  <div key={rev.id} className="bg-[#faf9f7] p-4 rounded-xl border border-[#e6e3dd] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#111827]">{rev.userName}</span>
                        {rev.verifiedPurchase && (
                          <span className="text-[11px] text-[#15803d] font-medium flex items-center gap-0.5">
                            <Check className="w-3 h-3" />
                            {t('ভেরিফাইড ক্রেতা', 'Verified Purchase')}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-gray-400 tabular-nums">{rev.date}</span>
                    </div>
                    <div className="flex items-center text-amber-500">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-500 text-amber-500' : 'text-gray-200'}`}
                        />
                      ))}
                    </div>
                    <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                      {language === 'bn' ? rev.commentBn || rev.comment : rev.comment || rev.commentBn}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-10">
          <div className="flex items-end justify-between mb-4 border-b border-[#e6e3dd] pb-2.5">
            <h2 className="text-base sm:text-lg font-semibold text-[#111827]">
              {t('একই ক্যাটাগরির আরও পণ্য', 'Related Products')}
            </h2>
            {product.category && (
              <a
                href={buildCategoryUrl(product.category)}
                onClick={e => {
                  e.preventDefault();
                  navigateTo(buildCategoryUrl(product.category));
                }}
                className="text-xs font-semibold text-[#881337] hover:underline"
              >
                {t('সব দেখুন', 'View All')}
              </a>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {relatedProducts.map(rel => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Purchase Bar (positioned above MobileBottomNav) */}
      <div className="md:hidden fixed bottom-[58px] left-0 right-0 z-30 bg-white border-t border-[#e6e3dd] px-3 py-2.5 flex items-center justify-between gap-3 shadow-lg">
        <div className="min-w-0 shrink-0 tabular-nums">
          <span className="text-[11px] text-gray-500 block leading-none">
            {isOutOfStock ? t('স্টক শেষ', 'Out of stock') : t('মূল্য', 'Price')}
          </span>
          <span className="text-base font-bold text-[#111827]">
            {formatPrice(product.price)}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-[240px]">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAddToCart}
            className={`flex-1 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
              isOutOfStock
                ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-[#faf9f7] border-[#e6e3dd] text-[#111827] cursor-pointer'
            }`}
          >
            {t('ব্যাগে নিন', 'Cart')}
          </button>
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleBuyNow}
            className={`flex-1 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold transition-colors ${
              isOutOfStock
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-[#881337] text-white cursor-pointer'
            }`}
          >
            {isOutOfStock ? t('স্টক নেই', 'Out') : t('কিনুন', 'Buy Now')}
          </button>
        </div>
      </div>

      {/* Fullscreen Lightbox Viewer */}
      {lightboxOpen && gallery.length > 0 && activeImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={displayName}
          className="fixed inset-0 z-[100] bg-[#0b0f19]/95 flex flex-col items-center justify-between p-4"
          onClick={() => setLightboxOpen(false)}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="w-full max-w-5xl flex items-center justify-between text-white text-xs sm:text-sm" onClick={e => e.stopPropagation()}>
            <span className="font-medium truncate pr-4">{displayName}</span>
            <div className="flex items-center gap-3 shrink-0">
              <span className="tabular-nums text-gray-300">
                {selectedIdx + 1} / {gallery.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label={t('বন্ধ করুন', 'Close')}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 w-full max-w-5xl flex items-center justify-center my-4 min-h-0" onClick={e => e.stopPropagation()}>
            {!activeImageBroken ? (
              <img
                src={activeImage.url}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain rounded-lg select-none"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-gray-400">
                <Package className="w-12 h-12 mb-2" />
                <span className="text-xs">{t('ছবি লোড করা যায়নি', 'Image failed to load')}</span>
              </div>
            )}

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label={t('আগের ছবি', 'Previous image')}
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label={t('পরের ছবি', 'Next image')}
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1" onClick={e => e.stopPropagation()}>
              {gallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                    idx === selectedIdx ? 'border-white opacity-100' : 'border-transparent opacity-55 hover:opacity-90'
                  }`}
                >
                  <img
                    src={item.thumbnailUrl}
                    alt={`${displayName} ${idx + 1}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
