import React, { useState, useRef, useEffect } from 'react';
import {
  Settings,
  Truck,
  CreditCard,
  Globe,
  RotateCcw,
  Search,
  MessageCircle,
  LayoutGrid,
  Bell,
  Save,
  CheckCircle,
  Shield,
  Key,
  ExternalLink,
  Zap,
  Upload,
  Image as ImageIcon,
  Trash2,
  RefreshCw,
  AlertCircle,
  Smartphone,
  Bookmark,
  Database,
  Check,
  Eye,
  Info,
  Lock,
  X,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { CourierPartner, WebsiteSettings, HeroBannerSlide } from '../../types';
import { FIREBASE_PROJECT_INFO } from '../../lib/firebase';
import {
  uploadBrandingAsset,
  uploadHeroBannerImage,
  uploadAssetToR2,
  cleanupUnusedR2Asset,
} from '../../lib/r2Storage';
import { FirebaseConnectionDiagnosticCard } from './FirebaseConnectionDiagnosticCard';
import { R2StorageManagerPanel } from './R2StorageManagerPanel';
import { HeroBannerFrame } from '../HeroBannerFrame';
import {
  BannerAspectInfo,
  evaluateBannerAspect,
  probeImageLoadable,
  readImageFileDimensions,
} from '../../utils/banner';
import { getEffectiveFreeDeliveryThreshold } from '../../utils/cart';

export type SettingsSection =
  | 'general'
  | 'delivery'
  | 'payment'
  | 'courier'
  | 'homepage'
  | 'policy'
  | 'seo'
  | 'livechat'
  | 'orders';

export const BusinessSettingsManager: React.FC<{ initialSection?: SettingsSection }> = ({ initialSection }) => {
  const {
    websiteSettings,
    updateWebsiteSettings,
    deliverySettings,
    updateDeliverySettings,
    paymentSettings,
    updatePaymentSettings,
    courierConfigs,
    updateCourierConfig,
    returnPolicySettings,
    updateReturnPolicySettings,
    seoSettings,
    updateSeoSettings,
    liveChatSettings,
    updateLiveChatSettings,
    homepageSections,
    updateHomepageSections,
    orderSettings,
    updateOrderSettings,
    currentRole,
    categories,
    heroBanners,
    addHeroBanner,
    updateHeroBanner,
    deleteHeroBanner,
    firebaseStatus,
    isFirebaseConnected,
    refreshFirebaseConnection,
    saveBrandingToRemote,
    t,
    language,
  } = useShop();

  const [activeSettingsSection, setActiveSettingsSection] = useState<SettingsSection>(
    initialSection || 'general'
  );

  useEffect(() => {
    if (initialSection) {
      setActiveSettingsSection(initialSection);
    }
  }, [initialSection]);

  const [saveToast, setSaveToast] = useState(false);
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [isSavingDelivery, setIsSavingDelivery] = useState(false);
  const [deliveryStatusMsg, setDeliveryStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [deliveryDirty, setDeliveryDirty] = useState(false);
  const [draftDelivery, setDraftDelivery] = useState(() => ({
    ...deliverySettings,
    freeDeliveryEnabled:
      typeof deliverySettings.freeDeliveryEnabled === 'boolean'
        ? deliverySettings.freeDeliveryEnabled
        : (Number(deliverySettings.freeDeliveryThreshold) || 0) > 0,
  }));
  const [checkingFirebase, setCheckingFirebase] = useState(false);

  // Sync draft delivery settings from Firestore unless user has unsaved local edits
  useEffect(() => {
    if (deliveryDirty) return;
    setDraftDelivery({
      ...deliverySettings,
      freeDeliveryEnabled:
        typeof deliverySettings.freeDeliveryEnabled === 'boolean'
          ? deliverySettings.freeDeliveryEnabled
          : (Number(deliverySettings.freeDeliveryThreshold) || 0) > 0,
    });
  }, [deliverySettings, deliveryDirty]);

  const patchDraftDelivery = (patch: Partial<typeof draftDelivery>) => {
    setDeliveryDirty(true);
    setDeliveryStatusMsg(null);
    setDraftDelivery(prev => ({ ...prev, ...patch }));
  };

  // Draft state for Live Chat & Support settings (saves to Firestore only when Save is clicked)
  const [liveChatDirty, setLiveChatDirty] = useState(false);
  const [isSavingLiveChat, setIsSavingLiveChat] = useState(false);
  const [liveChatStatusMsg, setLiveChatStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [draftLiveChat, setDraftLiveChat] = useState(() => ({
    ...liveChatSettings,
    supportOnline: liveChatSettings.supportOnline !== false,
  }));

  useEffect(() => {
    if (liveChatDirty) return;
    setDraftLiveChat({
      ...liveChatSettings,
      supportOnline: liveChatSettings.supportOnline !== false,
    });
  }, [liveChatSettings, liveChatDirty]);

  const patchDraftLiveChat = (patch: Partial<typeof draftLiveChat>) => {
    setLiveChatDirty(true);
    setLiveChatStatusMsg(null);
    setDraftLiveChat(prev => ({ ...prev, ...patch }));
  };

  // Logo upload state & refs
  const logoInputRef = useRef<HTMLInputElement>(null);
  const mobileLogoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  // Hero Banner upload state & refs
  const bannerFileInputRef = useRef<HTMLInputElement>(null);
  const [activeUploadBannerId, setActiveUploadBannerId] = useState<string | number | null>(null);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [bannerStatusMessage, setBannerStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [bannerPreviewMode, setBannerPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [bannerAspectMap, setBannerAspectMap] = useState<Record<string, BannerAspectInfo>>({});
  const [pendingBannerUpload, setPendingBannerUpload] = useState<{
    bannerId: string | number;
    file: File;
    previewUrl: string;
    aspectInfo: BannerAspectInfo | null;
  } | null>(null);

  const [logoUploading, setLogoUploading] = useState(false);
  const [mobileLogoUploading, setMobileLogoUploading] = useState(false);
  const [faviconUploading, setFaviconUploading] = useState(false);
  const [avatarUploadProgress, setAvatarUploadProgress] = useState<number | null>(null);
  const [saveToastError, setSaveToastError] = useState<string | null>(null);
  const [confirmDeleteBannerId, setConfirmDeleteBannerId] = useState<string | number | null>(null);
  const [brandingStatusMessage, setBrandingStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const showSaveSuccess = () => {
    setSaveToastError(null);
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2500);
  };

  const showSaveError = (err?: string) => {
    setSaveToast(false);
    setSaveToastError(err || 'Firebase-এ সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।');
    setTimeout(() => setSaveToastError(null), 4000);
  };

  const isSuperAdmin = currentRole === 'SUPER_ADMIN' || currentRole === 'ADMIN';

  // Step 1: Select file and show full 3:1 pre-upload preview WITHOUT overwriting existing banner
  const handleBannerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeUploadBannerId) return;

    if (!isSuperAdmin) {
      setBannerStatusMessage({
        type: 'error',
        text: 'অনুমতি নেই: শুধুমাত্র Super Admin হিরো ব্যানার পরিবর্তন করতে পারবেন।',
      });
      if (bannerFileInputRef.current) bannerFileInputRef.current.value = '';
      return;
    }

    if (pendingBannerUpload?.previewUrl) {
      URL.revokeObjectURL(pendingBannerUpload.previewUrl);
    }

    const previewUrl = URL.createObjectURL(file);
    const dims = await readImageFileDimensions(file);
    const aspectInfo = dims ? evaluateBannerAspect(dims.width, dims.height) : null;

    setPendingBannerUpload({
      bannerId: activeUploadBannerId,
      file,
      previewUrl,
      aspectInfo,
    });
    setBannerStatusMessage(null);
    setActiveUploadBannerId(null);
    if (bannerFileInputRef.current) bannerFileInputRef.current.value = '';
  };

  const handleCancelPendingBanner = () => {
    if (pendingBannerUpload?.previewUrl) {
      URL.revokeObjectURL(pendingBannerUpload.previewUrl);
    }
    setPendingBannerUpload(null);
  };

  // Step 2: Confirm upload after inspecting the uncropped 3:1 Desktop/Mobile preview
  const handleConfirmPendingBannerUpload = async () => {
    if (!pendingBannerUpload || !isSuperAdmin) return;
    const { bannerId, file, previewUrl, aspectInfo } = pendingBannerUpload;

    setIsUploadingBanner(true);
    setActiveUploadBannerId(bannerId);
    setBannerStatusMessage(null);

    try {
      const res = await uploadHeroBannerImage(file, String(bannerId));
      const target = heroBanners.find(b => b.id === bannerId);
      if (target) {
        const probe = await probeImageLoadable(res.downloadUrl, 8000);
        if (!probe.ok) {
          throw new Error(
            'আপলোড করা ব্যানার ছবির URL ব্রাউজারে লোড হয়নি। তাই পুরোনো ব্যানার অক্ষত রাখা হয়েছে — দয়া করে আবার চেষ্টা করুন।'
          );
        }
        const verifiedAspect = evaluateBannerAspect(probe.width, probe.height) || aspectInfo;
        const saveRes = await updateHeroBanner({
          ...target,
          image: res.downloadUrl,
          imageStoragePath: res.storagePath,
        });
        if (!saveRes.success) {
          throw new Error(saveRes.error || 'হিরো ব্যানার Firebase-এ সংরক্ষণ করা যায়নি।');
        }
        if (verifiedAspect) {
          setBannerAspectMap(prev => ({
            ...prev,
            [String(target.id)]: verifiedAspect,
          }));
        }
        const ratioNote =
          aspectInfo && !aspectInfo.isRecommended3x1
            ? ` ⚠️ অনুপাত ${aspectInfo.ratioLabel} (${aspectInfo.width}×${aspectInfo.height}) — ৩:১ (1500×500 px) সুপারিশকৃত; মূল ছবি ক্রপ করা হয়নি, সম্পূর্ণ ছবিই দেখাবে।`
            : aspectInfo
              ? ` (${aspectInfo.ratioLabel} • ${aspectInfo.width}×${aspectInfo.height})`
              : '';
        setBannerStatusMessage({
          type: aspectInfo && !aspectInfo.isRecommended3x1 ? 'info' : 'success',
          text: `হিরো ব্যানার ইমেজ সফলভাবে আপলোড ও সেভ হয়েছে! (${file.name}, ${(file.size / 1024).toFixed(0)} KB)${ratioNote}`,
        });
      }
      URL.revokeObjectURL(previewUrl);
      setPendingBannerUpload(null);
    } catch (err) {
      setBannerStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'ব্যানার আপলোড ব্যর্থ হয়েছে।',
      });
    } finally {
      setIsUploadingBanner(false);
      setActiveUploadBannerId(null);
    }
  };

  const handleAddNewBanner = async () => {
    if (!isSuperAdmin) return;
    const newId = `banner-${Date.now()}`;
    const newSlide: HeroBannerSlide = {
      id: newId,
      badgeBn: 'স্পেশাল অফার',
      badgeEn: 'SPECIAL OFFER',
      titleBn: 'নতুন প্রিমিয়াম কালেকশন — সেরা অফারে কিনুন!',
      titleEn: 'Fresh Premium Arrivals — Shop with Exclusive Deals!',
      subtitleBn: 'সারা দেশে দ্রুত ক্যাশ অন ডেলিভারি এবং সহজ রিটার্ন সুবিধা।',
      subtitleEn: 'Express cash on delivery & hassle-free return policy across Bangladesh.',
      ctaBn: 'অফার দেখুন',
      ctaEn: 'Explore Deals',
      category: 'deals-offers',
      bgGradient: 'from-gray-900 to-gray-950',
      image: '',
      active: true,
    };
    const saveRes = await addHeroBanner(newSlide);
    if (!saveRes.success) {
      setBannerStatusMessage({
        type: 'error',
        text: saveRes.error || 'নতুন হিরো ব্যানার Firebase-এ সেভ করা যায়নি।',
      });
      return;
    }
    setBannerStatusMessage({
      type: 'success',
      text: 'নতুন হিরো ব্যানার স্লাইড তৈরি হয়েছে! নিচে ছবি আপলোড করুন ও টেক্সট পরিবর্তন করুন।',
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isSuperAdmin) {
      setBrandingStatusMessage({
        type: 'error',
        text: 'অনুমতি নেই: শুধুমাত্র Super Admin ওয়েবসাইট লোগো পরিবর্তন করতে পারবেন।',
      });
      return;
    }

    setLogoUploading(true);
    setBrandingStatusMessage(null);
    const previousLogoUrl = websiteSettings.logoUrl;

    try {
      const result = await uploadBrandingAsset(file, 'logo');
      const updated = {
        logoUrl: result.downloadUrl,
        logoStoragePath: result.storagePath,
      };
      const saved = await saveBrandingToRemote(updated);
      if (!saved) {
        cleanupUnusedR2Asset(result.downloadUrl, []).catch(() => {});
        throw new Error('লোগো Cloudflare R2-তে উঠেছে কিন্তু Firebase-এ সংরক্ষণ ব্যর্থ হয়েছে। আবার চেষ্টা করুন।');
      }
      if (previousLogoUrl && previousLogoUrl !== result.downloadUrl) {
        cleanupUnusedR2Asset(previousLogoUrl, [result.downloadUrl]).catch(() => {});
      }

      setBrandingStatusMessage({
        type: 'success',
        text: `ওয়েবসাইট লোগো সফলভাবে আপলোড ও সেভ হয়েছে! (${file.name}, ${(file.size / 1024).toFixed(1)} KB) — হেডার, মোবাইল ও ফুটারে প্রদর্শিত হচ্ছে।`,
      });
    } catch (err) {
      setBrandingStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'লোগো আপলোড ব্যর্থ হয়েছে। আবার চেষ্টা করুন।',
      });
    } finally {
      setLogoUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  // Handle Mobile Logo Upload
  const handleMobileLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isSuperAdmin) {
      setBrandingStatusMessage({
        type: 'error',
        text: 'অনুমতি নেই: শুধুমাত্র Super Admin মোবাইল লোগো পরিবর্তন করতে পারবেন।',
      });
      return;
    }

    setMobileLogoUploading(true);
    setBrandingStatusMessage(null);
    const previousMobileLogo = websiteSettings.mobileLogoUrl;

    try {
      const result = await uploadBrandingAsset(file, 'mobile_logo');
      const updated = {
        mobileLogoUrl: result.downloadUrl,
      };
      const saved = await saveBrandingToRemote(updated);
      if (!saved) {
        cleanupUnusedR2Asset(result.downloadUrl, []).catch(() => {});
        throw new Error('মোবাইল লোগো Firebase-এ সংরক্ষণ ব্যর্থ হয়েছে।');
      }
      if (previousMobileLogo && previousMobileLogo !== result.downloadUrl) {
        cleanupUnusedR2Asset(previousMobileLogo, [result.downloadUrl]).catch(() => {});
      }

      setBrandingStatusMessage({
        type: 'success',
        text: `মোবাইল লোগো সফলভাবে আপলোড ও সেভ হয়েছে! (${file.name})`,
      });
    } catch (err) {
      setBrandingStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'মোবাইল লোগো আপলোড ব্যর্থ হয়েছে।',
      });
    } finally {
      setMobileLogoUploading(false);
      if (mobileLogoInputRef.current) mobileLogoInputRef.current.value = '';
    }
  };

  // Handle Favicon Upload
  const handleFaviconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isSuperAdmin) {
      setBrandingStatusMessage({
        type: 'error',
        text: 'অনুমতি নেই: শুধুমাত্র Super Admin ফেভিকন পরিবর্তন করতে পারবেন।',
      });
      return;
    }

    setFaviconUploading(true);
    setBrandingStatusMessage(null);
    const previousFavicon = websiteSettings.faviconUrl;

    try {
      const result = await uploadBrandingAsset(file, 'favicon');
      const updated = {
        faviconUrl: result.downloadUrl,
      };
      const saved = await saveBrandingToRemote(updated);
      if (!saved) {
        cleanupUnusedR2Asset(result.downloadUrl, []).catch(() => {});
        throw new Error('ফেভিকন Firebase-এ সংরক্ষণ ব্যর্থ হয়েছে।');
      }
      if (previousFavicon && previousFavicon !== result.downloadUrl) {
        cleanupUnusedR2Asset(previousFavicon, [result.downloadUrl]).catch(() => {});
      }

      setBrandingStatusMessage({
        type: 'success',
        text: `ব্রাউজার ফেভিকন সফলভাবে আপলোড ও সেভ হয়েছে! (${file.name})`,
      });
    } catch (err) {
      setBrandingStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'ফেভিকন আপলোড ব্যর্থ হয়েছে।',
      });
    } finally {
      setFaviconUploading(false);
      if (faviconInputRef.current) faviconInputRef.current.value = '';
    }
  };

  // Handle Remove Logo
  const handleRemoveLogo = () => {
    if (!isSuperAdmin) return;
    updateWebsiteSettings({
      logoUrl: '',
      logoStoragePath: '',
    });
    setBrandingStatusMessage({
      type: 'info',
      text: 'লোগো মুছে ফেলা হয়েছে। ডিফল্ট ব্র্যান্ড আইকন সক্রিয় হয়েছে। সেভ করতে "Save Changes" ক্লিক করুন।',
    });
  };

  // Handle Remove Mobile Logo
  const handleRemoveMobileLogo = () => {
    if (!isSuperAdmin) return;
    updateWebsiteSettings({
      mobileLogoUrl: '',
    });
    setBrandingStatusMessage({
      type: 'info',
      text: 'মোবাইল লোগো মুছে ফেলা হয়েছে। মূল লোগো সব ডিভাইসে ব্যবহৃত হবে।',
    });
  };

  // Handle Remove Favicon
  const handleRemoveFavicon = () => {
    if (!isSuperAdmin) return;
    updateWebsiteSettings({
      faviconUrl: '',
    });
  };

  // Save all branding settings to Firebase
  const handleSaveBranding = async () => {
    if (!isSuperAdmin) {
      setBrandingStatusMessage({
        type: 'error',
        text: 'শুধুমাত্র Super Admin ওয়েবসাইট ব্র্যান্ডিং সংরক্ষণ করতে পারবেন।',
      });
      return;
    }

    setIsSavingBranding(true);
    setBrandingStatusMessage(null);

    try {
      const success = await saveBrandingToRemote(websiteSettings);
      if (success) {
        showSaveSuccess();
        setBrandingStatusMessage({
          type: 'success',
          text: `ওয়েবসাইট ব্র্যান্ডিং ও লোগো সফলভাবে Cloudflare R2 (jotpotshop) ও Firestore (settings/branding)-এ স্থায়ীভাবে সংরক্ষিত হয়েছে!`,
        });
      } else {
        setBrandingStatusMessage({
          type: 'error',
          text: 'Firebase-এ সেভ করতে সমস্যা হয়েছে। লোকাল সেভ সম্পন্ন হয়েছে।',
        });
      }
    } catch (err) {
      setBrandingStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'সেভ ব্যর্থ হয়েছে।',
      });
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handleSaveDelivery = async () => {
    if (currentRole !== 'SUPER_ADMIN') {
      const msg = 'অনুমতি নেই: শুধুমাত্র Super Admin ডেলিভারি চার্জ ও ফ্রি ডেলিভারি সেটিংস পরিবর্তন করতে পারবেন।';
      setDeliveryStatusMsg({ type: 'error', text: msg });
      showSaveError(msg);
      return;
    }
    const chattogramFee = Number(draftDelivery.chattogramFee);
    const outsideFee = Number(
      draftDelivery.outsideChattogramFee ?? draftDelivery.outsideDhakaFee
    );
    const rawThreshold = Number(draftDelivery.freeDeliveryThreshold);
    const freeEnabled = Boolean(draftDelivery.freeDeliveryEnabled);

    if (!Number.isFinite(chattogramFee) || chattogramFee < 0) {
      const msg = 'সঠিক চট্টগ্রাম ডেলিভারি চার্জ (০ বা তার বেশি) দিন।';
      setDeliveryStatusMsg({ type: 'error', text: msg });
      showSaveError(msg);
      return;
    }
    if (!Number.isFinite(outsideFee) || outsideFee < 0) {
      const msg = 'সঠিক চট্টগ্রামের বাইরের ডেলিভারি চার্জ (০ বা তার বেশি) দিন।';
      setDeliveryStatusMsg({ type: 'error', text: msg });
      showSaveError(msg);
      return;
    }
    if (!Number.isFinite(rawThreshold) || rawThreshold < 0) {
      const msg = 'ফ্রি ডেলিভারির ন্যূনতম অর্ডার পরিমাণ ০ বা তার বেশি হতে হবে।';
      setDeliveryStatusMsg({ type: 'error', text: msg });
      showSaveError(msg);
      return;
    }

    const sanitizedThreshold = Math.round(rawThreshold);
    const effectiveEnabled = freeEnabled && sanitizedThreshold > 0;

    setIsSavingDelivery(true);
    setDeliveryStatusMsg(null);
    try {
      const payload = {
        ...draftDelivery,
        chattogramFee: Math.round(chattogramFee),
        outsideDhakaFee: Math.round(outsideFee),
        outsideChattogramFee: Math.round(outsideFee),
        freeDeliveryEnabled: effectiveEnabled,
        freeDeliveryThreshold: sanitizedThreshold,
        outsideChattogramDays:
          draftDelivery.outsideChattogramDays || draftDelivery.outsideDhakaDays || '',
      };
      const res = await updateDeliverySettings(payload);
      if (res.success) {
        setDraftDelivery(payload);
        setDeliveryDirty(false);
        const savedText = effectiveEnabled
          ? `ডেলিভারি সেটিংস সংরক্ষিত হয়েছে। এখন ৳${sanitizedThreshold.toLocaleString('en-US')}+ অর্ডারে ফ্রি ডেলিভারি চালু।`
          : 'ডেলিভারি সেটিংস সংরক্ষিত হয়েছে। ন্যূনতম অর্ডারের ফ্রি ডেলিভারি বর্তমানে বন্ধ আছে।';
        setDeliveryStatusMsg({ type: 'success', text: savedText });
        showSaveSuccess();
      } else {
        const errText = res.error || 'ডেলিভারি সেটিংস সংরক্ষণে সমস্যা হয়েছে।';
        setDeliveryStatusMsg({ type: 'error', text: errText });
        showSaveError(errText);
      }
    } catch (err: any) {
      const errText = err?.message || 'ডেলিভারি সেটিংস সংরক্ষণে সমস্যা হয়েছে।';
      setDeliveryStatusMsg({ type: 'error', text: errText });
      showSaveError(errText);
    } finally {
      setIsSavingDelivery(false);
    }
  };

  const handleSavePayment = async () => {
    const res = await updatePaymentSettings(paymentSettings);
    if (res.success) showSaveSuccess();
    else showSaveError(res.error);
  };

  const handleSavePolicy = async () => {
    const res = await updateReturnPolicySettings(returnPolicySettings);
    if (res.success) showSaveSuccess();
    else showSaveError(res.error);
  };

  const handleSaveSeo = async () => {
    const res = await updateSeoSettings(seoSettings);
    if (res.success) showSaveSuccess();
    else showSaveError(res.error);
  };

  const handleSaveLiveChat = async () => {
    setIsSavingLiveChat(true);
    setLiveChatStatusMsg(null);
    try {
      const payload = {
        ...draftLiveChat,
        supportOnline: draftLiveChat.supportOnline !== false,
      };
      const res = await updateLiveChatSettings(payload);
      if (res.success) {
        setLiveChatDirty(false);
        setLiveChatStatusMsg({
          type: 'success',
          text: 'লাইভ চ্যাট ও কাস্টমার সাপোর্ট সেটিংস সফলভাবে সংরক্ষিত হয়েছে।',
        });
        showSaveSuccess();
      } else {
        setLiveChatStatusMsg({
          type: 'error',
          text: res.error || 'সেটিংস সংরক্ষণ ব্যর্থ হয়েছে।',
        });
        showSaveError(res.error);
      }
    } finally {
      setIsSavingLiveChat(false);
    }
  };

  const handleSaveHomepage = async () => {
    const res = await updateHomepageSections(homepageSections);
    if (res.success) showSaveSuccess();
    else showSaveError(res.error);
  };

  const handleSaveOrderRules = async () => {
    const res = await updateOrderSettings(orderSettings);
    if (res.success) showSaveSuccess();
    else showSaveError(res.error);
  };

  // Test Firebase Connection
  const handleTestConnection = async () => {
    setCheckingFirebase(true);
    try {
      await refreshFirebaseConnection();
    } finally {
      setCheckingFirebase(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {saveToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#15803d] text-white px-4 py-3 rounded-xl shadow-lg flex items-center space-x-2 text-xs font-bold">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{t('বিজনেস কনফিগারেশন সফলভাবে সেভ হয়েছে!', 'Business settings successfully saved!')}</span>
        </div>
      )}
      {saveToastError && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#b91c1c] text-white px-4 py-3 rounded-xl shadow-lg flex items-center space-x-2 text-xs font-bold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{saveToastError}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl p-3 border border-[#e6e3dd] flex flex-wrap gap-1.5 text-xs font-bold text-gray-700">
        {[
          { key: 'general', icon: Globe, label: t('ওয়েবসাইট ব্র্যান্ডিং ও লোগো', 'Website Branding') },
          { key: 'delivery', icon: Truck, label: t('ডেলিভারি চার্জ ও চট্টগ্রাম অফার', 'Delivery & Chattogram Offer') },
          { key: 'payment', icon: CreditCard, label: t('পেমেন্ট ও বিকাশ/নগদ', 'Payment Gateways') },
          { key: 'courier', icon: Zap, label: t('কুরিয়ার পার্টনার্স ও API', 'Courier API & Integrations') },
          { key: 'homepage', icon: LayoutGrid, label: t('হোমপেজ সেকশন কনফিগ', 'Homepage Sections') },
          { key: 'policy', icon: RotateCcw, label: t('রিটার্ন ও রিফান্ড পলিসি', 'Return Policy') },
          { key: 'seo', icon: Search, label: t('SEO ও সোশ্যাল মেটা', 'SEO & Meta') },
          { key: 'livechat', icon: MessageCircle, label: t('ভাসমান উইজেট ও চ্যাট (WhatsApp, Messenger, Call)', 'Floating Widget, Chat, WhatsApp, Call') },
          { key: 'orders', icon: Bell, label: t('অর্ডার ও নোটিফিকেশন', 'Order Rules') },
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveSettingsSection(tab.key as SettingsSection)}
              className={`px-3.5 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors ${
                activeSettingsSection === tab.key ? 'bg-[#111827] text-white' : 'hover:bg-[#faf9f7]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Website Branding & Logo Upload Section (Super Admin Full Control) */}
      {activeSettingsSection === 'general' && (
        <div className="space-y-6">
          {/* Firebase Cloud Connection Diagnostic */}
          <FirebaseConnectionDiagnosticCard />

          {/* Cloudflare R2 Storage & Legacy Firebase Migration Panel */}
          <R2StorageManagerPanel />

          {/* Hidden File Inputs */}
          <input
            ref={logoInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleLogoUpload}
            className="hidden"
          />
          <input
            ref={mobileLogoInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleMobileLogoUpload}
            className="hidden"
          />
          <input
            ref={faviconInputRef}
            type="file"
            accept=".png,.ico,.svg,image/x-icon,image/png,image/svg+xml"
            onChange={handleFaviconUpload}
            className="hidden"
          />

          {/* Feedback & Status Notification */}
          {brandingStatusMessage && (
            <div
              className={`p-4 rounded-2xl border text-xs flex items-start space-x-3 animate-in fade-in duration-200 ${
                brandingStatusMessage.type === 'success'
                  ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]'
                  : brandingStatusMessage.type === 'error'
                  ? 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]'
                  : 'bg-[#faf9f7] border-[#e6e3dd] text-[#111827]'
              }`}
            >
              {brandingStatusMessage.type === 'success' ? (
                <CheckCircle className="w-5 h-5 text-[#15803d] shrink-0 mt-0.5" />
              ) : brandingStatusMessage.type === 'error' ? (
                <AlertCircle className="w-5 h-5 text-[#b91c1c] shrink-0 mt-0.5" />
              ) : (
                <Info className="w-5 h-5 text-[#4b5563] shrink-0 mt-0.5" />
              )}
              <div className="flex-1 leading-[1.65]">
                <span className="font-bold">{brandingStatusMessage.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBrandingStatusMessage(null)}
                aria-label="বন্ধ করুন"
                className="text-gray-400 hover:text-[#111827] cursor-pointer p-1 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Security Banner if not Super Admin */}
          {!isSuperAdmin && (
            <div className="bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] p-4 rounded-2xl flex items-center space-x-3 text-xs leading-[1.65]">
              <Lock className="w-5 h-5 text-[#881337] shrink-0" />
              <div>
                <span className="font-bold block">সতর্কবার্তা: শুধুমাত্র Super Admin ব্র্যান্ডিং ও লোগো পরিবর্তন করতে পারবেন</span>
                <span className="text-[#4b5563]">বর্তমানে আপনি {currentRole} রোলে আছেন। এই সেটিংস শুধুমাত্র পাঠযোগ্য (Read-only)।</span>
              </div>
            </div>
          )}

          {/* Firebase Backend Diagnostic Card */}
          <div className="bg-[#111827] text-white rounded-2xl p-5 border border-[#1f2937]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f2937]">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-[#1f2937] border border-white/10 flex items-center justify-center text-white font-bold">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h4 className="font-bold text-sm text-white">Firebase Connected: JotPotShop</h4>
                    <span className="bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                      লাইভ সংযুক্ত
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-300 mt-0.5 leading-[1.6]">
                    Cloud Firestore ও Cloudflare R2 Storage-এ সমস্ত লোগো ও ব্র্যান্ডিং সরাসরি সিঙ্ক হচ্ছে
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleTestConnection}
                disabled={checkingFirebase}
                className="bg-[#1f2937] hover:bg-gray-700 text-white text-xs font-bold px-4 py-2 min-h-[38px] rounded-xl border border-white/10 flex items-center space-x-1.5 cursor-pointer transition-colors self-start sm:self-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingFirebase ? 'animate-spin' : ''}`} />
                <span>{checkingFirebase ? 'যাচাই করা হচ্ছে...' : 'কানেকশন টেস্ট'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 text-[11px] font-mono tabular-nums">
              <div className="bg-[#1f2937] p-3 rounded-xl border border-white/10">
                <span className="text-gray-400 block text-[10px] uppercase font-sans">Firebase Project ID</span>
                <span className="font-bold text-white">{FIREBASE_PROJECT_INFO.projectId}</span>
                <span className="text-gray-400 text-[10px] block">No: {FIREBASE_PROJECT_INFO.projectNumber}</span>
              </div>
              <div className="bg-[#1f2937] p-3 rounded-xl border border-white/10">
                <span className="text-gray-400 block text-[10px] uppercase font-sans">R2 Storage Bucket</span>
                <span className="font-bold text-gray-200 truncate block" title="jotpotshop">
                  jotpotshop (Cloudflare R2)
                </span>
                <span className="text-gray-400 text-[10px] block">Prefix: branding/ · products/</span>
              </div>
              <div className="bg-[#1f2937] p-3 rounded-xl border border-white/10">
                <span className="text-gray-400 block text-[10px] uppercase font-sans">Firestore Document</span>
                <span className="font-bold text-emerald-300 truncate block">settings/branding</span>
                <span className="text-gray-400 text-[10px] block">Database: ai-studio-jotpotshop...</span>
              </div>
            </div>
          </div>

          {/* 1. Website Branding & Logo Upload Card */}
          <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] space-y-6 text-xs">
            {/* Section Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e6e3dd]">
              <div>
                <div className="flex items-center space-x-2">
                  <div className="p-2 bg-[#faf9f7] border border-[#e6e3dd] rounded-xl text-[#881337]">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-[#111827]">
                      {t('Website Branding (ওয়েবসাইট ব্র্যান্ডিং)', 'Website Branding & Logo Settings')}
                    </h3>
                    <p className="text-[#4b5563] text-xs leading-[1.6]">
                      {t(
                        'ওয়েবসাইট লোগো, মোবাইল লোগো, ফেভিকন, নাম এবং ট্যাগলাইন নিয়ন্ত্রণ করুন',
                        'Manage website primary logo, mobile logo, favicon, store name & tagline'
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Top Save Changes Button */}
              <button
                type="button"
                onClick={handleSaveBranding}
                disabled={isSavingBranding || !isSuperAdmin}
                className="bg-[#881337] hover:bg-[#6d0f2c] disabled:opacity-50 text-white font-bold px-5 py-2.5 min-h-[40px] rounded-xl flex items-center space-x-2 cursor-pointer transition-colors self-start sm:self-auto"
              >
                {isSavingBranding ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>সংরক্ষণ হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{t('Save Changes (সেভ করুন)', 'Save Changes')}</span>
                  </>
                )}
              </button>
            </div>

            {/* BRANDING ASSET UPLOAD GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Box 1: PRIMARY WEBSITE LOGO UPLOAD */}
              <div className="lg:col-span-2 bg-[#faf9f7] rounded-2xl p-5 border border-[#e6e3dd] space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <ImageIcon className="w-4 h-4 text-[#881337]" />
                    <h4 className="font-bold text-sm text-[#111827]">Website Logo Upload (প্রধান লোগো)</h4>
                  </div>
                  <span className="text-[10px] font-bold bg-white border border-[#e6e3dd] text-[#4b5563] px-2.5 py-0.5 rounded-full">
                    PNG / JPG / WebP / SVG (Max 5MB)
                  </span>
                </div>

                <p className="text-[#4b5563] text-[11px] leading-[1.65]">
                  এই লোগোটি ওয়েবসাইটের হেডার (Header), মোবাইল ভিউ এবং ফুটার (Footer)-এ সরাসরি প্রদর্শিত হবে।
                  ট্রান্সপারেন্ট ব্যাকগ্রাউন্ডের জন্য PNG বা SVG ফাইল সেরা।
                </p>

                {/* CURRENT LOGO PREVIEW & UPLOAD TRIGGER */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  {/* Current Logo Preview Box with Checkered Pattern */}
                  <div className="relative rounded-2xl border-2 border-dashed border-[#e6e3dd] bg-white p-4 flex flex-col items-center justify-center min-h-[160px] overflow-hidden group">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                      Current Logo Preview
                    </span>

                    {websiteSettings.logoUrl ? (
                      <div className="relative flex flex-col items-center justify-center w-full">
                        <div
                          className="w-full max-h-[110px] flex items-center justify-center p-3 rounded-xl bg-repeat"
                          style={{
                            backgroundImage:
                              'radial-gradient(#e5e7eb 1px, transparent 1px), radial-gradient(#e5e7eb 1px, #ffffff 1px)',
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0, 8px 8px',
                          }}
                        >
                          <img
                            src={websiteSettings.logoUrl}
                            alt="Website Logo"
                            referrerPolicy="no-referrer"
                            className="max-h-[85px] max-w-[200px] object-contain transition-transform group-hover:scale-105"
                          />
                        </div>
                        <span className="text-[10px] text-[#15803d] font-bold mt-2 flex items-center space-x-1">
                          <Check className="w-3 h-3" />
                          <span>সক্রিয় লোগো</span>
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-4 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-[#faf9f7] border border-[#e6e3dd] flex items-center justify-center text-gray-400 mb-2">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                        <p className="text-[#4b5563] text-xs font-medium">কোনো কাস্টম লোগো আপলোড করা হয়নি</p>
                        <span className="text-[10px] text-gray-400 mt-0.5">ডিফল্ট JotPotShop ব্যাজ প্রদর্শিত হচ্ছে</span>
                      </div>
                    )}
                  </div>

                  {/* Actions & Visible Buttons */}
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={logoUploading || !isSuperAdmin}
                      className="w-full bg-[#881337] hover:bg-[#6d0f2c] disabled:opacity-50 text-white font-bold py-2.5 min-h-[42px] px-4 rounded-xl flex items-center justify-center space-x-2 cursor-pointer transition-colors text-xs"
                    >
                      {logoUploading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>আপলোড হচ্ছে...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4" />
                          <span>Upload Website Logo</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        disabled={logoUploading || !isSuperAdmin}
                        className="flex-1 bg-white hover:bg-gray-100 disabled:opacity-50 text-[#111827] border border-[#e6e3dd] font-bold py-2 min-h-[38px] px-3 rounded-xl flex items-center justify-center space-x-1.5 cursor-pointer text-xs transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-gray-500" />
                        <span>Replace Logo</span>
                      </button>

                      {websiteSettings.logoUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          disabled={logoUploading || !isSuperAdmin}
                          className="bg-white hover:bg-[#fef2f2] text-[#b91c1c] border border-[#fecaca] font-bold py-2 min-h-[38px] px-3 rounded-xl flex items-center justify-center space-x-1 cursor-pointer text-xs transition-colors"
                          title="লোগো মুছে ডিফল্ট আইকন ফিরিয়ে আনুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    {websiteSettings.logoStoragePath && (
                      <div className="bg-white p-2 rounded-xl border border-[#e6e3dd] text-[10px] text-gray-500 font-mono break-all">
                        <span className="text-gray-400 font-bold uppercase block text-[9px] font-sans">
                          Cloudflare R2 Object Key:
                        </span>
                        {websiteSettings.logoStoragePath}
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Header & Footer Preview Strip */}
                <div className="bg-white rounded-2xl p-3 border border-[#e6e3dd] space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-[#4b5563] font-bold uppercase">
                    <span>লাইভ প্রিভিউ (হেডার ও ফুটারে যেভাবে দেখাবে)</span>
                    <span className="text-[#15803d] font-semibold">রিয়েল-টাইম ডিসপ্লে</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {/* Light Header Mockup */}
                    <div className="bg-[#faf9f7] p-2.5 rounded-xl border border-[#e6e3dd] flex items-center space-x-2">
                      <div className="h-8 max-w-[100px] flex items-center justify-center bg-white p-1 rounded-lg border border-[#e6e3dd] shrink-0">
                        {websiteSettings.logoUrl ? (
                          <img
                            src={websiteSettings.logoUrl}
                            alt="Header Preview"
                            referrerPolicy="no-referrer"
                            className="max-h-6 max-w-[80px] object-contain"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded bg-[#111827] flex items-center justify-center text-white">
                            <Zap className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-[#111827] block truncate">
                          {websiteSettings.storeName || 'JotPotShop'}
                        </span>
                        <span className="text-[10px] text-[#4b5563] block truncate">Light Header Preview</span>
                      </div>
                    </div>

                    {/* Dark Footer Mockup */}
                    <div className="bg-[#111827] text-white p-2.5 rounded-xl border border-[#1f2937] flex items-center space-x-2">
                      <div className="h-8 max-w-[100px] flex items-center justify-center bg-[#1f2937] p-1 rounded-lg border border-white/15 shrink-0">
                        {websiteSettings.logoUrl ? (
                          <img
                            src={websiteSettings.logoUrl}
                            alt="Footer Preview"
                            referrerPolicy="no-referrer"
                            className="max-h-6 max-w-[80px] object-contain"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded bg-[#881337] flex items-center justify-center text-white">
                            <Zap className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-white block truncate">
                          {websiteSettings.storeName || 'JotPotShop'}
                        </span>
                        <span className="text-[10px] text-gray-400 block truncate">Dark Footer Preview</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Box 2 & 3: MOBILE LOGO & FAVICON UPLOADS */}
              <div className="space-y-4">
                {/* Mobile Logo Upload Box */}
                <div className="bg-[#faf9f7] rounded-2xl p-4 border border-[#e6e3dd] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5">
                      <Smartphone className="w-4 h-4 text-[#881337]" />
                      <h4 className="font-bold text-xs text-[#111827]">Mobile Logo Upload (ঐচ্ছিক)</h4>
                    </div>
                    {websiteSettings.mobileLogoUrl && (
                      <span className="text-[9px] bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] font-bold px-1.5 py-0.5 rounded">
                        সেট করা আছে
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] text-[#4b5563] leading-[1.6]">
                    মোবাইল স্ক্রিনে ছোট বা ভিন্ন ভার্সনের লোগো প্রদর্শন করতে এটি ব্যবহার করুন।
                  </p>

                  <div className="flex items-center space-x-3">
                    <div className="w-14 h-14 rounded-xl border border-[#e6e3dd] bg-white flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      {websiteSettings.mobileLogoUrl ? (
                        <img
                          src={websiteSettings.mobileLogoUrl}
                          alt="Mobile Logo"
                          referrerPolicy="no-referrer"
                          className="max-h-12 max-w-full object-contain"
                        />
                      ) : (
                        <Smartphone className="w-6 h-6 text-gray-300" />
                      )}
                    </div>

                    <div className="flex-1 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => mobileLogoInputRef.current?.click()}
                        disabled={mobileLogoUploading || !isSuperAdmin}
                        className="w-full bg-white hover:bg-gray-100 text-[#111827] border border-[#e6e3dd] font-bold py-2 min-h-[38px] px-2.5 rounded-xl text-[11px] cursor-pointer flex items-center justify-center space-x-1 transition-colors"
                      >
                        <Upload className="w-3 h-3 text-gray-500" />
                        <span>{mobileLogoUploading ? 'আপলোড হচ্ছে...' : 'Upload Mobile Logo'}</span>
                      </button>

                      {websiteSettings.mobileLogoUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveMobileLogo}
                          disabled={!isSuperAdmin}
                          className="text-[#b91c1c] hover:underline text-[10px] font-bold block cursor-pointer"
                        >
                          Remove Mobile Logo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Favicon Upload Box */}
                <div className="bg-[#faf9f7] rounded-2xl p-4 border border-[#e6e3dd] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5">
                      <Bookmark className="w-4 h-4 text-[#111827]" />
                      <h4 className="font-bold text-xs text-[#111827]">Favicon Upload (ট্যাব আইকন)</h4>
                    </div>
                    {websiteSettings.faviconUrl && (
                      <span className="text-[9px] bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] font-bold px-1.5 py-0.5 rounded">
                        সেট করা আছে
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] text-[#4b5563] leading-[1.6]">
                    ব্রাউজার ট্যাবে প্রদর্শিত ছোট আইকন (.ico, .png, .svg - 32x32 px)।
                  </p>

                  <div className="flex items-center space-x-3">
                    <div className="w-14 h-14 rounded-xl border border-[#e6e3dd] bg-white flex items-center justify-center p-2 shrink-0">
                      {websiteSettings.faviconUrl ? (
                        <img
                          src={websiteSettings.faviconUrl}
                          alt="Favicon"
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 object-contain"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded bg-[#111827] text-white flex items-center justify-center text-[10px] font-bold">
                          J
                        </div>
                      )}
                    </div>

                    <div className="flex-1 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => faviconInputRef.current?.click()}
                        disabled={faviconUploading || !isSuperAdmin}
                        className="w-full bg-white hover:bg-gray-100 text-[#111827] border border-[#e6e3dd] font-bold py-2 min-h-[38px] px-2.5 rounded-xl text-[11px] cursor-pointer flex items-center justify-center space-x-1 transition-colors"
                      >
                        <Upload className="w-3 h-3 text-gray-500" />
                        <span>{faviconUploading ? 'আপলোড হচ্ছে...' : 'Upload Favicon'}</span>
                      </button>

                      {websiteSettings.faviconUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveFavicon}
                          disabled={!isSuperAdmin}
                          className="text-[#b91c1c] hover:underline text-[10px] font-bold block cursor-pointer"
                        >
                          Remove Favicon
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. WEBSITE NAME & TAGLINE INFORMATION */}
            <div className="pt-4 border-t border-gray-100 space-y-4">
              <h4 className="font-extrabold text-sm text-gray-900">
                {t('ওয়েবসাইটের নাম ও ট্যাগলাইন (Website Identity)', 'Website Name & Taglines')}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Website Name (English) *
                  </label>
                  <input
                    type="text"
                    value={websiteSettings.storeName || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ storeName: e.target.value })}
                    className="w-full bg-gray-50 disabled:bg-gray-100 border border-gray-200 rounded-xl p-2.5 text-xs font-semibold focus:border-rose-500 focus:bg-white transition-colors"
                    placeholder="JotPotShop"
                  />
                  <span className="text-[10px] text-gray-400 mt-0.5 block">
                    ইংরেজি হেডার, ইনভয়েস ও মেটা টাইটেলে প্রদর্শিত হবে
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    ওয়েবসাইটের নাম (বাংলা) *
                  </label>
                  <input
                    type="text"
                    value={websiteSettings.storeNameBn || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ storeNameBn: e.target.value })}
                    className="w-full bg-gray-50 disabled:bg-gray-100 border border-gray-200 rounded-xl p-2.5 text-xs font-semibold focus:border-rose-500 focus:bg-white transition-colors"
                    placeholder="ঝটপট শপ"
                  />
                  <span className="text-[10px] text-gray-400 mt-0.5 block">
                    বাংলা ভাষায় স্টোর ও এসএমএস বিজ্ঞপ্তিতে ব্যবহৃত হবে
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Website Tagline (English)
                  </label>
                  <input
                    type="text"
                    value={websiteSettings.tagline || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ tagline: e.target.value })}
                    className="w-full bg-gray-50 disabled:bg-gray-100 border border-gray-200 rounded-xl p-2.5 text-xs focus:border-rose-500 focus:bg-white transition-colors"
                    placeholder="Everything you need, in one place"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    ওয়েবসাইট ট্যাগলাইন ১ (মূল বাংলা ট্যাগলাইন) *
                  </label>
                  <input
                    type="text"
                    value={websiteSettings.taglineBn || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ taglineBn: e.target.value })}
                    className="w-full bg-gray-50 disabled:bg-gray-100 border border-gray-200 rounded-xl p-2.5 text-xs font-semibold focus:border-rose-500 focus:bg-white transition-colors"
                    placeholder="যা দরকার, এক জায়গায়"
                  />
                  <span className="text-[10px] text-gray-400 mt-0.5 block">
                    হোমপেজ হেডার ও মূল ব্র্যান্ড পরিচয়ে প্রদর্শিত হবে
                  </span>
                </div>
              </div>

              {/* অতিরিক্ত ২টা বাংলা ট্যাগলাইন */}
              <div className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd] space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="font-bold text-xs text-[#111827]">
                    অতিরিক্ত বাংলা ট্যাগলাইন ও ব্র্যান্ড স্লোগান (ট্যাগলাইন ২ ও ৩)
                  </h5>
                  <span className="text-[10px] text-[#881337] font-bold bg-white px-2.5 py-0.5 rounded-full border border-[#e6e3dd]">
                    ২টি অতিরিক্ত ট্যাগলাইন
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-[#111827] mb-1">
                      ওয়েবসাইট ট্যাগলাইন ২ (বাংলা - বিশ্বাস ও পার্টনারশিপ বার্তা)
                    </label>
                    <input
                      type="text"
                      value={websiteSettings.taglineBn2 || ''}
                      disabled={!isSuperAdmin}
                      onChange={e => updateWebsiteSettings({ taglineBn2: e.target.value })}
                      className="w-full bg-white disabled:bg-gray-100 border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-semibold focus:border-[#881337] focus:outline-none transition-colors"
                      placeholder="আপনার বিশ্বস্ত অনলাইন শপিং পার্টনার"
                    />
                    <span className="text-[10px] text-[#4b5563] mt-0.5 block">
                      ফুটার, এসএমএস ও সোশ্যাল শেয়ার কার্ডে ব্যবহৃত হবে
                    </span>
                  </div>

                  <div>
                    <label className="block font-bold text-[#111827] mb-1">
                      ওয়েবসাইট ট্যাগলাইন ৩ (বাংলা - সার্ভিস ও কোয়ালিটি নিশ্চয়তা)
                    </label>
                    <input
                      type="text"
                      value={websiteSettings.taglineBn3 || ''}
                      disabled={!isSuperAdmin}
                      onChange={e => updateWebsiteSettings({ taglineBn3: e.target.value })}
                      className="w-full bg-white disabled:bg-gray-100 border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-semibold focus:border-[#881337] focus:outline-none transition-colors"
                      placeholder="দ্রুততম ডেলিভারি ও সেরা মানের নিশ্চয়তা"
                    />
                    <span className="text-[10px] text-[#4b5563] mt-0.5 block">
                      চেকআউট পেজ, ইনভয়েস ও ট্রাস্ট ব্যাজে প্রদর্শিত হবে
                    </span>
                  </div>
                </div>

                {/* Quick Presets for Bangla Taglines */}
                <div className="pt-1">
                  <span className="text-[10px] font-bold text-[#4b5563] block mb-1">
                    কুইক ট্যাগলাইন প্রিসেট (ক্লিক করে সেট করুন):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { t1: 'যা দরকার, এক জায়গায়', t2: 'আপনার বিশ্বস্ত অনলাইন শপিং পার্টনার', t3: 'দ্রুততম ডেলিভারি ও সেরা মানের নিশ্চয়তা' },
                      { t1: 'সেরা দামে সেরা কোয়ালিটি', t2: 'দেশজুড়ে বিশ্বস্ত অনলাইন শপিং', t3: '১০০% অরিজিনাল পণ্যের নিশ্চয়তা' },
                      { t1: 'সহজ ও নিরাপদ কেনাকাটা', t2: 'ক্যাশ অন ডেলিভারিতে দ্রুত পণ্য প্রাপ্তি', t3: '২৪/৭ সার্বক্ষণিক কাস্টমার কেয়ার' },
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={!isSuperAdmin}
                        onClick={() =>
                          updateWebsiteSettings({
                            taglineBn: preset.t1,
                            taglineBn2: preset.t2,
                            taglineBn3: preset.t3,
                          })
                        }
                        className="bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] hover:border-[#881337] text-[#111827] hover:text-[#881337] text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors"
                      >
                        প্রিসেট {idx + 1}: “{preset.t1}”
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Contact Information & Domain */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="block font-bold text-[#111827] mb-1">Official Domain</label>
                  <input
                    type="text"
                    value={websiteSettings.domain || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ domain: e.target.value })}
                    className="w-full bg-[#faf9f7] disabled:bg-gray-100 border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-mono tabular-nums"
                    placeholder="jotpotshop.com"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#111827] mb-1">Hotline / হেল্পলাইন</label>
                  <input
                    type="text"
                    value={websiteSettings.hotline || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ hotline: e.target.value })}
                    className="w-full bg-[#faf9f7] disabled:bg-gray-100 border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-mono tabular-nums"
                    placeholder="01XXXXXXXXX"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#111827] mb-1">WhatsApp Helpdesk</label>
                  <input
                    type="text"
                    value={websiteSettings.whatsappNumber || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ whatsappNumber: e.target.value })}
                    className="w-full bg-[#faf9f7] disabled:bg-gray-100 border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-mono tabular-nums"
                    placeholder="+8801XXXXXXXXX"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-[#111827] mb-1">Support Email</label>
                  <input
                    type="email"
                    value={websiteSettings.supportEmail || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ supportEmail: e.target.value })}
                    className="w-full bg-[#faf9f7] disabled:bg-gray-100 border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-mono"
                    placeholder="support@jotpotshop.com"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#111827] mb-1">Office Address (অফিস ঠিকানা)</label>
                  <input
                    type="text"
                    value={websiteSettings.officeAddress || ''}
                    disabled={!isSuperAdmin}
                    onChange={e => updateWebsiteSettings({ officeAddress: e.target.value })}
                    className="w-full bg-[#faf9f7] disabled:bg-gray-100 border border-[#e6e3dd] rounded-xl p-2.5 text-xs"
                    placeholder="House, Road, Area, District"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Save Action Bar */}
            <div className="pt-4 border-t border-[#e6e3dd] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[#4b5563] text-[11px] flex items-center space-x-1.5">
                <Check className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                <span>পরিবর্তনগুলো সেভ করলে হেডার, ফুটার এবং মোবাইল নেভিগেশন স্বয়ংক্রিয়ভাবে আপডেট হবে।</span>
              </div>

              <button
                type="button"
                onClick={handleSaveBranding}
                disabled={isSavingBranding || !isSuperAdmin}
                className="bg-[#881337] hover:bg-[#6d0f2c] disabled:opacity-50 text-white font-bold px-6 py-3 min-h-[42px] rounded-xl flex items-center justify-center space-x-2 cursor-pointer transition-colors text-xs"
              >
                {isSavingBranding ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Firebase-এ সেভ হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Changes (ব্র্যান্ডিং সেভ করুন)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Delivery Rates */}
      {activeSettingsSection === 'delivery' && (
        <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] shadow-xs space-y-5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
            <div>
              <h3 className="font-bold text-base text-[#111827]">
                {t('ডেলিভারি চার্জ (চট্টগ্রাম ও অন্যান্য জেলা)', 'Delivery Charges (Chattogram & Outside)')}
              </h3>
              <p className="text-gray-600 text-xs leading-relaxed">
                {t(
                  'চেকআউটে জেলা অনুযায়ী নিচের দুটি রেট স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে (শুধু Super Admin পরিবর্তন করতে পারবেন)',
                  'Checkout automatically applies these two district-based rates (Super Admin editable)'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveDelivery}
              disabled={currentRole !== 'SUPER_ADMIN' || isSavingDelivery}
              className="bg-[#15803d] hover:bg-[#166534] disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSavingDelivery
                  ? t('সেভ হচ্ছে...', 'Saving...')
                  : t('সেভ করুন', 'Save Delivery Rates')}
              </span>
            </button>
          </div>

          {deliveryStatusMsg && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-xs font-bold border ${
                deliveryStatusMsg.type === 'success'
                  ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]'
                  : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
              }`}
            >
              {deliveryStatusMsg.text}
            </div>
          )}

          {deliveryDirty && !deliveryStatusMsg && (
            <div className="rounded-xl px-4 py-2.5 text-xs font-semibold bg-amber-50 border border-amber-200 text-amber-900">
              {t(
                'অসংরক্ষিত পরিবর্তন রয়েছে — কার্যকর করতে উপরের "সেভ করুন" বাটনে ক্লিক করুন।',
                'You have unsaved changes — click "Save Delivery Rates" above to apply live.'
              )}
            </div>
          )}

          {currentRole !== 'SUPER_ADMIN' && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2.5 text-xs font-medium">
              {t(
                'শুধুমাত্র Super Admin ডেলিভারি চার্জ পরিবর্তন ও সংরক্ষণ করতে পারবেন।',
                'Only Super Admin can edit and save delivery charges.'
              )}
            </div>
          )}

          {/* Primary 2 Delivery Rates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#f0fdf4] p-4 rounded-2xl border border-[#15803d]/30">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block font-bold text-[#111827] text-sm">
                  {t('চট্টগ্রামের ভিতরে ডেলিভারি চার্জ (৳)', 'Chattogram Delivery Charge (৳)')}
                </label>
                <span className="bg-white border border-[#15803d]/30 text-[#15803d] text-[10px] font-bold px-2 py-0.5 rounded">
                  Chattogram
                </span>
              </div>
              <input
                type="number"
                min={0}
                disabled={currentRole !== 'SUPER_ADMIN' || isSavingDelivery}
                value={draftDelivery.chattogramFee ?? ''}
                onChange={e =>
                  patchDraftDelivery({
                    chattogramFee: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-sm font-bold text-[#111827] tabular-nums disabled:opacity-60"
              />
              <span className="text-[11px] text-gray-600 mt-1 block">
                {t(
                  'গ্রাহক চট্টগ্রাম জেলা নির্বাচন করলে এই চার্জ প্রযোজ্য হবে।',
                  'Applied automatically when Chattogram district is selected.'
                )}
              </span>
            </div>

            <div className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd]">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block font-bold text-[#111827] text-sm">
                  {t('চট্টগ্রামের বাইরে ডেলিভারি চার্জ (৳)', 'Outside Chattogram Delivery Charge (৳)')}
                </label>
                <span className="bg-white border border-[#e6e3dd] text-[#374151] text-[10px] font-bold px-2 py-0.5 rounded">
                  Other Districts
                </span>
              </div>
              <input
                type="number"
                min={0}
                disabled={currentRole !== 'SUPER_ADMIN' || isSavingDelivery}
                value={
                  draftDelivery.outsideChattogramFee ?? draftDelivery.outsideDhakaFee ?? ''
                }
                onChange={e => {
                  const val = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                  patchDraftDelivery({
                    outsideDhakaFee: val,
                    outsideChattogramFee: val,
                  });
                }}
                className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-sm font-bold text-[#111827] tabular-nums disabled:opacity-60"
              />
              <span className="text-[11px] text-gray-600 mt-1 block">
                {t(
                  'চট্টগ্রাম ছাড়া অন্য যেকোনো জেলায় এই চার্জ প্রযোজ্য হবে।',
                  'Applied automatically for all districts outside Chattogram.'
                )}
              </span>
            </div>
          </div>

          {/* Threshold-based Free Delivery Toggle & Amount */}
          <div className="bg-[#faf9f7] p-4 sm:p-5 rounded-2xl border border-[#e6e3dd] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-sm text-[#111827] flex flex-wrap items-center gap-2">
                  <span>{t('ন্যূনতম অর্ডারে ফ্রি ডেলিভারি', 'Minimum Order Free Delivery')}</span>
                  {getEffectiveFreeDeliveryThreshold(deliverySettings) > 0 ? (
                    <span className="bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0] text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums">
                      {t(
                        `বর্তমান লাইভ: ৳${getEffectiveFreeDeliveryThreshold(deliverySettings).toLocaleString('en-US')}+`,
                        `LIVE: ৳${getEffectiveFreeDeliveryThreshold(deliverySettings).toLocaleString('en-US')}+`
                      )}
                    </span>
                  ) : (
                    <span className="bg-gray-100 text-gray-700 border border-gray-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {t('বর্তমান লাইভ: বন্ধ', 'LIVE: OFF')}
                    </span>
                  )}
                </h4>
                <p className="text-[11px] text-gray-600 mt-0.5">
                  {t(
                    'এখানে যে পরিমাণ সেট করে সেভ করবেন, তা সরাসরি হেডার, কার্ট, চেকআউট ও ডেলিভারি হিসাবেই আপডেট হবে।',
                    'Saving here immediately updates Header, Cart, Checkout, and delivery fee calculation.'
                  )}
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  disabled={currentRole !== 'SUPER_ADMIN' || isSavingDelivery}
                  checked={Boolean(draftDelivery.freeDeliveryEnabled)}
                  onChange={e => patchDraftDelivery({ freeDeliveryEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-12 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#15803d]"></div>
                <span className="ml-2 text-xs font-bold text-[#111827]">
                  {draftDelivery.freeDeliveryEnabled ? t('চালু', 'ON') : t('বন্ধ', 'OFF')}
                </span>
              </label>
            </div>

            <div className="max-w-md">
              <label className="block font-bold text-[#111827] mb-1">
                {t('ফ্রি ডেলিভারি ন্যূনতম অর্ডার পরিমাণ (৳)', 'Minimum Order Amount for Free Delivery (৳)')}
              </label>
              <input
                type="number"
                min={0}
                step={50}
                disabled={
                  currentRole !== 'SUPER_ADMIN' ||
                  isSavingDelivery ||
                  !draftDelivery.freeDeliveryEnabled
                }
                value={draftDelivery.freeDeliveryThreshold ?? 0}
                onChange={e =>
                  patchDraftDelivery({
                    freeDeliveryThreshold:
                      e.target.value === '' ? 0 : Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-sm font-bold text-[#15803d] tabular-nums disabled:opacity-55"
              />
              <span className="text-[11px] text-gray-500 mt-1 block">
                {t(
                  'টগল বন্ধ করলে অথবা ০ রাখলে ন্যূনতম অর্ডারের ফ্রি ডেলিভারি পুরো ওয়েবসাইটে বন্ধ থাকবে।',
                  'Turn off the toggle or set 0 to hide threshold-based free delivery sitewide.'
                )}
              </span>
            </div>
          </div>

          {/* Chattogram Free Delivery Offer Card */}
          <div className="p-4 rounded-2xl bg-[#faf9f7] border border-[#e6e3dd] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#111827] flex items-center justify-center text-white shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#111827] flex flex-wrap items-center gap-2">
                    <span>আজকে চট্টগ্রামের জন্য ডেলিভারি চার্জ সম্পূর্ণ ফ্রি (Special Offer)</span>
                    {draftDelivery.chattogramFreeDeliveryOffer && (
                      <span className="bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0] text-[10px] font-bold px-2 py-0.5 rounded-full">
                        ACTIVE
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-gray-600 leading-relaxed tabular-nums">
                    এই অফারটি চালু করে সেভ করলে চেকআউটে চট্টগ্রাম জেলার গ্রাহকদের থেকে কোনো ডেলিভারি ফি নেওয়া হবে না (৳০)।
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  disabled={currentRole !== 'SUPER_ADMIN' || isSavingDelivery}
                  checked={Boolean(draftDelivery.chattogramFreeDeliveryOffer)}
                  onChange={e => patchDraftDelivery({ chattogramFreeDeliveryOffer: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-12 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#15803d]"></div>
                <span className="ml-2 text-xs font-bold text-[#111827]">
                  {draftDelivery.chattogramFreeDeliveryOffer ? 'অফার চালু আছে' : 'অফার বন্ধ'}
                </span>
              </label>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                চট্টগ্রাম অফার নোটিফিকেশন ব্যানার টেক্সট (Storefront Banner)
              </label>
              <input
                type="text"
                disabled={currentRole !== 'SUPER_ADMIN' || isSavingDelivery}
                value={draftDelivery.chattogramOfferTextBn || ''}
                onChange={e => patchDraftDelivery({ chattogramOfferTextBn: e.target.value })}
                placeholder="অফার: আজকে চট্টগ্রামের জন্য ডেলিভারি চার্জ সম্পূর্ণ ফ্রি!"
                className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-medium text-[#111827] disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                {t('চট্টগ্রামের ভিতরে ডেলিভারি সময়', 'Chattogram Delivery Time')}
              </label>
              <input
                type="text"
                disabled={currentRole !== 'SUPER_ADMIN' || isSavingDelivery}
                value={draftDelivery.chattogramDays || ''}
                placeholder="২৪–৪৮ ঘণ্টা"
                onChange={e => patchDraftDelivery({ chattogramDays: e.target.value })}
                className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs tabular-nums disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                {t('চট্টগ্রামের বাইরে ডেলিভারি সময়', 'Outside Chattogram Delivery Time')}
              </label>
              <input
                type="text"
                disabled={currentRole !== 'SUPER_ADMIN' || isSavingDelivery}
                value={draftDelivery.outsideChattogramDays || draftDelivery.outsideDhakaDays || ''}
                placeholder="৩–৫ দিন"
                onChange={e =>
                  patchDraftDelivery({
                    outsideDhakaDays: e.target.value,
                    outsideChattogramDays: e.target.value,
                  })
                }
                className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs tabular-nums disabled:opacity-60"
              />
            </div>
          </div>
        </div>
      )}

      {/* 3. Payment Settings (Cash on Delivery Only) */}
      {activeSettingsSection === 'payment' && (
        <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] shadow-xs space-y-5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
            <div>
              <h3 className="font-bold text-base text-[#111827]">
                {t('পেমেন্ট সিস্টেম (শুধু ক্যাশ অন ডেলিভারি)', 'Payment System (Cash on Delivery Only)')}
              </h3>
              <p className="text-gray-600 text-xs leading-relaxed">
                {t(
                  'বর্তমানে চেকআউটে শুধুমাত্র Cash on Delivery (COD) চালু রয়েছে। সব অনলাইন পেমেন্ট অপশন চেকআউট থেকে সরানো হয়েছে।',
                  'Checkout currently accepts Cash on Delivery (COD) only. All online payment options have been removed from checkout.'
                )}
              </p>
            </div>
            <button
              onClick={handleSavePayment}
              className="bg-[#15803d] hover:bg-[#166534] text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{t('সেভ করুন', 'Save Payments')}</span>
            </button>
          </div>

          {/* COD Toggle */}
          <div className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd] flex items-center justify-between">
            <div>
              <h4 className="font-bold text-[#111827]">ক্যাশ অন ডেলিভারি (Cash on Delivery - COD)</h4>
              <p className="text-gray-600 text-[11px]">পণ্য হাতে পেয়ে টাকা পরিশোধ করার সুবিধা</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={paymentSettings.codEnabled}
                onChange={e => updatePaymentSettings({ codEnabled: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#15803d]" />
            </label>
          </div>

          {/* bKash Settings */}
          <div className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#111827] text-xs flex items-center space-x-2">
                <span className="bg-pink-700 text-white px-2 py-0.5 rounded text-[10px]">bKash</span>
                <span>বিকাশ পেমেন্ট গেটওয়ে / নাম্বার</span>
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentSettings.bkashEnabled}
                  onChange={e => updatePaymentSettings({ bkashEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 peer-checked:bg-[#15803d]" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-gray-700 font-semibold mb-1">বিকাশ অ্যাকাউন্ট নম্বর</label>
                <input
                  type="text"
                  value={paymentSettings.bkashNumber || ''}
                  onChange={e => updatePaymentSettings({ bkashNumber: e.target.value })}
                  className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-1">অ্যাকাউন্ট টাইপ</label>
                <select
                  value={paymentSettings.bkashAccountType || 'Merchant'}
                  onChange={e => updatePaymentSettings({ bkashAccountType: e.target.value as any })}
                  className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-semibold"
                >
                  <option value="Merchant">Merchant (মার্চেন্ট - পেমেন্ট গেটওয়ে)</option>
                  <option value="Personal">Personal (পার্সোনাল - সেন্ড মানি)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Nagad Settings */}
          <div className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#111827] text-xs flex items-center space-x-2">
                <span className="bg-orange-700 text-white px-2 py-0.5 rounded text-[10px]">Nagad</span>
                <span>নগদ পেমেন্ট গেটওয়ে / নাম্বার</span>
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(paymentSettings.nagadEnabled)}
                  onChange={e => updatePaymentSettings({ nagadEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 peer-checked:bg-[#15803d]" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-gray-700 font-semibold mb-1">নগদ অ্যাকাউন্ট নম্বর</label>
                <input
                  type="text"
                  value={paymentSettings.nagadNumber || ''}
                  onChange={e => updatePaymentSettings({ nagadNumber: e.target.value })}
                  className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-1">অ্যাকাউন্ট টাইপ</label>
                <select
                  value={paymentSettings.nagadAccountType || 'Merchant'}
                  onChange={e => updatePaymentSettings({ nagadAccountType: e.target.value as any })}
                  className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-semibold"
                >
                  <option value="Merchant">Merchant (মার্চেন্ট)</option>
                  <option value="Personal">Personal (পার্সোনাল)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Rocket Settings (Archived / Disabled) */}
          <div className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd] space-y-2 opacity-85">
            <div className="flex items-center justify-between">
              <span className="font-bold text-gray-700 text-xs flex items-center space-x-2">
                <span className="bg-gray-600 text-white px-2 py-0.5 rounded text-[10px]">Rocket (নিষ্ক্রিয়)</span>
                <span>রকেট (DBBL) পেমেন্ট অপশন</span>
              </span>
              <span className="text-[11px] font-bold text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] px-2.5 py-0.5 rounded-full">
                গ্রাহকদের জন্য বন্ধ (Disabled)
              </span>
            </div>
            <p className="text-[11px] text-gray-600 leading-relaxed">
              রকেট পেমেন্ট মাধ্যমটি নতুন অর্ডারের জন্য স্থায়ীভাবে বন্ধ রাখা হয়েছে। অতীতের যেসকল অর্ডার রকেটের মাধ্যমে সম্পন্ন হয়েছিল সেগুলোর রিপোর্ট ও রেকর্ড সুরক্ষিত রয়েছে।
            </p>
          </div>
        </div>
      )}

      {/* 4. Courier Partners & API Integrations */}
      {activeSettingsSection === 'courier' && (
        <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] shadow-xs space-y-5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
            <div>
              <h3 className="font-bold text-base text-[#111827]">
                {t('কুরিয়ার সার্ভিস এপিআই ইন্টিগ্রেশন (Courier APIs)', 'Logistics & Courier API Integrations')}
              </h3>
              <p className="text-gray-600 text-xs leading-relaxed">
                Steadfast, RedX, Pathao, Paperfly, Sundarban, eCourier এপিআই কি ও অটোমেটিক বুকিং রুলস
              </p>
            </div>
            <button
              onClick={showSaveSuccess}
              className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{t('সেভ করুন', 'Save Courier APIs')}</span>
            </button>
          </div>

          <div className="space-y-4">
            {courierConfigs.map(c => (
              <div key={c.id} className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="bg-[#111827] text-white font-bold text-xs px-2.5 py-1 rounded-lg">
                      {c.id}
                    </span>
                    <h4 className="font-bold text-[#111827] text-sm">{c.name}</h4>
                    <span className="text-[11px] text-gray-500 font-mono">({c.nameBn})</span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className={`text-[11px] font-bold ${c.isActive ? 'text-[#15803d]' : 'text-gray-500'}`}>
                      {c.isActive ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয় (Disabled)'}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={c.isActive}
                        onChange={e => updateCourierConfig(c.id, { isActive: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 peer-checked:bg-[#15803d]" />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">API Key / Token</label>
                    <input
                      type="password"
                      value={c.apiKey}
                      onChange={e => updateCourierConfig(c.id, { apiKey: e.target.value })}
                      className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">Secret Key / Client ID</label>
                    <input
                      type="password"
                      value={c.secretKey}
                      onChange={e => updateCourierConfig(c.id, { secretKey: e.target.value })}
                      className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">Merchant Store ID</label>
                    <input
                      type="text"
                      value={c.merchantId}
                      onChange={e => updateCourierConfig(c.id, { merchantId: e.target.value })}
                      className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] text-gray-700 pt-1">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={c.autoAssignInsideDhaka}
                      onChange={e => updateCourierConfig(c.id, { autoAssignInsideDhaka: e.target.checked })}
                      className="w-4 h-4 accent-[#15803d] rounded"
                    />
                    <span>চট্টগ্রামের ভেতরের অর্ডারে অটোমেটিক সিলেক্ট হবে</span>
                  </label>

                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={c.autoAssignOutsideDhaka}
                      onChange={e => updateCourierConfig(c.id, { autoAssignOutsideDhaka: e.target.checked })}
                      className="w-4 h-4 accent-[#15803d] rounded"
                    />
                    <span>চট্টগ্রামের বাইরের অর্ডারে অটোমেটিক সিলেক্ট হবে</span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Homepage Sections Config & Hero Banner Upload */}
      {activeSettingsSection === 'homepage' && (
        <div className="space-y-6">
          {/* Hidden Hero Banner File Input */}
          <input
            ref={bannerFileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.svg,image/*"
            onChange={handleBannerImageUpload}
            className="hidden"
          />

          {/* Banner Status Notification */}
          {bannerStatusMessage && (
            <div
              className={`p-4 rounded-2xl border text-xs flex items-center justify-between shadow-xs ${
                bannerStatusMessage.type === 'success'
                  ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d] font-bold'
                  : bannerStatusMessage.type === 'info'
                    ? 'bg-[#fffbeb] border-[#fde68a] text-[#92400e] font-semibold'
                    : 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c] font-bold'
              }`}
            >
              <div className="flex items-center space-x-2">
                {bannerStatusMessage.type === 'success' ? (
                  <CheckCircle className="w-5 h-5 text-[#15803d] shrink-0" />
                ) : bannerStatusMessage.type === 'info' ? (
                  <AlertCircle className="w-5 h-5 text-[#b45309] shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-[#b91c1c] shrink-0" />
                )}
                <span>{bannerStatusMessage.text}</span>
              </div>
              <button
                onClick={() => setBannerStatusMessage(null)}
                className="text-gray-500 hover:text-[#111827] cursor-pointer p-1"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* HERO BANNER UPLOAD & SLIDER MANAGEMENT */}
          <div className="bg-white rounded-xl p-6 border border-[#e6e3dd] shadow-xs space-y-6 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e6e3dd]">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] rounded-2xl">
                  <ImageIcon className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[#111827]">
                    {t('হিরো ব্যানার আপলোড ও কনফিগারেশন (Hero Banner Slides)', 'Hero Banner Upload & Management')}
                  </h3>
                  <p className="text-gray-600 text-xs leading-relaxed">
                    সব হিরো ব্যানার <strong>3:1 Landscape</strong> অনুপাতে সম্পূর্ণ ছবি সহ (Zero Crop) প্রদর্শিত হয়।
                    সুপারিশকৃত মাপ: <span className="font-mono font-semibold text-[#111827] tabular-nums">1500×500</span> px
                    (বা <span className="font-mono font-semibold text-[#111827] tabular-nums">1800×600</span> /{' '}
                    <span className="font-mono font-semibold text-[#111827] tabular-nums">1200×400</span>)।
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Desktop / Mobile Preview Toggle */}
                <div
                  role="group"
                  aria-label="Banner preview viewport"
                  className="inline-flex items-center bg-[#faf9f7] border border-[#e6e3dd] rounded-lg p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setBannerPreviewMode('desktop')}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                      bannerPreviewMode === 'desktop'
                        ? 'bg-white text-[#111827] border border-[#e6e3dd]'
                        : 'text-[#6b7280] hover:text-[#111827]'
                    }`}
                  >
                    Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setBannerPreviewMode('mobile')}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                      bannerPreviewMode === 'mobile'
                        ? 'bg-white text-[#111827] border border-[#e6e3dd]'
                        : 'text-[#6b7280] hover:text-[#111827]'
                    }`}
                  >
                    Mobile
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddNewBanner}
                  disabled={!isSuperAdmin}
                  className="bg-[#881337] hover:bg-[#6d0f2c] disabled:opacity-50 text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors text-xs"
                >
                  <Upload className="w-4 h-4" />
                  <span>+ নতুন ব্যানার স্লাইড যোগ করুন</span>
                </button>
              </div>
            </div>

            {/* BANNERS LIST */}
            <div className="space-y-6">
              {heroBanners.map((banner, index) => {
                const pending =
                  pendingBannerUpload && pendingBannerUpload.bannerId === banner.id
                    ? pendingBannerUpload
                    : null;
                const displaySrc = pending ? pending.previewUrl : banner.image;
                const aspectMeta = pending ? pending.aspectInfo : bannerAspectMap[String(banner.id)];
                return (
                <div
                  key={banner.id}
                  className="bg-[#faf9f7] rounded-xl p-5 border border-[#e6e3dd] space-y-4 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row gap-5">
                    {/* Left: Uniform 3:1 Full-Image Preview (Zero Crop) & Pre-Upload Confirmation */}
                    <div
                      className={`shrink-0 space-y-2.5 ${
                        bannerPreviewMode === 'mobile' ? 'lg:w-64' : 'lg:w-96'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#4b5563]">
                          {pending
                            ? bannerPreviewMode === 'mobile'
                              ? 'Pre-Upload Mobile (3:1)'
                              : 'Pre-Upload Desktop (3:1)'
                            : bannerPreviewMode === 'mobile'
                              ? 'Mobile Preview (3:1)'
                              : 'Desktop Preview (3:1)'}
                        </span>
                        <span className="text-[10px] font-mono text-[#6b7280] tabular-nums">
                          Full Image · No Crop
                        </span>
                      </div>

                      <div
                        className={`rounded-xl overflow-hidden border bg-white ${
                          pending ? 'border-[#E5B928] ring-2 ring-[#E5B928]/25' : 'border-[#e6e3dd]'
                        } ${
                          bannerPreviewMode === 'mobile' ? 'max-w-[260px] mx-auto lg:mx-0' : 'w-full'
                        }`}
                      >
                        <HeroBannerFrame
                          src={displaySrc}
                          alt={banner.titleEn || banner.titleBn || `Slide ${index + 1}`}
                          tone="dark"
                          onImageMeta={info => {
                            if (!pending) {
                              setBannerAspectMap(prev => ({
                                ...prev,
                                [String(banner.id)]: info,
                              }));
                            }
                          }}
                          fallback={
                            <div className="w-full h-full bg-[#111827] flex flex-col items-center justify-center text-gray-400 gap-1.5">
                              <ImageIcon className="w-6 h-6" />
                              <span className="text-[11px] font-medium">কোনো ব্যানার ছবি নেই</span>
                            </div>
                          }
                        />
                        {displaySrc && (banner.titleBn || banner.titleEn) && (
                          <div className="bg-white border-t border-[#e6e3dd] px-2.5 py-1.5 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold text-[#111827] truncate">
                              {banner.badgeBn ? (
                                <span className="text-[#16834A] mr-1">{banner.badgeBn}</span>
                              ) : null}
                              {banner.titleBn || banner.titleEn}
                            </span>
                            {banner.ctaBn && (
                              <span className="text-[9px] font-semibold bg-[#16834A] text-white px-1.5 py-0.5 rounded shrink-0">
                                {banner.ctaBn}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Aspect Ratio Status & Non-Destructive Warning */}
                      {displaySrc && aspectMeta && (
                        <div
                          className={`rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${
                            aspectMeta.isRecommended3x1
                              ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#16834A]'
                              : 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
                          }`}
                        >
                          {aspectMeta.isRecommended3x1 ? (
                            <p className="font-semibold tabular-nums">
                              ✓ সঠিক অনুপাত: {aspectMeta.ratioLabel} ({aspectMeta.width}×{aspectMeta.height} px)
                            </p>
                          ) : (
                            <div className="space-y-0.5">
                              <p className="font-semibold tabular-nums">
                                ⚠ অনুপাত সতর্কতা: {aspectMeta.ratioLabel} ({aspectMeta.width}×{aspectMeta.height} px)
                              </p>
                              <p className="text-[10px]">
                                সেরা দেখানোর জন্য 3:1 (1500×500 px) ছবি ব্যবহার করুন। মূল ছবি ক্রপ করা হবে না — সম্পূর্ণ ছবিটিই দেখাবে।
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Pre-Upload Confirm / Cancel OR Select Image Button */}
                      {pending ? (
                        <div className="space-y-1.5">
                          <p className="text-[10px] text-[#4b5563] truncate">
                            নির্বাচিত ফাইল: <strong>{pending.file.name}</strong> ({(pending.file.size / 1024).toFixed(0)} KB)
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={handleConfirmPendingBannerUpload}
                              disabled={isUploadingBanner || !isSuperAdmin}
                              className="flex-1 bg-[#16834A] hover:bg-[#146e3e] disabled:opacity-50 text-white font-bold py-2 px-3 min-h-[38px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer text-xs transition-colors"
                            >
                              {isUploadingBanner && activeUploadBannerId === banner.id ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  <span>আপলোড হচ্ছে...</span>
                                </>
                              ) : (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>আপলোড নিশ্চিত করুন</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelPendingBanner}
                              disabled={isUploadingBanner}
                              className="bg-white hover:bg-gray-50 border border-[#e6e3dd] text-[#374151] font-semibold px-3 py-2 min-h-[38px] rounded-xl cursor-pointer text-xs"
                            >
                              বাতিল
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveUploadBannerId(banner.id);
                            bannerFileInputRef.current?.click();
                          }}
                          disabled={isUploadingBanner || !isSuperAdmin}
                          className="w-full bg-[#881337] hover:bg-[#6d0f2c] disabled:opacity-50 text-white font-bold py-2.5 px-3 min-h-[38px] rounded-xl flex items-center justify-center space-x-1.5 cursor-pointer text-xs transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>নতুন ব্যানার নির্বাচন ও প্রিভিউ</span>
                        </button>
                      )}
                      <p className="text-[10px] text-[#6b7280] text-center tabular-nums">
                        Recommended: 3:1 · 1500×500 px · মূল অনুপাত অক্ষত থাকবে
                      </p>
                    </div>

                    {/* Right: Banner Information & Controls */}
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-[#e6e3dd]">
                        <div className="flex items-center space-x-2">
                          <span className="bg-white border border-[#e6e3dd] text-[#111827] font-bold text-[10px] px-2 py-0.5 rounded-md tabular-nums">
                            স্লাইড #{index + 1}
                          </span>
                          <label className="flex items-center space-x-1.5 cursor-pointer text-xs font-bold text-[#111827]">
                            <input
                              type="checkbox"
                              checked={banner.active !== false}
                              disabled={!isSuperAdmin}
                              onChange={e => updateHeroBanner({ ...banner, active: e.target.checked })}
                              className="w-4 h-4 accent-[#15803d] rounded"
                            />
                            <span>{banner.active !== false ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয় (Hidden)'}</span>
                          </label>
                        </div>

                        {heroBanners.length > 1 && (
                          confirmDeleteBannerId === banner.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteHeroBanner(banner.id);
                                  setConfirmDeleteBannerId(null);
                                }}
                                disabled={!isSuperAdmin}
                                className="bg-[#b91c1c] hover:bg-red-800 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                              >
                                নিশ্চিত মুছুন
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBannerId(null)}
                                className="bg-white border border-[#e6e3dd] text-gray-700 text-[11px] font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                              >
                                বাতিল
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBannerId(banner.id)}
                              disabled={!isSuperAdmin}
                              className="text-gray-400 hover:text-[#b91c1c] p-1.5 rounded-lg hover:bg-[#fef2f2] cursor-pointer transition-colors"
                              title="ব্যানার ডিলিট করুন"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )
                        )}
                      </div>

                      {/* Title Bangla & English */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-gray-700 mb-1">
                            ব্যানার শিরোনাম (বাংলা) *
                          </label>
                          <input
                            type="text"
                            value={banner.titleBn}
                            disabled={!isSuperAdmin}
                            onChange={e => updateHeroBanner({ ...banner, titleBn: e.target.value })}
                            className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-bold"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-gray-700 mb-1">
                            Banner Title (English) *
                          </label>
                          <input
                            type="text"
                            value={banner.titleEn}
                            disabled={!isSuperAdmin}
                            onChange={e => updateHeroBanner({ ...banner, titleEn: e.target.value })}
                            className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-bold"
                          />
                        </div>
                      </div>

                      {/* Subtitle Bangla & English */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-gray-700 mb-1">
                            ব্যানার সাব-টাইটেল / বিবরণ (বাংলা)
                          </label>
                          <input
                            type="text"
                            value={banner.subtitleBn}
                            disabled={!isSuperAdmin}
                            onChange={e => updateHeroBanner({ ...banner, subtitleBn: e.target.value })}
                            className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-gray-700 mb-1">
                            Banner Subtitle (English)
                          </label>
                          <input
                            type="text"
                            value={banner.subtitleEn}
                            disabled={!isSuperAdmin}
                            onChange={e => updateHeroBanner({ ...banner, subtitleEn: e.target.value })}
                            className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs"
                          />
                        </div>
                      </div>

                      {/* Badge & CTA Button */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold text-gray-700 mb-1">
                            অফার ব্যাজ (Badge Text)
                          </label>
                          <input
                            type="text"
                            value={banner.badgeBn}
                            disabled={!isSuperAdmin}
                            onChange={e => updateHeroBanner({ ...banner, badgeBn: e.target.value })}
                            className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs text-[#881337] font-bold"
                            placeholder="মেগা অফার"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-gray-700 mb-1">
                            অ্যাকশন বাটন টেক্সট (CTA)
                          </label>
                          <input
                            type="text"
                            value={banner.ctaBn}
                            disabled={!isSuperAdmin}
                            onChange={e => updateHeroBanner({ ...banner, ctaBn: e.target.value })}
                            className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-bold text-[#881337]"
                            placeholder="অফার দেখুন"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-gray-700 mb-1">
                            লিংক ক্যাটাগরি (Target Category)
                          </label>
                          <select
                            value={banner.category || 'deals-offers'}
                            disabled={!isSuperAdmin}
                            onChange={e => updateHeroBanner({ ...banner, category: e.target.value })}
                            className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-semibold"
                          >
                            <option value="deals-offers">ধামাকা ডিল (Deals)</option>
                            {categories.map(cat => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name} ({cat.nameBn})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          {/* Section Visibility Controls */}
          <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] shadow-xs space-y-5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
              <div>
                <h3 className="font-bold text-base text-[#111827]">
                  {t('হোমপেজ সেকশন অন/অফ কন্ট্রোল', 'Homepage Sections Display & Visibility')}
                </h3>
                <p className="text-gray-600 text-xs leading-relaxed">হোমপেজে কোন কোন সেকশন দেখানো হবে বা বন্ধ থাকবে নির্ধারণ করুন</p>
              </div>
              <button
                onClick={handleSaveHomepage}
                className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>{t('সেভ করুন', 'Save Sections')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: 'showHeroBanner', label: '১. হিরো ব্যানার স্লাইডার (Hero Banner)' },
                { key: 'showCategoryGrid', label: '২. ক্যাটাগরি বার ও আইকনস (Shop by Category)' },
                { key: 'showFlashSale', label: '৩. ফ্ল্যাশ সেল অফার (Flash Sale & Countdown)' },
                { key: 'showTrending', label: '৪. ট্রেন্ডিং কালেকশন (Trending Products)' },
                { key: 'showNewArrivals', label: '৫. নতুন আগমন (New Arrivals)' },
                { key: 'showBestSellers', label: '৬. বেস্ট সেলার পণ্য (Best Sellers)' },
                { key: 'showShopByBudget', label: '৭. বাজেট অনুযায়ী শপিং (Shop by Budget)' },
                { key: 'showShopByNeed', label: '৮. প্রয়োজন অনুযায়ী শপিং (Shop by Need)' },
                { key: 'showCompleteTheLook', label: '৯. কমপ্লিট দ্য লুক বান্ডেল (Complete the Look)' },
                { key: 'showReviews', label: '১০. গ্রাহক রিভিউ ও মতামত (Customer Reviews)' },
                { key: 'showTrustBadges', label: '১১. ট্রাস্ট ও সার্ভিস গ্যারান্টি (Trust Badges)' },
              ].map(item => (
                <div
                  key={item.key}
                  className="bg-[#faf9f7] p-3.5 rounded-2xl border border-[#e6e3dd] flex items-center justify-between"
                >
                  <span className="font-bold text-[#111827] text-xs">{item.label}</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(homepageSections as any)[item.key]}
                      onChange={e => updateHomepageSections({ [item.key]: e.target.checked } as any)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 peer-checked:bg-[#881337]" />
                  </label>
                </div>
              ))}
            </div>

            {/* Quick Link to Trust Section Editor */}
            <div className="mt-4 p-4 rounded-2xl bg-[#faf9f7] border border-[#e6e3dd] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-[#881337] bg-white px-2 py-0.5 rounded-md border border-[#e6e3dd]">
                  সেকশন কাস্টমাইজেশন
                </span>
                <h4 className="font-bold text-[#111827] text-xs">
                  “নিশ্চিন্ত কেনাকাটা ও বিশ্বস্ত ডেলিভারি সেবা” সম্পূর্ণ এডিট করতে চান?
                </h4>
                <p className="text-[11px] text-gray-600 leading-relaxed">
                  হেডিং, বিবরণ, আইকন, কালার থিম ও প্রতিটি ট্রাস্ট ফিচারের ক্রম এডমিন প্যানেলের "সেকশন: নিশ্চিন্ত কেনাকাটা" মেন্যু থেকে লাইভ প্রিভিউ সহ পরিবর্তন করুন।
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Return & Refund Policy */}
      {activeSettingsSection === 'policy' && (
        <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] shadow-xs space-y-5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
            <div>
              <h3 className="font-bold text-base text-[#111827]">
                {t('রিটার্ন, এক্সচেঞ্জ ও রিফান্ড নীতিমালা', 'Return & Refund Policy Settings')}
              </h3>
              <p className="text-gray-600 text-xs leading-relaxed">গ্রাহকের জন্য রিটার্ন পলিসির সময়সীমা ও শর্তাবলী</p>
            </div>
            <button
              onClick={handleSavePolicy}
              className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{t('সেভ করুন', 'Save Policy')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">রিটার্নের সময়সীমা (দিন)</label>
              <input
                type="number"
                value={returnPolicySettings.allowedDays ?? 7}
                onChange={e => updateReturnPolicySettings({ allowedDays: Number(e.target.value) })}
                className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-bold tabular-nums"
              />
            </div>
            <div className="bg-[#faf9f7] p-3 rounded-2xl border border-[#e6e3dd] flex items-center justify-between">
              <span className="font-semibold text-[#111827]">ক্যাশ রিফান্ড সুবিধা সক্রিয়</span>
              <input
                type="checkbox"
                checked={Boolean(returnPolicySettings.allowRefund)}
                onChange={e => updateReturnPolicySettings({ allowRefund: e.target.checked })}
                className="w-4 h-4 accent-[#881337] rounded"
              />
            </div>
            <div className="bg-[#faf9f7] p-3 rounded-2xl border border-[#e6e3dd] flex items-center justify-between">
              <span className="font-semibold text-[#111827]">ফ্রি সাইজ এক্সচেঞ্জ সুবিধা সক্রিয়</span>
              <input
                type="checkbox"
                checked={Boolean(returnPolicySettings.allowExchange)}
                onChange={e => updateReturnPolicySettings({ allowExchange: e.target.checked })}
                className="w-4 h-4 accent-[#881337] rounded"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">পলিসি বিস্তারিত বিবরণ (বাংলা)</label>
            <textarea
              rows={3}
              value={returnPolicySettings.policyNotesBn || ''}
              onChange={e => updateReturnPolicySettings({ policyNotesBn: e.target.value })}
              className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs leading-relaxed"
            />
          </div>
        </div>
      )}

      {/* 7. SEO & Social Meta */}
      {activeSettingsSection === 'seo' && (
        <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] shadow-xs space-y-5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
            <div>
              <h3 className="font-bold text-base text-[#111827]">
                {t('সার্চ ইঞ্জিন অপটিমাইজেশন (SEO) ও সোশ্যাল শেয়ার', 'SEO & Social OpenGraph Settings')}
              </h3>
              <p className="text-gray-600 text-xs leading-relaxed">গুগল সার্চ ও ফেসবুক শেয়ারের মেটা টাইটেল ও বিবরণী</p>
            </div>
            <button
              onClick={handleSaveSeo}
              className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{t('সেভ করুন', 'Save SEO')}</span>
            </button>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Meta Title (English & Bangla)</label>
            <input
              type="text"
              value={seoSettings.metaTitle || ''}
              onChange={e => updateSeoSettings({ metaTitle: e.target.value })}
              className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Meta Description</label>
            <textarea
              rows={3}
              value={seoSettings.metaDescription || ''}
              onChange={e => updateSeoSettings({ metaDescription: e.target.value })}
              className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs leading-relaxed"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1">Keywords (Comma separated)</label>
            <input
              type="text"
              value={seoSettings.metaKeywords || ''}
              onChange={e => updateSeoSettings({ metaKeywords: e.target.value })}
              className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-mono"
            />
          </div>
        </div>
      )}

      {/* 8. Live Chat & Support */}
      {activeSettingsSection === 'livechat' && (
        <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] shadow-xs space-y-6 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
            <div>
              <h3 className="font-bold text-base text-[#111827]">
                {t('লাইভ চ্যাট ও কাস্টমার সাপোর্ট সেটিংস', 'Live Chat & Support Settings')}
              </h3>
              <p className="text-gray-600 text-xs leading-relaxed">
                পরিবর্তন করার পর নিচের/উপরের &quot;সেভ করুন&quot; বাটনে ক্লিক করলে সাথে সাথে ওয়েবসাইটে আপডেট হবে।
              </p>
            </div>
            <button
              type="button"
              disabled={isSavingLiveChat}
              onClick={() => void handleSaveLiveChat()}
              className="bg-[#15803d] hover:bg-[#166534] disabled:opacity-50 text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingLiveChat ? 'সংরক্ষণ হচ্ছে...' : t('সেভ করুন', 'Save Live Chat')}</span>
            </button>
          </div>

          {liveChatStatusMsg && (
            <div
              className={`p-3 rounded-xl border text-xs font-medium ${
                liveChatStatusMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-[#15803d]'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {liveChatStatusMsg.text}
            </div>
          )}

          {/* Master Widget & Real Online/Offline Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd]">
            <label className="flex items-center justify-between bg-white p-3 rounded-xl border border-[#e6e3dd] cursor-pointer">
              <div>
                <span className="font-bold text-[#111827] block">ভাসমান সাপোর্ট উইজেট</span>
                <span className="text-[10px] text-gray-500">ওয়েবসাইটে চ্যাট ও যোগাযোগ বাটন দেখাবে</span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(draftLiveChat.enableFloatingButton)}
                onChange={e => patchDraftLiveChat({ enableFloatingButton: e.target.checked })}
                className="w-4 h-4 accent-[#15803d] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between bg-white p-3 rounded-xl border border-[#e6e3dd] cursor-pointer">
              <div>
                <span className="font-bold text-[#111827] block">সাপোর্ট অনলাইন স্ট্যাটাস</span>
                <span className="text-[10px] text-gray-500">
                  {draftLiveChat.supportOnline !== false ? 'অনলাইনে আছি দেখাবে' : 'অফলাইন দেখাবে'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={draftLiveChat.supportOnline !== false}
                onChange={e => patchDraftLiveChat({ supportOnline: e.target.checked })}
                className="w-4 h-4 accent-[#15803d] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between bg-white p-3 rounded-xl border border-[#e6e3dd] cursor-pointer">
              <div>
                <span className="font-bold text-[#111827] block">স্বয়ংক্রিয় প্রাথমিক উত্তর</span>
                <span className="text-[10px] text-gray-500">পণ্য ও ডেলিভারির সাধারণ প্রশ্নে উত্তর দেয়</span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(draftLiveChat.enableAiSalesAgent)}
                onChange={e => patchDraftLiveChat({ enableAiSalesAgent: e.target.checked })}
                className="w-4 h-4 accent-[#15803d] rounded cursor-pointer"
              />
            </label>
          </div>

          {/* Channel 1: WhatsApp */}
          <div className="p-4 rounded-2xl border border-[#e6e3dd] bg-[#faf9f7] space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#e6e3dd]">
              <h4 className="font-bold text-[#111827] text-sm">১. হোয়াটসঅ্যাপ সাপোর্ট চ্যানেল (WhatsApp)</h4>
              <label className="flex items-center space-x-2 cursor-pointer">
                <span className={`text-xs font-bold ${draftLiveChat.enableDirectWhatsApp ? 'text-[#15803d]' : 'text-gray-500'}`}>
                  {draftLiveChat.enableDirectWhatsApp ? 'চালু' : 'বন্ধ'}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(draftLiveChat.enableDirectWhatsApp)}
                  onChange={e => patchDraftLiveChat({ enableDirectWhatsApp: e.target.checked })}
                  className="w-4 h-4 accent-[#15803d] rounded"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">হোয়াটসঅ্যাপ মোবাইল নম্বর</label>
                <input
                  type="text"
                  value={draftLiveChat.whatsappNumber || ''}
                  onChange={e => patchDraftLiveChat({ whatsappNumber: e.target.value })}
                  placeholder="01XXXXXXXXX"
                  className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">হোয়াটসঅ্যাপ প্রি-ফিল্ড মেসেজ</label>
                <input
                  type="text"
                  value={draftLiveChat.whatsappMessageTemplate || ''}
                  onChange={e => patchDraftLiveChat({ whatsappMessageTemplate: e.target.value })}
                  className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Channel 2: Facebook Messenger */}
          <div className="p-4 rounded-2xl border border-[#e6e3dd] bg-[#faf9f7] space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#e6e3dd]">
              <h4 className="font-bold text-[#111827] text-sm">২. ফেসবুক মেসেঞ্জার চ্যানেল (Messenger)</h4>
              <label className="flex items-center space-x-2 cursor-pointer">
                <span className={`text-xs font-bold ${draftLiveChat.enableMessenger ? 'text-[#15803d]' : 'text-gray-500'}`}>
                  {draftLiveChat.enableMessenger ? 'চালু' : 'বন্ধ'}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(draftLiveChat.enableMessenger)}
                  onChange={e => patchDraftLiveChat({ enableMessenger: e.target.checked })}
                  className="w-4 h-4 accent-[#15803d] rounded"
                />
              </label>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                মেসেঞ্জার পেজ ইউজারনেম বা লিংক (Page Username / ID)
              </label>
              <input
                type="text"
                value={draftLiveChat.messengerPageUrlOrId || ''}
                onChange={e => patchDraftLiveChat({ messengerPageUrlOrId: e.target.value })}
                placeholder="jotpotshop.bd অথবা m.me/jotpotshop.bd"
                className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-mono"
              />
            </div>
          </div>

          {/* Channel 3: Direct Call Hotline */}
          <div className="p-4 rounded-2xl border border-[#e6e3dd] bg-[#faf9f7] space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#e6e3dd]">
              <h4 className="font-bold text-[#111827] text-sm">৩. সরাসরি কল ও কাস্টমার হটলাইন</h4>
              <label className="flex items-center space-x-2 cursor-pointer">
                <span className={`text-xs font-bold ${draftLiveChat.enableDirectCall ? 'text-[#15803d]' : 'text-gray-500'}`}>
                  {draftLiveChat.enableDirectCall ? 'চালু' : 'বন্ধ'}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(draftLiveChat.enableDirectCall)}
                  onChange={e => patchDraftLiveChat({ enableDirectCall: e.target.checked })}
                  className="w-4 h-4 accent-[#15803d] rounded"
                />
              </label>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">হটলাইন ফোন নম্বর</label>
              <input
                type="text"
                value={draftLiveChat.callHotlineNumber || ''}
                onChange={e => patchDraftLiveChat({ callHotlineNumber: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          {/* Channel 4: Live Chat Window & Greeting */}
          <div className="p-4 rounded-2xl border border-[#e6e3dd] bg-[#faf9f7] space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#e6e3dd]">
              <h4 className="font-bold text-[#111827] text-sm">৪. ওয়েবসাইট লাইভ চ্যাট উইন্ডো</h4>
              <label className="flex items-center space-x-2 cursor-pointer">
                <span className={`text-xs font-bold ${draftLiveChat.enableLiveChat ? 'text-[#15803d]' : 'text-gray-500'}`}>
                  {draftLiveChat.enableLiveChat ? 'চালু' : 'বন্ধ'}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(draftLiveChat.enableLiveChat)}
                  onChange={e => patchDraftLiveChat({ enableLiveChat: e.target.checked })}
                  className="w-4 h-4 accent-[#15803d] rounded"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">সাপোর্ট টিম প্রদর্শিত নাম</label>
                <input
                  type="text"
                  value={draftLiveChat.agentName || ''}
                  onChange={e => patchDraftLiveChat({ agentName: e.target.value })}
                  placeholder="JotPotShop Customer Support"
                  className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">সাপোর্ট সময়সূচি (Working Hours)</label>
                <input
                  type="text"
                  value={draftLiveChat.supportHours || ''}
                  onChange={e => patchDraftLiveChat({ supportHours: e.target.value })}
                  placeholder="প্রতিদিন সকাল ৯:০০ টা - রাত ১১:০০ টা"
                  className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs tabular-nums"
                />
              </div>
            </div>

            {/* Direct Support Avatar Upload */}
            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 mb-1">
                সাপোর্ট আইকন/ছবি আপলোড (ঐচ্ছিক)
              </label>
              {draftLiveChat.agentAvatarUrl ? (
                <div className="flex items-center space-x-3 p-2 bg-white border border-[#e6e3dd] rounded-xl">
                  <img
                    src={draftLiveChat.agentAvatarUrl}
                    alt="Support Avatar"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-[#e6e3dd]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-[#111827] truncate">ছবি যুক্ত করা হয়েছে</p>
                    <button
                      type="button"
                      onClick={() => {
                        const oldUrl = draftLiveChat.agentAvatarUrl;
                        patchDraftLiveChat({ agentAvatarUrl: '' });
                        void updateLiveChatSettings({ agentAvatarUrl: '' });
                        if (oldUrl) cleanupUnusedR2Asset(oldUrl, []).catch(() => {});
                      }}
                      className="text-[10px] text-[#b91c1c] hover:underline font-bold cursor-pointer"
                    >
                      ছবি মুছুন
                    </button>
                  </div>
                </div>
              ) : (
                <label className="border-2 border-dashed border-[#e6e3dd] hover:border-[#15803d] bg-white rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-gray-400 mb-1" />
                  <span className="text-xs font-bold text-[#111827] tabular-nums">
                    {avatarUploadProgress !== null
                      ? `ছবি আপলোড হচ্ছে (${avatarUploadProgress}%)...`
                      : 'ডিভাইস থেকে ছবি দিন'}
                  </span>
                  <span className="text-[10px] text-gray-400">PNG, JPG, WEBP</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={avatarUploadProgress !== null}
                    onChange={async e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const prevUrl = draftLiveChat.agentAvatarUrl;
                      setAvatarUploadProgress(10);
                      try {
                        const res = await uploadAssetToR2(
                          file,
                          'branding',
                          'agent_avatar',
                          256,
                          pct => setAvatarUploadProgress(pct),
                          { entityId: 'livechat_agent_avatar' }
                        );
                        patchDraftLiveChat({ agentAvatarUrl: res.downloadUrl });
                        const saveRes = await updateLiveChatSettings({ agentAvatarUrl: res.downloadUrl });
                        if (!saveRes.success) {
                          cleanupUnusedR2Asset(res.downloadUrl, []).catch(() => {});
                          showSaveError(saveRes.error || 'ছবি সংরক্ষণ ব্যর্থ হয়েছে।');
                          return;
                        }
                        if (prevUrl && prevUrl !== res.downloadUrl) {
                          cleanupUnusedR2Asset(prevUrl, [res.downloadUrl]).catch(() => {});
                        }
                        setLiveChatDirty(false);
                        showSaveSuccess();
                      } catch (err: any) {
                        showSaveError(err?.message || 'ছবি আপলোড ব্যর্থ হয়েছে।');
                      } finally {
                        setAvatarUploadProgress(null);
                      }
                    }}
                  />
                </label>
              )}
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">স্বাগতম বার্তা (বাংলা)</label>
              <textarea
                rows={2}
                value={draftLiveChat.liveChatGreetingBn || ''}
                onChange={e => patchDraftLiveChat({ liveChatGreetingBn: e.target.value })}
                className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs leading-relaxed"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">Welcome Message (English)</label>
              <textarea
                rows={2}
                value={draftLiveChat.liveChatGreetingEn || ''}
                onChange={e => patchDraftLiveChat({ liveChatGreetingEn: e.target.value })}
                className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2.5 text-xs leading-relaxed"
              />
            </div>
          </div>

          <p className="text-[11px] text-gray-500">
            FAQ (সাধারণ প্রশ্নোত্তর) পরিচালনা করতে অ্যাডমিন প্যানেলের Help Center সেকশন এবং সাপোর্ট টিমের ভূমিকা নির্ধারণ করতে Staff & Roles সেকশন ব্যবহার করুন।
          </p>
        </div>
      )}

      {/* 9. Order & Notification Settings */}
      {activeSettingsSection === 'orders' && (
        <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] shadow-xs space-y-5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
            <div>
              <h3 className="font-bold text-base text-[#111827]">
                {t('অর্ডার প্রসেসিং ও নোটিফিকেশন রুলস', 'Order Rules & Alerts')}
              </h3>
              <p className="text-gray-600 text-xs leading-relaxed">নতুন অর্ডার আসলে সাউন্ড এলার্ট, অটো কনফার্মেশন ও ন্যূনতম অর্ডার সীমা</p>
            </div>
            <button
              onClick={handleSaveOrderRules}
              className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-bold px-4 py-2 min-h-[38px] rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{t('সেভ করুন', 'Save Order Rules')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd] flex items-center justify-between">
              <div>
                <span className="font-bold text-[#111827] block">নতুন অর্ডারে রিয়েল-টাইম সাউন্ড অ্যালার্ট</span>
                <span className="text-[10px] text-gray-500">এডমিন ড্যাশবোর্ডে নতুন অর্ডারের সাথে সাথে বেল সাউন্ড বাজবে</span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(orderSettings.enableSoundNotificationOnNewOrder)}
                onChange={e => updateOrderSettings({ enableSoundNotificationOnNewOrder: e.target.checked })}
                className="w-4 h-4 accent-[#881337] rounded"
              />
            </div>

            <div className="bg-[#faf9f7] p-4 rounded-2xl border border-[#e6e3dd] flex items-center justify-between">
              <div>
                <span className="font-bold text-[#111827] block">অনলাইন পেইড অর্ডারে অটো-কনফার্ম</span>
                <span className="text-[10px] text-gray-500">বিকাশ/কার্ডে সফল পেমেন্ট সম্পন্ন হলে স্বয়ংক্রিয় কনফার্ম হবে</span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(orderSettings.autoConfirmOnlinePaid)}
                onChange={e => updateOrderSettings({ autoConfirmOnlinePaid: e.target.checked })}
                className="w-4 h-4 accent-[#15803d] rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">ন্যূনতম অর্ডার মূল্য (৳ Minimum Order Value)</label>
              <input
                type="number"
                value={orderSettings.minOrderValue ?? 0}
                onChange={e => updateOrderSettings({ minOrderValue: Number(e.target.value) })}
                className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1">গ্রাহক নিজে বাতিল করার সময়সীমা (মিনিট)</label>
              <input
                type="number"
                value={orderSettings.allowCustomerCancelWithinMinutes ?? 30}
                onChange={e => updateOrderSettings({ allowCustomerCancelWithinMinutes: Number(e.target.value) })}
                className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs font-bold tabular-nums"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
