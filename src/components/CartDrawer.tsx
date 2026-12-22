import React, { useEffect, useState } from 'react';
import {
  X,
  Trash2,
  Heart,
  ShoppingBag,
  ArrowRight,
  Check,
  Tag,
  Truck,
  Package,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useShop, FREE_DELIVERY_THRESHOLD } from '../context/ShopContext';
import {
  getCartItemKey,
  getPreferredProductImage,
  inferDeliveryZone,
  resolveCartItemPricing,
} from '../utils/cart';
import { buildProductUrl, navigateTo } from '../utils/navigation';

const CartThumbnail: React.FC<{ src: string; alt: string; onClick: () => void }> = ({
  src,
  alt,
  onClick,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-[#e6e3dd] bg-[#faf9f7] shrink-0 overflow-hidden flex items-center justify-center cursor-pointer hover:border-gray-400 transition-colors"
      aria-label={alt}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Package className="w-6 h-6 text-gray-300" />
      )}
    </button>
  );
};

export const CartDrawer: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    cart,
    products,
    bundles,
    clearBuyNow,
    removeFromCart,
    updateCartQuantity,
    toggleWishlist,
    cartItemCount,
    cartSubtotal,
    couponDiscount,
    cartCouponWarning,
    deliveryFee,
    deliverySettings,
    selectedLocation,
    cartTotal,
    freeDeliveryRemaining,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    language,
    t,
    formatPrice,
    user,
  } = useShop();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  const isOpen = activeModal === 'cart';

  // Lock background scroll & allow Escape key close while Shopping Bag is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, setActiveModal]);

  if (!isOpen) return null;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    const code = couponInput.trim();
    if (!code || isApplyingCoupon) return;
    setIsApplyingCoupon(true);
    try {
      const res = await applyCoupon(code);
      if (!res.success) {
        setCouponError(res.message);
      } else {
        setCouponInput('');
      }
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleProceedCheckout = () => {
    clearBuyNow();
    setActiveModal('checkout');
  };

  const handleOpenProduct = (productId: string) => {
    setActiveModal(null);
    navigateTo(buildProductUrl(productId));
  };

  const activeThreshold =
    typeof deliverySettings?.freeDeliveryThreshold === 'number' &&
    deliverySettings.freeDeliveryThreshold > 0
      ? deliverySettings.freeDeliveryThreshold
      : FREE_DELIVERY_THRESHOLD;

  const freeDeliveryPercent =
    activeThreshold > 0
      ? Math.min(100, Math.round((cartSubtotal / activeThreshold) * 100))
      : 100;

  const currentZone = inferDeliveryZone(selectedLocation || 'Dhaka');
  const deliveryZoneLabel =
    currentZone === 'chattogram'
      ? t('চট্টগ্রাম সিটি', 'Chattogram')
      : currentZone === 'inside'
      ? t('ঢাকা সিটি', 'Dhaka')
      : t('অন্যান্য জেলা', 'Outside Dhaka');

  const hasBlockingIssues = cart.some(item => {
    const pricing = resolveCartItemPricing(item, products, bundles);
    if (!pricing.existsInCatalog || pricing.isUnpublished) return true;
    return pricing.availableStock <= 0 || pricing.availableStock < item.quantity;
  });

  const renderCouponBlock = () => (
    <div className="space-y-2">
      <label
        htmlFor="cart-coupon-input"
        className="block text-xs font-semibold text-[#111827]"
      >
        {t('কুপন / ডিসকাউন্ট কোড', 'Coupon / Promo Code')}
      </label>

      {appliedCoupon ? (
        <div className="space-y-1.5">
          <div
            className={`bg-white border p-3 rounded-xl flex items-center justify-between gap-2 text-xs tabular-nums ${
              couponDiscount > 0
                ? 'border-[#15803d]/35 text-[#15803d]'
                : 'border-amber-300 text-amber-900'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              <Tag className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-words leading-snug">
                {t('কুপন', 'Coupon')}{' '}
                <strong className="font-mono">{appliedCoupon.code}</strong>{' '}
                {couponDiscount > 0
                  ? `(${t('ছাড়', 'off')} −${formatPrice(couponDiscount)})`
                  : t('অকার্যকর', 'not applied')}
              </span>
            </div>
            <button
              type="button"
              onClick={removeCoupon}
              className="text-xs text-[#15803d] font-semibold hover:underline cursor-pointer shrink-0 min-h-[32px] px-1"
            >
              {t('বাতিল', 'Remove')}
            </button>
          </div>
          {cartCouponWarning && (
            <p className="text-[11px] text-amber-800 flex items-start gap-1.5 leading-snug">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="break-words">{cartCouponWarning}</span>
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleApplyCoupon} className="flex gap-2">
          <input
            id="cart-coupon-input"
            type="text"
            value={couponInput}
            onChange={e => {
              setCouponInput(e.target.value.toUpperCase());
              if (couponError) setCouponError('');
            }}
            placeholder={t('কুপন কোড লিখুন', 'Enter promo code')}
            className="flex-1 min-w-0 min-h-[40px] bg-white border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs sm:text-sm uppercase focus:outline-none focus:border-[#15803d]"
          />
          <button
            type="submit"
            disabled={isApplyingCoupon}
            className="bg-[#111827] hover:bg-[#1f2937] text-white text-xs font-semibold px-4 py-2 min-h-[40px] rounded-lg cursor-pointer transition-colors shrink-0 whitespace-nowrap disabled:opacity-50"
          >
            {isApplyingCoupon ? t('যাচাই হচ্ছে...', 'Checking...') : t('প্রয়োগ করুন', 'Apply')}
          </button>
        </form>
      )}

      {couponError && (
        <p className="text-xs text-[#b91c1c] flex items-start gap-1.5 leading-snug">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="break-words">{couponError}</span>
        </p>
      )}
    </div>
  );

  const renderOrderSummary = () => (
    <div className="space-y-2.5 text-xs sm:text-sm text-gray-700 tabular-nums">
      <h4 className="font-editorial font-bold text-sm sm:text-base text-[#111827] pb-2 border-b border-[#e6e3dd]">
        {t('অর্ডার সারাংশ', 'Order Summary')}
      </h4>

      <div className="flex items-start justify-between gap-3">
        <span>{t('মোট পণ্য', 'Total Items')}</span>
        <span className="font-semibold text-[#111827] text-right shrink-0">
          {cartItemCount} {t('টি', cartItemCount === 1 ? 'item' : 'items')}
        </span>
      </div>

      <div className="flex items-start justify-between gap-3">
        <span>{t('সাবটোটাল', 'Subtotal')}</span>
        <span className="font-semibold text-[#111827] text-right break-words">
          {formatPrice(cartSubtotal)}
        </span>
      </div>

      {couponDiscount > 0 && (
        <div className="flex items-start justify-between gap-3 text-[#15803d] font-medium">
          <span>
            {t('কুপন ডিসকাউন্ট', 'Coupon Discount')}
            {appliedCoupon ? ` (${appliedCoupon.code})` : ''}
          </span>
          <span className="text-right shrink-0">−{formatPrice(couponDiscount)}</span>
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <span className="leading-snug">
          {t('আনুমানিক ডেলিভারি চার্জ', 'Est. Delivery')} ({deliveryZoneLabel})
        </span>
        <span className="font-semibold text-[#111827] text-right shrink-0">
          {deliveryFee === 0 ? (
            <span className="text-[#15803d] font-semibold">{t('ফ্রি', 'Free')}</span>
          ) : (
            formatPrice(deliveryFee)
          )}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-3 pt-3 border-t border-[#e6e3dd] text-[#111827]">
        <span className="font-bold text-sm sm:text-base">
          {t('সর্বমোট প্রদেয়', 'Grand Total')}
        </span>
        <span className="price-highlight text-lg sm:text-xl text-right break-words">
          {formatPrice(cartTotal)}
        </span>
      </div>
    </div>
  );

  const renderPrimaryActions = () => (
    <div className="space-y-2.5">
      <button
        type="button"
        disabled={hasBlockingIssues}
        onClick={handleProceedCheckout}
        className={`w-full font-semibold text-sm sm:text-base py-3 min-h-[46px] px-4 rounded-lg flex items-center justify-center gap-2 transition-colors ${
          hasBlockingIssues
            ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
            : 'bg-[#15803d] hover:bg-[#166534] text-white cursor-pointer'
        }`}
      >
        <span className="text-center leading-tight">
          {hasBlockingIssues
            ? t('পণ্য বা স্টক সমস্যা সমাধান করুন', 'Resolve unavailable / stock items')
            : t('চেকআউট সম্পন্ন করুন', 'Proceed to Checkout')}
        </span>
        {!hasBlockingIssues && <ArrowRight className="w-4 h-4 shrink-0" />}
      </button>

      <button
        type="button"
        onClick={() => setActiveModal(null)}
        className="w-full py-2.5 min-h-[42px] px-4 text-xs sm:text-sm font-medium text-[#111827] hover:bg-white bg-[#faf9f7] lg:bg-white lg:hover:bg-gray-50 border border-[#e6e3dd] rounded-xl cursor-pointer transition-colors"
      >
        {t('কেনাকাটা চালিয়ে যান', 'Continue Shopping')}
      </button>

      <p className="flex items-center justify-center gap-1.5 text-[11px] text-gray-500 text-center pt-0.5 leading-snug">
        <ShieldCheck className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
        <span>
          {t(
            'লগইন ছাড়াই ক্যাশ অন ডেলিভারিতে সহজে অর্ডার করুন',
            'Guest checkout supported with Cash on Delivery'
          )}
        </span>
      </p>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-stretch justify-center md:items-center md:p-4 lg:p-6 overflow-hidden"
      onClick={e => {
        if (e.target === e.currentTarget) setActiveModal(null);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('আপনার শপিং ব্যাগ', 'Your Shopping Bag')}
        className="bg-white w-full h-[100dvh] md:h-auto md:max-h-[92dvh] md:max-w-2xl lg:max-w-5xl md:rounded-xl flex flex-col border border-[#e6e3dd] overflow-hidden"
      >
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#e6e3dd] flex items-center justify-between gap-3 bg-[#faf9f7] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#15803d] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
                <h2 className="font-editorial font-bold text-base sm:text-lg text-[#111827] leading-tight">
                  {t('আপনার শপিং ব্যাগ', 'Your Shopping Bag')}
                </h2>
                <span className="text-xs sm:text-sm font-semibold text-[#15803d] tabular-nums">
                  ({cartItemCount} {t('টি পণ্য', cartItemCount === 1 ? 'item' : 'items')})
                </span>
              </div>
              {user.isLoggedIn && (
                <span className="text-[11px] text-gray-500 font-medium leading-tight mt-0.5 break-words">
                  {t('অ্যাকাউন্ট:', 'Account:')}{' '}
                  <strong className="text-[#111827]">{user.name || user.phone}</strong>
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label={t('শপিং ব্যাগ বন্ধ করুন', 'Close shopping bag')}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center text-gray-600 hover:text-[#111827] rounded-xl border border-transparent hover:border-[#e6e3dd] hover:bg-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Empty Bag State */}
        {cart.length === 0 ? (
          <div className="flex-1 overflow-y-auto flex items-center justify-center px-6 py-16 bg-white">
            <div className="text-center max-w-sm">
              <div className="w-16 h-16 rounded-full bg-[#faf9f7] border border-[#e6e3dd] text-gray-400 flex items-center justify-center mx-auto mb-4">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <h3 className="font-editorial font-bold text-[#111827] text-lg sm:text-xl">
                {t('আপনার শপিং ব্যাগ খালি আছে', 'Your bag is empty')}
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 mt-2 mb-6 leading-relaxed">
                {t(
                  'পছন্দের পণ্যটি বেছে নিয়ে ব্যাগে যোগ করুন, তারপর এখানে সব তথ্য দেখে সহজে অর্ডার সম্পন্ন করুন।',
                  'Browse our collections and add items to your bag to review and order easily.'
                )}
              </p>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold text-sm px-6 py-3 min-h-[44px] rounded-lg cursor-pointer transition-colors"
              >
                {t('কেনাকাটা শুরু করুন', 'Continue Shopping')}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Unified Scroll Area (single scroll on mobile/tablet; split 2-column on desktop lg+) */}
            <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden lg:grid lg:grid-cols-12 bg-white">
              {/* Left Column: Free Delivery Bar + Complete Product List */}
              <div className="lg:col-span-7 lg:overflow-y-auto min-w-0 divide-y divide-[#e6e3dd]">
                {/* Free Delivery Progress Bar */}
                <div className="px-4 sm:px-6 py-3 bg-white">
                  <div className="flex items-start justify-between gap-2 text-xs font-medium mb-2 tabular-nums">
                    <span className="flex items-start text-[#111827] min-w-0">
                      <Truck className="w-4 h-4 text-[#15803d] mr-2 shrink-0 mt-0.5" />
                      {freeDeliveryRemaining > 0 ? (
                        <span className="leading-snug break-words">
                          {t(
                            `আরও ${formatPrice(freeDeliveryRemaining)}-এর পণ্য কিনলে ফ্রি ডেলিভারি`,
                            `Add ${formatPrice(freeDeliveryRemaining)} more for free delivery`
                          )}
                        </span>
                      ) : (
                        <span className="text-[#15803d] font-semibold flex items-start gap-1 leading-snug">
                          <Check className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>
                            {t('ফ্রি ডেলিভারি সুবিধার আওতাভুক্ত হয়েছেন', 'You unlocked free delivery')}
                          </span>
                        </span>
                      )}
                    </span>
                    <span className="text-gray-600 font-semibold shrink-0">
                      {freeDeliveryPercent}%
                    </span>
                  </div>
                  <div className="w-full bg-[#faf9f7] border border-[#e6e3dd] h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-[#15803d] h-full rounded-full transition-all duration-300"
                      style={{ width: `${freeDeliveryPercent}%` }}
                    />
                  </div>
                </div>

                {/* Product Cards */}
                <div className="p-3.5 sm:p-6 space-y-3.5">
                  {cart.map(item => {
                    const { quantity, selectedColor, selectedSize } = item;
                    const pricing = resolveCartItemPricing(item, products, bundles);
                    const live = pricing.product;
                    const isBundle = pricing.isBundle;
                    const bundleId = isBundle ? item.bundleId : undefined;
                    const displayName =
                      language === 'bn'
                        ? pricing.displayNameBn || pricing.displayName
                        : pricing.displayName || pricing.displayNameBn;
                    const unitPrice = pricing.unitPrice;
                    const available = pricing.availableStock;
                    const isUnavailable =
                      !pricing.existsInCatalog || pricing.isUnpublished;
                    const isOutOfStock = !isUnavailable && available <= 0;
                    const isOverStock =
                      !isUnavailable && available > 0 && quantity > available;
                    const thumbSrc = getPreferredProductImage(live);
                    const itemKey = getCartItemKey(
                      live.id,
                      selectedColor,
                      selectedSize,
                      bundleId
                    );
                    const priceChanged = pricing.isStalePrice;
                    const bundleSavings =
                      isBundle && pricing.regularPrice > unitPrice
                        ? pricing.regularPrice - unitPrice
                        : 0;
                    const includedNames = isBundle
                      ? pricing.bundleProducts
                          .map(p => (language === 'bn' ? p.nameBn || p.name : p.name || p.nameBn))
                          .join(' + ')
                      : '';

                    return (
                      <article
                        key={itemKey}
                        className={`p-3.5 sm:p-4 rounded-xl border transition-colors ${
                          isUnavailable || isOutOfStock
                            ? 'bg-rose-50/45 border-rose-200'
                            : isOverStock
                            ? 'bg-amber-50/35 border-amber-200'
                            : 'bg-white border-[#e6e3dd]'
                        }`}
                      >
                        {/* Top row: Image + FULL unwrapped Product Name + Variant + Unit Price */}
                        <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                          <CartThumbnail
                            src={thumbSrc}
                            alt={displayName}
                            onClick={() => handleOpenProduct(live.id)}
                          />

                          <div className="flex-1 min-w-0">
                            {isBundle && (
                              <span className="inline-block text-[10px] font-semibold uppercase tracking-wide text-[#15803d] bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded mb-1">
                                {t('কম্বো বান্ডেল', 'Combo Bundle')}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenProduct(live.id)}
                              className="text-left text-sm sm:text-[15px] font-semibold text-[#111827] hover:text-[#15803d] leading-snug break-words cursor-pointer transition-colors w-full"
                            >
                              {displayName}
                            </button>

                            {isBundle && includedNames && (
                              <p className="text-[11px] text-gray-500 mt-1 leading-snug break-words">
                                {t('অন্তর্ভুক্ত:', 'Includes:')} {includedNames}
                              </p>
                            )}

                            {/* Variant / Size / Color */}
                            {!isBundle && (selectedColor || selectedSize) && (
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-xs text-gray-600">
                                {selectedColor && (
                                  <span className="break-words">
                                    {t('রং:', 'Color:')}{' '}
                                    <strong className="font-medium text-[#111827]">
                                      {selectedColor}
                                    </strong>
                                  </span>
                                )}
                                {selectedSize && (
                                  <span className="break-words">
                                    {t('সাইজ:', 'Size:')}{' '}
                                    <strong className="font-medium text-[#111827]">
                                      {selectedSize}
                                    </strong>
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Unit Price */}
                            <p className="text-xs text-[#6b7280] mt-1 tabular-nums break-words">
                              {isBundle
                                ? t('বান্ডেল মূল্য:', 'Bundle price:')
                                : t('একক মূল্য:', 'Unit price:')}{' '}
                              <span className="price-highlight">
                                {formatPrice(unitPrice)}
                              </span>
                              {bundleSavings > 0 && (
                                <span className="ml-1.5 text-[11px] text-gray-400 line-through">
                                  {formatPrice(pricing.regularPrice)}
                                </span>
                              )}
                            </p>

                            {/* Price Updated Notice */}
                            {priceChanged && !isUnavailable && (
                              <p className="text-xs text-gray-600 mt-1 leading-snug">
                                {t(
                                  'বর্তমান মূল্য আপডেট হয়েছে।',
                                  'Updated to current live price.'
                                )}
                              </p>
                            )}

                            {/* Live Catalog / Stock Notices */}
                            {isUnavailable ? (
                              <p className="text-xs font-medium text-[#b91c1c] flex items-start gap-1.5 mt-1.5 leading-snug">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>
                                  {t(
                                    'পণ্যটি বর্তমানে উপলব্ধ নয় — অনুগ্রহ করে বাদ দিন',
                                    'Item unavailable — please remove'
                                  )}
                                </span>
                              </p>
                            ) : isOutOfStock ? (
                              <p className="text-xs font-medium text-[#b91c1c] flex items-start gap-1.5 mt-1.5 leading-snug">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>
                                  {t(
                                    'স্টক আউট — অনুগ্রহ করে বাদ দিন',
                                    'Out of stock — please remove'
                                  )}
                                </span>
                              </p>
                            ) : isOverStock ? (
                              <p className="text-xs font-medium text-amber-800 flex items-start gap-1.5 mt-1.5 leading-snug tabular-nums">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>
                                  {t(
                                    `স্টকে মাত্র ${available}টি আছে — পরিমাণ কমান`,
                                    `Only ${available} left in stock — please lower quantity`
                                  )}
                                </span>
                              </p>
                            ) : available <= 5 ? (
                              <p className="text-xs font-medium text-amber-700 mt-1.5 tabular-nums">
                                {t(`মাত্র ${available}টি বাকি`, `Only ${available} left`)}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        {/* Full-width Qty Stepper + Item Total Row (uncluttered even on 320px!) */}
                        <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 tabular-nums">
                          <div className="flex items-center border border-[#e6e3dd] rounded-xl overflow-hidden bg-[#faf9f7] shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQuantity(
                                  live.id,
                                  quantity - 1,
                                  selectedColor,
                                  selectedSize,
                                  bundleId
                                )
                              }
                              aria-label={t('পরিমাণ কমান', 'Decrease quantity')}
                              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-base font-bold text-[#111827] hover:bg-gray-200/70 cursor-pointer transition-colors"
                            >
                              −
                            </button>
                            <span
                              className="min-w-[38px] px-1.5 min-h-[40px] flex items-center justify-center font-bold text-sm text-[#111827] bg-white border-x border-[#e6e3dd]"
                              aria-live="polite"
                            >
                              {quantity}
                            </span>
                            <button
                              type="button"
                              disabled={
                                isUnavailable || isOutOfStock || quantity >= available
                              }
                              onClick={() =>
                                updateCartQuantity(
                                  live.id,
                                  quantity + 1,
                                  selectedColor,
                                  selectedSize,
                                  bundleId
                                )
                              }
                              aria-label={t('পরিমাণ বাড়ান', 'Increase quantity')}
                              className={`min-w-[40px] min-h-[40px] flex items-center justify-center text-base font-bold transition-colors ${
                                isUnavailable || isOutOfStock || quantity >= available
                                  ? 'text-gray-300 cursor-not-allowed'
                                  : 'text-[#111827] hover:bg-gray-200/70 cursor-pointer'
                              }`}
                              title={
                                quantity >= available
                                  ? t(`সর্বোচ্চ ${available}টি`, `Max ${available}`)
                                  : undefined
                              }
                            >
                              +
                            </button>
                          </div>

                          <div className="text-right min-w-0 flex-1">
                            <span className="block text-[11px] text-[#6b7280]">
                              {t('মোট মূল্য', 'Item Total')}
                            </span>
                            <span className="block price-highlight text-base sm:text-[17px] break-words leading-tight">
                              {formatPrice(unitPrice * quantity)}
                            </span>
                          </div>
                        </div>

                        {/* Always-visible Save for Later & Remove Row */}
                        <div className="mt-2.5 pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              toggleWishlist(live.id);
                              removeFromCart(live.id, selectedColor, selectedSize, bundleId);
                            }}
                            className="text-gray-600 hover:text-[#15803d] flex items-center gap-1.5 py-1.5 px-2 min-h-[36px] rounded-lg hover:bg-[#faf9f7] cursor-pointer transition-colors"
                          >
                            <Heart className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('পরে কিনব', 'Save for Later')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              removeFromCart(live.id, selectedColor, selectedSize, bundleId)
                            }
                            className="text-[#b91c1c] hover:bg-rose-50 flex items-center gap-1.5 py-1.5 px-2.5 min-h-[36px] rounded-lg font-medium cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('বাদ দিন', 'Remove')}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Mobile & Tablet Inline Coupon + Summary inside the unified scroll area */}
                <div className="lg:hidden p-4 sm:p-6 bg-[#faf9f7] space-y-5">
                  {renderCouponBlock()}
                  <div className="pt-1">{renderOrderSummary()}</div>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="w-full py-2.5 min-h-[42px] px-4 text-xs sm:text-sm font-medium text-[#111827] bg-white hover:bg-gray-50 border border-[#e6e3dd] rounded-xl cursor-pointer transition-colors"
                    >
                      {t('কেনাকাটা চালিয়ে যান', 'Continue Shopping')}
                    </button>
                    <p className="flex items-center justify-center gap-1.5 text-[11px] text-gray-500 text-center mt-2.5 leading-snug">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                      <span>
                        {t(
                          'লগইন ছাড়াই ক্যাশ অন ডেলিভারিতে সহজে অর্ডার করুন',
                          'Guest checkout supported with Cash on Delivery'
                        )}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Desktop Right Column: Always-visible Summary, Coupon & Checkout */}
              <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#faf9f7] border-l border-[#e6e3dd] p-6 overflow-y-auto space-y-5">
                <div className="space-y-5">
                  {renderCouponBlock()}
                  <div className="bg-white rounded-2xl border border-[#e6e3dd] p-5">
                    {renderOrderSummary()}
                  </div>
                </div>

                <div className="pt-2">{renderPrimaryActions()}</div>
              </aside>
            </div>

            {/* Slim Sticky Bottom Checkout Bar (Mobile & Tablet only — never hides product details!) */}
            <div className="lg:hidden shrink-0 border-t border-[#e6e3dd] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(17,24,39,0.06)]">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 tabular-nums">
                  <span className="block text-[11px] text-gray-500 leading-tight truncate">
                    {deliveryFee > 0
                      ? t(
                          `পণ্য ${formatPrice(cartSubtotal)} + ডেলিভারি ${formatPrice(deliveryFee)}`,
                          `Items ${formatPrice(cartSubtotal)} + Delivery ${formatPrice(deliveryFee)}`
                        )
                      : t('সর্বমোট (ফ্রি ডেলিভারি)', 'Total (Free Delivery)')}
                  </span>
                  <span className="block price-highlight text-lg leading-tight break-words">
                    {formatPrice(cartTotal)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={hasBlockingIssues}
                  onClick={handleProceedCheckout}
                  className={`shrink-0 font-semibold text-xs sm:text-sm py-3 px-4 sm:px-6 min-h-[44px] rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    hasBlockingIssues
                      ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                      : 'bg-[#15803d] hover:bg-[#166534] text-white cursor-pointer'
                  }`}
                >
                  <span>
                    {hasBlockingIssues
                      ? t('সমস্যা ঠিক করুন', 'Fix Items')
                      : t('চেকআউট করুন', 'Checkout')}
                  </span>
                  {!hasBlockingIssues && <ArrowRight className="w-4 h-4 shrink-0" />}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
