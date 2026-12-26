import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageSquare,
  Send,
  User,
  ShoppingBag,
  Search,
  CheckCircle2,
  ArrowLeft,
  UserCheck,
  AlertCircle,
  Loader2,
  RotateCcw,
  Package,
  Phone,
  Mail,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { MessageChannel } from '../../types';
import {
  classifyMessageSender,
  createClientMessageId,
  findMatchingCustomerOrders,
  isSupportOnline,
} from '../../utils/liveChat';
import { getEffectiveFreeDeliveryThreshold } from '../../utils/cart';
import { PrivateSupportImage } from '../PrivateSupportImage';

type InboxFilter = 'all' | 'waiting' | 'open' | 'resolved' | MessageChannel;

export const OmnichannelChatManager: React.FC = () => {
  const {
    conversations,
    replyToConversation,
    markConversationAsRead,
    updateConversationStatus,
    assignConversationStaff,
    staffAccounts,
    toggleAiSalesAgent,
    updateLiveChatSettings,
    liveChatSettings,
    deliverySettings,
    orders,
    products,
    adminUser,
    formatPrice,
    t,
  } = useShop();

  const [filter, setFilter] = useState<InboxFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConvId, setSelectedConvId] = useState<string>(() => conversations[0]?.id || '');
  const [mobileView, setMobileView] = useState<'list' | 'thread'>('list');
  const [replyText, setReplyText] = useState('');
  const [selectedProductAttachment, setSelectedProductAttachment] = useState<string>('');
  const [isReplying, setIsReplying] = useState(false);
  const [replyError, setReplyError] = useState<{ text: string; msgId: string; message: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showOrdersPanel, setShowOrdersPanel] = useState(false);
  const [togglingSetting, setTogglingSetting] = useState<'online' | 'auto' | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const supportOnline = isSupportOnline(liveChatSettings);
  const waitingCount = conversations.filter(c => c.status === 'waiting').length;
  const openCount = conversations.filter(c => c.status === 'open').length;
  const resolvedCount = conversations.filter(c => c.status === 'resolved').length;
  const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter(c => {
      if (filter === 'waiting' && c.status !== 'waiting') return false;
      if (filter === 'open' && c.status !== 'open') return false;
      if (filter === 'resolved' && c.status !== 'resolved') return false;
      if ((filter === 'livechat' || filter === 'whatsapp' || filter === 'messenger') && c.channel !== filter) {
        return false;
      }
      if (!q) return true;
      const inMeta =
        (c.customerName || '').toLowerCase().includes(q) ||
        (c.customerPhone || '').toLowerCase().includes(q) ||
        (c.customerEmail || '').toLowerCase().includes(q) ||
        (c.lastMessage || '').toLowerCase().includes(q);
      if (inMeta) return true;
      if (Array.isArray(c.messages) && c.messages.some(m => (m.text || '').toLowerCase().includes(q))) {
        return true;
      }
      const matchedOrders = findMatchingCustomerOrders(c, orders);
      return matchedOrders.some(o => o.id.toLowerCase().includes(q));
    });
  }, [conversations, filter, searchQuery, orders]);

  const activeConv =
    conversations.find(c => c.id === selectedConvId) || filteredConversations[0] || null;

  const matchedOrders = useMemo(
    () => findMatchingCustomerOrders(activeConv, orders),
    [activeConv, orders]
  );

  // Auto-mark conversation as read when staff opens it
  useEffect(() => {
    if (activeConv && activeConv.unreadCount > 0 && mobileView === 'thread') {
      void markConversationAsRead(activeConv.id);
    }
  }, [activeConv?.id]);

  // Reset per-thread transient UI state when switching conversations
  useEffect(() => {
    setReplyError(null);
    setActionError(null);
    setShowOrdersPanel(false);
  }, [activeConv?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.id, activeConv?.messages?.length]);

  const dispatchReply = async (text: string, existingMsgId?: string) => {
    if (!activeConv || !text.trim() || isReplying) return;
    const msgId = existingMsgId || createClientMessageId('staff');
    setIsReplying(true);
    setReplyError(null);
    try {
      const res = await replyToConversation(
        activeConv.id,
        text.trim(),
        adminUser?.name || 'কাস্টমার সাপোর্ট টিম',
        selectedProductAttachment || undefined,
        msgId
      );
      if (!res.success) {
        setReplyError({
          text: text.trim(),
          msgId,
          message: res.error || 'রিপ্লাই পাঠানো যায়নি। আবার চেষ্টা করুন।',
        });
      } else {
        setReplyText('');
        setSelectedProductAttachment('');
      }
    } catch {
      setReplyError({
        text: text.trim(),
        msgId,
        message: 'সংযোগ সমস্যার কারণে রিপ্লাই পাঠানো যায়নি।',
      });
    } finally {
      setIsReplying(false);
    }
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    void dispatchReply(replyText);
  };

  const handleToggleOnline = async () => {
    setTogglingSetting('online');
    setActionError(null);
    const res = await updateLiveChatSettings({ supportOnline: !supportOnline });
    if (!res.success) {
      setActionError(res.error || 'অনলাইন স্ট্যাটাস পরিবর্তন করা যায়নি।');
    }
    setTogglingSetting(null);
  };

  const handleToggleAutomated = async () => {
    setTogglingSetting('auto');
    setActionError(null);
    const res = await toggleAiSalesAgent();
    if (!res.success) {
      setActionError(res.error || 'স্বয়ংক্রিয় উত্তর সেটিং পরিবর্তন করা যায়নি।');
    }
    setTogglingSetting(null);
  };

  const handleAssignStaff = async (staffId: string) => {
    if (!activeConv) return;
    setActionError(null);
    const matched = staffAccounts.find(s => s.id === staffId);
    const res = await assignConversationStaff(activeConv.id, staffId, matched?.name || '');
    if (!res.success) {
      setActionError(res.error || 'স্টাফ বরাদ্দ করা যায়নি।');
    }
  };

  const handleStatusChange = async (status: 'open' | 'resolved' | 'waiting') => {
    if (!activeConv) return;
    setActionError(null);
    const res = await updateConversationStatus(activeConv.id, status);
    if (!res.success) {
      setActionError(res.error || 'স্ট্যাটাস আপডেট করা যায়নি।');
    }
  };

  const handleQuickInsert = (text: string) => {
    setReplyText(prev => (prev ? `${prev} ${text}` : text));
  };

  const getChannelLabel = (ch: MessageChannel) => {
    switch (ch) {
      case 'livechat':
        return 'লাইভ চ্যাট';
      case 'whatsapp':
        return 'WhatsApp';
      case 'messenger':
        return 'Messenger';
      default:
        return 'চ্যাট';
    }
  };

  const freeThreshold = getEffectiveFreeDeliveryThreshold(deliverySettings);

  return (
    <div className="space-y-4">
      {/* Clean Plain White Header Card */}
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-gray-200">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#111827]">
                {t('কাস্টমার সাপোর্ট ইনবক্স', 'Customer Support Inbox')}
              </h2>
              {totalUnread > 0 && (
                <span className="bg-[#15803d] text-white text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums">
                  {totalUnread}টি অপঠিত
                </span>
              )}
              {waitingCount > 0 && (
                <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums">
                  {waitingCount}টি অপেক্ষমাণ
                </span>
              )}
            </div>
            <p className="text-xs text-gray-600">
              সব গ্রাহকের বার্তা আলাদাভাবে দেখুন, স্টাফ বরাদ্দ করুন, উত্তর দিন এবং সমাধান হলে বন্ধ করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Real Support Online/Offline Toggle */}
            <button
              type="button"
              disabled={togglingSetting === 'online'}
              onClick={() => void handleToggleOnline()}
              className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                supportOnline
                  ? 'bg-emerald-50 border-emerald-200 text-[#15803d]'
                  : 'bg-gray-50 border-gray-200 text-gray-700'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  supportOnline ? 'bg-[#15803d]' : 'bg-gray-400'
                }`}
              />
              <span>{supportOnline ? 'সাপোর্ট: অনলাইন' : 'সাপোর্ট: অফলাইন'}</span>
            </button>

            {/* Honest Automated First-Response Toggle */}
            <button
              type="button"
              disabled={togglingSetting === 'auto'}
              onClick={() => void handleToggleAutomated()}
              className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                liveChatSettings.enableAiSalesAgent
                  ? 'bg-white border-[#111827] text-[#111827]'
                  : 'bg-gray-50 border-gray-200 text-gray-600'
              }`}
              title="স্বয়ংক্রিয় প্রাথমিক উত্তর চালু থাকলে পণ্য ও ডেলিভারির সাধারণ প্রশ্নে উত্তর দেয়; অনিশ্চিত হলে মানব সাপোর্টে পাঠায়।"
            >
              <span>
                স্বয়ংক্রিয় উত্তর: {liveChatSettings.enableAiSalesAgent ? 'চালু' : 'বন্ধ'}
              </span>
            </button>
          </div>
        </div>
        {actionError && (
          <div className="mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}
      </div>

      {/* Main Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Conversations List */}
        <div
          className={`lg:col-span-4 bg-white rounded-xl border border-gray-200 p-3 space-y-3 flex flex-col h-[70dvh] lg:h-[640px] ${
            mobileView === 'thread' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Status & Channel Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] font-semibold scrollbar-none">
            {(
              [
                { key: 'all', label: `সব (${conversations.length})` },
                { key: 'waiting', label: `অপেক্ষমাণ (${waitingCount})` },
                { key: 'open', label: `খোলা (${openCount})` },
                { key: 'resolved', label: `বন্ধ (${resolvedCount})` },
                { key: 'livechat', label: 'লাইভ চ্যাট' },
                { key: 'whatsapp', label: 'WhatsApp' },
                { key: 'messenger', label: 'Messenger' },
              ] as const
            ).map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap cursor-pointer border transition-colors tabular-nums ${
                  filter === tab.key
                    ? 'bg-[#111827] border-[#111827] text-white'
                    : 'bg-[#faf9f7] border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="নাম, মোবাইল, অর্ডার আইডি বা মেসেজ খুঁজুন..."
              className="w-full bg-[#faf9f7] border border-gray-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#111827] focus:bg-white focus:border-[#15803d] focus:outline-none"
            />
          </div>

          {/* Thread Directory */}
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {filteredConversations.length === 0 ? (
              <div className="text-center py-12 text-gray-500 text-xs">
                {conversations.length === 0 ? 'এখনো কোনো কথোপকথন নেই' : 'কোনো বার্তা পাওয়া যায়নি'}
              </div>
            ) : (
              filteredConversations.map(conv => {
                const isSelected = activeConv?.id === conv.id;
                const isUnread = (conv.unreadCount || 0) > 0;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedConvId(conv.id);
                      setMobileView('thread');
                      if (conv.unreadCount > 0) {
                        void markConversationAsRead(conv.id);
                      }
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#15803d] bg-emerald-50/40'
                        : isUnread
                        ? 'border-emerald-200 bg-white hover:bg-[#faf9f7]'
                        : 'border-gray-200 bg-white hover:bg-[#faf9f7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`text-xs truncate flex items-center gap-1.5 ${
                          isUnread ? 'font-bold text-[#111827]' : 'font-semibold text-gray-800'
                        }`}
                      >
                        {isUnread && <span className="w-2 h-2 rounded-full bg-[#15803d] shrink-0" />}
                        <span className="truncate">{conv.customerName}</span>
                      </span>
                      <span className="text-[10px] text-gray-500 tabular-nums shrink-0">
                        {conv.lastMessageTime}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 font-medium">
                          {getChannelLabel(conv.channel)}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-medium ${
                            conv.status === 'waiting'
                              ? 'bg-amber-50 text-amber-800'
                              : conv.status === 'resolved'
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-emerald-50 text-[#15803d]'
                          }`}
                        >
                          {conv.status === 'waiting'
                            ? 'অপেক্ষমাণ'
                            : conv.status === 'resolved'
                            ? 'বন্ধ'
                            : 'খোলা'}
                        </span>
                      </div>
                      {isUnread && (
                        <span className="bg-[#15803d] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>

                    <p
                      className={`text-xs line-clamp-1 mt-1.5 ${
                        isUnread ? 'text-[#111827] font-medium' : 'text-gray-600'
                      }`}
                    >
                      {conv.lastMessage}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Thread & Reply Workspace */}
        <div
          className={`lg:col-span-8 bg-white rounded-xl border border-gray-200 flex flex-col h-[70dvh] lg:h-[640px] overflow-hidden ${
            mobileView === 'list' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {activeConv ? (
            <>
              {/* Thread Header */}
              <div className="p-3.5 border-b border-gray-200 bg-white space-y-2.5 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileView('list')}
                      className="lg:hidden p-2 rounded-lg border border-gray-200 text-[#111827] hover:bg-gray-50 cursor-pointer"
                      aria-label="Back to list"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="w-9 h-9 rounded-full bg-gray-100 border border-gray-200 text-[#111827] font-semibold text-sm flex items-center justify-center shrink-0">
                      {(activeConv.customerName || 'C').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm text-[#111827] truncate">
                        {activeConv.customerName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-gray-600">
                        {activeConv.customerPhone && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Phone className="w-3 h-3 text-gray-400" />
                            <span>{activeConv.customerPhone}</span>
                          </span>
                        )}
                        {activeConv.customerEmail && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                            <Mail className="w-3 h-3 text-gray-400 shrink-0" />
                            <span className="truncate">{activeConv.customerEmail}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {matchedOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowOrdersPanel(prev => !prev)}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-[#faf9f7] hover:bg-gray-100 text-[#111827] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer tabular-nums"
                      >
                        <Package className="w-3.5 h-3.5 text-[#15803d]" />
                        <span>অর্ডার ({matchedOrders.length})</span>
                      </button>
                    )}

                    {staffAccounts.length > 0 && (
                      <div className="flex items-center gap-1 bg-[#faf9f7] border border-gray-200 rounded-lg px-2 py-1 text-[11px]">
                        <UserCheck className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                        <select
                          value={activeConv.assignedStaffId || ''}
                          onChange={e => void handleAssignStaff(e.target.value)}
                          className="bg-transparent text-[#111827] font-medium focus:outline-none cursor-pointer"
                          aria-label="Assign staff"
                        >
                          <option value="">বরাদ্দ নেই</option>
                          {staffAccounts.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.role})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {activeConv.unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markConversationAsRead(activeConv.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-[#111827] text-[11px] font-medium cursor-pointer"
                      >
                        পঠিত করুন
                      </button>
                    )}

                    {activeConv.status !== 'resolved' ? (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange('resolved')}
                        className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#15803d] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>বন্ধ করুন</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange('open')}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-[#111827] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>পুনরায় চালু</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Collapsible Linked Orders Strip */}
                {showOrdersPanel && matchedOrders.length > 0 && (
                  <div className="pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matchedOrders.map(o => (
                      <div
                        key={o.id}
                        className="p-2 rounded-lg bg-[#faf9f7] border border-gray-200 text-[11px] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-[#111827] block">
                            #{o.id}
                          </span>
                          <span className="text-gray-500">{o.orderDate}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-semibold text-[#111827] tabular-nums block">
                            {formatPrice(o.totalAmount)}
                          </span>
                          <span className="text-[10px] text-[#15803d] font-medium">{o.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Messages Thread */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#faf9f7]">
                {activeConv.messages.map((msg, idx) => {
                  const senderKind = classifyMessageSender(msg);
                  const isCustomer = senderKind === 'customer';
                  const isStaff = senderKind === 'staff';
                  const isAuto = senderKind === 'automated';

                  return (
                    <div
                      key={msg.clientMessageId || msg.id || idx}
                      className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-1.5 text-[10px] text-gray-500 mb-0.5 px-1">
                        {isStaff && (
                          <span className="text-[#15803d] font-semibold inline-flex items-center gap-1">
                            <User className="w-3 h-3" />
                            <span>
                              {msg.senderName} (সাপোর্ট টিম{msg.senderRole ? ` • ${msg.senderRole}` : ''})
                            </span>
                          </span>
                        )}
                        {isAuto && (
                          <span className="text-gray-600 font-medium">
                            {msg.isHandoverNotice ? 'সাপোর্ট নোটিশ' : 'স্বয়ংক্রিয় উত্তর'}
                          </span>
                        )}
                        {isCustomer && (
                          <span className="font-semibold text-gray-700">
                            {msg.senderName || activeConv.customerName}
                          </span>
                        )}
                        <span>·</span>
                        <span className="tabular-nums">{msg.timestamp}</span>
                      </div>

                      <div
                        className={`max-w-[85%] sm:max-w-[72%] px-3.5 py-2.5 rounded-xl text-xs whitespace-pre-line leading-relaxed ${
                          isCustomer
                            ? 'bg-white text-[#111827] border border-gray-200 rounded-tl-sm'
                            : isStaff
                            ? 'bg-[#15803d] text-white rounded-tr-sm'
                            : msg.isHandoverNotice
                            ? 'bg-amber-50 text-amber-950 border border-amber-200 rounded-tr-sm'
                            : 'bg-gray-100 text-[#111827] border border-gray-200 rounded-tr-sm'
                        }`}
                      >
                        <p>{msg.text}</p>

                        {msg.attachmentUrl && (
                          <div className="mt-2">
                            <PrivateSupportImage
                              url={msg.attachmentUrl}
                              alt={msg.attachmentName || 'গ্রাহকের সংযুক্ত ছবি'}
                            />
                          </div>
                        )}

                        {msg.productId && msg.productName && (
                          <div
                            className={`mt-2 p-2 rounded-lg flex items-center gap-2 border ${
                              isStaff
                                ? 'bg-white/10 border-white/25 text-white'
                                : 'bg-[#faf9f7] border-gray-200 text-[#111827]'
                            }`}
                          >
                            {msg.productImage ? (
                              <img
                                src={msg.productImage}
                                alt={msg.productName}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 object-cover rounded shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded bg-gray-100 flex items-center justify-center shrink-0 text-gray-400">
                                <ShoppingBag className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <span className="font-semibold text-[11px] block truncate">
                                {msg.productName}
                              </span>
                              {msg.productPrice && (
                                <span className="font-bold text-xs tabular-nums">
                                  {formatPrice(msg.productPrice)}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Plain Replies */}
              <div className="px-3.5 py-2 border-t border-gray-200 bg-white flex items-center gap-1.5 overflow-x-auto text-[11px] scrollbar-none shrink-0">
                <span className="text-[10px] text-gray-500 font-medium shrink-0">দ্রুত উত্তর:</span>
                <button
                  type="button"
                  onClick={() => handleQuickInsert('জী, পণ্যটি বর্তমানে স্টকে আছে।')}
                  className="bg-[#faf9f7] hover:bg-gray-100 border border-gray-200 text-[#111827] px-2.5 py-1 rounded-md shrink-0 cursor-pointer"
                >
                  স্টকে আছে
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickInsert(
                      `ডেলিভারি সময় — চট্টগ্রাম শহরের ভিতরে: ২৪–৪৮ ঘণ্টা, চট্টগ্রামের বাইরে: ৩–৫ দিন।${
                        freeThreshold > 0
                          ? ` ৳${freeThreshold}+ অর্ডারে ডেলিভারি ফ্রি।`
                          : ''
                      }`
                    )
                  }
                  className="bg-[#faf9f7] hover:bg-gray-100 border border-gray-200 text-[#111827] px-2.5 py-1 rounded-md shrink-0 cursor-pointer"
                >
                  ডেলিভারি তথ্য
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickInsert(
                      'আমরা ক্যাশ অন ডেলিভারিতে পণ্য পাঠাই। পণ্য হাতে পেয়ে দেখে টাকা পরিশোধ করবেন।'
                    )
                  }
                  className="bg-[#faf9f7] hover:bg-gray-100 border border-gray-200 text-[#111827] px-2.5 py-1 rounded-md shrink-0 cursor-pointer"
                >
                  ক্যাশ অন ডেলিভারি
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickInsert('অনুগ্রহ করে আপনার অর্ডার আইডি এবং পছন্দের সাইজ/রঙ জানান।')
                  }
                  className="bg-[#faf9f7] hover:bg-gray-100 border border-gray-200 text-[#111827] px-2.5 py-1 rounded-md shrink-0 cursor-pointer"
                >
                  অর্ডার আইডি চান
                </button>
              </div>

              {replyError && (
                <div className="px-3.5 py-2 bg-rose-50 border-t border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2 shrink-0">
                  <span>{replyError.message}</span>
                  <button
                    type="button"
                    onClick={() => void dispatchReply(replyError.text, replyError.msgId)}
                    className="font-semibold text-[#15803d] hover:underline shrink-0 cursor-pointer"
                  >
                    পুনরায় পাঠান
                  </button>
                </div>
              )}

              {/* Staff Reply Composer */}
              <form
                onSubmit={handleSendReply}
                className="p-3 border-t border-gray-200 bg-white space-y-2 shrink-0"
              >
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                  <select
                    value={selectedProductAttachment}
                    onChange={e => setSelectedProductAttachment(e.target.value)}
                    className="bg-[#faf9f7] border border-gray-200 rounded-lg px-2.5 py-1 text-[11px] text-gray-700 cursor-pointer focus:border-[#15803d] tabular-nums"
                  >
                    <option value="">পণ্যের কার্ড যুক্ত করুন (ঐচ্ছিক)</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nameBn || p.name} - ৳{p.price}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <textarea
                    rows={2}
                    required
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void dispatchReply(replyText);
                      }
                    }}
                    placeholder="গ্রাহককে উত্তর লিখুন (Enter পাঠাতে, Shift+Enter নতুন লাইন)..."
                    className="flex-1 bg-[#faf9f7] border border-gray-200 rounded-lg p-2.5 text-xs text-[#111827] focus:bg-white focus:outline-none focus:border-[#15803d] resize-none leading-relaxed"
                  />
                  <button
                    type="submit"
                    disabled={isReplying || !replyText.trim()}
                    className="bg-[#15803d] hover:bg-[#166534] disabled:opacity-40 text-white font-semibold px-4 py-3 min-h-[40px] rounded-lg flex items-center gap-1.5 cursor-pointer self-end shrink-0"
                  >
                    {isReplying ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span className="text-xs">পাঠান</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-500 space-y-2">
              <div className="w-12 h-12 rounded-xl bg-[#faf9f7] border border-gray-200 flex items-center justify-center text-gray-400">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h4 className="font-semibold text-[#111827] text-sm">কোনো কথোপকথন নির্বাচন করা হয়নি</h4>
              <p className="text-xs text-gray-500 max-w-xs leading-relaxed">
                বামপাশের তালিকা থেকে যেকোনো গ্রাহকের বার্তা নির্বাচন করে উত্তর দিন।
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
