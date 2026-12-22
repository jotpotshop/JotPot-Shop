import React, { useEffect, useRef, useState } from 'react';
import { useShop, ShopProvider } from './context/ShopContext';
import { Header } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HeroSlider } from './components/HeroSlider';
import { CategoryBar } from './components/CategoryBar';
import { FlashSaleSection } from './components/FlashSaleSection';
import { ShopByNeedSection } from './components/ShopByNeedSection';
import { ShopByBudgetSection } from './components/ShopByBudgetSection';
import { CompleteTheLookSection } from './components/CompleteTheLookSection';
import { ProductCard } from './components/ProductCard';
import { ProductDetailsPage } from './components/ProductDetailsPage';
import { CategoryListingPage } from './components/CategoryListingPage';
import { InfoPage } from './components/InfoPage';
import { TrustSection } from './components/TrustSection';
import { Footer } from './components/Footer';
import {
  AppRoute,
  NAV_EVENT_NAME,
  buildCategoryUrl,
  navigateTo,
  parseCurrentRoute,
  readSavedScrollPosition,
  saveScrollPosition,
} from './utils/navigation';

// Modals
import { SmartSearchModal } from './components/SmartSearchModal';
import { ImageSearchModal } from './components/ImageSearchModal';
import { QuickViewModal } from './components/QuickViewModal';
import { HelpMeChooseModal } from './components/HelpMeChooseModal';
import { ProductComparisonModal } from './components/ProductComparisonModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { OrderConfirmationModal } from './components/OrderConfirmationModal';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import { CustomerDashboardModal } from './components/CustomerDashboardModal';
import { CustomerSupportModal } from './components/CustomerSupportModal';
import { InvoiceModal } from './components/InvoiceModal';
import { AdminPanel } from './components/AdminPanel';
import { FloatingContactWidget } from './components/FloatingContactWidget';
import { BondhameLoginPortal } from './components/admin/BondhameLoginPortal';

import {
  ArrowRight,
  Clock,
  AlertCircle,
  CheckCircle2,
  Info,
  X,
  Package,
} from 'lucide-react';

const MainContent: React.FC = () => {
  const {
    products,
    productsLoaded,
    setSelectedCategory,
    setSelectedNeed,
    setSelectedMaxBudget,
    isAdminView,
    setIsAdminView,
    adminUser,
    recentlyViewed,
    language,
    t,
    activeModal,
    setActiveModal,
    clearBuyNow,
    websiteSettings,
    shopToast,
    setShopToast,
  } = useShop();

  const [route, setRoute] = useState<AppRoute>(() => parseCurrentRoute());
  const activeModalRef = useRef<string | null>(activeModal);
  const clearBuyNowRef = useRef(clearBuyNow);
  activeModalRef.current = activeModal;
  clearBuyNowRef.current = clearBuyNow;

  // Use manual scroll restoration so Back/Forward accurately returns to previous position
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    let scrollTimer: number | null = null;
    const handleScrollSave = () => {
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        saveScrollPosition();
      }, 100);
    };

    window.addEventListener('scroll', handleScrollSave, { passive: true });
    return () => {
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      window.removeEventListener('scroll', handleScrollSave);
    };
  }, []);

  // Synchronize route state on push/replace navigation, popstate, and hashchange
  useEffect(() => {
    const applyRoute = (scrollBehavior?: 'top' | 'restore' | 'preserve') => {
      const next = parseCurrentRoute();
      setRoute(next);

      if (next.type === 'bondhame') {
        setIsAdminView(true);
      } else {
        setIsAdminView(false);
      }

      if (next.type === 'category') {
        setSelectedCategory(next.categoryId === 'all' ? null : next.categoryId);
        setSelectedNeed(next.params.get('need'));
      } else if (next.type === 'products') {
        setSelectedCategory(null);
        setSelectedNeed(next.params.get('need'));
      } else if (
        next.type === 'home' ||
        next.type === 'product' ||
        next.type === 'info' ||
        next.type === 'not_found'
      ) {
        setSelectedCategory(null);
        setSelectedNeed(null);
        setSelectedMaxBudget(null);
      }

      if (next.type === 'modal_route') {
        if (next.modal === 'livechat') {
          setActiveModal(null);
          window.setTimeout(() => {
            window.dispatchEvent(new CustomEvent('jps:open-livechat'));
          }, 0);
        } else {
          setActiveModal(next.modal);
        }
      }

      if (typeof window !== 'undefined') {
        if (scrollBehavior === 'top') {
          window.scrollTo({ top: 0, behavior: 'auto' });
        } else if (scrollBehavior === 'restore') {
          const targetY = readSavedScrollPosition();
          if (targetY !== null) {
            requestAnimationFrame(() => {
              window.scrollTo({ top: targetY, behavior: 'auto' });
              window.setTimeout(() => {
                window.scrollTo({ top: targetY, behavior: 'auto' });
              }, 80);
            });
          } else {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
        }
      }
    };

    const handleCustomNavigate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ preserveScroll?: boolean; scrollToTop?: boolean }>).detail;
      if (detail?.preserveScroll) {
        applyRoute('preserve');
      } else if (detail?.scrollToTop) {
        // Close transient overlay modals (e.g. HelpMeChoose, Search, QuickView, Compare, Cart, Checkout)
        // when navigating to a new route so the target page is immediately visible
        const transientModals = new Set([
          'search',
          'quickView',
          'helpMeChoose',
          'compare',
          'cart',
          'checkout',
        ]);
        const currentModal = activeModalRef.current;
        if (currentModal && transientModals.has(currentModal)) {
          if (currentModal === 'checkout') clearBuyNowRef.current();
          setActiveModal(null);
        }
        applyRoute('top');
      } else {
        applyRoute('preserve');
      }
    };

    const handlePopState = () => {
      applyRoute('restore');
    };

    const handleHashChange = () => {
      applyRoute('preserve');
    };

    applyRoute('preserve');
    window.addEventListener(NAV_EVENT_NAME, handleCustomNavigate);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener(NAV_EVENT_NAME, handleCustomNavigate);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [setActiveModal, setIsAdminView, setSelectedCategory, setSelectedNeed, setSelectedMaxBudget]);

  // Dynamically sync document title (home only — product/category pages manage their own title) and favicon
  useEffect(() => {
    if (route.type === 'home' && websiteSettings.storeName) {
      document.title = `${websiteSettings.storeName} - ${
        language === 'bn'
          ? websiteSettings.taglineBn || 'যা দরকার, এক জায়গায়'
          : websiteSettings.tagline || 'Everything you need, in one place'
      }`;
    }
    if (websiteSettings.faviconUrl) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = websiteSettings.faviconUrl;
    }
  }, [route.type, websiteSettings.storeName, websiteSettings.taglineBn, websiteSettings.tagline, websiteSettings.faviconUrl, language]);

  // Obsolete /admin entry route: Render standard 404 directly at /admin without redirecting or exposing admin panel
  if (route.type === 'admin_blocked') {
    return (
      <div className="min-h-screen bg-[#faf9f7] flex flex-col items-center justify-center p-4 text-center">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 border border-[#e6e3dd]">
          <div className="w-16 h-16 rounded-2xl bg-[#faf9f7] text-[#111827] flex items-center justify-center mx-auto mb-4 font-bold text-2xl border border-[#e6e3dd] tabular-nums">
            404
          </div>
          <h1 className="text-xl font-semibold text-[#111827] mb-2">পৃষ্ঠাটি পাওয়া যায়নি</h1>
          <p className="text-sm text-gray-500 mb-6 leading-relaxed">
            আপনি যে ঠিকানায় প্রবেশ করতে চেয়েছেন তা কার্যকর নয়।
          </p>
          <button
            onClick={() => navigateTo('/')}
            className="w-full py-3 min-h-[44px] bg-[#111827] hover:bg-[#1f2937] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            হোমপেজে ফিরে যান
          </button>
        </div>
      </div>
    );
  }

  // Handle /bondhame as the ONLY valid admin entry route
  if (route.type === 'bondhame' || (isAdminView && adminUser)) {
    return (
      <>
        <div id="jps-app-shell">
          {adminUser ? <AdminPanel /> : <BondhameLoginPortal />}
        </div>
        <InvoiceModal />
      </>
    );
  }

  // Homepage sections collections (only published products)
  const publishedProducts = products.filter(p => p.isPublished !== false);
  const trendingProducts = publishedProducts.filter(p => p.isTrending).slice(0, 4);
  const newArrivals = publishedProducts.filter(p => p.isNewArrival).slice(0, 4);
  const bestSellers = publishedProducts.filter(p => p.isBestSeller).slice(0, 4);
  const recentlyViewedProducts = publishedProducts.filter(p => recentlyViewed.includes(p.id)).slice(0, 4);

  return (
    <>
      <div id="jps-app-shell" className="min-h-screen flex flex-col bg-[#faf9f7] text-[#111827] font-sans max-w-full overflow-x-hidden">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-3 sm:px-6 w-full">
        {route.type === 'product' ? (
          <ProductDetailsPage productId={route.productId} />
        ) : route.type === 'category' ? (
          <CategoryListingPage categoryId={route.categoryId} params={route.params} />
        ) : route.type === 'products' ? (
          <CategoryListingPage categoryId="all" params={route.params} />
        ) : route.type === 'info' ? (
          <InfoPage mode={route.mode} />
        ) : route.type === 'not_found' ? (
          <div className="my-14 max-w-md mx-auto bg-white rounded-2xl p-8 border border-[#e6e3dd] text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#faf9f7] text-[#111827] flex items-center justify-center mx-auto mb-4 font-bold text-2xl border border-[#e6e3dd] tabular-nums">
              404
            </div>
            <h1 className="text-xl font-semibold text-[#111827] mb-2">
              {t('পৃষ্ঠাটি পাওয়া যায়নি', 'Page not found')}
            </h1>
            <p className="text-sm text-gray-500 mb-6 leading-relaxed">
              {t(
                'আপনি যে লিংকে প্রবেশ করতে চেয়েছেন তা খুঁজে পাওয়া যায়নি।',
                'The page you requested could not be found.'
              )}
            </p>
            <button
              onClick={() => navigateTo('/')}
              className="w-full py-3 min-h-[44px] bg-[#111827] hover:bg-[#1f2937] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {t('হোমপেজে ফিরে যান', 'Return Home')}
            </button>
          </div>
        ) : (
          /* Default Rich Homepage Layout */
          <>
            {/* 1. Hero Slider Banner */}
            <HeroSlider />

            {/* 2. Shop by Category Bar */}
            <CategoryBar />

            {/* Honest Empty Catalog State (no fake/demo products) */}
            {productsLoaded && publishedProducts.length === 0 && (
              <section className="my-8 bg-white rounded-2xl border border-[#e6e3dd] p-8 sm:p-10 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-xl bg-[#faf9f7] border border-[#e6e3dd] text-gray-500 flex items-center justify-center mx-auto">
                  <Package className="w-6 h-6" />
                </div>
                <h2 className="text-base sm:text-lg font-semibold text-[#111827]">
                  {t('বর্তমানে কোনো প্রকাশিত পণ্য নেই', 'No published products yet')}
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto leading-relaxed">
                  {t(
                    'নতুন পণ্য যুক্ত হলে এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে। কোনো তথ্য জানতে আমাদের সহায়তা কেন্দ্রে যোগাযোগ করুন।',
                    'Products will appear here automatically once published. Visit our Help Center for assistance.'
                  )}
                </p>
                <div className="pt-2">
                  <a
                    href="/contact"
                    onClick={e => {
                      e.preventDefault();
                      navigateTo('/contact');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#111827] hover:bg-[#1f2937] text-white text-xs font-semibold transition-colors"
                  >
                    <span>{t('যোগাযোগ করুন', 'Contact Us')}</span>
                  </a>
                </div>
              </section>
            )}

            {/* 3. Flash Sale Section with Countdown */}
            <FlashSaleSection />

            {/* 4. Trending Products */}
            {trendingProducts.length > 0 && (
              <section className="my-10">
                <div className="flex items-end justify-between mb-5 border-b border-[#e6e3dd] pb-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-semibold text-[#111827]">
                      {t('জনপ্রিয় কালেকশন', 'Trending Collection')}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                      {t('এই সপ্তাহে ক্রেতাদের সবচেয়ে পছন্দের পণ্যসমূহ', 'Most explored products this week')}
                    </p>
                  </div>

                  <a
                    href={buildCategoryUrl('all')}
                    onClick={e => {
                      e.preventDefault();
                      navigateTo(buildCategoryUrl('all'));
                    }}
                    className="text-xs font-semibold text-[#15803d] hover:underline flex items-center space-x-1 cursor-pointer shrink-0"
                  >
                    <span>{t('সব দেখুন', 'View All')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  {trendingProducts.map(prod => (
                    <ProductCard key={prod.id} product={prod} />
                  ))}
                </div>
              </section>
            )}

            {/* 5. Shop by Need (uses local state on homepage so scrolling stays intact) */}
            <ShopByNeedSection />

            {/* 6. Complete The Look */}
            <CompleteTheLookSection />

            {/* 7. New Arrivals */}
            {newArrivals.length > 0 && (
              <section className="my-10">
                <div className="flex items-end justify-between mb-5 border-b border-[#e6e3dd] pb-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-semibold text-[#111827]">
                      {t('নতুন কালেকশন', 'New Arrivals')}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                      {t('সদ্য যুক্ত হওয়া ফ্যাশন, গ্যাজেট ও নিত্যপ্রয়োজনীয় পণ্য', 'Freshly added fashion, gadgets and essentials')}
                    </p>
                  </div>

                  <a
                    href={buildCategoryUrl('all')}
                    onClick={e => {
                      e.preventDefault();
                      navigateTo(buildCategoryUrl('all'));
                    }}
                    className="text-xs font-semibold text-[#15803d] hover:underline flex items-center space-x-1 cursor-pointer shrink-0"
                  >
                    <span>{t('সব দেখুন', 'View All')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  {newArrivals.map(prod => (
                    <ProductCard key={prod.id} product={prod} />
                  ))}
                </div>
              </section>
            )}

            {/* 8. Shop by Budget */}
            <ShopByBudgetSection />

            {/* 9. Best Sellers */}
            {bestSellers.length > 0 && (
              <section className="my-10">
                <div className="flex items-end justify-between mb-5 border-b border-[#e6e3dd] pb-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-semibold text-[#111827]">
                      {t('গ্রাহকদের সেরা পছন্দ', 'Customer Favorites')}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                      {t('সর্বাধিক অর্ডারকৃত ও পরীক্ষিত মানের পণ্যসমূহ', 'Top ordered essentials across Bangladesh')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  {bestSellers.map(prod => (
                    <ProductCard key={prod.id} product={prod} />
                  ))}
                </div>
              </section>
            )}

            {/* 10. Recently Viewed Section */}
            {recentlyViewedProducts.length > 0 && (
              <section className="my-10 bg-white p-5 rounded-2xl border border-[#e6e3dd]">
                <div className="flex items-center space-x-2 mb-4">
                  <Clock className="w-4 h-4 text-gray-500" />
                  <h3 className="text-sm sm:text-base font-semibold text-[#111827]">
                    {t('সম্প্রতি দেখা পণ্য', 'Recently Viewed')}
                  </h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                  {recentlyViewedProducts.map(prod => (
                    <ProductCard key={prod.id} product={prod} />
                  ))}
                </div>
              </section>
            )}

            {/* 11. Trust & Service Section */}
            <TrustSection />
          </>
        )}
      </main>

      {/* Footer */}
      <Footer />

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />

      {/* Modals & Overlays */}
      <SmartSearchModal />
      <ImageSearchModal />
      <QuickViewModal />
      <HelpMeChooseModal />
      <ProductComparisonModal />
      <CartDrawer />
      <CheckoutModal />
      <OrderConfirmationModal />
      <OrderTrackingModal />
      <CustomerDashboardModal />
      <CustomerSupportModal />

      {/* Floating Contact Widget (Live Chat, Messenger, WhatsApp, Call) */}
      <FloatingContactWidget />

      {/* Global Shop Notification Toast */}
      {shopToast && (
        <div className="fixed top-5 right-5 z-[9999] max-w-sm w-full mx-4 sm:mx-0 bg-[#111827] text-white p-4 rounded-xl shadow-xl border border-gray-800 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 text-xs font-medium leading-relaxed">
            {shopToast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
            {shopToast.type === 'warning' && <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />}
            {shopToast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {shopToast.type === 'info' && <Info className="w-4 h-4 text-sky-400 shrink-0" />}
            <span>{shopToast.message}</span>
          </div>
          <button
            onClick={() => setShopToast(null)}
            className="text-gray-400 hover:text-white p-1 rounded-lg cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      </div>
      <InvoiceModal />
    </>
  );
};

export default function App() {
  return (
    <ShopProvider>
      <MainContent />
    </ShopProvider>
  );
}
