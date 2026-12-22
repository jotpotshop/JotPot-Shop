import React, { useState, useRef } from 'react';
import {
  Upload,
  X,
  Star,
  GripVertical,
  RefreshCw,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Link2,
  Plus,
} from 'lucide-react';
import type { ProductImageMeta } from '../../types';
import {
  uploadProductImage,
  computeFileHash,
  extractR2ObjectKeyFromUrl,
  deleteProductR2ObjectAndMeta,
} from '../../lib/r2Storage';

export const MAX_PRODUCT_IMAGES = 10;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const ALLOWED_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

export interface PendingUploadItem {
  tempId: string;
  file: File;
  previewUrl: string;
  progress: number;
  status: 'uploading' | 'error';
  error?: string;
  replaceIndex?: number;
  sourceHash?: string;
}

interface ProductGalleryManagerProps {
  productId: string;
  images: ProductImageMeta[];
  onChange: (next: ProductImageMeta[]) => void;
  onUploadingChange?: (isUploading: boolean) => void;
  /** Tracks newly uploaded R2 items in this modal session so Cancel can roll them back cleanly. */
  onTrackSessionUpload?: (meta: ProductImageMeta) => void;
  validationError?: string;
}

function normalizeGalleryOrder(list: ProductImageMeta[]): ProductImageMeta[] {
  if (list.length === 0) return [];
  const primaryIdx = list.findIndex(item => item.isPrimary);
  const effectivePrimaryIdx = primaryIdx >= 0 ? primaryIdx : 0;
  return list.map((item, idx) => ({
    ...item,
    displayOrder: idx,
    isPrimary: idx === effectivePrimaryIdx,
  }));
}

function isValidImageFile(file: File): { valid: boolean; reason?: string } {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const typeOk = file.type ? ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) : true;
  const extOk = ALLOWED_EXTS.has(ext);
  if (!extOk || !typeOk) {
    return {
      valid: false,
      reason: `"${file.name}" ফাইল ফরম্যাট গ্রহণযোগ্য নয়। শুধু JPG, PNG, WebP বা GIF ছবি দিন।`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, reason: `"${file.name}" ফাইলটি খালি বা নষ্ট।` };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      reason: `"${file.name}" ফাইলের আকার ৫ MB-এর বেশি (${(file.size / (1024 * 1024)).toFixed(1)} MB)। সর্বোচ্চ ৫ MB অনুমোদিত।`,
    };
  }
  return { valid: true };
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const ProductGalleryManager: React.FC<ProductGalleryManagerProps> = ({
  productId,
  images,
  onChange,
  onUploadingChange,
  onTrackSessionUpload,
  validationError,
}) => {
  const [pending, setPending] = useState<PendingUploadItem[]>([]);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [isDraggingZone, setIsDraggingZone] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdxRef = useRef<number | null>(null);
  const imagesRef = useRef<ProductImageMeta[]>(images);
  imagesRef.current = images;

  const updatePendingAndNotify = (updater: (prev: PendingUploadItem[]) => PendingUploadItem[]) => {
    setPending(prev => {
      const next = updater(prev);
      const anyUploading = next.some(p => p.status === 'uploading');
      if (onUploadingChange) onUploadingChange(anyUploading);
      return next;
    });
  };

  const commitImages = (next: ProductImageMeta[]) => {
    const normalized = normalizeGalleryOrder(next.slice(0, MAX_PRODUCT_IMAGES));
    imagesRef.current = normalized;
    onChange(normalized);
  };

  const performSingleUpload = async (item: PendingUploadItem) => {
    updatePendingAndNotify(prev =>
      prev.map(p => (p.tempId === item.tempId ? { ...p, status: 'uploading', progress: 8, error: undefined } : p))
    );

    try {
      const res = await uploadProductImage(item.file, productId, pct => {
        updatePendingAndNotify(prev =>
          prev.map(p => (p.tempId === item.tempId ? { ...p, progress: pct } : p))
        );
      });

      const meta: ProductImageMeta = {
        productId,
        imageId: res.fileId,
        objectKey: res.storagePath,
        imageUrl: res.downloadUrl,
        ...(res.thumbnailUrl ? { thumbnailUrl: res.thumbnailUrl } : {}),
        ...(res.thumbnailKey ? { thumbnailKey: res.thumbnailKey } : {}),
        displayOrder: imagesRef.current.length,
        isPrimary: imagesRef.current.length === 0,
        uploadedAt: res.createdAt || new Date().toISOString(),
        contentType: res.contentType,
        fileSize: res.fileSize,
        ...(res.width ? { width: res.width } : {}),
        ...(res.height ? { height: res.height } : {}),
        ...(item.sourceHash ? { sourceHash: item.sourceHash } : {}),
      };

      if (onTrackSessionUpload) {
        onTrackSessionUpload(meta);
      }

      // Check duplicate URL safely before inserting
      const current = imagesRef.current;
      if (item.replaceIndex !== undefined && item.replaceIndex >= 0 && item.replaceIndex < current.length) {
        const replaced = current[item.replaceIndex];
        const nextList = current.map((img, i) =>
          i === item.replaceIndex
            ? {
                ...meta,
                displayOrder: replaced.displayOrder,
                isPrimary: replaced.isPrimary,
              }
            : img
        );
        commitImages(nextList);
      } else {
        if (current.length >= MAX_PRODUCT_IMAGES) {
          // Clean up R2 object since max cap was hit concurrently
          deleteProductR2ObjectAndMeta({
            objectKey: meta.objectKey,
            imageUrl: meta.imageUrl,
            thumbnailKey: meta.thumbnailKey,
            imageId: meta.imageId,
          }).catch(() => {});
          setNoticeError(`একটি পণ্যের জন্য সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি আপলোড করা যাবে।`);
        } else if (!current.some(img => img.imageUrl === meta.imageUrl)) {
          commitImages([...current, meta]);
        }
      }

      URL.revokeObjectURL(item.previewUrl);
      updatePendingAndNotify(prev => prev.filter(p => p.tempId !== item.tempId));
    } catch (err: any) {
      updatePendingAndNotify(prev =>
        prev.map(p =>
          p.tempId === item.tempId
            ? {
                ...p,
                status: 'error',
                error: err?.message || 'Cloudflare R2-তে ছবি আপলোড ব্যর্থ হয়েছে। আবার চেষ্টা করুন।',
              }
            : p
        )
      );
    }
  };

  const handleFilesSelected = async (rawFiles: FileList | File[], replaceIndex?: number) => {
    setNoticeError(null);
    const filesArr = Array.from(rawFiles || []);
    if (filesArr.length === 0) return;

    if (replaceIndex !== undefined) {
      const file = filesArr[0];
      const check = isValidImageFile(file);
      if (!check.valid) {
        setNoticeError(check.reason || 'অকার্যকর ফাইল।');
        return;
      }
      const hash = await computeFileHash(file);
      const isDuplicate = imagesRef.current.some(
        (img, idx) => idx !== replaceIndex && img.sourceHash && img.sourceHash === hash
      );
      if (isDuplicate) {
        setNoticeError(`"${file.name}" ছবিটি ইতিমধ্যে এই গ্যালারিতে যুক্ত করা আছে। ডুপ্লিকেট ছবি প্রতিরোধ করা হয়েছে।`);
        return;
      }
      const pendingItem: PendingUploadItem = {
        tempId: `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        progress: 5,
        status: 'uploading',
        replaceIndex,
        sourceHash: hash,
      };
      updatePendingAndNotify(prev => [...prev, pendingItem]);
      performSingleUpload(pendingItem);
      return;
    }

    const activeCount =
      imagesRef.current.length + pending.filter(p => p.status === 'uploading' && p.replaceIndex === undefined).length;
    const remainingSlots = MAX_PRODUCT_IMAGES - activeCount;

    if (remainingSlots <= 0) {
      setNoticeError(`একটি পণ্যের জন্য সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি দেওয়া যাবে। নতুন ছবি যোগ করতে আগে একটি ছবি সরান।`);
      return;
    }

    const messages: string[] = [];
    let acceptedFiles = filesArr;
    if (filesArr.length > remainingSlots) {
      acceptedFiles = filesArr.slice(0, remainingSlots);
      messages.push(
        `একটি পণ্যের জন্য সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি দেওয়া যাবে। প্রথম ${remainingSlots}টি ছবি আপলোডের জন্য নির্বাচন করা হয়েছে।`
      );
    }

    const existingHashes = new Set<string>([
      ...imagesRef.current.map(i => i.sourceHash).filter((h): h is string => Boolean(h)),
      ...pending.map(p => p.sourceHash).filter((h): h is string => Boolean(h)),
    ]);

    const toUpload: PendingUploadItem[] = [];
    for (const file of acceptedFiles) {
      const check = isValidImageFile(file);
      if (!check.valid) {
        messages.push(check.reason || `"${file.name}" অকার্যকর ফাইল।`);
        continue;
      }
      const hash = await computeFileHash(file);
      if (existingHashes.has(hash)) {
        messages.push(`"${file.name}" ছবিটি ইতিমধ্যে যোগ করা হয়েছে (ডুপ্লিকেট বাদ দেওয়া হয়েছে)।`);
        continue;
      }
      existingHashes.add(hash);
      toUpload.push({
        tempId: `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        progress: 4,
        status: 'uploading',
        sourceHash: hash,
      });
    }

    if (messages.length > 0) {
      setNoticeError(messages.join(' '));
    }

    if (toUpload.length === 0) return;

    updatePendingAndNotify(prev => [...prev, ...toUpload]);

    // Upload sequentially with small concurrency (2 at a time) for reliability on slow networks
    const queue = [...toUpload];
    const worker = async () => {
      while (queue.length > 0) {
        const next = queue.shift();
        if (next) {
          await performSingleUpload(next);
        }
      }
    };
    await Promise.all([worker(), worker()]);
  };

  const handleSetPrimary = (targetIdx: number) => {
    const next = images.map((img, i) => ({
      ...img,
      isPrimary: i === targetIdx,
    }));
    // Move primary image to index 0 for consistent storefront ordering
    const primary = next[targetIdx];
    const rest = next.filter((_, i) => i !== targetIdx);
    commitImages([{ ...primary, isPrimary: true }, ...rest.map(r => ({ ...r, isPrimary: false }))]);
  };

  const handleRemoveImage = (targetIdx: number) => {
    const next = images.filter((_, i) => i !== targetIdx);
    commitImages(next);
  };

  const handleMove = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= images.length || fromIdx === toIdx) return;
    const copy = [...images];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    // Keep the first image as Main if user moves something to position 0
    if (toIdx === 0 || fromIdx === 0) {
      commitImages(copy.map((item, i) => ({ ...item, isPrimary: i === 0 })));
    } else {
      commitImages(copy);
    }
  };

  const handleAddUrl = () => {
    setNoticeError(null);
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isSafeHttpUrl(trimmed)) {
      setNoticeError('সঠিক ওয়েব ইমেজ লিংক দিন (https:// দিয়ে শুরু)।');
      return;
    }
    if (images.length >= MAX_PRODUCT_IMAGES) {
      setNoticeError(`একটি পণ্যের জন্য সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি দেওয়া যাবে।`);
      return;
    }
    if (images.some(img => img.imageUrl === trimmed)) {
      setNoticeError('এই ইমেজ লিংকটি ইতিমধ্যে গ্যালারিতে যুক্ত করা আছে।');
      return;
    }
    const meta: ProductImageMeta = {
      productId,
      imageId: `url_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      objectKey: extractR2ObjectKeyFromUrl(trimmed) || '',
      imageUrl: trimmed,
      displayOrder: images.length,
      isPrimary: images.length === 0,
      uploadedAt: new Date().toISOString(),
    };
    commitImages([...images, meta]);
    setUrlInput('');
    setShowUrlInput(false);
  };

  const handleDismissPending = (tempId: string) => {
    const target = pending.find(p => p.tempId === tempId);
    if (target) URL.revokeObjectURL(target.previewUrl);
    updatePendingAndNotify(prev => prev.filter(p => p.tempId !== tempId));
  };

  const totalCount = images.length;
  const isAtLimit = totalCount >= MAX_PRODUCT_IMAGES;

  return (
    <div className="space-y-3 pt-2 border-t border-[#e6e3dd]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="font-bold text-[#111827] text-xs flex items-center gap-1.5">
            <ImageIcon className="w-4 h-4 text-[#881337]" />
            <span>পণ্যের ইমেজ গ্যালারি (সর্বোচ্চ {MAX_PRODUCT_IMAGES}টি ছবি) *</span>
          </label>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Cloudflare R2-তে WebP ফরম্যাটে আপলোড হয়। ড্র্যাগ করে ক্রম পরিবর্তন ও কভার ছবি নির্বাচন করুন।
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${
              isAtLimit
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-[#faf9f7] border-[#e6e3dd] text-[#111827]'
            }`}
          >
            {totalCount} / {MAX_PRODUCT_IMAGES} ছবি
          </span>
          <button
            type="button"
            onClick={() => setShowUrlInput(v => !v)}
            className="text-[11px] font-medium text-gray-600 hover:text-[#111827] border border-[#e6e3dd] bg-white px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
          >
            <Link2 className="w-3 h-3" />
            <span>লিংক যোগ</span>
          </button>
        </div>
      </div>

      {/* Notice / Validation Errors */}
      {(noticeError || validationError) && (
        <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-[#881337] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1 leading-relaxed">{noticeError || validationError}</div>
          {noticeError && (
            <button
              type="button"
              onClick={() => setNoticeError(null)}
              className="text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
              aria-label="বন্ধ করুন"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Optional URL Add Input */}
      {showUrlInput && (
        <div className="flex items-center gap-2 bg-[#faf9f7] p-2.5 rounded-xl border border-[#e6e3dd]">
          <input
            type="url"
            value={urlInput}
            onChange={e => setUrlInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddUrl();
              }
            }}
            placeholder="https://assets.jotpotshop.com/products/..."
            className="flex-1 bg-white border border-[#e6e3dd] focus:border-[#111827] rounded-lg px-3 py-2 text-xs font-mono focus:outline-hidden"
          />
          <button
            type="button"
            onClick={handleAddUrl}
            className="bg-[#111827] hover:bg-black text-white text-xs font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>যোগ করুন</span>
          </button>
        </div>
      )}

      {/* Drag & Drop Multi-Upload Zone */}
      <div
        onDragOver={e => {
          e.preventDefault();
          if (!isAtLimit) setIsDraggingZone(true);
        }}
        onDragLeave={() => setIsDraggingZone(false)}
        onDrop={e => {
          e.preventDefault();
          setIsDraggingZone(false);
          if (e.dataTransfer?.files?.length) {
            handleFilesSelected(e.dataTransfer.files);
          }
        }}
        onClick={() => {
          if (!isAtLimit) {
            fileInputRef.current?.click();
          } else {
            setNoticeError(`একটি পণ্যের জন্য সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি দেওয়া যাবে।`);
          }
        }}
        className={`border-2 border-dashed rounded-xl p-4 sm:p-5 text-center transition-colors ${
          isAtLimit
            ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
            : isDraggingZone
            ? 'border-[#881337] bg-rose-50/40 cursor-pointer'
            : 'border-[#d6d3cc] bg-[#faf9f7] hover:border-[#881337] cursor-pointer'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          className="hidden"
          onChange={e => {
            if (e.target.files?.length) {
              handleFilesSelected(e.target.files);
            }
            e.target.value = '';
          }}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={e => {
            const targetIdx = replaceTargetIdxRef.current;
            if (e.target.files?.length && targetIdx !== null) {
              handleFilesSelected(e.target.files, targetIdx);
            }
            replaceTargetIdxRef.current = null;
            e.target.value = '';
          }}
        />
        <div className="flex flex-col items-center justify-center gap-1.5">
          <div className="w-9 h-9 rounded-full bg-white border border-[#e6e3dd] flex items-center justify-center text-[#881337]">
            <Upload className="w-4 h-4" />
          </div>
          <p className="text-xs font-semibold text-[#111827]">
            {isAtLimit
              ? `সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি পূর্ণ হয়েছে`
              : 'একসাথে একাধিক ছবি সিলেক্ট করুন অথবা এখানে ড্র্যাগ করে ছাড়ুন'}
          </p>
          <p className="text-[11px] text-gray-500">
            JPG, PNG, WebP, GIF · সর্বোচ্চ ৫ MB প্রতি ছবি · বাকি {Math.max(0, MAX_PRODUCT_IMAGES - totalCount)}টি স্লট
          </p>
        </div>
      </div>

      {/* Pending / Failed Upload Queue */}
      {pending.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
          {pending.map(item => (
            <div
              key={item.tempId}
              className={`relative rounded-xl border overflow-hidden bg-white ${
                item.status === 'error' ? 'border-rose-300' : 'border-[#e6e3dd]'
              }`}
            >
              <div className="aspect-square relative bg-[#faf9f7]">
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="w-full h-full object-cover opacity-75"
                />
                {item.status === 'uploading' && (
                  <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center p-2 text-white">
                    <RefreshCw className="w-4 h-4 animate-spin mb-1" />
                    <span className="text-[11px] font-semibold tabular-nums">{item.progress}%</span>
                    <div className="w-full h-1 bg-white/30 rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-white transition-all duration-150"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  </div>
                )}
                {item.status === 'error' && (
                  <div className="absolute inset-0 bg-rose-950/75 flex flex-col items-center justify-center p-2 text-white text-center gap-1">
                    <AlertCircle className="w-4 h-4 text-rose-200" />
                    <span className="text-[10px] leading-tight line-clamp-2">{item.error}</span>
                    <div className="flex items-center gap-1 mt-0.5">
                      <button
                        type="button"
                        onClick={() => performSingleUpload(item)}
                        className="px-2 py-0.5 rounded bg-white text-[#111827] text-[10px] font-semibold cursor-pointer"
                      >
                        পুনরায়
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDismissPending(item.tempId)}
                        className="px-1.5 py-0.5 rounded bg-white/20 text-white text-[10px] cursor-pointer"
                      >
                        বাদ
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <p className="text-[10px] text-gray-500 truncate px-2 py-1">{item.file.name}</p>
            </div>
          ))}
        </div>
      )}

      {/* Uploaded / Saved Gallery Grid (Draggable Reorder + Cover + Replace + Remove) */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {images.map((img, idx) => {
            const isPrimary = idx === 0 ? (images.some(x => x.isPrimary) ? img.isPrimary : true) : img.isPrimary;
            return (
              <div
                key={img.imageId || `${img.imageUrl}-${idx}`}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={e => {
                  e.preventDefault();
                  if (dragIndex !== null && dragIndex !== idx) {
                    setDragOverIndex(idx);
                  }
                }}
                onDragLeave={() => setDragOverIndex(prev => (prev === idx ? null : prev))}
                onDrop={e => {
                  e.preventDefault();
                  if (dragIndex !== null && dragIndex !== idx) {
                    handleMove(dragIndex, idx);
                  }
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                className={`group relative rounded-xl border bg-white overflow-hidden transition-all ${
                  dragOverIndex === idx
                    ? 'border-[#881337] ring-2 ring-[#881337]/30'
                    : isPrimary
                    ? 'border-[#111827] ring-1 ring-[#111827]'
                    : 'border-[#e6e3dd]'
                }`}
              >
                {/* Image Preview */}
                <div className="relative aspect-square bg-[#faf9f7]">
                  <img
                    src={img.thumbnailUrl || img.imageUrl}
                    alt={`Product gallery ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />

                  {/* Order & Primary badge */}
                  <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                    <span className="bg-[#111827]/85 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded tabular-nums flex items-center gap-0.5">
                      <GripVertical className="w-2.5 h-2.5" />
                      {idx + 1}
                    </span>
                    {isPrimary && (
                      <span className="bg-[#881337] text-white text-[9px] font-semibold px-1.5 py-0.5 rounded">
                        কভার
                      </span>
                    )}
                  </div>

                  {/* Delete Button */}
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    title="ছবি সরান"
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/95 hover:bg-[#881337] text-gray-700 hover:text-white border border-[#e6e3dd] flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Controls Footer */}
                <div className="p-1.5 space-y-1 bg-white border-t border-[#e6e3dd]">
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, idx - 1)}
                      title="বামে সরান"
                      className="p-1 rounded border border-[#e6e3dd] text-gray-600 hover:text-[#111827] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        replaceTargetIdxRef.current = idx;
                        replaceInputRef.current?.click();
                      }}
                      title="এই ছবি পরিবর্তন করুন"
                      className="flex-1 text-[10px] font-semibold py-1 rounded border border-[#e6e3dd] text-gray-700 hover:border-[#111827] hover:bg-[#faf9f7] cursor-pointer"
                    >
                      পরিবর্তন
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={() => handleMove(idx, idx + 1)}
                      title="ডানে সরান"
                      className="p-1 rounded border border-[#e6e3dd] text-gray-600 hover:text-[#111827] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  {!isPrimary && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(idx)}
                      className="w-full text-[10px] font-semibold py-1 rounded bg-[#faf9f7] hover:bg-[#111827] hover:text-white text-[#111827] border border-[#e6e3dd] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <Star className="w-2.5 h-2.5" />
                      <span>মেইন ছবি করুন</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
