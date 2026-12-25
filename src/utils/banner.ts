export const BANNER_TARGET_ASPECT = 3; // 3:1 Landscape (e.g., 1500x500, 1800x600, 1200x400)
export const BANNER_ASPECT_TOLERANCE = 0.08; // ~8% tolerance for rounding

export interface BannerAspectInfo {
  width: number;
  height: number;
  ratio: number;
  ratioLabel: string;
  isRecommended3x1: boolean;
  deviationPercent: number;
  orientation: 'landscape' | 'portrait' | 'square';
}

const KNOWN_RATIOS: ReadonlyArray<{ ratio: number; label: string }> = [
  { ratio: 3 / 1, label: '3:1' },
  { ratio: 2.5 / 1, label: '5:2' },
  { ratio: 21 / 9, label: '21:9' },
  { ratio: 2 / 1, label: '2:1' },
  { ratio: 16 / 9, label: '16:9' },
  { ratio: 16 / 10, label: '16:10' },
  { ratio: 3 / 2, label: '3:2' },
  { ratio: 4 / 3, label: '4:3' },
  { ratio: 5 / 4, label: '5:4' },
  { ratio: 1, label: '1:1' },
  { ratio: 4 / 5, label: '4:5' },
  { ratio: 3 / 4, label: '3:4' },
  { ratio: 2 / 3, label: '2:3' },
  { ratio: 9 / 16, label: '9:16' },
];

export function formatBannerRatioLabel(width: number, height: number): string {
  if (!width || !height || width <= 0 || height <= 0) return '—';
  const ratio = width / height;
  for (const known of KNOWN_RATIOS) {
    if (Math.abs(ratio - known.ratio) / known.ratio <= 0.04) {
      return known.label;
    }
  }
  if (ratio >= 1) {
    return `${ratio.toFixed(2)}:1`;
  }
  return `1:${(1 / ratio).toFixed(2)}`;
}

/**
 * Evaluates an image's natural dimensions against the recommended 3:1 landscape hero ratio.
 * Never crops or alters the original image.
 */
export function evaluateBannerAspect(width: number, height: number): BannerAspectInfo | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }
  const ratio = width / height;
  const deviation = Math.abs(ratio - BANNER_TARGET_ASPECT) / BANNER_TARGET_ASPECT;
  const isRecommended3x1 = deviation <= BANNER_ASPECT_TOLERANCE;
  const orientation: BannerAspectInfo['orientation'] =
    Math.abs(ratio - 1) <= 0.04 ? 'square' : ratio > 1 ? 'landscape' : 'portrait';

  return {
    width: Math.round(width),
    height: Math.round(height),
    ratio,
    ratioLabel: formatBannerRatioLabel(width, height),
    isRecommended3x1,
    deviationPercent: Math.round(deviation * 100),
    orientation,
  };
}

/**
 * Reads an image File's natural dimensions strictly read-only (no cropping, no resizing).
 */
export function readImageFileDimensions(
  file: File
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !file || !file.type.startsWith('image/')) {
      resolve(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      URL.revokeObjectURL(objectUrl);
      resolve(w > 0 && h > 0 ? { width: w, height: h } : null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

/**
 * Verifies that a remote image URL is actually reachable and decodes cleanly in the browser.
 * Used by Admin Banner Management before saving a newly uploaded URL to Firestore.
 */
export function probeImageLoadable(
  url: string,
  timeoutMs = 8000
): Promise<{ ok: boolean; width: number; height: number }> {
  return new Promise((resolve) => {
    const cleanUrl = typeof url === 'string' ? url.trim() : '';
    if (!cleanUrl || typeof window === 'undefined') {
      resolve({ ok: false, width: 0, height: 0 });
      return;
    }

    let settled = false;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';

    const finish = (ok: boolean, width = 0, height = 0) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve({ ok, width, height });
    };

    const timer = window.setTimeout(() => finish(false), timeoutMs);
    img.onload = () => {
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      finish(w > 0 && h > 0, w, h);
    };
    img.onerror = () => finish(false);
    img.src = cleanUrl;
  });
}

