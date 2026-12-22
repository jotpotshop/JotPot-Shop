import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  MapPin,
  Truck,
  CreditCard,
  ShieldCheck,
  CheckCircle,
  Home,
  Briefcase,
  AlertCircle,
  Phone,
  User,
  Copy,
  Check,
  Banknote,
  Package,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { useShop, FREE_DELIVERY_THRESHOLD } from '../context/ShopContext';
import {
  calculateDeliveryFee,
  CouponValidationItem,
  getCartItemKey,
  getPreferredProductImage,
  inferDeliveryZone,
  isBundleCartItem,
  resolveCartItemPricing,
  validateCoupon,
} from '../utils/cart';
import { BD_DISTRICTS } from '../data/mockData';

const CheckoutItemThumb: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="w-11 h-11 rounded-md border border-[#e6e3dd] bg-white shrink-0 overflow-hidden flex items-center justify-center">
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
        <Package className="w-4 h-4 text-gray-300" />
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
    setSelectedOrderForInvoice,
    user,
    language,
    deliverySettings,
    paymentSettings,
    t,
    formatPrice,
  } = useShop();

  const [name, setName] = useState(user.name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [alternativePhone, setAlternativePhone] = useState('');
  const [district, setDistrict] = useState('Dhaka (ঢাকা)');
  const [area, setArea] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [deliveryOption, setDeliveryOption] = useState<'inside' | 'outside' | 'chattogram'>('inside');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'bkash' | 'nagad'>('cod');
  const [bkashNumber, setBkashNumber] = useState('');
  const [nagadNumber, setNagadNumber] = useState('');
  const [personalSenderNumber, setPersonalSenderNumber] = useState(user.phone || '');
  const [personalTrxId, setPersonalTrxId] = useState('');
  const [personalAmount, setPersonalAmount] = useState('');
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const codEnabled = paymentSettings.codEnabled !== false;
  const bkashEnabled = paymentSettings.bkashEnabled !== false;
  const nagadEnabled = paymentSettings.nagadEnabled !== false;

  // Keep user info synced when logging in or opening modal
  useEffect(() => {
    if (activeModal !== 'checkout') return;
    setErrorMessage('');
    if (user.name && !name) setName(user.name);
    if (user.phone && !phone) setPhone(user.phone);
    if (user.phone && !personalSenderNumber) setPersonalSenderNumber(user.phone);

    // Ensure selected payment method is enabled in settings
    if (paymentMethod === 'cod' && !codEnabled) {
      if (bkashEnabled) setPaymentMethod('bkash');
      else if (nagadEnabled) setPaymentMethod('nagad');
    } else if (paymentMethod === 'bkash' && !bkashEnabled) {
      if (codEnabled) setPaymentMethod('cod');
      else if (nagadEnabled) setPaymentMethod('nagad');
    } else if (paymentMethod === 'nagad' && !nagadEnabled) {
      if (codEnabled) setPaymentMethod('cod');
      else if (bkashEnabled) setPaymentMethod('bkash');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModal, user.name, user.phone, codEnabled, bkashEnabled, nagadEnabled]);

  // Lock background scroll & support Escape key close when not submitting
  useEffect(() => {
    if (activeModal !== 'checkout') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitLockRef.current) {
        if (buyNowItem) {
          clearBuyNow();
        }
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

  const isBuyNowMode = Boolean(buyNowItem);
  const checkoutItems = buyNowItem ? [buyNowItem] : cart;

  const handleClose = () => {
    if (isBuyNowMode) {
      clearBuyNow();
    }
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
          className="bg-white rounded-2xl w-full max-w-md border border-[#e6e3dd] p-7 text-center space-y-4"
        >
          <div className="w-14 h-14 rounded-full bg-[#faf9f7] border border-[#e6e3dd] text-gray-400 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-editorial font-bold text-lg text-[#111827]">
              {t('চেকআউটের জন্য কোনো পণ্য নেই', 'No items ready for checkout')}
            </h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              {t(
                'অর্ডার সম্পন্ন করতে প্রথমে আপনার পছন্দের পণ্যটি ব্যাগে যোগ করুন।',
                'Add a product to your shopping bag before proceeding to checkout.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-3 min-h-[44px] bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
          >
            {t('কেনাকাটা শুরু করুন', 'Continue Shopping')}
          </button>
        </div>
      </div>
    );
  }

  // Always resolve live catalog & bundle prices & stock
  const resolvedCheckoutItems = checkoutItems.map(item => {
    const pricing = resolveCartItemPricing(item, products, bundles);
    return { item, pricing };
  });

  const checkoutSubtotal = resolvedCheckoutItems.reduce(
    (sum, entry) => sum + entry.pricing.unitPrice * entry.item.quantity,
    0
  );

  // Apply coupon only if valid against the current checkout items & rules
  const effectiveCoupon = appliedCoupon;
  const checkoutCouponItems: CouponValidationItem[] = resolvedCheckoutItems.map(({ item, pricing }) => ({
    productId: pricing.product.id,
    category: pricing.product.category,
    bundleProductIds: pricing.isBundle ? pricing.bundle?.productIds || item.bundleProductIds : undefined,
    bundleCategories: pricing.isBundle ? pricing.bundleProducts.map(p => p.category) : undefined,
    price: pricing.unitPrice,
    quantity: item.quantity,
  }));
  const checkoutCouponCheck = effectiveCoupon
    ? validateCoupon(effectiveCoupon, checkoutSubtotal, {
        items: checkoutCouponItems,
        customerKey: (user.uid || phone || '').trim() || undefined,
      })
    : null;
  const effectiveDiscount = checkoutCouponCheck?.valid ? checkoutCouponCheck.discount : 0;

  const handleCheckoutApplyCoupon = async () => {
    setCouponError('');
    const code = couponInput.trim();
    if (!code || isApplyingCoupon) return;
    setIsApplyingCoupon(true);
    try {
      const res = await applyCoupon(code);
      if (!res.success) {
        setCouponError(res.message);
      } else {
        setCouponInput('');
      }
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const freeThreshold =
    typeof deliverySettings?.freeDeliveryThreshold === 'number' &&
    deliverySettings.freeDeliveryThreshold > 0
      ? deliverySettings.freeDeliveryThreshold
      : FREE_DELIVERY_THRESHOLD;
  const isFreeThresholdMet = checkoutSubtotal >= freeThreshold;

  const deliveryCharge = calculateDeliveryFee(
    checkoutSubtotal,
    district,
    deliveryOption,
    deliverySettings,
    checkoutItems.length
  );

  const totalAmount = Math.max(0, checkoutSubtotal - effectiveDiscount + deliveryCharge);

  const handleSelectSavedAddress = (addrId: string) => {
    const addr = savedAddresses.find(a => a.id === addrId);
    if (!addr) return;
    setName(addr.name);
    setPhone(addr.phone);
    setDistrict(addr.district);
    setArea(addr.area);
    setFullAddress(addr.fullAddress);
    setDeliveryOption(inferDeliveryZone(addr.district));
  };

  const handleDistrictChange = (dist: string) => {
    setDistrict(dist);
    setDeliveryOption(inferDeliveryZone(dist));
  };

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
  const noPaymentEnabled = !codEnabled && !bkashEnabled && !nagadEnabled;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setErrorMessage('');

    if (noPaymentEnabled) {
      setErrorMessage(
        t('বর্তমানে কোনো পেমেন্ট মাধ্যম সক্রিয় নেই।', 'No payment method is currently enabled.')
      );
      return;
    }

    if (hasInventoryErrors) {
      setErrorMessage(
        t(
          'নির্বাচিত কিছু পণ্যের পর্যাপ্ত স্টক নেই বা উপলব্ধ নয়। অনুগ্রহ করে পরিমাণ ঠিক করুন।',
          'Some selected items are unavailable or exceed available stock. Please adjust before ordering.'
        )
      );
      return;
    }

    if (!name.trim()) {
      setErrorMessage(t('দয়া করে আপনার পূর্ণ নাম লিখুন', 'Please enter your full name'));
      return;
    }

    const cleanPhone = phone.trim().replace(/\D/g, '');
    if (cleanPhone.length < 11) {
      setErrorMessage(
        t(
          'সঠিক ১১ ডিজিটের ফোন নম্বর দিন (যেমন: 017XXXXXXXX)',
          'Please enter a valid 11-digit mobile number'
        )
      );
      return;
    }

    if (!area.trim()) {
      setErrorMessage(t('দয়া করে থানা / এলাকা লিখুন', 'Please enter your area / thana'));
      return;
    }

    if (!fullAddress.trim()) {
      setErrorMessage(
        t('দয়া করে বিস্তারিত ঠিকানা প্রদান করুন', 'Please provide your full delivery address')
      );
      return;
    }

    if (paymentMethod === 'bkash') {
      const isPersonal = paymentSettings.bkashAccountType === 'Personal';
      if (isPersonal) {
        const cleanSender = personalSenderNumber.trim().replace(/\D/g, '');
        if (cleanSender.length < 11) {
          setErrorMessage(
            t(
              'সঠিক ১১ ডিজিটের বিকাশ প্রেরক নম্বর দিন',
              'Please enter a valid 11-digit sender bKash number'
            )
          );
          return;
        }
        if (!personalTrxId.trim()) {
          setErrorMessage(
            t(
              'বিকাশ সেন্ড মানি করার পর ট্রানজেকশন আইডি (TrxID) প্রদান করুন',
              'Please enter your bKash Transaction ID (TrxID)'
            )
          );
          return;
        }
      } else if (bkashNumber.trim().replace(/\D/g, '').length < 11) {
        setErrorMessage(
          t('সঠিক ১১ ডিজিটের বিকাশ নম্বর প্রদান করুন', 'Please enter a valid 11-digit bKash number')
        );
        return;
      }
    }

    if (paymentMethod === 'nagad') {
      const isPersonal = paymentSettings.nagadAccountType === 'Personal';
      if (isPersonal) {
        const cleanSender = personalSenderNumber.trim().replace(/\D/g, '');
        if (cleanSender.length < 11) {
          setErrorMessage(
            t(
              'সঠিক ১১ ডিজিটের নগদ প্রেরক নম্বর দিন',
              'Please enter a valid 11-digit sender Nagad number'
            )
          );
          return;
        }
        if (!personalTrxId.trim()) {
          setErrorMessage(
            t(
              'নগদ সেন্ড মানি করার পর ট্রানজেকশন আইডি (TrxID) প্রদান করুন',
              'Please enter your Nagad Transaction ID (TrxID)'
            )
          );
          return;
        }
      } else if (nagadNumber.trim().replace(/\D/g, '').length < 11) {
        setErrorMessage(
          t('সঠিক ১১ ডিজিটের নগদ নম্বর প্রদান করুন', 'Please enter a valid 11-digit Nagad number')
        );
        return;
      }
    }

    let paymentDetailsObj:
      | {
          senderNumber?: string;
          trxId?: string;
          amount?: number;
          accountType?: 'Merchant' | 'Personal';
        }
      | undefined = undefined;

    if (paymentMethod === 'bkash') {
      const isPersonal = paymentSettings.bkashAccountType === 'Personal';
      const parsedAmount = Number(personalAmount);
      paymentDetailsObj = {
        senderNumber: isPersonal ? personalSenderNumber.trim() : bkashNumber.trim(),
        trxId: isPersonal ? personalTrxId.trim().toUpperCase() : undefined,
        amount: isPersonal && parsedAmount > 0 ? parsedAmount : totalAmount,
        accountType: isPersonal ? 'Personal' : 'Merchant',
      };
    } else if (paymentMethod === 'nagad') {
      const isPersonal = paymentSettings.nagadAccountType === 'Personal';
      const parsedAmount = Number(personalAmount);
      paymentDetailsObj = {
        senderNumber: isPersonal ? personalSenderNumber.trim() : nagadNumber.trim(),
        trxId: isPersonal ? personalTrxId.trim().toUpperCase() : undefined,
        amount: isPersonal && parsedAmount > 0 ? parsedAmount : totalAmount,
        accountType: isPersonal ? 'Personal' : 'Merchant',
      };
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await placeOrder({
        customerName: name,
        phone: phone,
        alternativePhone: alternativePhone || undefined,
        district: district,
        area: area,
        fullAddress: fullAddress,
        customerNote: customerNote || undefined,
        deliveryOption: deliveryOption,
        paymentMethod: paymentMethod,
        orderSource: 'Website',
        paymentDetails: paymentDetailsObj,
        itemsOverride: isBuyNowMode ? checkoutItems : undefined,
        couponOverride: effectiveDiscount > 0 ? effectiveCoupon : null,
        isBuyNow: isBuyNowMode,
      });

      if (!result.success || !result.order) {
        setErrorMessage(
          result.error ||
            t(
              'অর্ডার সম্পন্ন করা যায়নি। অনুগ্রহ করে স্টক চেক করুন।',
              'Failed to place order. Please check stock.'
            )
        );
        return;
      }

      setSelectedOrderForInvoice(result.order);
      setActiveModal('orderConfirmation');
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          t(
            'অর্ডার প্রক্রিয়াকরণে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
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
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-2.5 sm:p-6 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget && !isSubmitting) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('অর্ডার ও ডেলিভারি তথ্য', 'Express Checkout')}
        className="bg-white rounded-xl w-full max-w-4xl overflow-hidden my-auto border border-[#e6e3dd] flex flex-col max-h-[94dvh]"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#e6e3dd] flex items-center justify-between gap-2 bg-[#faf9f7] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111827] text-white flex items-center justify-center shrink-0">
              <Truck className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-editorial font-bold text-base sm:text-lg text-[#111827] leading-tight break-words">
                {isBuyNowMode
                  ? t('সরাসরি দ্রুত অর্ডার', 'Express Direct Order')
                  : t('অর্ডার ও ডেলিভারি তথ্য', 'Express Checkout')}
              </h3>
              <p className="text-[11px] sm:text-xs text-gray-500 leading-snug break-words mt-0.5">
                {isBuyNowMode
                  ? t(
                      'শুধু নির্বাচিত পণ্যটি অর্ডার হবে — ব্যাগের অন্য পণ্য অপরিবর্তিত থাকবে',
                      'Ordering only this item — your shopping bag stays intact'
                    )
                  : t(
                      'লগইন ছাড়াই দ্রুত অর্ডার সম্পন্ন করুন',
                      'Guest checkout enabled — complete your order quickly'
                    )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleClose}
            aria-label={t('বন্ধ করুন', 'Close')}
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-gray-500 hover:text-[#111827] rounded-lg hover:bg-white transition-colors cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simple 3-Step Visual Guide */}
        <div
          aria-label={t('অর্ডার ধাপসমূহ', 'Order steps')}
          className="px-4 sm:px-6 py-2.5 bg-white border-b border-[#e6e3dd] shrink-0"
        >
          <ol className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
            <li className="flex items-center gap-1.5 font-semibold text-[#111827] min-w-0">
              <span className="w-5 h-5 rounded-full bg-[#15803d] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {language === 'bn' ? '১' : '1'}
              </span>
              <span className="truncate">{t('তথ্য ও ঠিকানা', 'Details')}</span>
            </li>
            <li className="h-px flex-1 bg-[#e6e3dd]" aria-hidden="true" />
            <li className="flex items-center gap-1.5 font-semibold text-[#111827] min-w-0">
              <span className="w-5 h-5 rounded-full bg-[#111827] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {language === 'bn' ? '২' : '2'}
              </span>
              <span className="truncate">{t('পেমেন্ট', 'Payment')}</span>
            </li>
            <li className="h-px flex-1 bg-[#e6e3dd]" aria-hidden="true" />
            <li className="flex items-center gap-1.5 font-medium text-gray-500 min-w-0">
              <span className="w-5 h-5 rounded-full bg-[#faf9f7] border border-[#e6e3dd] text-gray-600 text-[10px] font-bold flex items-center justify-center shrink-0">
                {language === 'bn' ? '৩' : '3'}
              </span>
              <span className="truncate">{t('নিশ্চিতকরণ', 'Confirm')}</span>
            </li>
          </ol>
        </div>

        {/* Checkout Form Body */}
        <form
          onSubmit={handleSubmitOrder}
          className="flex-1 overflow-y-auto p-4 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-8"
        >
          {/* Left Column: Delivery & Address Info (7 cols) */}
          <div className="md:col-span-7 space-y-4 sm:space-y-5 min-w-0">
            {/* Saved Addresses quick pick */}
            {savedAddresses.length > 0 && (
              <div>
                <span className="text-xs font-semibold text-gray-500 block mb-2">
                  {t('সংরক্ষিত ঠিকানা থেকে বেছে নিন:', 'Saved addresses:')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {savedAddresses.map(addr => (
                    <button
                      type="button"
                      key={addr.id}
                      onClick={() => handleSelectSavedAddress(addr.id)}
                      className="bg-[#faf9f7] hover:bg-white text-[#111827] border border-[#e6e3dd] hover:border-[#111827] rounded-lg px-3 py-1.5 min-h-[36px] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {addr.label === 'Home' ? (
                        <Home className="w-3.5 h-3.5 text-gray-500" />
                      ) : (
                        <Briefcase className="w-3.5 h-3.5 text-gray-500" />
                      )}
                      <span>
                        {addr.label}: {addr.area}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Customer Contact */}
            <div className="bg-[#faf9f7] p-4 rounded-xl border border-[#e6e3dd] space-y-3.5">
              <h4 className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#15803d]" />
                <span>{t('গ্রাহকের তথ্য', 'Customer Details')}</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="checkout-name" className="block text-xs font-semibold text-gray-700 mb-1">
                    {t('আপনার নাম *', 'Full Name *')}
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder={t('যেমন: তানভীর আহমেদ', 'e.g. Tanvir Ahmed')}
                    className="w-full min-h-[44px] bg-white border border-[#e6e3dd] rounded-lg px-3.5 py-2 text-xs sm:text-sm text-[#111827] focus:outline-none focus:border-[#111827]"
                  />
                </div>

                <div>
                  <label htmlFor="checkout-phone" className="block text-xs font-semibold text-gray-700 mb-1">
                    {t('মোবাইল নম্বর * (১১ ডিজিট)', 'Phone Number * (11 Digits)')}
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="checkout-phone"
                      type="tel"
                      inputMode="tel"
                      required
                      autoComplete="tel"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[44px] bg-white border border-[#e6e3dd] rounded-lg pl-9 pr-3 py-2 text-xs sm:text-sm text-[#111827] focus:outline-none focus:border-[#111827] font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="checkout-alt-phone" className="block text-xs font-semibold text-gray-700 mb-1">
                  {t('বিকল্প মোবাইল নম্বর (ঐচ্ছিক)', 'Alternative Phone Number (Optional)')}
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="checkout-alt-phone"
                    type="tel"
                    inputMode="tel"
                    value={alternativePhone}
                    onChange={e => setAlternativePhone(e.target.value)}
                    placeholder="018XXXXXXXX"
                    className="w-full min-h-[44px] bg-white border border-[#e6e3dd] rounded-lg pl-9 pr-3 py-2 text-xs sm:text-sm text-[#111827] focus:outline-none focus:border-[#111827] font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Location & Address */}
            <div className="bg-[#faf9f7] p-4 rounded-xl border border-[#e6e3dd] space-y-3.5">
              <h4 className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#15803d]" />
                <span>{t('ডেলিভারি ঠিকানা', 'Delivery Address')}</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="checkout-district" className="block text-xs font-semibold text-gray-700 mb-1">
                    {t('জেলা নির্বাচন করুন *', 'District *')}
                  </label>
                  <select
                    id="checkout-district"
                    value={district}
                    onChange={e => handleDistrictChange(e.target.value)}
                    className="w-full min-h-[44px] bg-white border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#111827] focus:outline-none focus:border-[#111827]"
                  >
                    {BD_DISTRICTS.map(d => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="checkout-area" className="block text-xs font-semibold text-gray-700 mb-1">
                    {t('থানা / এলাকা *', 'Area / Thana *')}
                  </label>
                  <input
                    id="checkout-area"
                    type="text"
                    required
                    value={area}
                    onChange={e => setArea(e.target.value)}
                    placeholder={t('যেমন: ধানমন্ডি / মিরপুর / আগ্রাবাদ', 'e.g. Dhanmondi / Agrabad')}
                    className="w-full min-h-[44px] bg-white border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#111827] focus:outline-none focus:border-[#111827]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="checkout-address" className="block text-xs font-semibold text-gray-700 mb-1">
                  {t('পূর্ণ বিস্তারিত ঠিকানা (বাসা, রোড, ব্লক) *', 'Full House Address *')}
                </label>
                <textarea
                  id="checkout-address"
                  rows={2}
                  required
                  autoComplete="street-address"
                  value={fullAddress}
                  onChange={e => setFullAddress(e.target.value)}
                  placeholder={t(
                    'বাড়ি নং, রোড নং, ফ্ল্যাট বা পরিচিত স্থান...',
                    'House No, Road No, Flat or Nearby Landmark...'
                  )}
                  className="w-full bg-white border border-[#e6e3dd] rounded-lg p-3 text-xs sm:text-sm text-[#111827] focus:outline-none focus:border-[#111827]"
                />
              </div>

              <div>
                <label htmlFor="checkout-note" className="block text-xs font-semibold text-gray-700 mb-1">
                  {t('বিশেষ কোনো নির্দেশনা (ঐচ্ছিক)', 'Delivery Note (Optional)')}
                </label>
                <input
                  id="checkout-note"
                  type="text"
                  value={customerNote}
                  onChange={e => setCustomerNote(e.target.value)}
                  placeholder={t(
                    'যেমন: বিকাল ৪টার পর ডেলিভারি দিবেন...',
                    'e.g. Call before delivery, deliver after 4 PM...'
                  )}
                  className="w-full min-h-[44px] bg-white border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#111827] focus:outline-none focus:border-[#111827]"
                />
              </div>

              {/* Delivery Zone Selector */}
              <div className="pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="block text-xs font-semibold text-gray-700">
                    {t('ডেলিভারি জোন:', 'Delivery Zone:')}
                  </label>
                  {deliverySettings.chattogramFreeDeliveryOffer && (
                    <span className="text-[11px] text-[#15803d] font-semibold">
                      {t('চট্টগ্রাম সিটিতে ফ্রি ডেলিভারি চলছে', 'Chattogram free delivery active')}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
                  <button
                    type="button"
                    onClick={() => setDeliveryOption('inside')}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                      deliveryOption === 'inside'
                        ? 'border-[#15803d] bg-[#f0fdf4] text-[#111827]'
                        : 'border-[#e6e3dd] bg-white text-gray-700 hover:border-[#9ca3af]'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      {t('ঢাকা সিটি ভেতরে', 'Inside Dhaka City')}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {isFreeThresholdMet || deliverySettings.dhakaFreeDeliveryOffer ? (
                        <span className="text-[#15803d] font-semibold">
                          {t('ফ্রি ডেলিভারি', 'Free Delivery')}
                        </span>
                      ) : (
                        `${formatPrice(deliverySettings.insideDhakaFee ?? 60)} (${deliverySettings.insideDhakaDays || '১-২ দিন'})`
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryOption('chattogram')}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                      deliveryOption === 'chattogram'
                        ? 'border-[#15803d] bg-[#f0fdf4] text-[#111827]'
                        : 'border-[#e6e3dd] bg-white text-gray-700 hover:border-[#9ca3af]'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      {t('চট্টগ্রাম সিটি', 'Chattogram City')}
                    </div>
                    <div className="text-[11px] mt-0.5">
                      {isFreeThresholdMet || deliverySettings.chattogramFreeDeliveryOffer ? (
                        <span className="text-[#15803d] font-semibold">
                          {t('ফ্রি ডেলিভারি (৳০)', 'Free Delivery (৳0)')}
                        </span>
                      ) : (
                        <span className="text-gray-600">
                          {`${formatPrice(deliverySettings.chattogramFee ?? 80)} (${deliverySettings.chattogramDays || '১-২ দিন'})`}
                        </span>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryOption('outside')}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                      deliveryOption === 'outside'
                        ? 'border-[#15803d] bg-[#f0fdf4] text-[#111827]'
                        : 'border-[#e6e3dd] bg-white text-gray-700 hover:border-[#9ca3af]'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      {t('অন্যান্য জেলা', 'Other Districts')}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {isFreeThresholdMet ? (
                        <span className="text-[#15803d] font-semibold">
                          {t('ফ্রি ডেলিভারি', 'Free Delivery')}
                        </span>
                      ) : (
                        `${formatPrice(deliverySettings.outsideDhakaFee ?? 120)} (${deliverySettings.outsideDhakaDays || '২-৩ দিন'})`
                      )}
                    </div>
                  </button>
                </div>

                {deliveryOption === 'chattogram' && deliverySettings.chattogramFreeDeliveryOffer && (
                  <div className="mt-2.5 p-2.5 rounded-lg bg-white border border-[#15803d]/30 text-xs text-[#15803d] flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">
                      {deliverySettings.chattogramOfferTextBn ||
                        'চট্টগ্রাম সিটির গ্রাহকদের জন্য ডেলিভারি চার্জ সম্পূর্ণ ফ্রি!'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="bg-[#faf9f7] p-4 rounded-xl border border-[#e6e3dd] space-y-3.5">
              <h4 className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[#15803d]" />
                <span>{t('পেমেন্ট মাধ্যম নির্বাচন করুন', 'Payment Method')}</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {codEnabled && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-[#15803d] bg-[#f0fdf4] text-[#111827]'
                        : 'border-[#e6e3dd] bg-white text-gray-700 hover:border-[#9ca3af]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-[#15803d] shrink-0" />
                      <span className="text-xs font-semibold">
                        {t('ক্যাশ অন ডেলিভারি', 'Cash on Delivery')}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      {t('পণ্য হাতে পেয়ে টাকা দিন', 'Pay on delivery')}
                    </p>
                  </button>
                )}

                {bkashEnabled && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('bkash')}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                      paymentMethod === 'bkash'
                        ? 'border-[#15803d] bg-[#f0fdf4] text-[#111827]'
                        : 'border-[#e6e3dd] bg-white text-gray-700 hover:border-[#9ca3af]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-[#111827] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                        b
                      </span>
                      <span className="text-xs font-semibold text-[#111827]">
                        {t('বিকাশ (bKash)', 'bKash')}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      {t('মোবাইল ব্যাংকিং', 'Mobile Banking')}
                    </p>
                  </button>
                )}

                {nagadEnabled && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('nagad')}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                      paymentMethod === 'nagad'
                        ? 'border-[#15803d] bg-[#f0fdf4] text-[#111827]'
                        : 'border-[#e6e3dd] bg-white text-gray-700 hover:border-[#9ca3af]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-[#111827] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                        N
                      </span>
                      <span className="text-xs font-semibold text-[#111827]">
                        {t('নগদ (Nagad)', 'Nagad')}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      {t('মোবাইল ব্যাংকিং', 'Mobile Banking')}
                    </p>
                  </button>
                )}
              </div>

              {/* bKash Payment Form */}
              {bkashEnabled && paymentMethod === 'bkash' && (
                <div className="mt-2 bg-white p-4 rounded-lg border border-[#e6e3dd] space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#e6e3dd]">
                    <span className="text-xs font-bold text-[#111827]">
                      {paymentSettings.bkashAccountType === 'Personal'
                        ? t('বিকাশ পার্সোনাল সেন্ড মানি', 'bKash Personal Send Money')
                        : t('বিকাশ মার্চেন্ট পেমেন্ট', 'bKash Merchant Payment')}
                    </span>
                    <span className="text-[11px] text-[#6b7280] font-medium">
                      {paymentSettings.bkashAccountType === 'Personal' ? 'Personal' : 'Merchant'}
                    </span>
                  </div>

                  {paymentSettings.bkashAccountType === 'Personal' ? (
                    <div className="space-y-3">
                      <div className="bg-[#faf9f7] p-3 rounded-lg border border-[#e6e3dd] space-y-2">
                        <p className="text-xs text-gray-700 leading-relaxed">
                          {paymentSettings.bkashInstructionsBn ||
                            'বিকাশ অ্যাপ অথবা *247# ডায়াল করে নিচের নম্বরে সেন্ড মানি সম্পন্ন করুন:'}
                        </p>
                        <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-lg border border-[#e6e3dd]">
                          <div className="min-w-0">
                            <span className="text-[11px] text-gray-500 block">
                              {t('পার্সোনাল বিকাশ নম্বর:', 'bKash Number:')}
                            </span>
                            <span className="text-xs font-mono font-bold text-[#111827] tabular-nums">
                              {paymentSettings.bkashNumber || t('নম্বর কনফিগার করা হয়নি', 'Not configured')}
                            </span>
                          </div>
                          {paymentSettings.bkashNumber && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(paymentSettings.bkashNumber);
                                setCopiedNumber(true);
                                setTimeout(() => setCopiedNumber(false), 2000);
                              }}
                              className="bg-[#faf9f7] hover:bg-gray-100 text-[#111827] border border-[#e6e3dd] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                            >
                              {copiedNumber ? (
                                <Check className="w-3 h-3 text-[#15803d]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedNumber ? t('কপি হয়েছে', 'Copied') : t('কপি', 'Copy')}</span>
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#111827] font-semibold pt-1 tabular-nums">
                          <span>{t('সেন্ড মানি অ্যামাউন্ট:', 'Amount to Send:')}</span>
                          <span className="price-highlight">
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                            {t('১. আপনার বিকাশ নম্বর *', '1. Sender bKash Number *')}
                          </label>
                          <input
                            type="tel"
                            required
                            value={personalSenderNumber}
                            onChange={e => setPersonalSenderNumber(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className="w-full min-h-[38px] bg-white border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums focus:outline-none focus:border-[#111827]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                            {t('২. ট্রানজেকশন আইডি (TrxID) *', '2. Transaction ID (TrxID) *')}
                          </label>
                          <input
                            type="text"
                            required
                            value={personalTrxId}
                            onChange={e => setPersonalTrxId(e.target.value)}
                            placeholder="BL9A7K2M4P"
                            className="w-full min-h-[38px] bg-white border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs font-mono uppercase focus:outline-none focus:border-[#111827]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                          {t('৩. প্রেরিত টাকার পরিমাণ (৳)', '3. Paid Amount (৳)')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={personalAmount}
                          onChange={e => setPersonalAmount(e.target.value)}
                          placeholder={String(totalAmount)}
                          className="w-full min-h-[38px] bg-white border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold text-[#111827] tabular-nums focus:outline-none focus:border-[#111827]"
                        />
                        <p className="text-[11px] text-gray-500 mt-1">
                          {t(
                            'অ্যাডমিন TrxID যাচাই করার পর পেমেন্ট স্ট্যাটাস Paid হিসেবে আপডেট হবে।',
                            'Payment status remains Pending until admin verifies your TrxID.'
                          )}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        {t('আপনার বিকাশ নম্বর প্রদান করুন:', 'Enter Your bKash Number:')}
                      </label>
                      <input
                        type="tel"
                        value={bkashNumber}
                        onChange={e => setBkashNumber(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="w-full min-h-[40px] bg-white border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs font-mono tabular-nums focus:outline-none focus:border-[#111827]"
                      />
                      <p className="text-[11px] text-gray-500 mt-1">
                        {t(
                          'অর্ডার নিশ্চিত করার পর পেমেন্ট যাচাই করা হবে।',
                          'Payment will be verified upon confirmation.'
                        )}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Nagad Payment Form */}
              {nagadEnabled && paymentMethod === 'nagad' && (
                <div className="mt-2 bg-white p-4 rounded-lg border border-[#e6e3dd] space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#e6e3dd]">
                    <span className="text-xs font-bold text-[#111827]">
                      {paymentSettings.nagadAccountType === 'Personal'
                        ? t('নগদ পার্সোনাল সেন্ড মানি', 'Nagad Personal Send Money')
                        : t('নগদ মার্চেন্ট পেমেন্ট', 'Nagad Merchant Payment')}
                    </span>
                    <span className="text-[11px] text-[#6b7280] font-medium">
                      {paymentSettings.nagadAccountType === 'Personal' ? 'Personal' : 'Merchant'}
                    </span>
                  </div>

                  {paymentSettings.nagadAccountType === 'Personal' ? (
                    <div className="space-y-3">
                      <div className="bg-[#faf9f7] p-3 rounded-lg border border-[#e6e3dd] space-y-2">
                        <p className="text-xs text-gray-700 leading-relaxed">
                          {paymentSettings.nagadInstructionsBn ||
                            'নগদ অ্যাপ অথবা *167# ডায়াল করে নিচের নম্বরে সেন্ড মানি সম্পন্ন করুন:'}
                        </p>
                        <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-lg border border-[#e6e3dd]">
                          <div className="min-w-0">
                            <span className="text-[11px] text-gray-500 block">
                              {t('পার্সোনাল নগদ নম্বর:', 'Nagad Number:')}
                            </span>
                            <span className="text-xs font-mono font-bold text-[#111827] tabular-nums">
                              {paymentSettings.nagadNumber || t('নম্বর কনফিগার করা হয়নি', 'Not configured')}
                            </span>
                          </div>
                          {paymentSettings.nagadNumber && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(paymentSettings.nagadNumber);
                                setCopiedNumber(true);
                                setTimeout(() => setCopiedNumber(false), 2000);
                              }}
                              className="bg-[#faf9f7] hover:bg-gray-100 text-[#111827] border border-[#e6e3dd] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                            >
                              {copiedNumber ? (
                                <Check className="w-3 h-3 text-[#15803d]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedNumber ? t('কপি হয়েছে', 'Copied') : t('কপি', 'Copy')}</span>
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#111827] font-semibold pt-1 tabular-nums">
                          <span>{t('সেন্ড মানি অ্যামাউন্ট:', 'Amount to Send:')}</span>
                          <span className="price-highlight">
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                            {t('১. আপনার নগদ নম্বর *', '1. Sender Nagad Number *')}
                          </label>
                          <input
                            type="tel"
                            required
                            value={personalSenderNumber}
                            onChange={e => setPersonalSenderNumber(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className="w-full min-h-[38px] bg-white border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums focus:outline-none focus:border-[#111827]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                            {t('২. ট্রানজেকশন আইডি (TrxID) *', '2. Transaction ID (TrxID) *')}
                          </label>
                          <input
                            type="text"
                            required
                            value={personalTrxId}
                            onChange={e => setPersonalTrxId(e.target.value)}
                            placeholder="72K9M2P"
                            className="w-full min-h-[38px] bg-white border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs font-mono uppercase focus:outline-none focus:border-[#111827]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                          {t('৩. প্রেরিত টাকার পরিমাণ (৳)', '3. Paid Amount (৳)')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={personalAmount}
                          onChange={e => setPersonalAmount(e.target.value)}
                          placeholder={String(totalAmount)}
                          className="w-full min-h-[38px] bg-white border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold text-[#111827] tabular-nums focus:outline-none focus:border-[#111827]"
                        />
                        <p className="text-[11px] text-gray-500 mt-1">
                          {t(
                            'অ্যাডমিন TrxID যাচাই করার পর পেমেন্ট স্ট্যাটাস Paid হিসেবে আপডেট হবে।',
                            'Payment status remains Pending until admin verifies your TrxID.'
                          )}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        {t('আপনার নগদ নম্বর প্রদান করুন:', 'Enter Your Nagad Number:')}
                      </label>
                      <input
                        type="tel"
                        value={nagadNumber}
                        onChange={e => setNagadNumber(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="w-full min-h-[40px] bg-white border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs font-mono tabular-nums focus:outline-none focus:border-[#111827]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Order Summary & Place Button (5 cols) */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-4 min-w-0">
            <div className="bg-[#faf9f7] rounded-xl p-4 sm:p-5 border border-[#e6e3dd] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#111827]">
                  {t('অর্ডার সারাংশ', 'Order Summary')}
                </h4>
                <span className="text-[11px] font-semibold text-gray-500 tabular-nums">
                  {checkoutItems.reduce((s, i) => s + i.quantity, 0)}{' '}
                  {t('টি পণ্য', 'items')}
                </span>
              </div>

              {/* Preview items with live prices & size/color variants */}
              <div className="max-h-56 overflow-y-auto divide-y divide-[#e6e3dd] space-y-2 pr-1">
                {resolvedCheckoutItems.map(({ item, pricing }) => {
                  const live = pricing.product;
                  const unitPrice = pricing.unitPrice;
                  const displayName =
                    language === 'bn'
                      ? pricing.displayNameBn || pricing.displayName
                      : pricing.displayName || pricing.displayNameBn;
                  const thumbSrc = getPreferredProductImage(live);
                  const variantText = pricing.isBundle
                    ? t('কম্বো বান্ডেল', 'Combo Bundle')
                    : [item.selectedColor, item.selectedSize].filter(Boolean).join(' · ');

                  return (
                    <div
                      key={getCartItemKey(
                        live.id,
                        item.selectedColor,
                        item.selectedSize,
                        pricing.isBundle ? item.bundleId : undefined
                      )}
                      className="pt-2.5 first:pt-0 flex items-center justify-between text-xs gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckoutItemThumb src={thumbSrc} alt={displayName} />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#111827] break-words leading-snug">{displayName}</p>
                          <p className="text-[11px] text-gray-500 tabular-nums mt-0.5">
                            {formatPrice(unitPrice)} × {item.quantity}
                          </p>
                          {variantText && (
                            <p className="text-[11px] text-gray-500 break-words leading-snug">{variantText}</p>
                          )}
                        </div>
                      </div>
                      <span className="price-highlight shrink-0 text-right">
                        {formatPrice(unitPrice * item.quantity)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Private Coupon Input (No public codes listed) */}
              <div className="border-t border-[#e6e3dd] pt-3 space-y-2">
                <label htmlFor="checkout-coupon-input" className="block text-[11px] font-semibold text-[#111827]">
                  {t('কুপন কোড (যদি থাকে)', 'Coupon Code (optional)')}
                </label>
                {appliedCoupon ? (
                  <div className="space-y-1">
                    <div
                      className={`bg-white border px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs tabular-nums ${
                        effectiveDiscount > 0
                          ? 'border-[#15803d]/35 text-[#15803d]'
                          : 'border-amber-300 text-amber-900'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate font-mono font-bold">{appliedCoupon.code}</span>
                        {effectiveDiscount > 0 && (
                          <span className="shrink-0">(−{formatPrice(effectiveDiscount)})</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          removeCoupon();
                          setCouponError('');
                        }}
                        className="text-[11px] font-semibold text-[#15803d] hover:underline cursor-pointer shrink-0"
                      >
                        {t('বাতিল', 'Remove')}
                      </button>
                    </div>
                    {checkoutCouponCheck && !checkoutCouponCheck.valid && (
                      <p className="text-[11px] text-amber-800 leading-snug">
                        {language === 'bn' ? checkoutCouponCheck.message : checkoutCouponCheck.messageEn}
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
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCheckoutApplyCoupon();
                        }
                      }}
                      placeholder={t('কোড লিখুন', 'Enter code')}
                      className="flex-1 min-w-0 min-h-[38px] bg-white border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs uppercase focus:outline-none focus:border-[#111827]"
                    />
                    <button
                      type="button"
                      disabled={isApplyingCoupon}
                      onClick={handleCheckoutApplyCoupon}
                      className="bg-[#111827] hover:bg-black text-white text-xs font-semibold px-3 min-h-[38px] rounded-lg cursor-pointer transition-colors shrink-0 disabled:opacity-50"
                    >
                      {isApplyingCoupon ? t('যাচাই...', 'Checking...') : t('প্রয়োগ', 'Apply')}
                    </button>
                  </div>
                )}
                {couponError && (
                  <p className="text-[11px] text-[#15803d] leading-snug flex items-start gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{couponError}</span>
                  </p>
                )}
              </div>

              {/* Price Calculations */}
              <div className="border-t border-[#e6e3dd] pt-3 space-y-1.5 text-xs text-gray-600 tabular-nums">
                <div className="flex justify-between">
                  <span>{t('সাবটোটাল', 'Subtotal')}</span>
                  <span className="font-semibold text-[#111827]">
                    {formatPrice(checkoutSubtotal)}
                  </span>
                </div>

                {effectiveDiscount > 0 && (
                  <div className="flex justify-between text-[#15803d] font-medium">
                    <span>
                      {t('ডিসকাউন্ট', 'Discount')}
                      {effectiveCoupon ? ` (${effectiveCoupon.code})` : ''}
                    </span>
                    <span>−{formatPrice(effectiveDiscount)}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span>{t('ডেলিভারি চার্জ', 'Delivery Fee')}</span>
                  <span className="font-semibold text-[#111827]">
                    {deliveryCharge === 0 ? (
                      <span className="text-[#15803d] font-semibold">{t('ফ্রি', 'Free')}</span>
                    ) : (
                      formatPrice(deliveryCharge)
                    )}
                  </span>
                </div>

                <div className="border-t border-[#e6e3dd] pt-2.5 flex justify-between text-base font-bold text-[#111827]">
                  <span>{t('মোট প্রদেয় টাকা', 'Total Payable')}</span>
                  <span className="price-highlight text-lg">{formatPrice(totalAmount)}</span>
                </div>
              </div>
            </div>

            {/* Inventory Warning Banner */}
            {hasInventoryErrors && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs p-3.5 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">{t('স্টক সতর্কতা:', 'Stock Alert:')}</div>
                  <div>
                    {t(
                      'নির্বাচিত কিছু পণ্য বর্তমানে উপলব্ধ নয় বা পর্যাপ্ত স্টক নেই। অনুগ্রহ করে পরিমাণ ঠিক করুন।',
                      'Some selected items are unavailable or exceed stock. Please adjust before checkout.'
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Error banner */}
            {errorMessage && (
              <div className="bg-rose-50 border border-rose-200 text-[#b91c1c] text-xs p-3 rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            )}

            {/* Place Order CTA Button */}
            <div className="space-y-3">
              <button
                type="submit"
                disabled={isSubmitting || hasInventoryErrors || noPaymentEnabled}
                className="w-full bg-[#15803d] hover:bg-[#166534] text-white font-semibold text-sm sm:text-base py-3.5 min-h-[46px] rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                {isSubmitting ? (
                  <span>{t('অর্ডার প্রসেস হচ্ছে...', 'Processing Order...')}</span>
                ) : hasInventoryErrors ? (
                  <span>{t('পর্যাপ্ত স্টক নেই (স্টক চেক করুন)', 'Stock Unavailable')}</span>
                ) : (
                  <>
                    <CheckCircle className="w-4.5 h-4.5" />
                    <span>{t('অর্ডার নিশ্চিত করুন', 'Place Order')}</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-xs text-gray-500 text-center">
                <ShieldCheck className="w-4 h-4 text-[#15803d] shrink-0" />
                <span>
                  {t(
                    '১০০% নিরাপদ শপিং ও ক্যাশ অন ডেলিভারি সুবিধা',
                    'Secure Checkout & Cash on Delivery Support'
                  )}
                </span>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
