import {
  LiveChatSettings,
  Order,
  UnifiedConversation,
  UnifiedMessage,
} from '../types';
import { isValidBangladeshiMobile, normalizeBangladeshiPhone } from './cart';

export const ALLOWED_SUPPORT_ATTACHMENT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_SUPPORT_ATTACHMENT_EXTS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
]);

export const MAX_SUPPORT_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5MB

export interface AttachmentValidationResult {
  valid: boolean;
  errorBn?: string;
  errorEn?: string;
}

export function validateSupportAttachment(file: {
  name: string;
  type: string;
  size: number;
}): AttachmentValidationResult {
  const mime = String(file.type || '').toLowerCase().trim();
  const ext = String(file.name || '').split('.').pop()?.toLowerCase().trim() || '';

  if (!ALLOWED_SUPPORT_ATTACHMENT_MIMES.has(mime) || !ALLOWED_SUPPORT_ATTACHMENT_EXTS.has(ext)) {
    return {
      valid: false,
      errorBn: 'শুধুমাত্র JPG, PNG বা WebP ছবি পাঠানো যাবে।',
      errorEn: 'Only JPG, PNG, or WebP images are allowed.',
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      errorBn: 'খালি ফাইল আপলোড করা যাবে না।',
      errorEn: 'Cannot upload an empty file.',
    };
  }

  if (file.size > MAX_SUPPORT_ATTACHMENT_BYTES) {
    return {
      valid: false,
      errorBn: 'ছবির আকার সর্বোচ্চ ৫ মেগাবাইট হতে পারবে।',
      errorEn: 'Image size must be 5MB or smaller.',
    };
  }

  return { valid: true };
}

export type SupportSenderKind = 'customer' | 'staff' | 'automated';

export function classifyMessageSender(msg: Pick<UnifiedMessage, 'sender' | 'isAutomated'>): SupportSenderKind {
  if (msg.sender === 'customer') return 'customer';
  if (msg.sender === 'staff' && !msg.isAutomated) return 'staff';
  return 'automated';
}

export function isSupportOnline(settings?: Partial<LiveChatSettings> | null): boolean {
  if (!settings) return false;
  if (settings.enableLiveChat === false) return false;
  if (typeof settings.supportOnline === 'boolean') {
    return settings.supportOnline;
  }
  return true;
}

export function dedupeMessages(messages: UnifiedMessage[]): UnifiedMessage[] {
  const byKey = new Map<string, UnifiedMessage>();
  const order: string[] = [];

  for (const msg of messages) {
    if (!msg) continue;
    const key = msg.clientMessageId || msg.id;
    if (!key) continue;

    if (!byKey.has(key)) {
      byKey.set(key, msg);
      order.push(key);
    } else {
      const prev = byKey.get(key)!;
      // Prefer persisted ('sent') status and richer fields over optimistic 'sending' / 'failed'
      const preferNew =
        (prev.status === 'sending' && msg.status !== 'sending') ||
        (prev.status === 'failed' && msg.status === 'sent') ||
        (!prev.attachmentUrl && Boolean(msg.attachmentUrl)) ||
        (!prev.createdAt && Boolean(msg.createdAt));
      byKey.set(key, preferNew ? { ...prev, ...msg } : { ...msg, ...prev });
    }
  }

  return order.map(k => byKey.get(k)!);
}

function getConvTimestamp(conv: UnifiedConversation): number {
  if (!conv.updatedAt) return 0;
  const ms = Date.parse(conv.updatedAt);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Merges two conversation arrays safely:
 * - Never loses messages when an older snapshot arrives from settings/live_chat_conversations or localStorage.
 * - Deduplicates messages by clientMessageId / id.
 * - Keeps the newer updatedAt metadata (status, unreadCount, assignment, lastMessage).
 */
export function mergeConversationsSafely(
  primary: UnifiedConversation[],
  secondary: UnifiedConversation[]
): UnifiedConversation[] {
  const map = new Map<string, UnifiedConversation>();

  const upsert = (conv: UnifiedConversation) => {
    if (!conv?.id) return;
    const existing = map.get(conv.id);
    if (!existing) {
      map.set(conv.id, {
        ...conv,
        messages: dedupeMessages(Array.isArray(conv.messages) ? conv.messages : []),
      });
      return;
    }

    const existingTs = getConvTimestamp(existing);
    const incomingTs = getConvTimestamp(conv);
    const existingMsgCount = existing.messages?.length || 0;
    const incomingMsgCount = conv.messages?.length || 0;

    const incomingIsNewer =
      incomingTs > existingTs ||
      (incomingTs === existingTs && incomingMsgCount >= existingMsgCount);

    const newer = incomingIsNewer ? conv : existing;
    const older = incomingIsNewer ? existing : conv;

    const mergedMessages = dedupeMessages([
      ...(Array.isArray(older.messages) ? older.messages : []),
      ...(Array.isArray(newer.messages) ? newer.messages : []),
    ]);

    const lastMsg = mergedMessages[mergedMessages.length - 1];

    map.set(conv.id, {
      ...older,
      ...newer,
      customerUid: newer.customerUid || older.customerUid,
      assignedStaffId: newer.assignedStaffId ?? older.assignedStaffId,
      assignedStaffName: newer.assignedStaffName ?? older.assignedStaffName,
      unreadCount: newer.unreadCount,
      status: newer.status || older.status || 'open',
      messages: mergedMessages,
      lastMessage: newer.lastMessage || lastMsg?.text || older.lastMessage || '',
      lastMessageTime: newer.lastMessageTime || lastMsg?.timestamp || older.lastMessageTime || '',
      updatedAt: newer.updatedAt || older.updatedAt,
    });
  };

  for (const c of secondary || []) upsert(c);
  for (const c of primary || []) upsert(c);

  return Array.from(map.values()).sort((a, b) => getConvTimestamp(b) - getConvTimestamp(a));
}

/**
 * Strictly isolates a logged-in customer's own livechat conversation by customerUid.
 * Never falls back to display name or placeholder phone to avoid cross-customer collisions.
 */
export function getCustomerLiveChatConversation(
  conversations: UnifiedConversation[],
  user: { isLoggedIn?: boolean; uid?: string; phone?: string; email?: string }
): UnifiedConversation | undefined {
  if (!user.isLoggedIn || !user.uid) return undefined;
  return conversations.find(
    c => c.channel === 'livechat' && c.customerUid === user.uid
  );
}

/**
 * Matches orders strictly belonging to the customer of a conversation (for Admin Inbox display).
 */
export function findMatchingCustomerOrders(
  conv: UnifiedConversation | null | undefined,
  orders: Order[]
): Order[] {
  if (!conv || !Array.isArray(orders) || orders.length === 0) return [];
  const rawPhone = String(conv.customerPhone || '').trim();
  const normalizedPhone = normalizeBangladeshiPhone(rawPhone);
  const hasRealPhone = isValidBangladeshiMobile(normalizedPhone);

  return orders
    .filter(o => {
      if (o.isDeleted) return false;
      if (conv.customerUid && o.customerUid && o.customerUid === conv.customerUid) {
        return true;
      }
      if (hasRealPhone && o.phone && normalizeBangladeshiPhone(o.phone) === normalizedPhone) {
        return true;
      }
      return false;
    })
    .slice(0, 10);
}

export function createClientMessageId(prefix = 'cmsg'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now()}-${rand}`;
}
