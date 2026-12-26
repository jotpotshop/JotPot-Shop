import React, { useEffect, useState } from 'react';
import { ImageOff, Loader2, X } from 'lucide-react';
import { auth } from '../lib/firebase';

interface PrivateSupportImageProps {
  url: string;
  alt?: string;
  className?: string;
}

/**
 * Displays private Cloudflare R2 support attachments (`/api/storage/file/support/...`)
 * by attaching the signed-in user's Firebase Auth ID token in an Authorization header.
 * Never exposes private support images via public unauthenticated URLs.
 */
export const PrivateSupportImage: React.FC<PrivateSupportImageProps> = ({
  url,
  alt = 'সংযুক্ত ছবি',
  className = 'max-w-[210px] max-h-[180px] rounded-lg border border-gray-200 object-cover cursor-pointer',
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [failed, setFailed] = useState<boolean>(false);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);

  const isPrivateRoute = url.includes('/api/storage/file/support/');

  useEffect(() => {
    if (!url) {
      setLoading(false);
      setFailed(true);
      return;
    }

    if (!isPrivateRoute) {
      setObjectUrl(url);
      setLoading(false);
      setFailed(false);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    setLoading(true);
    setFailed(false);

    (async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          if (!cancelled) {
            setFailed(true);
            setLoading(false);
          }
          return;
        }
        const token = await user.getIdToken();
        const res = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setObjectUrl(createdUrl);
          setLoading(false);
        } else {
          URL.revokeObjectURL(createdUrl);
        }
      } catch {
        if (!cancelled) {
          setFailed(true);
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [url, isPrivateRoute]);

  if (loading) {
    return (
      <div className="w-[160px] h-[96px] rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center text-gray-500 gap-1.5 text-[11px]">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>ছবি লোড হচ্ছে...</span>
      </div>
    );
  }

  if (failed || !objectUrl) {
    return (
      <div className="px-2.5 py-2 rounded-lg border border-gray-200 bg-gray-50 text-gray-600 text-[11px] flex items-center gap-1.5">
        <ImageOff className="w-3.5 h-3.5 shrink-0" />
        <span>ছবিটি দেখানো যায়নি</span>
      </div>
    );
  }

  return (
    <>
      <img
        src={objectUrl}
        alt={alt}
        className={className}
        onClick={() => setLightboxOpen(true)}
      />
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white text-gray-900 hover:bg-gray-100 cursor-pointer"
            aria-label="Close image preview"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={objectUrl}
            alt={alt}
            className="max-w-full max-h-[90dvh] rounded-lg object-contain bg-white"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
};
