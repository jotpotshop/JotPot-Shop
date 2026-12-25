import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { BannerAspectInfo, evaluateBannerAspect } from '../utils/banner';

interface HeroBannerFrameProps {
  src?: string | null;
  alt: string;
  /** Visual surface tone used for subtle ambient backdrop around non-3:1 images */
  tone?: 'dark' | 'light';
  /** Optional className added to the outer 3:1 container */
  className?: string;
  /** Eagerly load hero slide to prevent LCP delay and slide-switch flashes */
  priority?: boolean;
  /** Callback invoked with natural image dimensions/ratio when image loads */
  onImageMeta?: (info: BannerAspectInfo) => void;
  /** Callback invoked if the image fails to load */
  onImageError?: (failedUrl: string) => void;
  /** Optional custom empty/error fallback rendered strictly inside the 3:1 frame */
  fallback?: React.ReactNode;
  /** Optional click handler (e.g., navigate to target category) */
  onClick?: () => void;
  /** Accessible label when clickable */
  ariaLabel?: string;
  children?: React.ReactNode;
}

/**
 * Shared uniform 3:1 landscape banner display component.
 * Guarantees:
 * - Identical 3:1 aspect ratio across mobile, tablet, laptop, and desktop (zero layout shift)
 * - ZERO cropping: foreground image strictly uses object-contain object-center
 * - Synchronous cached-image check (img.complete && naturalWidth > 0) so cached banners
 *   never stay stuck at opacity-0 or flash blank on slide switch
 * - Clean neutral light backdrop by default (never a black screen while loading or failing)
 */
export const HeroBannerFrame: React.FC<HeroBannerFrameProps> = ({
  src,
  alt,
  tone = 'light',
  className = '',
  priority = false,
  onImageMeta,
  onImageError,
  fallback,
  onClick,
  ariaLabel,
  children,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string>('');
  const [failedSrc, setFailedSrc] = useState<string>('');
  const [aspectBySrc, setAspectBySrc] = useState<Record<string, BannerAspectInfo>>({});

  const cleanSrc = typeof src === 'string' ? src.trim() : '';
  const isLoaded = Boolean(cleanSrc && loadedSrc === cleanSrc);
  const isFailed = Boolean(cleanSrc && failedSrc === cleanSrc);
  const aspectInfo = cleanSrc ? aspectBySrc[cleanSrc] || null : null;

  const markLoadedFromElement = (img: HTMLImageElement, targetSrc: string) => {
    setLoadedSrc(targetSrc);
    setFailedSrc(prev => (prev === targetSrc ? '' : prev));
    const info = evaluateBannerAspect(img.naturalWidth, img.naturalHeight);
    if (info) {
      setAspectBySrc(prev => (prev[targetSrc]?.width === info.width && prev[targetSrc]?.height === info.height ? prev : { ...prev, [targetSrc]: info }));
      onImageMeta?.(info);
    }
  };

  // Synchronous check handles browser-cached images that already finished loading before React effects ran
  useLayoutEffect(() => {
    if (!cleanSrc) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      markLoadedFromElement(img, cleanSrc);
    }
  }, [cleanSrc]);

  // Safety check in case load happened asynchronously right around mount
  useEffect(() => {
    if (!cleanSrc) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0 && loadedSrc !== cleanSrc) {
      markLoadedFromElement(img, cleanSrc);
    }
  }, [cleanSrc, loadedSrc]);

  const showImage = Boolean(cleanSrc && !isFailed);
  const needsAmbientBackdrop =
    showImage && isLoaded && aspectInfo !== null && !aspectInfo.isRecommended3x1;

  const baseBg = tone === 'dark' ? 'bg-[#1f2937]' : 'bg-[#f4f2ed]';
  const skeletonBg = tone === 'dark' ? 'bg-[#374151]' : 'bg-[#ebe8e1]';

  const content = (
    <>
      {/* Subtle neutral loading placeholder — keeps exact 3:1 geometry without flashing black */}
      {showImage && !isLoaded && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 ${skeletonBg} animate-pulse z-0`}
        />
      )}

      {/* Color-matched ambient backdrop ONLY for non-3:1 images (decorative, zero cropping of foreground) */}
      {needsAmbientBackdrop && (
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none z-0">
          <img
            src={cleanSrc}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain scale-[2.6] blur-3xl opacity-45 saturate-110"
          />
          <div
            className={`absolute inset-0 ${
              tone === 'dark' ? 'bg-[#1f2937]/30' : 'bg-[#f4f2ed]/45'
            }`}
          />
        </div>
      )}

      {/* Foreground Full Image — strictly object-contain, never cropped or stretched */}
      {showImage ? (
        <img
          ref={imgRef}
          src={cleanSrc}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onLoad={e => {
            markLoadedFromElement(e.currentTarget, cleanSrc);
          }}
          onError={() => {
            setFailedSrc(cleanSrc);
            setLoadedSrc(prev => (prev === cleanSrc ? '' : prev));
            onImageError?.(cleanSrc);
          }}
          className={`relative z-[1] w-full h-full object-contain object-center select-none transition-opacity duration-300 ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : fallback ? (
        <div className="absolute inset-0 z-[1]">{fallback}</div>
      ) : (
        <div
          className={`absolute inset-0 z-[1] flex flex-col items-center justify-center gap-1.5 ${
            tone === 'dark' ? 'text-gray-300' : 'text-[#6b7280]'
          }`}
        >
          <ImageIcon className="w-6 h-6 opacity-70" />
        </div>
      )}

      {children}
    </>
  );

  if (onClick) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={ariaLabel || alt}
        onClick={onClick}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
        className={`relative aspect-[3/1] w-full overflow-hidden ${baseBg} cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#15803d] ${className}`}
      >
        {content}
      </div>
    );
  }

  return (
    <div className={`relative aspect-[3/1] w-full overflow-hidden ${baseBg} ${className}`}>
      {content}
    </div>
  );
};
