import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  MapPin,
  Truck,
  ShieldCheck,
  CheckCircle2,
  Home,
  Briefcase,
  AlertCircle,
  Phone,
  User,
  Banknote,
  Package,
  ShoppingBag,
  Tag,
  Loader2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  calculateDeliveryFee,
  CouponValidationItem,
  generateSafeOrderId,
  getCartItemKey,
  getPreferredProductImage,
  inferDeliveryZone,
  isBundleCartItem,
  isValidBangladeshiMobile,
  normalizeBangladeshiPhone,
  resolveCartItemPricing,
  resolveConfiguredDeliveryFees,
  validateCoupon,
} from '../utils/cart';
import { BD_DISTRICTS } from '../data/mockData';
import { toLocalizedDigits } from '../utils/localize';

type FieldErrors = Partial<Record<'name' | 'phone' | 'district' | 'area' | 'fullAddress', string>>;

const CheckoutItemThumb: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-[#e6e3dd] bg-white shrink-0 overflow-hidden flex items-center justify-center">
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Package className="w-6 h-6 text-gray-300" />
      )}
    </div>
  );
};

export const CheckoutModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    cart,
    buyNowItem,
    clearBuyNow,
    products,
    bundles,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    placeOrder,
    savedAddresses,
    selectedLocation,
    setSelectedOrderForInvoice,
    user,
    language,
    deliverySettings,
    t,
    formatPrice,
  } = useShop();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState('Chattogram (চট্টগ্রাম)');
  const [area, setArea] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [errorMessage, setErrorMessage] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitLockRef = useRef(false);
  const pendingOrderIdRef = useRef<string>('');
  const prefilledForOpenRef = useRef(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const districtInputRef = useRef<HTMLSelectElement>(null);
  const areaInputRef = useRef<HTMLInputElement>(null);
  const addressInputRef = useRef<HTMLTextAreaElement>(null);

  const isBuyNowMode = Boolean(buyNowItem);
  const checkoutItems = buyNowItem ? [buyNowItem] : cart;

  const cartSignature = useMemo(() => {
    return checkoutItems
      .map(
        i =>
          `${getCartItemKey(
            i.product.id,
            i.selectedColor,
            i.selectedSize,
            i.isBundle ? i.bundleId : undefined
          )}:${i.quantity}`
      )
      .sort()
      .join('|');
  }, [checkoutItems]);

  useEffect(() => {
    if (activeModal !== 'checkout') {
      prefilledForOpenRef.current = false;
      pendingOrderIdRef.current = '';
      return;
    }
    pendingOrderIdRef.current = generateSafeOrderId();
  }, [activeModal, cartSignature]);

  useEffect(() => {
    if (activeModal !== 'checkout') return;
    if (prefilledForOpenRef.current) return;
    prefilledForOpenRef.current = true;

    setErrorMessage('');
    setFieldErrors({});
    setCouponError('');

    const defaultAddr = savedAddresses[0];
    setName(prev => (prev.trim() ? prev : defaultAddr?.name || user.name || ''));
    setPhone(prev => (prev.trim() ? prev : defaultAddr?.phone || user.phone || ''));
    setArea(prev => (prev.trim() ? prev : defaultAddr?.area || ''));
    setFullAddress(prev => (prev.trim() ? prev : defaultAddr?.fullAddress || ''));

    if (defaultAddr?.district && BD_DISTRICTS.includes(defaultAddr.district)) {
      setDistrict(defaultAddr.district);
    } else if (selectedLocation && BD_DISTRICTS.includes(selectedLocation)) {
      setDistrict(selectedLocation);
    }
  }, [activeModal, savedAddresses, user.name, user.phone, selectedLocation]);

  useEffect(() => {
    if (activeModal !== 'checkout') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitLockRef.current) {
        if (buyNowItem) clearBuyNow();
        setActiveModal(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeModal, buyNowItem, clearBuyNow, setActiveModal]);

  if (activeModal !== 'checkout') return null;

  const handleClose = () => {
    if (submitLockRef.current) return;
    if (isBuyNowMode) clearBuyNow();
    setActiveModal(null);
  };

  if (checkoutItems.length === 0) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
        onClick={e => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          className="bg-white rounded-2xl w-full max-w-md border border-[#e6e3dd] p-8 text-center space-y-5"
        >
          <div className="w-16 h-16 rounded-full bg-[#faf9f7] border border-[#e6e3dd] text-gray-400 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h3 className="font-editorial font-extrabold text-xl text-[#111827]">
              {t('চেকআউটের জন্য কোনো পণ্য নেই', 'No items ready for checkout')}
            </h3>
            <p className="text-sm text-[#4b5563] leading-relaxed">
              {t(
                'অর্ডার করতে প্রথমে আপনার পছন্দের পণ্যটি ব্যাগে যোগ করুন।',
                'Add a product to your bag before proceeding to checkout.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-3.5 min-h-[52px] bg-[#15803d] hover:bg-[#166534] text-white text-base font-bold rounded-xl cursor-pointer transition-colors"
          >
            {t('কেনাকাটা শুরু করুন', 'Continue Shopping')}
          </button>
        </div>
      </div>
    );
  }

  const resolvedCheckoutItems = checkoutItems.map(item => {
    const pricing = resolveCartItemPricing(item, products, bundles);
    return { item, pricing };
  });

  const checkoutSubtotal = resolvedCheckoutItems.reduce(
    (sum, entry) => sum + entry.pricing.unitPrice * entry.item.quantity,
    0
  );

  const effectiveCoupon = appliedCoupon;
  const checkoutCouponItems: CouponValidationItem[] = resolvedCheckoutItems.map(
    ({ item, pricing }) => ({
      productId: pricing.product.id,
      category: pricing.product.category,
      bundleProductIds: pricing.isBundle
        ? pricing.bundle?.productIds || item.bundleProductIds
        : undefined,
      bundleCategories: pricing.isBundle
        ? pricing.bundleProducts.map(p => p.category)
        : undefined,
      price: pricing.unitPrice,
      quantity: item.quantity,
    })
  );
  const checkoutCouponCheck = effectiveCoupon
    ? validateCoupon(effectiveCoupon, checkoutSubtotal, {
        items: checkoutCouponItems,
        customerKey: (user.uid || normalizeBangladeshiPhone(phone) || '').trim() || undefined,
      })
    : null;
  const effectiveDiscount = checkoutCouponCheck?.valid ? checkoutCouponCheck.discount : 0;

  const deliveryZone = inferDeliveryZone(district);
  const configuredFees = resolveConfiguredDeliveryFees(deliverySettings);
  const deliveryCharge = calculateDeliveryFee(
    checkoutSubtotal,
    district,
    undefined,
    deliverySettings,
    checkoutItems.length
  );

  const deliveryEta =
    deliveryZone === 'chattogram'
      ? language === 'bn'
        ? deliverySettings?.chattogramDays || '২৪–৪৮ ঘণ্টা'
        : '24–48 Hours'
      : language === 'bn'
        ? deliverySettings?.outsideChattogramDays || deliverySettings?.outsideDhakaDays || '৩–৫ দিন'
        : '3–5 Days';

  const totalAmount = Math.max(0, checkoutSubtotal - effectiveDiscount + deliveryCharge);
  const totalQty = checkoutItems.reduce((sum, item) => sum + item.quantity, 0);
  const fmtNum = (n: number) => toLocalizedDigits(String(n), language);

  const checkoutDemand = new Map<string, number>();
  const inventoryIssues = resolvedCheckoutItems.filter(({ item, pricing }) => {
    if (!pricing.existsInCatalog || pricing.isUnpublished) return true;
    if (pricing.availableStock < item.quantity) return true;
    if (isBundleCartItem(item) && Array.isArray(pricing.bundle?.productIds || item.bundleProductIds)) {
      const pids = pricing.bundle?.productIds || item.bundleProductIds || [];
      for (const pid of pids) {
        checkoutDemand.set(pid, (checkoutDemand.get(pid) || 0) + item.quantity);
      }
    } else {
      checkoutDemand.set(pricing.product.id, (checkoutDemand.get(pricing.product.id) || 0) + item.quantity);
    }
    return false;
  });

  let hasCombinedStockIssue = false;
  for (const [pid, qtyNeeded] of checkoutDemand.entries()) {
    const p = products.find(prod => prod.id === pid);
    if (p && Math.max(0, Number(p.stock) || 0) < qtyNeeded) {
      hasCombinedStockIssue = true;
      break;
    }
  }
  const hasInventoryErrors = inventoryIssues.length > 0 || hasCombinedStockIssue;

  const clearFieldError = (field: keyof FieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors(prev => ({ ...prev, [field]: undefined }));
    }
    if (errorMessage) setErrorMessage('');
  };

  const handleSelectSavedAddress = (addrId: string) => {
    const addr = savedAddresses.find(a => a.id === addrId);
    if (!addr) return;
    setName(addr.name || user.name || '');
    setPhone(addr.phone || user.phone || '');
    if (addr.district) setDistrict(addr.district);
    setArea(addr.area || '');
    setFullAddress(addr.fullAddress || '');
    setFieldErrors({});
    setErrorMessage('');
  };

  const handleCheckoutApplyCoupon = async () => {
    setCouponError('');
    setCouponSuccess('');
    const code = couponInput.trim();
    if (!code || isApplyingCoupon) return;
    setIsApplyingCoupon(true);
    try {
      const normalizedPhone = normalizeBangladeshiPhone(phone);
      const customerKey = (user.uid || normalizedPhone || '').trim() || undefined;
      const itemsWithBundles = resolvedCheckoutItems.map(({ item, pricing }) => ({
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
      }));
      const res = await applyCoupon(code, {
        subtotal: checkoutSubtotal,
        items: itemsWithBundles,
        customerKey,
      });
      if (!res.success) {
        setCouponError(res.message);
      } else {
        setCouponInput('');
        setCouponSuccess(res.message);
      }
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const validateForm = (): boolean => {
    const errors: FieldErrors = {};

    if (!name.trim()) {
      errors.name = t('দয়া করে আপনার নাম লিখুন।', 'Please enter your full name.');
    }

    if (!phone.trim()) {
      errors.phone = t('দয়া করে মোবাইল নম্বর দিন।', 'Please enter your mobile number.');
    } else if (!isValidBangladeshiMobile(phone)) {
      errors.phone = t(
        'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
        'Enter a valid 11-digit mobile number (e.g. 017XXXXXXXX).'
      );
    }

    if (!district.trim()) {
      errors.district = t('দয়া করে আপনার জেলা নির্বাচন করুন।', 'Please select your district.');
    }

    if (!area.trim()) {
      errors.area = t('দয়া করে আপনার এলাকা বা থানা লিখুন।', 'Please enter your area or thana.');
    }

    if (!fullAddress.trim()) {
      errors.fullAddress = t(
        'দয়া করে সম্পূর্ণ ঠিকানা লিখুন (বাসা, রোড বা পরিচিত স্থান)।',
        'Please enter your complete delivery address.'
      );
    }

    setFieldErrors(errors);

    if (errors.name) nameInputRef.current?.focus();
    else if (errors.phone) phoneInputRef.current?.focus();
    else if (errors.district) districtInputRef.current?.focus();
    else if (errors.area) areaInputRef.current?.focus();
    else if (errors.fullAddress) addressInputRef.current?.focus();

    return Object.keys(errors).length === 0;
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMessage('');

    if (!configuredFees.isConfigured) {
      setErrorMessage(
        t(
          'ডেলিভারি চার্জ এখনো সেট করা হয়নি। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
          'Delivery charges are not configured yet. Please contact store support.'
        )
      );
      return;
    }

    if (hasInventoryErrors) {
      setErrorMessage(
        t(
          'নির্বাচিত কিছু পণ্যের পর্যাপ্ত স্টক নেই। অনুগ্রহ করে ব্যাগে গিয়ে পরিমাণ ঠিক করুন।',
          'Some selected items are unavailable or exceed stock. Please adjust quantities.'
        )
      );
      return;
    }

    if (!validateForm()) return;

    const normalizedPhone = normalizeBangladeshiPhone(phone);
    const idempotencyOrderId = pendingOrderIdRef.current || generateSafeOrderId();
    pendingOrderIdRef.current = idempotencyOrderId;

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await placeOrder({
        customerName: name.trim(),
        phone: normalizedPhone,
        district: district.trim(),
        area: area.trim(),
        fullAddress: fullAddress.trim(),
        deliveryOption: deliveryZone,
        paymentMethod: 'cod',
        orderSource: 'Website',
        itemsOverride: isBuyNowMode ? checkoutItems : undefined,
        couponOverride: effectiveDiscount > 0 ? effectiveCoupon : null,
        isBuyNow: isBuyNowMode,
        idempotencyOrderId,
      });

      if (!result.success || !result.order) {
        setErrorMessage(
          result.error ||
            t(
              'অর্ডার সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
              'Could not place order. Please try again.'
            )
        );
        return;
      }

      pendingOrderIdRef.current = '';
      setSelectedOrderForInvoice(result.order);
      setActiveModal('orderConfirmation');
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          t(
            'অর্ডার প্রসেস করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
            'Error placing order. Please try again.'
          )
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center sm:p-5 overflow-hidden"
      onClick={e => {
        if (e.target === e.currentTarget && !isSubmitting) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('দ্রুত অর্ডার চেকআউট', 'Quick Order Checkout')}
        className="bg-white w-full h-[97dvh] sm:h-auto sm:max-h-[94dvh] sm:max-w-5xl rounded-t-2xl sm:rounded-2xl border border-[#e6e3dd] flex flex-col overflow-hidden"
      >
        {/* Clean Bold Header */}
        <div className="px-5 sm:px-8 py-4 sm:py-5 border-b border-[#e6e3dd] flex items-center justify-between gap-4 bg-[#faf9f7] shrink-0">
          <div className="min-w-0">
            <h2 className="font-editorial font-extrabold text-xl sm:text-2xl text-[#111827] leading-tight">
              {isBuyNowMode
                ? t('দ্রুত অর্ডার সম্পন্ন করুন', 'Quick Order Checkout')
                : t('অর্ডার সম্পন্ন করুন', 'Complete Your Order')}
            </h2>
            <p className="text-sm font-medium text-[#374151] mt-1 leading-snug">
              {t(
                'পণ্য হাতে পেয়ে টাকা পরিশোধ করুন (ক্যাশ অন ডেলিভারি)',
                'Pay when you receive your parcel (Cash on Delivery)'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleClose}
            aria-label={t('বন্ধ করুন', 'Close')}
            className="w-11 h-11 flex items-center justify-center text-[#4b5563] hover:text-[#111827] hover:bg-white rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d]"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* One-Page Form Body */}
        <form
          onSubmit={handleSubmitOrder}
          noValidate
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 sm:px-8 py-5 sm:py-7 pb-[max(1.75rem,env(safe-area-inset-bottom))]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-start">
            {/* Left Column: 5 Essential Fields + Cash on Delivery */}
            <div className="lg:col-span-7 space-y-6 min-w-0">
              {savedAddresses.length > 0 && (
                <div className="space-y-2.5">
                  <span className="block text-sm font-bold text-[#374151]">
                    {t('সংরক্ষিত ঠিকানা থেকে নিন:', 'Use a saved address:')}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map(addr => (
                      <button
                        type="button"
                        key={addr.id}
                        onClick={() => handleSelectSavedAddress(addr.id)}
                        className="inline-flex items-center gap-2 bg-[#faf9f7] hover:bg-[#f0fdf4] text-[#111827] border border-[#d6d3cd] hover:border-[#15803d] rounded-xl px-3.5 py-2.5 text-sm font-semibold cursor-pointer transition-colors"
                      >
                        {addr.label === 'Home' ? (
                          <Home className="w-4 h-4 text-[#15803d] shrink-0" />
                        ) : (
                          <Briefcase className="w-4 h-4 text-[#15803d] shrink-0" />
                        )}
                        <span className="truncate max-w-[200px]">
                          {addr.label}: {addr.area}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Section 1: Customer & Delivery Details */}
              <section className="space-y-5">
                <h3 className="text-base sm:text-lg font-extrabold text-[#111827] flex items-center gap-2.5 pb-2 border-b border-[#e6e3dd]">
                  <User className="w-5 h-5 text-[#15803d] shrink-0" />
                  <span>{t('আপনার তথ্য ও ঠিকানা', 'Your Information & Address')}</span>
                </h3>

                {/* 1. Name & 2. Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-sm sm:text-[15px] font-bold text-[#111827] mb-2"
                    >
                      {t('১. আপনার নাম', '1. Full Name')} <span className="text-[#b91c1c]">*</span>
                    </label>
                    <input
                      ref={nameInputRef}
                      id="checkout-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={e => {
                        setName(e.target.value);
                        clearFieldError('name');
                      }}
                      placeholder={t('আপনার পূর্ণ নাম লিখুন', 'Enter your full name')}
                      aria-invalid={Boolean(fieldErrors.name)}
                      className={`w-full min-h-[52px] bg-white rounded-xl px-4 py-3 text-base font-medium text-[#111827] placeholder:text-[#9ca3af] border transition-colors focus:outline-none focus:ring-2 ${
                        fieldErrors.name
                          ? 'border-[#b91c1c] focus:border-[#b91c1c] focus:ring-[#b91c1c]/15'
                          : 'border-[#c7c3bc] focus:border-[#15803d] focus:ring-[#15803d]/15'
                      }`}
                    />
                    {fieldErrors.name && (
                      <p className="mt-1.5 text-sm font-semibold text-[#b91c1c] flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{fieldErrors.name}</span>
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-sm sm:text-[15px] font-bold text-[#111827] mb-2"
                    >
                      {t('২. মোবাইল নম্বর', '2. Mobile Number')}{' '}
                      <span className="text-[#b91c1c]">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-5 h-5 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={phoneInputRef}
                        id="checkout-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        maxLength={14}
                        value={phone}
                        onChange={e => {
                          setPhone(e.target.value);
                          clearFieldError('phone');
                        }}
                        placeholder="017XXXXXXXX"
                        aria-invalid={Boolean(fieldErrors.phone)}
                        className={`w-full min-h-[52px] bg-white rounded-xl pl-11 pr-4 py-3 text-base font-mono font-semibold tabular-nums text-[#111827] placeholder:text-[#9ca3af] placeholder:font-sans placeholder:font-normal border transition-colors focus:outline-none focus:ring-2 ${
                          fieldErrors.phone
                            ? 'border-[#b91c1c] focus:border-[#b91c1c] focus:ring-[#b91c1c]/15'
                            : 'border-[#c7c3bc] focus:border-[#15803d] focus:ring-[#15803d]/15'
                        }`}
                      />
                    </div>
                    {fieldErrors.phone && (
                      <p className="mt-1.5 text-sm font-semibold text-[#b91c1c] flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{fieldErrors.phone}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* 3. District & 4. Area */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <div>
                    <label
                      htmlFor="checkout-district"
                      className="block text-sm sm:text-[15px] font-bold text-[#111827] mb-2"
                    >
                      {t('৩. জেলা', '3. District')} <span className="text-[#b91c1c]">*</span>
                    </label>
                    <select
                      ref={districtInputRef}
                      id="checkout-district"
                      value={district}
                      onChange={e => {
                        setDistrict(e.target.value);
                        clearFieldError('district');
                      }}
                      aria-invalid={Boolean(fieldErrors.district)}
                      className={`w-full min-h-[52px] bg-white rounded-xl px-4 py-3 text-base font-medium text-[#111827] border transition-colors focus:outline-none focus:ring-2 ${
                        fieldErrors.district
                          ? 'border-[#b91c1c] focus:border-[#b91c1c] focus:ring-[#b91c1c]/15'
                          : 'border-[#c7c3bc] focus:border-[#15803d] focus:ring-[#15803d]/15'
                      }`}
                    >
                      {BD_DISTRICTS.map(d => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.district && (
                      <p className="mt-1.5 text-sm font-semibold text-[#b91c1c] flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{fieldErrors.district}</span>
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-area"
                      className="block text-sm sm:text-[15px] font-bold text-[#111827] mb-2"
                    >
                      {t('৪. এলাকা / থানা', '4. Area / Thana')}{' '}
                      <span className="text-[#b91c1c]">*</span>
                    </label>
                    <input
                      ref={areaInputRef}
                      id="checkout-area"
                      type="text"
                      value={area}
                      onChange={e => {
                        setArea(e.target.value);
                        clearFieldError('area');
                      }}
                      placeholder={t('যেমন: আগ্রাবাদ / ধানমন্ডি', 'e.g. Agrabad / Dhanmondi')}
                      aria-invalid={Boolean(fieldErrors.area)}
                      className={`w-full min-h-[52px] bg-white rounded-xl px-4 py-3 text-base font-medium text-[#111827] placeholder:text-[#9ca3af] border transition-colors focus:outline-none focus:ring-2 ${
                        fieldErrors.area
                          ? 'border-[#b91c1c] focus:border-[#b91c1c] focus:ring-[#b91c1c]/15'
                          : 'border-[#c7c3bc] focus:border-[#15803d] focus:ring-[#15803d]/15'
                      }`}
                    />
                    {fieldErrors.area && (
                      <p className="mt-1.5 text-sm font-semibold text-[#b91c1c] flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{fieldErrors.area}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Automatic 2-Zone Delivery Rate Display */}
                <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#faf9f7] border border-[#e6e3dd] text-sm sm:text-[15px] tabular-nums">
                  <div className="flex items-center gap-2.5 min-w-0 text-[#111827]">
                    <Truck className="w-5 h-5 text-[#15803d] shrink-0" />
                    <span className="font-semibold leading-snug">
                      {deliveryZone === 'chattogram'
                        ? t('চট্টগ্রামের ভিতরে ডেলিভারি', 'Inside Chattogram Delivery')
                        : t('চট্টগ্রামের বাইরে ডেলিভারি', 'Outside Chattogram Delivery')}
                      {deliveryEta && (
                        <span className="text-[#4b5563] font-medium"> · {deliveryEta}</span>
                      )}
                    </span>
                  </div>
                  <span className="font-extrabold text-base shrink-0 text-[#111827]">
                    {!configuredFees.isConfigured ? (
                      <span className="text-[#b91c1c] text-sm">{t('নির্ধারিত নয়', 'Not set')}</span>
                    ) : deliveryCharge === 0 ? (
                      <span className="text-[#15803d]">{t('ফ্রি', 'Free')}</span>
                    ) : (
                      formatPrice(deliveryCharge)
                    )}
                  </span>
                </div>

                {/* 5. Full Address */}
                <div>
                  <label
                    htmlFor="checkout-address"
                    className="block text-sm sm:text-[15px] font-bold text-[#111827] mb-2"
                  >
                    <MapPin className="w-4 h-4 inline-block mr-1 -mt-0.5 text-[#15803d]" />
                    {t('৫. সম্পূর্ণ ঠিকানা', '5. Full Address')}{' '}
                    <span className="text-[#b91c1c]">*</span>
                  </label>
                  <textarea
                    ref={addressInputRef}
                    id="checkout-address"
                    rows={3}
                    autoComplete="street-address"
                    value={fullAddress}
                    onChange={e => {
                      setFullAddress(e.target.value);
                      clearFieldError('fullAddress');
                    }}
                    placeholder={t(
                      'বাসা নং, রোড নং, ফ্ল্যাট বা পরিচিত স্থান লিখুন',
                      'House no, road no, flat or nearby landmark'
                    )}
                    aria-invalid={Boolean(fieldErrors.fullAddress)}
                    className={`w-full bg-white rounded-xl px-4 py-3 text-base font-medium text-[#111827] placeholder:text-[#9ca3af] border transition-colors focus:outline-none focus:ring-2 ${
                      fieldErrors.fullAddress
                        ? 'border-[#b91c1c] focus:border-[#b91c1c] focus:ring-[#b91c1c]/15'
                        : 'border-[#c7c3bc] focus:border-[#15803d] focus:ring-[#15803d]/15'
                    }`}
                  />
                  {fieldErrors.fullAddress && (
                    <p className="mt-1.5 text-sm font-semibold text-[#b91c1c] flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{fieldErrors.fullAddress}</span>
                    </p>
                  )}
                </div>
              </section>

              {/* Cash on Delivery Only */}
              <section className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-4 sm:p-5 flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#15803d] text-white flex items-center justify-center shrink-0">
                  <Banknote className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base sm:text-lg font-extrabold text-[#111827]">
                      {t('ক্যাশ অন ডেলিভারি', 'Cash on Delivery')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#15803d] shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      {t('পেমেন্ট মাধ্যম', 'Payment Method')}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#1f2937] mt-1 leading-relaxed">
                    {t(
                      'পণ্য হাতে পাওয়ার পর টাকা পরিশোধ করবেন। কোনো অগ্রিম পেমেন্টের প্রয়োজন নেই।',
                      'Pay in cash when your parcel arrives. No advance payment required.'
                    )}
                  </p>
                </div>
              </section>
            </div>

            {/* Right Column: Order Summary, Coupon & Primary Confirm CTA */}
            <div className="lg:col-span-5 space-y-5 min-w-0">
              <div className="bg-[#faf9f7] rounded-2xl p-5 sm:p-6 border border-[#e6e3dd] space-y-5">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#e6e3dd]">
                  <h3 className="text-base sm:text-lg font-extrabold text-[#111827]">
                    {t('অর্ডারের বিবরণ', 'Order Summary')}
                  </h3>
                  <span className="text-sm font-bold text-[#4b5563] tabular-nums">
                    {fmtNum(totalQty)} {t('টি পণ্য', totalQty === 1 ? 'item' : 'items')}
                  </span>
                </div>

                {/* Product List */}
                <div className="max-h-72 overflow-y-auto divide-y divide-[#e6e3dd] pr-0.5">
                  {resolvedCheckoutItems.map(({ item, pricing }) => {
                    const live = pricing.product;
                    const displayName =
                      language === 'bn'
                        ? pricing.displayNameBn || pricing.displayName
                        : pricing.displayName || pricing.displayNameBn;
                    const thumbSrc = getPreferredProductImage(live);
                    const variantText = pricing.isBundle
                      ? t('কম্বো বান্ডেল মূল্য', 'Combo Bundle Price')
                      : [item.selectedColor, item.selectedSize].filter(Boolean).join(' · ');

                    return (
                      <div
                        key={getCartItemKey(
                          live.id,
                          item.selectedColor,
                          item.selectedSize,
                          pricing.isBundle ? item.bundleId : undefined
                        )}
                        className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <CheckoutItemThumb src={thumbSrc} alt={displayName} />
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm sm:text-[15px] font-bold text-[#111827] leading-snug break-words">
                              {displayName}
                            </p>
                            {variantText && (
                              <p className="text-xs sm:text-sm font-semibold text-[#15803d]">
                                {variantText}
                              </p>
                            )}
                            <p className="text-sm font-semibold text-[#4b5563] tabular-nums">
                              {formatPrice(pricing.unitPrice)} × {fmtNum(item.quantity)}
                            </p>
                          </div>
                        </div>
                        <span className="text-base sm:text-[17px] font-extrabold text-[#111827] tabular-nums shrink-0 text-right pt-0.5">
                          {formatPrice(pricing.unitPrice * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Optional Coupon Code */}
                <div className="border-t border-[#e6e3dd] pt-4 space-y-2.5">
                  <label
                    htmlFor="checkout-coupon-input"
                    className="block text-sm font-bold text-[#374151]"
                  >
                    {t('কুপন কোড (যদি থাকে)', 'Coupon Code (Optional)')}
                  </label>
                  {appliedCoupon ? (
                    <div className="space-y-1.5">
                      <div
                        className={`bg-white border px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 text-sm tabular-nums ${
                          effectiveDiscount > 0
                            ? 'border-[#15803d]/50 text-[#15803d]'
                            : 'border-amber-300 text-amber-900'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 font-bold">
                          <Tag className="w-4 h-4 shrink-0" />
                          <span className="font-mono truncate">{appliedCoupon.code}</span>
                          {effectiveDiscount > 0 && (
                            <span className="shrink-0">(−{formatPrice(effectiveDiscount)})</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            removeCoupon();
                            setCouponError('');
                            setCouponSuccess('');
                          }}
                          className="text-sm font-bold hover:underline cursor-pointer shrink-0"
                        >
                          {t('বাতিল', 'Remove')}
                        </button>
                      </div>
                      {effectiveDiscount > 0 && couponSuccess && (
                        <p className="text-sm font-semibold text-[#15803d] leading-snug flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{couponSuccess}</span>
                        </p>
                      )}
                      {checkoutCouponCheck && !checkoutCouponCheck.valid && (
                        <p className="text-sm font-semibold text-amber-800 leading-snug">
                          {language === 'bn'
                            ? checkoutCouponCheck.message
                            : checkoutCouponCheck.messageEn}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        id="checkout-coupon-input"
                        type="text"
                        value={couponInput}
                        onChange={e => {
                          setCouponInput(e.target.value.toUpperCase());
                          if (couponError) setCouponError('');
                          if (couponSuccess) setCouponSuccess('');
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCheckoutApplyCoupon();
                          }
                        }}
                        placeholder={t('কুপন কোড লিখুন', 'Enter coupon code')}
                        className="flex-1 min-w-0 min-h-[48px] bg-white border border-[#c7c3bc] rounded-xl px-3.5 py-2.5 text-base font-medium uppercase focus:outline-none focus:border-[#15803d]"
                      />
                      <button
                        type="button"
                        disabled={isApplyingCoupon || !couponInput.trim()}
                        onClick={handleCheckoutApplyCoupon}
                        className="bg-[#111827] hover:bg-black text-white text-sm sm:text-base font-bold px-5 min-h-[48px] rounded-xl cursor-pointer transition-colors shrink-0 disabled:opacity-45"
                      >
                        {isApplyingCoupon ? t('যাচাই...', '...') : t('প্রয়োগ', 'Apply')}
                      </button>
                    </div>
                  )}
                  {couponError && (
                    <p className="text-sm font-semibold text-[#b91c1c] leading-snug flex items-start gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{couponError}</span>
                    </p>
                  )}
                </div>

                {/* Clear Bold Price Breakdown */}
                <div className="border-t border-[#e6e3dd] pt-4 space-y-2.5 text-sm sm:text-base text-[#374151] tabular-nums">
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-semibold">{t('পণ্যের মোট মূল্য', 'Subtotal')}</span>
                    <span className="font-bold text-[#111827]">
                      {formatPrice(checkoutSubtotal)}
                    </span>
                  </div>

                  {effectiveDiscount > 0 && (
                    <div className="flex justify-between items-center gap-2 text-[#15803d] font-bold">
                      <span>
                        {t('কুপন ছাড়', 'Coupon Discount')}
                        {effectiveCoupon ? ` (${effectiveCoupon.code})` : ''}
                      </span>
                      <span>−{formatPrice(effectiveDiscount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center gap-2">
                    <span className="font-semibold">
                      {t('ডেলিভারি চার্জ', 'Delivery Charge')}
                    </span>
                    <span className="font-bold text-[#111827]">
                      {!configuredFees.isConfigured ? (
                        <span className="text-[#b91c1c] text-sm">{t('নির্ধারিত নয়', 'Not set')}</span>
                      ) : deliveryCharge === 0 ? (
                        <span className="text-[#15803d] font-extrabold">{t('ফ্রি', 'Free')}</span>
                      ) : (
                        formatPrice(deliveryCharge)
                      )}
                    </span>
                  </div>

                  <div className="border-t-2 border-[#d6d3cd] pt-3.5 mt-1 flex justify-between items-baseline gap-3">
                    <span className="text-lg sm:text-xl font-extrabold text-[#111827]">
                      {t('সর্বমোট মূল্য', 'Final Total')}
                    </span>
                    <span className="price-highlight text-2xl sm:text-3xl font-extrabold tracking-tight">
                      {formatPrice(totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Warnings & Errors */}
              {!configuredFees.isConfigured && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold p-4 rounded-xl flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
                  <span className="leading-relaxed">
                    {t(
                      'অ্যাডমিন প্যানেল থেকে চট্টগ্রাম ও চট্টগ্রামের বাইরের ডেলিভারি চার্জ এখনো নির্ধারণ করা হয়নি।',
                      'Delivery charges for Chattogram and Outside Chattogram are not configured in Admin Settings yet.'
                    )}
                  </span>
                </div>
              )}

              {hasInventoryErrors && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold p-4 rounded-xl flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
                  <span className="leading-relaxed">
                    {t(
                      'নির্বাচিত কিছু পণ্যের পর্যাপ্ত স্টক নেই। অনুগ্রহ করে ব্যাগে গিয়ে পরিমাণ ঠিক করুন।',
                      'Some selected items are unavailable or exceed available stock. Please adjust quantities.'
                    )}
                  </span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="bg-rose-50 border border-rose-200 text-[#b91c1c] text-sm font-semibold p-4 rounded-xl flex items-start gap-2.5"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMessage}</span>
                </div>
              )}

              {/* Large Primary Confirm Order CTA */}
              <div className="space-y-3">
                <button
                  type="submit"
                  disabled={isSubmitting || hasInventoryErrors || !configuredFees.isConfigured}
                  className="w-full bg-[#15803d] hover:bg-[#166534] text-white font-extrabold text-lg sm:text-xl py-4 min-h-[58px] rounded-xl flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:bg-gray-400 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                      <span>{t('অর্ডার সম্পন্ন হচ্ছে...', 'Confirming Order...')}</span>
                    </>
                  ) : hasInventoryErrors ? (
                    <span>{t('পর্যাপ্ত স্টক নেই', 'Stock Unavailable')}</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-6 h-6 shrink-0" />
                      <span>{t('অর্ডার নিশ্চিত করুন', 'Confirm Order')}</span>
                    </>
                  )}
                </button>

                <p className="flex items-center justify-center gap-2 text-sm font-medium text-[#4b5563] text-center">
                  <ShieldCheck className="w-4 h-4 text-[#15803d] shrink-0" />
                  <span>
                    {t(
                      'নিরাপদ অর্ডার · পণ্য হাতে পেয়ে পরিশোধ করুন',
                      'Safe order · Pay cash on delivery'
                    )}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
