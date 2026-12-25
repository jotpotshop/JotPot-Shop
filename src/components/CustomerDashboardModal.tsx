import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  User,
  Package,
  MapPin,
  LogOut,
  LogIn,
  RotateCw,
  Plus,
  Trash2,
  Phone,
  Mail,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Settings,
  History,
  Truck,
  ChevronRight,
  ChevronLeft,
  FileText,
  ExternalLink,
  Search,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { BD_DISTRICTS } from '../data/mockData';
import type { Order } from '../types';
import { getPreferredProductImage, isBundleCartItem, isValidBangladeshiMobile } from '../utils/cart';
import {
  buildCanonicalTimeline,
  formatOrderDateDisplay,
  formatTrackingOrderStatusLabel,
  formatTrackingPaymentMethodLabel,
  formatTrackingPaymentStatusLabel,
  getRealCourierTracking,
} from '../utils/tracking';
import {
  computeCustomerOrderStats,
  filterCustomerOwnedAddresses,
  filterCustomerOwnedOrders,
  filterOrderHistory,
  getOrderStatusBadgeClasses,
  getOrderTotalQuantity,
  OrderHistoryFilter,
  sortOrdersNewestFirst,
} from '../utils/customerAccount';

type AccountTab = 'profile' | 'orders' | 'track' | 'history' | 'addresses' | 'settings';

export const CustomerDashboardModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    user,
    logoutUser,
    registerCustomer,
    loginCustomerWithPassword,
    resetCustomerPassword,
    updateCustomerProfile,
    orders,
    savedAddresses,
    addSavedAddress,
    deleteSavedAddress,
    addToCart,
    addBundleToCart,
    setSelectedOrderForInvoice,
    setTrackingOrderId,
    t,
    formatPrice,
    language,
  } = useShop();

  const [activeTab, setActiveTab] = useState<AccountTab>('profile');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [trackSelectedOrderId, setTrackSelectedOrderId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<OrderHistoryFilter>('all');

  const [authMode, setAuthMode] = useState<'password' | 'register' | 'forgot'>('password');

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotConfirmPass, setForgotConfirmPass] = useState('');
  const [showForgotPass, setShowForgotPass] = useState(false);

  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [settingsMsg, setSettingsMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [resetSending, setResetSending] = useState(false);

  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newLabel, setNewLabel] = useState<'Home' | 'Office' | 'Other'>('Home');
  const [newDistrict, setNewDistrict] = useState('Chattogram (চট্টগ্রাম)');
  const [newArea, setNewArea] = useState('');
  const [newFullAddress, setNewFullAddress] = useState('');
  const [addressError, setAddressError] = useState('');

  useEffect(() => {
    if (activeModal === 'register') {
      setAuthMode('register');
    } else if (activeModal === 'forgot') {
      setAuthMode('forgot');
    } else if (activeModal === 'login') {
      setAuthMode('password');
    } else if (activeModal === 'myOrders') {
      setActiveTab('orders');
      setSelectedOrderId(null);
    } else if (activeModal === 'account') {
      setActiveTab('profile');
      setSelectedOrderId(null);
    }
    setAuthError('');
    setAuthSuccess('');
    setSettingsMsg(null);
  }, [activeModal]);

  useEffect(() => {
    if (user.isLoggedIn) {
      setProfileName(user.name || '');
      setProfilePhone(user.phone || '');
      setProfileEmail(user.email || '');
    }
  }, [user.isLoggedIn, user.name, user.phone, user.email]);

  const isVisible =
    activeModal === 'account' ||
    activeModal === 'login' ||
    activeModal === 'register' ||
    activeModal === 'forgot' ||
    activeModal === 'myOrders';

  // Strictly UID-scoped orders — NEVER auto-links orders by matching phone or email alone
  const myOrders = useMemo(() => {
    if (!user.isLoggedIn) return [];
    return sortOrdersNewestFirst(filterCustomerOwnedOrders(orders, user.uid));
  }, [orders, user.isLoggedIn, user.uid]);

  const myAddresses = useMemo(() => {
    if (!user.isLoggedIn) return [];
    return filterCustomerOwnedAddresses(savedAddresses, user.uid);
  }, [savedAddresses, user.isLoggedIn, user.uid]);

  const orderStats = useMemo(() => computeCustomerOrderStats(myOrders), [myOrders]);
  const filteredHistoryOrders = useMemo(
    () => filterOrderHistory(myOrders, historyFilter),
    [myOrders, historyFilter]
  );

  const selectedOrder = useMemo(
    () => (selectedOrderId ? myOrders.find(o => o.id === selectedOrderId) || null : null),
    [myOrders, selectedOrderId]
  );

  const trackedOrder = useMemo(() => {
    if (trackSelectedOrderId) {
      const match = myOrders.find(o => o.id === trackSelectedOrderId);
      if (match) return match;
    }
    return myOrders[0] || null;
  }, [myOrders, trackSelectedOrderId]);

  useEffect(() => {
    if (!isVisible) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [isVisible, setActiveModal]);

  if (!isVisible) return null;

  const lang = language === 'bn' ? 'bn' : 'en';

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!loginIdentifier.trim()) {
      setAuthError(t('অনুগ্রহ করে মোবাইল নম্বর বা ইমেইল ঠিকানা দিন।', 'Please enter your mobile number or email.'));
      return;
    }
    if (!loginPassword) {
      setAuthError(t('লগইন করার জন্য পাসওয়ার্ড দিন।', 'Please enter your password.'));
      return;
    }

    setIsLoading(true);
    try {
      const res = await loginCustomerWithPassword(loginIdentifier, loginPassword);
      if (res.success) {
        setAuthSuccess(res.message);
      } else {
        setAuthError(res.message);
      }
    } catch (err: any) {
      setAuthError(err?.message || t('লগইন সম্পন্ন করা যায়নি।', 'Unable to sign in.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!regName.trim()) {
      setAuthError(t('অনুগ্রহ করে আপনার নাম লিখুন।', 'Please enter your full name.'));
      return;
    }
    if (!isValidBangladeshiMobile(regPhone)) {
      setAuthError(
        t('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।', 'Please enter a valid 11-digit Bangladeshi mobile number.')
      );
      return;
    }
    if (!regPassword || regPassword.length < 6) {
      setAuthError(t('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.'));
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setAuthError(t('উভয় পাসওয়ার্ড এক হতে হবে।', 'Both passwords must match.'));
      return;
    }

    setIsLoading(true);
    try {
      const res = await registerCustomer({
        name: regName.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim(),
        password: regPassword,
      });
      if (res.success) {
        setAuthSuccess(res.message);
      } else {
        setAuthError(res.message);
      }
    } catch (err: any) {
      setAuthError(err?.message || t('রেজিস্ট্রেশন সম্পন্ন করা যায়নি।', 'Registration failed.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!forgotPhone.trim()) {
      setAuthError(t('অনুগ্রহ করে নিবন্ধিত ইমেইল বা মোবাইল নম্বর দিন।', 'Enter your registered email or mobile number.'));
      return;
    }
    if (forgotNewPass && forgotNewPass.length < 6) {
      setAuthError(t('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'New password must be at least 6 characters.'));
      return;
    }
    if (forgotNewPass && forgotNewPass !== forgotConfirmPass) {
      setAuthError(t('উভয় পাসওয়ার্ড এক হতে হবে।', 'Both passwords must match.'));
      return;
    }

    setIsLoading(true);
    try {
      const res = await resetCustomerPassword(forgotPhone, forgotNewPass || undefined);
      if (res.success) {
        setAuthSuccess(res.message);
        setAuthMode('password');
        setForgotPhone('');
        setForgotNewPass('');
        setForgotConfirmPass('');
      } else {
        setAuthError(res.message);
      }
    } catch (err: any) {
      setAuthError(err?.message || t('পাসওয়ার্ড রিসেট করা যায়নি।', 'Unable to reset password.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsMsg(null);

    if (!profileName.trim()) {
      setSettingsMsg({ type: 'error', text: t('আপনার পূর্ণ নাম লিখুন।', 'Please enter your full name.') });
      return;
    }
    if (!isValidBangladeshiMobile(profilePhone)) {
      setSettingsMsg({
        type: 'error',
        text: t('সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।', 'Enter a valid 11-digit Bangladeshi mobile number.'),
      });
      return;
    }

    setIsLoading(true);
    try {
      const res = await updateCustomerProfile({
        name: profileName.trim(),
        phone: profilePhone.trim(),
        email: profileEmail.trim(),
      });
      if (res.success) {
        setSettingsMsg({ type: 'success', text: t('আপনার প্রোফাইল তথ্য সফলভাবে আপডেট হয়েছে।', 'Profile updated successfully.') });
      } else {
        setSettingsMsg({ type: 'error', text: res.error || t('প্রোফাইল আপডেট করা যায়নি।', 'Failed to update profile.') });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendPasswordResetFromSettings = async () => {
    const targetIdentifier = (user.email || user.phone || '').trim();
    if (!targetIdentifier) {
      setSettingsMsg({ type: 'error', text: t('রিসেট লিংক পাঠানোর জন্য নিবন্ধিত ইমেইল বা ফোন পাওয়া যায়নি।', 'No email or phone found for password reset.') });
      return;
    }
    setResetSending(true);
    setSettingsMsg(null);
    try {
      const res = await resetCustomerPassword(targetIdentifier);
      setSettingsMsg({
        type: res.success ? 'success' : 'error',
        text: res.message,
      });
    } catch (err: any) {
      setSettingsMsg({
        type: 'error',
        text: err?.message || t('পাসওয়ার্ড রিসেট অনুরোধ ব্যর্থ হয়েছে।', 'Password reset request failed.'),
      });
    } finally {
      setResetSending(false);
    }
  };

  const handleSaveNewAddress = (e: React.FormEvent) => {
    e.preventDefault();
    setAddressError('');
    if (!newArea.trim() || !newFullAddress.trim()) {
      setAddressError(t('থানা/এরিয়া এবং বিস্তারিত ঠিকানা লিখুন।', 'Please enter area and full address.'));
      return;
    }
    addSavedAddress({
      id: `addr-${Date.now()}`,
      customerUid: user.uid,
      label: newLabel,
      labelBn: newLabel === 'Home' ? 'বাসা' : newLabel === 'Office' ? 'অফিস' : 'অন্যান্য',
      name: user.name || '',
      phone: user.phone || '',
      district: newDistrict,
      area: newArea.trim(),
      fullAddress: newFullAddress.trim(),
    });
    setShowAddAddress(false);
    setNewArea('');
    setNewFullAddress('');
  };

  const handleTrackOrderInsideAccount = (orderId: string) => {
    setTrackSelectedOrderId(orderId);
    setSelectedOrderId(null);
    setActiveTab('track');
  };

  const handleOpenGuestTracker = () => {
    setTrackingOrderId(null);
    setActiveModal('tracking');
  };

  const handleOpenInvoice = (order: Order) => {
    setSelectedOrderForInvoice(order);
    setActiveModal('invoice');
  };

  const handleBuyAgain = (order: Order) => {
    let addedAny = false;
    order.items.forEach(item => {
      if (isBundleCartItem(item) && Array.isArray(item.bundleProductIds) && item.bundleProductIds.length > 0) {
        addBundleToCart(
          item.bundleProductIds,
          typeof item.unitPrice === 'number' ? item.unitPrice : item.product?.price || 0,
          item.bundleId
        );
        addedAny = true;
      } else if (item.product?.id) {
        addToCart(item.product, item.quantity, item.selectedColor, item.selectedSize);
        addedAny = true;
      }
    });
    if (addedAny) {
      setActiveModal('cart');
    }
  };

  const navItems: Array<{ id: AccountTab; labelBn: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'profile', labelBn: 'আমার প্রোফাইল', labelEn: 'My Profile', icon: <User className="w-4 h-4 shrink-0" /> },
    { id: 'orders', labelBn: 'আমার অর্ডার', labelEn: 'My Orders', icon: <Package className="w-4 h-4 shrink-0" /> },
    { id: 'track', labelBn: 'অর্ডার ট্র্যাক', labelEn: 'Track Order', icon: <Truck className="w-4 h-4 shrink-0" /> },
    { id: 'history', labelBn: 'অর্ডার হিস্ট্রি', labelEn: 'Order History', icon: <History className="w-4 h-4 shrink-0" /> },
    { id: 'addresses', labelBn: 'সংরক্ষিত ঠিকানা', labelEn: 'Saved Addresses', icon: <MapPin className="w-4 h-4 shrink-0" /> },
    { id: 'settings', labelBn: 'অ্যাকাউন্ট সেটিংস', labelEn: 'Account Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
  ];

  const renderTimeline = (order: Order) => {
    const timeline = buildCanonicalTimeline(order);
    const courier = getRealCourierTracking(order);

    return (
      <div className="space-y-4">
        {timeline.isException && (
          <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-red-900 text-sm">
            <p className="font-bold">
              {formatTrackingOrderStatusLabel(order.status, lang)}
            </p>
            {(order.cancelReason || order.holdReason || timeline.exceptionEntry?.note) && (
              <p className="text-xs sm:text-sm text-red-800 mt-1">
                {order.cancelReason || order.holdReason || timeline.exceptionEntry?.note}
              </p>
            )}
            {timeline.exceptionEntry?.date && (
              <p className="text-xs text-red-700 mt-1 tabular-nums">
                {formatOrderDateDisplay(timeline.exceptionEntry.date)}
              </p>
            )}
          </div>
        )}

        <div className="relative pl-1">
          {timeline.steps.map((step, index) => {
            const isLast = index === timeline.steps.length - 1;
            const isCompleted = step.state === 'completed';
            const isCurrent = step.state === 'current';

            return (
              <div key={step.status} className="relative flex items-start gap-3.5 pb-5 last:pb-0">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[11px] top-6 bottom-0 w-0.5 ${
                      isCompleted ? 'bg-[#15803d]' : 'bg-[#e5e7eb]'
                    }`}
                  />
                )}

                <div
                  className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 border-2 ${
                    isCompleted
                      ? 'bg-[#15803d] border-[#15803d] text-white'
                      : isCurrent
                      ? 'bg-white border-[#15803d] text-[#15803d]'
                      : 'bg-[#f3f4f6] border-[#d1d5db] text-[#9ca3af]'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : isCurrent ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#15803d]" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#d1d5db]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`text-sm font-bold ${
                        isCompleted
                          ? 'text-[#166534]'
                          : isCurrent
                          ? 'text-[#111827]'
                          : 'text-[#9ca3af]'
                      }`}
                    >
                      {lang === 'bn' ? step.labelBn : step.labelEn}
                    </p>
                    {isCurrent && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#f0fdf4] text-[#166534] border border-[#bbf7d0]">
                        {t('বর্তমান অবস্থা', 'Current')}
                      </span>
                    )}
                  </div>
                  <p className={`text-xs mt-0.5 ${step.state === 'pending' ? 'text-[#9ca3af]' : 'text-[#4b5563]'}`}>
                    {step.note || (lang === 'bn' ? step.descBn : step.descEn)}
                  </p>
                  {(step.date || step.time) && (
                    <p className="text-xs text-[#6b7280] mt-1 tabular-nums">
                      {formatOrderDateDisplay(step.date, step.time)}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {(courier.courierName || courier.hasAnyTracking) && (
          <div className="p-4 rounded-lg border border-[#e5e7eb] bg-[#faf9f7] space-y-2 text-sm">
            <p className="font-bold text-[#111827]">
              {t('কুরিয়ার তথ্য', 'Courier Information')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
              {courier.courierName && (
                <div>
                  <span className="text-[#6b7280]">{t('কুরিয়ার:', 'Courier:')} </span>
                  <span className="font-semibold text-[#111827]">{courier.courierName}</span>
                </div>
              )}
              {courier.trackingCode && (
                <div className="tabular-nums">
                  <span className="text-[#6b7280]">{t('ট্র্যাকিং কোড:', 'Tracking Code:')} </span>
                  <span className="font-semibold text-[#111827]">{courier.trackingCode}</span>
                </div>
              )}
              {courier.consignmentId && (
                <div className="tabular-nums">
                  <span className="text-[#6b7280]">{t('কনসাইনমেন্ট আইডি:', 'Consignment ID:')} </span>
                  <span className="font-semibold text-[#111827]">{courier.consignmentId}</span>
                </div>
              )}
            </div>
            {courier.trackingUrl && (
              <a
                href={courier.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803d] hover:underline pt-1"
              >
                <span>{t('কুরিয়ার ওয়েবসাইটে ট্র্যাক করুন', 'Track on Courier Website')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderOrderSummaryCard = (order: Order) => {
    const firstItem = order.items[0];
    const firstImg = firstItem?.product ? getPreferredProductImage(firstItem.product) : '';
    const firstName = firstItem
      ? isBundleCartItem(firstItem)
        ? (lang === 'bn' ? firstItem.bundleTitleBn || firstItem.bundleTitle : firstItem.bundleTitle)
        : (lang === 'bn' ? firstItem.product?.nameBn || firstItem.product?.name : firstItem.product?.name)
      : t('অর্ডার পণ্য', 'Order Item');
    const extraCount = Math.max(0, order.items.length - 1);
    const totalQty = getOrderTotalQuantity(order);

    return (
      <div
        key={order.id}
        className="border border-[#e5e7eb] rounded-lg bg-white p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#f0eee9]">
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-bold text-[#111827] tabular-nums break-all">
              {t('অর্ডার #', 'Order #')}{order.id}
            </p>
            <p className="text-xs text-[#6b7280] tabular-nums">{order.orderDate}</p>
          </div>
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded border whitespace-nowrap ${getOrderStatusBadgeClasses(
              order.status
            )}`}
          >
            {formatTrackingOrderStatusLabel(order.status, lang)}
          </span>
        </div>

        <div className="flex items-start gap-3">
          {firstImg ? (
            <img
              src={firstImg}
              alt={firstName || ''}
              className="w-16 h-16 rounded-md object-cover border border-[#e5e7eb] bg-[#faf9f7] shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-md border border-[#e5e7eb] bg-[#faf9f7] flex items-center justify-center text-[#9ca3af] shrink-0">
              <Package className="w-6 h-6" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold text-[#111827] line-clamp-2">
              {firstName}
              {extraCount > 0 ? ` ${t(`ও আরও ${extraCount}টি পণ্য`, `+ ${extraCount} more`)}` : ''}
            </p>
            <p className="text-xs text-[#4b5563] tabular-nums">
              {t(`মোট পরিমাণ: ${totalQty}টি`, `Quantity: ${totalQty}`)} ·{' '}
              {formatTrackingPaymentMethodLabel(order.paymentMethod, lang)} (
              {formatTrackingPaymentStatusLabel(order.paymentStatus, lang)})
            </p>
            <p className="text-base font-extrabold text-[#111827] tabular-nums">
              {formatPrice(order.totalAmount)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#f0eee9]">
          <button
            type="button"
            onClick={() => handleTrackOrderInsideAccount(order.id)}
            className="bg-[#15803d] hover:bg-[#166534] text-white text-xs sm:text-sm font-bold px-4 py-2 min-h-[40px] rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Truck className="w-4 h-4" />
            <span>{t('অর্ডার ট্র্যাক করুন', 'Track Order')}</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedOrderId(order.id)}
            className="bg-white hover:bg-[#faf9f7] text-[#111827] border border-[#d1d5db] text-xs sm:text-sm font-semibold px-4 py-2 min-h-[40px] rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>{t('বিস্তারিত দেখুন', 'View Details')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  const renderOrderDetails = (order: Order) => {
    const statusHistory = Array.isArray(order.timeline) ? order.timeline : [];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e5e7eb]">
          <button
            type="button"
            onClick={() => setSelectedOrderId(null)}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#111827] hover:text-[#15803d] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t('তালিকায় ফিরে যান', 'Back to Orders')}</span>
          </button>

          <span
            className={`text-xs font-bold px-2.5 py-1 rounded border ${getOrderStatusBadgeClasses(
              order.status
            )}`}
          >
            {formatTrackingOrderStatusLabel(order.status, lang)}
          </span>
        </div>

        {/* Order Meta */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-lg border border-[#e5e7eb] bg-[#faf9f7] text-sm">
          <div>
            <p className="text-xs text-[#6b7280]">{t('অর্ডার আইডি', 'Order ID')}</p>
            <p className="font-bold text-[#111827] tabular-nums break-all">{order.id}</p>
          </div>
          <div>
            <p className="text-xs text-[#6b7280]">{t('অর্ডারের তারিখ', 'Order Date')}</p>
            <p className="font-semibold text-[#111827] tabular-nums">{order.orderDate}</p>
          </div>
          <div>
            <p className="text-xs text-[#6b7280]">{t('পেমেন্ট মাধ্যম', 'Payment Method')}</p>
            <p className="font-semibold text-[#111827]">
              {formatTrackingPaymentMethodLabel(order.paymentMethod, lang)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6b7280]">{t('পেমেন্ট অবস্থা', 'Payment Status')}</p>
            <p className="font-semibold text-[#111827]">
              {formatTrackingPaymentStatusLabel(order.paymentStatus, lang)}
            </p>
          </div>
        </div>

        {/* Product Details (historical unitPrice snapshot preserved) */}
        <div className="border border-[#e5e7eb] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#faf9f7] border-b border-[#e5e7eb]">
            <h5 className="text-sm font-bold text-[#111827]">
              {t('পণ্যের বিবরণ', 'Product Details')}
            </h5>
          </div>
          <div className="divide-y divide-[#f0eee9]">
            {order.items.map((item, idx) => {
              const img = item.product ? getPreferredProductImage(item.product) : '';
              const name = isBundleCartItem(item)
                ? (lang === 'bn' ? item.bundleTitleBn || item.bundleTitle : item.bundleTitle)
                : (lang === 'bn' ? item.product?.nameBn || item.product?.name : item.product?.name);
              const unitPrice =
                typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
                  ? item.unitPrice
                  : Number(item.product?.price) || 0;
              const lineTotal = unitPrice * item.quantity;

              return (
                <div key={`${order.id}-item-${idx}`} className="p-3.5 flex items-center gap-3">
                  {img ? (
                    <img
                      src={img}
                      alt={name || ''}
                      className="w-14 h-14 rounded-md object-cover border border-[#e5e7eb] shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-md border border-[#e5e7eb] bg-[#faf9f7] flex items-center justify-center text-[#9ca3af] shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#111827]">{name}</p>
                    <p className="text-xs text-[#6b7280] tabular-nums">
                      {formatPrice(unitPrice)} × {item.quantity}
                      {item.selectedSize ? ` · ${t('সাইজ', 'Size')}: ${item.selectedSize}` : ''}
                      {item.selectedColor ? ` · ${t('রং', 'Color')}: ${item.selectedColor}` : ''}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-[#111827] tabular-nums shrink-0">
                    {formatPrice(lineTotal)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Price Breakdown & Delivery Address */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg border border-[#e5e7eb] space-y-2 text-sm tabular-nums">
            <h5 className="font-bold text-[#111827] pb-1 border-b border-[#f0eee9]">
              {t('মূল্যের বিবরণ', 'Price Breakdown')}
            </h5>
            <div className="flex justify-between text-[#4b5563]">
              <span>{t('সাবটোটাল', 'Subtotal')}</span>
              <span>{formatPrice(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-[#15803d]">
                <span>
                  {t('ডিসকাউন্ট', 'Discount')}
                  {order.couponCode ? ` (${order.couponCode})` : ''}
                </span>
                <span>-{formatPrice(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#4b5563]">
              <span>{t('ডেলিভারি চার্জ', 'Delivery Charge')}</span>
              <span>{order.deliveryFee === 0 ? t('ফ্রি', 'Free') : formatPrice(order.deliveryFee)}</span>
            </div>
            <div className="flex justify-between font-extrabold text-base text-[#111827] pt-2 border-t border-[#e5e7eb]">
              <span>{t('সর্বমোট', 'Total Amount')}</span>
              <span>{formatPrice(order.totalAmount)}</span>
            </div>
          </div>

          <div className="p-4 rounded-lg border border-[#e5e7eb] space-y-1.5 text-sm">
            <h5 className="font-bold text-[#111827] pb-1 border-b border-[#f0eee9]">
              {t('ডেলিভারি ঠিকানা', 'Delivery Address')}
            </h5>
            <p className="font-semibold text-[#111827]">{order.customerName}</p>
            <p className="text-[#4b5563] tabular-nums">{order.phone}</p>
            <p className="text-[#4b5563]">
              {[order.address?.fullAddress, order.address?.area, order.address?.district]
                .filter(Boolean)
                .join(', ')}
            </p>
          </div>
        </div>

        {/* Tracking Timeline */}
        <div className="p-4 rounded-lg border border-[#e5e7eb] space-y-3">
          <h5 className="text-sm font-bold text-[#111827]">
            {t('অর্ডার ট্র্যাকিং টাইমলাইন', 'Order Tracking Timeline')}
          </h5>
          {renderTimeline(order)}
        </div>

        {/* Raw Historical Status Log */}
        {statusHistory.length > 0 && (
          <div className="p-4 rounded-lg border border-[#e5e7eb] space-y-2">
            <h5 className="text-sm font-bold text-[#111827]">
              {t('স্ট্যাটাস পরিবর্তনের ইতিহাস', 'Order Status History')}
            </h5>
            <div className="divide-y divide-[#f0eee9] text-xs sm:text-sm">
              {statusHistory.map((entry, idx) => (
                <div key={`${order.id}-hist-${idx}`} className="py-2 flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#111827]">
                      {lang === 'bn' ? entry.statusBn || entry.status : entry.status}
                    </p>
                    {(entry.note || entry.descriptionBn || entry.description) && (
                      <p className="text-xs text-[#6b7280]">
                        {entry.note || (lang === 'bn' ? entry.descriptionBn || entry.description : entry.description)}
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-[#6b7280] tabular-nums whitespace-nowrap">
                    {formatOrderDateDisplay(entry.date)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleOpenInvoice(order)}
            className="bg-white hover:bg-[#faf9f7] text-[#111827] border border-[#d1d5db] text-sm font-semibold px-4 py-2.5 min-h-[42px] rounded-lg inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span>{t('ইনভয়েস দেখুন', 'View Invoice')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleBuyAgain(order)}
            className="bg-[#15803d] hover:bg-[#166534] text-white text-sm font-bold px-4 py-2.5 min-h-[42px] rounded-lg inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCw className="w-4 h-4" />
            <span>{t('পুনরায় অর্ডার করুন', 'Order Again')}</span>
          </button>
        </div>
      </div>
    );
  };

  const primaryAddress = myAddresses[0] || null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('কাস্টমার অ্যাকাউন্ট', 'Customer Account')}
    >
      <div className="bg-white rounded-xl w-full max-w-5xl overflow-hidden my-auto border border-[#e5e7eb] flex flex-col max-h-[94dvh]">
        {/* Simple Clean Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#e5e7eb] flex items-center justify-between bg-white gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#111827] truncate">
              {user.isLoggedIn ? user.name : t('আমার অ্যাকাউন্ট', 'My Account')}
            </h2>
            <p className="text-xs sm:text-sm text-[#6b7280] truncate tabular-nums">
              {user.isLoggedIn
                ? [user.phone, user.email].filter(Boolean).join(' · ')
                : t('লগইন অথবা নতুন অ্যাকাউন্ট তৈরি করুন', 'Sign in or create a new account')}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user.isLoggedIn && (
              <button
                type="button"
                onClick={logoutUser}
                className="text-xs sm:text-sm text-[#374151] hover:text-[#b91c1c] flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-[#e5e7eb] bg-white hover:bg-[#fef2f2] cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">{t('লগআউট', 'Logout')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              aria-label={t('বন্ধ করুন', 'Close')}
              className="p-2 text-[#4b5563] hover:text-[#111827] rounded-lg hover:bg-[#f3f4f6] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Unauthenticated: Clean Login / Register / Reset */}
        {!user.isLoggedIn ? (
          <div className="p-5 sm:p-8 flex-1 overflow-y-auto bg-white">
            <div className="max-w-md mx-auto space-y-5">
              <div className="grid grid-cols-2 border border-[#e5e7eb] rounded-lg p-1 bg-[#faf9f7] gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('password');
                    setAuthError('');
                    setAuthSuccess('');
                  }}
                  className={`py-2.5 min-h-[42px] text-sm font-bold rounded-md transition-colors cursor-pointer ${
                    authMode === 'password'
                      ? 'bg-[#15803d] text-white'
                      : 'text-[#4b5563] hover:text-[#111827]'
                  }`}
                >
                  {t('লগইন', 'Login')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                    setAuthSuccess('');
                  }}
                  className={`py-2.5 min-h-[42px] text-sm font-bold rounded-md transition-colors cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-[#15803d] text-white'
                      : 'text-[#4b5563] hover:text-[#111827]'
                  }`}
                >
                  {t('রেজিস্ট্রেশন', 'Register')}
                </button>
              </div>

              <div className="space-y-1">
                <h3 className="text-lg sm:text-xl font-bold text-[#111827]">
                  {authMode === 'password'
                    ? t('আপনার অ্যাকাউন্টে লগইন করুন', 'Sign In to Your Account')
                    : authMode === 'register'
                    ? t('নতুন কাস্টমার অ্যাকাউন্ট খুলুন', 'Create Customer Account')
                    : t('পাসওয়ার্ড রিসেট করুন', 'Reset Password')}
                </h3>
                <p className="text-xs sm:text-sm text-[#6b7280]">
                  {t(
                    'অর্ডার হিস্ট্রি, লাইভ ট্র্যাকিং ও ঠিকানা দেখতে লগইন করুন। লগইন ছাড়াও অর্ডার ট্র্যাক করতে পারবেন।',
                    'Sign in to manage your orders and addresses, or track any order as a guest.'
                  )}
                </p>
              </div>

              {authError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-sm text-[#991b1b]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}
              {authSuccess && (
                <div className="p-3 bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg flex items-start gap-2 text-sm text-[#166534]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authSuccess}</span>
                </div>
              )}

              {authMode === 'password' && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-[#111827] mb-1.5">
                      {t('মোবাইল নম্বর বা ইমেইল', 'Mobile Number or Email')}
                    </label>
                    <input
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={e => setLoginIdentifier(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-sm font-bold text-[#111827]">
                        {t('পাসওয়ার্ড', 'Password')}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('forgot');
                          setAuthError('');
                        }}
                        className="text-xs font-semibold text-[#15803d] hover:underline cursor-pointer"
                      >
                        {t('পাসওয়ার্ড ভুলে গেছেন?', 'Forgot Password?')}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        required
                        value={loginPassword}
                        onChange={e => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg pl-3.5 pr-11 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        aria-label={t('পাসওয়ার্ড দেখুন', 'Toggle password visibility')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#111827] cursor-pointer"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full min-h-[46px] bg-[#15803d] hover:bg-[#166534] text-white font-bold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{isLoading ? t('যাচাই করা হচ্ছে...', 'Signing in...') : t('লগইন করুন', 'Sign In')}</span>
                  </button>
                </form>
              )}

              {authMode === 'register' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-sm font-bold text-[#111827] mb-1">
                      {t('পূর্ণ নাম', 'Full Name')}
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={e => setRegName(e.target.value)}
                      placeholder={t('আপনার নাম লিখুন', 'Enter your full name')}
                      className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-[#111827] mb-1">
                      {t('মোবাইল নম্বর (১১ ডিজিট)', 'Mobile Number (11 Digits)')}
                    </label>
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={e => setRegPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-[#111827] mb-1">
                      {t('ইমেইল (ঐচ্ছিক)', 'Email (Optional)')}
                    </label>
                    <input
                      type="email"
                      value={regEmail}
                      onChange={e => setRegEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-[#111827] mb-1">
                      {t('পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (Min 6 chars)')}
                    </label>
                    <div className="relative">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        value={regPassword}
                        onChange={e => setRegPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg pl-3.5 pr-11 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] cursor-pointer"
                      >
                        {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-[#111827] mb-1">
                      {t('পাসওয়ার্ড নিশ্চিত করুন', 'Confirm Password')}
                    </label>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      value={regConfirmPassword}
                      onChange={e => setRegConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full min-h-[46px] bg-[#15803d] hover:bg-[#166534] text-white font-bold text-sm rounded-lg cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {isLoading ? t('অ্যাকাউন্ট তৈরি হচ্ছে...', 'Creating...') : t('অ্যাকাউন্ট তৈরি করুন', 'Create Account')}
                  </button>
                </form>
              )}

              {authMode === 'forgot' && (
                <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-sm font-bold text-[#111827] mb-1">
                      {t('নিবন্ধিত ইমেইল বা মোবাইল নম্বর', 'Registered Email or Mobile Number')}
                    </label>
                    <input
                      type="text"
                      required
                      value={forgotPhone}
                      onChange={e => setForgotPhone(e.target.value)}
                      placeholder="name@example.com / 017XXXXXXXX"
                      className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                  {!forgotPhone.includes('@') && (
                    <>
                      <div>
                        <label className="block text-sm font-bold text-[#111827] mb-1">
                          {t('নতুন পাসওয়ার্ড', 'New Password')}
                        </label>
                        <div className="relative">
                          <input
                            type={showForgotPass ? 'text' : 'password'}
                            value={forgotNewPass}
                            onChange={e => setForgotNewPass(e.target.value)}
                            placeholder="••••••••"
                            className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg pl-3.5 pr-11 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowForgotPass(!showForgotPass)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] cursor-pointer"
                          >
                            {showForgotPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#111827] mb-1">
                          {t('নতুন পাসওয়ার্ড নিশ্চিত করুন', 'Confirm New Password')}
                        </label>
                        <input
                          type={showForgotPass ? 'text' : 'password'}
                          value={forgotConfirmPass}
                          onChange={e => setForgotConfirmPass(e.target.value)}
                          placeholder="••••••••"
                          className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 py-2 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                        />
                      </div>
                    </>
                  )}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full min-h-[46px] bg-[#15803d] hover:bg-[#166534] text-white font-bold text-sm rounded-lg cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {isLoading ? t('প্রসেসিং...', 'Processing...') : t('রিসেট অনুরোধ পাঠান', 'Reset Password')}
                  </button>
                </form>
              )}

              <div className="pt-4 border-t border-[#e5e7eb] text-center">
                <button
                  type="button"
                  onClick={handleOpenGuestTracker}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803d] hover:underline cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>{t('লগইন ছাড়াই অর্ডার ট্র্যাক করুন', 'Track an Order Without Login')}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Authenticated: Plain, Established E-Commerce 6-Section Account Layout */
          <div className="flex flex-col md:flex-row flex-1 overflow-hidden bg-[#faf9f7]">
            {/* Clean Navigation Sidebar (Desktop) / Horizontal Tab Bar (Mobile) */}
            <nav
              aria-label={t('অ্যাকাউন্ট মেনু', 'Account navigation')}
              className="md:w-56 shrink-0 bg-white border-b md:border-b-0 md:border-r border-[#e5e7eb] flex md:flex-col overflow-x-auto md:overflow-y-auto p-2 sm:p-3 gap-1"
            >
              {navItems.map(item => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSelectedOrderId(null);
                      setSettingsMsg(null);
                    }}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 min-h-[42px] rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors text-left shrink-0 ${
                      isActive
                        ? 'bg-[#f0fdf4] text-[#166534] border border-[#bbf7d0]'
                        : 'text-[#374151] hover:bg-[#f3f4f6] border border-transparent'
                    }`}
                  >
                    {item.icon}
                    <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                    {item.id === 'orders' && myOrders.length > 0 && (
                      <span className="ml-auto text-xs font-bold tabular-nums text-[#6b7280]">
                        {myOrders.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Spacious Main Content Pane */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#faf9f7]">
              <div className="max-w-3xl space-y-5">
                {/* 1. MY PROFILE */}
                {activeTab === 'profile' && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-[#111827]">
                        {t('আমার প্রোফাইল', 'My Profile')}
                      </h3>
                      <p className="text-sm text-[#6b7280]">
                        {t('আপনার অ্যাকাউন্টের তথ্য ও অর্ডারের সারসংক্ষেপ।', 'Your account details and order summary.')}
                      </p>
                    </div>

                    {/* Real Order Counts */}
                    <div className="grid grid-cols-3 gap-3 tabular-nums">
                      <div className="bg-white border border-[#e5e7eb] rounded-lg p-3.5 sm:p-4">
                        <p className="text-xs sm:text-sm text-[#6b7280] font-medium">
                          {t('মোট অর্ডার', 'Total Orders')}
                        </p>
                        <p className="text-2xl font-extrabold text-[#111827] mt-1">
                          {orderStats.total}
                        </p>
                      </div>
                      <div className="bg-white border border-[#e5e7eb] rounded-lg p-3.5 sm:p-4">
                        <p className="text-xs sm:text-sm text-[#6b7280] font-medium">
                          {t('চলমান অর্ডার', 'Active Orders')}
                        </p>
                        <p className="text-2xl font-extrabold text-[#111827] mt-1">
                          {orderStats.active}
                        </p>
                      </div>
                      <div className="bg-white border border-[#e5e7eb] rounded-lg p-3.5 sm:p-4">
                        <p className="text-xs sm:text-sm text-[#6b7280] font-medium">
                          {t('ডেলিভারি সম্পন্ন', 'Delivered')}
                        </p>
                        <p className="text-2xl font-extrabold text-[#15803d] mt-1">
                          {orderStats.delivered}
                        </p>
                      </div>
                    </div>

                    {/* Customer Information Card */}
                    <div className="bg-white border border-[#e5e7eb] rounded-lg divide-y divide-[#f0eee9]">
                      <div className="px-4 py-3 flex items-center justify-between gap-2">
                        <h4 className="text-sm sm:text-base font-bold text-[#111827]">
                          {t('ব্যক্তিগত তথ্য', 'Personal Information')}
                        </h4>
                        <button
                          type="button"
                          onClick={() => setActiveTab('settings')}
                          className="text-xs sm:text-sm font-bold text-[#15803d] hover:underline cursor-pointer"
                        >
                          {t('তথ্য পরিবর্তন করুন', 'Edit Profile')}
                        </button>
                      </div>

                      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-xs text-[#6b7280] flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5" />
                            <span>{t('পূর্ণ নাম', 'Full Name')}</span>
                          </p>
                          <p className="font-semibold text-[#111827] mt-0.5">{user.name || '—'}</p>
                        </div>

                        <div>
                          <p className="text-xs text-[#6b7280] flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5" />
                            <span>{t('মোবাইল নম্বর', 'Mobile Number')}</span>
                          </p>
                          <p className="font-semibold text-[#111827] mt-0.5 tabular-nums">
                            {user.phone || '—'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[#6b7280] flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5" />
                            <span>{t('ইমেইল', 'Email')}</span>
                          </p>
                          <p className="font-semibold text-[#111827] mt-0.5 break-all">
                            {user.email || t('সংরক্ষিত নেই', 'Not saved')}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[#6b7280] flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>{t('সংরক্ষিত ঠিকানা', 'Saved Address')}</span>
                          </p>
                          <p className="font-semibold text-[#111827] mt-0.5">
                            {primaryAddress
                              ? `${primaryAddress.fullAddress}, ${primaryAddress.area}, ${primaryAddress.district}`
                              : t('কোনো ঠিকানা সংরক্ষিত নেই', 'No address saved yet')}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Recent Order Preview */}
                    {myOrders.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm sm:text-base font-bold text-[#111827]">
                            {t('সর্বশেষ অর্ডার', 'Latest Order')}
                          </h4>
                          <button
                            type="button"
                            onClick={() => setActiveTab('orders')}
                            className="text-xs sm:text-sm font-bold text-[#15803d] hover:underline cursor-pointer"
                          >
                            {t('সব অর্ডার দেখুন', 'View All Orders')}
                          </button>
                        </div>
                        {renderOrderSummaryCard(myOrders[0])}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. MY ORDERS */}
                {activeTab === 'orders' && (
                  <div className="space-y-4">
                    {selectedOrder ? (
                      renderOrderDetails(selectedOrder)
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-lg sm:text-xl font-bold text-[#111827]">
                              {t('আমার অর্ডার', 'My Orders')}
                            </h3>
                            <p className="text-sm text-[#6b7280]">
                              {t('নতুন থেকে পুরোনো ক্রমে আপনার সব অর্ডার।', 'All orders belonging to your account, newest first.')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleOpenGuestTracker}
                            className="text-xs sm:text-sm font-semibold text-[#15803d] bg-white border border-[#e5e7eb] hover:border-[#15803d] px-3.5 py-2 min-h-[38px] rounded-lg cursor-pointer transition-colors"
                          >
                            {t('অন্য অর্ডার ট্র্যাক করুন', 'Track Another Order')}
                          </button>
                        </div>

                        {myOrders.length === 0 ? (
                          <div className="bg-white border border-[#e5e7eb] rounded-lg p-8 text-center space-y-2">
                            <Package className="w-8 h-8 text-[#9ca3af] mx-auto" />
                            <p className="text-sm sm:text-base font-bold text-[#111827]">
                              {t('আপনার এখনো কোনো অর্ডার নেই।', 'You have no orders yet.')}
                            </p>
                            <p className="text-xs sm:text-sm text-[#6b7280]">
                              {t(
                                'লগইন থাকা অবস্থায় অর্ডার করলে এখানে সরাসরি দেখতে ও ট্র্যাক করতে পারবেন।',
                                'Orders placed while signed in appear here automatically.'
                              )}
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {myOrders.map(order => renderOrderSummaryCard(order))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* 3. TRACK ORDER */}
                {activeTab === 'track' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg sm:text-xl font-bold text-[#111827]">
                          {t('অর্ডার ট্র্যাক', 'Track Order')}
                        </h3>
                        <p className="text-sm text-[#6b7280]">
                          {t('আপনার অর্ডারের বর্তমান অবস্থা ও বাস্তব সময়সূচি দেখুন।', 'Live step-by-step progress with real recorded timestamps.')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleOpenGuestTracker}
                        className="bg-white hover:bg-[#f9fafb] border border-[#d1d5db] text-[#111827] text-xs sm:text-sm font-semibold px-3.5 py-2 min-h-[40px] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Search className="w-4 h-4 text-[#15803d]" />
                        <span>{t('অর্ডার আইডি ও ফোন দিয়ে খুঁজুন', 'Track by Order ID & Phone')}</span>
                      </button>
                    </div>

                    {!trackedOrder ? (
                      <div className="bg-white border border-[#e5e7eb] rounded-lg p-8 text-center space-y-3">
                        <Truck className="w-8 h-8 text-[#9ca3af] mx-auto" />
                        <p className="text-sm sm:text-base font-bold text-[#111827]">
                          {t('ট্র্যাক করার মতো কোনো অর্ডার পাওয়া যায়নি।', 'No account orders found to track.')}
                        </p>
                        <button
                          type="button"
                          onClick={handleOpenGuestTracker}
                          className="bg-[#15803d] hover:bg-[#166534] text-white text-sm font-bold px-5 py-2.5 min-h-[42px] rounded-lg cursor-pointer"
                        >
                          {t('গেস্ট অর্ডার ট্র্যাকিং খুলুন', 'Open Guest Order Tracking')}
                        </button>
                      </div>
                    ) : (
                      <div className="bg-white border border-[#e5e7eb] rounded-lg p-4 sm:p-5 space-y-5">
                        {myOrders.length > 1 && (
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-[#111827] mb-1.5">
                              {t('অর্ডার নির্বাচন করুন', 'Select an Order')}
                            </label>
                            <select
                              value={trackedOrder.id}
                              onChange={e => setTrackSelectedOrderId(e.target.value)}
                              className="w-full min-h-[42px] bg-white border border-[#d1d5db] rounded-lg px-3 text-sm font-semibold text-[#111827] tabular-nums focus:border-[#15803d] focus:outline-none"
                            >
                              {myOrders.map(o => (
                                <option key={o.id} value={o.id}>
                                  #{o.id} — {formatTrackingOrderStatusLabel(o.status, lang)} ({formatPrice(o.totalAmount)})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e5e7eb]">
                          <div>
                            <p className="text-base font-extrabold text-[#111827] tabular-nums">
                              {t('অর্ডার #', 'Order #')}{trackedOrder.id}
                            </p>
                            <p className="text-xs sm:text-sm text-[#6b7280] tabular-nums">
                              {trackedOrder.orderDate} · {formatPrice(trackedOrder.totalAmount)}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded border ${getOrderStatusBadgeClasses(
                              trackedOrder.status
                            )}`}
                          >
                            {formatTrackingOrderStatusLabel(trackedOrder.status, lang)}
                          </span>
                        </div>

                        {renderTimeline(trackedOrder)}

                        <div className="pt-2 border-t border-[#f0eee9] flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('orders');
                              setSelectedOrderId(trackedOrder.id);
                            }}
                            className="bg-white hover:bg-[#faf9f7] border border-[#d1d5db] text-[#111827] text-xs sm:text-sm font-semibold px-4 py-2 min-h-[40px] rounded-lg cursor-pointer"
                          >
                            {t('অর্ডারের বিস্তারিত দেখুন', 'View Full Order Details')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 4. ORDER HISTORY */}
                {activeTab === 'history' && (
                  <div className="space-y-4">
                    {selectedOrder ? (
                      renderOrderDetails(selectedOrder)
                    ) : (
                      <>
                        <div>
                          <h3 className="text-lg sm:text-xl font-bold text-[#111827]">
                            {t('অর্ডার হিস্ট্রি', 'Order History')}
                          </h3>
                          <p className="text-sm text-[#6b7280]">
                            {t('আপনার পূর্ববর্তী সব অর্ডারের সংরক্ষিত মূল্য ও স্ট্যাটাস।', 'Immutable record of your past orders, prices, and statuses.')}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {(
                            [
                              { id: 'all', bn: 'সব অর্ডার', en: 'All Orders' },
                              { id: 'processing', bn: 'প্রসেসিং', en: 'Processing' },
                              { id: 'shipped', bn: 'শিপড', en: 'Shipped' },
                              { id: 'delivered', bn: 'ডেলিভার্ড', en: 'Delivered' },
                              { id: 'cancelled', bn: 'বাতিল', en: 'Cancelled' },
                            ] as const
                          ).map(f => {
                            const active = historyFilter === f.id;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setHistoryFilter(f.id)}
                                className={`px-3.5 py-2 min-h-[38px] text-xs sm:text-sm font-semibold rounded-lg border cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-[#15803d] text-white border-[#15803d]'
                                    : 'bg-white text-[#374151] border-[#d1d5db] hover:border-[#111827]'
                                }`}
                              >
                                {lang === 'bn' ? f.bn : f.en}
                              </button>
                            );
                          })}
                        </div>

                        {filteredHistoryOrders.length === 0 ? (
                          <div className="bg-white border border-[#e5e7eb] rounded-lg p-8 text-center text-sm text-[#6b7280]">
                            {t('এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি।', 'No orders found in this filter.')}
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {filteredHistoryOrders.map(order => renderOrderSummaryCard(order))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* 5. SAVED ADDRESSES */}
                {activeTab === 'addresses' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-lg sm:text-xl font-bold text-[#111827]">
                          {t('সংরক্ষিত ঠিকানা', 'Saved Addresses')}
                        </h3>
                        <p className="text-sm text-[#6b7280]">
                          {t('দ্রুত অর্ডারের জন্য আপনার ডেলিভারি ঠিকানা সংরক্ষণ করুন।', 'Manage delivery addresses for faster checkout.')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddAddress(prev => !prev);
                          setAddressError('');
                        }}
                        className="bg-[#15803d] hover:bg-[#166534] text-white text-xs sm:text-sm font-bold px-4 py-2 min-h-[40px] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{t('নতুন ঠিকানা যোগ করুন', 'Add Address')}</span>
                      </button>
                    </div>

                    {showAddAddress && (
                      <form
                        onSubmit={handleSaveNewAddress}
                        className="bg-white border border-[#e5e7eb] rounded-lg p-4 sm:p-5 space-y-3.5"
                      >
                        {addressError && (
                          <p className="text-sm text-[#991b1b] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                            {addressError}
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-bold text-[#111827] mb-1">
                              {t('লেবেল', 'Label')}
                            </label>
                            <select
                              value={newLabel}
                              onChange={e => setNewLabel(e.target.value as 'Home' | 'Office' | 'Other')}
                              className="w-full min-h-[42px] bg-white border border-[#d1d5db] rounded-lg px-3 text-sm"
                            >
                              <option value="Home">{t('বাসা (Home)', 'Home')}</option>
                              <option value="Office">{t('অফিস (Office)', 'Office')}</option>
                              <option value="Other">{t('অন্যান্য (Other)', 'Other')}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm font-bold text-[#111827] mb-1">
                              {t('জেলা', 'District')}
                            </label>
                            <select
                              value={newDistrict}
                              onChange={e => setNewDistrict(e.target.value)}
                              className="w-full min-h-[42px] bg-white border border-[#d1d5db] rounded-lg px-3 text-sm"
                            >
                              {BD_DISTRICTS.map(d => (
                                <option key={d} value={d}>{d}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-bold text-[#111827] mb-1">
                            {t('থানা / এরিয়া', 'Area / Thana')}
                          </label>
                          <input
                            type="text"
                            required
                            value={newArea}
                            onChange={e => setNewArea(e.target.value)}
                            placeholder={t('যেমন: আগ্রাবাদ, নাসিরাবাদ, চকবাজার...', 'e.g., Agrabad, Nasirabad, Chawkbazar...')}
                            className="w-full min-h-[42px] bg-white border border-[#d1d5db] rounded-lg px-3 text-sm focus:border-[#15803d] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-bold text-[#111827] mb-1">
                            {t('বিস্তারিত ঠিকানা', 'Full Address')}
                          </label>
                          <input
                            type="text"
                            required
                            value={newFullAddress}
                            onChange={e => setNewFullAddress(e.target.value)}
                            placeholder={t('বাড়ি নং, রোড নং, ফ্ল্যাট...', 'House, Road, Flat...')}
                            className="w-full min-h-[42px] bg-white border border-[#d1d5db] rounded-lg px-3 text-sm focus:border-[#15803d] focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="submit"
                            className="bg-[#15803d] hover:bg-[#166534] text-white text-sm font-bold px-5 py-2.5 min-h-[42px] rounded-lg cursor-pointer"
                          >
                            {t('সংরক্ষণ করুন', 'Save Address')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAddAddress(false)}
                            className="bg-white border border-[#d1d5db] text-[#374151] text-sm font-semibold px-4 py-2.5 min-h-[42px] rounded-lg cursor-pointer"
                          >
                            {t('বাতিল', 'Cancel')}
                          </button>
                        </div>
                      </form>
                    )}

                    {myAddresses.length === 0 && !showAddAddress ? (
                      <div className="bg-white border border-[#e5e7eb] rounded-lg p-8 text-center text-sm text-[#6b7280]">
                        {t('কোনো সংরক্ষিত ঠিকানা নেই।', 'No saved delivery addresses yet.')}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {myAddresses.map(addr => (
                          <div
                            key={addr.id}
                            className="bg-white border border-[#e5e7eb] rounded-lg p-4 flex items-start justify-between gap-3"
                          >
                            <div className="space-y-1 text-sm min-w-0">
                              <span className="inline-block text-xs font-bold px-2 py-0.5 rounded bg-[#faf9f7] border border-[#e5e7eb] text-[#374151]">
                                {lang === 'bn' ? addr.labelBn || addr.label : addr.label}
                              </span>
                              <p className="font-bold text-[#111827]">
                                {addr.name} · <span className="tabular-nums font-semibold">{addr.phone}</span>
                              </p>
                              <p className="text-[#4b5563]">{addr.fullAddress}</p>
                              <p className="text-xs text-[#6b7280]">
                                {addr.area}, {addr.district}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteSavedAddress(addr.id)}
                              aria-label={t('ঠিকানা মুছুন', 'Delete address')}
                              className="text-[#6b7280] hover:text-[#b91c1c] p-1.5 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 6. ACCOUNT SETTINGS */}
                {activeTab === 'settings' && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-[#111827]">
                        {t('অ্যাকাউন্ট সেটিংস', 'Account Settings')}
                      </h3>
                      <p className="text-sm text-[#6b7280]">
                        {t('আপনার নাম, মোবাইল নম্বর, ইমেইল ও নিরাপত্তা সেটিংস হালনাগাদ করুন।', 'Update your profile information and account security.')}
                      </p>
                    </div>

                    {settingsMsg && (
                      <div
                        className={`p-3 rounded-lg border text-sm flex items-start gap-2 ${
                          settingsMsg.type === 'success'
                            ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]'
                            : 'bg-red-50 border-red-200 text-[#991b1b]'
                        }`}
                      >
                        {settingsMsg.type === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        <span>{settingsMsg.text}</span>
                      </div>
                    )}

                    <form
                      onSubmit={handleSaveProfile}
                      className="bg-white border border-[#e5e7eb] rounded-lg p-4 sm:p-5 space-y-4"
                    >
                      <h4 className="text-sm sm:text-base font-bold text-[#111827]">
                        {t('প্রোফাইল তথ্য সম্পাদনা', 'Edit Profile Information')}
                      </h4>

                      <div>
                        <label className="block text-sm font-bold text-[#111827] mb-1">
                          {t('পূর্ণ নাম', 'Full Name')}
                        </label>
                        <input
                          type="text"
                          required
                          value={profileName}
                          onChange={e => setProfileName(e.target.value)}
                          className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-[#111827] mb-1">
                          {t('মোবাইল নম্বর (১১ ডিজিট)', 'Mobile Number (11 Digits)')}
                        </label>
                        <input
                          type="tel"
                          required
                          value={profilePhone}
                          onChange={e => setProfilePhone(e.target.value)}
                          placeholder="017XXXXXXXX"
                          className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 text-sm text-[#111827] tabular-nums focus:border-[#15803d] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-[#111827] mb-1">
                          {t('ইমেইল ঠিকানা', 'Email Address')}
                        </label>
                        <input
                          type="email"
                          value={profileEmail}
                          onChange={e => setProfileEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="w-full min-h-[44px] bg-white border border-[#d1d5db] rounded-lg px-3.5 text-sm text-[#111827] focus:border-[#15803d] focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="bg-[#15803d] hover:bg-[#166534] text-white text-sm font-bold px-5 py-2.5 min-h-[44px] rounded-lg cursor-pointer transition-colors disabled:opacity-60"
                      >
                        {isLoading ? t('সেভ হচ্ছে...', 'Saving...') : t('পরিবর্তন সংরক্ষণ করুন', 'Save Changes')}
                      </button>
                    </form>

                    <div className="bg-white border border-[#e5e7eb] rounded-lg p-4 sm:p-5 space-y-3">
                      <h4 className="text-sm sm:text-base font-bold text-[#111827] flex items-center gap-2">
                        <Lock className="w-4 h-4 text-[#4b5563]" />
                        <span>{t('পাসওয়ার্ড ও লগআউট', 'Password & Session')}</span>
                      </h4>
                      <p className="text-xs sm:text-sm text-[#6b7280]">
                        {t(
                          'আপনার নিবন্ধিত ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠাতে পারেন অথবা এই ডিভাইস থেকে লগআউট করুন।',
                          'Request a password reset link or sign out of this device.'
                        )}
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={resetSending}
                          onClick={handleSendPasswordResetFromSettings}
                          className="bg-white hover:bg-[#f9fafb] border border-[#d1d5db] text-[#111827] text-sm font-semibold px-4 py-2.5 min-h-[42px] rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          {resetSending
                            ? t('পাঠানো হচ্ছে...', 'Sending...')
                            : t('পাসওয়ার্ড রিসেট লিংক পাঠান', 'Send Password Reset Link')}
                        </button>
                        <button
                          type="button"
                          onClick={logoutUser}
                          className="bg-white hover:bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm font-semibold px-4 py-2.5 min-h-[42px] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{t('লগআউট করুন', 'Sign Out')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
