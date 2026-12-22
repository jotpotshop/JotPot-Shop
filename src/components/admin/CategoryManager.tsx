import React, { useState, useRef } from 'react';
import {
  Plus,
  Edit,
  Trash2,
  Upload,
  Image as ImageIcon,
  Check,
  AlertCircle,
  X,
  RefreshCw,
  Search,
  Sparkles,
  Layers,
  Tag,
  Package,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { Category } from '../../types';
import { uploadCategoryIcon, uploadHeroBannerImage, cleanupUnusedR2Asset } from '../../lib/r2Storage';
import { HeroBannerFrame } from '../HeroBannerFrame';
import { BannerAspectInfo, evaluateBannerAspect, readImageFileDimensions } from '../../utils/banner';
import { isImageIconUrl, resolveCategoryIcon } from '../../utils/categoryAssets';

const PRESET_EMOJIS = ['👨', '👩', '📱', '💍', '👟', '👜', '🕶️', '🏠', '💄', '🎁', '⚡', '👕', '👗', '🎮', '🎧', '⌚', '🧸', '📚'];

export const CategoryManager: React.FC = () => {
  const { categories, addCategory, updateCategory, deleteCategory, products, t, language, currentRole, hasPermission } = useShop();

  const [searchQuery, setSearchQuery] = useState('');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);

  // Form states for Add / Edit
  const [catName, setCatName] = useState('');
  const [catNameBn, setCatNameBn] = useState('');
  const [catIcon, setCatIcon] = useState('🛍️');
  const [catSubcategories, setCatSubcategories] = useState('');
  const [catSubcategoriesBn, setCatSubcategoriesBn] = useState('');
  const [catBannerImage, setCatBannerImage] = useState('');
  const [catBannerAspect, setCatBannerAspect] = useState<BannerAspectInfo | null>(null);
  const [isUploadingIcon, setIsUploadingIcon] = useState(false);
  const [bannerUploadProgress, setBannerUploadProgress] = useState<number | null>(null);
  const [isSavingCat, setIsSavingCat] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const quickIconUploadRef = useRef<HTMLInputElement>(null);
  const [quickUploadTargetId, setQuickUploadTargetId] = useState<string | null>(null);

  const isImageIcon = (icon: string) => isImageIconUrl(icon);

  const handleOpenAdd = () => {
    setCatName('');
    setCatNameBn('');
    setCatIcon('🛍️');
    setCatSubcategories('New Subcategory 1, New Subcategory 2');
    setCatSubcategoriesBn('সাবক্যাটাগরি ১, সাবক্যাটাগরি ২');
    setCatBannerImage('');
    setCatBannerAspect(null);
    setEditingCategory(null);
    setShowAddModal(true);
    setStatusMessage(null);
  };

  const handleOpenEdit = (c: Category) => {
    setEditingCategory(c);
    setCatName(c.name);
    setCatNameBn(c.nameBn);
    setCatIcon(resolveCategoryIcon(c.id, c.icon));
    setCatSubcategories(c.subcategories.join(', '));
    setCatSubcategoriesBn(c.subcategoriesBn?.join(', ') || '');
    setCatBannerImage(c.bannerImage || '');
    setCatBannerAspect(null);
    setShowAddModal(true);
    setStatusMessage(null);
  };

  // Handle Icon File Upload
  const handleIconFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, isQuickUpload = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingIcon(true);
    try {
      const res = await uploadCategoryIcon(file, (isQuickUpload ? quickUploadTargetId : editingCategory?.id) || 'new');
      if (isQuickUpload && quickUploadTargetId) {
        const target = categories.find(c => c.id === quickUploadTargetId);
        if (target) {
          const prevIcon = target.icon;
          const saveRes = await updateCategory({ ...target, icon: res.downloadUrl });
          if (saveRes.success) {
            cleanupUnusedR2Asset(prevIcon, [res.downloadUrl]).catch(() => {});
            setStatusMessage({
              type: 'success',
              text: `"${target.name}" ক্যাটাগরি আইকন সফলভাবে আপলোড ও আপডেট হয়েছে!`,
            });
          } else {
            cleanupUnusedR2Asset(res.downloadUrl, []).catch(() => {});
            setStatusMessage({
              type: 'error',
              text: saveRes.error || 'ক্যাটাগরি আইকন সেভ করা যায়নি।',
            });
          }
        }
      } else {
        if (catIcon && catIcon !== res.downloadUrl) {
          cleanupUnusedR2Asset(catIcon, [res.downloadUrl]).catch(() => {});
        }
        setCatIcon(res.downloadUrl);
        setStatusMessage({
          type: 'success',
          text: `আইকন ইমেজ সফলভাবে আপলোড হয়েছে! (${file.name})`,
        });
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'আইকন আপলোড ব্যর্থ হয়েছে।',
      });
    } finally {
      setIsUploadingIcon(false);
      setQuickUploadTargetId(null);
      if (e.target) e.target.value = '';
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !catNameBn.trim()) {
      setStatusMessage({ type: 'error', text: 'দয়া করে ইংরেজি ও বাংলা ক্যাটাগরি নাম লিখুন।' });
      return;
    }

    const subList = catSubcategories
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const subListBn = catSubcategoriesBn
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    setIsSavingCat(true);
    try {
      if (editingCategory) {
        const updated: Category = {
          ...editingCategory,
          name: catName.trim(),
          nameBn: catNameBn.trim(),
          icon: catIcon,
          subcategories: subList.length > 0 ? subList : editingCategory.subcategories,
          subcategoriesBn: subListBn.length > 0 ? subListBn : (editingCategory.subcategoriesBn || subList),
          bannerImage: catBannerImage || editingCategory.bannerImage,
        };
        const res = await updateCategory(updated);
        if (res.success) {
          setStatusMessage({ type: 'success', text: `"${updated.name}" ক্যাটাগরি সফলভাবে আপডেট করা হয়েছে!` });
          setShowAddModal(false);
        } else {
          setStatusMessage({ type: 'error', text: res.error || 'ক্যাটাগরি আপডেট ব্যর্থ হয়েছে।' });
        }
      } else {
        const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `cat-${Date.now()}`;
        const newCat: Category = {
          id: slug,
          name: catName.trim(),
          nameBn: catNameBn.trim(),
          icon: catIcon || '🛍️',
          subcategories: subList.length > 0 ? subList : ['General'],
          subcategoriesBn: subListBn.length > 0 ? subListBn : ['সাধারণ'],
          bannerImage: catBannerImage || '',
        };
        const res = await addCategory(newCat);
        if (res.success) {
          setStatusMessage({ type: 'success', text: `নতুন ক্যাটাগরি "${newCat.name}" সফলভাবে যুক্ত হয়েছে!` });
          setShowAddModal(false);
        } else {
          setStatusMessage({ type: 'error', text: res.error || 'নতুন ক্যাটাগরি সেভ ব্যর্থ হয়েছে।' });
        }
      }
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleDeleteConfirm = async (id: string) => {
    const cat = categories.find(c => c.id === id);
    if (!cat) return;
    setIsSavingCat(true);
    try {
      const res = await deleteCategory(id);
      if (res.success) {
        cleanupUnusedR2Asset(cat.icon, []).catch(() => {});
        cleanupUnusedR2Asset(cat.bannerImage, []).catch(() => {});
        setDeletingCatId(null);
        setStatusMessage({ type: 'success', text: `ক্যাটাগরি "${cat.name}" মুছে ফেলা হয়েছে।` });
      } else {
        setDeletingCatId(null);
        setStatusMessage({ type: 'error', text: res.error || 'ক্যাটাগরি ডিলিট ব্যর্থ হয়েছে।' });
      }
    } finally {
      setIsSavingCat(false);
    }
  };

  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.nameBn.includes(searchQuery) ||
    c.subcategories.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-5 text-xs">
      {/* Quick Hidden File Input for card-level instant upload */}
      <input
        ref={quickIconUploadRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.svg,image/*"
        onChange={e => handleIconFileUpload(e, true)}
        className="hidden"
      />

      {/* Header & Controls */}
      <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2.5">
              <span className="p-2 bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] rounded-xl">
                <Layers className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-bold text-base text-[#111827]">
                  {t('ক্যাটাগরি ও আইকন ম্যানেজমেন্ট', 'Category & Icon Management')}
                </h3>
                <p className="text-gray-500 text-xs">
                  ক্যাটাগরি আইকন আপলোড, নাম ও সাব-ক্যাটাগরি ইডিট এবং ডিলিট নিয়ন্ত্রণ
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="ক্যাটাগরি খুঁজুন..."
                className="bg-[#faf9f7] border border-[#e6e3dd] rounded-xl pl-8 pr-3 py-2 text-xs w-48 focus:bg-white focus:border-[#881337] focus:outline-hidden transition-colors min-h-[38px]"
              />
            </div>

            {hasPermission('categories', 'create') && (
              <button
                onClick={handleOpenAdd}
                className="bg-[#881337] hover:bg-[#6d0f2c] text-white font-semibold px-4 py-2 rounded-xl flex items-center space-x-1.5 cursor-pointer transition-colors text-xs min-h-[38px]"
              >
                <Plus className="w-4 h-4" />
                <span>{t('নতুন ক্যাটাগরি', 'Add Category')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Manager Read-only Banner */}
        {currentRole === 'MANAGER' && (
          <div className="p-3.5 bg-[#faf9f7] border border-[#e6e3dd] rounded-xl text-xs text-gray-700 flex items-center space-x-2">
            <Layers className="w-4 h-4 text-[#111827] shrink-0" />
            <span><strong className="text-[#111827]">ম্যানেজার মোড (রিড-অনলি):</strong> ওয়্যারহাউজ স্টক ও পণ্য শ্রেণিবিন্যাস দেখতে পারবেন। নতুন ক্যাটাগরি তৈরি, এডিট বা ডিলিট করার অনুমতি নেই।</span>
          </div>
        )}

        {/* Status notification */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
              statusMessage.type === 'success'
                ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d] font-semibold'
                : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b] font-semibold'
            }`}
          >
            <div className="flex items-center space-x-2">
              {statusMessage.type === 'success' ? (
                <Check className="w-4 h-4 text-[#15803d] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#b91c1c] shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-gray-500 hover:text-[#111827] cursor-pointer p-1"
              aria-label="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Categories Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCategories.map(c => {
            const resolvedIcon = resolveCategoryIcon(c.id, c.icon);
            const hasImage = isImageIcon(resolvedIcon);
            const productCount = products.filter(p => p.category === c.id || p.category === c.name).length;

            return (
              <div
                key={c.id}
                className="p-4 bg-[#faf9f7] hover:bg-white rounded-2xl border border-[#e6e3dd] hover:border-[#111827]/30 transition-colors space-y-3 flex flex-col justify-between group"
              >
                <div>
                  {/* Category Top Row: Icon + Name */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                      {/* Icon Display / Direct Upload Area */}
                      <div
                        onClick={() => {
                          setQuickUploadTargetId(c.id);
                          quickIconUploadRef.current?.click();
                        }}
                        className="w-12 h-12 rounded-xl bg-white border border-[#e6e3dd] flex items-center justify-center shrink-0 overflow-hidden cursor-pointer hover:border-[#881337] transition-colors relative group/icon"
                        title="আইকন পরিবর্তন করতে ক্লিক করুন"
                      >
                        {hasImage ? (
                          <img src={resolvedIcon} alt={c.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-2xl">{c.icon || '🛍️'}</span>
                        )}
                        <div className="absolute inset-0 bg-black/40 text-white opacity-0 group-hover/icon:opacity-100 flex items-center justify-center rounded-xl transition-opacity">
                          <Upload className="w-3.5 h-3.5" />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-bold text-sm text-[#111827] truncate">{c.name}</span>
                          <span className="text-gray-500 text-[10px]">({c.nameBn})</span>
                        </div>
                        <div className="flex items-center space-x-2 text-[10px] text-gray-500 mt-0.5 tabular-nums">
                          <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-[#e6e3dd] font-semibold">
                            {c.id}
                          </span>
                          <span className="flex items-center space-x-1 font-semibold text-[#881337]">
                            <Package className="w-3 h-3" />
                            <span>{productCount} টি পণ্য</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions: Edit & Delete */}
                    <div className="flex items-center space-x-1 shrink-0">
                      {hasPermission('categories', 'edit') && (
                        <button
                          onClick={() => handleOpenEdit(c)}
                          className="p-1.5 text-gray-500 hover:text-[#111827] hover:bg-white rounded-lg cursor-pointer transition-colors"
                          title="ক্যাটাগরি ইডিট করুন"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      )}

                      {hasPermission('categories', 'delete') && (
                        <button
                          onClick={() => setDeletingCatId(c.id)}
                          className="p-1.5 text-gray-500 hover:text-[#b91c1c] hover:bg-[#fef2f2] rounded-lg cursor-pointer transition-colors"
                          title="ক্যাটাগরি ডিলিট করুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Subcategories pills */}
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {c.subcategories.slice(0, 5).map(sub => (
                      <span
                        key={sub}
                        className="bg-white border border-[#e6e3dd] px-2 py-0.5 rounded-lg text-[10px] font-medium text-gray-700"
                      >
                        {sub}
                      </span>
                    ))}
                    {c.subcategories.length > 5 && (
                      <span className="text-[10px] text-gray-500 px-1 py-0.5 font-semibold tabular-nums">
                        +{c.subcategories.length - 5} আরও
                      </span>
                    )}
                  </div>
                </div>

                {/* Card footer: Quick Icon Upload Action */}
                <div className="pt-2 border-t border-[#e6e3dd] flex items-center justify-between text-[10px] text-gray-500">
                  {hasPermission('categories', 'edit') ? (
                    <button
                      onClick={() => {
                        setQuickUploadTargetId(c.id);
                        quickIconUploadRef.current?.click();
                      }}
                      className="text-[#881337] hover:text-[#6d0f2c] font-semibold flex items-center space-x-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>আইকন আপলোড / পরিবর্তন</span>
                    </button>
                  ) : (
                    <span className="text-gray-400">ক্যাটাগরি ব্যাজ</span>
                  )}

                  <span className="text-gray-500">
                    {hasImage ? 'কাস্টম ইমেজ' : 'ইমোজি আইকন'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Category Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-[#e6e3dd] space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#e6e3dd]">
              <div className="flex items-center space-x-2">
                <span className="p-2 bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] rounded-xl">
                  {editingCategory ? <Edit className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </span>
                <h4 className="font-bold text-base text-[#111827]">
                  {editingCategory ? `ক্যাটাগরি ইডিট: ${editingCategory.name}` : 'নতুন ক্যাটাগরি যুক্ত করুন'}
                </h4>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-gray-500 hover:text-[#111827] cursor-pointer p-1.5 rounded-lg hover:bg-[#faf9f7]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4">
              {/* Category Names */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Category Name (English) *
                  </label>
                  <input
                    type="text"
                    value={catName}
                    onChange={e => setCatName(e.target.value)}
                    required
                    placeholder="e.g. Men Fashion"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs font-semibold focus:border-rose-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    ক্যাটাগরি নাম (বাংলা) *
                  </label>
                  <input
                    type="text"
                    value={catNameBn}
                    onChange={e => setCatNameBn(e.target.value)}
                    required
                    placeholder="যেমন: ছেলেদের ফ্যাশন"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-xs font-semibold focus:border-rose-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* Category Icon Upload & Selection Section */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-gray-800 text-xs">
                    ক্যাটাগরি আইকন (Category Icon)
                  </label>
                  <span className="text-[10px] text-gray-400">ইমেজ ফাইল আপলোড বা ইমোজি পছন্দ করুন</span>
                </div>

                <div className="flex items-center space-x-3">
                  {/* Current Icon Preview */}
                  <div className="w-14 h-14 rounded-xl bg-[#fcfaf7] border border-[#e6e3dd] flex items-center justify-center shrink-0 overflow-hidden">
                    {isImageIcon(catIcon) ? (
                      <img src={catIcon} alt="Icon Preview" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl">{catIcon || '🛍️'}</span>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    {/* Hidden input for modal upload */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.svg,image/*"
                      onChange={e => handleIconFileUpload(e, false)}
                      className="hidden"
                    />

                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingIcon}
                        className="bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] font-semibold px-3 py-1.5 rounded-xl flex items-center space-x-1.5 cursor-pointer text-[11px] min-h-[34px]"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#881337]" />
                        <span>{isUploadingIcon ? 'আপলোড হচ্ছে...' : 'কাস্টম আইকন ইমেজ আপলোড (PNG/SVG)'}</span>
                      </button>

                      {isImageIcon(catIcon) && (
                        <button
                          type="button"
                          onClick={() => setCatIcon('🛍️')}
                          className="text-[#b91c1c] text-[10px] font-semibold hover:underline cursor-pointer"
                        >
                          রিমুভ আইকন
                        </button>
                      )}
                    </div>

                    {/* Or Manual Icon / URL */}
                    <input
                      type="text"
                      value={catIcon}
                      onChange={e => setCatIcon(e.target.value)}
                      placeholder="ইমোজি (👨) অথবা ইমেজ লিংক পেস্ট করুন"
                      className="w-full bg-white border border-[#e6e3dd] rounded-xl p-2 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Preset Emoji Picker */}
                <div>
                  <span className="text-[10px] font-semibold text-gray-500 block mb-1">কুইক ইমোজি সিলেক্টর:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_EMOJIS.map(em => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setCatIcon(em)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-base hover:bg-[#faf9f7] cursor-pointer transition-colors ${
                          catIcon === em ? 'bg-[#111827] text-white' : 'bg-white border border-[#e6e3dd]'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Subcategories (English & Bengali) */}
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold text-[#111827] mb-1">
                    Subcategories (English - কমা দিয়ে লিখুন)
                  </label>
                  <input
                    type="text"
                    value={catSubcategories}
                    onChange={e => setCatSubcategories(e.target.value)}
                    placeholder="Shirts, T-Shirts, Panjabi, Pants"
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs focus:border-[#881337] focus:bg-white focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#111827] mb-1">
                    সাব-ক্যাটাগরি তালিকা (বাংলা - কমা দিয়ে লিখুন)
                  </label>
                  <input
                    type="text"
                    value={catSubcategoriesBn}
                    onChange={e => setCatSubcategoriesBn(e.target.value)}
                    placeholder="শার্ট, টি-শার্ট, পাঞ্জাবি, প্যান্ট"
                    className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl p-2.5 text-xs focus:border-[#881337] focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Direct Category Banner Image Upload (Uniform 3:1 Full-Image Preview) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <label className="block font-semibold text-[#111827] text-xs">
                    ক্যাটাগরি ব্যানার ছবি (3:1 Recommended)
                  </label>
                  <span className="text-[10px] text-[#6b7280] font-medium tabular-nums">
                    ৩:১ ল্যান্ডস্কেপ (1500×500 px)
                  </span>
                </div>
                {catBannerImage ? (
                  <div className="space-y-2 p-2.5 bg-[#faf9f7] border border-[#e6e3dd] rounded-xl">
                    <div className="w-full rounded-lg overflow-hidden border border-[#e6e3dd]">
                      <HeroBannerFrame
                        src={catBannerImage}
                        alt="Category Banner Preview"
                        tone="light"
                        onImageMeta={info => setCatBannerAspect(info)}
                      />
                    </div>
                    {catBannerAspect && (
                      <p
                        className={`text-[11px] leading-snug ${
                          catBannerAspect.isRecommended3x1
                            ? 'text-[#16834A] font-medium'
                            : 'text-[#b45309] font-medium'
                        }`}
                      >
                        {catBannerAspect.isRecommended3x1
                          ? `✓ সঠিক অনুপাত: ${catBannerAspect.ratioLabel} (${catBannerAspect.width}×${catBannerAspect.height})`
                          : `সতর্কতা: ছবির অনুপাত ${catBannerAspect.ratioLabel} (${catBannerAspect.width}×${catBannerAspect.height})। ৩:১ (1500×500 px) অনুপাতের ছবি সুপারিশকৃত। মূল ছবি ক্রপ করা হয়নি — সম্পূর্ণ ছবিটিই দেখাবে।`}
                      </p>
                    )}
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold text-[#111827]">সম্পূর্ণ ব্যানার ছবি সংযুক্ত হয়েছে</p>
                      <button
                        type="button"
                        onClick={() => {
                          setCatBannerImage('');
                          setCatBannerAspect(null);
                        }}
                        className="text-[11px] text-[#b91c1c] hover:underline font-semibold cursor-pointer"
                      >
                        ছবি সরান বা পরিবর্তন করুন
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-[#e6e3dd] hover:border-[#15803d] hover:bg-[#faf9f7] rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-gray-400 mb-1" />
                    <span className="text-xs font-semibold text-gray-700 tabular-nums">
                      {bannerUploadProgress !== null
                        ? `ব্যানার আপলোড হচ্ছে (${bannerUploadProgress}%)...`
                        : 'ডিভাইস থেকে ব্যানার নির্বাচন করুন'}
                    </span>
                    <span className="text-[10px] text-gray-500 mt-0.5 tabular-nums">
                      Recommended: 3:1 (1500×500 px) · PNG, JPG, WEBP
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={bannerUploadProgress !== null}
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const prevBanner = catBannerImage;
                        const dims = await readImageFileDimensions(file);
                        if (dims) {
                          setCatBannerAspect(evaluateBannerAspect(dims.width, dims.height));
                        }
                        setBannerUploadProgress(10);
                        try {
                          const uploadRes = await uploadHeroBannerImage(
                            file,
                            editingCategory?.id || `cat_${Date.now()}`,
                            pct => setBannerUploadProgress(pct)
                          );
                          setCatBannerImage(uploadRes.downloadUrl);
                          if (prevBanner && prevBanner !== uploadRes.downloadUrl) {
                            cleanupUnusedR2Asset(prevBanner, [uploadRes.downloadUrl]).catch(() => {});
                          }
                        } catch (err: any) {
                          setStatusMessage({
                            type: 'error',
                            text: err?.message || 'ব্যানার ছবি আপলোড ব্যর্থ হয়েছে।',
                          });
                        } finally {
                          setBannerUploadProgress(null);
                        }
                      }}
                    />
                  </label>
                )}
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#e6e3dd]">
                <button
                  type="button"
                  disabled={isSavingCat}
                  onClick={() => setShowAddModal(false)}
                  className="bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-gray-700 font-semibold px-4 py-2 rounded-xl cursor-pointer min-h-[38px]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isSavingCat || bannerUploadProgress !== null || isUploadingIcon}
                  className="bg-[#881337] hover:bg-[#6d0f2c] disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-xl cursor-pointer min-h-[38px]"
                >
                  {isSavingCat ? 'Firebase-এ সংরক্ষণ হচ্ছে...' : editingCategory ? 'পরিবর্তন সেভ করুন' : 'ক্যাটাগরি তৈরি করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCatId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-[#e6e3dd] space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-base text-[#111827]">ক্যাটাগরি মুছে ফেলতে চান?</h4>
              <p className="text-gray-500 text-xs mt-1 leading-relaxed">
                এই ক্যাটাগরিটি ওয়েবসাইট এবং নেভিগেশন মেনু থেকে স্থায়ীভাবে মুছে যাবে।
              </p>
            </div>
            <div className="flex items-center justify-center space-x-2 pt-2">
              <button
                onClick={() => setDeletingCatId(null)}
                className="bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-gray-700 font-semibold px-4 py-2 rounded-xl cursor-pointer min-h-[38px]"
              >
                না, ফিরে যান
              </button>
              <button
                onClick={() => handleDeleteConfirm(deletingCatId)}
                className="bg-[#b91c1c] hover:bg-[#991b1b] text-white font-semibold px-5 py-2 rounded-xl cursor-pointer min-h-[38px]"
              >
                হ্যাঁ, নিশ্চিত ডিলিট
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
