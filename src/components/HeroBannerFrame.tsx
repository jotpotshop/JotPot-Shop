import React, { useEffect, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { BannerAspectInfo, evaluateBannerAspect } from '../utils/banner';

interface HeroBannerFrameProps {
  src?: string | null;
  alt: string;
  /** Visual surface tone used for subtle ambient backdrop around non-3:1 images */
  tone?: 'dark' | 'light';
  /** Optional className added to the outer 3:1 container */
  className?: string;
  /** Eagerly load first hero slide to prevent LCP delay */
  priority?: boolean;
  /** Callback invoked with natural image dimensions/ratio when image loads */
  onImageMeta?: (info: BannerAspectInfo) => void;
  /** Callback invoked if the image fails to load */
  onImageError?: () => void;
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
 * - Identical 3:1 aspect ratio across mobile, tablet, laptop, and desktop (zero layout jump)
 * - ZERO cropping: foreground image strictly uses object-contain object-center
 * - Cohesive blurred ambient backdrop derived from the same image so any non-3:1
 *   letterbox/pillarbox space blends cleanly without harsh empty bars
 * - Graceful skeleton loading and error states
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
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [aspectInfo, setAspectInfo] = useState<BannerAspectInfo | null>(null);

  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    setAspectInfo(null);
  }, [cleanSrc]);

  const showImage = Boolean(cleanSrc && !failed);
  // Render matching ambient fill when image aspect differs from 3:1 so margins blend seamlessly
  const needsAmbientBackdrop =
    showImage && loaded && aspectInfo !== null && !aspectInfo.isRecommended3x1;

  const baseBg = tone === 'dark' ? 'bg-[#0f172a]' : 'bg-[#f3f1ec]';
  const skeletonBg = tone === 'dark' ? 'bg-[#1e293b]' : 'bg-[#ece9e2]';

  const content = (
    <>
      {/* Subtle loading placeholder — keeps exact 3:1 geometry before image arrives */}
      {showImage && !loaded && (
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
            className="w-full h-full object-contain scale-[2.6] blur-3xl opacity-60 saturate-125"
          />
          <div
            className={`absolute inset-0 ${
              tone === 'dark' ? 'bg-[#0f172a]/35' : 'bg-[#f3f1ec]/35'
            }`}
          />
        </div>
      )}

      {/* Foreground Full Image — strictly object-contain, never cropped or stretched */}
      {showImage ? (
        <img
          src={cleanSrc}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onLoad={e => {
            const img = e.currentTarget;
            setLoaded(true);
            const info = evaluateBannerAspect(img.naturalWidth, img.naturalHeight);
            if (info) {
              setAspectInfo(info);
              onImageMeta?.(info);
            }
          }}
          onError={() => {
            setFailed(true);
            setLoaded(false);
            onImageError?.();
          }}
          className={`relative z-[1] w-full h-full object-contain object-center select-none transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : fallback ? (
        <div className="absolute inset-0 z-[1]">{fallback}</div>
      ) : (
        <div
          className={`absolute inset-0 z-[1] flex flex-col items-center justify-center gap-1.5 ${
            tone === 'dark' ? 'text-gray-400' : 'text-[#6b7280]'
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
        className={`relative aspect-[3/1] w-full overflow-hidden ${baseBg} cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#16834A] ${className}`}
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
