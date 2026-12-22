import React, { useState } from 'react';
import { Heart, Star, ShoppingBag, Eye, Scale, Check, Package } from 'lucide-react';
import { Product } from '../types';
import { useShop } from '../context/ShopContext';
import { getAvailableStock, getStockStatusInfo } from '../utils/inventory';
import {
  computeDiscountInfo,
  getLocalizedProductName,
  toLocalizedDigits,
} from '../utils/localize';
import { buildProductUrl, navigateTo } from '../utils/navigation';
import { PriceDisplay } from './PriceDisplay';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const {
    products,
    language,
    t,
    addToCart,
    startBuyNow,
    toggleWishlist,
    isInWishlist,
    comparisonList,
    addToComparison,
    removeFromComparison,
    setQuickViewProduct,
    setActiveModal,
  } = useShop();

  const [imageError, setImageError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const liveProduct = products.find(p => p.id === product.id) || product;
  const productUrl = buildProductUrl(liveProduct.id);
  const isWished = isInWishlist(liveProduct.id);
  const isCompared = comparisonList.includes(liveProduct.id);

  const discount = computeDiscountInfo(
    liveProduct.price,
    liveProduct.oldPrice,
    liveProduct.discountPercent
  );

  const displayName = getLocalizedProductName(liveProduct, language);
  const categoryLabel =
    language === 'bn'
      ? liveProduct.categoryBn || liveProduct.category
      : liveProduct.category || liveProduct.categoryBn;

  const availableStock = getAvailableStock(liveProduct);
  const stockInfo = getStockStatusInfo(liveProduct, undefined, undefined, language);
  const isOutOfStock = stockInfo.isOutOfStock;
  const isLowStock = stockInfo.isLowStock;

  const hasRealReviews = Array.isArray(liveProduct.reviews) && liveProduct.reviews.length > 0;
  const computedRating = hasRealReviews
    ? (
        liveProduct.reviews!.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) /
        liveProduct.reviews!.length
      ).toFixed(1)
    : null;

  const handleOpenProduct = (e?: React.MouseEvent) => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)) return;
    if (e) e.preventDefault();
    navigateTo(productUrl);
  };

  const handleQuickBuy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    startBuyNow(liveProduct, 1);
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock || justAdded) return;
    const added = addToCart(liveProduct, 1);
    if (added) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 750);
    }
  };

  const handleToggleCompare = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCompared) {
      removeFromComparison(product.id);
    } else {
      addToComparison(product.id);
    }
  };

  const primaryMeta =
    liveProduct.productImages?.find(m => m.isPrimary) || liveProduct.productImages?.[0];
  const primaryImage = primaryMeta?.thumbnailUrl || primaryMeta?.imageUrl || liveProduct.images?.[0];

  return (
    <article
      onClick={() => navigateTo(productUrl)}
      className="group bg-white rounded-xl border border-[#e6e3dd] hover:border-[#15803d]/45 overflow-hidden transition-colors duration-150 flex flex-col justify-between cursor-pointer relative h-full"
    >
      {/* Square Consistent Image Frame */}
      <a
        href={productUrl}
        onClick={handleOpenProduct}
        className="relative aspect-square w-full bg-[#faf9f7] overflow-hidden block shrink-0"
      >
        {primaryImage && !imageError ? (
          <img
            src={primaryImage}
            alt={displayName}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover object-center transition-opacity duration-200 group-hover:opacity-95"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#d1d5db] bg-[#faf9f7]">
            <Package className="w-10 h-10 stroke-[1.5]" />
          </div>
        )}

        {/* Single Restrained Status or Discount Badge */}
        {isOutOfStock ? (
          <span className="absolute top-2 left-2 bg-[#111827] text-white text-[10px] font-semibold px-2 py-0.5 rounded">
            {t('স্টক শেষ', 'Out of Stock')}
          </span>
        ) : discount.discountPercent > 0 ? (
          <span className="absolute top-2 left-2 bg-[#9f1239] text-white text-[11px] font-bold px-2 py-0.5 rounded tabular-nums">
            −{toLocalizedDigits(discount.discountPercent, language)}%
          </span>
        ) : null}

        {/* Top Right Compact Actions */}
        <div className="absolute top-2 right-2 flex flex-col gap-1.5 z-10">
          <button
            type="button"
            onClick={e => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(liveProduct.id);
            }}
            title={t('পছন্দের তালিকায় রাখুন', 'Save to Wishlist')}
            aria-label={t('পছন্দের তালিকায় রাখুন', 'Save to Wishlist')}
            className={`w-7.5 h-7.5 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
              isWished
                ? 'bg-[#9f1239] border-[#9f1239] text-white'
                : 'bg-white border-[#e6e3dd] text-[#6b7280] hover:text-[#9f1239]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-white text-white' : ''}`} />
          </button>

          <button
            type="button"
            onClick={e => {
              e.preventDefault();
              handleToggleCompare(e);
            }}
            title={t('তুলনা করুন', 'Compare')}
            aria-label={t('তুলনা করুন', 'Compare')}
            className={`w-7.5 h-7.5 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
              isCompared
                ? 'bg-[#111827] border-[#111827] text-white'
                : 'bg-white border-[#e6e3dd] text-[#6b7280] hover:text-[#111827]'
            }`}
          >
            {isCompared ? <Check className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Desktop Quick View Bar */}
        <div className="absolute inset-x-2 bottom-2 hidden sm:flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={e => {
              e.preventDefault();
              e.stopPropagation();
              setQuickViewProduct(liveProduct);
              setActiveModal('quickView');
            }}
            className="w-full bg-white hover:bg-[#faf9f7] text-[#111827] border border-[#e6e3dd] text-xs font-medium py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#6b7280]" />
            <span>{t('কুইক ভিউ', 'Quick View')}</span>
          </button>
        </div>
      </a>

      {/* Product Body */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between min-w-0">
        <div>
          <div className="flex items-center justify-between gap-1 text-[11px] text-[#6b7280] mb-1">
            <span className="font-medium truncate">{categoryLabel}</span>
            {hasRealReviews && computedRating && (
              <div className="flex items-center gap-0.5 text-[#374151] shrink-0 font-semibold tabular-nums">
                <Star className="w-3 h-3 fill-[#d97706] text-[#d97706]" />
                <span>{toLocalizedDigits(computedRating, language)}</span>
              </div>
            )}
          </div>

          <a
            href={productUrl}
            onClick={handleOpenProduct}
            className="block text-[13px] sm:text-sm font-medium text-[#111827] line-clamp-2 leading-[1.45] group-hover:text-[#15803d] transition-colors mb-1.5 min-h-[2.9em]"
          >
            {displayName}
          </a>

          {isOutOfStock ? (
            <p className="text-[11px] font-medium text-[#b91c1c] mb-2">
              {t('বর্তমানে স্টক নেই', 'Out of stock')}
            </p>
          ) : isLowStock ? (
            <p className="text-[11px] font-medium text-[#b45309] mb-2 tabular-nums">
              {t(
                `মাত্র ${toLocalizedDigits(availableStock, language)}টি বাকি`,
                `Only ${availableStock} left`
              )}
            </p>
          ) : (
            <p className="text-[11px] font-normal text-[#15803d] mb-2 tabular-nums">
              {t('স্টকে আছে', 'In stock')}
            </p>
          )}
        </div>

        {/* Highlighted Price + Clear Actions */}
        <div className="pt-2 border-t border-[#f0ede7]">
          <PriceDisplay
            price={liveProduct.price}
            oldPrice={liveProduct.oldPrice}
            discountPercent={liveProduct.discountPercent}
            size="md"
            showSavings
            className="mb-2.5 min-h-[22px]"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAddToCart}
              aria-label={t('ব্যাগে যোগ করুন', 'Add to Bag')}
              className={`w-full text-[11px] sm:text-xs font-semibold py-2 px-1.5 min-h-[38px] rounded-lg flex items-center justify-center gap-1 whitespace-nowrap transition-colors border ${
                isOutOfStock
                  ? 'bg-[#f5f4f0] border-[#e6e3dd] text-[#9ca3af] cursor-not-allowed'
                  : justAdded
                  ? 'bg-[#f0fdf4] border-[#15803d]/40 text-[#15803d] cursor-pointer'
                  : 'bg-[#faf9f7] hover:bg-white border-[#e6e3dd] hover:border-[#15803d] text-[#111827] cursor-pointer'
              }`}
            >
              {justAdded ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isOutOfStock
                  ? t('শেষ', 'Out')
                  : justAdded
                  ? t('যোগ হয়েছে', 'Added')
                  : t('ব্যাগ', 'Bag')}
              </span>
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleQuickBuy}
              className={`w-full text-[11px] sm:text-xs font-semibold py-2 px-1.5 min-h-[38px] rounded-lg flex items-center justify-center whitespace-nowrap transition-colors ${
                isOutOfStock
                  ? 'bg-[#e5e7eb] text-[#9ca3af] cursor-not-allowed'
                  : 'bg-[#15803d] hover:bg-[#166534] text-white cursor-pointer'
              }`}
            >
              <span>{isOutOfStock ? t('স্টক শেষ', 'Unavailable') : t('অর্ডার', 'Buy Now')}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
