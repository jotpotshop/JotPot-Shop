export type Language = 'bn' | 'en';

export type NeedTag =
  | 'gift'
  | 'office'
  | 'campus'
  | 'wedding'
  | 'travel'
  | 'party'
  | 'couple'
  | 'formal'
  | 'everyday';

export interface ProductImageMeta {
  productId: string;
  imageId: string;
  objectKey: string;
  imageUrl: string;
  thumbnailUrl?: string;
  thumbnailKey?: string;
  displayOrder: number;
  isPrimary: boolean;
  uploadedAt: string;
  contentType?: string;
  fileSize?: number;
  width?: number;
  height?: number;
  sourceHash?: string;
}

export interface Product {
  id: string;
  slug?: string;
  name: string;
  nameBn: string;
  category: string;
  categoryBn: string;
  subcategory: string;
  subcategoryBn: string;
  brand: string;
  sku: string;
  price: number;
  oldPrice?: number;
  discountPercent?: number;
  costPrice: number;
  stock: number;
  lowStockThreshold: number;
  variantStocks?: Record<string, number>;
  colors: string[];
  sizes: string[];
  images: string[];
  productImages?: ProductImageMeta[];
  videoUrl?: string;
  description: string;
  descriptionBn: string;
  specifications: Record<string, string>;
  warranty: string;
  warrantyBn: string;
  returnPolicy: string;
  returnPolicyBn: string;
  deliveryDays: string;
  deliveryDaysBn: string;
  tags: string[];
  rating: number;
  reviewsCount: number;
  isFlashSale?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  isTrending?: boolean;
  needTags: NeedTag[];
  reviews: ProductReview[];
  sellerName?: string;
  sellerRating?: number;
  isPublished?: boolean;
}

export interface ProductReview {
  id: string;
  userName: string;
  rating: number;
  date: string;
  comment: string;
  commentBn?: string;
  verifiedPurchase: boolean;
  userImage?: string;
  photoUrl?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
  /** Historical authoritative unit price snapshot saved on placed orders (never blindly trusted in live cart/checkout). */
  unitPrice?: number;
  /** Combo bundle metadata when this line item represents a Complete The Look / Bundle offer. */
  isBundle?: boolean;
  bundleId?: string;
  bundleTitle?: string;
  bundleTitleBn?: string;
  bundleProductIds?: string[];
  bundleRegularPrice?: number;
  /** Optional item-level status saved on order records when items ship or update individually. */
  itemStatus?: OrderStatus;
}

export interface BundleOffer {
  id: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  productIds: string[];
  regularPrice: number;
  bundlePrice: number;
  badge: string;
  isActive?: boolean;
}

export interface SavedAddress {
  id: string;
  customerUid?: string;
  label: 'Home' | 'Office' | 'Other';
  labelBn: string;
  name: string;
  phone: string;
  district: string;
  area: string;
  fullAddress: string;
  isDefault?: boolean;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'On Hold'
  | 'Cancelled'
  | 'Returned';

export interface OrderTimelineStep {
  status: OrderStatus;
  statusBn: string;
  date: string;
  completed: boolean;
  description: string;
  descriptionBn: string;
  actor?: string;
  actorRole?: string;
  actorUid?: string;
  isoTimestamp?: string;
  note?: string;
}

export type CourierPartner =
  | 'Steadfast'
  | 'RedX'
  | 'Pathao'
  | 'Paperfly'
  | 'Sundarban'
  | 'eCourier';

export interface CourierConsignmentInfo {
  courierName: CourierPartner;
  courierNameBn: string;
  consignmentId: string;
  trackingCode: string;
  trackingUrl: string;
  courierStatus:
    | 'Pending Pickup'
    | 'Handed to Courier'
    | 'In Transit'
    | 'Out for Delivery'
    | 'Delivered'
    | 'Returned'
    | 'Partially Delivered';
  weightKg: number;
  codAmount: number;
  shippingCharge: number;
  dispatchedDate: string;
  specialInstructions?: string;
  hubName?: string;
}

export interface OrderCallLog {
  id: string;
  timestamp: string;
  caller: string;
  callerRole: string;
  callOutcome: 'Confirmed' | 'Customer Unreachable' | 'Number Busy' | 'Requested Delay' | 'Customer Cancelled' | 'Wrong Info';
  notes: string;
}

export interface Order {
  id: string;
  customerUid?: string;
  customerName: string;
  phone: string;
  alternativePhone?: string;
  email?: string;
  address: {
    district: string;
    area: string;
    fullAddress: string;
  };
  items: CartItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: 'cod' | 'bkash' | 'nagad' | 'rocket';
  paymentStatus: 'Pending' | 'Paid';
  paymentDetails?: {
    senderNumber?: string;
    trxId?: string;
    amount?: number;
    accountType?: 'Merchant' | 'Personal';
  };
  orderDate: string;
  orderSource?: 'Website' | 'Facebook' | 'WhatsApp' | 'Phone Call';
  customerNote?: string;
  status: OrderStatus;
  holdReason?: string;
  cancelReason?: string;
  timeline: OrderTimelineStep[];
  trackingNumber: string;
  courier: string;
  courierInfo?: CourierConsignmentInfo;
  callLogs?: OrderCallLog[];
  confirmedBy?: string;
  confirmedAt?: string;
  adminNotes?: string;
  // Soft Delete & Archive (Super Admin only)
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
  deletedByUid?: string;
  deletedByEmail?: string;
  deleteReason?: string;
  /** Immutable snapshot of delivery settings applied when this order was placed. */
  deliverySnapshot?: {
    zone: 'chattogram' | 'outside';
    appliedFee: number;
    chattogramFeeConfigured: number;
    outsideChattogramFeeConfigured: number;
    freeDeliveryEnabled: boolean;
    freeDeliveryThresholdApplied: number;
    chattogramFreeDeliveryOfferApplied: boolean;
    qualifiesFreeDeliveryByThreshold: boolean;
    capturedAt: string;
  };
}

export interface PublicOrderTrackingItem {
  productId: string;
  name: string;
  nameBn: string;
  image: string;
  quantity: number;
  unitPrice: number;
  selectedColor?: string;
  selectedSize?: string;
  isBundle?: boolean;
  bundleTitle?: string;
  bundleTitleBn?: string;
  itemStatus?: OrderStatus;
}

export interface PublicOrderTrackingTimelineStep {
  status: OrderStatus;
  statusBn: string;
  date: string;
  completed: boolean;
  description: string;
  descriptionBn: string;
  isoTimestamp?: string;
  note?: string;
}

export interface PublicOrderTrackingRecord {
  orderId: string;
  orderDate: string;
  status: OrderStatus;
  timeline: PublicOrderTrackingTimelineStep[];
  items: PublicOrderTrackingItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: Order['paymentMethod'];
  paymentStatus: Order['paymentStatus'];
  deliveryArea: string;
  deliveryDistrict: string;
  courierInfo?: {
    courierName: string;
    consignmentId?: string;
    trackingCode?: string;
    trackingUrl?: string;
    courierStatus?: string;
    dispatchedDate?: string;
  };
  cancelReason?: string;
  holdReason?: string;
  updatedAt: string;
}

export interface OrderAuditLogEntry {
  id: string;
  orderId: string;
  customerName?: string;
  action: 'status_change' | 'soft_delete' | 'restore' | 'permanent_delete' | 'note_updated' | 'bulk_soft_delete';
  previousValue?: string;
  newValue?: string;
  reason?: string;
  actorName: string;
  actorRole: string;
  actorUid?: string;
  actorEmail?: string;
  timestamp: string;
}

export interface Coupon {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchase: number;
  maxDiscount?: number;
  startDate?: string;
  expiryDate: string;
  usageLimit?: number;
  perCustomerUsageLimit?: number;
  usageCount?: number;
  customerUsage?: Record<string, number>;
  applicableProductIds?: string[];
  applicableCategories?: string[];
  description: string;
  descriptionBn: string;
  active: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface UserNotification {
  id: string;
  title: string;
  titleBn: string;
  message: string;
  messageBn: string;
  time: string;
  type: 'order' | 'discount' | 'price_drop' | 'flash_sale';
  read: boolean;
  linkProductId?: string;
}

export interface Category {
  id: string;
  name: string;
  nameBn: string;
  icon: string;
  subcategories: string[];
  subcategoriesBn: string[];
  bannerImage: string;
}

// -------------------------------------------------------------
// SUPER ADMIN & ROLE-BASED ACCESS CONTROL (RBAC)
// -------------------------------------------------------------
export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'STAFF';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export'
  | 'manage';

export type SystemModule =
  | 'products'
  | 'orders'
  | 'categories'
  | 'coupons'
  | 'couriers'
  | 'customers'
  | 'homepage'
  | 'settings'
  | 'roles'
  | 'reports';

export type RolePermissionMatrix = Record<
  UserRole,
  Record<SystemModule, PermissionAction[]>
>;

export interface RegisteredCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  password?: string;
  isGoogleUser?: boolean;
  avatarUrl?: string;
  createdAt: string;
  cart?: CartItem[];
  addresses?: SavedAddress[];
  status?: 'active' | 'disabled';
}

export interface StaffAccount {
  id: string;
  name: string;
  email: string;
  password?: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  lastLogin: string;
}

// -------------------------------------------------------------
// BUSINESS CONFIGURATIONS (SUPER ADMIN CONTROL)
// -------------------------------------------------------------
export interface HeroBannerSlide {
  id: string | number;
  badgeBn: string;
  badgeEn: string;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  ctaBn: string;
  ctaEn: string;
  category?: string;
  need?: string;
  bgGradient?: string;
  image: string;
  imageStoragePath?: string;
  active?: boolean;
}

export interface WebsiteSettings {
  storeName: string;
  storeNameBn: string;
  tagline: string;
  taglineBn: string;
  taglineBn2?: string;
  taglineBn3?: string;
  domain: string;
  hotline: string;
  whatsappNumber: string;
  supportEmail: string;
  officeAddress: string;
  officeAddressBn: string;
  currencySymbol: string;
  logoUrl: string;
  mobileLogoUrl?: string;
  faviconUrl?: string;
  logoStoragePath?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DeliverySettings {
  insideDhakaFee: number;
  chattogramFee: number;
  outsideDhakaFee: number;
  outsideChattogramFee?: number;
  freeDeliveryThreshold: number;
  /** Explicit toggle for threshold-based free delivery (defaults to freeDeliveryThreshold > 0 for legacy docs). */
  freeDeliveryEnabled?: boolean;
  expressDeliveryFee: number;
  insideDhakaDays: string;
  chattogramDays: string;
  outsideDhakaDays: string;
  outsideChattogramDays?: string;
  // Special Delivery Offers
  chattogramFreeDeliveryOffer: boolean;
  chattogramOfferTextBn: string;
  dhakaFreeDeliveryOffer?: boolean;
}

export interface PaymentSettings {
  codEnabled: boolean;
  bkashEnabled: boolean;
  bkashNumber: string;
  bkashAccountType: 'Merchant' | 'Personal';
  bkashAccountName?: string;
  bkashInstructionsBn?: string;
  nagadEnabled: boolean;
  nagadNumber: string;
  nagadAccountType: 'Merchant' | 'Personal';
  nagadAccountName?: string;
  nagadInstructionsBn?: string;
  rocketEnabled: boolean;
  rocketNumber: string;
  rocketAccountType?: 'Merchant' | 'Personal';
  rocketAccountName?: string;
  rocketInstructionsBn?: string;
  taxPercent: number;
}

export interface CourierConfig {
  id: CourierPartner;
  name: string;
  nameBn: string;
  isActive: boolean;
  apiKey: string;
  secretKey: string;
  merchantId: string;
  webhookUrl: string;
  autoAssignInsideDhaka: boolean;
  autoAssignOutsideDhaka: boolean;
  baseChargeDhaka: number;
  baseChargeOutside: number;
  trackingUrlTemplate: string;
  isSandbox?: boolean;
  storeId?: string;
  clientId?: string;
  pickupAddress?: string;
  pickupPhone?: string;
  lastConnectedAt?: string;
  accountBalance?: number;
  connectionStatus?: 'connected' | 'disconnected' | 'testing' | 'untested';
}

export interface ReturnPolicySettings {
  allowedDays: number;
  allowRefund: boolean;
  allowExchange: boolean;
  customerCoversReturnFee: boolean;
  policyNotesBn: string;
  policyNotesEn: string;
}

export interface SeoSettings {
  metaTitle: string;
  metaTitleBn: string;
  metaDescription: string;
  metaDescriptionBn: string;
  metaKeywords: string;
  ogImageUrl: string;
}

export interface LiveChatSettings {
  enableFloatingButton: boolean;
  floatingButtonPosition?: 'bottom-right' | 'bottom-left';
  widgetCalloutTextBn: string;
  // Automated Support (previously named AI Sales Agent; kept backward-compatible)
  enableAiSalesAgent: boolean;
  aiSalesAgentName: string;
  // Explicit real-time online/offline availability controlled by Admin
  supportOnline?: boolean;
  // WhatsApp Channel
  enableDirectWhatsApp: boolean;
  whatsappNumber: string;
  whatsappMessageTemplate: string;
  // Facebook Messenger Channel
  enableMessenger: boolean;
  messengerPageUrlOrId: string;
  // Direct Call Hotline Channel
  enableDirectCall: boolean;
  callHotlineNumber: string;
  // Live Chat Drawer Channel
  enableLiveChat: boolean;
  agentName: string;
  agentStatusText: string;
  agentAvatarUrl: string;
  liveChatGreetingBn: string;
  liveChatGreetingEn: string;
  supportHours: string;
}

export type MessageChannel = 'livechat' | 'whatsapp' | 'messenger';

export interface AiSuggestedProduct {
  id: string;
  name: string;
  nameBn?: string;
  price: number;
  originalPrice?: number;
  image?: string;
  stock: number;
  category?: string;
  colors?: string[];
  sizes?: string[];
}

export interface AiProposedBagAction {
  productId: string;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
}

export type ChatMessageStatus = 'sending' | 'sent' | 'failed';

export interface UnifiedMessage {
  id: string;
  clientMessageId?: string;
  sender: 'customer' | 'staff' | 'ai';
  senderName: string;
  senderRole?: string;
  isAutomated?: boolean;
  text: string;
  timestamp: string;
  createdAt?: string;
  status?: ChatMessageStatus;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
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

export interface UnifiedConversation {
  id: string;
  customerUid?: string;
  channel: MessageChannel;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAvatar?: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  unreadCount: number;
  lastMessage: string;
  lastMessageTime: string;
  updatedAt?: string;
  closedAt?: string;
  closedBy?: string;
  messages: UnifiedMessage[];
  status: 'open' | 'resolved' | 'waiting';
}

export interface HomepageSectionConfig {
  showHeroBanner: boolean;
  showCategoryGrid: boolean;
  showFlashSale: boolean;
  showTrending: boolean;
  showNewArrivals: boolean;
  showBestSellers: boolean;
  showShopByBudget: boolean;
  showShopByNeed: boolean;
  showCompleteTheLook: boolean;
  showReviews: boolean;
  showTrustBadges: boolean;
}

export interface OrderSettings {
  autoConfirmOnlinePaid: boolean;
  minOrderValue: number;
  allowCustomerCancelWithinMinutes: number;
  enableSoundNotificationOnNewOrder: boolean;
}

export interface ReviewSettings {
  autoApproveNewReviews: boolean;
  allowImageUploadInReviews: boolean;
  minimumRatingToFeature: number;
}

// -------------------------------------------------------------
// SUPER ADMIN HELP CENTER & SUPPORT TYPES
// -------------------------------------------------------------
export type HelpCenterFaqCategory = 'delivery' | 'order' | 'payment' | 'return' | 'general';

export interface HelpCenterFaqItem {
  id: string;
  category: HelpCenterFaqCategory;
  categoryBn: string;
  question: string;
  questionBn: string;
  answer: string;
  answerBn: string;
  isPublished: boolean;
  order: number;
}

export interface HelpCenterArticle {
  id: string;
  title: string;
  titleBn: string;
  content: string;
  contentBn: string;
  category: 'delivery' | 'order' | 'return' | 'general';
  isPublished: boolean;
  order: number;
}

export interface ContactButtonChannelConfig {
  enabled: boolean;
  label: string;
  labelBn: string;
  order: number;
  value?: string; // Phone number or messenger URL
}

export interface HelpCenterContactButtonsConfig {
  whatsapp: ContactButtonChannelConfig & { number: string };
  messenger: ContactButtonChannelConfig & { urlOrId: string };
  liveChat: ContactButtonChannelConfig;
  directCall: ContactButtonChannelConfig & { phone: string };
}

export interface HelpCenterSettings {
  title: string;
  titleBn: string;
  subtitle: string;
  subtitleBn: string;
  welcomeMessage: string;
  welcomeMessageBn: string;
  supportEmail: string;
  supportPhone: string;
  businessHours: string;
  businessHoursBn: string;
  contactButtons: HelpCenterContactButtonsConfig;
  faqs: HelpCenterFaqItem[];
  supportArticles: HelpCenterArticle[];
  updatedAt?: string;
  updatedBy?: string;
}

// -------------------------------------------------------------
// SUPER ADMIN TRUST SECTION MANAGEMENT TYPES
// -------------------------------------------------------------
export interface TrustFeatureItem {
  id: string;
  icon: string;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
  order: number;
  isActive: boolean;
}

export interface TrustSectionSettings {
  isEnabled: boolean;
  tagBn: string;
  tagEn: string;
  headingBn: string;
  headingEn: string;
  subheadingBn: string;
  subheadingEn: string;
  bgColor: string; // Tailwind class or hex color (e.g. 'bg-white', '#ffffff')
  textColor: string; // e.g. 'text-gray-900'
  cardBgColor: string; // e.g. 'bg-gray-50/70'
  accentColor: string; // e.g. 'rose' | 'emerald' | 'blue' | 'indigo' | 'amber'
  features: TrustFeatureItem[];
  updatedAt?: string;
  updatedBy?: string;
}

// -------------------------------------------------------------
// CLOUDFLARE R2 MEDIA ASSET METADATA TYPES
// -------------------------------------------------------------
export type StorageFolder =
  | 'products'
  | 'categories'
  | 'branding'
  | 'banners'
  | 'support'
  | 'documents';

export interface MediaAssetRecord {
  fileId: string;
  fileName: string;
  objectKey: string;
  publicUrl: string;
  thumbnailKey?: string;
  thumbnailUrl?: string;
  contentType: string;
  fileSize: number;
  width?: number;
  height?: number;
  folder: StorageFolder;
  entityId: string;
  visibility: 'public' | 'private';
  storageBackend: 'cloudflare_r2';
  uploadedByUid?: string;
  uploadedByEmail?: string;
  createdAt: string;
}

