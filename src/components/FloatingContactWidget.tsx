import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Bot,
  Phone,
  CheckCheck,
  ChevronRight,
  Headphones,
  RotateCcw,
  UserCheck,
  ExternalLink,
  Lock,
  LogIn,
  ShieldCheck,
  ShoppingBag,
  ArrowRight,
  AlertCircle,
  Minus,
  Plus,
  Check,
  Clock,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { buildProductUrl, navigateTo } from '../utils/navigation';
import { AiProposedBagAction, AiSuggestedProduct } from '../types';
import { isValidCustomerPhone, sanitizePhoneForDialer } from '../utils/cart';

interface LocalChatMsg {
  id: string;
  sender: 'agent' | 'user' | 'ai';
  text: string;
  time: string;
  productId?: string;
  productName?: string;
  productPrice?: number;
  productImage?: string;
  suggestedProducts?: AiSuggestedProduct[];
  proposedBagAction?: AiProposedBagAction;
  openBag?: boolean;
  openCheckout?: boolean;
  isError?: boolean;
  isHandoverNotice?: boolean;
}

export const FloatingContactWidget: React.FC = () => {
  const {
    liveChatSettings,
    helpCenterSettings,
    deliverySettings,
    websiteSettings,
    formatPrice,
    t,
    user,
    conversations,
    sendCustomerChatMessage,
    requestHumanHandover,
    addToCart,
    products,
    setActiveModal,
  } = useShop();

  // Widget state: 'closed' | 'menu' | 'chat'
  const [widgetState, setWidgetState] = useState<'closed' | 'menu' | 'chat'>('closed');
  const [isMaximized, setIsMaximized] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [messageLimit, setMessageLimit] = useState(25);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [lastSentUserText, setLastSentUserText] = useState<string | null>(null);
  const [localMessages, setLocalMessages] = useState<LocalChatMsg[]>([]);
  const [bagDrafts, setBagDrafts] = useState<
    Record<string, { color?: string; size?: string; qty: number }>
  >({});
  const [confirmedBagIds, setConfirmedBagIds] = useState<Record<string, boolean>>({});
  const [dismissedBagIds, setDismissedBagIds] = useState<Record<string, boolean>>({});
  const [bagFeedback, setBagFeedback] = useState<Record<string, string>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);

  // Listen for route/button requests to open Live Chat directly
  useEffect(() => {
    const handleOpenLiveChat = () => {
      setWidgetState('chat');
    };
    window.addEventListener('jps:open-livechat', handleOpenLiveChat);
    return () => {
      window.removeEventListener('jps:open-livechat', handleOpenLiveChat);
    };
  }, []);

  // Close menu if user clicks outside or presses Escape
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

  // Format WhatsApp Link (only when a valid real number is configured)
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
  const whatsappUrl = hasValidWhatsapp && cleanWhatsapp
    ? `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
        liveChatSettings.whatsappMessageTemplate ||
          'হ্যালো JotPotShop! আমি ওয়েবসাইট থেকে পণ্য বা অর্ডার সহায়তার জন্য যোগাযোগ করছি।'
      )}`
    : '';

  // Format Messenger Link (only when configured)
  const rawMessenger = (
    helpCenterSettings?.contactButtons?.messenger?.urlOrId ||
    liveChatSettings.messengerPageUrlOrId ||
    ''
  )
    .replace(/^https?:\/\/(www\.)?(facebook\.com|m\.me)\//i, '')
    .trim();
  const hasValidMessenger = rawMessenger.length > 0;
  const messengerUrl = hasValidMessenger ? `https://m.me/${rawMessenger}` : '';

  // Direct Call Phone Number (only when a valid real hotline is configured)
  const rawDirectPhone = (
    helpCenterSettings?.contactButtons?.directCall?.phone ||
    liveChatSettings.callHotlineNumber ||
    websiteSettings.hotline ||
    ''
  ).trim();
  const directPhone = sanitizePhoneForDialer(rawDirectPhone);
  const hasValidHotline = rawDirectPhone.length > 0 && isValidCustomerPhone(rawDirectPhone);

  // Strictly isolate active livechat thread to authenticated user's UID or verified phone/email
  const activeLiveChatConv = user.isLoggedIn
    ? conversations.find(
        c =>
          c.channel === 'livechat' &&
          ((user.uid && c.customerUid === user.uid) ||
            (user.phone && c.customerPhone === user.phone) ||
            (user.email && c.customerEmail && c.customerEmail.toLowerCase() === user.email.toLowerCase()))
      )
    : undefined;

  // Reset conversation messages immediately upon logout
  useEffect(() => {
    if (!user.isLoggedIn) {
      setLocalMessages([]);
      setIsTyping(false);
      setIsSending(false);
    }
  }, [user.isLoggedIn]);

  // Sync with shop context conversation messages when updated
  useEffect(() => {
    if (user.isLoggedIn && activeLiveChatConv && activeLiveChatConv.messages && activeLiveChatConv.messages.length > 0) {
      const mapped: LocalChatMsg[] = activeLiveChatConv.messages.map(m => ({
        id: m.id,
        sender: (m.sender === 'customer' ? 'user' : m.sender === 'ai' ? 'ai' : 'agent') as
          | 'agent'
          | 'user'
          | 'ai',
        text: m.text,
        time: m.timestamp,
        productId: m.productId,
        productName: m.productName,
        productPrice: m.productPrice,
        productImage: m.productImage,
        suggestedProducts: m.suggestedProducts,
        proposedBagAction: m.proposedBagAction,
        openBag: m.openBag,
        openCheckout: m.openCheckout,
        isError: m.isError,
        isHandoverNotice: m.isHandoverNotice,
      }));
      setLocalMessages(mapped);

      const last = mapped[mapped.length - 1];
      if (last && last.sender !== 'user') {
        setIsTyping(false);
        setIsSending(false);
      }
    }
  }, [
    user.isLoggedIn,
    activeLiveChatConv?.id,
    activeLiveChatConv?.messages?.length,
    activeLiveChatConv?.lastMessage,
    activeLiveChatConv?.status,
  ]);

  // Safety timeout so typing indicator never hangs forever
  useEffect(() => {
    if (!isTyping) return;
    const timer = setTimeout(() => {
      setIsTyping(false);
      setIsSending(false);
    }, 20000);
    return () => clearTimeout(timer);
  }, [isTyping]);

  // Auto scroll to bottom in chat
  useEffect(() => {
    if (widgetState === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [localMessages, widgetState, isTyping]);

  // If floating button is explicitly disabled, do not render
  if (liveChatSettings.enableFloatingButton === false) {
    return null;
  }

  const dispatchCustomerText = (text: string) => {
    const clean = text.trim();
    if (!clean || isSending) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setIsSending(true);
    setLastFailedMessage(null);
    setLastSentUserText(clean);
    setLocalMessages(prev => [
      ...prev,
      { id: `local-user-${Date.now()}`, sender: 'user', text: clean, time },
    ]);
    setInputText('');
    setIsTyping(true);

    try {
      sendCustomerChatMessage(clean, 'livechat', {
        name: user.name || 'ওয়েব গ্রাহক',
        phone: user.phone || '',
        email: user.email || '',
      });
    } catch {
      setIsTyping(false);
      setIsSending(false);
      setLastFailedMessage(clean);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    dispatchCustomerText(inputText);
  };

  const handleQuickQuestion = (question: string) => {
    dispatchCustomerText(question);
  };

  const handleHumanHandoverClick = () => {
    if (isSending) return;
    requestHumanHandover('livechat');
    setIsTyping(false);
  };

  const handleRetry = (text?: string) => {
    const target = text || lastFailedMessage || lastSentUserText;
    if (!target) return;
    setLastFailedMessage(null);
    dispatchCustomerText(target);
  };

  const getBagDraft = (msgId: string, action: AiProposedBagAction, matched?: (typeof products)[number]) => {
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

  const handleOpenProduct = (productId?: string, productName?: string) => {
    const matched = products.find(
      p =>
        p.isPublished !== false &&
        (p.id === productId || (productName && (p.name === productName || p.nameBn === productName)))
    );
    if (matched) {
      setWidgetState('closed');
      navigateTo(buildProductUrl(matched.id));
    }
  };

  // Determine channel visibility strictly from settings AND valid real contact data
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

  const visibleMessages = localMessages.slice(-messageLimit);
  const hasOlderMessages = localMessages.length > messageLimit;

  const isWaitingForHuman = activeLiveChatConv?.status === 'waiting';
  const hasStaffReply = localMessages.some(m => m.sender === 'agent');

  return (
    <div
      ref={widgetRef}
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 right-3 sm:right-6 z-40 flex flex-col items-end pointer-events-auto"
    >
      {/* 1. Live Chat Modal Window (mobile keyboard-safe + maximize/minimize) */}
      {widgetState === 'chat' && (
        <div
          className={
            isMaximized
              ? 'fixed inset-0 z-[60] w-full max-w-none h-[100dvh] bg-white flex flex-col overflow-hidden'
              : 'fixed inset-x-2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-h-[calc(100dvh-6.25rem)] h-[min(560px,calc(100dvh-6.25rem))] sm:static sm:inset-auto sm:mb-3 sm:w-[390px] sm:max-w-[390px] sm:h-[580px] sm:max-h-[82dvh] bg-white rounded-2xl shadow-xl border border-[#e6e3dd] overflow-hidden flex flex-col z-50'
          }
        >
          {/* Header */}
          <div className="bg-[#111827] text-white p-3.5 sm:p-4 flex items-center justify-between border-b border-gray-800 shrink-0">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="relative shrink-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-white overflow-hidden">
                  {liveChatSettings.agentAvatarUrl ? (
                    <img
                      src={liveChatSettings.agentAvatarUrl}
                      alt={liveChatSettings.agentName || 'Support'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <MessageSquare className="w-4 h-4 text-white" />
                  )}
                </div>
                <span
                  className={`w-2.5 h-2.5 border-2 border-[#111827] rounded-full absolute bottom-0 right-0 ${
                    isWaitingForHuman ? 'bg-amber-400' : 'bg-emerald-500'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-xs sm:text-sm text-white leading-tight truncate">
                  {liveChatSettings.agentName || 'JotPotShop কাস্টমার কেয়ার'}
                </h4>
                <p className="text-[11px] text-gray-300 font-normal mt-0.5 truncate">
                  {isWaitingForHuman
                    ? 'মানব সাপোর্ট প্রতিনিধির অপেক্ষায়'
                    : hasStaffReply
                    ? 'সাপোর্ট টিম • সংযুক্ত'
                    : 'এআই সহকারী — মানুষ নয়'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsMaximized(prev => !prev)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                title={isMaximized ? 'ছোট করুন' : 'বড় করুন'}
                aria-label={isMaximized ? 'Minimize Chat' : 'Maximize Chat'}
              >
                {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMaximized(false);
                  setWidgetState('menu');
                }}
                className="py-1 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer text-[11px] font-medium"
                title="সকল যোগাযোগের মাধ্যম"
              >
                মেনু
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMaximized(false);
                  setWidgetState('closed');
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="চ্যাট উইন্ডো বন্ধ করুন"
                aria-label="Close Chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Honest AI Disclosure Strip */}
          {user.isLoggedIn && !isWaitingForHuman && (
            <div className="bg-[#f8f6f2] border-b border-[#e6e3dd] px-3.5 py-1.5 text-[11px] text-gray-600 flex items-center justify-between gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <Bot className="w-3.5 h-3.5 text-[#881337] shrink-0" />
                <span className="truncate">এআই সহকারী (মানুষ নয়) — সরাসরি পণ্যের তথ্য থেকে উত্তর</span>
              </span>
              <button
                type="button"
                onClick={handleHumanHandoverClick}
                className="shrink-0 text-[10px] font-semibold text-[#15803d] hover:underline cursor-pointer"
              >
                মানুষের সাথে কথা
              </button>
            </div>
          )}

          {/* Delivery banner if offer active */}
          {deliverySettings.chattogramFreeDeliveryOffer && (
            <div className="bg-[#faf9f7] text-[#111827] border-b border-[#e6e3dd] px-3.5 py-2 text-[11px] font-medium flex items-center justify-between shrink-0">
              <span className="flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#881337] shrink-0" />
                <span>আজ চট্টগ্রামের জন্য ডেলিভারি চার্জ সম্পূর্ণ ফ্রি</span>
              </span>
              <span className="bg-[#881337] text-white px-1.5 py-0.5 rounded text-[10px] font-medium">অফার</span>
            </div>
          )}

          {/* Mandatory Login Gate for Live Chat */}
          {!user.isLoggedIn ? (
            <div className="p-6 text-center space-y-4 my-auto bg-[#faf9f7]">
              <div className="w-12 h-12 mx-auto rounded-xl bg-white border border-[#e6e3dd] text-[#881337] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-semibold text-[#111827] text-sm sm:text-base">
                  {t('লাইভ চ্যাটে লগইন প্রয়োজন', 'Login Required for Live Chat')}
                </h4>
                <p className="text-xs text-gray-600 leading-[1.65] max-w-xs mx-auto">
                  {t(
                    'আপনার কথোপকথন ও অর্ডার তথ্যের গোপনীয়তা রক্ষায় অনুগ্রহ করে লগইন বা রেজিস্ট্রেশন করুন।',
                    'Please sign in or register to protect your private conversation and order details.'
                  )}
                </p>
              </div>

              <div className="pt-1 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setWidgetState('closed');
                    setActiveModal('login');
                  }}
                  className="w-full py-2.5 min-h-[42px] px-4 bg-[#881337] hover:bg-[#9f1239] text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center space-x-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t('লগইন / রেজিস্টার করুন', 'Login / Register')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWidgetState('menu')}
                  className="w-full py-2 px-3 text-xs text-gray-600 hover:text-[#111827] font-medium cursor-pointer"
                >
                  {t('অন্যান্য মাধ্যমে যোগাযোগ করুন', 'View other contact options')}
                </button>
              </div>

              <div className="p-2.5 bg-white rounded-xl border border-[#e6e3dd] text-[11px] text-gray-500 flex items-center justify-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-[#15803d] shrink-0" />
                <span>{t('প্রতিটি কথোপকথন সম্পূর্ণ সুরক্ষিত', 'Your chat is private and secure')}</span>
              </div>
            </div>
          ) : (
            <>
              {/* Honest Human Handover Waiting Banner */}
              {isWaitingForHuman && (
                <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-3.5 py-2 text-[11px] font-medium flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <div className="leading-snug">
                    <span className="font-semibold">মানব সাপোর্ট প্রতিনিধির অপেক্ষায়</span> — আমাদের টিম অনলাইনে এলে এই চ্যাটেই উত্তর পাবেন।
                    {hasValidHotline && (
                      <a
                        href={`tel:${directPhone}`}
                        className="ml-1 text-[#881337] font-semibold underline"
                      >
                        জরুরি কল: {rawDirectPhone}
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Messages viewport — flex-1 min-h-0 so input stays visible above mobile keyboard */}
              <div className="flex-1 min-h-0 p-3.5 overflow-y-auto space-y-3 text-xs bg-[#faf9f7]">
                {hasOlderMessages && (
                  <div className="text-center pt-1 pb-2">
                    <button
                      type="button"
                      onClick={() => setMessageLimit(prev => prev + 25)}
                      className="bg-white border border-[#e6e3dd] text-gray-600 hover:text-[#111827] px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer tabular-nums"
                    >
                      ↑ পূর্বের মেসেজ দেখুন ({localMessages.length - messageLimit}টি বাকি)
                    </button>
                  </div>
                )}

                {/* Store Greeting */}
                <div className="flex flex-col items-start">
                  <div className="flex items-center space-x-1 text-[10px] text-gray-500 font-medium mb-0.5 px-1">
                    <Bot className="w-3 h-3 text-[#881337]" />
                    <span>এআই শপিং সহকারী</span>
                  </div>
                  <div className="max-w-[90%] rounded-2xl rounded-bl-xs px-3.5 py-2.5 text-xs bg-white text-[#111827] border border-[#e6e3dd] leading-[1.65]">
                    {liveChatSettings.liveChatGreetingBn ||
                      'আসসালামু আলাইকুম! আমি JotPotShop-এর এআই সহকারী। পণ্য খোঁজা, দাম-স্টক-সাইজ জানা, কুপন যাচাই (কোড দিয়ে) বা আপনার নিজস্ব অর্ডার ট্র্যাক করতে আমাকে লিখুন।'}
                  </div>
                  <span className="text-[10px] text-gray-400 px-1 mt-1">স্বয়ংক্রিয় এআই সহায়তা (মানুষ নয়)</span>
                </div>

                {/* Conversation Messages */}
                {visibleMessages.map((msg, idx) => {
                  const isUser = msg.sender === 'user';
                  const isAi = msg.sender === 'ai';
                  const msgKey = msg.id || `msg-${idx}`;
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
                      {isAi && (
                        <div className="flex items-center space-x-1 text-[10px] text-gray-600 font-medium mb-0.5 px-1">
                          {msg.isError ? (
                            <AlertCircle className="w-3 h-3 text-rose-600" />
                          ) : msg.isHandoverNotice ? (
                            <UserCheck className="w-3 h-3 text-amber-700" />
                          ) : (
                            <Bot className="w-3 h-3 text-[#881337]" />
                          )}
                          <span>
                            {msg.isError
                              ? 'সংযোগ ত্রুটি'
                              : msg.isHandoverNotice
                              ? 'সাপোর্ট কিউ নোটিশ'
                              : `${liveChatSettings.aiSalesAgentName || 'এআই সহকারী'} • এআই`}
                          </span>
                        </div>
                      )}
                      {!isAi && !isUser && (
                        <div className="flex items-center space-x-1 text-[10px] text-[#15803d] font-medium mb-0.5 px-1">
                          <Headphones className="w-3 h-3" />
                          <span>মানব সাপোর্ট অফিসার</span>
                        </div>
                      )}

                      <div
                        className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs whitespace-pre-line leading-[1.65] ${
                          isUser
                            ? 'bg-[#881337] text-white rounded-br-xs'
                            : msg.isError
                            ? 'bg-rose-50 text-rose-950 border border-rose-200 rounded-bl-xs'
                            : msg.isHandoverNotice
                            ? 'bg-amber-50 text-amber-950 border border-amber-200 rounded-bl-xs'
                            : isAi
                            ? 'bg-white text-[#111827] border border-[#e6e3dd] rounded-bl-xs'
                            : 'bg-white text-[#111827] border border-emerald-200 rounded-bl-xs'
                        }`}
                      >
                        {msg.text}

                        {/* Error Recovery Actions */}
                        {msg.isError && (
                          <div className="mt-2.5 pt-2 border-t border-rose-200/80 flex flex-wrap gap-1.5">
                            {lastSentUserText && (
                              <button
                                type="button"
                                onClick={() => handleRetry(lastSentUserText)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-[#881337] font-semibold text-[11px] hover:bg-rose-100 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>পুনরায় চেষ্টা</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleHumanHandoverClick}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-gray-800 font-semibold text-[11px] hover:bg-gray-50 cursor-pointer"
                            >
                              <Headphones className="w-3 h-3" />
                              <span>মানুষের সাহায্য</span>
                            </button>
                            {hasValidHotline && (
                              <a
                                href={`tel:${directPhone}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111827] text-white font-semibold text-[11px] hover:bg-[#1f2937]"
                              >
                                <Phone className="w-3 h-3" />
                                <span>কল</span>
                              </a>
                            )}
                          </div>
                        )}

                        {/* Legacy Single Product Card (when suggestedProducts absent) */}
                        {msg.productName && (!msg.suggestedProducts || msg.suggestedProducts.length === 0) && (
                          <button
                            type="button"
                            onClick={() => handleOpenProduct(msg.productId, msg.productName)}
                            className="mt-2 p-2.5 rounded-xl text-left border border-[#e6e3dd] bg-[#faf9f7] hover:bg-gray-100 text-[#111827] w-full flex items-center space-x-2.5 transition-colors cursor-pointer"
                          >
                            {msg.productImage && (
                              <img
                                src={msg.productImage}
                                alt={msg.productName}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 object-cover rounded-lg border border-[#e6e3dd] shrink-0"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <span className="font-semibold text-[11px] block truncate">{msg.productName}</span>
                              {msg.productPrice && (
                                <span className="font-bold text-xs text-[#881337] block tabular-nums">
                                  {formatPrice(msg.productPrice)}
                                </span>
                              )}
                              <span className="text-[10px] text-gray-500 flex items-center space-x-1 mt-0.5">
                                <span>পণ্যটি দেখুন</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </span>
                            </div>
                          </button>
                        )}

                        {/* Multiple Suggested Product Cards */}
                        {msg.suggestedProducts && msg.suggestedProducts.length > 0 && (
                          <div className="mt-2.5 space-y-1.5">
                            {msg.suggestedProducts.slice(0, 4).map(sp => {
                              const inStock = sp.stock > 0;
                              return (
                                <button
                                  key={sp.id}
                                  type="button"
                                  onClick={() => handleOpenProduct(sp.id, sp.name)}
                                  className="w-full p-2 rounded-xl text-left border border-[#e6e3dd] bg-[#faf9f7] hover:bg-gray-100 text-[#111827] flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  {sp.image && (
                                    <img
                                      src={sp.image}
                                      alt={sp.nameBn || sp.name}
                                      referrerPolicy="no-referrer"
                                      className="w-12 h-12 object-cover rounded-lg border border-[#e6e3dd] shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="font-semibold text-[11px] text-[#111827] leading-snug line-clamp-2">
                                      {sp.nameBn || sp.name}
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                      <span className="font-bold text-xs text-[#881337] tabular-nums">
                                        {formatPrice(sp.price)}
                                      </span>
                                      {sp.originalPrice && sp.originalPrice > sp.price && (
                                        <span className="text-[10px] text-gray-400 line-through tabular-nums">
                                          {formatPrice(sp.originalPrice)}
                                        </span>
                                      )}
                                      <span
                                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                          inStock
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-rose-50 text-rose-700'
                                        }`}
                                      >
                                        {inStock ? `স্টকে আছে (${sp.stock})` : 'স্টক আউট'}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-gray-500 inline-flex items-center gap-1 mt-0.5">
                                      <span>বিস্তারিত দেখুন</span>
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Confirmed Add-to-Bag Action Card (NEVER auto-mutates bag) */}
                        {proposed && proposedProduct && draft && !dismissedBagIds[msgKey] && (
                          <div className="mt-2.5 p-2.5 rounded-xl border border-[#881337]/30 bg-[#fdf8f6] space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#881337] inline-flex items-center gap-1">
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>ব্যাগে যোগ করার আগে নিশ্চিত করুন</span>
                              </span>
                              {!confirmedBagIds[msgKey] && (
                                <button
                                  type="button"
                                  onClick={() => setDismissedBagIds(prev => ({ ...prev, [msgKey]: true }))}
                                  className="text-[10px] text-gray-500 hover:text-gray-800 cursor-pointer"
                                >
                                  বাতিল
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {proposedProduct.images?.[0] && (
                                <img
                                  src={proposedProduct.images[0]}
                                  alt={proposedProduct.nameBn || proposedProduct.name}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 object-cover rounded-lg border border-[#e6e3dd] shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-[11px] text-[#111827] truncate">
                                  {proposedProduct.nameBn || proposedProduct.name}
                                </p>
                                <p className="text-[11px] font-bold text-[#881337] tabular-nums">
                                  {formatPrice(proposedProduct.price)} × {draft.qty} ={' '}
                                  {formatPrice(proposedProduct.price * draft.qty)}
                                </p>
                              </div>
                            </div>

                            {!confirmedBagIds[msgKey] ? (
                              <>
                                {/* Variant Selectors */}
                                {(proposedProduct.colors?.length || 0) > 0 && (
                                  <div className="space-y-1">
                                    <span className="text-[10px] font-medium text-gray-600 block">রঙ:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {proposedProduct.colors!.map(color => (
                                        <button
                                          key={color}
                                          type="button"
                                          onClick={() =>
                                            updateBagDraft(msgKey, proposed, proposedProduct, { color })
                                          }
                                          className={`px-2 py-0.5 rounded-md text-[10px] border cursor-pointer ${
                                            draft.color === color
                                              ? 'bg-[#111827] text-white border-[#111827]'
                                              : 'bg-white text-gray-700 border-[#e6e3dd]'
                                          }`}
                                        >
                                          {color}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {(proposedProduct.sizes?.length || 0) > 0 && (
                                  <div className="space-y-1">
                                    <span className="text-[10px] font-medium text-gray-600 block">সাইজ:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {proposedProduct.sizes!.map(size => (
                                        <button
                                          key={size}
                                          type="button"
                                          onClick={() =>
                                            updateBagDraft(msgKey, proposed, proposedProduct, { size })
                                          }
                                          className={`px-2 py-0.5 rounded-md text-[10px] border cursor-pointer ${
                                            draft.size === size
                                              ? 'bg-[#111827] text-white border-[#111827]'
                                              : 'bg-white text-gray-700 border-[#e6e3dd]'
                                          }`}
                                        >
                                          {size}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Quantity + Confirm Button */}
                                <div className="flex items-center gap-2 pt-1">
                                  <div className="flex items-center border border-[#e6e3dd] rounded-lg bg-white overflow-hidden">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateBagDraft(msgKey, proposed, proposedProduct, {
                                          qty: Math.max(1, draft.qty - 1),
                                        })
                                      }
                                      className="p-1.5 text-gray-700 hover:bg-gray-100 cursor-pointer"
                                      aria-label="Decrease quantity"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="px-2.5 text-[11px] font-semibold tabular-nums">
                                      {draft.qty}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateBagDraft(msgKey, proposed, proposedProduct, {
                                          qty: Math.min(proposedProduct.stock || 20, draft.qty + 1),
                                        })
                                      }
                                      className="p-1.5 text-gray-700 hover:bg-gray-100 cursor-pointer"
                                      aria-label="Increase quantity"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    disabled={proposedProduct.stock <= 0}
                                    onClick={() => handleConfirmBagAction(msgKey, proposed)}
                                    className="flex-1 py-1.5 px-3 rounded-lg bg-[#881337] hover:bg-[#9f1239] disabled:opacity-40 text-white font-semibold text-[11px] cursor-pointer inline-flex items-center justify-center gap-1"
                                  >
                                    <ShoppingBag className="w-3.5 h-3.5" />
                                    <span>ব্যাগে যোগ করুন</span>
                                  </button>
                                </div>
                              </>
                            ) : (
                              <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-emerald-800 text-[11px]">
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{bagFeedback[msgKey] || 'ব্যাগে যোগ হয়েছে'}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWidgetState('closed');
                                    setActiveModal('cart');
                                  }}
                                  className="font-bold underline cursor-pointer shrink-0"
                                >
                                  ব্যাগ দেখুন
                                </button>
                              </div>
                            )}

                            {!confirmedBagIds[msgKey] && bagFeedback[msgKey] && (
                              <p className="text-[10px] text-rose-700 font-medium">{bagFeedback[msgKey]}</p>
                            )}
                          </div>
                        )}

                        {/* Quick Bag / Checkout Navigation Buttons */}
                        {(msg.openBag || msg.openCheckout) && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {msg.openBag && (
                              <button
                                type="button"
                                onClick={() => {
                                  setWidgetState('closed');
                                  setActiveModal('cart');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-[#1f2937] text-white font-semibold text-[11px] cursor-pointer"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>শপিং ব্যাগ খুলুন</span>
                              </button>
                            )}
                            {msg.openCheckout && (
                              <button
                                type="button"
                                onClick={() => {
                                  setWidgetState('closed');
                                  setActiveModal('checkout');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#881337] hover:bg-[#9f1239] text-white font-semibold text-[11px] cursor-pointer"
                              >
                                <span>চেকআউটে যান</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center space-x-1 px-1 mt-0.5 text-[10px] text-gray-400 tabular-nums">
                        <span>{msg.time}</span>
                        {isUser && <CheckCheck className="w-3 h-3 text-[#881337]" />}
                      </div>
                    </div>
                  );
                })}

                {isTyping && (
                  <div className="flex items-center space-x-1.5 bg-white border border-[#e6e3dd] rounded-xl px-3 py-1.5 w-fit text-gray-500 text-[11px]">
                    <span className="w-1.5 h-1.5 bg-[#881337] rounded-full animate-pulse" />
                    <span className="w-1.5 h-1.5 bg-[#881337] rounded-full animate-pulse opacity-60" />
                    <span className="ml-1">এআই উত্তর তৈরি করছে...</span>
                  </div>
                )}

                {lastFailedMessage && (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
                    <span>মেসেজ পাঠাতে সমস্যা হয়েছে।</span>
                    <button
                      type="button"
                      onClick={() => handleRetry(lastFailedMessage)}
                      className="font-semibold text-[#881337] hover:underline flex items-center space-x-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>পুনরায় পাঠান</span>
                    </button>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Suggestion Chips */}
              <div className="px-3 py-2 bg-white border-t border-gray-100 flex items-center space-x-1.5 overflow-x-auto no-scrollbar text-[11px]">
                <button
                  type="button"
                  onClick={handleHumanHandoverClick}
                  className="shrink-0 bg-emerald-50 hover:bg-emerald-100 text-[#15803d] font-medium px-2.5 py-1.5 rounded-lg border border-emerald-200 cursor-pointer transition-colors flex items-center space-x-1"
                >
                  <Headphones className="w-3 h-3" />
                  <span>মানুষের সাথে কথা বলুন</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickQuestion('আমার অর্ডারের বর্তমান অবস্থা কী?')}
                  className="shrink-0 bg-[#faf9f7] hover:bg-gray-100 text-gray-700 px-2.5 py-1.5 rounded-lg border border-[#e6e3dd] cursor-pointer transition-colors"
                >
                  অর্ডার ট্র্যাকিং
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickQuestion('চট্টগ্রাম ও ঢাকায় ডেলিভারি চার্জ কত?')}
                  className="shrink-0 bg-[#faf9f7] hover:bg-gray-100 text-gray-700 px-2.5 py-1.5 rounded-lg border border-[#e6e3dd] cursor-pointer transition-colors"
                >
                  ডেলিভারি চার্জ
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickQuestion('কুপন কোড কীভাবে ব্যবহার করব?')}
                  className="shrink-0 bg-[#faf9f7] hover:bg-gray-100 text-gray-700 px-2.5 py-1.5 rounded-lg border border-[#e6e3dd] cursor-pointer transition-colors"
                >
                  কুপন সহায়তা
                </button>
              </div>

              {/* Input Box */}
              <form
                onSubmit={handleSendMessage}
                className="p-2.5 bg-white border-t border-[#e6e3dd] flex items-center space-x-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  placeholder={t('পণ্য, সাইজ, কুপন বা অর্ডার বিষয়ে লিখুন...', 'Ask about products, sizes, coupon, or order...')}
                  className="flex-1 bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 min-h-[40px] text-xs focus:bg-white focus:outline-none focus:border-[#111827]"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || isSending}
                  className="bg-[#111827] hover:bg-[#1f2937] disabled:opacity-40 text-white p-2.5 min-w-[40px] min-h-[40px] rounded-xl cursor-pointer transition-colors shrink-0 flex items-center justify-center"
                  title="পাঠান"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* 2. Compact Contact Panel (Launcher Popover Menu) */}
      {widgetState === 'menu' && (
        <div className="mb-2.5 w-[calc(100vw-1.5rem)] max-w-[285px] bg-white rounded-2xl shadow-xl border border-[#e6e3dd] p-3 flex flex-col space-y-2 z-50">
          {/* Panel Header */}
          <div className="flex items-center justify-between pb-2 border-b border-gray-100">
            <div className="flex items-center space-x-2">
              <Headphones className="w-3.5 h-3.5 text-[#881337]" />
              <span className="text-xs font-semibold text-[#111827]">
                {t('যোগাযোগ ও সহায়তা', 'Contact & Support')}
              </span>
            </div>
            <button
              onClick={() => setWidgetState('closed')}
              className="p-1 text-gray-400 hover:text-[#111827] rounded-lg hover:bg-gray-100 cursor-pointer transition-colors"
              title="বন্ধ করুন"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* All 4 Channels */}
          <div className="space-y-1.5 text-xs">
            {/* OPTION 1: Live Chat */}
            {showLiveChat && (
              <button
                type="button"
                onClick={() => setWidgetState('chat')}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-[#111827] font-medium transition-colors cursor-pointer group text-left"
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#881337] text-white flex items-center justify-center shrink-0">
                    {user.isLoggedIn ? <MessageSquare className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <p className="font-semibold text-xs text-[#111827] leading-tight">লাইভ চ্যাট</p>
                      {!user.isLoggedIn && (
                        <span className="text-[10px] text-[#881337] font-medium">(লগইন)</span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 truncate">
                      {user.isLoggedIn ? 'স্মার্ট এআই ও সরাসরি সহায়তা' : 'লগইন করে চ্যাট শুরু করুন'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </button>
            )}

            {/* OPTION 2: WhatsApp */}
            {showWhatsApp && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] font-medium transition-colors cursor-pointer group text-left"
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#15803d] text-white flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                      <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.54 1.772.825 2.788.825 3.181 0 5.767-2.586 5.768-5.766 0-3.18-2.586-5.767-5.767-5.767zm0 10.428c-.896 0-1.688-.261-2.438-.707l-.174-.103-1.808.474.482-1.764-.113-.181c-.503-.801-.769-1.571-.769-2.381 0-2.656 2.161-4.817 4.82-4.817 2.657 0 4.818 2.161 4.818 4.817 0 2.656-2.161 4.818-4.817 4.818zm3.033-3.607c-.166-.083-.982-.484-1.134-.54-.152-.055-.263-.083-.374.083-.111.167-.429.54-.526.651-.097.111-.194.125-.36.042-.166-.083-.701-.258-1.335-.824-.493-.44-.826-.983-.923-1.149-.097-.166-.01-.256.073-.338.075-.074.166-.194.249-.291.083-.097.111-.166.166-.277.055-.111.028-.208-.014-.291-.042-.083-.374-.9-.512-1.233-.135-.324-.272-.28-.374-.285-.097-.005-.208-.006-.319-.006-.111 0-.291.042-.443.208-.152.166-.582.569-.582 1.388 0 .819.596 1.611.679 1.722.083.111 1.173 1.792 2.842 2.513.397.172.707.274.949.351.399.127.762.109 1.049.066.32-.048.982-.401 1.121-.789.138-.387.138-.72.097-.789-.041-.069-.152-.111-.318-.194z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#111827] leading-tight">হোয়াটসঅ্যাপ</p>
                    <p className="text-[11px] text-gray-500 truncate">সরাসরি চ্যাট</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </a>
            )}

            {/* OPTION 3: Facebook Messenger */}
            {showMessenger && (
              <a
                href={messengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] font-medium transition-colors cursor-pointer group text-left"
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#0084FF] text-white flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                      <path d="M12 2C6.477 2 2 6.145 2 11.258c0 2.91 1.455 5.517 3.735 7.195V22l3.415-1.874c.905.251 1.865.388 2.85.388 5.523 0 10-4.145 10-9.256C22 6.145 17.523 2 12 2zm1.004 12.443l-2.56-2.73-5.002 2.73 5.498-5.836 2.624 2.73 4.938-2.73-5.498 5.836z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#111827] leading-tight">মেসেঞ্জার</p>
                    <p className="text-[11px] text-gray-500 truncate">ফেসবুক ইনবক্স</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </a>
            )}

            {/* OPTION 4: Phone Call */}
            {showDirectCall && (
              <a
                href={`tel:${directPhone}`}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] font-medium transition-colors cursor-pointer group text-left"
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#111827] text-white flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#111827] leading-tight">সরাসরি কল</p>
                    <p className="text-[11px] text-gray-500 tabular-nums truncate">{directPhone}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* 3. Compact Floating Launcher Button */}
      <button
        type="button"
        onClick={() => {
          if (widgetState === 'closed') {
            setWidgetState('menu');
          } else {
            setWidgetState('closed');
          }
        }}
        aria-label="Toggle Contact Options"
        title={widgetState === 'closed' ? 'কাস্টমার সাপোর্ট ও যোগাযোগ' : 'বন্ধ করুন'}
        className="relative group w-12 h-12 rounded-full bg-[#111827] hover:bg-[#1f2937] text-white flex items-center justify-center shadow-lg transition-colors duration-200 cursor-pointer border-2 border-white"
      >
        {widgetState !== 'closed' ? (
          <X className="w-5 h-5 text-white" />
        ) : (
          <>
            <Headphones className="w-5 h-5 text-white" />
            <span className="w-3 h-3 bg-emerald-500 border-2 border-white rounded-full absolute -top-0.5 -right-0.5" />
          </>
        )}
      </button>
    </div>
  );
};
