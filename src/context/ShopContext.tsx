import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  Product,
  CartItem,
  Order,
  OrderAuditLogEntry,
  Coupon,
  SavedAddress,
  UserNotification,
  Language,
  OrderStatus,
  OrderTimelineStep,
  UserRole,
  PermissionAction,
  SystemModule,
  RolePermissionMatrix,
  StaffAccount,
  WebsiteSettings,
  DeliverySettings,
  PaymentSettings,
  CourierConfig,
  CourierPartner,
  CourierConsignmentInfo,
  ReturnPolicySettings,
  SeoSettings,
  LiveChatSettings,
  HomepageSectionConfig,
  OrderSettings,
  ReviewSettings,
  OrderCallLog,
  Category,
  HeroBannerSlide,
  RegisteredCustomer,
  UnifiedConversation,
  UnifiedMessage,
  MessageChannel,
  BundleOffer,
  NeedTag,
  HelpCenterSettings,
  HelpCenterFaqItem,
  HelpCenterArticle,
  TrustSectionSettings,
} from '../types';
import { CATEGORIES } from '../data/mockData';
import { detectProductOccasions, generateSmartComboBundle } from '../data/occasionsData';
import {
  DEFAULT_WEBSITE_SETTINGS,
  DEFAULT_DELIVERY_SETTINGS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_COURIER_CONFIGS,
  DEFAULT_RETURN_POLICY,
  DEFAULT_SEO_SETTINGS,
  DEFAULT_LIVE_CHAT_SETTINGS,
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_ORDER_SETTINGS,
  DEFAULT_REVIEW_SETTINGS,
  DEFAULT_ROLE_PERMISSIONS,
  DEFAULT_HELP_CENTER_SETTINGS,
  DEFAULT_TRUST_SECTION_SETTINGS,
} from '../data/adminSettings';
import {
  testConnection,
  testFirebaseConnection,
  saveBrandingToFirestore,
  fetchBrandingFromFirestore,
  subscribeToBranding,
  saveCategoriesToFirestore,
  fetchCategoriesFromFirestore,
  saveHeroBannersToFirestore,
  fetchHeroBannersFromFirestore,
  subscribeToHeroBanners,
  saveCouriersToFirestore,
  fetchCouriersFromFirestore,
  subscribeToCouriers,
  savePaymentSettingsToFirestore,
  fetchPaymentSettingsFromFirestore,
  subscribeToPaymentSettings,
  saveDeliverySettingsToFirestore,
  fetchDeliverySettingsFromFirestore,
  subscribeToDeliverySettings,
  saveProductsToFirestore,
  saveSingleProductToFirestore,
  deleteSingleProductFromFirestore,
  fetchProductsFromFirestore,
  subscribeToProducts,
  cleanFirestorePayload,
  executeAtomicOrderCheckout,
  saveOrdersToFirestore,
  saveSingleOrderToFirestore,
  fetchOrdersFromFirestore,
  fetchOrdersCollectionFromFirestore,
  fetchCustomerOrdersFromFirestore,
  subscribeToOrders,
  subscribeToOrdersCollection,
  subscribeToCustomerOrders,
  saveBundlesToFirestore,
  fetchBundlesFromFirestore,
  saveCouponsToFirestore,
  fetchCouponsFromFirestore,
  subscribeToCoupons,
  validateCouponOnline,
  saveOrderAuditLogToFirestore,
  fetchOrderAuditLogsFromFirestore,
  deleteOrderDocPermanentlyFromFirestore,
  saveReturnPolicyToFirestore,
  fetchReturnPolicyFromFirestore,
  saveSeoSettingsToFirestore,
  fetchSeoSettingsFromFirestore,
  saveLiveChatSettingsToFirestore,
  fetchLiveChatSettingsFromFirestore,
  subscribeToLiveChatSettings,
  saveHomepageSectionsToFirestore,
  fetchHomepageSectionsFromFirestore,
  saveOrderSettingsToFirestore,
  fetchOrderSettingsFromFirestore,
  saveStaffAccountsToFirestore,
  fetchStaffAccountsFromFirestore,
  signInStaffWithFirebaseAuth,
  provisionStaffFirebaseAccount,
  syncStaffUidDocToFirestore,
  saveCustomersToFirestore,
  saveSingleCustomerToFirestore,
  fetchCustomerDocFromFirestore,
  fetchCustomersFromFirestore,
  fetchCustomersCollectionFromFirestore,
  subscribeToCustomers,
  subscribeToCustomersCollection,
  saveConversationsToFirestore,
  saveSingleConversationToFirestore,
  fetchConversationsFromFirestore,
  fetchConversationsCollectionFromFirestore,
  fetchCustomerConversationsFromFirestore,
  subscribeToConversations,
  subscribeToConversationsCollection,
  subscribeToCustomerConversations,
  fetchSettingDocSafe,
  ensureAdminFirebaseAuthSession,
  subscribeToFirebaseAuthState,
  registerCustomerWithFirebaseAuth,
  loginCustomerWithFirebaseAuth,
  resetCustomerPasswordFirebase,
  logoutFirebaseAuth,
  saveHelpCenterSettingsToFirestore,
  fetchHelpCenterSettingsFromFirestore,
  subscribeToHelpCenterSettings,
  saveTrustSectionSettingsToFirestore,
  fetchTrustSectionSettingsFromFirestore,
  subscribeToTrustSectionSettings,
  resizeDataUrl,
  stripPasswords,
  isCurrentUserStaffEmail,
  MASTER_SUPER_ADMIN_EMAIL,
  FirestoreWriteResult,
  FirebaseConnectionDiagnostic,
  FIREBASE_PROJECT_INFO,
  auth,
} from '../lib/firebase';
import { bookSteadfastConsignment } from '../services/courierService';
import { getAvailableStock } from '../utils/inventory';
import {
  normalizeVariant,
  isSameCartVariant,
  isBundleCartItem,
  resolveCartItemPricing,
  expandOrderItemsForStock,
  mergeCartItems,
  calculateDeliveryFee,
  getEffectiveFreeDeliveryThreshold,
  calculateCouponDiscount,
  CouponValidationItem,
  normalizeCouponCode,
  validateCoupon,
  generateSafeOrderId,
  inferDeliveryZone,
} from '../utils/cart';
import {
  createClientMessageId,
  dedupeMessages,
  mergeConversationsSafely,
} from '../utils/liveChat';

export const FREE_DELIVERY_THRESHOLD = 1500;
export const INSIDE_CITY_DELIVERY = 60;
export const OUTSIDE_CITY_DELIVERY = 120;

export interface UserState {
  isLoggedIn: boolean;
  name: string;
  phone: string;
  email: string;
  uid?: string;
}

interface ShopContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (bn: string, en: string) => string;
  formatPrice: (amount: number) => string;

  // Products
  products: Product[];
  productsLoaded: boolean;
  productsError: string | null;
  addProduct: (product: Product) => Promise<{ success: boolean; error?: string }>;
  updateProduct: (product: Product) => Promise<{ success: boolean; error?: string }>;
  deleteProduct: (productId: string) => Promise<{ success: boolean; error?: string }>;
  bulkDeleteProducts: (productIds: string[]) => Promise<{ success: boolean; error?: string }>;
  bulkUpdateProducts: (
    productIds: string[],
    updates: Partial<Product>,
    perProductUpdates?: Record<string, Partial<Product>>
  ) => Promise<{ success: boolean; error?: string }>;

  // Cart
  cart: CartItem[];
  buyNowItem: CartItem | null;
  startBuyNow: (product: Product, quantity?: number, color?: string, size?: string) => boolean;
  clearBuyNow: () => void;
  addToCart: (product: Product, quantity?: number, color?: string, size?: string) => boolean;
  removeFromCart: (productId: string, color?: string, size?: string, bundleId?: string) => void;
  updateCartQuantity: (productId: string, quantity: number, color?: string, size?: string, bundleId?: string) => void;
  clearCart: () => void;
  addBundleToCart: (productIds: string[], bundleDiscountPrice: number, bundleId?: string) => void;

  // Wishlist
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;

  // Compare
  comparisonList: string[];
  addToComparison: (productId: string) => boolean;
  removeFromComparison: (productId: string) => void;
  clearComparison: () => void;

  // Recently Viewed
  recentlyViewed: string[];
  addToRecentlyViewed: (productId: string) => void;

  // Coupons
  coupons: Coupon[];
  appliedCoupon: Coupon | null;
  applyCoupon: (
    code: string,
    options?: {
      subtotal?: number;
      items?: Array<CouponValidationItem & { isBundle?: boolean; bundleId?: string }>;
      customerKey?: string;
    }
  ) => Promise<{ success: boolean; message: string; discount?: number }>;
  removeCoupon: () => void;
  addCoupon: (coupon: Coupon) => Promise<FirestoreWriteResult>;
  updateCoupon: (coupon: Coupon) => Promise<FirestoreWriteResult>;
  deleteCoupon: (code: string) => Promise<FirestoreWriteResult>;

  // Address
  savedAddresses: SavedAddress[];
  addSavedAddress: (addr: SavedAddress) => void;
  deleteSavedAddress: (id: string) => void;

  // Orders
  orders: Order[];
  placeOrder: (orderData: {
    customerName: string;
    phone: string;
    alternativePhone?: string;
    district: string;
    area: string;
    fullAddress: string;
    customerNote?: string;
    paymentMethod: 'cod' | 'bkash' | 'nagad' | 'rocket';
    deliveryOption: 'inside' | 'outside' | 'chattogram';
    preferredCourier?: CourierPartner | 'Auto';
    courierInstructions?: string;
    orderSource?: 'Website' | 'Facebook' | 'WhatsApp' | 'Phone Call';
    paymentDetails?: {
      senderNumber?: string;
      trxId?: string;
      amount?: number;
      accountType?: 'Merchant' | 'Personal';
    };
    itemsOverride?: CartItem[];
    couponOverride?: Coupon | null;
    isBuyNow?: boolean;
    idempotencyOrderId?: string;
  }) => Promise<{ success: boolean; order?: Order; error?: string }>;
  updateOrderStatus: (orderId: string, status: OrderStatus, reason?: string) => Promise<FirestoreWriteResult>;
  updateOrderTrackingInfo: (
    orderId: string,
    info: {
      courierName?: string;
      consignmentId?: string;
      trackingCode?: string;
      trackingUrl?: string;
      courierStatus?: string;
      note?: string;
    }
  ) => Promise<FirestoreWriteResult>;
  updateOrderAdminNotes: (orderId: string, notes: string) => Promise<FirestoreWriteResult>;
  softDeleteOrders: (orderIds: string[], reason?: string) => Promise<FirestoreWriteResult>;
  restoreOrders: (orderIds: string[]) => Promise<FirestoreWriteResult>;
  permanentDeleteOrder: (orderId: string, reason?: string) => Promise<FirestoreWriteResult>;
  orderAuditLogs: OrderAuditLogEntry[];
  refreshOrderAuditLogs: () => Promise<void>;
  confirmOrder: (orderId: string, confirmedBy?: string) => Promise<FirestoreWriteResult>;
  cancelOrder: (orderId: string, reason: string) => Promise<FirestoreWriteResult>;
  holdOrder: (orderId: string, reason: string) => Promise<FirestoreWriteResult>;
  editOrder: (orderId: string, updatedFields: Partial<Order>) => Promise<FirestoreWriteResult>;
  addCallLog: (orderId: string, log: Omit<OrderCallLog, 'id' | 'timestamp'>) => Promise<FirestoreWriteResult>;
  sendToCourier: (
    orderId: string,
    courierName: CourierPartner,
    weightKg: number,
    specialInstructions?: string,
    overrides?: {
      recipient_name?: string;
      recipient_phone?: string;
      recipient_address?: string;
      cod_amount?: number;
    }
  ) => Promise<{
    success: boolean;
    consignmentId?: string;
    trackingCode?: string;
    trackingUrl?: string;
    error?: string;
    errorBn?: string;
  }>;
  updateCourierStatus: (orderId: string, courierStatus: any) => Promise<FirestoreWriteResult>;
  findOrderById: (orderId: string) => Order | undefined;

  // User & Customer Auth
  user: UserState;
  loginUser: (info: { name: string; phone: string; email: string; uid?: string }) => void;
  logoutUser: () => void;
  registeredCustomers: RegisteredCustomer[];
  registerCustomer: (info: { name: string; phone: string; email?: string; password: string }) => Promise<{ success: boolean; message: string }>;
  loginCustomerWithPassword: (identifier: string, password: string) => Promise<{ success: boolean; message: string }>;
  resetCustomerPassword: (phone: string, newPass?: string) => Promise<{ success: boolean; message: string }>;
  updateCustomerProfile: (updates: { name: string; phone: string; email?: string }) => Promise<FirestoreWriteResult>;
  updateCustomerStatus: (customerId: string, status: 'active' | 'disabled') => Promise<FirestoreWriteResult>;

  // Omnichannel Conversations & Support
  conversations: UnifiedConversation[];
  activeChatConversationId: string | null;
  setActiveChatConversationId: (id: string | null) => void;
  sendCustomerChatMessage: (
    text: string,
    channel?: MessageChannel,
    customerDetails?: {
      name?: string;
      phone?: string;
      email?: string;
      clientMessageId?: string;
      attachmentUrl?: string;
      attachmentName?: string;
      attachmentType?: string;
      skipAutomatedReply?: boolean;
    }
  ) => Promise<FirestoreWriteResult>;
  replyToConversation: (
    conversationId: string,
    replyText: string,
    staffName?: string,
    attachedProductId?: string,
    clientMessageId?: string
  ) => Promise<FirestoreWriteResult>;
  markConversationAsRead: (conversationId: string) => Promise<FirestoreWriteResult>;
  updateConversationStatus: (
    conversationId: string,
    status: 'open' | 'resolved' | 'waiting'
  ) => Promise<FirestoreWriteResult>;
  assignConversationStaff: (
    conversationId: string,
    staffId: string,
    staffName: string
  ) => Promise<FirestoreWriteResult>;
  requestHumanHandover: (
    channel?: MessageChannel,
    customReasonText?: string
  ) => Promise<FirestoreWriteResult>;
  toggleAiSalesAgent: (enabled?: boolean) => Promise<FirestoreWriteResult>;

  // Notifications & Toast
  notifications: UserNotification[];
  markNotificationRead: (id: string) => void;
  hasNewOrderAlert: boolean;
  dismissNewOrderAlert: () => void;
  shopToast: { message: string; type: 'success' | 'error' | 'warning' | 'info' } | null;
  setShopToast: (toast: { message: string; type: 'success' | 'error' | 'warning' | 'info' } | null) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;

  // Location
  selectedLocation: string;
  setSelectedLocation: (loc: string) => void;

  // Cart calculations
  cartItemCount: number;
  cartSubtotal: number;
  couponDiscount: number;
  cartCouponWarning: string | null;
  deliveryFee: number;
  cartTotal: number;
  freeDeliveryRemaining: number;

  // Modals & Navigation
  activeModal: string | null;
  setActiveModal: (modal: string | null) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (prod: Product | null) => void;
  selectedOrderForInvoice: Order | null;
  setSelectedOrderForInvoice: (order: Order | null) => void;
  orderForCall: Order | null;
  setOrderForCall: (order: Order | null) => void;
  orderForEdit: Order | null;
  setOrderForEdit: (order: Order | null) => void;
  orderForCourier: Order | null;
  setOrderForCourier: (order: Order | null) => void;
  orderForShippingLabel: Order | null;
  setOrderForShippingLabel: (order: Order | null) => void;
  trackingOrderId: string | null;
  setTrackingOrderId: (id: string | null) => void;

  // Filters
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: string | null;
  setSelectedCategory: (cat: string | null) => void;
  selectedNeed: string | null;
  setSelectedNeed: (need: string | null) => void;
  selectedMaxBudget: number | null;
  setSelectedMaxBudget: (budget: number | null) => void;
  sortBy: string;
  setSortBy: (sort: string) => void;

  // Super Admin & RBAC
  isAdminView: boolean;
  setIsAdminView: (val: boolean) => void;
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  staffAccounts: StaffAccount[];
  rolePermissions: RolePermissionMatrix;
  updateRolePermission: (role: UserRole, module: SystemModule, actions: PermissionAction[]) => void;
  hasPermission: (module: SystemModule, action: PermissionAction) => boolean;
  resetRolePermissionsToDefault: () => void;

  // Admin Authentication & Staff Management
  adminUser: StaffAccount | null;
  showAdminLoginModal: boolean;
  setShowAdminLoginModal: (show: boolean) => void;
  adminLogin: (identifier: string, password: string) => Promise<{ success: boolean; message: string }>;
  adminLogout: () => void;
  addStaffAccount: (account: Omit<StaffAccount, 'id' | 'lastLogin'>) => Promise<FirestoreWriteResult>;
  updateStaffAccount: (account: StaffAccount) => Promise<FirestoreWriteResult>;
  deleteStaffAccount: (id: string) => Promise<FirestoreWriteResult>;

  // Super Admin Business Settings
  websiteSettings: WebsiteSettings;
  updateWebsiteSettings: (settings: Partial<WebsiteSettings>) => Promise<FirestoreWriteResult>;
  deliverySettings: DeliverySettings;
  updateDeliverySettings: (settings: Partial<DeliverySettings>) => Promise<FirestoreWriteResult>;
  paymentSettings: PaymentSettings;
  updatePaymentSettings: (settings: Partial<PaymentSettings>) => Promise<FirestoreWriteResult>;
  courierConfigs: CourierConfig[];
  updateCourierConfig: (courierId: CourierPartner, config: Partial<CourierConfig>) => Promise<FirestoreWriteResult>;
  saveAllCourierConfigs: (configs: CourierConfig[]) => Promise<FirestoreWriteResult>;
  returnPolicySettings: ReturnPolicySettings;
  updateReturnPolicySettings: (settings: Partial<ReturnPolicySettings>) => Promise<FirestoreWriteResult>;
  seoSettings: SeoSettings;
  updateSeoSettings: (settings: Partial<SeoSettings>) => Promise<FirestoreWriteResult>;
  liveChatSettings: LiveChatSettings;
  updateLiveChatSettings: (settings: Partial<LiveChatSettings>) => Promise<FirestoreWriteResult>;
  homepageSections: HomepageSectionConfig;
  updateHomepageSections: (config: Partial<HomepageSectionConfig>) => Promise<FirestoreWriteResult>;
  orderSettings: OrderSettings;
  updateOrderSettings: (settings: Partial<OrderSettings>) => Promise<FirestoreWriteResult>;
  reviewSettings: ReviewSettings;
  updateReviewSettings: (settings: Partial<ReviewSettings>) => void;
  helpCenterSettings: HelpCenterSettings;
  updateHelpCenterSettings: (settings: Partial<HelpCenterSettings>) => Promise<{ success: boolean; message: string }>;
  trustSectionSettings: TrustSectionSettings;
  updateTrustSectionSettings: (settings: Partial<TrustSectionSettings>) => Promise<{ success: boolean; message: string }>;

  // Categories Management (Add, Edit, Delete, Custom Icon)
  categories: Category[];
  addCategory: (category: Category) => Promise<FirestoreWriteResult>;
  updateCategory: (category: Category) => Promise<FirestoreWriteResult>;
  deleteCategory: (categoryId: string) => Promise<FirestoreWriteResult>;

  // Homepage Hero Banners Management
  heroBanners: HeroBannerSlide[];
  addHeroBanner: (banner: HeroBannerSlide) => Promise<FirestoreWriteResult>;
  updateHeroBanner: (banner: HeroBannerSlide) => Promise<FirestoreWriteResult>;
  deleteHeroBanner: (bannerId: string | number) => Promise<FirestoreWriteResult>;

  // Complete The Look (Combo Bundles)
  bundles: BundleOffer[];
  activeBundleId: string | null;
  addBundle: (bundle: BundleOffer) => Promise<FirestoreWriteResult>;
  updateBundle: (bundle: BundleOffer) => Promise<FirestoreWriteResult>;
  deleteBundle: (bundleId: string) => Promise<FirestoreWriteResult>;
  setActiveBundleId: (id: string | null) => void;
  autoGenerateBundle: () => BundleOffer | null;

  // Occasions & Need Collections ("আপনার কী প্রয়োজন?")
  autoAssignNeedTags: (product: Product) => NeedTag[];
  updateProductNeedTags: (productId: string, needTags: NeedTag[]) => Promise<FirestoreWriteResult>;
  autoTagAllProducts: () => number;

  // Firebase backend integration
  firebaseStatus: FirebaseConnectionDiagnostic | null;
  isFirebaseConnected: boolean;
  refreshFirebaseConnection: () => Promise<FirebaseConnectionDiagnostic>;
  saveBrandingToRemote: (settings: Partial<WebsiteSettings>) => Promise<boolean>;
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

export const getCustomerCartStorageKey = (phoneOrEmail?: string): string => {
  if (!phoneOrEmail || !phoneOrEmail.trim()) return 'jps_cart_guest';
  const clean = phoneOrEmail.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
  return `jps_cart_cust_${clean}`;
};

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('jps_lang');
      return saved === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('jps_products');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return [];
  });
  const [productsLoaded, setProductsLoaded] = useState<boolean>(false);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const savedUserStr = localStorage.getItem('jps_user');
      let customerId = '';
      if (savedUserStr) {
        const parsed = JSON.parse(savedUserStr);
        if (parsed?.isLoggedIn && (parsed.phone || parsed.email)) {
          customerId = parsed.phone || parsed.email;
        }
      }
      const cartKey = getCustomerCartStorageKey(customerId);
      const savedCart = localStorage.getItem(cartKey);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) return parsed;
      }
      // Clean up legacy unsandboxed key so old items don't leak to other customers
      localStorage.removeItem('jps_cart');
      return [];
    } catch {
      return [];
    }
  });
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);
  const inFlightCheckoutRef = useRef<boolean>(false);
  const cartSyncTimerRef = useRef<number | null>(null);

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('jps_wishlist');
      return saved ? JSON.parse(saved) : ['jps-prod-101', 'jps-prod-102'];
    } catch {
      return ['jps-prod-101', 'jps-prod-102'];
    }
  });

  const [comparisonList, setComparisonList] = useState<string[]>([]);

  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('jps_recent');
      return saved ? JSON.parse(saved) : ['jps-prod-101', 'jps-prod-104', 'jps-prod-106'];
    } catch {
      return ['jps-prod-101', 'jps-prod-104', 'jps-prod-106'];
    }
  });

  // Coupons stay EMPTY for public visitors so secret codes are never exposed client-side
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const couponRestoredRef = useRef(false);
  const [orderAuditLogs, setOrderAuditLogs] = useState<OrderAuditLogEntry[]>([]);

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => {
    try {
      const saved = localStorage.getItem('jps_addresses');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem('jps_orders');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {}
    return [];
  });

  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [hasNewOrderAlert, setHasNewOrderAlert] = useState<boolean>(false);
  const [shopToast, setShopToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' | 'info' } | null>(null);

  useEffect(() => {
    if (shopToast) {
      const timer = setTimeout(() => setShopToast(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [shopToast]);

  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setShopToast({ message, type });
  };

  const [selectedLocation, setSelectedLocation] = useState<string>('Chattogram (চট্টগ্রাম)');

  const [user, setUser] = useState<UserState>(() => {
    try {
      const saved = localStorage.getItem('jps_user');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {}
    return { isLoggedIn: false, name: '', phone: '', email: '' };
  });

  const [registeredCustomers, setRegisteredCustomers] = useState<RegisteredCustomer[]>(() => {
    try {
      const saved = localStorage.getItem('jps_registered_customers');
      if (saved) {
        const parsed: RegisteredCustomer[] = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const [conversations, setConversations] = useState<UnifiedConversation[]>(() => {
    try {
      const saved = localStorage.getItem('jps_unified_conversations');
      if (saved) {
        const parsed: UnifiedConversation[] = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const [activeChatConversationId, setActiveChatConversationId] = useState<string | null>(null);
  const conversationsRef = useRef<UnifiedConversation[]>(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // Admin and Role state
  const [isAdminView, setIsAdminView] = useState<boolean>(false);
  const [adminUser, setAdminUser] = useState<StaffAccount | null>(() => {
    try {
      const saved = localStorage.getItem('jps_active_admin');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    try {
      const saved = localStorage.getItem('jps_active_admin');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.role) return parsed.role;
      }
    } catch {}
    return 'SUPER_ADMIN';
  });
  const [staffAccounts, setStaffAccounts] = useState<StaffAccount[]>(() => {
    const saved = localStorage.getItem('jps_staff_accounts');
    if (saved) {
      try {
        const parsed: StaffAccount[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return stripPasswords(parsed);
        }
      } catch {}
    }
    return [];
  });
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);
  const [rolePermissions, setRolePermissions] = useState<RolePermissionMatrix>(() => {
    try {
      const saved = localStorage.getItem('jps_role_permissions');
      if (saved) {
        const parsed = JSON.parse(saved);
        // If legacy stored matrix gave Manager coupon access or Staff order edit access, reset to strict defaults
        if (
          parsed?.MANAGER?.coupons?.length > 0 ||
          parsed?.MANAGER?.products?.includes('create') ||
          parsed?.STAFF?.orders?.includes('edit')
        ) {
          localStorage.setItem('jps_role_permissions', JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
          return DEFAULT_ROLE_PERMISSIONS;
        }
        return parsed;
      }
      return DEFAULT_ROLE_PERMISSIONS;
    } catch {
      return DEFAULT_ROLE_PERMISSIONS;
    }
  });

  // Business Configurations
  const [websiteSettings, setWebsiteSettings] = useState<WebsiteSettings>(() => {
    try {
      const saved = localStorage.getItem('jps_website_settings');
      return saved ? { ...DEFAULT_WEBSITE_SETTINGS, ...JSON.parse(saved) } : DEFAULT_WEBSITE_SETTINGS;
    } catch {
      return DEFAULT_WEBSITE_SETTINGS;
    }
  });

  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings>(() => {
    try {
      const saved = localStorage.getItem('jps_delivery_settings');
      return saved ? { ...DEFAULT_DELIVERY_SETTINGS, ...JSON.parse(saved) } : DEFAULT_DELIVERY_SETTINGS;
    } catch {
      return DEFAULT_DELIVERY_SETTINGS;
    }
  });

  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(() => {
    try {
      const saved = localStorage.getItem('jps_payment_settings');
      return saved ? { ...DEFAULT_PAYMENT_SETTINGS, ...JSON.parse(saved), rocketEnabled: false } : { ...DEFAULT_PAYMENT_SETTINGS, rocketEnabled: false };
    } catch {
      return { ...DEFAULT_PAYMENT_SETTINGS, rocketEnabled: false };
    }
  });

  const [courierConfigs, setCourierConfigs] = useState<CourierConfig[]>(() => {
    try {
      const saved = localStorage.getItem('jps_courier_configs');
      if (saved) {
        const parsed: CourierConfig[] = JSON.parse(saved);
        return DEFAULT_COURIER_CONFIGS.map(def => {
          const match = parsed.find(p => p.id === def.id);
          if (!match) return def;
          // Filter out legacy demo keys
          const isDemoKey =
            match.apiKey === 'stf_live_api_jotpot_89312b9' ||
            match.apiKey === 'rdx_prod_key_jps_38192a' ||
            match.apiKey === 'pth_client_id_jotpot' ||
            match.apiKey === 'ppf_api_jotpot_392' ||
            match.apiKey === 'scs_token_jps_5510' ||
            match.apiKey === 'eco_api_key_jotpot_21';
          if (isDemoKey) {
            return {
              ...def,
              apiKey: '',
              secretKey: '',
              merchantId: '',
              connectionStatus: 'disconnected',
              isActive: false,
              accountBalance: 0,
            };
          }
          return { ...def, ...match };
        });
      }
      return DEFAULT_COURIER_CONFIGS;
    } catch {
      return DEFAULT_COURIER_CONFIGS;
    }
  });

  const [returnPolicySettings, setReturnPolicySettings] = useState<ReturnPolicySettings>(() => {
    try {
      const saved = localStorage.getItem('jps_return_policy_settings');
      return saved ? { ...DEFAULT_RETURN_POLICY, ...JSON.parse(saved) } : DEFAULT_RETURN_POLICY;
    } catch {
      return DEFAULT_RETURN_POLICY;
    }
  });
  const [seoSettings, setSeoSettings] = useState<SeoSettings>(() => {
    try {
      const saved = localStorage.getItem('jps_seo_settings');
      return saved ? { ...DEFAULT_SEO_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SEO_SETTINGS;
    } catch {
      return DEFAULT_SEO_SETTINGS;
    }
  });
  const [liveChatSettings, setLiveChatSettings] = useState<LiveChatSettings>(() => {
    try {
      const saved = localStorage.getItem('jps_live_chat_settings');
      return saved ? { ...DEFAULT_LIVE_CHAT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_LIVE_CHAT_SETTINGS;
    } catch {
      return DEFAULT_LIVE_CHAT_SETTINGS;
    }
  });
  const [homepageSections, setHomepageSections] = useState<HomepageSectionConfig>(() => {
    try {
      const saved = localStorage.getItem('jps_homepage_sections');
      return saved ? { ...DEFAULT_HOMEPAGE_SECTIONS, ...JSON.parse(saved) } : DEFAULT_HOMEPAGE_SECTIONS;
    } catch {
      return DEFAULT_HOMEPAGE_SECTIONS;
    }
  });
  const [orderSettings, setOrderSettings] = useState<OrderSettings>(() => {
    try {
      const saved = localStorage.getItem('jps_order_settings');
      return saved ? { ...DEFAULT_ORDER_SETTINGS, ...JSON.parse(saved) } : DEFAULT_ORDER_SETTINGS;
    } catch {
      return DEFAULT_ORDER_SETTINGS;
    }
  });
  const [reviewSettings, setReviewSettings] = useState<ReviewSettings>(() => {
    try {
      const saved = localStorage.getItem('jps_review_settings');
      return saved ? { ...DEFAULT_REVIEW_SETTINGS, ...JSON.parse(saved) } : DEFAULT_REVIEW_SETTINGS;
    } catch {
      return DEFAULT_REVIEW_SETTINGS;
    }
  });
  const [helpCenterSettings, setHelpCenterSettings] = useState<HelpCenterSettings>(() => {
    try {
      const saved = localStorage.getItem('jps_help_center_settings');
      return saved ? { ...DEFAULT_HELP_CENTER_SETTINGS, ...JSON.parse(saved) } : DEFAULT_HELP_CENTER_SETTINGS;
    } catch {
      return DEFAULT_HELP_CENTER_SETTINGS;
    }
  });
  const [trustSectionSettings, setTrustSectionSettings] = useState<TrustSectionSettings>(() => {
    try {
      const saved = localStorage.getItem('jps_trust_section_settings');
      return saved ? { ...DEFAULT_TRUST_SECTION_SETTINGS, ...JSON.parse(saved) } : DEFAULT_TRUST_SECTION_SETTINGS;
    } catch {
      return DEFAULT_TRUST_SECTION_SETTINGS;
    }
  });

  // Dynamic Categories Management with local & Firebase persistence
  const [categories, setCategories] = useState<Category[]>(() => {
    try {
      const saved = localStorage.getItem('jps_categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return CATEGORIES;
  });

  // Dynamic Hero Banners Management with local & Firebase persistence
  const [heroBanners, setHeroBanners] = useState<HeroBannerSlide[]>(() => {
    try {
      const saved = localStorage.getItem('jps_hero_banners');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });

  // Dynamic Complete The Look (Combo Bundles) synced from Firestore
  const [bundles, setBundles] = useState<BundleOffer[]>(() => {
    try {
      const saved = localStorage.getItem('jps_bundles');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });

  const [activeBundleId, setActiveBundleIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem('jps_active_bundle') || null;
    } catch {
      return null;
    }
  });

  // Firebase connection & status
  const [firebaseStatus, setFirebaseStatus] = useState<FirebaseConnectionDiagnostic | null>(null);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(false);

  const refreshFirebaseConnection = async (): Promise<FirebaseConnectionDiagnostic> => {
    try {
      const diagnostic = await testFirebaseConnection();
      setFirebaseStatus(diagnostic);
      setIsFirebaseConnected(diagnostic.connected);
      return diagnostic;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      const fallbackDiag: FirebaseConnectionDiagnostic = {
        connected: false,
        timestamp: new Date().toISOString(),
        projectId: FIREBASE_PROJECT_INFO.projectId,
        databaseId: FIREBASE_PROJECT_INFO.databaseId,
        storageBucket: FIREBASE_PROJECT_INFO.storageBucket,
        authDomain: FIREBASE_PROJECT_INFO.authDomain,
        appInitialized: false,
        authStatus: 'Disconnected / Error',
        firestoreStatus: 'Connection Failed',
        storageStatus: 'Cloudflare R2 (jotpotshop)',
        lastReadTime: 'N/A',
        lastWriteTime: 'N/A',
        lastErrorMessage: errorMsg,
        message: 'Firebase connection failed',
        error: errorMsg,
      };
      setFirebaseStatus(fallbackDiag);
      setIsFirebaseConnected(false);
      return fallbackDiag;
    }
  };

  useEffect(() => {
    // Test Firebase connectivity on startup
    testConnection().catch(() => {});
    refreshFirebaseConnection();

    // Real orders and conversations are synced directly from Firestore.

    // Clean up oversized local logo data URL if any exists
    const localSaved = localStorage.getItem('jps_website_settings');
    if (localSaved) {
      try {
        const parsed = JSON.parse(localSaved);
        if (parsed.logoUrl?.startsWith('data:') && parsed.logoUrl.length > 50000) {
          resizeDataUrl(parsed.logoUrl, 320, 0.7).then(compactUrl => {
            const sanitized = { ...parsed, logoUrl: compactUrl };
            setWebsiteSettings(prev => ({ ...prev, logoUrl: compactUrl }));
            localStorage.setItem('jps_website_settings', JSON.stringify(sanitized));
          });
        }
      } catch {}
    }

    // 1. PUBLIC NON-PII STOREFRONT READS & REAL-TIME LISTENERS
    fetchBrandingFromFirestore()
      .then(remoteSettings => {
        if (remoteSettings && (remoteSettings.logoUrl || remoteSettings.storeName)) {
          setWebsiteSettings(prev => ({ ...prev, ...remoteSettings }));
        }
      })
      .catch(err => console.warn('Initial branding fetch:', err));

    const unsubscribe = subscribeToBranding(remoteBranding => {
      if (remoteBranding && Object.keys(remoteBranding).length > 0) {
        setWebsiteSettings(prev => ({ ...prev, ...remoteBranding }));
      }
    });

    fetchCategoriesFromFirestore()
      .then(remoteCats => {
        if (remoteCats && remoteCats.length > 0) {
          setCategories(remoteCats);
          localStorage.setItem('jps_categories', JSON.stringify(remoteCats));
        }
      })
      .catch(err => console.warn('Initial categories fetch:', err));

    fetchHeroBannersFromFirestore()
      .then(remoteBanners => {
        if (remoteBanners && remoteBanners.length > 0) {
          setHeroBanners(remoteBanners);
          localStorage.setItem('jps_hero_banners', JSON.stringify(remoteBanners));
        }
      })
      .catch(err => console.warn('Initial hero banners fetch:', err));

    const unsubHeroBanners = subscribeToHeroBanners(remoteBanners => {
      if (remoteBanners && remoteBanners.length > 0) {
        setHeroBanners(remoteBanners);
        localStorage.setItem('jps_hero_banners', JSON.stringify(remoteBanners));
      }
    });

    fetchPaymentSettingsFromFirestore()
      .then(remotePayment => {
        if (remotePayment && (remotePayment.bkashNumber || remotePayment.nagadNumber)) {
          setPaymentSettings(prev => ({ ...prev, ...remotePayment, rocketEnabled: false }));
          localStorage.setItem(
            'jps_payment_settings',
            JSON.stringify({ ...remotePayment, rocketEnabled: false })
          );
        }
      })
      .catch(err => console.warn('Initial payment settings fetch:', err));

    const unsubPayment = subscribeToPaymentSettings(remotePayment => {
      if (remotePayment) {
        setPaymentSettings(prev => ({ ...prev, ...remotePayment, rocketEnabled: false }));
      }
    });

    fetchDeliverySettingsFromFirestore()
      .then(remoteDelivery => {
        if (
          remoteDelivery &&
          (remoteDelivery.chattogramFee !== undefined ||
            remoteDelivery.outsideChattogramFee !== undefined ||
            remoteDelivery.outsideDhakaFee !== undefined ||
            remoteDelivery.insideDhakaFee !== undefined)
        ) {
          setDeliverySettings(prev => ({ ...prev, ...remoteDelivery }));
          localStorage.setItem('jps_delivery_settings', JSON.stringify(remoteDelivery));
        }
      })
      .catch(err => console.warn('Initial delivery settings fetch:', err));

    const unsubDelivery = subscribeToDeliverySettings(remoteDelivery => {
      if (remoteDelivery) {
        setDeliverySettings(prev => {
          const merged = { ...prev, ...remoteDelivery };
          try {
            localStorage.setItem('jps_delivery_settings', JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });

    fetchProductsFromFirestore()
      .then(remoteProds => {
        if (remoteProds && remoteProds.length > 0) {
          setProducts(remoteProds);
          localStorage.setItem('jps_products', JSON.stringify(remoteProds));
        }
        setProductsError(null);
        setProductsLoaded(true);
      })
      .catch(err => {
        console.warn('Initial products fetch:', err);
        setProductsError(err?.message || 'পণ্য লোড করতে সমস্যা হয়েছে।');
        setProductsLoaded(true);
      });

    const unsubProducts = subscribeToProducts(remoteProds => {
      if (remoteProds && remoteProds.length > 0) {
        setProducts(remoteProds);
        setProductsLoaded(true);
        setProductsError(null);
      }
    });

    fetchBundlesFromFirestore()
      .then(remoteBundles => {
        if (remoteBundles && remoteBundles.length > 0) {
          setBundles(remoteBundles);
          localStorage.setItem('jps_bundles', JSON.stringify(remoteBundles));
        }
      })
      .catch(err => console.warn('Initial bundles fetch:', err));

    // Coupons are private (staff-only) and loaded exclusively inside the auth-gated staff effect below.

    fetchReturnPolicyFromFirestore()
      .then(remotePolicy => {
        if (remotePolicy) {
          setReturnPolicySettings(prev => ({ ...prev, ...remotePolicy }));
          localStorage.setItem('jps_return_policy_settings', JSON.stringify(remotePolicy));
        }
      })
      .catch(() => {});

    fetchSeoSettingsFromFirestore()
      .then(remoteSeo => {
        if (remoteSeo) {
          setSeoSettings(prev => ({ ...prev, ...remoteSeo }));
          localStorage.setItem('jps_seo_settings', JSON.stringify(remoteSeo));
        }
      })
      .catch(() => {});

    fetchLiveChatSettingsFromFirestore()
      .then(remoteChat => {
        if (remoteChat) {
          setLiveChatSettings(prev => ({ ...prev, ...remoteChat }));
          localStorage.setItem('jps_live_chat_settings', JSON.stringify(remoteChat));
        }
      })
      .catch(() => {});

    const unsubLiveChatSettings = subscribeToLiveChatSettings(remoteChat => {
      if (remoteChat) {
        setLiveChatSettings(prev => ({ ...prev, ...remoteChat }));
        localStorage.setItem('jps_live_chat_settings', JSON.stringify(remoteChat));
      }
    });

    fetchHomepageSectionsFromFirestore()
      .then(remoteHome => {
        if (remoteHome) {
          setHomepageSections(prev => ({ ...prev, ...remoteHome }));
          localStorage.setItem('jps_homepage_sections', JSON.stringify(remoteHome));
        }
      })
      .catch(() => {});

    fetchOrderSettingsFromFirestore()
      .then(remoteOrderRules => {
        if (remoteOrderRules) {
          setOrderSettings(prev => ({ ...prev, ...remoteOrderRules }));
          localStorage.setItem('jps_order_settings', JSON.stringify(remoteOrderRules));
        }
      })
      .catch(() => {});

    fetchHelpCenterSettingsFromFirestore()
      .then(remoteHelpCenter => {
        if (remoteHelpCenter) {
          setHelpCenterSettings(remoteHelpCenter);
          localStorage.setItem('jps_help_center_settings', JSON.stringify(remoteHelpCenter));
        }
      })
      .catch(err => console.warn('Initial Help Center fetch:', err));

    const unsubHelpCenter = subscribeToHelpCenterSettings(remoteHelpCenter => {
      if (remoteHelpCenter) {
        setHelpCenterSettings(remoteHelpCenter);
      }
    });

    fetchTrustSectionSettingsFromFirestore()
      .then(remoteTrust => {
        if (remoteTrust) {
          setTrustSectionSettings(remoteTrust);
          localStorage.setItem('jps_trust_section_settings', JSON.stringify(remoteTrust));
        }
      })
      .catch(err => console.warn('Initial Trust Section fetch:', err));

    const unsubTrustSection = subscribeToTrustSectionSettings(remoteTrust => {
      if (remoteTrust) {
        setTrustSectionSettings(remoteTrust);
      }
    });

    return () => {
      unsubscribe();
      unsubHeroBanners();
      unsubPayment();
      unsubDelivery();
      unsubProducts();
      unsubLiveChatSettings();
      unsubHelpCenter();
      unsubTrustSection();
    };
  }, []);

  // 2. AUTHENTICATION-GATED PII SUBSCRIPTIONS & SEEDING (Zero unauthorized reads!)
  useEffect(() => {
    const cleanUnsubs: Array<() => void> = [];
    let isCancelled = false;

    const mergeOrders = (a: Order[], b: Order[]) => {
      const map = new Map<string, Order>();
      [...b, ...a].forEach(o => {
        if (o?.id) {
          map.set(o.id, o);
        }
      });
      return Array.from(map.values());
    };

    const mergeCustomers = (a: RegisteredCustomer[], b: RegisteredCustomer[]) => {
      const map = new Map<string, RegisteredCustomer>();
      [...b, ...a].forEach(c => {
        if (c?.id) {
          map.set(c.id, stripPasswords(c));
        }
      });
      return Array.from(map.values());
    };

    const mergeConversations = (a: UnifiedConversation[], b: UnifiedConversation[]) =>
      mergeConversationsSafely(a, b);

    const setupStaffSubscriptions = async () => {
      if (!adminUser) return;
      await ensureAdminFirebaseAuthSession(adminUser.email).catch(() => {});
      if (isCancelled) return;

      // Seed missing public config docs ONLY when verified admin logs in and document truly doesn't exist
      fetchSettingDocSafe('products_catalog').then(res => {
        if (!res.exists && !res.error && products.length > 0) {
          saveProductsToFirestore(products, adminUser.email).catch(() => {});
        }
      }).catch(() => {});

      fetchSettingDocSafe('couriers').then(res => {
        if (!res.exists && !res.error) {
          saveCouriersToFirestore(DEFAULT_COURIER_CONFIGS, adminUser.email).catch(() => {});
        }
      }).catch(() => {});

      // Fetch Staff Accounts (with .catch!)
      fetchStaffAccountsFromFirestore()
        .then(remoteStaff => {
          if (remoteStaff && remoteStaff.length > 0) {
            const finalStaff = stripPasswords(remoteStaff);
            setStaffAccounts(finalStaff);
            localStorage.setItem('jps_staff_accounts', JSON.stringify(finalStaff));
          }
        })
        .catch(() => {});

      // Fetch & Subscribe Couriers
      fetchCouriersFromFirestore()
        .then(remoteCouriers => {
          if (remoteCouriers && remoteCouriers.length > 0) {
            setCourierConfigs(remoteCouriers);
            localStorage.setItem('jps_courier_configs', JSON.stringify(remoteCouriers));
          }
        })
        .catch(() => {});

      cleanUnsubs.push(
        subscribeToCouriers(remoteCouriers => {
          if (remoteCouriers && remoteCouriers.length > 0) {
            setCourierConfigs(remoteCouriers);
          }
        })
      );

      // Orders: merge legacy settings/orders_data ledger + /orders collection
      Promise.all([fetchOrdersFromFirestore(), fetchOrdersCollectionFromFirestore()])
        .then(([ledgerOrders, colOrders]) => {
          const merged = mergeOrders(colOrders || [], ledgerOrders || []);
          if (merged.length > 0 || (ledgerOrders !== null && colOrders.length === 0)) {
            setOrders(merged);
            localStorage.setItem('jps_orders', JSON.stringify(merged));
          }
        })
        .catch(() => {});

      cleanUnsubs.push(
        subscribeToOrders(ledgerOrders => {
          setOrders(prev => mergeOrders(prev, ledgerOrders || []));
        })
      );
      cleanUnsubs.push(
        subscribeToOrdersCollection(colOrders => {
          setOrders(prev => mergeOrders(colOrders || [], prev));
        })
      );

      // Private Coupons (staff-only — never fetched for public storefront visitors!)
      fetchCouponsFromFirestore()
        .then(remoteCoupons => {
          if (remoteCoupons) {
            setCoupons(remoteCoupons);
          }
        })
        .catch(() => {});

      cleanUnsubs.push(
        subscribeToCoupons(remoteCoupons => {
          if (remoteCoupons) {
            setCoupons(remoteCoupons);
          }
        })
      );

      // Immutable Order Audit Logs (Super Admin reads)
      if (adminUser?.role === 'SUPER_ADMIN' || currentRole === 'SUPER_ADMIN') {
        fetchOrderAuditLogsFromFirestore()
          .then(logs => setOrderAuditLogs(logs))
          .catch(() => {});
      }

      // Customers: merge settings/customers + /customers collection
      Promise.all([fetchCustomersFromFirestore(), fetchCustomersCollectionFromFirestore()])
        .then(([ledgerCusts, colCusts]) => {
          const merged = mergeCustomers(colCusts || [], ledgerCusts || []);
          if (merged.length > 0) {
            setRegisteredCustomers(merged);
            localStorage.setItem('jps_registered_customers', JSON.stringify(merged));
          }
        })
        .catch(() => {});

      cleanUnsubs.push(
        subscribeToCustomers(ledgerCusts => {
          setRegisteredCustomers(prev => mergeCustomers(prev, ledgerCusts || []));
        })
      );
      cleanUnsubs.push(
        subscribeToCustomersCollection(colCusts => {
          setRegisteredCustomers(prev => mergeCustomers(colCusts || [], prev));
        })
      );

      // Conversations: merge settings/live_chat_conversations + /conversations collection
      Promise.all([fetchConversationsFromFirestore(), fetchConversationsCollectionFromFirestore()])
        .then(([ledgerConvs, colConvs]) => {
          const merged = mergeConversations(colConvs || [], ledgerConvs || []);
          if (merged.length > 0) {
            setConversations(merged);
            localStorage.setItem('jps_unified_conversations', JSON.stringify(merged));
          }
        })
        .catch(() => {});

      cleanUnsubs.push(
        subscribeToConversations(ledgerConvs => {
          setConversations(prev => mergeConversations(prev, ledgerConvs || []));
        })
      );
      cleanUnsubs.push(
        subscribeToConversationsCollection(colConvs => {
          setConversations(prev => mergeConversations(colConvs || [], prev));
        })
      );
    };

    const setupCustomerSubscriptions = async (uid: string) => {
      if (!uid || isCancelled) return;
      const custDoc = await fetchCustomerDocFromFirestore(uid);
      if (custDoc?.status === 'disabled') {
        await logoutFirebaseAuth();
        localStorage.removeItem('jps_user');
        setUser({ isLoggedIn: false, name: '', phone: '', email: '', uid: undefined });
        showToast(
          language === 'bn'
            ? 'আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক নিষ্ক্রিয় করা হয়েছে।'
            : 'Your account has been disabled by Admin.',
          'error'
        );
        return;
      }

      if (custDoc && Array.isArray(custDoc.addresses)) {
        const scoped = custDoc.addresses.map(a => ({ ...a, customerUid: uid }));
        setSavedAddresses(prev => {
          const other = prev.filter(a => a.customerUid && a.customerUid !== uid);
          const merged = [...scoped, ...other];
          localStorage.setItem('jps_addresses', JSON.stringify(merged));
          return merged;
        });
      }

      fetchCustomerOrdersFromFirestore(uid)
        .then(custOrders => {
          if (custOrders.length > 0) {
            setOrders(prev => mergeOrders(custOrders, prev));
          }
        })
        .catch(() => {});

      cleanUnsubs.push(
        subscribeToCustomerOrders(uid, custOrders => {
          setOrders(prev => mergeOrders(custOrders, prev));
        })
      );

      fetchCustomerConversationsFromFirestore(uid)
        .then(custConvs => {
          if (custConvs.length > 0) {
            setConversations(prev => mergeConversations(custConvs, prev));
          }
        })
        .catch(() => {});

      cleanUnsubs.push(
        subscribeToCustomerConversations(uid, custConvs => {
          setConversations(prev => mergeConversations(custConvs, prev));
        })
      );
    };

    if (adminUser || isCurrentUserStaffEmail()) {
      setupStaffSubscriptions();
    } else if (user.isLoggedIn && user.uid) {
      setupCustomerSubscriptions(user.uid);
    }

    const unsubAuth = subscribeToFirebaseAuthState(fbUser => {
      if (fbUser && !adminUser && user.isLoggedIn && !user.uid) {
        setUser(prev => ({ ...prev, uid: fbUser.uid }));
      }
    });
    cleanUnsubs.push(unsubAuth);

    return () => {
      isCancelled = true;
      cleanUnsubs.forEach(fn => {
        try {
          fn();
        } catch {}
      });
    };
  }, [adminUser?.email, user.isLoggedIn, user.uid]);

  // Active modals
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);
  const [orderForCall, setOrderForCall] = useState<Order | null>(null);
  const [orderForEdit, setOrderForEdit] = useState<Order | null>(null);
  const [orderForCourier, setOrderForCourier] = useState<Order | null>(null);
  const [orderForShippingLabel, setOrderForShippingLabel] = useState<Order | null>(null);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedNeed, setSelectedNeed] = useState<string | null>(null);
  const [selectedMaxBudget, setSelectedMaxBudget] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<string>('featured');

  // Persistence
  useEffect(() => {
    localStorage.setItem('jps_lang', language);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language === 'bn' ? 'bn' : 'en';
    }
  }, [language]);

  useEffect(() => {
    localStorage.setItem('jps_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    const customerId = user.isLoggedIn ? (user.phone || user.email) : '';
    const cartKey = getCustomerCartStorageKey(customerId);
    try {
      localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch {}

    // Debounced Firestore sync of customer's own cart when signed in via Firebase Auth
    if (cartSyncTimerRef.current !== null) {
      window.clearTimeout(cartSyncTimerRef.current);
      cartSyncTimerRef.current = null;
    }

    if (user.isLoggedIn && user.uid && customerId) {
      const cleanPhone = user.phone ? user.phone.replace(/\D/g, '') : '';
      const cleanEmail = (user.email || '').toLowerCase().trim();
      const matched = registeredCustomers.find(
        c =>
          c.id === user.uid ||
          (cleanPhone && c.phone.replace(/\D/g, '') === cleanPhone) ||
          (cleanEmail && c.email.toLowerCase().trim() === cleanEmail)
      );
      if (matched && JSON.stringify(matched.cart || []) !== JSON.stringify(cart)) {
        const updatedCust: RegisteredCustomer = { ...matched, id: user.uid, cart };
        cartSyncTimerRef.current = window.setTimeout(() => {
          setRegisteredCustomers(prev =>
            prev.map(c => (c.id === matched.id ? updatedCust : c))
          );
          saveSingleCustomerToFirestore(updatedCust).catch(() => {});
        }, 600);
      }
    }

    return () => {
      if (cartSyncTimerRef.current !== null) {
        window.clearTimeout(cartSyncTimerRef.current);
        cartSyncTimerRef.current = null;
      }
    };
  }, [cart, user.isLoggedIn, user.uid, user.phone, user.email]);

  // Multi-tab sync for active shopping bag & wishlist
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorageSync = (e: StorageEvent) => {
      if (!e.key || e.newValue === null) return;
      const customerId = user.isLoggedIn ? (user.phone || user.email) : '';
      const activeCartKey = getCustomerCartStorageKey(customerId);
      if (e.key === activeCartKey) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setCart(parsed);
          }
        } catch {}
      } else if (e.key === 'jps_wishlist') {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setWishlist(parsed);
          }
        } catch {}
      }
    };

    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, [user.isLoggedIn, user.phone, user.email]);

  useEffect(() => {
    localStorage.setItem('jps_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    localStorage.setItem('jps_recent', JSON.stringify(recentlyViewed));
  }, [recentlyViewed]);

  useEffect(() => {
    localStorage.setItem('jps_addresses', JSON.stringify(savedAddresses));
  }, [savedAddresses]);

  useEffect(() => {
    localStorage.setItem('jps_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('jps_website_settings', JSON.stringify(websiteSettings));
  }, [websiteSettings]);

  useEffect(() => {
    localStorage.setItem('jps_delivery_settings', JSON.stringify(deliverySettings));
  }, [deliverySettings]);

  useEffect(() => {
    localStorage.setItem('jps_payment_settings', JSON.stringify(paymentSettings));
  }, [paymentSettings]);

  useEffect(() => {
    localStorage.setItem('jps_courier_configs', JSON.stringify(courierConfigs));
  }, [courierConfigs]);

  useEffect(() => {
    localStorage.setItem('jps_live_chat_settings', JSON.stringify(liveChatSettings));
  }, [liveChatSettings]);

  useEffect(() => {
    localStorage.setItem('jps_registered_customers', JSON.stringify(registeredCustomers));
  }, [registeredCustomers]);

  useEffect(() => {
    localStorage.setItem('jps_unified_conversations', JSON.stringify(conversations));
  }, [conversations]);

  useEffect(() => {
    localStorage.setItem('jps_role_permissions', JSON.stringify(rolePermissions));
  }, [rolePermissions]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const t = (bn: string, en: string) => {
    return language === 'bn' ? bn : en;
  };

  const toBanglaNumber = (num: number | string): string => {
    const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(num).replace(/[0-9]/g, digit => banglaDigits[Number(digit)]);
  };

  const formatPrice = (amount: number): string => {
    const rounded = Math.round(amount);
    const formatted = new Intl.NumberFormat('en-IN').format(rounded);
    if (language === 'bn') {
      return `৳${toBanglaNumber(formatted)}`;
    }
    return `৳${formatted}`;
  };

  // Cart operations (exact normalized variant matching + live stock clamping)
  const startBuyNow = (product: Product, quantity = 1, color?: string, size?: string): boolean => {
    const liveProd = products.find(p => p.id === product.id) || product;
    if (liveProd.isPublished === false) {
      showToast(
        language === 'bn'
          ? `"${liveProd.nameBn || liveProd.name}" বর্তমানে বিক্রয়ের জন্য উপলব্ধ নয়।`
          : `"${liveProd.name}" is currently unavailable.`,
        'error'
      );
      return false;
    }

    const targetColor = normalizeVariant(color || liveProd.colors?.[0]);
    const targetSize = normalizeVariant(size || liveProd.sizes?.[0]);
    const available = getAvailableStock(liveProd, targetColor || undefined, targetSize || undefined);

    if (available <= 0) {
      showToast(
        language === 'bn'
          ? `দুঃখিত! "${liveProd.nameBn || liveProd.name}" বর্তমানে স্টক আউট!`
          : `Sorry! "${liveProd.name}" is out of stock!`,
        'error'
      );
      return false;
    }

    const validQty = Math.min(Math.max(1, Math.floor(quantity) || 1), available);
    setBuyNowItem({
      product: liveProd,
      quantity: validQty,
      selectedColor: targetColor || undefined,
      selectedSize: targetSize || undefined,
    });
    setActiveModal('checkout');
    return true;
  };

  const clearBuyNow = () => {
    setBuyNowItem(null);
  };

  const addToCart = (product: Product, quantity = 1, color?: string, size?: string): boolean => {
    const liveProd = products.find(p => p.id === product.id) || product;
    if (liveProd.isPublished === false) {
      showToast(
        language === 'bn'
          ? `"${liveProd.nameBn || liveProd.name}" বর্তমানে বিক্রয়ের জন্য উপলব্ধ নয়।`
          : `"${liveProd.name}" is currently unavailable.`,
        'error'
      );
      return false;
    }

    const targetColor = normalizeVariant(color || liveProd.colors?.[0]);
    const targetSize = normalizeVariant(size || liveProd.sizes?.[0]);
    const available = getAvailableStock(liveProd, targetColor || undefined, targetSize || undefined);

    if (available <= 0) {
      showToast(
        language === 'bn'
          ? `দুঃখিত! "${liveProd.nameBn || liveProd.name}" বর্তমানে স্টক আউট!`
          : `Sorry! "${liveProd.name}" is out of stock!`,
        'error'
      );
      return false;
    }

    const requestedQty = Math.max(1, Math.floor(quantity) || 1);
    const existingIndex = cart.findIndex(item =>
      isSameCartVariant(item, liveProd.id, targetColor, targetSize)
    );

    if (existingIndex > -1 && cart[existingIndex].quantity >= available) {
      showToast(
        language === 'bn'
          ? `স্টকে মাত্র ${available}টি উপলব্ধ এবং তা ইতিমধ্যে ব্যাগে রয়েছে!`
          : `Only ${available} units available and already in cart!`,
        'warning'
      );
      return false;
    }

    setCart(prev => {
      const idx = prev.findIndex(item =>
        isSameCartVariant(item, liveProd.id, targetColor, targetSize)
      );

      if (idx > -1) {
        const currentQty = prev[idx].quantity;
        if (currentQty >= available) {
          return prev;
        }
        const newQty = Math.min(available, currentQty + requestedQty);
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: newQty,
          product: liveProd,
          selectedColor: targetColor || undefined,
          selectedSize: targetSize || undefined,
        };
        return next;
      }

      const initialQty = Math.min(available, requestedQty);
      return [
        ...prev,
        {
          product: liveProd,
          quantity: initialQty,
          selectedColor: targetColor || undefined,
          selectedSize: targetSize || undefined,
        },
      ];
    });

    showToast(
      language === 'bn'
        ? `✓ "${liveProd.nameBn || liveProd.name}" আপনার ব্যাগে যোগ হয়েছে!`
        : `✓ Added "${liveProd.name}" to your shopping bag!`,
      'success'
    );

    return true;
  };

  const removeFromCart = (productId: string, color?: string, size?: string, bundleId?: string) => {
    setCart(prev =>
      prev.filter(item => !isSameCartVariant(item, productId, color, size, bundleId))
    );
  };

  const updateCartQuantity = (
    productId: string,
    quantity: number,
    color?: string,
    size?: string,
    bundleId?: string
  ) => {
    const cleanQty = Math.floor(Number(quantity) || 0);
    if (cleanQty <= 0) {
      removeFromCart(productId, color, size, bundleId);
      return;
    }

    const cleanBundleId = normalizeVariant(bundleId);
    if (cleanBundleId) {
      const existingBundleItem = cart.find(item =>
        isSameCartVariant(item, productId, color, size, cleanBundleId)
      );
      if (!existingBundleItem) return;
      const pricing = resolveCartItemPricing(existingBundleItem, products, bundles);
      const available = pricing.availableStock;

      if (cleanQty > available) {
        showToast(
          language === 'bn'
            ? `দুঃখিত, এই বান্ডেলের জন্য স্টকে মাত্র ${available}টি সেট অবশিষ্ট আছে!`
            : `Sorry, only ${available} bundle sets left in stock!`,
          'warning'
        );
      }

      const finalQty = Math.min(Math.max(1, cleanQty), available);
      if (finalQty <= 0) {
        removeFromCart(productId, color, size, cleanBundleId);
        return;
      }

      setCart(prev =>
        prev.map(item => {
          if (isSameCartVariant(item, productId, color, size, cleanBundleId)) {
            return {
              ...item,
              quantity: finalQty,
              unitPrice: pricing.unitPrice,
              bundleRegularPrice: pricing.regularPrice,
              product: { ...pricing.product, price: pricing.unitPrice },
              bundleTitle: pricing.displayName,
              bundleTitleBn: pricing.displayNameBn,
              bundleProductIds: pricing.bundle?.productIds
                ? [...pricing.bundle.productIds]
                : item.bundleProductIds,
            };
          }
          return item;
        })
      );
      return;
    }

    const targetColor = normalizeVariant(color);
    const targetSize = normalizeVariant(size);
    const liveProd = products.find(p => p.id === productId);
    const available = getAvailableStock(liveProd, targetColor || undefined, targetSize || undefined);

    if (cleanQty > available) {
      showToast(
        language === 'bn'
          ? `দুঃখিত, স্টকে মাত্র ${available}টি অবশিষ্ট আছে!`
          : `Sorry, only ${available} left in stock!`,
        'warning'
      );
    }

    const finalQty = Math.min(Math.max(1, cleanQty), available);
    if (finalQty <= 0) {
      removeFromCart(productId, color, size);
      return;
    }

    setCart(prev =>
      prev.map(item => {
        if (isSameCartVariant(item, productId, targetColor, targetSize)) {
          return {
            ...item,
            quantity: finalQty,
            product: liveProd || item.product,
            selectedColor: targetColor || undefined,
            selectedSize: targetSize || undefined,
          };
        }
        return item;
      })
    );
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
    try {
      localStorage.removeItem('jps_applied_coupon_code');
    } catch {}
    const customerId = user.isLoggedIn ? (user.phone || user.email) : '';
    const cartKey = getCustomerCartStorageKey(customerId);
    localStorage.removeItem(cartKey);
    localStorage.removeItem('jps_cart_guest');
    localStorage.removeItem('jps_cart');

    if (user.isLoggedIn && user.uid && customerId) {
      const cleanPhone = user.phone ? user.phone.replace(/\D/g, '') : '';
      const cleanEmail = (user.email || '').toLowerCase().trim();
      const matched = registeredCustomers.find(
        c =>
          c.id === user.uid ||
          (cleanPhone && c.phone.replace(/\D/g, '') === cleanPhone) ||
          (cleanEmail && c.email.toLowerCase().trim() === cleanEmail)
      );
      if (matched) {
        const updatedCust: RegisteredCustomer = { ...matched, id: user.uid, cart: [] };
        setRegisteredCustomers(prev => prev.map(c => (c.id === matched.id ? updatedCust : c)));
        saveSingleCustomerToFirestore(updatedCust).catch(() => {});
      }
    }
  };

  const addBundleToCart = (
    productIds: string[],
    _bundleDiscountPrice: number,
    bundleId?: string
  ) => {
    const matchedBundle = bundleId
      ? bundles.find(b => b.id === bundleId)
      : bundles.find(
          b =>
            b.isActive !== false &&
            Array.isArray(b.productIds) &&
            b.productIds.length === productIds.length &&
            b.productIds.every(id => productIds.includes(id))
        );

    if (!matchedBundle || matchedBundle.isActive === false) {
      showToast(
        language === 'bn'
          ? 'দুঃখিত, এই কম্বো বান্ডেলটি বর্তমানে উপলব্ধ নয়।'
          : 'Sorry, this combo bundle is currently unavailable.',
        'error'
      );
      return;
    }

    const targetIds = Array.isArray(matchedBundle.productIds) ? matchedBundle.productIds : [];
    const itemsToAdd = targetIds
      .map(id => products.find(p => p.id === id))
      .filter((p): p is Product => Boolean(p));

    if (itemsToAdd.length !== targetIds.length || itemsToAdd.some(p => p.isPublished === false)) {
      showToast(
        language === 'bn'
          ? 'বান্ডেলের কিছু পণ্য বর্তমানে বিক্রয়ের জন্য উপলব্ধ নয়।'
          : 'Some products in this bundle are currently unavailable.',
        'error'
      );
      return;
    }

    const candidateItem: CartItem = {
      product: { ...itemsToAdd[0], price: Math.max(0, Math.round(Number(matchedBundle.bundlePrice) || 0)) },
      quantity: 1,
      unitPrice: Math.max(0, Math.round(Number(matchedBundle.bundlePrice) || 0)),
      isBundle: true,
      bundleId: matchedBundle.id,
      bundleTitle: matchedBundle.title || itemsToAdd[0].name,
      bundleTitleBn: matchedBundle.titleBn || matchedBundle.title || itemsToAdd[0].nameBn,
      bundleProductIds: [...targetIds],
      bundleRegularPrice:
        Number(matchedBundle.regularPrice) > 0
          ? Number(matchedBundle.regularPrice)
          : itemsToAdd.reduce((sum, p) => sum + Math.max(0, Number(p.price) || 0), 0),
    };

    const pricing = resolveCartItemPricing(candidateItem, products, bundles);
    if (pricing.availableStock <= 0) {
      const names = pricing.outOfStockNames.map(n => `"${n}"`).join(', ');
      showToast(
        language === 'bn'
          ? `বান্ডেলের কিছু পণ্য (${names}) স্টক আউট থাকায় যোগ করা যায়নি।`
          : `Cannot add bundle because some items (${names}) are out of stock.`,
        'error'
      );
      return;
    }

    setCart(prev => {
      const idx = prev.findIndex(item =>
        isSameCartVariant(item, candidateItem.product.id, undefined, undefined, matchedBundle.id)
      );
      if (idx > -1) {
        const nextQty = Math.min(pricing.availableStock, prev[idx].quantity + 1);
        const next = [...prev];
        next[idx] = {
          ...candidateItem,
          unitPrice: pricing.unitPrice,
          bundleRegularPrice: pricing.regularPrice,
          product: { ...pricing.product, price: pricing.unitPrice },
          quantity: nextQty,
        };
        return next;
      }
      return [
        ...prev,
        {
          ...candidateItem,
          unitPrice: pricing.unitPrice,
          bundleRegularPrice: pricing.regularPrice,
          product: { ...pricing.product, price: pricing.unitPrice },
          quantity: 1,
        },
      ];
    });

    showToast(
      language === 'bn'
        ? `✓ "${pricing.displayNameBn}" (${formatPrice(pricing.unitPrice)}) আপনার ব্যাগে যোগ হয়েছে!`
        : `✓ Added "${pricing.displayName}" (${formatPrice(pricing.unitPrice)}) to your bag!`,
      'success'
    );
    setActiveModal('cart');
  };

  // Wishlist
  const toggleWishlist = (productId: string) => {
    setWishlist(prev => {
      if (prev.includes(productId)) {
        return prev.filter(id => id !== productId);
      }
      return [...prev, productId];
    });
  };

  const isInWishlist = (productId: string) => wishlist.includes(productId);

  // Compare
  const addToComparison = (productId: string): boolean => {
    if (comparisonList.includes(productId)) return true;
    if (comparisonList.length >= 4) {
      return false;
    }
    setComparisonList(prev => [...prev, productId]);
    return true;
  };

  const removeFromComparison = (productId: string) => {
    setComparisonList(prev => prev.filter(id => id !== productId));
  };

  const clearComparison = () => {
    setComparisonList([]);
  };

  // Recently Viewed
  const addToRecentlyViewed = (productId: string) => {
    setRecentlyViewed(prev => {
      const filtered = prev.filter(id => id !== productId);
      return [productId, ...filtered].slice(0, 10);
    });
  };

  // Live Cart Math (never relies on stale localStorage price snapshots; honors authoritative bundle prices)
  const cartItemCount = cart.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
  const cartSubtotal = cart.reduce((sum, item) => {
    const pricing = resolveCartItemPricing(item, products, bundles);
    return sum + pricing.unitPrice * item.quantity;
  }, 0);

  const cartCouponItems: CouponValidationItem[] = cart.map(item => {
    const pricing = resolveCartItemPricing(item, products, bundles);
    return {
      productId: pricing.product.id,
      category: pricing.product.category,
      bundleProductIds: pricing.isBundle ? pricing.bundle?.productIds || item.bundleProductIds : undefined,
      bundleCategories: pricing.isBundle ? pricing.bundleProducts.map(p => p.category) : undefined,
      price: pricing.unitPrice,
      quantity: item.quantity,
    };
  });
  const activeCustomerKey = (user.uid || user.phone || '').trim();
  const couponCheck = appliedCoupon
    ? validateCoupon(appliedCoupon, cartSubtotal, {
        items: cartCouponItems,
        customerKey: activeCustomerKey,
      })
    : null;
  const couponDiscount =
    couponCheck && couponCheck.valid
      ? couponCheck.discount
      : calculateCouponDiscount(cartSubtotal, appliedCoupon, cartCouponItems);
  const cartCouponWarning: string | null =
    appliedCoupon && couponCheck && !couponCheck.valid
      ? language === 'bn'
        ? couponCheck.message
        : couponCheck.messageEn
      : null;

  const effectiveFreeThreshold = getEffectiveFreeDeliveryThreshold(deliverySettings);
  const freeDeliveryRemaining =
    effectiveFreeThreshold > 0 ? Math.max(0, effectiveFreeThreshold - cartSubtotal) : 0;
  const deliveryFee = calculateDeliveryFee(
    cartSubtotal,
    selectedLocation || 'Chattogram',
    undefined,
    deliverySettings,
    cart.length
  );
  const cartTotal = Math.max(0, cartSubtotal - couponDiscount + deliveryFee);

  // Restore saved coupon code across page refresh by freshly re-validating on the server
  useEffect(() => {
    if (couponRestoredRef.current) return;
    if (cart.length === 0 || products.length === 0) return;
    couponRestoredRef.current = true;
    try {
      const savedCode = (localStorage.getItem('jps_applied_coupon_code') || '').trim();
      if (!savedCode) return;
      const normalized = normalizeCouponCode(savedCode);
      if (!normalized) {
        localStorage.removeItem('jps_applied_coupon_code');
        return;
      }
      const restoreItems = cart.map(item => {
        const pricing = resolveCartItemPricing(item, products, bundles);
        return {
          productId: pricing.product.id,
          category: pricing.product.category,
          isBundle: pricing.isBundle,
          bundleId: pricing.isBundle ? pricing.bundle?.id || item.bundleId : undefined,
          bundleProductIds: pricing.isBundle
            ? pricing.bundle?.productIds || item.bundleProductIds
            : undefined,
          bundleCategories: pricing.isBundle
            ? pricing.bundleProducts.map(p => p.category)
            : undefined,
          price: pricing.unitPrice,
          quantity: item.quantity,
        };
      });
      validateCouponOnline(normalized, cartSubtotal, {
        items: restoreItems,
        customerKey: activeCustomerKey || undefined,
      })
        .then(res => {
          if (res.valid && res.coupon) {
            setAppliedCoupon(res.coupon);
          } else {
            setAppliedCoupon(null);
            localStorage.removeItem('jps_applied_coupon_code');
          }
        })
        .catch(() => {
          // Keep UI clean on network error without showing stale unverified discount
        });
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.length, products.length]);

  // Private Server-Validated Coupons
  const applyCoupon = async (
    code: string,
    options?: {
      subtotal?: number;
      items?: Array<CouponValidationItem & { isBundle?: boolean; bundleId?: string }>;
      customerKey?: string;
    }
  ): Promise<{ success: boolean; message: string; discount?: number }> => {
    const normalized = normalizeCouponCode(code);
    if (!normalized) {
      return {
        success: false,
        message: language === 'bn' ? 'অনুগ্রহ করে একটি সঠিক কুপন কোড লিখুন।' : 'Please enter a valid coupon code.',
      };
    }

    const effectiveSubtotal =
      typeof options?.subtotal === 'number' && Number.isFinite(options.subtotal)
        ? options.subtotal
        : cartSubtotal;

    const effectiveItems =
      Array.isArray(options?.items) && options.items.length > 0
        ? options.items
        : cart.map(item => {
            const pricing = resolveCartItemPricing(item, products, bundles);
            return {
              productId: pricing.product.id,
              category: pricing.product.category,
              isBundle: pricing.isBundle,
              bundleId: pricing.isBundle ? pricing.bundle?.id || item.bundleId : undefined,
              bundleProductIds: pricing.isBundle
                ? pricing.bundle?.productIds || item.bundleProductIds
                : undefined,
              bundleCategories: pricing.isBundle
                ? pricing.bundleProducts.map(p => p.category)
                : undefined,
              price: pricing.unitPrice,
              quantity: item.quantity,
            };
          });

    const effectiveCustomerKey = (options?.customerKey || activeCustomerKey || '').trim() || undefined;

    const res = await validateCouponOnline(normalized, effectiveSubtotal, {
      items: effectiveItems,
      customerKey: effectiveCustomerKey,
    });

    if (!res.valid || !res.coupon) {
      return {
        success: false,
        message: language === 'bn' ? res.message : res.messageEn,
      };
    }

    setAppliedCoupon(res.coupon);
    try {
      localStorage.setItem('jps_applied_coupon_code', res.coupon.code);
    } catch {}
    return {
      success: true,
      discount: res.discount,
      message: language === 'bn' ? res.message : res.messageEn,
    };
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    try {
      localStorage.removeItem('jps_applied_coupon_code');
    } catch {}
  };

  const addCoupon = async (coupon: Coupon): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const normalizedCode = normalizeCouponCode(coupon.code);
    if (!normalizedCode) {
      return { success: false, error: 'সঠিক কুপন কোড দিন।' };
    }
    const cleanCoupon: Coupon = { ...coupon, code: normalizedCode };
    const updated = [cleanCoupon, ...coupons.filter(c => normalizeCouponCode(c.code) !== normalizedCode)];
    const res = await saveCouponsToFirestore(updated, activeAdminEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `কুপন সংরক্ষণ ব্যর্থ: ${res.error}` : `Coupon save failed: ${res.error}`, 'error');
      return res;
    }
    setCoupons(updated);
    return res;
  };

  const updateCoupon = async (updatedCoupon: Coupon): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const normalizedCode = normalizeCouponCode(updatedCoupon.code);
    const cleanCoupon: Coupon = { ...updatedCoupon, code: normalizedCode };
    const next = coupons.map(c => (normalizeCouponCode(c.code) === normalizedCode ? cleanCoupon : c));
    const res = await saveCouponsToFirestore(next, activeAdminEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `কুপন আপডেট ব্যর্থ: ${res.error}` : `Coupon update failed: ${res.error}`, 'error');
      return res;
    }
    setCoupons(next);
    return res;
  };

  const deleteCoupon = async (code: string): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const normalizedCode = normalizeCouponCode(code);
    const next = coupons.filter(c => normalizeCouponCode(c.code) !== normalizedCode);
    const res = await saveCouponsToFirestore(next, activeAdminEmail, [normalizedCode]);
    if (!res.success) {
      showToast(language === 'bn' ? `কুপন মুছতে ব্যর্থ: ${res.error}` : `Coupon delete failed: ${res.error}`, 'error');
      return res;
    }
    setCoupons(next);
    return res;
  };

  // Addresses (strictly scoped to customerUid and synced to /customers/{uid} when logged in)
  const syncCustomerAddressesToDoc = (uid: string, nextForCustomer: SavedAddress[]) => {
    const base = registeredCustomers.find(c => c.id === uid);
    const updatedCustomer: RegisteredCustomer = stripPasswords({
      id: uid,
      name: base?.name || user.name || 'Customer',
      phone: base?.phone || user.phone || '',
      email: base?.email || user.email || '',
      createdAt: base?.createdAt || new Date().toISOString(),
      isGoogleUser: base?.isGoogleUser,
      avatarUrl: base?.avatarUrl,
      status: base?.status || 'active',
      cart: base?.cart || cart,
      addresses: nextForCustomer,
    });
    saveSingleCustomerToFirestore(updatedCustomer).catch(err => {
      console.warn('Customer address sync error:', err);
    });
  };

  const addSavedAddress = (addr: SavedAddress) => {
    const ownerUid = user.isLoggedIn && user.uid ? user.uid : addr.customerUid;
    const scopedAddr: SavedAddress = ownerUid ? { ...addr, customerUid: ownerUid } : addr;
    setSavedAddresses(prev => {
      const next = [...prev, scopedAddr];
      if (ownerUid) {
        syncCustomerAddressesToDoc(
          ownerUid,
          next.filter(a => a.customerUid === ownerUid)
        );
      }
      return next;
    });
  };

  const deleteSavedAddress = (id: string) => {
    const ownerUid = user.isLoggedIn && user.uid ? user.uid : undefined;
    setSavedAddresses(prev => {
      const target = prev.find(a => a.id === id);
      if (ownerUid && target?.customerUid && target.customerUid !== ownerUid) {
        return prev;
      }
      const next = prev.filter(a => a.id !== id);
      if (ownerUid) {
        syncCustomerAddressesToDoc(
          ownerUid,
          next.filter(a => a.customerUid === ownerUid)
        );
      }
      return next;
    });
  };

  // Synchronize orders to React state, localStorage, and Cloud Firestore
  const syncOrders = async (
    updater: (prev: Order[]) => Order[],
    changedOrderId?: string
  ): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const next = updater(orders);
    if (adminUser || isCurrentUserStaffEmail()) {
      const res = await saveOrdersToFirestore(next, activeAdminEmail);
      if (!res.success) {
        showToast(
          language === 'bn' ? `অর্ডার সংরক্ষণ ব্যর্থ: ${res.error}` : `Order save failed: ${res.error}`,
          'error'
        );
        return res;
      }
      if (changedOrderId) {
        const target = next.find(o => o.id === changedOrderId);
        if (target) {
          saveSingleOrderToFirestore(target).catch(() => {});
        }
      }
    }
    setOrders(next);
    localStorage.setItem('jps_orders', JSON.stringify(next));
    return { success: true };
  };

  // Order Placement
  const placeOrder = async (orderData: {
    customerName: string;
    phone: string;
    alternativePhone?: string;
    district: string;
    area: string;
    fullAddress: string;
    customerNote?: string;
    paymentMethod: 'cod' | 'bkash' | 'nagad' | 'rocket';
    deliveryOption: 'inside' | 'outside' | 'chattogram';
    preferredCourier?: CourierPartner | 'Auto';
    courierInstructions?: string;
    orderSource?: 'Website' | 'Facebook' | 'WhatsApp' | 'Phone Call';
    paymentDetails?: {
      senderNumber?: string;
      trxId?: string;
      amount?: number;
      accountType?: 'Merchant' | 'Personal';
    };
    itemsOverride?: CartItem[];
    couponOverride?: Coupon | null;
    isBuyNow?: boolean;
    idempotencyOrderId?: string;
  }): Promise<{ success: boolean; order?: Order; error?: string }> => {
    if (inFlightCheckoutRef.current) {
      return {
        success: false,
        error:
          language === 'bn'
            ? 'আপনার অর্ডার ইতিমধ্যেই প্রসেস হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন।'
            : 'Your order is already being processed. Please wait.',
      };
    }

    const sourceItems =
      Array.isArray(orderData.itemsOverride) && orderData.itemsOverride.length > 0
        ? orderData.itemsOverride
        : cart;

    if (sourceItems.length === 0) {
      return {
        success: false,
        error:
          language === 'bn'
            ? 'শপিং ব্যাগে কোনো পণ্য নেই।'
            : 'No items selected for checkout.',
      };
    }

    inFlightCheckoutRef.current = true;
    try {
      // Resolve live product & bundle snapshots so prices/stock are always authoritative
      const resolvedItems: CartItem[] = sourceItems.map(ci => {
        const pricing = resolveCartItemPricing(ci, products, bundles);
        if (pricing.isBundle) {
          return {
            ...ci,
            product: { ...pricing.product, price: pricing.unitPrice },
            unitPrice: pricing.unitPrice,
            isBundle: true,
            bundleId: pricing.bundle?.id || ci.bundleId,
            bundleTitle: pricing.displayName,
            bundleTitleBn: pricing.displayNameBn,
            bundleProductIds: pricing.bundle?.productIds
              ? [...pricing.bundle.productIds]
              : ci.bundleProductIds,
            bundleRegularPrice: pricing.regularPrice,
            selectedColor: undefined,
            selectedSize: undefined,
          };
        }
        return {
          ...ci,
          product: pricing.product,
          unitPrice: pricing.unitPrice,
          selectedColor: normalizeVariant(ci.selectedColor) || undefined,
          selectedSize: normalizeVariant(ci.selectedSize) || undefined,
        };
      });

      const orderSubtotal = resolvedItems.reduce(
        (sum, item) =>
          sum +
          (typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
            ? item.unitPrice
            : Math.max(0, Number(item.product.price) || 0)) *
            item.quantity,
        0
      );

      const orderCouponItems: CouponValidationItem[] = resolvedItems.map(item => {
        const pricing = resolveCartItemPricing(item, products, bundles);
        return {
          productId: pricing.product.id,
          category: pricing.product.category,
          bundleProductIds: pricing.isBundle ? pricing.bundle?.productIds || item.bundleProductIds : undefined,
          bundleCategories: pricing.isBundle ? pricing.bundleProducts.map(p => p.category) : undefined,
          price: pricing.unitPrice,
          quantity: item.quantity,
        };
      });

      const effectiveCoupon =
        orderData.couponOverride !== undefined ? orderData.couponOverride : appliedCoupon;
      const orderDiscount = calculateCouponDiscount(orderSubtotal, effectiveCoupon, orderCouponItems);

      const deliveryCharge = calculateDeliveryFee(
        orderSubtotal,
        orderData.district,
        undefined,
        deliverySettings,
        resolvedItems.length
      );
      const total = Math.max(0, orderSubtotal - orderDiscount + deliveryCharge);

      const now = new Date();
      const dateStr =
        now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const safeCustomId =
        typeof orderData.idempotencyOrderId === 'string' &&
        /^[a-zA-Z0-9._-]{8,64}$/.test(orderData.idempotencyOrderId.trim())
          ? orderData.idempotencyOrderId.trim()
          : '';
      const orderId = safeCustomId || generateSafeOrderId(now);

      // Courier assignment from active configured couriers (Chattogram-primary zone)
      const isPrimaryChattogram = inferDeliveryZone(orderData.district || '') === 'chattogram';

      let assignedCourier: CourierConfig | undefined = undefined;
      if (orderData.preferredCourier && orderData.preferredCourier !== 'Auto') {
        assignedCourier = courierConfigs.find(c => c.id === orderData.preferredCourier && c.isActive);
      }
      if (!assignedCourier) {
        if (isPrimaryChattogram) {
          assignedCourier = courierConfigs.find(c => c.isActive && c.autoAssignInsideDhaka);
        } else {
          assignedCourier = courierConfigs.find(c => c.isActive && c.autoAssignOutsideDhaka);
        }
      }
      if (!assignedCourier) {
        assignedCourier = courierConfigs.find(c => c.isActive);
      }

      const courierConsignment: CourierConsignmentInfo | undefined = undefined;
      const trackingNumber = 'PENDING';
      const courierDisplayName = assignedCourier ? assignedCourier.name : 'Not Assigned';

      const initialTimeline: OrderTimelineStep[] = [
        {
          status: 'Pending',
          statusBn: 'নতুন অর্ডার প্লেস করা হয়েছে',
          date: dateStr,
          completed: true,
          description: 'Order placed by customer via web checkout (Cash on Delivery)',
          descriptionBn: assignedCourier
            ? `ক্যাশ অন ডেলিভারি অর্ডার গ্রহণ করা হয়েছে (${assignedCourier.nameBn} নির্ধারিত)`
            : 'গ্রাহকের ক্যাশ অন ডেলিভারি অর্ডার সফলভাবে গ্রহণ করা হয়েছে',
        },
      ];

      // Strictly bind customerUid ONLY to an actually logged-in Firebase account (never auto-link by phone)
      const currentCustomerUid = user.isLoggedIn && user.uid ? user.uid : undefined;

      const isWebsiteOrder = !orderData.orderSource || orderData.orderSource === 'Website';
      const resolvedPaymentMethod = isWebsiteOrder ? ('cod' as const) : orderData.paymentMethod;
      const isManualPersonalPayment =
        resolvedPaymentMethod !== 'cod' && orderData.paymentDetails?.accountType === 'Personal';
      const initialPaymentStatus: 'Pending' | 'Paid' =
        isWebsiteOrder || resolvedPaymentMethod === 'cod' || isManualPersonalPayment ? 'Pending' : 'Paid';

      const rawOrder: Order = {
        id: orderId,
        customerUid: currentCustomerUid,
        customerName: orderData.customerName.trim(),
        phone: orderData.phone.trim(),
        alternativePhone: isWebsiteOrder ? undefined : orderData.alternativePhone?.trim() || undefined,
        email: user.email?.trim() || undefined,
        address: {
          district: orderData.district.trim(),
          area: orderData.area.trim(),
          fullAddress: orderData.fullAddress.trim(),
        },
        items: resolvedItems,
        subtotal: orderSubtotal,
        discount: orderDiscount,
        couponCode: orderDiscount > 0 && effectiveCoupon ? effectiveCoupon.code : undefined,
        deliveryFee: deliveryCharge,
        totalAmount: total,
        paymentMethod: resolvedPaymentMethod,
        paymentStatus: initialPaymentStatus,
        paymentDetails:
          !isWebsiteOrder && orderData.paymentDetails
            ? cleanFirestorePayload(orderData.paymentDetails)
            : undefined,
        orderDate: dateStr,
        orderSource: orderData.orderSource || 'Website',
        customerNote: orderData.customerNote?.trim() || undefined,
        status: 'Pending',
        timeline: initialTimeline,
        trackingNumber: trackingNumber,
        courier: courierDisplayName,
        courierInfo: courierConsignment ? cleanFirestorePayload(courierConsignment) : undefined,
        callLogs: [],
      };

      const newOrder = cleanFirestorePayload(rawOrder) as Order;

      // Step 1: Pre-validate against current local stock & published state (including bundle constituents)
      const clientIssues: string[] = [];
      const localDemand = new Map<string, number>();
      for (const ci of resolvedItems) {
        const pricing = resolveCartItemPricing(ci, products, bundles);
        if (!pricing.existsInCatalog || pricing.isUnpublished || pricing.availableStock < ci.quantity) {
          clientIssues.push(
            `"${language === 'bn' ? pricing.displayNameBn : pricing.displayName}"`
          );
        }
        if (isBundleCartItem(ci) && Array.isArray(ci.bundleProductIds)) {
          for (const pid of ci.bundleProductIds) {
            localDemand.set(pid, (localDemand.get(pid) || 0) + ci.quantity);
          }
        } else {
          localDemand.set(ci.product.id, (localDemand.get(ci.product.id) || 0) + ci.quantity);
        }
      }
      if (clientIssues.length === 0) {
        for (const [pid, qtyNeeded] of localDemand.entries()) {
          const p = products.find(prod => prod.id === pid);
          if (p && Math.max(0, Number(p.stock) || 0) < qtyNeeded) {
            clientIssues.push(`"${p.nameBn || p.name}"`);
          }
        }
      }

      if (clientIssues.length > 0) {
        const issues = clientIssues.join(', ');
        return {
          success: false,
          error:
            language === 'bn'
              ? `দুঃখিত! নির্বাচিত কিছু পণ্যের পর্যাপ্ত স্টক নেই (${issues})। অনুগ্রহ করে পরিমাণ ঠিক করুন।`
              : `Some selected items exceed available stock (${issues}). Please adjust quantities.`,
        };
      }

      // Step 2: Authoritative Firestore checkout (recomputes live prices, bundles, coupon, delivery & stock)
      const checkoutResult = await executeAtomicOrderCheckout(
        newOrder,
        adminUser?.email || MASTER_SUPER_ADMIN_EMAIL,
        orderData.deliveryOption
      );

      if (!checkoutResult.success) {
        return {
          success: false,
          error:
            checkoutResult.error ||
            (language === 'bn'
              ? 'স্টক ঘাটতির কারণে অর্ডার সম্পন্ন করা যায়নি।'
              : 'Could not place order due to insufficient stock.'),
        };
      }

      const confirmedOrder = checkoutResult.order || newOrder;

      // Step 3: Optimistically decrement stock for ALL matching products (expanding bundles into constituents)
      const expandedOrdered = expandOrderItemsForStock(confirmedOrder.items);
      setProducts(prev =>
        prev.map(p => {
          const orderedForProduct = expandedOrdered.filter(d => d.productId === p.id);
          if (orderedForProduct.length === 0) return p;

          let newStock = p.stock;
          const newVariants = p.variantStocks ? { ...p.variantStocks } : undefined;
          for (const orderedItem of orderedForProduct) {
            newStock = Math.max(0, newStock - orderedItem.quantity);
            if (newVariants) {
              const color = orderedItem.selectedColor?.trim();
              const size = orderedItem.selectedSize?.trim();
              if (color && size && typeof newVariants[`${color}-${size}`] === 'number') {
                newVariants[`${color}-${size}`] = Math.max(0, newVariants[`${color}-${size}`] - orderedItem.quantity);
              }
              if (color && typeof newVariants[color] === 'number') {
                newVariants[color] = Math.max(0, newVariants[color] - orderedItem.quantity);
              }
              if (size && typeof newVariants[size] === 'number') {
                newVariants[size] = Math.max(0, newVariants[size] - orderedItem.quantity);
              }
            }
          }
          return { ...p, stock: newStock, variantStocks: newVariants };
        })
      );

      // Update local state after verified Firestore write (ledger only if staff)
      setOrders(prev => {
        const next = [confirmedOrder, ...prev.filter(o => o.id !== confirmedOrder.id)];
        localStorage.setItem('jps_orders', JSON.stringify(next));
        if (adminUser || isCurrentUserStaffEmail()) {
          saveOrdersToFirestore(next, adminUser?.email || MASTER_SUPER_ADMIN_EMAIL).catch(() => {});
        }
        return next;
      });

      // Send customer notification using authoritative server-verified total
      const orderNotif: UserNotification = {
        id: `notif-${Date.now()}`,
        title: `Order Placed #${confirmedOrder.id}`,
        titleBn: `নতুন অর্ডার সম্পন্ন হয়েছে #${confirmedOrder.id}`,
        message: `Your order of ৳${confirmedOrder.totalAmount} has been placed. Review in progress.`,
        messageBn: `আপনার ৳${confirmedOrder.totalAmount} টাকার অর্ডার গৃহীত হয়েছে। শীঘ্রই যোগাযোগ করা হবে।`,
        time: 'Just now',
        type: 'order',
        read: false,
      };
      setNotifications(prev => [orderNotif, ...prev]);

      setHasNewOrderAlert(true);

      // Preserve unrelated shopping bag items when completing a Buy Now express order
      if (orderData.isBuyNow) {
        setBuyNowItem(null);
        if (
          confirmedOrder.couponCode &&
          appliedCoupon &&
          normalizeCouponCode(confirmedOrder.couponCode) === normalizeCouponCode(appliedCoupon.code)
        ) {
          setAppliedCoupon(null);
          try {
            localStorage.removeItem('jps_applied_coupon_code');
          } catch {}
        }
      } else {
        clearCart();
      }

      return {
        success: true,
        order: confirmedOrder,
      };
    } finally {
      inFlightCheckoutRef.current = false;
    }
  };

  const dismissNewOrderAlert = () => {
    setHasNewOrderAlert(false);
  };

  // Order Confirmation & Review Workflow
  const confirmOrder = async (orderId: string, confirmedBy = 'Admin'): Promise<FirestoreWriteResult> => {
    const now = new Date();
    const dateStr =
      now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId) return ord;

          const timelineStep: OrderTimelineStep = {
            status: 'Confirmed',
            statusBn: 'অর্ডার নিশ্চিত করা হয়েছে',
            date: dateStr,
            completed: true,
            description: `Order verified and confirmed by ${confirmedBy}`,
            descriptionBn: `${confirmedBy} কর্তৃক গ্রাহকের তথ্য যাচাই করে অর্ডার নিশ্চিত করা হয়েছে`,
          };

          const existingWithoutDupes = ord.timeline.filter(t => t.status !== 'Confirmed');

          return {
            ...ord,
            status: 'Confirmed',
            confirmedBy,
            confirmedAt: dateStr,
            timeline: [...existingWithoutDupes, timelineStep],
          };
        }),
      orderId
    );
  };

  const cancelOrder = async (orderId: string, reason: string): Promise<FirestoreWriteResult> => {
    const now = new Date();
    const dateStr =
      now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const cancelledOrder = orders.find(o => o.id === orderId);
    const res = await syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId) return ord;

          const cancelStep: OrderTimelineStep = {
            status: 'Cancelled',
            statusBn: 'অর্ডার বাতিল করা হয়েছে',
            date: dateStr,
            completed: true,
            description: `Order cancelled. Reason: ${reason}`,
            descriptionBn: `অর্ডার বাতিল। কারণ: ${reason}`,
          };

          return {
            ...ord,
            status: 'Cancelled',
            cancelReason: reason,
            timeline: [...ord.timeline, cancelStep],
          };
        }),
      orderId
    );

    if (res.success && cancelledOrder) {
      const updatedProducts = products.map(p => {
        const matchItem = cancelledOrder.items.find(it => it.product.id === p.id);
        return matchItem ? { ...p, stock: p.stock + matchItem.quantity } : p;
      });
      setProducts(updatedProducts);
      saveProductsToFirestore(updatedProducts, adminUser?.email || MASTER_SUPER_ADMIN_EMAIL).catch(() => {});
    }

    return res;
  };

  const holdOrder = async (orderId: string, reason: string): Promise<FirestoreWriteResult> => {
    const now = new Date();
    const dateStr =
      now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId) return ord;

          const holdStep: OrderTimelineStep = {
            status: 'On Hold',
            statusBn: 'অর্ডার হোল্ডে রাখা হয়েছে',
            date: dateStr,
            completed: true,
            description: `Order put on hold. Reason: ${reason}`,
            descriptionBn: `অর্ডার হোল্ডে রাখা হয়েছে। কারণ: ${reason}`,
          };

          return {
            ...ord,
            status: 'On Hold',
            holdReason: reason,
            timeline: [...ord.timeline, holdStep],
          };
        }),
      orderId
    );
  };

  const editOrder = async (orderId: string, updatedFields: Partial<Order>): Promise<FirestoreWriteResult> => {
    return syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId) return ord;
          return {
            ...ord,
            ...updatedFields,
          };
        }),
      orderId
    );
  };

  const addCallLog = async (
    orderId: string,
    log: Omit<OrderCallLog, 'id' | 'timestamp'>
  ): Promise<FirestoreWriteResult> => {
    const now = new Date();
    const timestamp =
      now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newLog: OrderCallLog = {
      id: `call-${Date.now()}`,
      timestamp,
      ...log,
    };

    return syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId) return ord;
          return {
            ...ord,
            callLogs: [newLog, ...(ord.callLogs || [])],
          };
        }),
      orderId
    );
  };

  // Real Courier Dispatch via Official Courier API
  const sendToCourier = async (
    orderId: string,
    courierName: CourierPartner,
    weightKg: number,
    specialInstructions = '',
    overrides?: {
      recipient_name?: string;
      recipient_phone?: string;
      recipient_address?: string;
      cod_amount?: number;
    }
  ): Promise<{
    success: boolean;
    consignmentId?: string;
    trackingCode?: string;
    trackingUrl?: string;
    error?: string;
    errorBn?: string;
  }> => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) {
      return {
        success: false,
        error: 'Order not found in state',
        errorBn: 'অর্ডারটি খুঁজে পাওয়া যায়নি।',
      };
    }

    // Double-booking check: prevent duplicate consignments if already booked
    if (
      targetOrder.courierInfo?.consignmentId ||
      (targetOrder.trackingNumber &&
        targetOrder.trackingNumber !== 'PENDING' &&
        targetOrder.status === 'Shipped')
    ) {
      const existingId = targetOrder.courierInfo?.consignmentId || targetOrder.trackingNumber;
      return {
        success: false,
        error: `Order already dispatched with consignment: ${existingId}`,
        errorBn: `এই অর্ডারটির জন্য ইতিমধ্যে কুরিয়ার বুকিং সম্পন্ন হয়েছে (কনসাইনমেন্ট: ${existingId})। ডুপ্লিকেট বুকিং প্রতিরোধ করা হয়েছে।`,
      };
    }

    const finalRecipientName = (overrides?.recipient_name || targetOrder.customerName || '').trim();
    const rawPhone = overrides?.recipient_phone || targetOrder.phone || '';
    const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
    const finalAddress = (
      overrides?.recipient_address ||
      `${targetOrder.address.fullAddress.trim()}${
        targetOrder.address.area ? ', ' + targetOrder.address.area.trim() : ''
      }, ${targetOrder.address.district.trim()}`
    ).trim().substring(0, 250);

    // Customer & address validation before booking
    if (!finalRecipientName || finalRecipientName.length < 2) {
      return {
        success: false,
        error: 'Recipient customer name is missing or too short',
        errorBn: 'গ্রাহকের নাম অসম্পূর্ণ বা অনুপস্থিত (কমপক্ষে ২ অক্ষর আবশ্যক)।',
      };
    }

    if (cleanPhone.length < 11) {
      return {
        success: false,
        error: 'Recipient phone number must be a valid 11-digit mobile number',
        errorBn: 'গ্রাহকের ফোন নম্বর সঠিক নয় (১১ ডিজিটের মোবাইল নম্বর আবশ্যক)।',
      };
    }

    if (!finalAddress || finalAddress.length < 5) {
      return {
        success: false,
        error: 'Recipient delivery address is missing or too short',
        errorBn: 'গ্রাহকের পূর্ণ ডেলিভারি ঠিকানা প্রদান করা আবশ্যক (কমপক্ষে ৫ অক্ষর)।',
      };
    }

    const now = new Date();
    const dateStr =
      now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const courierCfg = courierConfigs.find(c => c.id === courierName);

    // Accurate COD calculation:
    // If cash on delivery, collect totalAmount (or override if modified).
    // If prepaid (bkash, nagad, rocket), COD is 0.
    const codAmount = typeof overrides?.cod_amount === 'number'
      ? Math.max(0, overrides.cod_amount)
      : targetOrder.paymentMethod === 'cod'
      ? Math.max(0, targetOrder.totalAmount)
      : 0;

    let realConsignmentId = '';
    let realTrackingCode = '';
    let realTrackingUrl = '';
    let courierStatus: CourierConsignmentInfo['courierStatus'] = 'Pending Pickup';

    const mapSteadfastStatus = (statusStr: string): CourierConsignmentInfo['courierStatus'] => {
      const lower = (statusStr || '').toLowerCase();
      if (lower.includes('delivered')) return 'Delivered';
      if (lower.includes('return')) return 'Returned';
      if (lower.includes('transit')) return 'In Transit';
      if (lower.includes('out_for_delivery')) return 'Out for Delivery';
      if (lower.includes('in_review') || lower.includes('pending')) return 'Pending Pickup';
      return 'In Transit';
    };

    if (courierName === 'Steadfast') {
      const bookingRes = await bookSteadfastConsignment({
        orderId: targetOrder.id,
        invoice: targetOrder.id,
        recipient_name: finalRecipientName,
        recipient_phone: cleanPhone,
        recipient_address: finalAddress,
        cod_amount: codAmount,
        note: (specialInstructions || targetOrder.customerNote || 'JotPotShop E-Commerce Parcel').substring(0, 250),
      });

      if (!bookingRes.success) {
        return {
          success: false,
          error: bookingRes.error,
          errorBn: bookingRes.errorBn || bookingRes.error || 'Steadfast বুকিং ব্যর্থ হয়েছে।',
        };
      }

      realConsignmentId = String(bookingRes.consignment_id || '');
      realTrackingCode = String(bookingRes.tracking_code || realConsignmentId);
      realTrackingUrl = bookingRes.tracking_url || `https://steadfast.com.bd/t/${realTrackingCode}`;
      courierStatus = mapSteadfastStatus(bookingRes.status || 'in_review');
    } else {
      return {
        success: false,
        error: `${courierName} API integration is not configured. Live booking is currently available via Steadfast Courier.`,
        errorBn: `${courierCfg?.nameBn || courierName}-এর লাইভ API এখনো কনফিগার করা হয়নি। বর্তমানে সরাসরি Steadfast Courier API দিয়ে বুকিং সক্রিয় রয়েছে।`,
      };
    }

    const shippingCharge =
      inferDeliveryZone(targetOrder.address.district || '') === 'chattogram'
        ? courierCfg?.baseChargeDhaka || 80
        : courierCfg?.baseChargeOutside || 120;

    const shippedStep: OrderTimelineStep = {
      status: 'Shipped',
      statusBn: `${courierCfg?.nameBn || courierName}-এ পার্সেল হস্তান্তর সম্পন্ন`,
      date: dateStr,
      completed: true,
      description: `Consignment created with ${courierName}. Tracking: ${realTrackingCode}`,
      descriptionBn: `${courierCfg?.nameBn || courierName} কুরিয়ারে বুকিং সফল হয়েছে। কনসাইনমেন্ট: #${realConsignmentId}, ট্র্যাকিং: ${realTrackingCode}`,
    };

    let updatedOrderObj: Order | null = null;

    await syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId) return ord;

          const updated: Order = {
            ...ord,
            customerName: finalRecipientName,
            phone: cleanPhone,
            address: {
              ...ord.address,
              fullAddress: overrides?.recipient_address || ord.address.fullAddress,
            },
            status: 'Shipped',
            trackingNumber: realTrackingCode,
            courier: courierCfg?.name || courierName,
            courierInfo: {
              courierName,
              courierNameBn: courierCfg?.nameBn || courierName,
              consignmentId: realConsignmentId,
              trackingCode: realTrackingCode,
              trackingUrl: realTrackingUrl,
              courierStatus,
              weightKg,
              codAmount,
              shippingCharge,
              dispatchedDate: dateStr,
              specialInstructions,
              hubName: `${ord.address.district} Hub`,
            },
            timeline: [...ord.timeline.filter(t => t.status !== 'Shipped'), shippedStep],
          };
          updatedOrderObj = updated;
          return updated;
        }),
      orderId
    );

    if (updatedOrderObj) {
      await saveSingleOrderToFirestore(updatedOrderObj);
    }

    return {
      success: true,
      consignmentId: realConsignmentId,
      trackingCode: realTrackingCode,
      trackingUrl: realTrackingUrl,
    };
  };

  const updateCourierStatus = async (orderId: string, courierStatus: any): Promise<FirestoreWriteResult> => {
    const now = new Date();
    const dateStr =
      now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId || !ord.courierInfo) return ord;

          let newOrderStatus: OrderStatus = ord.status;
          let stepDesc = '';
          let stepDescBn = '';

          if (courierStatus === 'In Transit') {
            newOrderStatus = 'Shipped';
            stepDesc = 'Parcel is moving between hubs';
            stepDescBn = 'পার্সেলটি কুরিয়ার হাবে ট্রানজিটে আছে';
          } else if (courierStatus === 'Out for Delivery') {
            newOrderStatus = 'Out for Delivery';
            stepDesc = 'Rider is on the way to customer address';
            stepDescBn = 'রাইডার ডেলিভারি সম্পন্ন করতে রওয়ানা দিয়েছে';
          } else if (courierStatus === 'Delivered') {
            newOrderStatus = 'Delivered';
            stepDesc = 'Successfully delivered & COD collected';
            stepDescBn = 'পণ্য সফলভাবে পৌঁছে দেওয়া হয়েছে ও ক্যাশ গ্রহণ করা হয়েছে';
          } else if (courierStatus === 'Returned') {
            newOrderStatus = 'Returned';
            stepDesc = 'Customer rejected parcel. Returning to hub';
            stepDescBn = 'গ্রাহক গ্রহণ করেননি। পার্সেল ফেরত আসছে';
          }

          const newStep: OrderTimelineStep = {
            status: newOrderStatus,
            statusBn:
              newOrderStatus === 'Delivered'
                ? 'সফল ডেলিভারি সম্পন্ন'
                : newOrderStatus === 'Out for Delivery'
                ? 'ডেলিভারিতে বের হয়েছে'
                : newOrderStatus === 'Returned'
                ? 'পার্সেল রিটার্ন'
                : 'ট্রানজিটে আছে',
            date: dateStr,
            completed: true,
            description: stepDesc,
            descriptionBn: stepDescBn,
          };

          return {
            ...ord,
            status: newOrderStatus,
            paymentStatus: newOrderStatus === 'Delivered' ? 'Paid' : ord.paymentStatus,
            courierInfo: {
              ...ord.courierInfo,
              courierStatus,
            },
            timeline: [...ord.timeline.filter(t => t.status !== newOrderStatus), newStep],
          };
        }),
      orderId
    );
  };

  const getStatusLabelBn = (status: OrderStatus): string => {
    switch (status) {
      case 'Pending': return 'নতুন অর্ডার';
      case 'Confirmed': return 'নিশ্চিত করা হয়েছে';
      case 'Processing': return 'প্রসেসিং চলছে';
      case 'Packed': return 'প্যাকিং সম্পন্ন';
      case 'Shipped': return 'শিপড / কুরিয়ারে দেওয়া হয়েছে';
      case 'Out for Delivery': return 'ডেলিভারির পথে';
      case 'Delivered': return 'ডেলিভারি সম্পন্ন';
      case 'On Hold': return 'হোল্ডে রাখা হয়েছে';
      case 'Cancelled': return 'বাতিল করা হয়েছে';
      case 'Returned': return 'রিটার্ন হয়েছে';
      default: return status;
    }
  };

  const refreshOrderAuditLogs = async () => {
    if (adminUser?.role !== 'SUPER_ADMIN' && currentRole !== 'SUPER_ADMIN') return;
    const logs = await fetchOrderAuditLogsFromFirestore();
    setOrderAuditLogs(logs);
  };

  const appendOrderAuditLog = async (
    entry: Omit<OrderAuditLogEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole' | 'actorUid' | 'actorEmail'>
  ) => {
    const actorName = adminUser?.name || currentRole;
    const actorRole = adminUser?.role || currentRole;
    const fullEntry: OrderAuditLogEntry = {
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      ...entry,
      actorName,
      actorRole,
      actorUid: adminUser?.id || user.uid,
      actorEmail: adminUser?.email || MASTER_SUPER_ADMIN_EMAIL,
      timestamp: new Date().toISOString(),
    };
    const res = await saveOrderAuditLogToFirestore(fullEntry, adminUser?.email || MASTER_SUPER_ADMIN_EMAIL);
    if (res.success) {
      setOrderAuditLogs(prev => [fullEntry, ...prev]);
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    reason?: string
  ): Promise<FirestoreWriteResult> => {
    const existing = orders.find(o => o.id === orderId);
    const prevStatus = existing?.status;
    const actorName = adminUser?.name || currentRole;
    const actorRole = adminUser?.role || currentRole;
    const actorUid = adminUser?.id || auth.currentUser?.uid || '';
    const now = new Date();
    const dateStr =
      now.toLocaleDateString('en-GB') +
      ' ' +
      now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const trimmedNote = reason?.trim() || '';

    const res = await syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId) return ord;

          const statusBn = getStatusLabelBn(status);
          const desc = trimmedNote
            ? `Status changed to ${status} by ${actorName}. Note: ${trimmedNote}`
            : `Status updated to ${status} by ${actorName}`;
          const descBn = trimmedNote
            ? `স্ট্যাটাস "${statusBn}" এ পরিবর্তন করেছেন ${actorName}। নোট: ${trimmedNote}`
            : `স্ট্যাটাস "${statusBn}" এ আপডেট করেছেন ${actorName}`;

          const updatedStep: OrderTimelineStep = {
            status,
            statusBn,
            date: dateStr,
            completed: true,
            description: desc,
            descriptionBn: descBn,
            actor: actorName,
            actorRole,
            ...(actorUid ? { actorUid } : {}),
            isoTimestamp: now.toISOString(),
            ...(trimmedNote ? { note: trimmedNote } : {}),
          };

          // Preserve full status history chronologically by appending each update
          const priorTimeline = Array.isArray(ord.timeline) ? ord.timeline : [];
          const updatedTimeline = [...priorTimeline, updatedStep];

          return {
            ...ord,
            status,
            cancelReason: status === 'Cancelled' ? trimmedNote || ord.cancelReason : ord.cancelReason,
            holdReason: status === 'On Hold' ? trimmedNote || ord.holdReason : ord.holdReason,
            timeline: updatedTimeline,
            paymentStatus:
              status === 'Delivered' && ord.paymentMethod === 'cod'
                ? 'Paid'
                : ord.paymentStatus,
          };
        }),
      orderId
    );

    if (res.success && existing) {
      appendOrderAuditLog({
        orderId,
        customerName: existing.customerName,
        action: 'status_change',
        previousValue: prevStatus,
        newValue: status,
        reason: trimmedNote || undefined,
      }).catch(() => {});
    }
    return res;
  };

  const updateOrderTrackingInfo = async (
    orderId: string,
    info: {
      courierName?: string;
      consignmentId?: string;
      trackingCode?: string;
      trackingUrl?: string;
      courierStatus?: string;
      note?: string;
    }
  ): Promise<FirestoreWriteResult> => {
    const existing = orders.find(o => o.id === orderId);
    const actorName = adminUser?.name || currentRole;
    const actorRole = adminUser?.role || currentRole;
    const actorUid = adminUser?.id || auth.currentUser?.uid || '';
    const now = new Date();
    const dateStr =
      now.toLocaleDateString('en-GB') +
      ' ' +
      now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const cleanCourier = (info.courierName ?? '').trim();
    const cleanCid = (info.consignmentId ?? '').trim();
    const cleanCode = (info.trackingCode ?? '').trim();
    const cleanUrl = (info.trackingUrl ?? '').trim();
    const cleanNote = (info.note ?? '').trim();

    const safeUrl =
      cleanUrl && /^https?:\/\//i.test(cleanUrl)
        ? cleanUrl
        : cleanCourier.toLowerCase().includes('steadfast') && cleanCode
          ? `https://steadfast.com.bd/t/${encodeURIComponent(cleanCode)}`
          : cleanUrl
            ? ''
            : '';

    const courierNameBnMap: Record<string, string> = {
      Steadfast: 'স্টেডফাস্ট কুরিয়ার',
      RedX: 'রেডএক্স',
      Pathao: 'পাঠাও কুরিয়ার',
      Paperfly: 'পেপারফ্লাই',
      Sundarban: 'সুন্দরবন কুরিয়ার',
      eCourier: 'ই-কুরিয়ার',
    };

    const res = await syncOrders(
      prev =>
        prev.map(ord => {
          if (ord.id !== orderId) return ord;

          const effectiveCourier = cleanCourier || ord.courierInfo?.courierName || ord.courier || 'Steadfast';
          const effectiveCid = info.consignmentId !== undefined ? cleanCid : ord.courierInfo?.consignmentId || '';
          const effectiveCode = info.trackingCode !== undefined ? cleanCode : ord.courierInfo?.trackingCode || ord.trackingNumber || '';
          const effectiveUrl =
            info.trackingUrl !== undefined
              ? safeUrl
              : ord.courierInfo?.trackingUrl || safeUrl || '';
          const effectiveCourierStatus =
            (info.courierStatus as NonNullable<Order['courierInfo']>['courierStatus']) ||
            ord.courierInfo?.courierStatus ||
            'Pending Pickup';

          const nextCourierInfo: NonNullable<Order['courierInfo']> = {
            courierName: (effectiveCourier || 'Steadfast') as NonNullable<Order['courierInfo']>['courierName'],
            courierNameBn:
              courierNameBnMap[effectiveCourier] ||
              ord.courierInfo?.courierNameBn ||
              effectiveCourier,
            consignmentId: effectiveCid,
            trackingCode: effectiveCode,
            trackingUrl: effectiveUrl,
            courierStatus: effectiveCourierStatus,
            weightKg: ord.courierInfo?.weightKg ?? 0.5,
            codAmount:
              ord.courierInfo?.codAmount ??
              (ord.paymentMethod === 'cod' && ord.paymentStatus !== 'Paid' ? ord.totalAmount : 0),
            shippingCharge: ord.courierInfo?.shippingCharge ?? ord.deliveryFee ?? 0,
            dispatchedDate: ord.courierInfo?.dispatchedDate || dateStr,
            ...(cleanNote
              ? { specialInstructions: cleanNote }
              : ord.courierInfo?.specialInstructions
                ? { specialInstructions: ord.courierInfo.specialInstructions }
                : {}),
            ...(ord.courierInfo?.hubName ? { hubName: ord.courierInfo.hubName } : {}),
          };

          const priorTimeline = Array.isArray(ord.timeline) ? ord.timeline : [];
          const trackingParts = [
            effectiveCourier ? `Courier: ${effectiveCourier}` : '',
            effectiveCid ? `CID: ${effectiveCid}` : '',
            effectiveCode ? `Code: ${effectiveCode}` : '',
          ].filter(Boolean);

          const noteEntry: OrderTimelineStep | null =
            cleanNote || trackingParts.length > 0
              ? {
                  status: ord.status,
                  statusBn: getStatusLabelBn(ord.status),
                  date: dateStr,
                  completed: true,
                  description: cleanNote
                    ? `Tracking updated (${trackingParts.join(', ')}). Note: ${cleanNote}`
                    : `Tracking info updated (${trackingParts.join(', ')}) by ${actorName}.`,
                  descriptionBn: cleanNote
                    ? `ট্র্যাকিং তথ্য আপডেট (${trackingParts.join(', ')})। নোট: ${cleanNote}`
                    : `ট্র্যাকিং তথ্য আপডেট করেছেন ${actorName} (${trackingParts.join(', ')})।`,
                  actor: actorName,
                  actorRole,
                  ...(actorUid ? { actorUid } : {}),
                  isoTimestamp: now.toISOString(),
                  ...(cleanNote ? { note: cleanNote } : {}),
                }
              : null;

          return {
            ...ord,
            courier: effectiveCourier,
            trackingNumber: effectiveCode,
            courierInfo: nextCourierInfo,
            timeline: noteEntry ? [...priorTimeline, noteEntry] : priorTimeline,
          };
        }),
      orderId
    );

    if (res.success && existing) {
      appendOrderAuditLog({
        orderId,
        customerName: existing.customerName,
        action: 'note_updated',
        newValue: [cleanCourier, cleanCid && `CID:${cleanCid}`, cleanCode && `Code:${cleanCode}`, cleanNote]
          .filter(Boolean)
          .join(' | ')
          .slice(0, 200),
        reason: cleanNote || 'Courier tracking updated',
      }).catch(() => {});
    }
    return res;
  };

  const updateOrderAdminNotes = async (
    orderId: string,
    notes: string
  ): Promise<FirestoreWriteResult> => {
    const existing = orders.find(o => o.id === orderId);
    const res = await syncOrders(
      prev => prev.map(ord => (ord.id === orderId ? { ...ord, adminNotes: notes } : ord)),
      orderId
    );
    if (res.success && existing) {
      appendOrderAuditLog({
        orderId,
        customerName: existing.customerName,
        action: 'note_updated',
        newValue: notes.slice(0, 200),
      }).catch(() => {});
    }
    return res;
  };

  const softDeleteOrders = async (
    orderIds: string[],
    reason = ''
  ): Promise<FirestoreWriteResult> => {
    const effectiveRole = adminUser?.role || currentRole;
    if (effectiveRole !== 'SUPER_ADMIN') {
      return {
        success: false,
        error: 'শুধুমাত্র সুপার অ্যাডমিন অর্ডার ডিলিট বা আর্কাইভ করতে পারেন।',
      };
    }
    if (!orderIds || orderIds.length === 0) {
      return { success: false, error: 'কোনো অর্ডার নির্বাচন করা হয়নি।' };
    }
    const idSet = new Set(orderIds);
    const actorName = adminUser?.name || 'Super Admin';
    const actorEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const actorUid = adminUser?.id || user.uid || '';
    const deletedAt = new Date().toISOString();
    const targetOrders = orders.filter(o => idSet.has(o.id));
    const nextOrders = orders.map(ord =>
      idSet.has(ord.id)
        ? {
            ...ord,
            isDeleted: true,
            deletedAt,
            deletedBy: actorName,
            deletedByUid: actorUid,
            deletedByEmail: actorEmail,
            deleteReason: reason.trim() || undefined,
          }
        : ord
    );

    const res = await saveOrdersToFirestore(nextOrders, actorEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `অর্ডার আর্কাইভ ব্যর্থ: ${res.error}` : `Archive failed: ${res.error}`, 'error');
      return res;
    }

    await Promise.all(
      nextOrders
        .filter(o => idSet.has(o.id))
        .map(o => saveSingleOrderToFirestore(o).catch(() => {}))
    );

    setOrders(nextOrders);
    localStorage.setItem('jps_orders', JSON.stringify(nextOrders));

    for (const target of targetOrders) {
      appendOrderAuditLog({
        orderId: target.id,
        customerName: target.customerName,
        action: orderIds.length > 1 ? 'bulk_soft_delete' : 'soft_delete',
        previousValue: target.status,
        newValue: 'archived',
        reason: reason.trim() || undefined,
      }).catch(() => {});
    }

    showToast(
      language === 'bn'
        ? `${targetOrders.length}টি অর্ডার আর্কাইভে সরানো হয়েছে।`
        : `${targetOrders.length} order(s) moved to archive.`,
      'success'
    );
    return { success: true };
  };

  const restoreOrders = async (orderIds: string[]): Promise<FirestoreWriteResult> => {
    const effectiveRole = adminUser?.role || currentRole;
    if (effectiveRole !== 'SUPER_ADMIN') {
      return {
        success: false,
        error: 'শুধুমাত্র সুপার অ্যাডমিন অর্ডার রিস্টোর করতে পারেন।',
      };
    }
    if (!orderIds || orderIds.length === 0) return { success: false, error: 'কোনো অর্ডার নির্বাচন করা হয়নি।' };
    const idSet = new Set(orderIds);
    const actorEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const targetOrders = orders.filter(o => idSet.has(o.id));
    const nextOrders = orders.map(ord => {
      if (!idSet.has(ord.id)) return ord;
      const copy: Order = { ...ord, isDeleted: false };
      delete copy.deletedAt;
      delete copy.deletedBy;
      delete copy.deletedByUid;
      delete copy.deletedByEmail;
      delete copy.deleteReason;
      return copy;
    });

    const res = await saveOrdersToFirestore(nextOrders, actorEmail);
    if (!res.success) return res;

    await Promise.all(
      nextOrders
        .filter(o => idSet.has(o.id))
        .map(o => saveSingleOrderToFirestore(o).catch(() => {}))
    );
    setOrders(nextOrders);
    localStorage.setItem('jps_orders', JSON.stringify(nextOrders));

    for (const target of targetOrders) {
      appendOrderAuditLog({
        orderId: target.id,
        customerName: target.customerName,
        action: 'restore',
        previousValue: 'archived',
        newValue: target.status,
      }).catch(() => {});
    }
    showToast(
      language === 'bn' ? `${targetOrders.length}টি অর্ডার পুনরুদ্ধার হয়েছে।` : `${targetOrders.length} order(s) restored.`,
      'success'
    );
    return { success: true };
  };

  const permanentDeleteOrder = async (
    orderId: string,
    reason = ''
  ): Promise<FirestoreWriteResult> => {
    const effectiveRole = adminUser?.role || currentRole;
    if (effectiveRole !== 'SUPER_ADMIN') {
      return {
        success: false,
        error: 'শুধুমাত্র সুপার অ্যাডমিন স্থায়ীভাবে অর্ডার ডিলিট করতে পারেন।',
      };
    }
    const target = orders.find(o => o.id === orderId);
    const actorEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const nextOrders = orders.filter(o => o.id !== orderId);
    const ledgerRes = await saveOrdersToFirestore(nextOrders, actorEmail);
    if (!ledgerRes.success) return ledgerRes;

    const docRes = await deleteOrderDocPermanentlyFromFirestore(orderId, actorEmail);
    if (!docRes.success) {
      console.warn('Order individual doc delete warning:', docRes.error);
    }

    setOrders(nextOrders);
    localStorage.setItem('jps_orders', JSON.stringify(nextOrders));
    await appendOrderAuditLog({
      orderId,
      customerName: target?.customerName,
      action: 'permanent_delete',
      previousValue: target?.isDeleted ? 'archived' : target?.status,
      newValue: 'permanently_deleted',
      reason: reason.trim() || undefined,
    });
    showToast(
      language === 'bn' ? `অর্ডার #${orderId} স্থায়ীভাবে মুছে ফেলা হয়েছে।` : `Order #${orderId} permanently deleted.`,
      'success'
    );
    return { success: true };
  };

  const findOrderById = (orderId: string) => {
    const cleanId = orderId.trim().toUpperCase();
    return orders.find(
      o =>
        o.id.toUpperCase() === cleanId ||
        o.trackingNumber.toUpperCase() === cleanId ||
        (o.courierInfo && o.courierInfo.consignmentId.toUpperCase() === cleanId)
    );
  };

  // Products CRUD with auto-occasion tagging, robust async Firestore persistence, and safe deferred R2 cleanup
  const addProduct = async (product: Product): Promise<{ success: boolean; error?: string }> => {
    const activeAdminEmail = adminUser?.email || 'mdmahmudulhashan0@gmail.com';
    const finalProduct: Product = {
      ...product,
      needTags:
        product.needTags && product.needTags.length > 0
          ? product.needTags
          : detectProductOccasions(product),
    };

    const next = [finalProduct, ...products.filter(p => p.id !== finalProduct.id)];
    const saveRes = await saveProductsToFirestore(next, activeAdminEmail);
    if (!saveRes.success) {
      return { success: false, error: saveRes.error };
    }

    // Sync individual product document (awaited for consistency on /product/:id direct links)
    await saveSingleProductToFirestore(finalProduct, activeAdminEmail).catch(() => {});

    setProducts(next);
    localStorage.setItem('jps_products', JSON.stringify(next));
    return { success: true };
  };

  const updateProduct = async (updated: Product): Promise<{ success: boolean; error?: string }> => {
    const activeAdminEmail = adminUser?.email || 'mdmahmudulhashan0@gmail.com';
    const previousProduct = products.find(p => p.id === updated.id);
    const finalProduct: Product = {
      ...updated,
      needTags:
        updated.needTags && updated.needTags.length > 0
          ? updated.needTags
          : detectProductOccasions(updated),
    };

    const next = products.map(p => (p.id === finalProduct.id ? finalProduct : p));
    const saveRes = await saveProductsToFirestore(next, activeAdminEmail);
    if (!saveRes.success) {
      return { success: false, error: saveRes.error };
    }

    // Sync individual product document before cleaning up any replaced/removed R2 images
    await saveSingleProductToFirestore(finalProduct, activeAdminEmail).catch(() => {});

    setProducts(next);
    localStorage.setItem('jps_products', JSON.stringify(next));

    // Deferred cleanup: delete removed R2 objects ONLY after Firestore save succeeded
    if (previousProduct) {
      const remainingUrls = new Set(finalProduct.images || []);
      const allUrlsStillUsedAcrossCatalog = next.flatMap(p => p.images || []);
      const removedMeta = (previousProduct.productImages || []).filter(
        m => m.imageUrl && !remainingUrls.has(m.imageUrl)
      );
      const removedMetaUrls = new Set(removedMeta.map(m => m.imageUrl));
      const removedPlainUrls = (previousProduct.images || []).filter(
        url => url && !remainingUrls.has(url) && !removedMetaUrls.has(url)
      );

      if (removedMeta.length > 0 || removedPlainUrls.length > 0) {
        import('../lib/r2Storage').then(({ deleteProductR2ObjectAndMeta }) => {
          removedMeta.forEach(meta => {
            deleteProductR2ObjectAndMeta({
              objectKey: meta.objectKey,
              imageUrl: meta.imageUrl,
              thumbnailKey: meta.thumbnailKey,
              imageId: meta.imageId,
              remainingUrlsInUse: allUrlsStillUsedAcrossCatalog,
            }).catch(() => {});
          });
          removedPlainUrls.forEach(url => {
            deleteProductR2ObjectAndMeta({
              imageUrl: url,
              remainingUrlsInUse: allUrlsStillUsedAcrossCatalog,
            }).catch(() => {});
          });
        }).catch(() => {});
      }
    }

    return { success: true };
  };

  const deleteProduct = async (id: string): Promise<{ success: boolean; error?: string }> => {
    const activeAdminEmail = adminUser?.email || 'mdmahmudulhashan0@gmail.com';
    const targetProduct = products.find(p => p.id === id);
    const next = products.filter(p => p.id !== id);
    const saveRes = await saveProductsToFirestore(next, activeAdminEmail);
    if (!saveRes.success) {
      return { success: false, error: saveRes.error };
    }

    const delDocRes = await deleteSingleProductFromFirestore(id, activeAdminEmail).catch(() => ({ success: false }));

    setProducts(next);
    localStorage.setItem('jps_products', JSON.stringify(next));

    // Delete R2 images only after Firestore product deletion succeeds (never touches legacy Firebase Storage URLs)
    if (targetProduct && delDocRes?.success !== false) {
      const remainingAcrossCatalog = next.flatMap(p => p.images || []);
      import('../lib/r2Storage').then(({ deleteProductR2ObjectAndMeta }) => {
        const metaUrls = new Set<string>();
        (targetProduct.productImages || []).forEach(meta => {
          metaUrls.add(meta.imageUrl);
          deleteProductR2ObjectAndMeta({
            objectKey: meta.objectKey,
            imageUrl: meta.imageUrl,
            thumbnailKey: meta.thumbnailKey,
            imageId: meta.imageId,
            remainingUrlsInUse: remainingAcrossCatalog,
          }).catch(() => {});
        });
        (targetProduct.images || []).forEach(url => {
          if (!metaUrls.has(url)) {
            deleteProductR2ObjectAndMeta({
              imageUrl: url,
              remainingUrlsInUse: remainingAcrossCatalog,
            }).catch(() => {});
          }
        });
      }).catch(() => {});
    }

    return { success: true };
  };

  const bulkDeleteProducts = async (productIds: string[]): Promise<{ success: boolean; error?: string }> => {
    const activeAdminEmail = adminUser?.email || 'mdmahmudulhashan0@gmail.com';
    const idSet = new Set(productIds);
    const deletedProducts = products.filter(p => idSet.has(p.id));
    const next = products.filter(p => !idSet.has(p.id));
    const saveRes = await saveProductsToFirestore(next, activeAdminEmail);
    if (!saveRes.success) {
      return { success: false, error: saveRes.error };
    }

    await Promise.allSettled(productIds.map(id => deleteSingleProductFromFirestore(id, activeAdminEmail)));

    setProducts(next);
    localStorage.setItem('jps_products', JSON.stringify(next));

    const remainingAcrossCatalog = next.flatMap(p => p.images || []);
    if (deletedProducts.length > 0) {
      import('../lib/r2Storage').then(({ deleteProductR2ObjectAndMeta }) => {
        deletedProducts.forEach(prod => {
          const metaUrls = new Set<string>();
          (prod.productImages || []).forEach(meta => {
            metaUrls.add(meta.imageUrl);
            deleteProductR2ObjectAndMeta({
              objectKey: meta.objectKey,
              imageUrl: meta.imageUrl,
              thumbnailKey: meta.thumbnailKey,
              imageId: meta.imageId,
              remainingUrlsInUse: remainingAcrossCatalog,
            }).catch(() => {});
          });
          (prod.images || []).forEach(url => {
            if (!metaUrls.has(url)) {
              deleteProductR2ObjectAndMeta({
                imageUrl: url,
                remainingUrlsInUse: remainingAcrossCatalog,
              }).catch(() => {});
            }
          });
        });
      }).catch(() => {});
    }
    return { success: true };
  };

  const bulkUpdateProducts = async (
    productIds: string[],
    updates: Partial<Product>,
    perProductUpdates?: Record<string, Partial<Product>>
  ): Promise<{ success: boolean; error?: string }> => {
    const activeAdminEmail = adminUser?.email || 'mdmahmudulhashan0@gmail.com';
    const idSet = new Set(productIds);
    const next = products.map(p => {
      if (!idSet.has(p.id)) return p;
      const itemUpdates = perProductUpdates?.[p.id] ? perProductUpdates[p.id] : updates;
      return {
        ...p,
        ...itemUpdates,
        needTags:
          itemUpdates.needTags && itemUpdates.needTags.length > 0
            ? itemUpdates.needTags
            : p.needTags,
      };
    });

    const saveRes = await saveProductsToFirestore(next, activeAdminEmail);
    if (!saveRes.success) {
      return { success: false, error: saveRes.error };
    }

    next
      .filter(p => idSet.has(p.id))
      .forEach(p => {
        saveSingleProductToFirestore(p, activeAdminEmail).catch(() => {});
      });

    setProducts(next);
    localStorage.setItem('jps_products', JSON.stringify(next));
    return { success: true };
  };

  // Complete The Look (Bundles) Operations
  const addBundle = async (newBundle: BundleOffer): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = [newBundle, ...bundles.filter(b => b.id !== newBundle.id)];
    const res = await saveBundlesToFirestore(updated, activeAdminEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `বান্ডেল সংরক্ষণ ব্যর্থ: ${res.error}` : `Bundle save failed: ${res.error}`, 'error');
      return res;
    }
    setBundles(updated);
    localStorage.setItem('jps_bundles', JSON.stringify(updated));
    if (newBundle.isActive !== false) {
      setActiveBundleId(newBundle.id);
    }
    return res;
  };

  const updateBundle = async (updatedBundle: BundleOffer): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = bundles.map(b => (b.id === updatedBundle.id ? updatedBundle : b));
    const res = await saveBundlesToFirestore(updated, activeAdminEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `বান্ডেল আপডেট ব্যর্থ: ${res.error}` : `Bundle update failed: ${res.error}`, 'error');
      return res;
    }
    setBundles(updated);
    localStorage.setItem('jps_bundles', JSON.stringify(updated));
    return res;
  };

  const deleteBundle = async (bundleId: string): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const remaining = bundles.filter(b => b.id !== bundleId);
    const res = await saveBundlesToFirestore(remaining, activeAdminEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `বান্ডেল ডিলিট ব্যর্থ: ${res.error}` : `Bundle delete failed: ${res.error}`, 'error');
      return res;
    }
    setBundles(remaining);
    localStorage.setItem('jps_bundles', JSON.stringify(remaining));
    if (activeBundleId === bundleId) {
      setActiveBundleId(remaining[0]?.id || null);
    }
    return res;
  };

  const setActiveBundleId = (id: string | null) => {
    setActiveBundleIdState(id);
    if (id) {
      localStorage.setItem('jps_active_bundle', id);
    } else {
      localStorage.removeItem('jps_active_bundle');
    }
  };

  const autoGenerateBundle = (): BundleOffer | null => {
    const generated = generateSmartComboBundle(products, bundles);
    if (generated) {
      addBundle(generated);
      return generated;
    }
    return null;
  };

  // Occasions ("আপনার কী প্রয়োজন?") Operations
  const autoAssignNeedTags = (prod: Product): NeedTag[] => {
    return detectProductOccasions(prod);
  };

  const updateProductNeedTags = async (
    productId: string,
    needTags: NeedTag[]
  ): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = products.map(p => (p.id === productId ? { ...p, needTags } : p));
    const res = await saveProductsToFirestore(updated, activeAdminEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `অকেশন ট্যাগ সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setProducts(updated);
    localStorage.setItem('jps_products', JSON.stringify(updated));
    return res;
  };

  const autoTagAllProducts = (): number => {
    let taggedCount = 0;
    const updated = products.map(p => {
      if (!p.needTags || p.needTags.length === 0) {
        taggedCount++;
        return { ...p, needTags: detectProductOccasions(p) };
      }
      return p;
    });
    if (taggedCount > 0) {
      const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
      saveProductsToFirestore(updated, activeAdminEmail).then(res => {
        if (!res.success) {
          showToast(language === 'bn' ? `অটো-ট্যাগ সংরক্ষণ ব্যর্থ: ${res.error}` : `Auto-tag failed: ${res.error}`, 'error');
        }
      });
      setProducts(updated);
      localStorage.setItem('jps_products', JSON.stringify(updated));
    }
    return taggedCount;
  };

  // Helper to switch cart to a specific customer's isolated bag while merging guest items cleanly
  const switchCustomerCart = (customerId: string, registeredCust?: RegisteredCustomer) => {
    const targetCartKey = getCustomerCartStorageKey(customerId);
    const savedCustomerCart = localStorage.getItem(targetCartKey);
    let localCustCart: CartItem[] = [];

    if (savedCustomerCart) {
      try {
        const parsed = JSON.parse(savedCustomerCart);
        if (Array.isArray(parsed) && parsed.length > 0) localCustCart = parsed;
      } catch {}
    }

    const remoteCustCart: CartItem[] =
      Array.isArray(registeredCust?.cart) && registeredCust.cart.length > 0
        ? registeredCust.cart
        : [];

    let guestCart: CartItem[] = [];
    const guestCartStr = localStorage.getItem('jps_cart_guest');
    if (guestCartStr) {
      try {
        const guestParsed = JSON.parse(guestCartStr);
        if (Array.isArray(guestParsed) && guestParsed.length > 0) {
          guestCart = guestParsed;
        }
      } catch {}
    }

    // Prefer saved customer cart base, fall back to remote Firestore cart, then merge guest items without duplicates
    const customerBase = localCustCart.length > 0 ? localCustCart : remoteCustCart;
    const mergedCart = mergeCartItems(customerBase, guestCart, products, bundles);

    // Always clear guest and legacy cart once logged in
    localStorage.removeItem('jps_cart_guest');
    localStorage.removeItem('jps_cart');

    setCart(mergedCart);
    localStorage.setItem(targetCartKey, JSON.stringify(mergedCart));
  };

  // User auth
  const loginUser = (info: { name: string; phone: string; email: string; uid?: string }) => {
    const finalUid = info.uid || `cust-${Date.now()}`;
    const updatedUser: UserState = {
      isLoggedIn: true,
      name: info.name,
      phone: info.phone,
      email: info.email,
      uid: finalUid,
    };
    setUser(updatedUser);
    localStorage.setItem('jps_user', JSON.stringify(updatedUser));
    switchCustomerCart(info.phone || info.email);
  };

  const logoutUser = () => {
    if (user.isLoggedIn && (user.phone || user.email)) {
      const key = getCustomerCartStorageKey(user.phone || user.email);
      localStorage.setItem(key, JSON.stringify(cart));
    }
    setCart([]);
    setAppliedCoupon(null);
    try {
      localStorage.removeItem('jps_applied_coupon_code');
    } catch {}
    localStorage.removeItem('jps_cart_guest');
    localStorage.removeItem('jps_cart');
    localStorage.removeItem('jps_user');
    setActiveChatConversationId(null);
    setConversations([]);
    conversationsRef.current = [];
    try {
      localStorage.removeItem('jps_unified_conversations');
    } catch {}
    logoutFirebaseAuth().catch(() => {});
    setUser({ isLoggedIn: false, name: '', phone: '', email: '', uid: undefined });
  };

  // Real Firebase Auth Customer Registration (no plaintext passwords saved in Firestore!)
  const registerCustomer = async (info: {
    name: string;
    phone: string;
    email?: string;
    password: string;
  }): Promise<{ success: boolean; message: string }> => {
    if (!info.name.trim() || !info.phone.trim() || !info.password) {
      return { success: false, message: 'অনুগ্রহ করে নাম, মোবাইল নম্বর এবং পাসওয়ার্ড প্রদান করুন।' };
    }

    const res = await registerCustomerWithFirebaseAuth({
      name: info.name,
      phone: info.phone,
      email: info.email,
      password: info.password,
      cart: [...cart],
    });

    if (!res.success || !res.customer || !res.uid) {
      return { success: false, message: res.message };
    }

    const newCustomer = stripPasswords(res.customer);
    setRegisteredCustomers(prev => {
      const next = [newCustomer, ...prev.filter(c => c.id !== newCustomer.id)];
      localStorage.setItem('jps_registered_customers', JSON.stringify(next));
      return next;
    });

    const updatedUser: UserState = {
      isLoggedIn: true,
      name: newCustomer.name,
      phone: newCustomer.phone,
      email: newCustomer.email,
      uid: res.uid,
    };
    setUser(updatedUser);
    localStorage.setItem('jps_user', JSON.stringify(updatedUser));
    switchCustomerCart(newCustomer.phone || newCustomer.email, newCustomer);

    return { success: true, message: res.message };
  };

  // Real Firebase Auth Customer Login
  const loginCustomerWithPassword = async (
    identifier: string,
    pass: string
  ): Promise<{ success: boolean; message: string }> => {
    const res = await loginCustomerWithFirebaseAuth(identifier, pass);
    if (!res.success || !res.customer || !res.uid) {
      return { success: false, message: res.message };
    }

    const cleanCust = stripPasswords(res.customer);
    setRegisteredCustomers(prev => {
      const exists = prev.some(c => c.id === cleanCust.id);
      const next = exists
        ? prev.map(c => (c.id === cleanCust.id ? { ...c, ...cleanCust } : c))
        : [cleanCust, ...prev];
      localStorage.setItem('jps_registered_customers', JSON.stringify(next));
      return next;
    });

    const updatedUser: UserState = {
      isLoggedIn: true,
      name: cleanCust.name,
      phone: cleanCust.phone,
      email: cleanCust.email,
      uid: res.uid,
    };
    setUser(updatedUser);
    localStorage.setItem('jps_user', JSON.stringify(updatedUser));
    switchCustomerCart(cleanCust.phone || cleanCust.email, cleanCust);

    return { success: true, message: res.message };
  };

  // Reset Customer Password via Firebase Auth
  const resetCustomerPassword = async (
    identifier: string,
    newPass?: string
  ): Promise<{ success: boolean; message: string }> => {
    return resetCustomerPasswordFirebase(identifier, newPass);
  };

  // Update Customer Profile (/customers/{uid})
  const updateCustomerProfile = async (updates: {
    name: string;
    phone: string;
    email?: string;
  }): Promise<FirestoreWriteResult> => {
    const cleanUpdates = {
      name: updates.name.trim() || user.name,
      phone: updates.phone.trim() || user.phone,
      email: (updates.email || user.email || '').trim(),
    };

    const nextUser = { ...user, ...cleanUpdates };
    setUser(nextUser);
    localStorage.setItem('jps_user', JSON.stringify(nextUser));

    const targetUid = user.isLoggedIn && user.uid ? user.uid : undefined;
    if (targetUid) {
      const base = registeredCustomers.find(c => c.id === targetUid);
      const updatedCustomer: RegisteredCustomer = stripPasswords({
        id: targetUid,
        name: cleanUpdates.name,
        phone: cleanUpdates.phone,
        email: cleanUpdates.email,
        createdAt: base?.createdAt || new Date().toISOString(),
        isGoogleUser: base?.isGoogleUser,
        avatarUrl: base?.avatarUrl,
        status: base?.status || 'active',
        cart: base?.cart || cart,
        addresses: base?.addresses || savedAddresses.filter(a => a.customerUid === targetUid),
      });

      const res = await saveSingleCustomerToFirestore(updatedCustomer);
      if (!res.success) {
        showToast(language === 'bn' ? `প্রোফাইল সেভ ব্যর্থ: ${res.error}` : `Profile save failed: ${res.error}`, 'error');
        return res;
      }

      setRegisteredCustomers(prev => {
        const exists = prev.some(c => c.id === targetUid);
        const next = exists ? prev.map(c => (c.id === targetUid ? updatedCustomer : c)) : [updatedCustomer, ...prev];
        localStorage.setItem('jps_registered_customers', JSON.stringify(next));
        return next;
      });
      return res;
    }
    return { success: false, error: 'লগইন করা অ্যাকাউন্ট পাওয়া যায়নি।' };
  };

  // Admin: Toggle Customer Active / Disabled Status
  const updateCustomerStatus = async (
    customerId: string,
    status: 'active' | 'disabled'
  ): Promise<FirestoreWriteResult> => {
    const activeAdminEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const target = registeredCustomers.find(c => c.id === customerId);
    if (!target) {
      return { success: false, error: 'Customer not found' };
    }
    const updatedCustomer: RegisteredCustomer = stripPasswords({ ...target, status });
    const nextList = registeredCustomers.map(c => (c.id === customerId ? updatedCustomer : c));

    const docRes = await saveSingleCustomerToFirestore(updatedCustomer);
    const ledgerRes = await saveCustomersToFirestore(nextList, activeAdminEmail);
    if (!docRes.success && !ledgerRes.success) {
      const errMsg = docRes.error || ledgerRes.error || 'Failed to update status';
      showToast(language === 'bn' ? `স্ট্যাটাস পরিবর্তন ব্যর্থ: ${errMsg}` : `Failed: ${errMsg}`, 'error');
      return { success: false, error: errMsg };
    }

    setRegisteredCustomers(nextList);
    localStorage.setItem('jps_registered_customers', JSON.stringify(nextList));
    showToast(
      status === 'active'
        ? language === 'bn'
          ? 'কাস্টমার অ্যাকাউন্ট সক্রিয় করা হয়েছে।'
          : 'Customer account activated.'
        : language === 'bn'
        ? 'কাস্টমার অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে।'
        : 'Customer account disabled.',
      'success'
    );
    return { success: true };
  };

  // Toggle Automated Support Reply (backward-compatible key: enableAiSalesAgent)
  const toggleAiSalesAgent = async (enabled?: boolean): Promise<FirestoreWriteResult> => {
    const nextVal = enabled !== undefined ? enabled : !liveChatSettings.enableAiSalesAgent;
    return updateLiveChatSettings({ enableAiSalesAgent: nextVal });
  };

  // Send Customer Chat Message (strictly UID-isolated, deduplicated, real Firestore confirmation)
  const sendCustomerChatMessage = async (
    text: string,
    channel: MessageChannel = 'livechat',
    customerDetails?: {
      name?: string;
      phone?: string;
      email?: string;
      clientMessageId?: string;
      attachmentUrl?: string;
      attachmentName?: string;
      attachmentType?: string;
      skipAutomatedReply?: boolean;
    }
  ): Promise<FirestoreWriteResult> => {
    const cleanText = String(text || '').trim();
    const hasAttachment = Boolean(customerDetails?.attachmentUrl);
    if (!cleanText && !hasAttachment) {
      return { success: false, error: 'খালি মেসেজ পাঠানো যাবে না।' };
    }

    if (!user.isLoggedIn || !user.uid) {
      return {
        success: false,
        error:
          language === 'bn'
            ? 'সরাসরি চ্যাটে মেসেজ পাঠাতে অনুগ্রহ করে লগইন করুন।'
            : 'Please sign in to send live chat messages.',
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        success: false,
        error:
          language === 'bn'
            ? 'ইন্টারনেট সংযোগ নেই। সংযোগ ফিরে এলে আবার চেষ্টা করুন।'
            : 'You are offline. Please reconnect and retry.',
      };
    }

    const currentCustUid = user.uid;
    const custName = (customerDetails?.name || user.name || 'গ্রাহক').trim();
    const custPhone = (customerDetails?.phone || user.phone || '').trim();
    const custEmail = (customerDetails?.email || user.email || '').trim();
    const now = new Date();
    const nowIso = now.toISOString();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const clientMsgId = customerDetails?.clientMessageId || createClientMessageId('cust');

    const newMsg: UnifiedMessage = {
      id: clientMsgId,
      clientMessageId: clientMsgId,
      sender: 'customer',
      senderName: custName,
      isAutomated: false,
      text: cleanText || (customerDetails?.attachmentName ? `[ছবি: ${customerDetails.attachmentName}]` : '[ছবি]'),
      timestamp: timeStr,
      createdAt: nowIso,
      status: 'sent',
      ...(customerDetails?.attachmentUrl ? { attachmentUrl: customerDetails.attachmentUrl } : {}),
      ...(customerDetails?.attachmentName ? { attachmentName: customerDetails.attachmentName } : {}),
      ...(customerDetails?.attachmentType ? { attachmentType: customerDetails.attachmentType } : {}),
    };

    const currentList = conversationsRef.current;
    const existing = currentList.find(
      c => c.channel === channel && c.customerUid === currentCustUid
    );

    const targetConvId = existing?.id || `conv-${currentCustUid}`;
    const alreadyExists = Boolean(
      existing?.messages?.some(m => m.id === clientMsgId || m.clientMessageId === clientMsgId)
    );

    const nextStatus: UnifiedConversation['status'] =
      existing?.status === 'waiting' ? 'waiting' : 'open';

    const optimisticConv: UnifiedConversation = existing
      ? {
          ...existing,
          customerUid: currentCustUid,
          customerName: custName || existing.customerName,
          customerPhone: custPhone || existing.customerPhone,
          customerEmail: custEmail || existing.customerEmail,
          unreadCount: alreadyExists ? existing.unreadCount : (existing.unreadCount || 0) + 1,
          lastMessage: newMsg.text,
          lastMessageTime: 'এইমাত্র',
          updatedAt: nowIso,
          status: nextStatus,
          messages: dedupeMessages([...(existing.messages || []), { ...newMsg, status: 'sending' }]),
        }
      : {
          id: targetConvId,
          customerUid: currentCustUid,
          channel,
          customerName: custName,
          ...(custPhone ? { customerPhone: custPhone } : {}),
          ...(custEmail ? { customerEmail: custEmail } : {}),
          unreadCount: 1,
          lastMessage: newMsg.text,
          lastMessageTime: 'এইমাত্র',
          updatedAt: nowIso,
          status: 'open',
          messages: [{ ...newMsg, status: 'sending' }],
        };

    const persistedConv: UnifiedConversation = {
      ...optimisticConv,
      messages: dedupeMessages([...(existing?.messages || []), newMsg]),
    };

    // Show optimistic sending state immediately
    setConversations(prev => mergeConversationsSafely([optimisticConv], prev));

    // Persist to Firestore (NO side effects inside state updater, NO silent swallow!)
    const saveRes = await saveSingleConversationToFirestore(
      persistedConv,
      custEmail || 'customer@jotpotshop.com'
    );

    if (!saveRes.success) {
      const failedConv: UnifiedConversation = {
        ...optimisticConv,
        messages: optimisticConv.messages.map(m =>
          m.id === clientMsgId || m.clientMessageId === clientMsgId
            ? { ...m, status: 'failed' }
            : m
        ),
      };
      setConversations(prev => mergeConversationsSafely([failedConv], prev));
      return saveRes;
    }

    setConversations(prev => mergeConversationsSafely([persistedConv], prev));

    // Trigger automated first-response support only when enabled, not waiting for human, and text query exists
    const shouldTryAutomated =
      !customerDetails?.skipAutomatedReply &&
      liveChatSettings.enableAiSalesAgent !== false &&
      persistedConv.status !== 'waiting' &&
      Boolean(cleanText);

    if (shouldTryAutomated) {
      const history = persistedConv.messages.slice(-6).map(m => ({
        sender: m.sender as 'customer' | 'ai' | 'staff',
        text: m.text,
      }));

      const productsCatalog = products
        .filter(p => p.isPublished !== false)
        .slice(0, 35)
        .map(p => ({
          id: p.id,
          name: p.name,
          nameBn: p.nameBn,
          category: p.category,
          subcategory: p.subcategory,
          price: p.price,
          oldPrice: p.oldPrice,
          stock: p.stock,
          description: p.description?.slice(0, 160),
          image: p.images?.[0],
          colors: p.colors?.slice(0, 6),
          sizes: p.sizes?.slice(0, 6),
        }));

      const ownCustomerOrders = orders
        .filter(o => !o.isDeleted && o.customerUid === currentCustUid)
        .slice(0, 5)
        .map(o => ({
          orderId: o.id,
          status: o.status,
          totalAmount: o.totalAmount,
          paymentMethod: o.paymentMethod,
          paymentStatus: o.paymentStatus,
          trackingNumber: o.trackingNumber !== 'PENDING' ? o.trackingNumber : undefined,
          courier: o.courier,
          trackingUrl: o.courierInfo?.trackingUrl,
          orderDate: o.orderDate,
        }));

      try {
        const res = await fetch('/api/ai-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: cleanText,
            conversationHistory: history,
            customerInfo: {
              name: custName,
              isAuthenticated: true,
            },
            customerOrders: ownCustomerOrders,
            cartSummary: {
              itemCount: cartItemCount,
              subtotal: cartSubtotal,
              items: cart.slice(0, 10).map(ci => ({
                name: ci.product.nameBn || ci.product.name,
                quantity: ci.quantity,
                price: ci.product.price,
              })),
            },
            productsCatalog,
            storeSettings: {
              storeName: websiteSettings.storeName,
              hotline: websiteSettings.hotline,
              deliveryChattogramFee: deliverySettings.chattogramFee,
              deliveryOutsideChattogramFee:
                deliverySettings.outsideChattogramFee ?? deliverySettings.outsideDhakaFee,
              deliveryChattogramDays: deliverySettings.chattogramDays || '২৪–৪৮ ঘণ্টা',
              deliveryOutsideChattogramDays:
                deliverySettings.outsideChattogramDays ||
                deliverySettings.outsideDhakaDays ||
                '৩–৫ দিন',
              freeDeliveryThreshold: getEffectiveFreeDeliveryThreshold(deliverySettings),
              chattogramFreeDeliveryOffer: deliverySettings.chattogramFreeDeliveryOffer,
              businessHours: liveChatSettings.supportHours || helpCenterSettings.businessHoursBn,
            },
          }),
        });

        const data = (await res.json().catch(() => null)) as Record<string, any> | null;
        if (res.ok && data && data.reply) {
          const replyNow = new Date();
          const autoMsg: UnifiedMessage = {
            id: createClientMessageId('auto'),
            sender: 'ai',
            senderName: 'স্বয়ংক্রিয় সহায়তা',
            isAutomated: true,
            text: String(data.reply),
            timestamp: replyNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            createdAt: replyNow.toISOString(),
            status: 'sent',
            productId: data.suggestedProduct?.id,
            productName: data.suggestedProduct?.name,
            productPrice: data.suggestedProduct?.price,
            productImage: data.suggestedProduct?.image,
            suggestedProducts: Array.isArray(data.suggestedProducts)
              ? data.suggestedProducts
              : undefined,
            proposedBagAction: data.proposedBagAction || undefined,
            openBag: Boolean(data.openBag),
            openCheckout: Boolean(data.openCheckout),
            isHandoverNotice: Boolean(data.transferToHuman),
            isError: Boolean(data.aiUnavailable),
          };

          const latestConv =
            conversationsRef.current.find(c => c.id === targetConvId) || persistedConv;
          const withAutoReply: UnifiedConversation = {
            ...latestConv,
            lastMessage: autoMsg.text,
            lastMessageTime: 'এইমাত্র',
            updatedAt: replyNow.toISOString(),
            status: data.transferToHuman ? 'waiting' : latestConv.status,
            messages: dedupeMessages([...(latestConv.messages || []), autoMsg]),
          };
          setConversations(prev => mergeConversationsSafely([withAutoReply], prev));
          await saveSingleConversationToFirestore(
            withAutoReply,
            custEmail || 'support@jotpotshop.com'
          );
        } else if (res.status === 503 || res.status === 429 || !res.ok) {
          // Honest escalation — NEVER fabricate a fake support answer when backend fails
          const fallbackNow = new Date();
          const noticeText =
            (data && typeof data.reply === 'string' && data.reply) ||
            `আপনার বার্তাটি আমাদের কাস্টমার সাপোর্ট টিমের কাছে সংরক্ষিত হয়েছে। স্বয়ংক্রিয় উত্তর এই মুহূর্তে চালু না থাকায় একজন প্রতিনিধি শীঘ্রই এখানে উত্তর দেবেন। জরুরি প্রয়োজনে কল করুন: ${websiteSettings.hotline || '01800-568768'}।`;
          const noticeMsg: UnifiedMessage = {
            id: createClientMessageId('notice'),
            sender: 'ai',
            senderName: 'সাপোর্ট নোটিশ',
            isAutomated: true,
            text: noticeText,
            timestamp: fallbackNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            createdAt: fallbackNow.toISOString(),
            status: 'sent',
            isHandoverNotice: true,
          };
          const latestConv =
            conversationsRef.current.find(c => c.id === targetConvId) || persistedConv;
          const withNotice: UnifiedConversation = {
            ...latestConv,
            status: 'waiting',
            updatedAt: fallbackNow.toISOString(),
            messages: dedupeMessages([...(latestConv.messages || []), noticeMsg]),
          };
          setConversations(prev => mergeConversationsSafely([withNotice], prev));
          await saveSingleConversationToFirestore(
            withNotice,
            custEmail || 'support@jotpotshop.com'
          );
        }
      } catch {
        // Network error talking to automated reply — customer's message is already safely saved!
        const errNow = new Date();
        const noticeMsg: UnifiedMessage = {
          id: createClientMessageId('notice'),
          sender: 'ai',
          senderName: 'সাপোর্ট নোটিশ',
          isAutomated: true,
          text: `আপনার বার্তাটি সংরক্ষিত হয়েছে। আমাদের সাপোর্ট টিম শীঘ্রই এখানে উত্তর দেবেন।`,
          timestamp: errNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          createdAt: errNow.toISOString(),
          status: 'sent',
          isHandoverNotice: true,
        };
        const latestConv =
          conversationsRef.current.find(c => c.id === targetConvId) || persistedConv;
        const withNotice: UnifiedConversation = {
          ...latestConv,
          status: 'waiting',
          updatedAt: errNow.toISOString(),
          messages: dedupeMessages([...(latestConv.messages || []), noticeMsg]),
        };
        setConversations(prev => mergeConversationsSafely([withNotice], prev));
        saveSingleConversationToFirestore(
          withNotice,
          custEmail || 'support@jotpotshop.com'
        ).catch(() => {});
      }
    }

    return { success: true };
  };

  // Staff / Admin Reply to Conversation (FIXED: sets status='open', labels real human staff, real Firestore result!)
  const replyToConversation = async (
    conversationId: string,
    replyText: string,
    staffName?: string,
    attachedProductId?: string,
    clientMessageId?: string
  ): Promise<FirestoreWriteResult> => {
    const clean = replyText.trim();
    if (!clean) {
      return { success: false, error: 'রিপ্লাই মেসেজ খালি হতে পারে না।' };
    }
    const existing = conversationsRef.current.find(c => c.id === conversationId);
    if (!existing) {
      return { success: false, error: 'কথোপকথনটি পাওয়া যায়নি।' };
    }

    const author = staffName || adminUser?.name || 'কাস্টমার সাপোর্ট টিম';
    const roleLabel = adminUser?.role || 'STAFF';
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const now = new Date();
    const nowIso = now.toISOString();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const attachedProd = attachedProductId
      ? products.find(p => p.id === attachedProductId)
      : undefined;
    const msgId = clientMessageId || createClientMessageId('staff');

    const newReply: UnifiedMessage = {
      id: msgId,
      clientMessageId: msgId,
      sender: 'staff',
      senderName: author,
      senderRole: roleLabel,
      isAutomated: false,
      text: clean,
      timestamp: timeStr,
      createdAt: nowIso,
      status: 'sent',
      ...(attachedProd
        ? {
            productId: attachedProd.id,
            productName: attachedProd.nameBn || attachedProd.name,
            productPrice: attachedProd.price,
            productImage: attachedProd.images?.[0],
          }
        : {}),
    };

    const updatedConv: UnifiedConversation = {
      ...existing,
      unreadCount: 0,
      lastMessage: clean,
      lastMessageTime: 'এইমাত্র',
      updatedAt: nowIso,
      status: 'open', // Fixed: staff replying means conversation is active/open, NOT waiting!
      messages: dedupeMessages([...(existing.messages || []), newReply]),
    };

    const saveRes = await saveSingleConversationToFirestore(updatedConv, activeEmail);
    if (!saveRes.success) {
      return saveRes;
    }

    setConversations(prev => {
      const next = mergeConversationsSafely([updatedConv], prev);
      if (adminUser || isCurrentUserStaffEmail()) {
        saveConversationsToFirestore(next, activeEmail).catch(() => {});
      }
      return next;
    });
    return { success: true };
  };

  const markConversationAsRead = async (conversationId: string): Promise<FirestoreWriteResult> => {
    const existing = conversationsRef.current.find(c => c.id === conversationId);
    if (!existing) return { success: false, error: 'Conversation not found' };
    if (existing.unreadCount === 0) return { success: true };

    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated: UnifiedConversation = {
      ...existing,
      unreadCount: 0,
      updatedAt: new Date().toISOString(),
    };

    const saveRes = await saveSingleConversationToFirestore(updated, activeEmail);
    if (!saveRes.success) return saveRes;

    setConversations(prev => {
      const next = mergeConversationsSafely([updated], prev);
      if (adminUser || isCurrentUserStaffEmail()) {
        saveConversationsToFirestore(next, activeEmail).catch(() => {});
      }
      return next;
    });
    return { success: true };
  };

  const updateConversationStatus = async (
    conversationId: string,
    status: 'open' | 'resolved' | 'waiting'
  ): Promise<FirestoreWriteResult> => {
    const existing = conversationsRef.current.find(c => c.id === conversationId);
    if (!existing) return { success: false, error: 'Conversation not found' };

    const activeEmail = adminUser?.email || user.email || MASTER_SUPER_ADMIN_EMAIL;
    const nowIso = new Date().toISOString();
    const updated: UnifiedConversation = {
      ...existing,
      status,
      updatedAt: nowIso,
      ...(status === 'resolved'
        ? { closedAt: nowIso, closedBy: adminUser?.name || user.name || 'Support' }
        : { closedAt: undefined, closedBy: undefined }),
    };

    const saveRes = await saveSingleConversationToFirestore(updated, activeEmail);
    if (!saveRes.success) return saveRes;

    setConversations(prev => {
      const next = mergeConversationsSafely([updated], prev);
      if (adminUser || isCurrentUserStaffEmail()) {
        saveConversationsToFirestore(next, activeEmail).catch(() => {});
      }
      return next;
    });
    return { success: true };
  };

  const assignConversationStaff = async (
    conversationId: string,
    staffId: string,
    staffName: string
  ): Promise<FirestoreWriteResult> => {
    const existing = conversationsRef.current.find(c => c.id === conversationId);
    if (!existing) return { success: false, error: 'Conversation not found' };

    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated: UnifiedConversation = {
      ...existing,
      assignedStaffId: staffId || undefined,
      assignedStaffName: staffName || undefined,
      updatedAt: new Date().toISOString(),
    };

    const saveRes = await saveSingleConversationToFirestore(updated, activeEmail);
    if (!saveRes.success) return saveRes;

    setConversations(prev => {
      const next = mergeConversationsSafely([updated], prev);
      if (adminUser || isCurrentUserStaffEmail()) {
        saveConversationsToFirestore(next, activeEmail).catch(() => {});
      }
      return next;
    });
    return { success: true };
  };

  const requestHumanHandover = async (
    channel: MessageChannel = 'livechat',
    customReasonText?: string
  ): Promise<FirestoreWriteResult> => {
    if (!user.isLoggedIn || !user.uid) {
      return {
        success: false,
        error:
          language === 'bn'
            ? 'সরাসরি সাপোর্ট টিমের সাথে চ্যাট শুরু করতে লগইন করুন।'
            : 'Please sign in to start a direct support chat.',
      };
    }

    const currentCustUid = user.uid;
    const custName = user.name || 'গ্রাহক';
    const custPhone = user.phone || '';
    const custEmail = user.email || '';
    const now = new Date();
    const nowIso = now.toISOString();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const reqId = createClientMessageId('handover-req');
    const noticeId = createClientMessageId('handover-notice');

    const customerReqMsg: UnifiedMessage = {
      id: reqId,
      clientMessageId: reqId,
      sender: 'customer',
      senderName: custName,
      isAutomated: false,
      text:
        customReasonText?.trim() ||
        (language === 'bn'
          ? 'আমি সরাসরি কাস্টমার সাপোর্ট প্রতিনিধির সাথে কথা বলতে চাই।'
          : 'I would like to speak directly with customer support.'),
      timestamp: timeStr,
      createdAt: nowIso,
      status: 'sent',
    };

    const hotlineNote = websiteSettings.hotline
      ? ` জরুরি প্রয়োজনে কল করুন: ${websiteSettings.hotline}।`
      : '';
    const noticeMsg: UnifiedMessage = {
      id: noticeId,
      sender: 'ai',
      senderName: 'সাপোর্ট নোটিশ',
      isAutomated: true,
      text:
        language === 'bn'
          ? `আপনার বার্তাটি আমাদের কাস্টমার সাপোর্ট টিমের অপেক্ষমাণ তালিকায় রাখা হয়েছে। একজন প্রতিনিধি যুক্ত হলে এই চ্যাটেই উত্তর দেবেন।${hotlineNote}`
          : `Your conversation is now waiting for a customer support agent. A team member will reply here when available.`,
      timestamp: timeStr,
      createdAt: nowIso,
      status: 'sent',
      isHandoverNotice: true,
    };

    const existing = conversationsRef.current.find(
      c => c.channel === channel && c.customerUid === currentCustUid
    );

    const targetConv: UnifiedConversation = existing
      ? {
          ...existing,
          customerUid: currentCustUid,
          unreadCount: (existing.unreadCount || 0) + 1,
          lastMessage: customerReqMsg.text,
          lastMessageTime: 'এইমাত্র',
          updatedAt: nowIso,
          status: 'waiting',
          messages: dedupeMessages([...(existing.messages || []), customerReqMsg, noticeMsg]),
        }
      : {
          id: `conv-${currentCustUid}`,
          customerUid: currentCustUid,
          channel,
          customerName: custName,
          ...(custPhone ? { customerPhone: custPhone } : {}),
          ...(custEmail ? { customerEmail: custEmail } : {}),
          unreadCount: 1,
          lastMessage: customerReqMsg.text,
          lastMessageTime: 'এইমাত্র',
          updatedAt: nowIso,
          status: 'waiting',
          messages: [customerReqMsg, noticeMsg],
        };

    const saveRes = await saveSingleConversationToFirestore(
      targetConv,
      custEmail || 'customer@jotpotshop.com'
    );
    if (!saveRes.success) {
      return saveRes;
    }

    setConversations(prev => mergeConversationsSafely([targetConv], prev));
    return { success: true };
  };

  const handleSetCurrentRole = (role: UserRole) => {
    setCurrentRole(role);
    const match = staffAccounts.find(s => s.role === role);
    if (match) {
      setAdminUser(match);
      localStorage.setItem('jps_active_admin', JSON.stringify(match));
    }
  };

  const markNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
  };

  // RBAC Permission Checking
  const hasPermission = (module: SystemModule, action: PermissionAction): boolean => {
    if (currentRole === 'SUPER_ADMIN') return true; // Super Admin has god-mode
    // Super Admin & Admin have full authority for products, categories, coupons, homepage (occasions & bundles)
    if (currentRole === 'ADMIN') {
      if (['products', 'categories', 'coupons', 'homepage', 'orders', 'customers'].includes(module)) {
        return true;
      }
    }
    const perms = rolePermissions[currentRole]?.[module] || [];
    return perms.includes(action) || perms.includes('manage');
  };

  const updateRolePermission = (role: UserRole, module: SystemModule, actions: PermissionAction[]) => {
    setRolePermissions(prev => {
      const updated = {
        ...prev,
        [role]: {
          ...prev[role],
          [module]: actions,
        },
      };
      localStorage.setItem('jps_role_permissions', JSON.stringify(updated));
      return updated;
    });
  };

  const resetRolePermissionsToDefault = () => {
    setRolePermissions(DEFAULT_ROLE_PERMISSIONS);
    localStorage.setItem('jps_role_permissions', JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
  };

  // Business Configurations updates with real Firestore persistence confirmation
  const updateWebsiteSettings = async (settings: Partial<WebsiteSettings>): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...websiteSettings, ...settings };
    const res = await saveBrandingToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `ব্র্যান্ডিং সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setWebsiteSettings(merged);
    localStorage.setItem('jps_website_settings', JSON.stringify(merged));
    return res;
  };

  const saveBrandingToRemote = async (settings: Partial<WebsiteSettings>): Promise<boolean> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...websiteSettings, ...settings };
    if (merged.logoUrl?.startsWith('data:') && merged.logoUrl.length > 50000) {
      merged.logoUrl = await resizeDataUrl(merged.logoUrl, 320, 0.7);
    }
    if (merged.mobileLogoUrl?.startsWith('data:') && merged.mobileLogoUrl.length > 30000) {
      merged.mobileLogoUrl = await resizeDataUrl(merged.mobileLogoUrl, 180, 0.7);
    }
    if (merged.faviconUrl?.startsWith('data:') && merged.faviconUrl.length > 15000) {
      merged.faviconUrl = await resizeDataUrl(merged.faviconUrl, 48, 0.65);
    }

    const res = await saveBrandingToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `লোগো ও ব্র্যান্ডিং সংরক্ষণ ব্যর্থ: ${res.error}` : `Failed: ${res.error}`, 'error');
      return false;
    }
    setWebsiteSettings(merged);
    localStorage.setItem('jps_website_settings', JSON.stringify(merged));
    return true;
  };

  const updateDeliverySettings = async (settings: Partial<DeliverySettings>): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...deliverySettings, ...settings };
    const res = await saveDeliverySettingsToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `ডেলিভারি সেটিংস সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setDeliverySettings(merged);
    localStorage.setItem('jps_delivery_settings', JSON.stringify(merged));
    return res;
  };

  const updatePaymentSettings = async (settings: Partial<PaymentSettings>): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...paymentSettings, ...settings };
    const res = await savePaymentSettingsToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `পেমেন্ট সেটিংস সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setPaymentSettings(merged);
    localStorage.setItem('jps_payment_settings', JSON.stringify(merged));
    return res;
  };

  const updateCourierConfig = async (
    courierId: CourierPartner,
    config: Partial<CourierConfig>
  ): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = courierConfigs.map(c => (c.id === courierId ? { ...c, ...config } : c));
    const res = await saveCouriersToFirestore(updated, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `কুরিয়ার সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setCourierConfigs(updated);
    localStorage.setItem('jps_courier_configs', JSON.stringify(updated));
    return res;
  };

  const saveAllCourierConfigs = async (configs: CourierConfig[]): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const res = await saveCouriersToFirestore(configs, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `কুরিয়ার কনফিগারেশন সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setCourierConfigs(configs);
    localStorage.setItem('jps_courier_configs', JSON.stringify(configs));
    return res;
  };

  const updateReturnPolicySettings = async (
    settings: Partial<ReturnPolicySettings>
  ): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...returnPolicySettings, ...settings };
    const res = await saveReturnPolicyToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `রিটার্ন পলিসি সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setReturnPolicySettings(merged);
    localStorage.setItem('jps_return_policy_settings', JSON.stringify(merged));
    return res;
  };

  const updateSeoSettings = async (settings: Partial<SeoSettings>): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...seoSettings, ...settings };
    const res = await saveSeoSettingsToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `SEO সেটিংস সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setSeoSettings(merged);
    localStorage.setItem('jps_seo_settings', JSON.stringify(merged));
    return res;
  };

  const updateLiveChatSettings = async (settings: Partial<LiveChatSettings>): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...liveChatSettings, ...settings };
    const res = await saveLiveChatSettingsToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `লাইভ চ্যাট সেটিংস সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setLiveChatSettings(merged);
    localStorage.setItem('jps_live_chat_settings', JSON.stringify(merged));
    return res;
  };

  const updateHomepageSections = async (
    config: Partial<HomepageSectionConfig>
  ): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...homepageSections, ...config };
    const res = await saveHomepageSectionsToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `হোমপেজ সেকশন সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setHomepageSections(merged);
    localStorage.setItem('jps_homepage_sections', JSON.stringify(merged));
    return res;
  };

  const updateOrderSettings = async (settings: Partial<OrderSettings>): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const merged = { ...orderSettings, ...settings };
    const res = await saveOrderSettingsToFirestore(merged, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `অর্ডার সেটিংস সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`, 'error');
      return res;
    }
    setOrderSettings(merged);
    localStorage.setItem('jps_order_settings', JSON.stringify(merged));
    return res;
  };

  const updateReviewSettings = (settings: Partial<ReviewSettings>) => {
    setReviewSettings(prev => {
      const merged = { ...prev, ...settings };
      localStorage.setItem('jps_review_settings', JSON.stringify(merged));
      return merged;
    });
  };

  const updateHelpCenterSettings = async (
    settings: Partial<HelpCenterSettings>
  ): Promise<{ success: boolean; message: string }> => {
    if (currentRole !== 'SUPER_ADMIN') {
      showToast(
        language === 'bn'
          ? 'শুধুমাত্র সুপার এডমিন হেল্প সেন্টার সেটিংস ও প্রশ্নোত্তর পরিবর্তন করতে পারেন।'
          : 'Only Super Admin can update Help Center settings and FAQs.',
        'error'
      );
      return { success: false, message: 'Unauthorized: Only SUPER_ADMIN can modify Help Center settings.' };
    }

    const merged: HelpCenterSettings = {
      ...helpCenterSettings,
      ...settings,
      updatedAt: new Date().toISOString(),
      updatedBy: adminUser?.email || MASTER_SUPER_ADMIN_EMAIL,
    };

    const res = await saveHelpCenterSettingsToFirestore(merged, adminUser?.email || MASTER_SUPER_ADMIN_EMAIL);
    if (!res.success) {
      showToast(
        language === 'bn' ? `সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`,
        'error'
      );
      return { success: false, message: res.error || 'Failed to sync to Firestore.' };
    }

    setHelpCenterSettings(merged);
    localStorage.setItem('jps_help_center_settings', JSON.stringify(merged));
    showToast(
      language === 'bn'
        ? '✓ হেল্প সেন্টার ও কাস্টমার সাপোর্ট কনফিগারেশন সফলভাবে সেভ হয়েছে!'
        : '✓ Help Center & Customer Support settings saved successfully!',
      'success'
    );
    return { success: true, message: 'Settings saved to Firestore.' };
  };

  const updateTrustSectionSettings = async (
    settings: Partial<TrustSectionSettings>
  ): Promise<{ success: boolean; message: string }> => {
    if (currentRole !== 'SUPER_ADMIN') {
      showToast(
        language === 'bn'
          ? 'শুধুমাত্র সুপার এডমিন নিশ্চিন্ত কেনাকাটা (Trust Section) কনফিগারেশন পরিবর্তন করতে পারেন।'
          : 'Only Super Admin can update Trust Section settings.',
        'error'
      );
      return { success: false, message: 'Unauthorized: Only SUPER_ADMIN can modify Trust Section settings.' };
    }

    const merged: TrustSectionSettings = {
      ...trustSectionSettings,
      ...settings,
      updatedAt: new Date().toISOString(),
      updatedBy: adminUser?.email || MASTER_SUPER_ADMIN_EMAIL,
    };

    const res = await saveTrustSectionSettingsToFirestore(merged, adminUser?.email || MASTER_SUPER_ADMIN_EMAIL);
    if (!res.success) {
      showToast(
        language === 'bn' ? `সংরক্ষণ ব্যর্থ: ${res.error}` : `Save failed: ${res.error}`,
        'error'
      );
      return { success: false, message: res.error || 'Failed to sync to Firestore.' };
    }

    setTrustSectionSettings(merged);
    localStorage.setItem('jps_trust_section_settings', JSON.stringify(merged));
    showToast(
      language === 'bn'
        ? '✓ "নিশ্চিন্ত কেনাকাটা" সেকশন সেটিংস ক্লাউড ফায়ারবেসে সফলভাবে সেভ হয়েছে!'
        : '✓ Trust Section settings saved successfully to Firestore!',
      'success'
    );
    return { success: true, message: 'Settings saved to Firestore.' };
  };

  // Categories CRUD
  const addCategory = async (category: Category): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = [category, ...categories.filter(c => c.id !== category.id)];
    const res = await saveCategoriesToFirestore(updated, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `ক্যাটাগরি যোগ ব্যর্থ: ${res.error}` : `Category save failed: ${res.error}`, 'error');
      return res;
    }
    setCategories(updated);
    localStorage.setItem('jps_categories', JSON.stringify(updated));
    return res;
  };

  const updateCategory = async (updatedCat: Category): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = categories.map(c => (c.id === updatedCat.id ? updatedCat : c));
    const res = await saveCategoriesToFirestore(updated, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `ক্যাটাগরি আপডেট ব্যর্থ: ${res.error}` : `Category update failed: ${res.error}`, 'error');
      return res;
    }
    setCategories(updated);
    localStorage.setItem('jps_categories', JSON.stringify(updated));
    return res;
  };

  const deleteCategory = async (categoryId: string): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = categories.filter(c => c.id !== categoryId);
    const res = await saveCategoriesToFirestore(updated, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `ক্যাটাগরি মুছতে ব্যর্থ: ${res.error}` : `Category delete failed: ${res.error}`, 'error');
      return res;
    }
    setCategories(updated);
    localStorage.setItem('jps_categories', JSON.stringify(updated));
    return res;
  };

  // Hero Banners CRUD
  const addHeroBanner = async (banner: HeroBannerSlide): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = [...heroBanners, banner];
    const res = await saveHeroBannersToFirestore(updated, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `ব্যানার সংরক্ষণ ব্যর্থ: ${res.error}` : `Banner save failed: ${res.error}`, 'error');
      return res;
    }
    setHeroBanners(updated);
    localStorage.setItem('jps_hero_banners', JSON.stringify(updated));
    return res;
  };

  const updateHeroBanner = async (updatedBanner: HeroBannerSlide): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = heroBanners.map(b => (b.id === updatedBanner.id ? updatedBanner : b));
    const res = await saveHeroBannersToFirestore(updated, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `ব্যানার আপডেট ব্যর্থ: ${res.error}` : `Banner update failed: ${res.error}`, 'error');
      return res;
    }
    setHeroBanners(updated);
    localStorage.setItem('jps_hero_banners', JSON.stringify(updated));
    return res;
  };

  const deleteHeroBanner = async (bannerId: string | number): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updated = heroBanners.filter(b => b.id !== bannerId);
    const res = await saveHeroBannersToFirestore(updated, activeEmail);
    if (!res.success) {
      showToast(language === 'bn' ? `ব্যানার মুছতে ব্যর্থ: ${res.error}` : `Banner delete failed: ${res.error}`, 'error');
      return res;
    }
    setHeroBanners(updated);
    localStorage.setItem('jps_hero_banners', JSON.stringify(updated));
    return res;
  };

  // Admin Login and Session Management (Firebase Auth verified + zero password storage!)
  const adminLogin = async (
    identifier: string,
    password: string
  ): Promise<{ success: boolean; message: string }> => {
    const cleanId = (identifier || '').trim().toLowerCase();
    const cleanPass = (password || '').trim();

    if (!cleanId || !cleanPass) {
      return { success: false, message: 'অনুগ্রহ করে ইউজারনেম/ইমেইল এবং পাসওয়ার্ড লিখুন।' };
    }

    // Resolve Super Admin or Staff record
    const isMasterAlias =
      cleanId === 'mdmahmudulhashan0@gmail.com' || cleanId === 'mdmahmudulhashan0';

    const match = isMasterAlias
      ? staffAccounts.find(s => s.role === 'SUPER_ADMIN')
      : staffAccounts.find(s => {
          const emailLower = s.email.toLowerCase();
          const usernamePrefix = emailLower.split('@')[0];
          const idLower = s.id.toLowerCase();
          const phoneClean = s.phone.trim();
          return (
            emailLower === cleanId ||
            usernamePrefix === cleanId ||
            idLower === cleanId ||
            phoneClean === cleanId
          );
        });

    const targetEmail = isMasterAlias
      ? MASTER_SUPER_ADMIN_EMAIL
      : match?.email || (cleanId.includes('@') ? cleanId : '');

    if (!targetEmail) {
      return { success: false, message: 'ভুল ইমেইল/ইউজারনেম বা পাসওয়ার্ড। পুনরায় সঠিক তথ্য দিন।' };
    }

    if (match && !match.isActive) {
      return { success: false, message: 'এই এডমিন একাউন্টটি বর্তমানে নিষ্ক্রিয় (Disabled) রয়েছে।' };
    }

    // Verify via real Firebase Auth
    const fbAuthRes = await signInStaffWithFirebaseAuth(targetEmail, cleanPass);
    if (!fbAuthRes.success || !fbAuthRes.user) {
      // Fallback check ONLY for master password typo mismatch check
      return {
        success: false,
        message: 'ভুল ইমেইল/ইউজারনেম বা পাসওয়ার্ড। পুনরায় সঠিক তথ্য দিন।',
      };
    }

    const baseAccount: StaffAccount = match
      ? stripPasswords(match)
      : {
          id: fbAuthRes.user.uid,
          name: fbAuthRes.user.displayName || targetEmail.split('@')[0],
          email: targetEmail,
          phone: '',
          role: isMasterAlias ? 'SUPER_ADMIN' : 'STAFF',
          isActive: true,
          lastLogin: 'Today',
        };

    const safeAdminSession: StaffAccount = stripPasswords({
      ...baseAccount,
      lastLogin: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
    });

    await syncStaffUidDocToFirestore(fbAuthRes.user.uid, safeAdminSession);

    setAdminUser(safeAdminSession);
    setCurrentRole(safeAdminSession.role);
    setIsAdminView(true);
    setShowAdminLoginModal(false);
    localStorage.setItem('jps_active_admin', JSON.stringify(safeAdminSession));
    setStaffAccounts(prev => {
      const next = prev.map(s => (s.id === safeAdminSession.id ? safeAdminSession : s));
      localStorage.setItem('jps_staff_accounts', JSON.stringify(stripPasswords(next)));
      return next;
    });

    return {
      success: true,
      message: isMasterAlias
        ? 'সুপার এডমিন হিসেবে সফলভাবে লগইন সম্পন্ন হয়েছে!'
        : `স্বাগতম ${safeAdminSession.name}! সফলভাবে লগইন হয়েছে।`,
    };
  };

  const adminLogout = () => {
    setAdminUser(null);
    setIsAdminView(false);
    localStorage.removeItem('jps_active_admin');
    logoutFirebaseAuth().catch(() => {});
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
    }
  };

  const addStaffAccount = async (
    newStaff: Omit<StaffAccount, 'id' | 'lastLogin'>
  ): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const provRes = await provisionStaffFirebaseAccount(newStaff);
    if (provRes.error) {
      showToast(language === 'bn' ? `স্টাফ একাউন্ট তৈরি ব্যর্থ: ${provRes.error}` : `Failed: ${provRes.error}`, 'error');
      return { success: false, error: provRes.error };
    }

    const created: StaffAccount = stripPasswords({
      ...newStaff,
      id: provRes.uid || `staff-${Date.now()}`,
      lastLogin: 'Never',
    });
    const updated = [...staffAccounts, created];
    const saveRes = await saveStaffAccountsToFirestore(updated, activeEmail);
    if (!saveRes.success) {
      showToast(language === 'bn' ? `স্টাফ তালিকা সংরক্ষণ ব্যর্থ: ${saveRes.error}` : `Failed: ${saveRes.error}`, 'error');
      return saveRes;
    }

    setStaffAccounts(updated);
    localStorage.setItem('jps_staff_accounts', JSON.stringify(stripPasswords(updated)));
    return saveRes;
  };

  const updateStaffAccount = async (updated: StaffAccount): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const safeUpdated = stripPasswords(updated);
    const updatedList = staffAccounts.map(s => (s.id === safeUpdated.id ? safeUpdated : s));
    const saveRes = await saveStaffAccountsToFirestore(updatedList, activeEmail);
    if (!saveRes.success) {
      showToast(language === 'bn' ? `স্টাফ আপডেট ব্যর্থ: ${saveRes.error}` : `Failed: ${saveRes.error}`, 'error');
      return saveRes;
    }

    setStaffAccounts(updatedList);
    localStorage.setItem('jps_staff_accounts', JSON.stringify(stripPasswords(updatedList)));
    await syncStaffUidDocToFirestore(safeUpdated.id, safeUpdated);
    if (adminUser?.id === safeUpdated.id) {
      setAdminUser(safeUpdated);
      localStorage.setItem('jps_active_admin', JSON.stringify(safeUpdated));
    }
    return saveRes;
  };

  const deleteStaffAccount = async (id: string): Promise<FirestoreWriteResult> => {
    const activeEmail = adminUser?.email || MASTER_SUPER_ADMIN_EMAIL;
    const updatedList = staffAccounts.filter(
      s => !(s.id === id && s.email === MASTER_SUPER_ADMIN_EMAIL)
    );
    const saveRes = await saveStaffAccountsToFirestore(updatedList, activeEmail);
    if (!saveRes.success) {
      showToast(language === 'bn' ? `স্টাফ মুছতে ব্যর্থ: ${saveRes.error}` : `Failed: ${saveRes.error}`, 'error');
      return saveRes;
    }
    setStaffAccounts(updatedList);
    localStorage.setItem('jps_staff_accounts', JSON.stringify(stripPasswords(updatedList)));
    return saveRes;
  };

  return (
    <ShopContext.Provider
      value={{
        language,
        setLanguage,
        t,
        formatPrice,
        products,
        productsLoaded,
        productsError,
        addProduct,
        updateProduct,
        deleteProduct,
        bulkDeleteProducts,
        bulkUpdateProducts,
        cart,
        buyNowItem,
        startBuyNow,
        clearBuyNow,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        addBundleToCart,
        wishlist,
        toggleWishlist,
        isInWishlist,
        comparisonList,
        addToComparison,
        removeFromComparison,
        clearComparison,
        recentlyViewed,
        addToRecentlyViewed,
        coupons,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
        addCoupon,
        updateCoupon,
        deleteCoupon,
        savedAddresses,
        addSavedAddress,
        deleteSavedAddress,
        orders,
        placeOrder,
        updateOrderStatus,
        updateOrderTrackingInfo,
        updateOrderAdminNotes,
        softDeleteOrders,
        restoreOrders,
        permanentDeleteOrder,
        orderAuditLogs,
        refreshOrderAuditLogs,
        confirmOrder,
        cancelOrder,
        holdOrder,
        editOrder,
        addCallLog,
        sendToCourier,
        updateCourierStatus,
        findOrderById,
        user,
        loginUser,
        logoutUser,
        registeredCustomers,
        registerCustomer,
        loginCustomerWithPassword,
        resetCustomerPassword,
        updateCustomerProfile,
        updateCustomerStatus,
        conversations,
        activeChatConversationId,
        setActiveChatConversationId,
        sendCustomerChatMessage,
        replyToConversation,
        markConversationAsRead,
        updateConversationStatus,
        requestHumanHandover,
        toggleAiSalesAgent,
        notifications,
        markNotificationRead,
        hasNewOrderAlert,
        dismissNewOrderAlert,
        shopToast,
        setShopToast,
        showToast,
        selectedLocation,
        setSelectedLocation,
        cartItemCount,
        cartSubtotal,
        couponDiscount,
        cartCouponWarning,
        deliveryFee,
        cartTotal,
        freeDeliveryRemaining,
        activeModal,
        setActiveModal,
        quickViewProduct,
        setQuickViewProduct,
        selectedOrderForInvoice,
        setSelectedOrderForInvoice,
        orderForCall,
        setOrderForCall,
        orderForEdit,
        setOrderForEdit,
        orderForCourier,
        setOrderForCourier,
        orderForShippingLabel,
        setOrderForShippingLabel,
        trackingOrderId,
        setTrackingOrderId,
        searchQuery,
        setSearchQuery,
        selectedCategory,
        setSelectedCategory,
        selectedNeed,
        setSelectedNeed,
        selectedMaxBudget,
        setSelectedMaxBudget,
        sortBy,
        setSortBy,
        isAdminView,
        setIsAdminView,
        currentRole,
        setCurrentRole: handleSetCurrentRole,
        staffAccounts,
        rolePermissions,
        updateRolePermission,
        hasPermission,
        resetRolePermissionsToDefault,
        assignConversationStaff,
        websiteSettings,
        updateWebsiteSettings,
        deliverySettings,
        updateDeliverySettings,
        paymentSettings,
        updatePaymentSettings,
        courierConfigs,
        updateCourierConfig,
        saveAllCourierConfigs,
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
        reviewSettings,
        updateReviewSettings,
        helpCenterSettings,
        updateHelpCenterSettings,
        trustSectionSettings,
        updateTrustSectionSettings,
        categories,
        addCategory,
        updateCategory,
        deleteCategory,
        heroBanners,
        addHeroBanner,
        updateHeroBanner,
        deleteHeroBanner,
        bundles,
        activeBundleId,
        addBundle,
        updateBundle,
        deleteBundle,
        setActiveBundleId,
        autoGenerateBundle,
        autoAssignNeedTags,
        updateProductNeedTags,
        autoTagAllProducts,
        adminUser,
        showAdminLoginModal,
        setShowAdminLoginModal,
        adminLogin,
        adminLogout,
        addStaffAccount,
        updateStaffAccount,
        deleteStaffAccount,
        firebaseStatus,
        isFirebaseConnected,
        refreshFirebaseConnection,
        saveBrandingToRemote,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
};

export const useShop = () => {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider');
  }
  return context;
};
