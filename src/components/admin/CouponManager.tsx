import React, { useState } from 'react';
import {
  Tag,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  X,
  AlertCircle,
  History,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { Coupon } from '../../types';
import { isCouponExpired, isCouponStarted, normalizeCouponCode } from '../../utils/cart';

const EMPTY_FORM = {
  code: '',
  discountType: 'fixed' as 'percentage' | 'fixed',
  discountValue: '',
  minPurchase: '0',
  maxDiscount: '',
  startDate: '',
  expiryDate: '',
  usageLimit: '',
  perCustomerUsageLimit: '',
  applicableCategories: [] as string[],
  applicableProductIdsText: '',
  description: '',
  descriptionBn: '',
  active: true,
};

export const CouponManager: React.FC = () => {
  const {
    coupons,
    orders,
    categories,
    addCoupon,
    updateCoupon,
    deleteCoupon,
    showToast,
    formatPrice,
  } = useShop();

  const [showModal, setShowModal] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [historyTarget, setHistoryTarget] = useState<string | null>(null);

  const getCouponOrders = (code: string) => {
    const normalized = normalizeCouponCode(code);
    return orders.filter(
      o => !o.isDeleted && o.couponCode && normalizeCouponCode(o.couponCode) === normalized
    );
  };

  const openCreateModal = () => {
    setEditingCode(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (coupon: Coupon) => {
    setEditingCode(coupon.code);
    setForm({
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: String(coupon.discountValue ?? 0),
      minPurchase: String(coupon.minPurchase ?? 0),
      maxDiscount: coupon.maxDiscount ? String(coupon.maxDiscount) : '',
      startDate: coupon.startDate || '',
      expiryDate: coupon.expiryDate || '',
      usageLimit: coupon.usageLimit ? String(coupon.usageLimit) : '',
      perCustomerUsageLimit: coupon.perCustomerUsageLimit
        ? String(coupon.perCustomerUsageLimit)
        : '',
      applicableCategories: Array.isArray(coupon.applicableCategories)
        ? coupon.applicableCategories
        : [],
      applicableProductIdsText: Array.isArray(coupon.applicableProductIds)
        ? coupon.applicableProductIds.join(', ')
        : '',
      description: coupon.description || '',
      descriptionBn: coupon.descriptionBn || '',
      active: coupon.active,
    });
    setFormError('');
    setShowModal(true);
  };

  const toggleCategory = (catId: string) => {
    setForm(prev => {
      const exists = prev.applicableCategories.includes(catId);
      return {
        ...prev,
        applicableCategories: exists
          ? prev.applicableCategories.filter(c => c !== catId)
          : [...prev.applicableCategories, catId],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const normalizedCode = normalizeCouponCode(form.code);
    if (normalizedCode.length < 3) {
      setFormError('কুপন কোড কমপক্ষে ৩ অক্ষরের হতে হবে (ইংরেজি অক্ষর বা সংখ্যা)।');
      return;
    }

    const discountValue = Number(form.discountValue);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      setFormError('সঠিক ছাড়ের পরিমাণ দিন (০-এর বেশি)।');
      return;
    }
    if (form.discountType === 'percentage' && discountValue > 100) {
      setFormError('শতাংশ ছাড় ১০০%-এর বেশি হতে পারবে না।');
      return;
    }

    const minPurchase = Math.max(0, Number(form.minPurchase) || 0);
    const maxDiscount = form.maxDiscount.trim()
      ? Math.max(0, Number(form.maxDiscount) || 0)
      : undefined;
    const usageLimit = form.usageLimit.trim()
      ? Math.max(0, Math.round(Number(form.usageLimit) || 0))
      : undefined;
    const perCustomerUsageLimit = form.perCustomerUsageLimit.trim()
      ? Math.max(0, Math.round(Number(form.perCustomerUsageLimit) || 0))
      : undefined;
    const applicableProductIds = form.applicableProductIdsText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (form.startDate && form.expiryDate && form.startDate > form.expiryDate) {
      setFormError('শুরুর তারিখ মেয়াদের তারিখের পরে হতে পারবে না।');
      return;
    }

    if (!editingCode && coupons.some(c => normalizeCouponCode(c.code) === normalizedCode)) {
      setFormError(`"${normalizedCode}" কোডটি ইতিমধ্যে রয়েছে।`);
      return;
    }

    const existing = editingCode
      ? coupons.find(c => normalizeCouponCode(c.code) === normalizeCouponCode(editingCode))
      : undefined;

    const payload: Coupon = {
      code: normalizedCode,
      discountType: form.discountType,
      discountValue,
      minPurchase,
      maxDiscount: form.discountType === 'percentage' ? maxDiscount : undefined,
      startDate: form.startDate.trim() || undefined,
      expiryDate: form.expiryDate.trim(),
      usageLimit,
      perCustomerUsageLimit,
      usageCount: existing?.usageCount ?? 0,
      customerUsage: existing?.customerUsage,
      applicableCategories:
        form.applicableCategories.length > 0 ? form.applicableCategories : undefined,
      applicableProductIds: applicableProductIds.length > 0 ? applicableProductIds : undefined,
      description:
        form.description.trim() ||
        (form.discountType === 'percentage'
          ? `${discountValue}% off on min order ৳${minPurchase}`
          : `৳${discountValue} off on min order ৳${minPurchase}`),
      descriptionBn:
        form.descriptionBn.trim() ||
        (form.discountType === 'percentage'
          ? `৳${minPurchase}+ অর্ডারে ${discountValue}% ছাড়`
          : `৳${minPurchase}+ অর্ডারে ৳${discountValue} ছাড়`),
      active: form.active,
    };

    setSaving(true);
    try {
      const res = editingCode ? await updateCoupon(payload) : await addCoupon(payload);
      if (!res.success) {
        setFormError(res.error || 'কুপন সংরক্ষণ করা যায়নি।');
        return;
      }
      showToast(editingCode ? 'কুপন আপডেট করা হয়েছে!' : 'নতুন কুপন তৈরি হয়েছে!', 'success');
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (coupon: Coupon) => {
    const res = await updateCoupon({ ...coupon, active: !coupon.active });
    if (res.success) {
      showToast(
        coupon.active ? `কুপন ${coupon.code} বন্ধ করা হয়েছে।` : `কুপন ${coupon.code} চালু করা হয়েছে।`,
        'success'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await deleteCoupon(deleteTarget);
    if (res.success) {
      showToast(`কুপন ${deleteTarget} মুছে ফেলা হয়েছে।`, 'success');
    }
    setDeleteTarget(null);
  };

  const getStatusBadge = (c: Coupon) => {
    if (!c.active) {
      return { label: 'বন্ধ', cls: 'bg-gray-100 text-gray-600 border-gray-200' };
    }
    if (isCouponExpired(c)) {
      return { label: 'মেয়াদোত্তীর্ণ', cls: 'bg-rose-50 text-[#881337] border-rose-200' };
    }
    if (!isCouponStarted(c)) {
      return { label: 'আসন্ন', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
    if (c.usageLimit && (c.usageCount || 0) >= c.usageLimit) {
      return { label: 'সীমা শেষ', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
    return { label: 'সক্রিয়', cls: 'bg-[#f0fdf4] text-[#15803d] border-[#bbf7d0]' };
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#111827] flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#881337]" />
            <span>প্রাইভেট কুপন ও ডিসকাউন্ট ম্যানেজার</span>
          </h2>
          <p className="text-xs text-gray-600 mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
            <span>সব কুপন কোড সম্পূর্ণ গোপন রাখা হয় — ওয়েবসাইটে, ব্যাগে বা এআই চ্যাটে কখনো প্রকাশ্যে তালিকা দেখানো হয় না।</span>
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-bold px-4 py-2.5 min-h-[40px] rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন কুপন তৈরি করুন</span>
        </button>
      </div>

      {coupons.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#e6e3dd] p-10 text-center space-y-2">
          <Tag className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-sm font-bold text-[#111827]">এখনো কোনো কুপন তৈরি করা হয়নি</p>
          <p className="text-xs text-gray-500">
            নতুন কুপন তৈরি করলে গ্রাহক শুধুমাত্র সঠিক কোডটি লিখে চেকআউট বা ব্যাগে ছাড় পাবেন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {coupons.map(c => {
            const badge = getStatusBadge(c);
            return (
              <div
                key={c.code}
                className="bg-white rounded-2xl border border-[#e6e3dd] p-4 flex flex-col justify-between gap-3 text-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-extrabold text-[#881337] text-base tracking-wide block">
                        {c.code}
                      </span>
                      <p className="text-[#111827] font-semibold mt-0.5">
                        {c.discountType === 'percentage'
                          ? `${c.discountValue}% ছাড়${c.maxDiscount ? ` (সর্বোচ্চ ${formatPrice(c.maxDiscount)})` : ''}`
                          : `${formatPrice(c.discountValue)} ফিক্সড ছাড়`}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  {c.descriptionBn && <p className="text-gray-600">{c.descriptionBn}</p>}

                  <div className="bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 space-y-1 text-[11px] text-gray-700 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-gray-500">ন্যূনতম অর্ডার:</span>
                      <span className="font-semibold">{formatPrice(c.minPurchase)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">ব্যবহার:</span>
                      <span className="font-semibold">
                        {c.usageCount || 0}
                        {c.usageLimit ? ` / ${c.usageLimit}` : ' (সীমাহীন)'}
                      </span>
                    </div>
                    {c.perCustomerUsageLimit ? (
                      <div className="flex justify-between">
                        <span className="text-gray-500">গ্রাহকপ্রতি সীমা:</span>
                        <span className="font-semibold">{c.perCustomerUsageLimit} বার</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between">
                      <span className="text-gray-500">মেয়াদ:</span>
                      <span className="font-semibold">
                        {c.startDate ? `${c.startDate} → ` : ''}
                        {c.expiryDate || 'সীমাহীন'}
                      </span>
                    </div>
                    {(c.applicableCategories?.length || 0) > 0 && (
                      <div className="text-[10px] text-gray-600 pt-1 border-t border-[#e6e3dd]">
                        ক্যাটাগরি: {c.applicableCategories!.join(', ')}
                      </div>
                    )}
                    {(c.applicableProductIds?.length || 0) > 0 && (
                      <div className="text-[10px] text-gray-600">
                        নির্দিষ্ট পণ্য: {c.applicableProductIds!.length}টি
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e6e3dd]">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(c)}
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-colors ${
                      c.active
                        ? 'bg-[#faf9f7] border-[#e6e3dd] text-gray-700 hover:bg-gray-100'
                        : 'bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]'
                    }`}
                  >
                    {c.active ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{c.active ? 'বন্ধ করুন' : 'চালু করুন'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setHistoryTarget(c.code)}
                      className="bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-gray-700 font-bold px-2 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer"
                      title="ব্যবহারের ইতিহাস"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>ইতিহাস</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      className="bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>এডিট</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(c.code)}
                      className="bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#881337] font-bold p-1.5 rounded-lg cursor-pointer"
                      title="মুছে ফেলুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 overflow-y-auto"
          onClick={e => {
            if (e.target === e.currentTarget && !saving) setShowModal(false);
          }}
        >
          <div className="bg-white rounded-2xl w-full max-w-xl shadow-lg border border-[#e6e3dd] overflow-hidden my-auto max-h-[92dvh] flex flex-col">
            <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-sm">
                {editingCode ? `কুপন সম্পাদনা: ${editingCode}` : 'নতুন প্রাইভেট কুপন তৈরি করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 text-gray-300 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              {formError && (
                <div className="bg-rose-50 border border-rose-200 text-[#881337] p-3 rounded-xl flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#111827] mb-1">কুপন কোড *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingCode)}
                    value={form.code}
                    onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="যেমন: SAVE15"
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 font-mono uppercase disabled:opacity-60 focus:outline-none focus:border-[#881337]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#111827] mb-1">ডিসকাউন্ট ধরন *</label>
                  <select
                    value={form.discountType}
                    onChange={e =>
                      setForm({ ...form, discountType: e.target.value as 'percentage' | 'fixed' })
                    }
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 focus:outline-none focus:border-[#881337]"
                  >
                    <option value="fixed">ফিক্সড টাকা (৳)</option>
                    <option value="percentage">শতাংশ (%)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[#111827] mb-1">
                    {form.discountType === 'percentage' ? 'ছাড় (%) *' : 'ছাড় (৳) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={form.discountType === 'percentage' ? '100' : undefined}
                    value={form.discountValue}
                    onChange={e => setForm({ ...form, discountValue: e.target.value })}
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 tabular-nums focus:outline-none focus:border-[#881337]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#111827] mb-1">ন্যূনতম অর্ডার (৳)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.minPurchase}
                    onChange={e => setForm({ ...form, minPurchase: e.target.value })}
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 tabular-nums focus:outline-none focus:border-[#881337]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#111827] mb-1">সর্বোচ্চ ছাড় (৳)</label>
                  <input
                    type="number"
                    min="0"
                    disabled={form.discountType !== 'percentage'}
                    value={form.maxDiscount}
                    onChange={e => setForm({ ...form, maxDiscount: e.target.value })}
                    placeholder={form.discountType === 'percentage' ? 'ঐচ্ছিক' : 'শুধু %'}
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 tabular-nums disabled:opacity-50 focus:outline-none focus:border-[#881337]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#111827] mb-1">শুরুর তারিখ (ঐচ্ছিক)</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={e => setForm({ ...form, startDate: e.target.value })}
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 focus:outline-none focus:border-[#881337]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#111827] mb-1">মেয়াদের শেষ তারিখ</label>
                  <input
                    type="date"
                    value={form.expiryDate}
                    onChange={e => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 focus:outline-none focus:border-[#881337]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#111827] mb-1">মোট ব্যবহার সীমা (ঐচ্ছিক)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.usageLimit}
                    onChange={e => setForm({ ...form, usageLimit: e.target.value })}
                    placeholder="ফাঁকা রাখলে সীমাহীন"
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 tabular-nums focus:outline-none focus:border-[#881337]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#111827] mb-1">গ্রাহকপ্রতি সীমা (ঐচ্ছিক)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.perCustomerUsageLimit}
                    onChange={e => setForm({ ...form, perCustomerUsageLimit: e.target.value })}
                    placeholder="যেমন: 1"
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 tabular-nums focus:outline-none focus:border-[#881337]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#111827] mb-1">
                  প্রযোজ্য ক্যাটাগরি (খালি রাখলে সব ক্যাটাগরি)
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto bg-[#faf9f7] p-2.5 rounded-xl border border-[#e6e3dd]">
                  {categories.map(cat => {
                    const selected = form.applicableCategories.includes(cat.id);
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => toggleCategory(cat.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#881337] text-white border-[#881337]'
                            : 'bg-white text-gray-700 border-[#e6e3dd] hover:border-gray-400'
                        }`}
                      >
                        {cat.nameBn || cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#111827] mb-1">
                  নির্দিষ্ট পণ্যের ID (কমা দিয়ে, ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={form.applicableProductIdsText}
                  onChange={e => setForm({ ...form, applicableProductIdsText: e.target.value })}
                  placeholder="যেমন: jps-prod-101, jps-prod-102"
                  className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 font-mono text-[11px] focus:outline-none focus:border-[#881337]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#111827] mb-1">বাংলা বিবরণ (অ্যাডমিন নোট)</label>
                <input
                  type="text"
                  value={form.descriptionBn}
                  onChange={e => setForm({ ...form, descriptionBn: e.target.value })}
                  placeholder="যেমন: বিশেষ গ্রাহকদের জন্য ১৫% ছাড়"
                  className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2 focus:outline-none focus:border-[#881337]"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={e => setForm({ ...form, active: e.target.checked })}
                  className="w-4 h-4 accent-[#881337] rounded cursor-pointer"
                />
                <span className="font-semibold text-[#111827]">কুপনটি এখনই সক্রিয় রাখুন</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#e6e3dd]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-[#faf9f7] border border-[#e6e3dd] text-gray-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-bold px-5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'সংরক্ষণ হচ্ছে...' : editingCode ? 'আপডেট করুন' : 'কুপন সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#e6e3dd] max-w-sm w-full p-5 space-y-4 text-xs">
            <h4 className="font-bold text-sm text-[#111827]">কুপন মুছে ফেলতে চান?</h4>
            <p className="text-gray-600">
              কুপন <strong className="font-mono text-[#881337]">{deleteTarget}</strong> স্থায়ীভাবে মুছে ফেলা হবে।
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="bg-[#faf9f7] border border-[#e6e3dd] text-gray-700 font-bold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="bg-[#881337] text-white font-bold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Usage History Modal (real orders only) */}
      {historyTarget && (() => {
        const matchedOrders = getCouponOrders(historyTarget);
        const totalDiscountGiven = matchedOrders.reduce((sum, o) => sum + (Number(o.discount) || 0), 0);
        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 overflow-y-auto"
            onClick={e => {
              if (e.target === e.currentTarget) setHistoryTarget(null);
            }}
          >
            <div className="bg-white rounded-2xl w-full max-w-2xl shadow-lg border border-[#e6e3dd] overflow-hidden my-auto max-h-[90dvh] flex flex-col">
              <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between shrink-0">
                <div>
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <History className="w-4 h-4" />
                    <span>ব্যবহারের ইতিহাস: {historyTarget}</span>
                  </h3>
                  <p className="text-[11px] text-gray-300 mt-0.5 tabular-nums">
                    মোট ব্যবহার: {matchedOrders.length}টি অর্ডার
                    {matchedOrders.length > 0 ? ` • মোট ছাড়: ${formatPrice(totalDiscountGiven)}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryTarget(null)}
                  className="p-1.5 text-gray-300 hover:text-white rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto">
                {matchedOrders.length === 0 ? (
                  <div className="py-10 text-center space-y-1.5 text-xs">
                    <Tag className="w-7 h-7 text-gray-300 mx-auto" />
                    <p className="font-bold text-[#111827]">এই কুপনটি এখনো কোনো অর্ডারে ব্যবহার হয়নি</p>
                    <p className="text-gray-500">
                      গ্রাহক চেকআউটে সঠিক কোড ব্যবহার করে অর্ডার করলে এখানে বাস্তব অর্ডারের তালিকা দেখাবে।
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-[#e6e3dd] rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#faf9f7] border-b border-[#e6e3dd] text-gray-600 font-bold">
                          <th className="py-2.5 px-3">অর্ডার আইডি</th>
                          <th className="py-2.5 px-3">গ্রাহক</th>
                          <th className="py-2.5 px-3">তারিখ</th>
                          <th className="py-2.5 px-3 text-right">মোট</th>
                          <th className="py-2.5 px-3 text-right">ছাড়</th>
                          <th className="py-2.5 px-3">স্ট্যাটাস</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e6e3dd] tabular-nums">
                        {matchedOrders.map(order => (
                          <tr key={order.id} className="hover:bg-[#faf9f7]/60">
                            <td className="py-2.5 px-3 font-mono font-bold text-[#111827] whitespace-nowrap">
                              {order.id}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-[#111827]">{order.customerName}</div>
                              <div className="text-[11px] text-gray-500">{order.phone}</div>
                            </td>
                            <td className="py-2.5 px-3 text-gray-600 whitespace-nowrap">
                              {order.orderDate ? String(order.orderDate).slice(0, 10) : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-[#111827] whitespace-nowrap">
                              {formatPrice(order.totalAmount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-[#15803d] whitespace-nowrap">
                              −{formatPrice(order.discount)}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#faf9f7] border border-[#e6e3dd] text-gray-700">
                                {order.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
