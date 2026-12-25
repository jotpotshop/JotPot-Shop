import React, { useState, useEffect } from 'react';
import {
  Search,
  ShoppingCart,
  Heart,
  User,
  MapPin,
  Sparkles,
  Layers,
  Truck,
  PhoneCall,
  ChevronDown,
  Mic,
  LogIn,
  Tag,
  Check,
  Store,
  Camera,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { BD_DISTRICTS } from '../data/mockData';
import { isImageIconUrl, resolveCategoryIcon } from '../utils/categoryAssets';
import { getLocalizedCategoryName, toLocalizedDigits } from '../utils/localize';
import { getEffectiveFreeDeliveryThreshold } from '../utils/cart';
import { HeaderGreeting } from './HeaderGreeting';
import { LanguageSwitcher } from './LanguageSwitcher';
import { buildCategoryUrl, navigateTo } from '../utils/navigation';

export const Header: React.FC = () => {
  const {
    language,
    t,
    cartItemCount,
    wishlist,
    comparisonList,
    user,
    selectedLocation,
    setSelectedLocation,
    setActiveModal,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    selectedNeed,
    deliverySettings,
    websiteSettings,
    categories,
  } = useShop();

  const [logoImageError, setLogoImageError] = useState(false);

  useEffect(() => {
    setLogoImageError(false);
  }, [websiteSettings.logoUrl, websiteSettings.mobileLogoUrl]);


  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [showCategoryMenu, setShowCategoryMenu] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setActiveModal('search');
    }
  };

  const handleVoiceSearch = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
        recognition.start();
        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setSearchQuery(transcript);
          setActiveModal('search');
        };
        recognition.onerror = () => {
          setActiveModal('search');
        };
      } catch {
        setActiveModal('search');
      }
    } else {
      setActiveModal('search');
    }
  };

  const cleanOfferText = (text?: string) =>
    (text || '').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();

  const isHomeRoute =
    !selectedCategory && !selectedNeed && (typeof window === 'undefined' || window.location.pathname === '/');

  const activeFreeDeliveryThreshold = getEffectiveFreeDeliveryThreshold(deliverySettings);
  const formattedFreeThreshold =
    activeFreeDeliveryThreshold > 0
      ? toLocalizedDigits(activeFreeDeliveryThreshold.toLocaleString('en-US'), language)
      : '';

  const announcementText =
    deliverySettings.chattogramFreeDeliveryOffer && deliverySettings.chattogramOfferTextBn
      ? cleanOfferText(deliverySettings.chattogramOfferTextBn)
      : activeFreeDeliveryThreshold > 0
        ? t(
            `৳${formattedFreeThreshold}+ অর্ডারে ফ্রি ডেলিভারি ও সারা দেশে ক্যাশ অন ডেলিভারি`,
            `Free Delivery on orders ৳${formattedFreeThreshold}+ · Cash on Delivery Nationwide`
          )
        : t(
            'চট্টগ্রামসহ সারা দেশে দ্রুত ক্যাশ অন ডেলিভারি সুবিধা',
            'Fast Cash on Delivery across Chattogram & Bangladesh'
          );

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#e6e3dd] w-full max-w-full overflow-x-clip">
      {/* 1. Top Announcement Bar */}
      <div className="bg-[#111827] text-gray-100 text-xs py-1.5 px-3 sm:px-6 font-normal w-full overflow-hidden">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <span className="bg-[#15803d] text-white px-2 py-0.5 rounded text-[11px] font-semibold shrink-0">
              {deliverySettings.chattogramFreeDeliveryOffer
                ? t('চট্টগ্রাম অফার', 'Chattogram Offer')
                : activeFreeDeliveryThreshold > 0
                  ? t('ফ্রি ডেলিভারি', 'Free Delivery')
                  : t('ক্যাশ অন ডেলিভারি', 'Cash on Delivery')}
            </span>
            <span className="truncate text-[11px] sm:text-xs text-gray-200 tabular-nums">
              {announcementText}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-gray-300 text-xs">
            <button
              type="button"
              onClick={() => setActiveModal('support')}
              className="hidden lg:flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5 text-gray-400" />
              <span>{t('সহায়তা কেন্দ্র', 'Help Center')}</span>
            </button>
            <span className="hidden lg:inline text-gray-700">|</span>
            <button
              type="button"
              onClick={() => setActiveModal('tracking')}
              className="flex items-center gap-1 sm:gap-1.5 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              aria-label={t('অর্ডার ট্র্যাক করুন', 'Track Order')}
            >
              <Truck className="w-3.5 h-3.5 text-gray-300 shrink-0" />
              <span className="sm:hidden text-[11px] font-medium">{t('ট্র্যাক', 'Track')}</span>
              <span className="hidden sm:inline">{t('অর্ডার ট্র্যাক করুন', 'Track Order')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Main Header Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 w-full">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          {/* Original Brand Logo Image + Side-by-Side JotpotShop.com Wordmark + Greeting */}
          <div className="flex flex-col items-start min-w-0 shrink">
            <button
              type="button"
              onClick={() => navigateTo('/')}
              aria-label="JotpotShop.com — Home"
              className="flex items-center gap-1.5 sm:gap-2.5 text-left cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#08783D]/40 rounded-md shrink-0 py-0.5"
            >
              {websiteSettings.logoUrl && !logoImageError ? (
                <picture className="shrink-0 flex items-center justify-center">
                  {websiteSettings.mobileLogoUrl && (
                    <source media="(max-width: 639px)" srcSet={websiteSettings.mobileLogoUrl} />
                  )}
                  <img
                    src={websiteSettings.logoUrl}
                    alt={websiteSettings.storeName || 'JotpotShop.com'}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoImageError(true)}
                    className="block h-7 min-[375px]:h-8 sm:h-10 lg:h-11 w-auto max-w-[38px] min-[375px]:max-w-[46px] sm:max-w-[80px] lg:max-w-[96px] object-contain shrink-0"
                  />
                </picture>
              ) : (
                <span
                  className="inline-flex items-center justify-center w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-[#08783D] shrink-0"
                  aria-hidden="true"
                >
                  <Store className="w-4 h-4 sm:w-5 sm:h-5" />
                </span>
              )}

              <span className="flex flex-col justify-center min-w-0">
                <span className="font-brand italic inline-flex items-baseline whitespace-nowrap leading-none font-black tracking-[-0.025em] text-[15px] min-[375px]:text-[17px] sm:text-[23px] lg:text-[26px] pr-0.5">
                  <span className="text-[#08783D]">Jotpot</span>
                  <span className="text-[#F07818]">Shop</span>
                  <span className="text-[#08783D] text-[8.5px] min-[375px]:text-[9.5px] sm:text-[11px] lg:text-[12px] font-extrabold tracking-[-0.01em] ml-[0.5px]">
                    .com
                  </span>
                </span>
                <span className="hidden sm:block text-[10px] lg:text-[11px] text-[#6b7280] font-normal mt-1 leading-none truncate">
                  {language === 'bn'
                    ? websiteSettings.taglineBn || 'যা দরকার, এক জায়গায়'
                    : websiteSettings.tagline || 'Curated Everyday Essentials'}
                </span>
              </span>
            </button>
            <div className="w-full max-w-[165px] sm:max-w-[340px] md:max-w-[380px] lg:max-w-[420px] min-w-0">
              <HeaderGreeting />
            </div>
          </div>

          {/* Flexible spacer to push Location + Actions right on larger screens */}
          <div className="hidden md:flex flex-1" />

          {/* Location Selector (Desktop XL) */}
          <div className="hidden xl:block relative shrink-0">
            <button
              type="button"
              onClick={() => setShowLocationDropdown(!showLocationDropdown)}
              className="flex items-center gap-1.5 text-xs text-[#374151] bg-[#faf9f7] hover:bg-[#f5f4f0] border border-[#e6e3dd] px-3 py-2 min-h-[40px] rounded-lg cursor-pointer transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
              <span className="font-medium max-w-[105px] truncate">{selectedLocation}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#9ca3af] shrink-0" />
            </button>

            {showLocationDropdown && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-lg shadow-sm border border-[#e6e3dd] py-1.5 z-50 max-h-64 overflow-y-auto">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-[#6b7280] border-b border-[#f0ede7]">
                  {t('ডেলিভারি এলাকা নির্বাচন করুন', 'Select Delivery Area')}
                </div>
                {BD_DISTRICTS.map(dist => (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => {
                      setSelectedLocation(dist);
                      setShowLocationDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-[#faf9f7] transition-colors flex items-center justify-between cursor-pointer ${
                      selectedLocation === dist ? 'text-[#15803d] font-semibold bg-[#f0fdf4]' : 'text-[#374151]'
                    }`}
                  >
                    <span>{dist}</span>
                    {selectedLocation === dist && <Check className="w-3.5 h-3.5 text-[#15803d]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Wishlist Button (Desktop/Tablet) */}
            <button
              type="button"
              onClick={() => setActiveModal('account')}
              className="relative p-2 min-w-[40px] min-h-[40px] text-[#374151] hover:text-[#15803d] rounded-lg border border-transparent hover:border-[#e6e3dd] hover:bg-[#faf9f7] transition-colors cursor-pointer hidden sm:flex items-center justify-center"
              title={t('পছন্দের তালিকা', 'Wishlist')}
              aria-label={t('পছন্দের তালিকা', 'Wishlist')}
            >
              <Heart className={`w-[18px] h-[18px] ${wishlist.length > 0 ? 'text-[#9f1239] fill-[#9f1239]' : ''}`} />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#9f1239] text-white text-[10px] font-semibold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* Shopping Cart Button */}
            <button
              type="button"
              onClick={() => setActiveModal('cart')}
              aria-label={t(
                `শপিং ব্যাগ খুলুন (${cartItemCount}টি পণ্য)`,
                `Open Shopping Bag (${cartItemCount} items)`
              )}
              className="relative flex items-center justify-center sm:gap-1.5 bg-[#faf9f7] hover:bg-[#f5f4f0] text-[#111827] px-2.5 sm:px-3 py-2 min-w-[40px] min-h-[40px] rounded-lg transition-colors cursor-pointer border border-[#e6e3dd] shrink-0"
              title={t('আপনার শপিং ব্যাগ খুলুন', 'Open Shopping Bag')}
            >
              <div className="relative flex items-center justify-center">
                <ShoppingCart className="w-[18px] h-[18px] text-[#111827]" />
                {cartItemCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-[#15803d] text-white text-[10px] font-bold min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center tabular-nums">
                    {cartItemCount}
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold whitespace-nowrap hidden sm:inline">
                <span className="hidden xl:inline">{t('শপিং ব্যাগ', 'Bag')}</span>
                <span className="xl:hidden">{t('ব্যাগ', 'Bag')}</span>
              </span>
            </button>

            {/* Compact Circular Language Switcher — immediately next to Shopping Bag */}
            <LanguageSwitcher variant="circle" />

            {/* Customer Login & Registration */}
            {user.isLoggedIn ? (
              <button
                type="button"
                onClick={() => setActiveModal('account')}
                aria-label={t('কাস্টমার ড্যাশবোর্ড', 'Customer Dashboard')}
                className="flex items-center gap-2 px-2 sm:px-2.5 py-1.5 min-w-[40px] min-h-[40px] text-[#111827] hover:bg-[#faf9f7] rounded-lg transition-colors cursor-pointer border border-[#e6e3dd] shrink-0"
                title={t('কাস্টমার ড্যাশবোর্ড', 'Customer Dashboard')}
              >
                <div className="w-6.5 h-6.5 rounded-full bg-[#15803d] text-white flex items-center justify-center text-xs font-semibold shrink-0">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden md:flex flex-col text-left leading-tight">
                  <span className="text-xs font-semibold max-w-[85px] truncate">{user.name.split(' ')[0]}</span>
                  <span className="text-[10px] text-[#6b7280]">{t('অ্যাকাউন্ট', 'Account')}</span>
                </div>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveModal('login')}
                  className="hidden sm:flex items-center gap-1.5 bg-white hover:bg-[#faf9f7] text-[#111827] border border-[#e6e3dd] hover:border-[#9ca3af] px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  title={t('কাস্টমার লগইন', 'Customer Login')}
                >
                  <User className="w-3.5 h-3.5 text-[#6b7280] shrink-0" />
                  <span>{t('লগইন', 'Login')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('login')}
                  aria-label={t('কাস্টমার লগইন', 'Customer Login')}
                  className="sm:hidden flex items-center justify-center bg-white hover:bg-[#faf9f7] text-[#111827] border border-[#e6e3dd] w-[38px] min-h-[38px] rounded-lg transition-colors cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#111827]" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('register')}
                  className="hidden lg:flex items-center gap-1.5 bg-[#15803d] hover:bg-[#166534] text-white px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  title={t('নতুন অ্যাকাউন্ট তৈরি করুন', 'Create Account')}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t('রেজিস্ট্রেশন', 'Register')}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dedicated Full-Width Smart Product Search Bar directly below Header top row (All Devices) */}
        <div className="mt-2.5 sm:mt-3">
          <form onSubmit={handleSearchSubmit} className="relative w-full max-w-3xl mx-auto flex items-center">
            <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#6b7280] absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onClick={() => setActiveModal('search')}
              placeholder={t(
                'পণ্যের নাম লিখুন অথবা ছবি দিয়ে খুঁজুন...',
                'Search products by name or image...'
              )}
              className="w-full bg-[#faf9f7] hover:bg-[#f5f4f0] focus:bg-white text-[#111827] text-xs sm:text-sm pl-9 sm:pl-11 pr-[132px] sm:pr-[168px] py-2.5 min-h-[42px] sm:min-h-[46px] rounded-xl border border-[#e6e3dd] focus:border-[#08783D] focus:outline-hidden transition-colors placeholder:text-[#9ca3af]"
            />

            <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveModal('imageSearch')}
                title={t('ছবি দিয়ে খুঁজুন', 'Search by Image / Camera')}
                aria-label={t('ছবি দিয়ে খুঁজুন', 'Search by Image or Camera')}
                className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg text-[#08783D] bg-[#f0fdf4] hover:bg-[#dcfce7] border border-[#bbf7d0] transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleVoiceSearch}
                title={t('ভয়েস সার্চ', 'Voice Search')}
                aria-label={t('ভয়েস সার্চ', 'Voice Search')}
                className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 text-[#6b7280] hover:text-[#08783D] hover:bg-[#f5f4f0] rounded-lg transition-colors cursor-pointer"
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                type="submit"
                className="bg-[#08783D] hover:bg-[#066232] text-white text-[11px] sm:text-xs font-semibold px-3 sm:px-4 min-h-[32px] sm:min-h-[36px] rounded-lg cursor-pointer transition-colors"
              >
                {t('খুঁজুন', 'Search')}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* 3. Sub-Navigation Bar */}
      <div className="border-t border-[#e6e3dd] bg-white hidden md:block">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs font-medium text-[#374151]">
          <div className="flex items-center gap-6">
            {/* All Categories Dropdown */}
            <div className="relative py-1.5">
              <button
                type="button"
                onClick={() => setShowCategoryMenu(!showCategoryMenu)}
                className="flex items-center gap-2 bg-[#111827] hover:bg-[#1f2937] text-white font-semibold px-3.5 py-2 rounded-lg cursor-pointer transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t('সব ক্যাটাগরি', 'All Categories')}</span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-300" />
              </button>

              {showCategoryMenu && (
                <div
                  onMouseLeave={() => setShowCategoryMenu(false)}
                  className="absolute left-0 top-full mt-1 w-64 bg-white rounded-lg shadow-sm border border-[#e6e3dd] py-1.5 z-50"
                >
                  {categories.map(cat => {
                    const resolvedIcon = resolveCategoryIcon(cat.id, cat.icon);
                    const isImg = isImageIconUrl(resolvedIcon);
                    const catLabel = getLocalizedCategoryName(cat, language);
                    return (
                      <a
                        key={cat.id}
                        href={buildCategoryUrl(cat.id)}
                        onClick={e => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                          e.preventDefault();
                          setShowCategoryMenu(false);
                          navigateTo(buildCategoryUrl(cat.id));
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-[#faf9f7] hover:text-[#15803d] flex items-center gap-3 transition-colors cursor-pointer text-[#1f2937]"
                      >
                        {isImg ? (
                          <img
                            src={resolvedIcon}
                            alt={catLabel}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 object-cover rounded border border-[#e6e3dd] shrink-0"
                          />
                        ) : (
                          <Tag className="w-4 h-4 text-[#9ca3af] shrink-0" />
                        )}
                        <span className="font-medium truncate">{catLabel}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Links */}
            <a
              href="/"
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                navigateTo('/');
              }}
              className={`py-2.5 hover:text-[#15803d] transition-colors cursor-pointer ${
                isHomeRoute ? 'text-[#15803d] font-semibold' : 'text-[#374151]'
              }`}
            >
              {t('হোম', 'Home')}
            </a>
            <a
              href={buildCategoryUrl('deals-offers')}
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                navigateTo(buildCategoryUrl('deals-offers'));
              }}
              className={`py-2.5 hover:text-[#9f1239] transition-colors cursor-pointer ${
                selectedCategory === 'deals-offers' ? 'text-[#9f1239] font-semibold' : 'text-[#9f1239] font-medium'
              }`}
            >
              {t('বিশেষ অফার', 'Special Deals')}
            </a>
            <a
              href={buildCategoryUrl('men-fashion')}
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                navigateTo(buildCategoryUrl('men-fashion'));
              }}
              className={`py-2.5 hover:text-[#15803d] transition-colors cursor-pointer ${
                selectedCategory === 'men-fashion' ? 'text-[#15803d] font-semibold' : 'text-[#374151]'
              }`}
            >
              {t('ছেলেদের কালেকশন', 'Men')}
            </a>
            <a
              href={buildCategoryUrl('women-fashion')}
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                navigateTo(buildCategoryUrl('women-fashion'));
              }}
              className={`py-2.5 hover:text-[#15803d] transition-colors cursor-pointer ${
                selectedCategory === 'women-fashion' ? 'text-[#15803d] font-semibold' : 'text-[#374151]'
              }`}
            >
              {t('মেয়েদের কালেকশন', 'Women')}
            </a>
            <a
              href={buildCategoryUrl('gadgets')}
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                navigateTo(buildCategoryUrl('gadgets'));
              }}
              className={`py-2.5 hover:text-[#15803d] transition-colors cursor-pointer ${
                selectedCategory === 'gadgets' ? 'text-[#15803d] font-semibold' : 'text-[#374151]'
              }`}
            >
              {t('গ্যাজেট ও ডিভাইস', 'Gadgets')}
            </a>
            <a
              href={buildCategoryUrl('gift-items', { need: 'gift' })}
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                navigateTo(buildCategoryUrl('gift-items', { need: 'gift' }));
              }}
              className={`py-2.5 hover:text-[#15803d] transition-colors cursor-pointer ${
                selectedCategory === 'gift-items' ? 'text-[#15803d] font-semibold' : 'text-[#374151]'
              }`}
            >
              {t('উপহার সামগ্রী', 'Gifts')}
            </a>
          </div>

          <div className="flex items-center gap-2 py-1.5">
            <button
              type="button"
              onClick={() => setActiveModal('helpMeChoose')}
              className="flex items-center gap-1.5 bg-[#faf9f7] hover:bg-[#f0fdf4] text-[#111827] hover:text-[#15803d] border border-[#e6e3dd] hover:border-[#15803d]/40 px-3 py-1.5 rounded-lg font-medium text-xs cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#15803d]" />
              <span>{t('পছন্দ করতে সহায়তা নিন', 'Product Finder')}</span>
            </button>

            {comparisonList.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveModal('compare')}
                className="text-xs text-[#111827] bg-[#faf9f7] border border-[#e6e3dd] hover:border-[#15803d] px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer tabular-nums"
              >
                {t(`তুলনা (${comparisonList.length})`, `Compare (${comparisonList.length})`)}
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
