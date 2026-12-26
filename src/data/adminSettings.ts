import {
  WebsiteSettings,
  DeliverySettings,
  PaymentSettings,
  CourierConfig,
  ReturnPolicySettings,
  SeoSettings,
  LiveChatSettings,
  HomepageSectionConfig,
  OrderSettings,
  ReviewSettings,
  RolePermissionMatrix,
  StaffAccount,
  RegisteredCustomer,
  UnifiedConversation,
  HelpCenterSettings,
  TrustSectionSettings,
} from '../types';

export const COPYRIGHT_YEAR = 2027;
export const DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN = '২৪–৪৮ ঘণ্টা';
export const DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN = '৩–৫ দিন';
export const DEFAULT_CHATTOGRAM_DELIVERY_DAYS_EN = '24–48 Hours';
export const DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_EN = '3–5 Days';

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  storeName: 'JotPotShop',
  storeNameBn: 'ঝটপট শপ',
  tagline: 'Everything you need, in one place',
  taglineBn: 'যা দরকার, এক জায়গায়',
  taglineBn2: 'আপনার বিশ্বস্ত অনলাইন শপিং পার্টনার',
  taglineBn3: 'দ্রুততম ডেলিভারি ও সেরা মানের নিশ্চয়তা',
  domain: 'jotpotshop.com',
  hotline: '',
  whatsappNumber: '',
  supportEmail: 'support@jotpotshop.com',
  officeAddress: '',
  officeAddressBn: '',
  currencySymbol: '৳',
  logoUrl: '',
};

// Hero banners are managed exclusively via Admin Panel in Firestore.
export const DEFAULT_HERO_BANNERS: import('../types').HeroBannerSlide[] = [];

export const DEFAULT_DELIVERY_SETTINGS: DeliverySettings = {
  insideDhakaFee: 60,
  chattogramFee: 80,
  outsideDhakaFee: 120,
  outsideChattogramFee: 120,
  freeDeliveryThreshold: 1500,
  freeDeliveryEnabled: true,
  expressDeliveryFee: 150,
  insideDhakaDays: DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN,
  chattogramDays: DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN,
  outsideDhakaDays: DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN,
  outsideChattogramDays: DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN,
  chattogramFreeDeliveryOffer: true,
  chattogramOfferTextBn: 'অফার: আজকে চট্টগ্রামের জন্য ডেলিভারি চার্জ সম্পূর্ণ ফ্রি!',
  dhakaFreeDeliveryOffer: false,
};

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  codEnabled: true,
  bkashEnabled: false,
  bkashNumber: '',
  bkashAccountType: 'Merchant',
  bkashAccountName: 'JotPotShop Official',
  bkashInstructionsBn: '',
  nagadEnabled: false,
  nagadNumber: '',
  nagadAccountType: 'Merchant',
  nagadAccountName: 'JotPotShop Official',
  nagadInstructionsBn: '',
  rocketEnabled: false,
  rocketNumber: '',
  rocketAccountType: 'Personal',
  rocketAccountName: 'JotPotShop Official',
  rocketInstructionsBn: 'রকেট অ্যাপ অথবা *322# ডায়াল করে সেন্ড মানি বা পেমেন্ট সম্পন্ন করুন।',
  taxPercent: 0,
};

export const DEFAULT_COURIER_CONFIGS: CourierConfig[] = [
  {
    id: 'Steadfast',
    name: 'Steadfast Courier',
    nameBn: 'স্টেডফাস্ট কুরিয়ার',
    isActive: false,
    apiKey: '',
    secretKey: '',
    merchantId: '',
    webhookUrl: '',
    autoAssignInsideDhaka: true,
    autoAssignOutsideDhaka: true,
    baseChargeDhaka: 60,
    baseChargeOutside: 120,
    trackingUrlTemplate: 'https://steadfast.com.bd/t/{TRACKING_ID}',
    isSandbox: false,
    connectionStatus: 'disconnected',
    lastConnectedAt: '',
    accountBalance: 0,
    pickupAddress: '',
    pickupPhone: '',
  },
  {
    id: 'RedX',
    name: 'RedX Logistics',
    nameBn: 'রেডএক্স ডেলিভারি',
    isActive: false,
    apiKey: '',
    secretKey: '',
    merchantId: '',
    webhookUrl: '',
    autoAssignInsideDhaka: false,
    autoAssignOutsideDhaka: false,
    baseChargeDhaka: 60,
    baseChargeOutside: 125,
    trackingUrlTemplate: 'https://redx.com.bd/track/{TRACKING_ID}',
    isSandbox: false,
    connectionStatus: 'disconnected',
    accountBalance: 0,
  },
  {
    id: 'Pathao',
    name: 'Pathao Courier',
    nameBn: 'পাঠাও কুরিয়ার',
    isActive: false,
    apiKey: '',
    secretKey: '',
    merchantId: '',
    webhookUrl: '',
    autoAssignInsideDhaka: false,
    autoAssignOutsideDhaka: false,
    baseChargeDhaka: 60,
    baseChargeOutside: 120,
    trackingUrlTemplate: 'https://pathao.com/courier/orders/{TRACKING_ID}',
    isSandbox: false,
    connectionStatus: 'disconnected',
    accountBalance: 0,
  },
  {
    id: 'Paperfly',
    name: 'Paperfly Private Ltd.',
    nameBn: 'পেপারফ্লাই',
    isActive: false,
    apiKey: '',
    secretKey: '',
    merchantId: '',
    webhookUrl: '',
    autoAssignInsideDhaka: false,
    autoAssignOutsideDhaka: false,
    baseChargeDhaka: 65,
    baseChargeOutside: 120,
    trackingUrlTemplate: 'https://paperfly.com.bd/tracking/{TRACKING_ID}',
    isSandbox: false,
    connectionStatus: 'disconnected',
    accountBalance: 0,
  },
  {
    id: 'Sundarban',
    name: 'Sundarban Courier Service',
    nameBn: 'সুন্দরবন কুরিয়ার সার্ভিস',
    isActive: false,
    apiKey: '',
    secretKey: '',
    merchantId: '',
    webhookUrl: '',
    autoAssignInsideDhaka: false,
    autoAssignOutsideDhaka: false,
    baseChargeDhaka: 70,
    baseChargeOutside: 130,
    trackingUrlTemplate: 'https://sundarbancourier.com/trace?cn={TRACKING_ID}',
    isSandbox: false,
    connectionStatus: 'disconnected',
    accountBalance: 0,
  },
  {
    id: 'eCourier',
    name: 'eCourier Limited',
    nameBn: 'ই-কুরিয়ার',
    isActive: false,
    apiKey: '',
    secretKey: '',
    merchantId: '',
    webhookUrl: '',
    autoAssignInsideDhaka: false,
    autoAssignOutsideDhaka: false,
    baseChargeDhaka: 60,
    baseChargeOutside: 120,
    trackingUrlTemplate: 'https://ecourier.com.bd/track?ref={TRACKING_ID}',
    isSandbox: false,
    connectionStatus: 'disconnected',
    accountBalance: 0,
  },
];

export const DEFAULT_RETURN_POLICY: ReturnPolicySettings = {
  allowedDays: 7,
  allowRefund: true,
  allowExchange: true,
  customerCoversReturnFee: false,
  policyNotesBn: 'পণ্য পাওয়ার ৭ দিনের মধ্যে যেকোনো ত্রুটি বা সাইজ পরিবর্তনের জন্য সম্পূর্ণ ফ্রি এক্সচেঞ্জ অথবা ক্যাশ রিফান্ড পাওয়া যাবে। রাইডারের সামনে পণ্য চেক করে নেওয়া যাবে।',
  policyNotesEn: 'Enjoy a 7-day hassle-free replacement or full refund policy. Customers can inspect the product in front of delivery rider.',
};

export const DEFAULT_SEO_SETTINGS: SeoSettings = {
  metaTitle: 'JotPotShop - যা দরকার, এক জায়গায় | অনলাইন শপিং চট্টগ্রাম ও বাংলাদেশ',
  metaTitleBn: 'JotPotShop - যা দরকার, এক জায়গায় | অনলাইন শপিং চট্টগ্রাম ও বাংলাদেশ',
  metaDescription: 'চট্টগ্রামসহ সারা বাংলাদেশে দ্রুত ও বিশ্বস্ত ই-কমার্স প্ল্যাটফর্ম JotPotShop। চট্টগ্রাম শহরের ভিতরে ২৪–৪৮ ঘণ্টা এবং চট্টগ্রামের বাইরে ৩–৫ দিনে ক্যাশ অন ডেলিভারি।',
  metaDescriptionBn: 'চট্টগ্রামসহ সারা বাংলাদেশে দ্রুত ও বিশ্বস্ত ই-কমার্স প্ল্যাটফর্ম JotPotShop। চট্টগ্রাম শহরের ভিতরে ২৪–৪৮ ঘণ্টা এবং চট্টগ্রামের বাইরে ৩–৫ দিনে ক্যাশ অন ডেলিভারি।',
  metaKeywords: 'online shopping chattogram, chattogram ecommerce, jotpotshop, cash on delivery chattogram, bangladesh online shop, steadfast courier delivery',
  ogImageUrl: '',
};

export const DEFAULT_LIVE_CHAT_SETTINGS: LiveChatSettings = {
  enableFloatingButton: true,
  floatingButtonPosition: 'bottom-right',
  widgetCalloutTextBn: 'সাহায্য প্রয়োজন? চ্যাট করুন',
  // Automated Support (plain, honest automated first response — never pretends to be human)
  enableAiSalesAgent: true,
  aiSalesAgentName: 'স্বয়ংক্রিয় সহায়তা',
  supportOnline: true,
  // WhatsApp Channel
  enableDirectWhatsApp: true,
  whatsappNumber: '',
  whatsappMessageTemplate: 'হ্যালো JotPotShop! আমি আপনার ওয়েবসাইট থেকে পণ্য সম্পর্কিত তথ্য বা অর্ডার সহায়তার জন্য জানতে চাই।',
  // Facebook Messenger Channel
  enableMessenger: true,
  messengerPageUrlOrId: '',
  // Direct Call Hotline Channel
  enableDirectCall: true,
  callHotlineNumber: '',
  // Live Chat Drawer Channel
  enableLiveChat: true,
  agentName: 'JotPotShop Customer Support',
  agentStatusText: 'অনলাইনে আছি',
  agentAvatarUrl: '',
  liveChatGreetingBn: 'আসসালামু আলাইকুম! JotPotShop Customer Support-এ আপনাকে স্বাগতম। পণ্য, ডেলিভারি, পেমেন্ট, রিটার্ন বা আপনার অর্ডার সম্পর্কে যেকোনো প্রশ্ন লিখুন।',
  liveChatGreetingEn: 'Welcome to JotPotShop Customer Support. Ask us about products, delivery, payments, returns, or your order.',
  supportHours: 'প্রতিদিন সকাল ৯:০০ টা - রাত ১১:০০ টা (সাপ্তাহিক ৭ দিন)',
};

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig = {
  showHeroBanner: true,
  showCategoryGrid: true,
  showFlashSale: true,
  showTrending: true,
  showNewArrivals: true,
  showBestSellers: true,
  showShopByBudget: true,
  showShopByNeed: true,
  showCompleteTheLook: true,
  showReviews: true,
  showTrustBadges: true,
};

export const DEFAULT_ORDER_SETTINGS: OrderSettings = {
  autoConfirmOnlinePaid: true,
  minOrderValue: 200,
  allowCustomerCancelWithinMinutes: 30,
  enableSoundNotificationOnNewOrder: true,
};

export const DEFAULT_REVIEW_SETTINGS: ReviewSettings = {
  autoApproveNewReviews: false,
  allowImageUploadInReviews: true,
  minimumRatingToFeature: 4,
};

// -------------------------------------------------------------
// DEFAULT RBAC PERMISSION MATRIX (STRICT ROLE SEPARATION)
// -------------------------------------------------------------
export const DEFAULT_ROLE_PERMISSIONS: RolePermissionMatrix = {
  // 1. 👑 SUPER ADMIN: Full God-Mode Master Access
  SUPER_ADMIN: {
    products: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    orders: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    categories: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    coupons: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    couriers: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    customers: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    homepage: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    settings: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    roles: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
    reports: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'manage'],
  },

  // 2. 🛡️ ADMIN (Store Admin): Store catalog, orders, marketing, coupons, customer contacts
  // Restricted: Cannot touch secret system payment keys (settings) or staff password roles matrix
  ADMIN: {
    products: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
    orders: ['view', 'create', 'edit', 'delete', 'approve', 'export'],
    categories: ['view', 'create', 'edit', 'delete', 'export'],
    coupons: ['view', 'create', 'edit', 'delete', 'export'],
    couriers: ['view', 'create', 'edit', 'approve', 'export'],
    customers: ['view', 'create', 'edit', 'export'],
    homepage: ['view', 'edit'],
    settings: [], // Restricted: Only Super Admin can access Payment Gateways & Master Business Settings
    roles: [],    // Restricted: Only Super Admin can create/edit staff accounts & permissions
    reports: ['view', 'export'],
  },

  // 3. 📋 MANAGER (Operations & Logistics): Packaging, courier consignment, warehouse inventory
  // Restricted: Cannot create or delete products, cannot touch coupons, customer private database, financial profits, settings or roles
  MANAGER: {
    products: ['view', 'edit'], // Stock inventory management only; cannot delete products or change pricing
    orders: ['view', 'approve', 'export'], // Can approve and dispatch orders; cannot cancel or delete orders
    categories: ['view'], // View-only
    coupons: [],   // Restricted: No coupon management
    couriers: ['view', 'create', 'approve', 'export'], // Full logistics, shipping label printing & courier booking
    customers: [], // Restricted: No customer private database access
    homepage: [],  // Restricted
    settings: [],  // Restricted
    roles: [],     // Restricted
    reports: [],   // Restricted: Cannot view total revenue or profit margins
  },

  // 4. 💼 STAFF (Support & Order Verification Desk): Phone call confirmation & live chat customer support
  // Restricted: View-only order phone verification and chat; cannot confirm to courier, cannot edit prices, cannot delete anything
  STAFF: {
    products: ['view'], // View-only: Stock & price lookup for answering customer inquiries
    orders: ['view'],   // View-only: Call customer, add verification notes; cannot cancel, delete, or dispatch
    categories: ['view'], // View-only
    coupons: [],   // Restricted
    couriers: [],  // Restricted: Logistics handled by Manager
    customers: [], // Restricted: Full customer directory protected
    homepage: [],  // Restricted
    settings: [],  // Restricted
    roles: [],     // Restricted
    reports: [],   // Restricted: Financials protected
  },
};

// Real staff accounts are authenticated via Firebase Authentication and stored in Firestore (/staff).
// Never hardcode plaintext staff passwords or demo staff accounts in client code.
export const INITIAL_STAFF_ACCOUNTS: StaffAccount[] = [];

export const INITIAL_REGISTERED_CUSTOMERS: RegisteredCustomer[] = [];


export const INITIAL_CONVERSATIONS: UnifiedConversation[] = [];

export const DEFAULT_HELP_CENTER_SETTINGS: HelpCenterSettings = {
  title: 'Customer Support & Help Center',
  titleBn: 'গ্রাহক সহায়তা ও হেল্প সেন্টার',
  subtitle: 'Answers, delivery guides, and instant direct assistance for your orders',
  subtitleBn: 'অর্ডার ট্র্যাকিং, ডেলিভারি নিয়ম ও দ্রুততম গ্রাহক সহায়তা',
  welcomeMessage: 'Welcome to JotPotShop Customer Help Center. How can we assist you today?',
  welcomeMessageBn: 'ঝটপটশপ সাপোর্ট সেন্টারে আপনাকে স্বাগতম! যেকোনো প্রশ্ন বা সহায়তার জন্য আমরা প্রস্তুত।',
  supportEmail: 'support@jotpotshop.com',
  supportPhone: '',
  businessHours: '9:00 AM - 11:00 PM (Everyday)',
  businessHoursBn: 'সকাল ৯টা - রাত ১১টা (প্রতিদিন)',
  contactButtons: {
    whatsapp: {
      enabled: true,
      label: 'WhatsApp Chat',
      labelBn: 'হোয়াটসঅ্যাপ চ্যাট',
      number: '',
      order: 1,
    },
    messenger: {
      enabled: true,
      label: 'Messenger',
      labelBn: 'ফেসবুক মেসেঞ্জার',
      urlOrId: '',
      order: 2,
    },
    liveChat: {
      enabled: true,
      label: 'Live Support Desk',
      labelBn: 'লাইভ চ্যাট ডেস্ক',
      order: 3,
    },
    directCall: {
      enabled: true,
      label: 'Direct Call',
      labelBn: 'সরাসরি ফোন',
      phone: '',
      order: 4,
    },
  },
  faqs: [
    {
      id: 'faq-del-1',
      category: 'delivery',
      categoryBn: 'ডেলিভারি',
      question: 'How long does delivery take inside and outside Chattogram?',
      questionBn: 'ডেলিভারি হতে কতক্ষণ সময় লাগে?',
      answer: 'Inside Chattogram: 24–48 Hours. Outside Chattogram: 3–5 Days via courier delivery across Bangladesh.',
      answerBn: 'চট্টগ্রাম শহরের ভিতরে: ২৪–৪৮ ঘণ্টা। চট্টগ্রামের বাইরে: ৩–৫ দিন।',
      isPublished: true,
      order: 1,
    },
    {
      id: 'faq-del-2',
      category: 'delivery',
      categoryBn: 'ডেলিভারি',
      question: 'What is the delivery charge for Chattogram and outside Chattogram?',
      questionBn: 'চট্টগ্রাম ও চট্টগ্রামের বাইরে ডেলিভারি চার্জ কত?',
      answer: 'Delivery charges are calculated automatically at checkout based on your district (Inside Chattogram vs. Outside Chattogram) according to our current store delivery rates.',
      answerBn: 'চেকআউটে আপনার জেলা নির্বাচন করলে চট্টগ্রাম শহরের ভিতরে এবং চট্টগ্রামের বাইরের নির্ধারিত ডেলিভারি চার্জ স্বয়ংক্রিয়ভাবে দেখাবে।',
      isPublished: true,
      order: 2,
    },
    {
      id: 'faq-del-3',
      category: 'delivery',
      categoryBn: 'ডেলিভারি',
      question: 'Can I inspect the parcel before paying Cash on Delivery?',
      questionBn: 'পার্সেল কি ডেলিভারিম্যানের সামনে চেক করে নেওয়া যায়?',
      answer: 'Yes! You can check the package contents in front of the delivery person before paying cash on delivery.',
      answerBn: 'হ্যাঁ, ডেলিভারিম্যানের সামনে পার্সেলটি চেক করে ক্যাশ অন ডেলিভারিতে মূল্য পরিশোধ করতে পারবেন।',
      isPublished: true,
      order: 3,
    },
    {
      id: 'faq-ord-1',
      category: 'order',
      categoryBn: 'অর্ডার',
      question: 'How do I track my order status?',
      questionBn: 'অর্ডার কীভাবে ট্র্যাক করব?',
      answer: 'Click "Track Order" in the top bar or footer and enter both your Order ID and the 11-digit mobile number used when placing the order — no login is required.',
      answerBn: 'ওয়েবসাইটের উপরে বা নিচে "অর্ডার ট্র্যাক করুন" বাটনে ক্লিক করে লগইন ছাড়াই আপনার Order ID এবং অর্ডারে দেওয়া ১১ ডিজিটের মোবাইল নম্বর দিয়ে অর্ডারের অবস্থা দেখতে পারবেন।',
      isPublished: true,
      order: 4,
    },
    {
      id: 'faq-ord-2',
      category: 'order',
      categoryBn: 'অর্ডার',
      question: 'Can I modify or cancel my order after placing it?',
      questionBn: 'অর্ডার পরিবর্তন বা বাতিল করতে চাইলে কী করব?',
      answer: 'Before your parcel is dispatched to the courier, you can call our hotline or message us on live chat to update items, address, or cancel.',
      answerBn: 'অর্ডারটি কুরিয়ারে হ্যান্ডওভার হওয়ার পূর্বে আমাদের হটলাইনে কল করে বা লাইভ চ্যাটে জানিয়ে যেকোনো পরিবর্তন বা বাতিল করতে পারবেন।',
      isPublished: true,
      order: 5,
    },
    {
      id: 'faq-pay-1',
      category: 'payment',
      categoryBn: 'পেমেন্ট',
      question: 'What payment options are accepted?',
      questionBn: 'কী কী মাধ্যমে পেমেন্ট করা যায়?',
      answer: 'We accept Cash on Delivery (COD) nationwide. Simply pay when you receive your parcel.',
      answerBn: 'সারা বাংলাদেশে শুধুমাত্র ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে টাকা পরিশোধ) সুবিধা চালু রয়েছে।',
      isPublished: true,
      order: 6,
    },
    {
      id: 'faq-pay-2',
      category: 'payment',
      categoryBn: 'পেমেন্ট',
      question: 'Do I need to pay anything in advance?',
      questionBn: 'অর্ডার করার সময় কি কোনো অগ্রিম টাকা দিতে হবে?',
      answer: 'No advance payment is required. Pay directly in cash upon delivery.',
      answerBn: 'না, কোনো অগ্রিম পেমেন্টের প্রয়োজন নেই। পণ্য হাতে পাওয়ার পর ডেলিভারি ম্যানকে টাকা পরিশোধ করবেন।',
      isPublished: true,
      order: 7,
    },
    {
      id: 'faq-ret-1',
      category: 'return',
      categoryBn: 'রিটার্ন ও এক্সচেঞ্জ',
      question: 'What is your return and replacement policy?',
      questionBn: 'রিটার্ন পলিসি কী রকম?',
      answer: 'If there is any defect, damage, or discrepancy in your received items, we offer a 7-day hassle-free replacement or return.',
      answerBn: 'পণ্য পাওয়ার পর কোনো ত্রুটি, ক্ষতি বা অমিল থাকলে ৭ দিনের মধ্যে সম্পূর্ণ ফ্রিতে রিটার্ন বা রিপ্লেসমেন্ট সুবিধা পাবেন।',
      isPublished: true,
      order: 8,
    },
    {
      id: 'faq-ret-2',
      category: 'return',
      categoryBn: 'রিটার্ন ও এক্সচেঞ্জ',
      question: 'How fast is refund processed?',
      questionBn: 'টাকা রিফান্ড পেতে কত সময় লাগে?',
      answer: 'Once our warehouse inspects the returned item, your refund is arranged directly by our support team within 24 to 48 hours.',
      answerBn: 'রিটার্ন পার্সেল ওয়্যারহাউজে রিসিভ হওয়ার পর ২৪ থেকে ৪৮ ঘণ্টার মধ্যে আমাদের সাপোর্ট টিম আপনার সাথে যোগাযোগ করে রিফান্ড সম্পন্ন করে।',
      isPublished: true,
      order: 9,
    },
  ],
  supportArticles: [
    {
      id: 'art-1',
      title: 'How to place an order and track delivery',
      titleBn: 'কীভাবে অর্ডার করবেন এবং পার্সেল ট্র্যাক করবেন',
      content: 'Select your preferred products, choose color and size, click "Buy Now" or "Add to Cart", enter your name, 11-digit phone number, district, area, and full address, and confirm your Cash on Delivery order. After placing your order, use your Order ID in Track Order to see real-time updates.',
      contentBn: 'পছন্দের পণ্যটি নির্বাচন করে সাইজ ও কালার বেছে নিন, "এখনই কিনুন" বা "কার্টে যোগ করুন" বাটনে ক্লিক করুন। নাম, ১১ ডিজিটের মোবাইল নম্বর, জেলা, এলাকা ও সম্পূর্ণ ঠিকানা দিয়ে ক্যাশ অন ডেলিভারিতে অর্ডার নিশ্চিত করুন। অর্ডার আইডির মাধ্যমে যেকোনো সময় স্ট্যাটাস চেক করতে পারবেন।',
      category: 'order',
      isPublished: true,
      order: 1,
    },
    {
      id: 'art-2',
      title: 'Hassle-free 7-day return and exchange guide',
      titleBn: '৭ দিনের সহজ রিটার্ন ও এক্সচেঞ্জ নির্দেশিকা',
      content: 'If the product does not match the description, arrives damaged, or does not fit, contact our customer support team within 7 days. Keep the product in its original packaging with all tags attached.',
      contentBn: 'পণ্যে কোনো সমস্যা বা অমিল থাকলে পাওয়ার ৭ দিনের মধ্যে আমাদের কাস্টমার সাপোর্টে কল বা হোয়াটসঅ্যাপে ছবি সহ মেসেজ দিন। ট্যাগ ও অরিজিনাল প্যাকেজিংসহ পণ্যটি আমাদের ডেলিভারিম্যানকে রিটার্ন দিন।',
      category: 'return',
      isPublished: true,
      order: 2,
    },
  ],
};

export const DEFAULT_TRUST_SECTION_SETTINGS: TrustSectionSettings = {
  isEnabled: true,
  tagBn: 'কেন ঝটপটশপ বেছে নেবেন?',
  tagEn: 'WHY CHOOSE JOTPOTSHOP?',
  headingBn: 'নিশ্চিন্ত কেনাকাটা ও বিশ্বস্ত ডেলিভারি সেবা',
  headingEn: 'Trustworthy Shopping & Reliable Delivery',
  subheadingBn: 'গ্রাহকের সন্তুষ্টি ও মানসম্মত সেবাই আমাদের প্রধান অঙ্গীকার।',
  subheadingEn: 'Customer satisfaction & authenticity are our top priorities.',
  bgColor: 'bg-white',
  textColor: 'text-gray-900',
  cardBgColor: 'bg-gray-50/70',
  accentColor: 'rose',
  features: [
    {
      id: 'trust-1',
      icon: 'Truck',
      titleBn: 'সারা দেশে ক্যাশ অন ডেলিভারি',
      titleEn: 'Cash on Delivery Nationwide',
      descBn: 'পণ্য হাতে পেয়ে চেক করে মূল্য পরিশোধের ১০০% নিশ্চয়তা',
      descEn: 'Inspect your parcel before paying at your doorstep',
      order: 1,
      isActive: true,
    },
    {
      id: 'trust-2',
      icon: 'RotateCcw',
      titleBn: '৭ দিনের সহজ রিটার্ন পলিসি',
      titleEn: '7-Day Easy Return Policy',
      descBn: 'পছন্দ না হলে বা কোনো ত্রুটি থাকলে ঝামেলাহীন এক্সচেঞ্জ',
      descEn: 'Hassle-free return & replacement within 7 days',
      order: 2,
      isActive: true,
    },
    {
      id: 'trust-3',
      icon: 'Award',
      titleBn: '১০০% অরিজিনাল ও অথেন্টিক পণ্য',
      titleEn: '100% Authentic Guaranteed',
      descBn: 'সরাসরি প্রস্তুতকারক ও ভেরিফাইড সাপ্লায়ার থেকে সংগৃহীত',
      descEn: 'Directly sourced from verified manufacturers',
      order: 3,
      isActive: true,
    },
    {
      id: 'trust-4',
      icon: 'CreditCard',
      titleBn: 'ক্যাশ অন ডেলিভারি সুবিধা',
      titleEn: 'Cash on Delivery',
      descBn: 'কোনো অগ্রিম পেমেন্ট ছাড়াই পণ্য হাতে পেয়ে টাকা পরিশোধ করুন',
      descEn: 'Pay directly in cash when your parcel arrives',
      order: 4,
      isActive: true,
    },
    {
      id: 'trust-5',
      icon: 'Headphones',
      titleBn: 'সার্বক্ষণিক গ্রাহক সেবা',
      titleEn: 'Dedicated Customer Support',
      descBn: 'যেকোনো জিজ্ঞাসা বা সহযোগিতায় লাইভ চ্যাট ও সহায়তা কেন্দ্রে যোগাযোগ করুন',
      descEn: 'Reach out anytime via live chat and help center',
      order: 5,
      isActive: true,
    },
    {
      id: 'trust-6',
      icon: 'ShieldCheck',
      titleBn: 'গুণগত মানের নিশ্চয়তা',
      titleEn: 'Premium Quality Assurance',
      descBn: 'প্রতিটি পার্সেল ডেলিভারির পূর্বে কঠোরভাবে কোয়ালিটি চেকড',
      descEn: 'Every parcel is inspected before secure packaging',
      order: 6,
      isActive: true,
    },
  ],
};
