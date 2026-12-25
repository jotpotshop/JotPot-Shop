import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight, ShieldCheck } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { buildCategoryUrl, navigateTo } from '../utils/navigation';
import { HeroBannerFrame } from './HeroBannerFrame';

const SWIPE_THRESHOLD_PX = 40;
const AUTOPLAY_INTERVAL_MS = 6500;

export const HeroSlider: React.FC = () => {
  const { t, heroBanners } = useShop();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  // Key image failures by URL (never by slide ID) so updating a slide URL recovers immediately
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const activeSlides = useMemo(
    () =>
      heroBanners && heroBanners.length > 0
        ? heroBanners.filter(b => b.active !== false)
        : [],
    [heroBanners]
  );

  const slides = useMemo(
    () =>
      activeSlides.length > 0
        ? activeSlides
        : [
            {
              id: 'default-fallback',
              badgeBn: 'সিজনাল কালেকশন',
              badgeEn: 'SEASONAL COLLECTION',
              titleBn: 'যা দরকার, এক জায়গায় — মানসম্মত ও বিশ্বস্ত পণ্য',
              titleEn: 'Curated Everyday Quality, Delivered Across Bangladesh',
              subtitleBn:
                'ছেলেদের প্রিমিয়াম শার্ট, ঐতিহ্যবাহী জামদানি শাড়ি ও নিত্যপ্রয়োজনীয় গ্যাজেটে বিশেষ মূল্যছাড়।',
              subtitleEn:
                'Thoughtfully selected fashion, traditional sarees, and lifestyle essentials.',
              ctaBn: 'কালেকশন দেখুন',
              ctaEn: 'Explore Collection',
              category: 'deals-offers',
              bgGradient: '',
              image: '',
            },
          ],
    [activeSlides]
  );

  // Preload all active slide images eagerly so slide transitions never flash blank or black
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urls = slides
      .map(s => (typeof s.image === 'string' ? s.image.trim() : ''))
      .filter(Boolean);

    urls.forEach(url => {
      const preloadImg = new Image();
      preloadImg.referrerPolicy = 'no-referrer';
      preloadImg.src = url;
    });
  }, [slides]);

  // Keep slide index safely in range if active slides change dynamically
  useEffect(() => {
    if (currentSlide >= slides.length) {
      setCurrentSlide(0);
    }
  }, [slides.length, currentSlide]);

  const goToNext = useCallback(() => {
    setCurrentSlide(prev => (prev + 1) % slides.length);
  }, [slides.length]);

  const goToPrev = useCallback(() => {
    setCurrentSlide(prev => (prev === 0 ? slides.length - 1 : prev - 1));
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const timer = setInterval(goToNext, AUTOPLAY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [slides.length, isPaused, goToNext]);

  const activeSlide = slides[currentSlide] || slides[0];
  if (!activeSlide) return null;

  const stripEmoji = (str?: string) =>
    (str || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
      .trim();

  const navigateSlide = (slideItem: typeof activeSlide) => {
    const targetCat = slideItem.category || 'deals-offers';
    navigateTo(buildCategoryUrl(targetCat, { need: slideItem.need || null }));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (slides.length <= 1) return;
    setIsPaused(true);
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (slides.length <= 1) {
      setIsPaused(false);
      return;
    }
    const startX = touchStartX.current;
    const startY = touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    setIsPaused(false);

    if (startX === null || startY === null) return;
    const deltaX = e.changedTouches[0].clientX - startX;
    const deltaY = e.changedTouches[0].clientY - startY;

    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      if (deltaX < 0) goToNext();
      else goToPrev();
    }
  };

  const markUrlFailed = useCallback((url: string) => {
    const clean = url.trim();
    if (!clean) return;
    setFailedUrls(prev => (prev[clean] ? prev : { ...prev, [clean]: true }));
  }, []);

  const renderFallbackPanel = (slideItem: typeof activeSlide) => {
    const sBadge = stripEmoji(t(slideItem.badgeBn, slideItem.badgeEn));
    const sTitle = t(slideItem.titleBn, slideItem.titleEn);
    const sSubtitle = t(slideItem.subtitleBn, slideItem.subtitleEn);
    const sCta = t(slideItem.ctaBn, slideItem.ctaEn);

    return (
      <div className="w-full h-full bg-[#f6f5f1] text-[#111827] flex items-center px-4 sm:px-10 lg:px-14 py-2 sm:py-4 border-b border-transparent">
        <div className="max-w-2xl space-y-1 sm:space-y-2.5 lg:space-y-3 min-w-0">
          {sBadge && (
            <div className="inline-flex items-center gap-1.5 text-[9px] sm:text-[11px] font-bold text-[#15803d] tracking-wide uppercase">
              <span className="w-3 sm:w-5 h-0.5 bg-[#15803d]" />
              <span className="truncate">{sBadge}</span>
            </div>
          )}
          <h1 className="font-editorial text-xs sm:text-2xl lg:text-4xl font-bold tracking-tight leading-[1.2] text-[#111827] line-clamp-2">
            {sTitle}
          </h1>
          {sSubtitle && (
            <p className="hidden md:block text-xs lg:text-sm text-[#4b5563] max-w-xl leading-relaxed line-clamp-2">
              {sSubtitle}
            </p>
          )}
          <div className="pt-0.5 sm:pt-1 flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => navigateSlide(slideItem)}
              className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold text-[10px] sm:text-xs lg:text-sm px-3 sm:px-5 py-1.5 sm:py-2 min-h-[26px] sm:min-h-[38px] rounded-lg inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
            >
              <span>{sCta || t('দেখুন', 'Explore')}</span>
              <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
            </button>
            <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-[#374151]">
              <ShieldCheck className="w-4 h-4 text-[#15803d] shrink-0" />
              <span>{t('চট্টগ্রামসহ সারা দেশে ক্যাশ অন ডেলিভারি', 'Cash on Delivery in Chattogram & Nationwide')}</span>
            </span>
          </div>
        </div>
      </div>
    );
  };

  const activeUrl = typeof activeSlide.image === 'string' ? activeSlide.image.trim() : '';
  const activeHasImage = Boolean(activeUrl) && !failedUrls[activeUrl];
  const badgeText = stripEmoji(t(activeSlide.badgeBn, activeSlide.badgeEn));
  const titleText = t(activeSlide.titleBn, activeSlide.titleEn);
  const subtitleText = t(activeSlide.subtitleBn, activeSlide.subtitleEn);
  const ctaText = t(activeSlide.ctaBn, activeSlide.ctaEn);

  return (
    <section
      className="relative w-full my-3 sm:my-5 rounded-xl border border-[#e6e3dd] bg-white overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-roledescription="carousel"
      aria-label={t('হিরো ব্যানার স্লাইডার', 'Hero Banner Slider')}
    >
      {/* Fixed 3:1 Slide Stack — keeps all slides mounted & cross-fading so transitions never flash black */}
      <div className="relative aspect-[3/1] w-full overflow-hidden bg-[#f4f2ed]">
        {slides.map((slideItem, index) => {
          const isCurrent = index === currentSlide;
          const cleanUrl = typeof slideItem.image === 'string' ? slideItem.image.trim() : '';
          const hasValidImage = Boolean(cleanUrl) && !failedUrls[cleanUrl];
          const itemTitle = t(slideItem.titleBn, slideItem.titleEn);
          const itemCta = t(slideItem.ctaBn, slideItem.ctaEn);

          return (
            <div
              key={String(slideItem.id ?? index)}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 transition-opacity duration-300 ease-in-out ${
                isCurrent ? 'opacity-100 z-[2] pointer-events-auto' : 'opacity-0 z-[1] pointer-events-none'
              }`}
            >
              <HeroBannerFrame
                src={hasValidImage ? cleanUrl : ''}
                alt={itemTitle || t('হিরো ব্যানার', 'Hero Banner')}
                tone="light"
                priority
                onClick={hasValidImage && isCurrent ? () => navigateSlide(slideItem) : undefined}
                ariaLabel={itemTitle || itemCta || t('কালেকশন দেখুন', 'Explore Collection')}
                onImageError={markUrlFailed}
                fallback={renderFallbackPanel(slideItem)}
              />
            </div>
          );
        })}

        {/* Slide Navigation Controls — strictly inside the fixed 3:1 frame */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                goToPrev();
              }}
              aria-label={t('আগের ব্যানার', 'Previous slide')}
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/85 hover:bg-white text-[#111827] border border-[#e5e7eb] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                goToNext();
              }}
              aria-label={t('পরবর্তী ব্যানার', 'Next slide')}
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/85 hover:bg-white text-[#111827] border border-[#e5e7eb] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Bottom Indicator Dots */}
            <div className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 rounded-full bg-white/85 border border-[#e5e7eb]">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setCurrentSlide(i);
                  }}
                  aria-label={t(`ব্যানার ${i + 1}`, `Go to slide ${i + 1}`)}
                  aria-current={currentSlide === i ? 'true' : undefined}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    currentSlide === i ? 'w-5 sm:w-6 bg-[#15803d]' : 'w-1.5 sm:w-2 bg-[#9ca3af] hover:bg-[#4b5563]'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Clean Unobtrusive Caption Bar below image (keeps 100% of banner artwork uncovered & constant height) */}
      {activeHasImage && (titleText || ctaText) && (
        <div className="bg-white border-t border-[#e6e3dd] px-3.5 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-semibold text-[#111827] truncate">
              {badgeText ? (
                <span className="text-[#15803d] font-bold mr-2">{badgeText}</span>
              ) : null}
              <span>{titleText}</span>
            </p>
            {subtitleText && (
              <p className="hidden sm:block text-[11px] sm:text-xs text-[#6b7280] truncate mt-0.5">
                {subtitleText}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigateSlide(activeSlide)}
            className="bg-[#15803d] hover:bg-[#166534] text-white text-[11px] sm:text-xs font-semibold px-3 sm:px-4 py-1.5 sm:py-2 min-h-[34px] sm:min-h-[36px] rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>{ctaText || t('দেখুন', 'Shop Now')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};
