import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Package,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { OCCASIONS_LIST } from '../data/occasionsData';
import { getAvailableStock } from '../utils/inventory';
import { isImageIconUrl, resolveCategoryIcon } from '../utils/categoryAssets';
import { buildCategoryUrl, navigateTo } from '../utils/navigation';
import { ProductCard } from './ProductCard';
import { HeroBannerFrame } from './HeroBannerFrame';

interface CategoryListingPageProps {
  categoryId: string;
  params: URLSearchParams;
}

const ITEMS_PER_PAGE = 12;

export const CategoryListingPage: React.FC<CategoryListingPageProps> = ({ categoryId, params }) => {
  const { products, productsLoaded, productsError, categories, language, t, websiteSettings } = useShop();

  const urlSub = params.get('sub') || '';
  const urlSort = (params.get('sort') || 'featured') as 'featured' | 'price-asc' | 'price-desc' | 'rating';
  const urlMin = params.get('min') || '';
  const urlMax = params.get('max') || '';
  const urlInStock = params.get('inStock') === '1';
  const urlQ = params.get('q') || '';
  const urlNeed = params.get('need') || '';
  const urlPage = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);

  const [localSearch, setLocalSearch] = useState(urlQ);
  const [localMin, setLocalMin] = useState(urlMin);
  const [localMax, setLocalMax] = useState(urlMax);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  useEffect(() => {
    setIconFailed(false);
    setBannerFailed(false);
  }, [categoryId]);

  const gridTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalSearch(urlQ);
    setLocalMin(urlMin);
    setLocalMax(urlMax);
  }, [urlQ, urlMin, urlMax, categoryId]);

  useEffect(() => {
    setIconFailed(false);
  }, [categoryId]);

  const currentCategoryObj = useMemo(
    () => categories.find(c => c.id === categoryId) || null,
    [categories, categoryId]
  );

  const currentNeedObj = useMemo(
    () => (urlNeed ? OCCASIONS_LIST.find(o => o.id === urlNeed) || null : null),
    [urlNeed]
  );

  const isSpecialDeals = categoryId === 'deals-offers';
  const isAllCategory = categoryId === 'all';
  const isKnownCategory = isAllCategory || isSpecialDeals || Boolean(currentCategoryObj) || Boolean(urlNeed);

  const pageTitle = useMemo(() => {
    if (currentCategoryObj) {
      return language === 'bn' ? currentCategoryObj.nameBn : currentCategoryObj.name;
    }
    if (isSpecialDeals) {
      return t('বিশেষ অফার', 'Special Deals');
    }
    if (currentNeedObj) {
      return language === 'bn' ? currentNeedObj.titleBn : currentNeedObj.titleEn;
    }
    if (isAllCategory) {
      return t('সব পণ্যসমূহ', 'All Products');
    }
    return categoryId;
  }, [currentCategoryObj, isSpecialDeals, currentNeedObj, isAllCategory, categoryId, language, t]);

  useEffect(() => {
    document.title = `${pageTitle} | ${websiteSettings.storeName || 'JotPotShop'}`;
  }, [pageTitle, websiteSettings.storeName]);

  const updateFilters = (patch: {
    sub?: string | null;
    sort?: string | null;
    min?: number | null;
    max?: number | null;
    inStock?: boolean;
    q?: string | null;
    need?: string | null;
    page?: number | null;
  }) => {
    const nextUrl = buildCategoryUrl(categoryId, {
      sub: patch.sub !== undefined ? patch.sub : urlSub || null,
      sort: patch.sort !== undefined ? patch.sort : urlSort,
      min: patch.min !== undefined ? patch.min : urlMin ? Number(urlMin) : null,
      max: patch.max !== undefined ? patch.max : urlMax ? Number(urlMax) : null,
      inStock: patch.inStock !== undefined ? patch.inStock : urlInStock,
      q: patch.q !== undefined ? patch.q : urlQ || null,
      need: patch.need !== undefined ? patch.need : urlNeed || null,
      page: patch.page !== undefined ? patch.page : 1,
    });
    // Use replaceState so browser/mobile Back isn't flooded with filter steps
    navigateTo(nextUrl, { replace: true, preserveScroll: true });
  };

  // Debounce search/price text inputs into URL
  useEffect(() => {
    const timer = setTimeout(() => {
      const parsedMin = localMin.trim() ? Number(localMin) : null;
      const parsedMax = localMax.trim() ? Number(localMax) : null;
      const safeMin = parsedMin !== null && Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : null;
      const safeMax = parsedMax !== null && Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : null;

      if (
        localSearch.trim() !== urlQ.trim() ||
        (safeMin ? String(Math.floor(safeMin)) : '') !== urlMin ||
        (safeMax ? String(Math.floor(safeMax)) : '') !== urlMax
      ) {
        updateFilters({
          q: localSearch.trim() || null,
          min: safeMin,
          max: safeMax,
          page: 1,
        });
      }
    }, 350);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSearch, localMin, localMax]);

  const publishedProducts = useMemo(
    () => products.filter(p => p.isPublished !== false),
    [products]
  );

  // Base products for this category (used to display real total category count)
  const categoryBaseProducts = useMemo(() => {
    let list = [...publishedProducts];
    if (isSpecialDeals) {
      list = list.filter(p => p.isFlashSale || (p.discountPercent && p.discountPercent > 25));
    } else if (!isAllCategory) {
      list = list.filter(p => p.category === categoryId);
    }
    if (urlNeed) {
      list = list.filter(p => Array.isArray(p.needTags) && p.needTags.includes(urlNeed as any));
    }
    return list;
  }, [publishedProducts, isSpecialDeals, isAllCategory, categoryId, urlNeed]);

  const filteredProducts = useMemo(() => {
    let list = [...categoryBaseProducts];

    if (urlSub) {
      const subLower = urlSub.toLowerCase();
      list = list.filter(
        p =>
          (p.subcategory || '').toLowerCase() === subLower ||
          (p.subcategoryBn || '').toLowerCase() === subLower
      );
    }

    if (urlQ.trim()) {
      const q = urlQ.trim().toLowerCase();
      list = list.filter(
        p =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.nameBn || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q)
      );
    }

    const minVal = urlMin ? Number(urlMin) : null;
    if (minVal !== null && Number.isFinite(minVal) && minVal > 0) {
      list = list.filter(p => p.price >= minVal);
    }

    const maxVal = urlMax ? Number(urlMax) : null;
    if (maxVal !== null && Number.isFinite(maxVal) && maxVal > 0) {
      list = list.filter(p => p.price <= maxVal);
    }

    if (urlInStock) {
      list = list.filter(p => getAvailableStock(p) > 0);
    }

    if (urlSort === 'price-asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (urlSort === 'price-desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (urlSort === 'rating') {
      list.sort((a, b) => {
        const aReviews = Array.isArray(a.reviews) && a.reviews.length > 0;
        const bReviews = Array.isArray(b.reviews) && b.reviews.length > 0;
        if (aReviews && !bReviews) return -1;
        if (!aReviews && bReviews) return 1;
        return (b.rating || 0) - (a.rating || 0);
      });
    }

    return list;
  }, [categoryBaseProducts, urlSub, urlQ, urlMin, urlMax, urlInStock, urlSort]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(urlPage, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const hasActiveFilters = Boolean(urlSub || urlQ || urlMin || urlMax || urlInStock || urlSort !== 'featured');

  const handleClearFilters = () => {
    setLocalSearch('');
    setLocalMin('');
    setLocalMax('');
    navigateTo(buildCategoryUrl(categoryId, { need: urlNeed || null }), {
      replace: true,
      preserveScroll: true,
    });
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    updateFilters({ page: clamped });
    if (gridTopRef.current) {
      const y = gridTopRef.current.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
  };

  const resolvedIcon = currentCategoryObj ? resolveCategoryIcon(currentCategoryObj.id, currentCategoryObj.icon) : '';
  const showCategoryImage = Boolean(resolvedIcon && isImageIconUrl(resolvedIcon) && !iconFailed);
  const categoryBannerUrl = (currentCategoryObj?.bannerImage || '').trim();
  const showCategoryBanner = Boolean(categoryBannerUrl && !bannerFailed);

  return (
    <div className="my-5 sm:my-7">
      {/* Category Banner — same uniform 3:1 full-image rule (zero cropping) */}
      {showCategoryBanner && (
        <div className="mb-4 rounded-xl overflow-hidden border border-[#e6e3dd] bg-white">
          <HeroBannerFrame
            src={categoryBannerUrl}
            alt={pageTitle}
            tone="light"
            onImageError={() => setBannerFailed(true)}
          />
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-[#e6e3dd] p-4 sm:p-6 mb-5">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-gray-500 mb-3">
          <a
            href="/"
            onClick={e => {
              e.preventDefault();
              navigateTo('/');
            }}
            className="hover:text-[#15803d] font-medium"
          >
            {t('হোম', 'Home')}
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
          <span className="text-[#111827] font-semibold">{pageTitle}</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#faf9f7] border border-[#e6e3dd] flex items-center justify-center overflow-hidden shrink-0">
              {showCategoryImage ? (
                <img
                  src={resolvedIcon}
                  alt={pageTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setIconFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Package className="w-6 h-6 text-gray-400" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-editorial text-xl sm:text-2xl font-semibold text-[#111827] leading-snug truncate">
                {pageTitle}
              </h1>
              <p className="text-xs text-gray-500 mt-0.5 tabular-nums">
                {!productsLoaded
                  ? t('পণ্য লোড হচ্ছে...', 'Loading products...')
                  : t(
                      `মোট ${filteredProducts.length}টি পণ্য${filteredProducts.length !== categoryBaseProducts.length ? ` (${categoryBaseProducts.length}টির মধ্যে)` : ''}`,
                      `${filteredProducts.length} products${filteredProducts.length !== categoryBaseProducts.length ? ` of ${categoryBaseProducts.length}` : ''}`
                    )}
              </p>
            </div>
          </div>

          {/* Sort + Mobile Filter Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowFiltersMobile(v => !v)}
              className={`sm:hidden inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl border text-xs font-medium cursor-pointer ${
                showFiltersMobile || hasActiveFilters
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-[#faf9f7] text-[#111827] border-[#e6e3dd]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t('ফিল্টার', 'Filter')}</span>
            </button>

            <div className="flex items-center gap-2 text-xs">
              <SlidersHorizontal className="w-4 h-4 text-gray-400 hidden sm:inline" />
              <select
                value={urlSort}
                onChange={e => updateFilters({ sort: e.target.value, page: 1 })}
                aria-label={t('পণ্য সাজান', 'Sort products')}
                className="bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 min-h-[40px] font-medium text-[#111827] cursor-pointer focus:border-[#111827] focus:outline-hidden"
              >
                <option value="featured">{t('সাজান: জনপ্রিয়তা', 'Sort: Featured')}</option>
                <option value="price-asc">{t('দাম: কম থেকে বেশি', 'Price: Low to High')}</option>
                <option value="price-desc">{t('দাম: বেশি থেকে কম', 'Price: High to Low')}</option>
                <option value="rating">{t('সর্বোচ্চ রেটিং', 'Highest Rated')}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Subcategory chips */}
        {currentCategoryObj && Array.isArray(currentCategoryObj.subcategories) && currentCategoryObj.subcategories.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => updateFilters({ sub: null, page: 1 })}
              className={`px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 border ${
                !urlSub
                  ? 'bg-[#15803d] text-white border-[#15803d]'
                  : 'bg-[#faf9f7] border-[#e6e3dd] text-gray-700 hover:border-[#15803d]/50'
              }`}
            >
              {t('সব সাব-ক্যাটাগরি', 'All')}
            </button>
            {currentCategoryObj.subcategories.map((sub, i) => {
              const label = language === 'bn' ? currentCategoryObj.subcategoriesBn?.[i] || sub : sub;
              const active = urlSub.toLowerCase() === sub.toLowerCase();
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => updateFilters({ sub: active ? null : sub, page: 1 })}
                  className={`px-3.5 py-2 min-h-[36px] rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 border ${
                    active
                      ? 'bg-[#15803d] text-white border-[#15803d]'
                      : 'bg-[#faf9f7] border-[#e6e3dd] text-gray-700 hover:border-[#15803d]/50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {/* Filter Controls */}
        <div
          className={`mt-4 pt-4 border-t border-gray-100 ${
            showFiltersMobile ? 'grid' : 'hidden sm:grid'
          } grid-cols-1 sm:grid-cols-12 gap-2.5 items-center`}
        >
          {/* In-category Search */}
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={e => setLocalSearch(e.target.value)}
              placeholder={t('এই ক্যাটাগরিতে খুঁজুন...', 'Search in this category...')}
              className="w-full bg-[#faf9f7] focus:bg-white border border-[#e6e3dd] focus:border-[#111827] rounded-xl pl-9 pr-8 py-2 min-h-[40px] text-xs text-[#111827] focus:outline-hidden"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  updateFilters({ q: null, page: 1 });
                }}
                aria-label={t('সার্চ মুছুন', 'Clear search')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#111827] p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Min Price */}
          <div className="sm:col-span-2">
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={localMin}
              onChange={e => setLocalMin(e.target.value)}
              placeholder={t('সর্বনিম্ন ৳', 'Min ৳')}
              className="w-full bg-[#faf9f7] focus:bg-white border border-[#e6e3dd] focus:border-[#111827] rounded-xl px-3 py-2 min-h-[40px] text-xs text-[#111827] tabular-nums focus:outline-hidden"
            />
          </div>

          {/* Max Price */}
          <div className="sm:col-span-2">
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={localMax}
              onChange={e => setLocalMax(e.target.value)}
              placeholder={t('সর্বোচ্চ ৳', 'Max ৳')}
              className="w-full bg-[#faf9f7] focus:bg-white border border-[#e6e3dd] focus:border-[#111827] rounded-xl px-3 py-2 min-h-[40px] text-xs text-[#111827] tabular-nums focus:outline-hidden"
            />
          </div>

          {/* In Stock Toggle + Clear */}
          <div className="sm:col-span-3 flex items-center justify-between sm:justify-end gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111827] cursor-pointer select-none px-2.5 py-2 min-h-[40px] rounded-xl bg-[#faf9f7] border border-[#e6e3dd]">
              <input
                type="checkbox"
                checked={urlInStock}
                onChange={e => updateFilters({ inStock: e.target.checked, page: 1 })}
                className="accent-[#15803d] w-3.5 h-3.5 cursor-pointer"
              />
              <span className="whitespace-nowrap">{t('শুধু স্টকে আছে', 'In stock')}</span>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                title={t('ফিল্টার রিসেট', 'Reset filters')}
                className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[40px] rounded-xl border border-[#e6e3dd] hover:border-[#15803d] text-xs font-medium text-[#15803d] bg-white cursor-pointer transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{t('মুছুন', 'Clear')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <div ref={gridTopRef} />

      {!productsLoaded && productsError ? (
        <div className="bg-white rounded-2xl border border-[#e6e3dd] p-10 text-center">
          <AlertCircle className="w-8 h-8 text-[#b91c1c] mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#111827]">
            {t('পণ্যের তালিকা লোড করতে সমস্যা হয়েছে', 'Failed to load products')}
          </p>
          <p className="text-xs text-gray-500 mt-1">{productsError}</p>
        </div>
      ) : !productsLoaded ? (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-[#e6e3dd] overflow-hidden">
              <div className="aspect-square bg-[#faf9f7] animate-pulse" />
              <div className="p-3.5 space-y-2">
                <div className="h-3 w-16 bg-gray-200/70 rounded animate-pulse" />
                <div className="h-4 w-full bg-gray-200/70 rounded animate-pulse" />
                <div className="h-5 w-20 bg-gray-200/70 rounded animate-pulse mt-3" />
              </div>
            </div>
          ))}
        </div>
      ) : !isKnownCategory && filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#e6e3dd] p-12 text-center">
          <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-[#111827]">
            {t('এই ক্যাটাগরিটি পাওয়া যায়নি', 'Category not found')}
          </h2>
          <p className="text-xs text-gray-500 mt-1.5">
            {t('অনুগ্রহ করে আমাদের অন্যান্য ক্যাটাগরি দেখুন।', 'Please explore our available collections.')}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <a
              href={buildCategoryUrl('all')}
              onClick={e => {
                e.preventDefault();
                navigateTo(buildCategoryUrl('all'));
              }}
              className="px-5 py-2.5 min-h-[40px] bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg inline-flex items-center"
            >
              {t('সব পণ্য দেখুন', 'All Products')}
            </a>
            <a
              href="/"
              onClick={e => {
                e.preventDefault();
                navigateTo('/');
              }}
              className="px-5 py-2.5 min-h-[40px] bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] text-xs font-semibold rounded-xl inline-flex items-center"
            >
              {t('হোমে ফিরে যান', 'Return Home')}
            </a>
          </div>
        </div>
      ) : paginatedProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#e6e3dd] p-12 text-center">
          <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-base font-semibold text-[#111827]">
            {hasActiveFilters
              ? t('আপনার ফিল্টার অনুযায়ী কোনো পণ্য পাওয়া যায়নি।', 'No products match your filters.')
              : t('এই ক্যাটাগরিতে এখনো কোনো পণ্য যুক্ত হয়নি।', 'No products found in this category.')}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-5 py-2.5 min-h-[40px] bg-[#111827] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                {t('সব ফিল্টার মুছুন', 'Clear Filters')}
              </button>
            )}
            <a
              href="/"
              onClick={e => {
                e.preventDefault();
                navigateTo('/');
              }}
              className="px-5 py-2.5 min-h-[40px] bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] text-xs font-semibold rounded-xl inline-flex items-center"
            >
              {t('হোমে ফিরে যান', 'Return Home')}
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {paginatedProducts.map(prod => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-1.5 flex-wrap">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => handlePageChange(safePage - 1)}
                className={`inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl border text-xs font-medium transition-colors ${
                  safePage <= 1
                    ? 'bg-gray-50 border-[#e6e3dd] text-gray-300 cursor-not-allowed'
                    : 'bg-white border-[#e6e3dd] text-[#111827] hover:border-gray-400 cursor-pointer'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{t('পূর্ববর্তী', 'Prev')}</span>
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                .reduce<Array<number | 'ellipsis'>>((acc, p, idx, arr) => {
                  if (idx > 0 && p - arr[idx - 1] > 1) acc.push('ellipsis');
                  acc.push(p);
                  return acc;
                }, [])
                .map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span key={`el-${idx}`} className="px-2 text-xs text-gray-400">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handlePageChange(item)}
                      className={`w-10 h-10 rounded-xl border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        item === safePage
                          ? 'bg-[#15803d] text-white border-[#15803d]'
                          : 'bg-white text-[#111827] border-[#e6e3dd] hover:border-[#15803d]/50'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => handlePageChange(safePage + 1)}
                className={`inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xl border text-xs font-medium transition-colors ${
                  safePage >= totalPages
                    ? 'bg-gray-50 border-[#e6e3dd] text-gray-300 cursor-not-allowed'
                    : 'bg-white border-[#e6e3dd] text-[#111827] hover:border-gray-400 cursor-pointer'
                }`}
              >
                <span>{t('পরবর্তী', 'Next')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
