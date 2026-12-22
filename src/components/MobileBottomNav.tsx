import React from 'react';
import { Home, Grid, Search, Heart, ShoppingBag } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { buildCategoryUrl, navigateTo } from '../utils/navigation';

export const MobileBottomNav: React.FC = () => {
  const {
    t,
    cartItemCount,
    wishlist,
    setActiveModal,
  } = useShop();

  const isHome = typeof window !== 'undefined' && window.location.pathname === '/';

  return (
    <nav
      aria-label={t('মোবাইল নেভিগেশন', 'Mobile Navigation')}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#e6e3dd] px-1 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-2px_12px_rgba(17,24,39,0.04)]"
    >
      <button
        type="button"
        onClick={() => {
          navigateTo('/');
        }}
        aria-label={t('হোম পেজ', 'Home')}
        aria-current={isHome ? 'page' : undefined}
        className={`flex flex-col items-center justify-center py-1 px-2 min-w-[52px] min-h-[48px] rounded-lg transition-colors cursor-pointer ${
          isHome ? 'text-[#881337]' : 'text-gray-700 hover:text-[#881337]'
        }`}
      >
        <Home className="w-5 h-5" />
        <span className="text-[10.5px] font-medium mt-0.5 leading-none">{t('হোম', 'Home')}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          const el = document.getElementById('categories-section');
          if (el && window.location.pathname === '/') {
            el.scrollIntoView({ behavior: 'smooth' });
          } else {
            navigateTo(buildCategoryUrl('all'));
          }
        }}
        aria-label={t('ক্যাটাগরিসমূহ', 'Categories')}
        className="flex flex-col items-center justify-center py-1 px-2 min-w-[52px] min-h-[48px] rounded-lg text-gray-700 hover:text-[#881337] transition-colors cursor-pointer"
      >
        <Grid className="w-5 h-5" />
        <span className="text-[10.5px] font-medium mt-0.5 leading-none">{t('ক্যাটাগরি', 'Categories')}</span>
      </button>

      <button
        type="button"
        onClick={() => setActiveModal('search')}
        aria-label={t('পণ্য খুঁজুন', 'Search products')}
        className="flex flex-col items-center justify-center py-1 px-2 min-w-[52px] min-h-[48px] rounded-lg text-[#881337] transition-colors cursor-pointer"
      >
        <Search className="w-5 h-5" />
        <span className="text-[10.5px] font-semibold mt-0.5 leading-none">{t('খুঁজুন', 'Search')}</span>
      </button>

      <button
        type="button"
        onClick={() => setActiveModal('account')}
        aria-label={t(`পছন্দের তালিকা (${wishlist.length})`, `Wishlist (${wishlist.length})`)}
        className="relative flex flex-col items-center justify-center py-1 px-2 min-w-[52px] min-h-[48px] rounded-lg text-gray-700 hover:text-[#881337] transition-colors cursor-pointer"
      >
        <Heart className="w-5 h-5" />
        {wishlist.length > 0 && (
          <span className="absolute top-0.5 right-1.5 bg-[#881337] text-white text-[9px] font-bold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
            {wishlist.length}
          </span>
        )}
        <span className="text-[10.5px] font-medium mt-0.5 leading-none">{t('পছন্দ', 'Wishlist')}</span>
      </button>

      <button
        type="button"
        onClick={() => setActiveModal('cart')}
        aria-label={t(`শপিং ব্যাগ (${cartItemCount}টি পণ্য)`, `Shopping Bag (${cartItemCount} items)`)}
        className="relative flex flex-col items-center justify-center py-1 px-2 min-w-[52px] min-h-[48px] rounded-lg text-[#111827] hover:text-[#881337] transition-colors cursor-pointer"
      >
        <ShoppingBag className="w-5 h-5" />
        {cartItemCount > 0 && (
          <span className="absolute top-0.5 right-1.5 bg-[#881337] text-white text-[9px] font-bold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
            {cartItemCount}
          </span>
        )}
        <span className="text-[10.5px] font-semibold mt-0.5 leading-none">{t('ব্যাগ', 'Bag')}</span>
      </button>
    </nav>
  );
};
