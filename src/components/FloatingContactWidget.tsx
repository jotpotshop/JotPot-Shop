import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Phone,
  Check,
  CheckCheck,
  ChevronRight,
  Headphones,
  RotateCcw,
  ExternalLink,
  LogIn,
  ShoppingBag,
  ArrowRight,
  AlertCircle,
  Minus,
  Plus,
  Clock,
  Maximize2,
  Minimize2,
  Paperclip,
  Search,
  Package,
  Truck,
  CreditCard,
  ShieldCheck,
  WifiOff,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { buildProductUrl, navigateTo } from '../utils/navigation';
import {
  AiProposedBagAction,
  PublicOrderTrackingRecord,
  UnifiedMessage,
} from '../types';
import {
  getEffectiveFreeDeliveryThreshold,
  isValidBangladeshiMobile,
  isValidCustomerPhone,
  normalizeBangladeshiPhone,
  sanitizePhoneForDialer,
} from '../utils/cart';
import { getDeliveryTimeValues } from '../utils/deliveryTime';
import {
  classifyMessageSender,
  createClientMessageId,
  getCustomerLiveChatConversation,
  isSupportOnline,
  validateSupportAttachment,
} from '../utils/liveChat';
import { uploadAssetToR2 } from '../lib/r2Storage';
import { PrivateSupportImage } from './PrivateSupportImage';

type ActiveSupportPanel =
  | 'chat'
  | 'products'
  | 'orders'
  | 'delivery'
  | 'payment'
  | 'returns';

const QUICK_OPTIONS: Array<{
  key: ActiveSupportPanel | 'human';
  labelBn: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'products', labelBn: 'পণ্য সম্পর্কে জানতে চাই', labelEn: 'Product Info', icon: ShoppingBag },
  { key: 'orders', labelBn: 'অর্ডার সম্পর্কে জানতে চাই', labelEn: 'Order Help', icon: Package },
  { key: 'delivery', labelBn: 'ডেলিভারি সম্পর্কে জানতে চাই', labelEn: 'Delivery Info', icon: Truck },
  { key: 'payment', labelBn: 'পেমেন্ট সম্পর্কে জানতে চাই', labelEn: 'Payment Info', icon: CreditCard },
  { key: 'returns', labelBn: 'রিটার্ন বা অভিযোগ', labelEn: 'Return / Complaint', icon: RotateCcw },
  { key: 'human', labelBn: 'সরাসরি কাস্টমার সাপোর্ট', labelEn: 'Direct Support', icon: Headphones },
];

export const FloatingContactWidget: React.FC = () => {
  const {
    liveChatSettings,
    helpCenterSettings,
    deliverySettings,
    returnPolicySettings,
    websiteSettings,
    formatPrice,
    t,
    language,
    user,
    orders,
    conversations,
    sendCustomerChatMessage,
    requestHumanHandover,
    updateConversationStatus,
    addToCart,
    products,
    setActiveModal,
  } = useShop();

  const isBn = language === 'bn';
  const [widgetState, setWidgetState] = useState<'closed' | 'menu' | 'chat'>('closed');
  const [isMaximized, setIsMaximized] = useState(false);
  const [activePanel, setActivePanel] = useState<ActiveSupportPanel>('chat');
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<{ text: string; message: string; clientMessageId: string } | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [messageLimit, setMessageLimit] = useState(30);
  const [productQuery, setProductQuery] = useState('');
  const [guestOrderId, setGuestOrderId] = useState('');
  const [guestOrderPhone, setGuestOrderPhone] = useState('');
  const [guestTrackingLoading, setGuestTrackingLoading] = useState(false);
  const [guestTrackingError, setGuestTrackingError] = useState<string | null>(null);
  const [guestTrackingResult, setGuestTrackingResult] = useState<PublicOrderTrackingRecord | null>(null);
  const [complaintNote, setComplaintNote] = useState('');
  const [bagDrafts, setBagDrafts] = useState<
    Record<string, { color?: string; size?: string; qty: number }>
  >({});
  const [confirmedBagIds, setConfirmedBagIds] = useState<Record<string, boolean>>({});
  const [dismissedBagIds, setDismissedBagIds] = useState<Record<string, boolean>>({});
  const [bagFeedback, setBagFeedback] = useState<Record<string, string>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sendingLockRef = useRef(false);

  // Listen to browser network connectivity
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Open chat when triggered by other pages/buttons
  useEffect(() => {
    const handleOpenLiveChat = () => {
      setActivePanel('chat');
      setWidgetState('chat');
    };
    window.addEventListener('jps:open-livechat', handleOpenLiveChat);
    return () => window.removeEventListener('jps:open-livechat', handleOpenLiveChat);
  }, []);

  // Close menu on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (widgetRef.current && !widgetRef.current.contains(event.target as Node)) {
        if (widgetState === 'menu') {
          setWidgetState('closed');
        }
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && widgetState !== 'closed') {
        setIsMaximized(false);
        setWidgetState('closed');
      }
    };
    if (widgetState === 'menu') {
      document.addEventListener('mousedown', handleClickOutside);
    }
    if (widgetState !== 'closed') {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [widgetState]);

  // Strict UID-isolated active conversation (NEVER matches shared name or placeholder phone)
  const activeLiveChatConv = useMemo(
    () => getCustomerLiveChatConversation(conversations, user),
    [conversations, user.isLoggedIn, user.uid]
  );

  // Reset UI errors/drafts on logout
  useEffect(() => {
    if (!user.isLoggedIn) {
      setSendError(null);
      setAttachmentError(null);
      setIsSending(false);
      sendingLockRef.current = false;
    }
  }, [user.isLoggedIn]);

  // Strictly UID-isolated logged-in orders for Order Support panel
  const myOrders = useMemo(() => {
    if (!user.isLoggedIn || !user.uid) return [];
    return orders
      .filter(o => !o.isDeleted && o.customerUid === user.uid)
      .slice(0, 6);
  }, [orders, user.isLoggedIn, user.uid]);

  // Real catalog search for Product Support panel
  const matchedProducts = useMemo(() => {
    const published = products.filter(p => p.isPublished !== false);
    const q = productQuery.trim().toLowerCase();
    if (!q) return published.slice(0, 8);
    return published
      .filter(p => {
        const hay = `${p.name} ${p.nameBn || ''} ${p.category || ''} ${p.subcategory || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 12);
  }, [products, productQuery]);

  // Messages list directly from live Firestore-synced conversation
  const threadMessages: UnifiedMessage[] = activeLiveChatConv?.messages || [];
  const visibleMessages = threadMessages.slice(-messageLimit);
  const hasOlderMessages = threadMessages.length > messageLimit;

  useEffect(() => {
    if (widgetState === 'chat' && activePanel === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [threadMessages.length, widgetState, activePanel, isSending]);

  // Real contact channels (only shown when genuinely configured)
  const rawWhatsappInput = (
    helpCenterSettings?.contactButtons?.whatsapp?.number ||
    liveChatSettings.whatsappNumber ||
    websiteSettings.whatsappNumber ||
    ''
  ).trim();
  const hasValidWhatsapp = rawWhatsappInput.length > 0 && isValidCustomerPhone(rawWhatsappInput);
  const rawWhatsapp = rawWhatsappInput.replace(/\D/g, '');
  const cleanWhatsapp = rawWhatsapp.startsWith('880')
    ? rawWhatsapp
    : rawWhatsapp.startsWith('0')
    ? `88${rawWhatsapp}`
    : rawWhatsapp
    ? `880${rawWhatsapp}`
    : '';
  const whatsappUrl =
    hasValidWhatsapp && cleanWhatsapp
      ? `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
          liveChatSettings.whatsappMessageTemplate ||
            'হ্যালো JotPotShop! আমি পণ্য বা অর্ডার সহায়তার জন্য যোগাযোগ করছি।'
        )}`
      : '';

  const rawMessenger = (
    helpCenterSettings?.contactButtons?.messenger?.urlOrId ||
    liveChatSettings.messengerPageUrlOrId ||
    ''
  )
    .replace(/^https?:\/\/(www\.)?(facebook\.com|m\.me)\//i, '')
    .trim();
  const hasValidMessenger = rawMessenger.length > 0;
  const messengerUrl = hasValidMessenger ? `https://m.me/${rawMessenger}` : '';

  const rawDirectPhone = (
    helpCenterSettings?.contactButtons?.directCall?.phone ||
    liveChatSettings.callHotlineNumber ||
    websiteSettings.hotline ||
    ''
  ).trim();
  const directPhone = sanitizePhoneForDialer(rawDirectPhone);
  const hasValidHotline = rawDirectPhone.length > 0 && isValidCustomerPhone(rawDirectPhone);

  const showWhatsApp =
    hasValidWhatsapp &&
    (helpCenterSettings?.contactButtons?.whatsapp?.enabled ??
      liveChatSettings.enableDirectWhatsApp !== false);
  const showMessenger =
    hasValidMessenger &&
    (helpCenterSettings?.contactButtons?.messenger?.enabled ??
      liveChatSettings.enableMessenger !== false);
  const showLiveChat =
    helpCenterSettings?.contactButtons?.liveChat?.enabled ??
    liveChatSettings.enableLiveChat !== false;
  const showDirectCall =
    hasValidHotline &&
    (helpCenterSettings?.contactButtons?.directCall?.enabled ??
      liveChatSettings.enableDirectCall !== false);

  const supportCurrentlyOnline = isSupportOnline(liveChatSettings);
  const isWaitingForHuman = activeLiveChatConv?.status === 'waiting';
  const isResolved = activeLiveChatConv?.status === 'resolved';

  const deliveryTimeBn = getDeliveryTimeValues(deliverySettings, 'bn');
  const deliveryTimeEn = getDeliveryTimeValues(deliverySettings, 'en');
  const freeThreshold = getEffectiveFreeDeliveryThreshold(deliverySettings);
  const ctgFee = deliverySettings.chattogramFreeDeliveryOffer
    ? 0
    : Number(deliverySettings.chattogramFee ?? 80);
  const outsideCtgFee = Number(
    deliverySettings.outsideChattogramFee ?? deliverySettings.outsideDhakaFee ?? 120
  );

  // Respect explicit admin hide setting
  if (liveChatSettings.enableFloatingButton === false) {
    return null;
  }

  const dispatchMessage = async (text: string, existingClientId?: string) => {
    const clean = text.trim();
    if (!clean || sendingLockRef.current) return;
    if (!user.isLoggedIn || !user.uid) {
      setActiveModal('login');
      return;
    }

    const clientMsgId = existingClientId || createClientMessageId('cust');
    sendingLockRef.current = true;
    setIsSending(true);
    setSendError(null);
    if (!existingClientId) setInputText('');

    try {
      const res = await sendCustomerChatMessage(clean, 'livechat', {
        name: user.name || 'গ্রাহক',
        phone: user.phone || '',
        email: user.email || '',
        clientMessageId: clientMsgId,
      });
      if (!res.success) {
        setSendError({
          text: clean,
          clientMessageId: clientMsgId,
          message: res.error || 'মেসেজ পাঠানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
        });
      }
    } catch {
      setSendError({
        text: clean,
        clientMessageId: clientMsgId,
        message: 'সংযোগ সমস্যার কারণে মেসেজ পাঠানো যায়নি।',
      });
    } finally {
      sendingLockRef.current = false;
      setIsSending(false);
    }
  };

  const handleSendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActivePanel('chat');
    void dispatchMessage(inputText);
  };

  const handleRetryFailed = (text: string, clientMessageId?: string) => {
    void dispatchMessage(text, clientMessageId);
  };

  const handleQuickOption = async (key: ActiveSupportPanel | 'human') => {
    if (key === 'human') {
      setActivePanel('chat');
      if (user.isLoggedIn && user.uid) {
        if (sendingLockRef.current) return;
        sendingLockRef.current = true;
        setIsSending(true);
        const res = await requestHumanHandover('livechat');
        sendingLockRef.current = false;
        setIsSending(false);
        if (!res.success) {
          setSendError({
            text: 'সরাসরি কাস্টমার সাপোর্ট অনুরোধ',
            clientMessageId: createClientMessageId('handover'),
            message: res.error || 'অনুরোধ পাঠানো যায়নি। আবার চেষ্টা করুন।',
          });
        }
      }
      return;
    }
    setActivePanel(key);
  };

  const handleAttachmentSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAttachmentError(null);
    if (!user.isLoggedIn || !user.uid) {
      setAttachmentError(
        t('ছবি পাঠাতে প্রথমে লগইন করুন।', 'Please sign in first to attach an image.')
      );
      return;
    }

    const validation = validateSupportAttachment(file);
    if (!validation.valid) {
      setAttachmentError(isBn ? validation.errorBn || '' : validation.errorEn || '');
      return;
    }

    if (!isOnline) {
      setAttachmentError(
        t('ইন্টারনেট সংযোগ নেই। পরে আবার চেষ্টা করুন।', 'You are offline. Please try again later.')
      );
      return;
    }

    setIsUploading(true);
    setUploadProgress(5);
    try {
      const uploadRes = await uploadAssetToR2(
        file,
        'support',
        'chat_attachment',
        1280,
        pct => setUploadProgress(pct),
        {
          entityId: `conv-${user.uid}`,
          isPrivate: true,
        }
      );

      const sendRes = await sendCustomerChatMessage(
        inputText.trim() || `ছবি সংযুক্ত করা হয়েছে (${file.name})`,
        'livechat',
        {
          name: user.name || 'গ্রাহক',
          phone: user.phone || '',
          email: user.email || '',
          attachmentUrl: uploadRes.downloadUrl,
          attachmentName: file.name,
          attachmentType: uploadRes.contentType,
          skipAutomatedReply: true,
        }
      );

      if (!sendRes.success) {
        setAttachmentError(sendRes.error || 'ছবি মেসেজে সংযুক্ত করা যায়নি।');
      } else {
        setInputText('');
        setActivePanel('chat');
      }
    } catch (err: any) {
      setAttachmentError(
        err?.message ||
          t('ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।', 'Failed to upload image. Please retry.')
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const handleGuestTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = guestOrderId.trim();
    const cleanPhone = normalizeBangladeshiPhone(guestOrderPhone);
    setGuestTrackingError(null);
    setGuestTrackingResult(null);

    if (!cleanId) {
      setGuestTrackingError(t('অর্ডার আইডি লিখুন।', 'Please enter your Order ID.'));
      return;
    }
    if (!isValidBangladeshiMobile(cleanPhone)) {
      setGuestTrackingError(
        t('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 'Please enter a valid 11-digit mobile number.')
      );
      return;
    }

    setGuestTrackingLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: cleanId, phone: cleanPhone }),
      });
      const data = (await res.json().catch(() => null)) as any;
      if (!res.ok || !data?.found || !data?.order) {
        setGuestTrackingError(
          isBn
            ? data?.message || 'সঠিক Order ID ও মোবাইল নম্বর দিন। তথ্য মিলছে না।'
            : data?.messageEn || 'Order ID and mobile number do not match.'
        );
        return;
      }
      setGuestTrackingResult(data.order as PublicOrderTrackingRecord);
    } catch {
      setGuestTrackingError(
        t(
          'এই মুহূর্তে অর্ডার তথ্য যাচাই করা যাচ্ছে না। পরে আবার চেষ্টা করুন।',
          'Unable to verify order right now. Please try again.'
        )
      );
    } finally {
      setGuestTrackingLoading(false);
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = complaintNote.trim();
    if (!clean) return;
    if (!user.isLoggedIn || !user.uid) {
      setActiveModal('login');
      return;
    }
    const res = await requestHumanHandover('livechat', `রিটার্ন/অভিযোগ: ${clean}`);
    if (res.success) {
      setComplaintNote('');
      setActivePanel('chat');
    } else {
      setSendError({
        text: clean,
        clientMessageId: createClientMessageId('complaint'),
        message: res.error || 'অভিযোগ পাঠানো যায়নি। আবার চেষ্টা করুন।',
      });
    }
  };

  const handleCloseConversation = async () => {
    if (!activeLiveChatConv) return;
    await updateConversationStatus(activeLiveChatConv.id, 'resolved');
  };

  const handleOpenProduct = (productId?: string, productName?: string) => {
    const matched = products.find(
      p =>
        p.isPublished !== false &&
        (p.id === productId || (productName && (p.name === productName || p.nameBn === productName)))
    );
    if (matched) {
      setIsMaximized(false);
      setWidgetState('closed');
      navigateTo(buildProductUrl(matched.id));
    }
  };

  const getBagDraft = (
    msgId: string,
    action: AiProposedBagAction,
    matched?: (typeof products)[number]
  ) => {
    const existing = bagDrafts[msgId];
    if (existing) return existing;
    return {
      color: action.selectedColor || matched?.colors?.[0] || undefined,
      size: action.selectedSize || matched?.sizes?.[0] || undefined,
      qty: Math.max(1, Math.min(20, action.quantity || 1)),
    };
  };

  const updateBagDraft = (
    msgId: string,
    action: AiProposedBagAction,
    matched: (typeof products)[number] | undefined,
    patch: Partial<{ color?: string; size?: string; qty: number }>
  ) => {
    setBagDrafts(prev => {
      const current = prev[msgId] || {
        color: action.selectedColor || matched?.colors?.[0] || undefined,
        size: action.selectedSize || matched?.sizes?.[0] || undefined,
        qty: Math.max(1, Math.min(20, action.quantity || 1)),
      };
      return { ...prev, [msgId]: { ...current, ...patch } };
    });
  };

  const handleConfirmBagAction = (msgId: string, action: AiProposedBagAction) => {
    const matched = products.find(p => p.id === action.productId && p.isPublished !== false);
    if (!matched) {
      setBagFeedback(prev => ({ ...prev, [msgId]: 'পণ্যটি এখন আর পাওয়া যাচ্ছে না।' }));
      return;
    }
    if (matched.stock <= 0) {
      setBagFeedback(prev => ({ ...prev, [msgId]: 'পণ্যটি বর্তমানে স্টক আউট।' }));
      return;
    }
    const draft = getBagDraft(msgId, action, matched);
    const safeQty = Math.min(draft.qty, matched.stock);
    const ok = addToCart(matched, safeQty, draft.color, draft.size);
    if (ok) {
      setConfirmedBagIds(prev => ({ ...prev, [msgId]: true }));
      setBagFeedback(prev => ({ ...prev, [msgId]: `${safeQty}টি পণ্য আপনার ব্যাগে যোগ হয়েছে।` }));
    } else {
      setBagFeedback(prev => ({ ...prev, [msgId]: 'স্টক সীমাবদ্ধতার কারণে যোগ করা যায়নি।' }));
    }
  };

  const renderPanelContent = () => {
    if (activePanel === 'products') {
      return (
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-[#faf9f7] space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActivePanel('chat')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('চ্যাটে ফিরে যান', 'Back to Chat')}</span>
            </button>
            <span className="text-[11px] text-gray-500">{t('পণ্যের তথ্য', 'Product Info')}</span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={productQuery}
              onChange={e => setProductQuery(e.target.value)}
              placeholder={t('পণ্যের নাম লিখে খুঁজুন...', 'Search product name...')}
              className="w-full bg-white border border-gray-200 rounded-lg pl-8 pr-3 py-2 text-xs text-[#111827] focus:outline-none focus:border-[#15803d]"
            />
          </div>

          {matchedProducts.length === 0 ? (
            <div className="p-4 bg-white border border-gray-200 rounded-lg text-center text-xs text-gray-600">
              {t('এই নামে কোনো পণ্য পাওয়া যায়নি।', 'No matching product found.')}
            </div>
          ) : (
            <div className="space-y-2">
              {matchedProducts.map(prod => {
                const inStock = prod.stock > 0;
                return (
                  <div
                    key={prod.id}
                    className="bg-white border border-gray-200 rounded-lg p-2.5 flex items-start gap-2.5"
                  >
                    {prod.images?.[0] ? (
                      <img
                        src={prod.images[0]}
                        alt={prod.nameBn || prod.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-md object-cover border border-gray-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-md bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400 shrink-0">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-semibold text-[#111827] leading-snug line-clamp-2">
                        {isBn ? prod.nameBn || prod.name : prod.name}
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#111827] tabular-nums">
                          {formatPrice(prod.price)}
                        </span>
                        {prod.oldPrice && prod.oldPrice > prod.price && (
                          <span className="text-[10px] text-gray-400 line-through tabular-nums">
                            {formatPrice(prod.oldPrice)}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                            inStock
                              ? 'bg-emerald-50 text-[#15803d]'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {inStock
                            ? t(`স্টকে আছে (${prod.stock})`, `In Stock (${prod.stock})`)
                            : t('স্টক শেষ', 'Out of Stock')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenProduct(prod.id, prod.name)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803d] hover:underline cursor-pointer"
                      >
                        <span>{t('পণ্যের বিস্তারিত দেখুন', 'View Product')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-gray-500 text-center">
            {t(
              'কোনো পণ্য আপনার অনুমতি ছাড়া শপিং ব্যাগে যোগ করা হয় না।',
              'Products are never added to your bag without your confirmation.'
            )}
          </p>
        </div>
      );
    }

    if (activePanel === 'orders') {
      return (
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-[#faf9f7] space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActivePanel('chat')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('চ্যাটে ফিরে যান', 'Back to Chat')}</span>
            </button>
            <span className="text-[11px] text-gray-500">{t('অর্ডার সহায়তা', 'Order Help')}</span>
          </div>

          {user.isLoggedIn && user.uid ? (
            myOrders.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#111827]">
                  {t('আপনার সাম্প্রতিক অর্ডারসমূহ', 'Your Recent Orders')}
                </p>
                {myOrders.map(order => (
                  <div
                    key={order.id}
                    className="bg-white border border-gray-200 rounded-lg p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111827] font-mono">#{order.id}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-gray-100 text-[#111827]">
                        {order.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-gray-600 tabular-nums">
                      <span>{order.orderDate}</span>
                      <span className="font-semibold text-[#111827]">
                        {formatPrice(order.totalAmount)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePanel('chat');
                        void dispatchMessage(`আমার অর্ডার #${order.id} সম্পর্কে জানতে চাই।`);
                      }}
                      className="text-[11px] font-medium text-[#15803d] hover:underline cursor-pointer"
                    >
                      {t('এই অর্ডার নিয়ে প্রশ্ন করুন', 'Ask about this order')}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-lg p-4 text-center text-xs text-gray-600">
                {t('আপনার অ্যাকাউন্টে এখনো কোনো অর্ডার নেই।', 'No orders found for your account yet.')}
              </div>
            )
          ) : (
            <form
              onSubmit={handleGuestTrackOrder}
              className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-2.5 text-xs"
            >
              <p className="font-semibold text-[#111827]">
                {t('অর্ডার যাচাই করে অবস্থা দেখুন', 'Verify Order ID & Phone')}
              </p>
              <p className="text-[11px] text-gray-600 leading-relaxed">
                {t(
                  'গোপনীয়তার জন্য অর্ডার আইডি ও অর্ডারে ব্যবহৃত ১১ ডিজিটের মোবাইল নম্বর দিন।',
                  'For privacy, enter both Order ID and the 11-digit phone number used for the order.'
                )}
              </p>
              <input
                type="text"
                value={guestOrderId}
                onChange={e => setGuestOrderId(e.target.value)}
                placeholder={t('অর্ডার আইডি (যেমন: JPS-1001)', 'Order ID (e.g. JPS-1001)')}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#15803d]"
              />
              <input
                type="tel"
                value={guestOrderPhone}
                onChange={e => setGuestOrderPhone(e.target.value)}
                placeholder={t('১১ ডিজিটের মোবাইল নম্বর (01XXXXXXXXX)', '11-digit mobile number')}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#15803d] tabular-nums"
              />
              {guestTrackingError && (
                <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-1.5">
                  {guestTrackingError}
                </p>
              )}
              <button
                type="submit"
                disabled={guestTrackingLoading}
                className="w-full py-2 px-3 rounded-lg bg-[#15803d] hover:bg-[#166534] disabled:opacity-50 text-white font-semibold text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                {guestTrackingLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{t('অর্ডার খুঁজুন', 'Check Order')}</span>
              </button>

              {guestTrackingResult && (
                <div className="mt-2 pt-2.5 border-t border-gray-200 space-y-1 text-[11px]">
                  <div className="flex justify-between font-semibold text-[#111827]">
                    <span className="font-mono">#{guestTrackingResult.orderId}</span>
                    <span className="text-[#15803d]">{guestTrackingResult.status}</span>
                  </div>
                  <div className="flex justify-between text-gray-600 tabular-nums">
                    <span>{t('মোট মূল্য', 'Total')}:</span>
                    <span className="font-semibold text-[#111827]">
                      {formatPrice(guestTrackingResult.totalAmount)}
                    </span>
                  </div>
                  <div className="text-gray-600">
                    {t('ডেলিভারি এলাকা', 'Delivery Area')}: {guestTrackingResult.deliveryDistrict}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      );
    }

    if (activePanel === 'delivery') {
      return (
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-[#faf9f7] space-y-3 text-xs">
          <button
            type="button"
            onClick={() => setActivePanel('chat')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('চ্যাটে ফিরে যান', 'Back to Chat')}</span>
          </button>

          <div className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-3">
            <h5 className="font-semibold text-[#111827]">
              {t('ডেলিভারি চার্জ ও সময়', 'Delivery Charges & Time')}
            </h5>
            <div className="space-y-2 text-gray-700 leading-relaxed">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span>{isBn ? 'চট্টগ্রাম শহরের ভিতরে' : 'Inside Chattogram'}</span>
                <span className="font-semibold text-[#111827] tabular-nums">
                  {ctgFee === 0 ? t('ফ্রি', 'Free') : formatPrice(ctgFee)}
                </span>
              </div>
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span>{isBn ? 'চট্টগ্রামের বাইরে' : 'Outside Chattogram'}</span>
                <span className="font-semibold text-[#111827] tabular-nums">
                  {formatPrice(outsideCtgFee)}
                </span>
              </div>
              <div className="space-y-1 pt-1">
                <p>
                  <span className="font-medium text-[#111827]">
                    {isBn ? deliveryTimeBn.insideLabeled : deliveryTimeEn.insideLabeled}
                  </span>
                </p>
                <p>
                  <span className="font-medium text-[#111827]">
                    {isBn ? deliveryTimeBn.outsideLabeled : deliveryTimeEn.outsideLabeled}
                  </span>
                </p>
              </div>
              {freeThreshold > 0 && (
                <div className="p-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-[#15803d] font-medium">
                  {t(
                    `${formatPrice(freeThreshold)}+ অর্ডারে ডেলিভারি চার্জ ফ্রি।`,
                    `Free delivery on orders of ${formatPrice(freeThreshold)} or more.`
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (activePanel === 'payment') {
      return (
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-[#faf9f7] space-y-3 text-xs">
          <button
            type="button"
            onClick={() => setActivePanel('chat')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('চ্যাটে ফিরে যান', 'Back to Chat')}</span>
          </button>

          <div className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-2.5 text-gray-700 leading-relaxed">
            <h5 className="font-semibold text-[#111827]">
              {t('পেমেন্ট মাধ্যম', 'Payment Method')}
            </h5>
            <p className="font-medium text-[#15803d]">
              {t('ক্যাশ অন ডেলিভারি (Cash on Delivery)', 'Cash on Delivery (COD)')}
            </p>
            <p>
              {t(
                'কোনো অগ্রিম পেমেন্টের প্রয়োজন নেই। পণ্য হাতে পেয়ে দেখে তারপর ডেলিভারি রাইডারের কাছে টাকা পরিশোধ করবেন।',
                'No advance payment is required. Pay cash to the delivery rider after receiving and checking your order.'
              )}
            </p>
            <p className="text-[11px] text-gray-500">
              {t(
                'চট্টগ্রাম শহরের ভিতরে ২৪–৪৮ ঘণ্টা এবং চট্টগ্রামের বাইরে ৩–৫ দিনে ডেলিভারি।',
                'Delivery: Inside Chattogram 24–48 Hours, Outside Chattogram 3–5 Days.'
              )}
            </p>
          </div>
        </div>
      );
    }

    if (activePanel === 'returns') {
      return (
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-[#faf9f7] space-y-3 text-xs">
          <button
            type="button"
            onClick={() => setActivePanel('chat')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('চ্যাটে ফিরে যান', 'Back to Chat')}</span>
          </button>

          <div className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-2.5 text-gray-700 leading-relaxed">
            <h5 className="font-semibold text-[#111827]">
              {t('রিটার্ন ও অভিযোগ সহায়তা', 'Return & Complaint Support')}
            </h5>
            <p>
              {isBn
                ? returnPolicySettings.policyNotesBn ||
                  'পণ্য পাওয়ার ৭ দিনের মধ্যে ত্রুটিপূর্ণ বা ভুল পণ্যের ক্ষেত্রে সহজ রিটার্ন/এক্সচেঞ্জ সুবিধা রয়েছে।'
                : returnPolicySettings.policyNotesEn ||
                  'Easy return or exchange within 7 days for defective or wrong products.'}
            </p>
          </div>

          {user.isLoggedIn && user.uid ? (
            <form
              onSubmit={handleSubmitComplaint}
              className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-2.5"
            >
              <label className="block font-semibold text-[#111827]">
                {t('সমস্যা বা অভিযোগ লিখুন (অর্ডার নম্বরসহ)', 'Describe your issue (include Order ID)')}
              </label>
              <textarea
                rows={3}
                value={complaintNote}
                onChange={e => setComplaintNote(e.target.value)}
                placeholder={t('আপনার সমস্যাটি সংক্ষেপে লিখুন...', 'Briefly describe the issue...')}
                className="w-full border border-gray-200 rounded-lg p-2.5 text-xs focus:outline-none focus:border-[#15803d] resize-none"
              />
              <button
                type="submit"
                disabled={!complaintNote.trim() || isSending}
                className="w-full py-2 px-3 rounded-lg bg-[#15803d] hover:bg-[#166534] disabled:opacity-50 text-white font-semibold text-xs cursor-pointer"
              >
                {t('সরাসরি সাপোর্ট টিমে পাঠান', 'Send to Support Team')}
              </button>
            </form>
          ) : (
            <div className="bg-white border border-gray-200 rounded-lg p-3.5 space-y-2 text-center">
              <p className="text-gray-600">
                {t(
                  'লিখিত অভিযোগ ট্র্যাক করতে লগইন করুন অথবা সরাসরি কল/হোয়াটসঅ্যাপে যোগাযোগ করুন।',
                  'Please sign in to submit a tracked complaint, or call/WhatsApp us directly.'
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setWidgetState('closed');
                  setActiveModal('login');
                }}
                className="w-full py-2 px-3 rounded-lg bg-[#15803d] text-white font-semibold text-xs cursor-pointer"
              >
                {t('লগইন করুন', 'Sign In')}
              </button>
            </div>
          )}
        </div>
      );
    }

    // Default panel: Live Chat Thread
    return (
      <>
        {/* Offline alert */}
        {!isOnline && (
          <div className="bg-rose-50 border-b border-rose-200 px-3.5 py-2 text-[11px] text-rose-800 flex items-center gap-1.5 shrink-0">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t(
                'ইন্টারনেট সংযোগ বিচ্ছিন্ন। সংযোগ ফিরে এলে আবার চেষ্টা করুন।',
                'You are offline. Reconnect to send messages.'
              )}
            </span>
          </div>
        )}

        {/* Waiting / Resolved Banner */}
        {user.isLoggedIn && isWaitingForHuman && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-3.5 py-2 text-[11px] flex items-start gap-2 shrink-0">
            <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
            <div className="leading-snug">
              <span className="font-semibold">
                {t('সাপোর্ট টিমের উত্তরের অপেক্ষায়', 'Waiting for support team')}
              </span>{' '}
              — {t('আমাদের প্রতিনিধি যুক্ত হলে এই চ্যাটেই উত্তর পাবেন।', 'A team member will reply here shortly.')}
              {hasValidHotline && (
                <a href={`tel:${directPhone}`} className="ml-1 text-[#15803d] font-semibold underline">
                  {rawDirectPhone}
                </a>
              )}
            </div>
          </div>
        )}

        {user.isLoggedIn && isResolved && (
          <div className="bg-gray-50 border-b border-gray-200 text-gray-700 px-3.5 py-2 text-[11px] flex items-center justify-between gap-2 shrink-0">
            <span>{t('এই কথোপকথনটি বন্ধ করা হয়েছে। নতুন প্রশ্ন লিখলে আবার চালু হবে।', 'This conversation is closed. Send a message to reopen.')}</span>
          </div>
        )}

        {/* Quick 6 Support Options */}
        <div className="px-3 py-2.5 bg-white border-b border-gray-200 shrink-0">
          <div className="grid grid-cols-2 gap-1.5">
            {QUICK_OPTIONS.map(opt => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => void handleQuickOption(opt.key)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-[#faf9f7] hover:border-[#15803d] hover:bg-white text-[#111827] text-[11px] font-medium text-left transition-colors cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                  <span className="truncate">{isBn ? opt.labelBn : opt.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Message Area */}
        {!user.isLoggedIn ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 bg-[#faf9f7] flex flex-col justify-center space-y-3 text-xs">
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 text-center">
              <div className="w-10 h-10 mx-auto rounded-lg bg-[#f0fdf4] border border-emerald-200 text-[#15803d] flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h5 className="font-semibold text-[#111827] text-sm">
                  {t('সরাসরি সাপোর্ট চ্যাটে লগইন করুন', 'Sign In for Direct Support Chat')}
                </h5>
                <p className="text-[11px] text-gray-600 leading-relaxed">
                  {t(
                    'আপনার চ্যাটের ইতিহাস ও অর্ডারের গোপনীয়তা রক্ষায় লগইন প্রয়োজন। লগইন ছাড়াই উপরের ৬টি অপশন থেকে পণ্য, ডেলিভারি, পেমেন্ট ও অর্ডার তথ্য দেখতে পারবেন।',
                    'Sign in to keep your chat history and order details private. You can still use the quick options above for products, delivery, payment, and order tracking.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMaximized(false);
                  setWidgetState('closed');
                  setActiveModal('login');
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white font-semibold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <LogIn className="w-4 h-4" />
                <span>{t('লগইন / অ্যাকাউন্ট তৈরি করুন', 'Login / Register')}</span>
              </button>
              <div className="flex items-center justify-center gap-1 text-[10px] text-gray-500">
                <ShieldCheck className="w-3.5 h-3.5 text-[#15803d]" />
                <span>{t('আপনার তথ্য সম্পূর্ণ নিরাপদ', 'Your data stays private')}</span>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 p-3.5 overflow-y-auto space-y-3 text-xs bg-[#faf9f7]">
              {hasOlderMessages && (
                <div className="text-center pb-1">
                  <button
                    type="button"
                    onClick={() => setMessageLimit(prev => prev + 30)}
                    className="bg-white border border-gray-200 text-gray-700 hover:border-gray-300 px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer tabular-nums"
                  >
                    ↑ {t('পূর্বের বার্তা দেখুন', 'Load earlier messages')} ({threadMessages.length - messageLimit})
                  </button>
                </div>
              )}

              {/* Store Greeting */}
              <div className="flex flex-col items-start">
                <span className="text-[10px] text-gray-500 font-medium mb-0.5 px-1">
                  JotPotShop Customer Support
                </span>
                <div className="max-w-[90%] rounded-xl rounded-bl-sm px-3.5 py-2.5 bg-white text-[#111827] border border-gray-200 leading-relaxed">
                  {isBn
                    ? liveChatSettings.liveChatGreetingBn ||
                      'আসসালামু আলাইকুম! JotPotShop Customer Support-এ আপনাকে স্বাগতম। কীভাবে সাহায্য করতে পারি?'
                    : liveChatSettings.liveChatGreetingEn ||
                      'Welcome to JotPotShop Customer Support. How can we help you today?'}
                </div>
                {liveChatSettings.supportHours && (
                  <span className="text-[10px] text-gray-400 px-1 mt-0.5">
                    {liveChatSettings.supportHours}
                  </span>
                )}
              </div>

              {/* Conversation Thread */}
              {visibleMessages.map((msg, idx) => {
                const senderKind = classifyMessageSender(msg);
                const isUser = senderKind === 'customer';
                const isStaff = senderKind === 'staff';
                const msgKey = msg.clientMessageId || msg.id || `msg-${idx}`;
                const proposed = msg.proposedBagAction;
                const proposedProduct = proposed
                  ? products.find(p => p.id === proposed.productId && p.isPublished !== false)
                  : undefined;
                const draft =
                  proposed && proposedProduct
                    ? getBagDraft(msgKey, proposed, proposedProduct)
                    : null;

                return (
                  <div key={msgKey} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <span
                      className={`text-[10px] font-medium mb-0.5 px-1 ${
                        isStaff ? 'text-[#15803d]' : 'text-gray-500'
                      }`}
                    >
                      {isUser
                        ? t('আপনি', 'You')
                        : isStaff
                        ? `${msg.senderName || 'সাপোর্ট প্রতিনিধি'} • ${t('সাপোর্ট টিম', 'Support Team')}`
                        : msg.isHandoverNotice
                        ? t('সাপোর্ট নোটিশ', 'Support Notice')
                        : t('স্বয়ংক্রিয় সহায়তা', 'Automated Support')}
                    </span>

                    <div
                      className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs whitespace-pre-line leading-relaxed ${
                        isUser
                          ? 'bg-[#15803d] text-white rounded-br-sm'
                          : msg.isError
                          ? 'bg-rose-50 text-rose-900 border border-rose-200 rounded-bl-sm'
                          : msg.isHandoverNotice
                          ? 'bg-amber-50 text-amber-950 border border-amber-200 rounded-bl-sm'
                          : isStaff
                          ? 'bg-white text-[#111827] border border-emerald-300 rounded-bl-sm'
                          : 'bg-white text-[#111827] border border-gray-200 rounded-bl-sm'
                      }`}
                    >
                      {msg.text}

                      {msg.attachmentUrl && (
                        <div className="mt-2">
                          <PrivateSupportImage
                            url={msg.attachmentUrl}
                            alt={msg.attachmentName || 'সংযুক্ত ছবি'}
                          />
                        </div>
                      )}

                      {msg.isError && (
                        <div className="mt-2 pt-2 border-t border-rose-200 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleQuickOption('human')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-gray-300 text-[#111827] font-medium text-[11px] hover:bg-gray-50 cursor-pointer"
                          >
                            <Headphones className="w-3 h-3" />
                            <span>{t('সরাসরি সাপোর্ট', 'Direct Support')}</span>
                          </button>
                          {hasValidHotline && (
                            <a
                              href={`tel:${directPhone}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#111827] text-white font-medium text-[11px]"
                            >
                              <Phone className="w-3 h-3" />
                              <span>{t('কল', 'Call')}</span>
                            </a>
                          )}
                        </div>
                      )}

                      {msg.productName && (!msg.suggestedProducts || msg.suggestedProducts.length === 0) && (
                        <button
                          type="button"
                          onClick={() => handleOpenProduct(msg.productId, msg.productName)}
                          className="mt-2 p-2 rounded-lg text-left border border-gray-200 bg-[#faf9f7] hover:bg-gray-100 text-[#111827] w-full flex items-center gap-2 cursor-pointer"
                        >
                          {msg.productImage && (
                            <img
                              src={msg.productImage}
                              alt={msg.productName}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 object-cover rounded-md border border-gray-200 shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-[11px] block truncate">
                              {msg.productName}
                            </span>
                            {msg.productPrice && (
                              <span className="font-bold text-xs text-[#111827] block tabular-nums">
                                {formatPrice(msg.productPrice)}
                              </span>
                            )}
                            <span className="text-[10px] text-[#15803d] inline-flex items-center gap-1">
                              <span>{t('পণ্যটি দেখুন', 'View Product')}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </span>
                          </div>
                        </button>
                      )}

                      {msg.suggestedProducts && msg.suggestedProducts.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {msg.suggestedProducts.slice(0, 3).map(sp => {
                            const inStock = sp.stock > 0;
                            return (
                              <button
                                key={sp.id}
                                type="button"
                                onClick={() => handleOpenProduct(sp.id, sp.name)}
                                className="w-full p-2 rounded-lg text-left border border-gray-200 bg-[#faf9f7] hover:bg-gray-100 text-[#111827] flex items-center gap-2 cursor-pointer"
                              >
                                {sp.image && (
                                  <img
                                    src={sp.image}
                                    alt={sp.nameBn || sp.name}
                                    referrerPolicy="no-referrer"
                                    className="w-11 h-11 object-cover rounded-md border border-gray-200 shrink-0"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="font-semibold text-[11px] line-clamp-2">
                                    {sp.nameBn || sp.name}
                                  </p>
                                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                    <span className="font-bold text-xs text-[#111827] tabular-nums">
                                      {formatPrice(sp.price)}
                                    </span>
                                    <span
                                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                                        inStock
                                          ? 'bg-emerald-50 text-[#15803d]'
                                          : 'bg-rose-50 text-rose-700'
                                      }`}
                                    >
                                      {inStock ? `স্টকে আছে (${sp.stock})` : 'স্টক শেষ'}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Explicit confirmation-only Add-to-Bag (NEVER auto-adds!) */}
                      {proposed && proposedProduct && draft && !dismissedBagIds[msgKey] && (
                        <div className="mt-2 p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 space-y-2 text-[#111827]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[#15803d]">
                              {t('ব্যাগে যোগ করতে নিশ্চিত করুন', 'Confirm to add to bag')}
                            </span>
                            {!confirmedBagIds[msgKey] && (
                              <button
                                type="button"
                                onClick={() => setDismissedBagIds(prev => ({ ...prev, [msgKey]: true }))}
                                className="text-[10px] text-gray-500 hover:text-gray-800 cursor-pointer"
                              >
                                {t('বাতিল', 'Cancel')}
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] font-medium truncate">
                            {proposedProduct.nameBn || proposedProduct.name} —{' '}
                            <span className="font-bold tabular-nums">
                              {formatPrice(proposedProduct.price * draft.qty)}
                            </span>
                          </p>
                          {!confirmedBagIds[msgKey] ? (
                            <div className="space-y-1.5">
                              {(proposedProduct.colors?.length || 0) > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {proposedProduct.colors!.map(color => (
                                    <button
                                      key={color}
                                      type="button"
                                      onClick={() =>
                                        updateBagDraft(msgKey, proposed, proposedProduct, { color })
                                      }
                                      className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                                        draft.color === color
                                          ? 'bg-[#111827] text-white border-[#111827]'
                                          : 'bg-white text-gray-700 border-gray-300'
                                      }`}
                                    >
                                      {color}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {(proposedProduct.sizes?.length || 0) > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {proposedProduct.sizes!.map(size => (
                                    <button
                                      key={size}
                                      type="button"
                                      onClick={() =>
                                        updateBagDraft(msgKey, proposed, proposedProduct, { size })
                                      }
                                      className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                                        draft.size === size
                                          ? 'bg-[#111827] text-white border-[#111827]'
                                          : 'bg-white text-gray-700 border-gray-300'
                                      }`}
                                    >
                                      {size}
                                    </button>
                                  ))}
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <div className="flex items-center border border-gray-300 rounded-md bg-white">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateBagDraft(msgKey, proposed, proposedProduct, {
                                        qty: Math.max(1, draft.qty - 1),
                                      })
                                    }
                                    className="p-1.5 text-gray-700 cursor-pointer"
                                    aria-label="Decrease quantity"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="px-2 text-[11px] font-semibold tabular-nums">
                                    {draft.qty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateBagDraft(msgKey, proposed, proposedProduct, {
                                        qty: Math.min(proposedProduct.stock || 20, draft.qty + 1),
                                      })
                                    }
                                    className="p-1.5 text-gray-700 cursor-pointer"
                                    aria-label="Increase quantity"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  disabled={proposedProduct.stock <= 0}
                                  onClick={() => handleConfirmBagAction(msgKey, proposed)}
                                  className="flex-1 py-1.5 px-2.5 rounded-md bg-[#15803d] hover:bg-[#166534] disabled:opacity-40 text-white font-semibold text-[11px] cursor-pointer"
                                >
                                  {t('ব্যাগে যোগ করুন', 'Add to Bag')}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between text-[11px] text-[#15803d] font-medium">
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                <span>{bagFeedback[msgKey] || 'ব্যাগে যোগ হয়েছে'}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setWidgetState('closed');
                                  setActiveModal('cart');
                                }}
                                className="underline font-semibold cursor-pointer"
                              >
                                {t('ব্যাগ দেখুন', 'Open Bag')}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {(msg.openBag || msg.openCheckout) && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {msg.openBag && (
                            <button
                              type="button"
                              onClick={() => {
                                setWidgetState('closed');
                                setActiveModal('cart');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111827] text-white font-medium text-[11px] cursor-pointer"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>{t('শপিং ব্যাগ', 'Open Bag')}</span>
                            </button>
                          )}
                          {msg.openCheckout && (
                            <button
                              type="button"
                              onClick={() => {
                                setWidgetState('closed');
                                setActiveModal('checkout');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#15803d] text-white font-medium text-[11px] cursor-pointer"
                            >
                              <span>{t('চেকআউট', 'Checkout')}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Message Timestamp & Real Delivery Status */}
                    <div className="flex items-center gap-1 px-1 mt-0.5 text-[10px] text-gray-400 tabular-nums">
                      <span>{msg.timestamp}</span>
                      {isUser && msg.status === 'sending' && (
                        <span className="text-gray-500">{t('পাঠানো হচ্ছে...', 'Sending...')}</span>
                      )}
                      {isUser && msg.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => handleRetryFailed(msg.text, msg.clientMessageId || msg.id)}
                          className="text-rose-700 font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <AlertCircle className="w-3 h-3" />
                          <span>{t('ব্যর্থ — আবার পাঠান', 'Failed — Retry')}</span>
                        </button>
                      )}
                      {isUser && msg.status !== 'sending' && msg.status !== 'failed' && (
                        <CheckCheck className="w-3 h-3 text-[#15803d]" />
                      )}
                    </div>
                  </div>
                );
              })}

              {isSending && (
                <div className="flex items-center gap-1.5 text-[11px] text-gray-500 px-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#15803d]" />
                  <span>{t('পাঠানো হচ্ছে...', 'Sending...')}</span>
                </div>
              )}

              {sendError && (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
                  <span className="min-w-0 truncate">{sendError.message}</span>
                  <button
                    type="button"
                    onClick={() => handleRetryFailed(sendError.text, sendError.clientMessageId)}
                    className="font-semibold text-[#15803d] hover:underline shrink-0 cursor-pointer"
                  >
                    {t('পুনরায় পাঠান', 'Retry')}
                  </button>
                </div>
              )}

              {attachmentError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-center justify-between gap-2">
                  <span>{attachmentError}</span>
                  <button
                    type="button"
                    onClick={() => setAttachmentError(null)}
                    className="text-rose-700 font-semibold cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Footer Input Composer */}
            <div className="bg-white border-t border-gray-200 shrink-0">
              {activeLiveChatConv && !isResolved && (
                <div className="px-3 py-1.5 border-b border-gray-100 flex items-center justify-between text-[10px] text-gray-500">
                  <span>
                    {isWaitingForHuman
                      ? t('সাপোর্ট টিমের উত্তরের অপেক্ষায়', 'Waiting for support')
                      : t('সরাসরি সহায়তার জন্য উপরে ক্লিক করুন', 'Use options above for quick help')}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCloseConversation()}
                    className="text-gray-600 hover:text-[#111827] font-medium hover:underline cursor-pointer"
                  >
                    {t('কথোপকথন বন্ধ করুন', 'Close chat')}
                  </button>
                </div>
              )}

              {isUploading && (
                <div className="px-3 py-1.5 bg-gray-50 border-b border-gray-100 text-[11px] text-gray-700 flex items-center gap-2 tabular-nums">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#15803d]" />
                  <span>
                    {t(
                      `ছবি আপলোড হচ্ছে (${uploadProgress ?? 0}%)...`,
                      `Uploading image (${uploadProgress ?? 0}%)...`
                    )}
                  </span>
                </div>
              )}

              <form onSubmit={handleSendSubmit} className="p-2.5 flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => void handleAttachmentSelected(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploading || isSending || !isOnline}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 min-w-[38px] min-h-[38px] rounded-lg border border-gray-200 bg-[#faf9f7] hover:bg-gray-100 disabled:opacity-40 text-gray-700 flex items-center justify-center cursor-pointer shrink-0"
                  title={t('ছবি সংযুক্ত করুন (JPG/PNG/WebP, সর্বোচ্চ ৫MB)', 'Attach image (JPG/PNG/WebP, max 5MB)')}
                  aria-label="Attach image"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  maxLength={1000}
                  placeholder={t('আপনার প্রশ্ন লিখুন...', 'Write your message...')}
                  className="flex-1 bg-[#faf9f7] border border-gray-200 rounded-lg px-3 py-2 min-h-[38px] text-xs text-[#111827] focus:bg-white focus:outline-none focus:border-[#15803d]"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || isSending || isUploading || !isOnline}
                  className="bg-[#15803d] hover:bg-[#166534] disabled:opacity-40 text-white p-2 min-w-[38px] min-h-[38px] rounded-lg cursor-pointer shrink-0 flex items-center justify-center"
                  title={t('পাঠান', 'Send')}
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </>
        )}
      </>
    );
  };

  return (
    <div
      ref={widgetRef}
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 right-3 sm:right-6 z-40 flex flex-col items-end pointer-events-auto"
    >
      {/* 1. Customer Support Chat Window (Clean, plain, trustworthy e-commerce support UI) */}
      {widgetState === 'chat' && (
        <div
          className={
            isMaximized
              ? 'fixed inset-0 z-[60] w-full max-w-none h-[100dvh] bg-white flex flex-col overflow-hidden'
              : 'fixed inset-x-2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-h-[calc(100dvh-6.25rem)] h-[min(560px,calc(100dvh-6.25rem))] sm:static sm:inset-auto sm:mb-3 sm:w-[380px] sm:max-w-[380px] sm:h-[580px] sm:max-h-[82dvh] bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col z-50 shadow-sm'
          }
        >
          {/* Header */}
          <div className="bg-white text-[#111827] px-3.5 py-3 flex items-center justify-between border-b border-gray-200 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <div className="w-9 h-9 rounded-full bg-[#f0fdf4] border border-emerald-200 flex items-center justify-center text-[#15803d] overflow-hidden">
                  {liveChatSettings.agentAvatarUrl ? (
                    <img
                      src={liveChatSettings.agentAvatarUrl}
                      alt="JotPotShop Customer Support"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Headphones className="w-4 h-4" />
                  )}
                </div>
                <span
                  className={`w-2.5 h-2.5 border-2 border-white rounded-full absolute bottom-0 right-0 ${
                    supportCurrentlyOnline ? 'bg-[#15803d]' : 'bg-gray-400'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-xs sm:text-sm text-[#111827] leading-tight truncate">
                  JotPotShop Customer Support
                </h4>
                <p className="text-[11px] text-gray-600 mt-0.5 truncate">
                  {isWaitingForHuman
                    ? t('সাপোর্ট টিমের অপেক্ষায়', 'Waiting for support team')
                    : supportCurrentlyOnline
                    ? t('অনলাইনে আছি', 'Online')
                    : t('অফলাইন — বার্তা রেখে যান', 'Offline — leave a message')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsMaximized(prev => !prev)}
                className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer"
                title={isMaximized ? t('ছোট করুন', 'Restore') : t('বড় করুন', 'Expand')}
                aria-label={isMaximized ? 'Restore window' : 'Expand window'}
              >
                {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMaximized(false);
                  setWidgetState('closed');
                }}
                className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer"
                title={t('মিনিমাইজ করুন', 'Minimize')}
                aria-label="Minimize Support"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMaximized(false);
                  setActivePanel('chat');
                  setWidgetState('closed');
                }}
                className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer"
                title={t('বন্ধ করুন', 'Close')}
                aria-label="Close Support"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {renderPanelContent()}
        </div>
      )}

      {/* 2. Contact Channel Menu */}
      {widgetState === 'menu' && (
        <div className="mb-2.5 w-[calc(100vw-1.5rem)] max-w-[280px] bg-white rounded-xl border border-gray-200 p-3 flex flex-col gap-2 z-50 shadow-sm">
          <div className="flex items-center justify-between pb-2 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-[#15803d]" />
              <span className="text-xs font-semibold text-[#111827]">
                {t('কাস্টমার সাপোর্ট', 'Customer Support')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setWidgetState('closed')}
              className="p-1 text-gray-500 hover:text-[#111827] rounded-md hover:bg-gray-100 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5 text-xs">
            {showLiveChat && (
              <button
                type="button"
                onClick={() => {
                  setActivePanel('chat');
                  setWidgetState('chat');
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-lg bg-[#faf9f7] hover:bg-gray-100 border border-gray-200 text-[#111827] cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#15803d] text-white flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#111827] leading-tight">
                      {t('লাইভ চ্যাট', 'Live Chat')}
                    </p>
                    <p className="text-[11px] text-gray-600 truncate">
                      {supportCurrentlyOnline
                        ? t('অনলাইনে আছি', 'Online')
                        : t('অফলাইন — বার্তা রেখে যান', 'Offline — leave a message')}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </button>
            )}

            {showWhatsApp && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between p-2.5 rounded-lg bg-white hover:bg-[#faf9f7] border border-gray-200 text-[#111827] text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#15803d] text-white flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                      <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.54 1.772.825 2.788.825 3.181 0 5.767-2.586 5.768-5.766 0-3.18-2.586-5.767-5.767-5.767zm0 10.428c-.896 0-1.688-.261-2.438-.707l-.174-.103-1.808.474.482-1.764-.113-.181c-.503-.801-.769-1.571-.769-2.381 0-2.656 2.161-4.817 4.82-4.817 2.657 0 4.818 2.161 4.818 4.817 0 2.656-2.161 4.818-4.817 4.818zm3.033-3.607c-.166-.083-.982-.484-1.134-.54-.152-.055-.263-.083-.374.083-.111.167-.429.54-.526.651-.097.111-.194.125-.36.042-.166-.083-.701-.258-1.335-.824-.493-.44-.826-.983-.923-1.149-.097-.166-.01-.256.073-.338.075-.074.166-.194.249-.291.083-.097.111-.166.166-.277.055-.111.028-.208-.014-.291-.042-.083-.374-.9-.512-1.233-.135-.324-.272-.28-.374-.285-.097-.005-.208-.006-.319-.006-.111 0-.291.042-.443.208-.152.166-.582.569-.582 1.388 0 .819.596 1.611.679 1.722.083.111 1.173 1.792 2.842 2.513.397.172.707.274.949.351.399.127.762.109 1.049.066.32-.048.982-.401 1.121-.789.138-.387.138-.72.097-.789-.041-.069-.152-.111-.318-.194z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#111827] leading-tight">
                      {t('হোয়াটসঅ্যাপ', 'WhatsApp')}
                    </p>
                    <p className="text-[11px] text-gray-600 truncate">
                      {t('সরাসরি বার্তা পাঠান', 'Direct chat')}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </a>
            )}

            {showMessenger && (
              <a
                href={messengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between p-2.5 rounded-lg bg-white hover:bg-[#faf9f7] border border-gray-200 text-[#111827] text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#111827] text-white flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#111827] leading-tight">
                      {t('মেসেঞ্জার', 'Messenger')}
                    </p>
                    <p className="text-[11px] text-gray-600 truncate">
                      {t('ফেসবুক ইনবক্স', 'Facebook inbox')}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </a>
            )}

            {showDirectCall && (
              <a
                href={`tel:${directPhone}`}
                className="w-full flex items-center justify-between p-2.5 rounded-lg bg-white hover:bg-[#faf9f7] border border-gray-200 text-[#111827] text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#111827] text-white flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#111827] leading-tight">
                      {t('সরাসরি কল', 'Call Hotline')}
                    </p>
                    <p className="text-[11px] text-gray-600 tabular-nums truncate">{rawDirectPhone}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* 3. Plain Trustworthy Launcher Button */}
      <button
        type="button"
        onClick={() => {
          if (widgetState === 'closed') {
            setWidgetState(showWhatsApp || showMessenger || showDirectCall ? 'menu' : 'chat');
          } else {
            setIsMaximized(false);
            setWidgetState('closed');
          }
        }}
        aria-label="Customer Support"
        title={widgetState === 'closed' ? t('কাস্টমার সাপোর্ট', 'Customer Support') : t('বন্ধ করুন', 'Close')}
        className="relative w-12 h-12 rounded-full bg-[#15803d] hover:bg-[#166534] text-white flex items-center justify-center border-2 border-white shadow-sm cursor-pointer transition-colors"
      >
        {widgetState !== 'closed' ? (
          <X className="w-5 h-5" />
        ) : (
          <>
            <MessageSquare className="w-5 h-5" />
            <span
              className={`w-2.5 h-2.5 border-2 border-white rounded-full absolute -top-0.5 -right-0.5 ${
                supportCurrentlyOnline ? 'bg-emerald-400' : 'bg-gray-400'
              }`}
            />
          </>
        )}
      </button>
    </div>
  );
};
