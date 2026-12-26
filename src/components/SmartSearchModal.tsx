import React, { useState, useEffect } from 'react';
import {
  Search,
  X,
  Mic,
  Camera,
  Tag,
  Star,
  Check,
  Truck,
  ArrowRight,
  Filter,
  ShoppingBag,
  Package,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { parseSmartSearchQuery, filterProductsBySmartSearch } from '../utils/searchParser';
import { getAvailableStock } from '../utils/inventory';
import { getLocalizedProductName } from '../utils/localize';
import { buildCategoryUrl, buildProductUrl, navigateTo } from '../utils/navigation';
import { PriceDisplay } from './PriceDisplay';
import { normalizeProductDeliveryText } from '../utils/deliveryTime';

export const SmartSearchModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    searchQuery,
    setSearchQuery,
    products,
    categories,
    t,
    formatPrice,
    addToCart,
    language,
    deliverySettings,
  } = useShop();

  const [inputVal, setInputVal] = useState(searchQuery);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    if (activeModal === 'search') {
      setInputVal(searchQuery);
    }
  }, [activeModal, searchQuery]);

  useEffect(() => {
    if (activeModal !== 'search') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeModal, setActiveModal]);

  if (activeModal !== 'search') return null;

  const parsed = parseSmartSearchQuery(inputVal);
  const filteredProducts = filterProductsBySmartSearch(products, parsed);

  const handleVoiceListen = () => {
    setVoiceError('');
    const SpeechRecognitionClass: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionClass) {
      setVoiceError(
        t(
          'আপনার ব্রাউজারে ভয়েস সার্চ সাপোর্ট করে না। অনুগ্রহ করে লিখে খুঁজুন।',
          'Voice search is not supported in this browser. Please type your search.'
        )
      );
      return;
    }
    setIsListening(true);
    try {
      const recognition = new SpeechRecognitionClass();
      recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      recognition.start();
      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0][0].transcript;
        setInputVal(transcript);
        setSearchQuery(transcript);
        setIsListening(false);
      };
      recognition.onerror = () => {
        setIsListening(false);
        setVoiceError(
          t(
            'ভয়েস শনাক্ত করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন বা লিখে খুঁজুন।',
            'Could not recognize voice. Please try again or type your search.'
          )
        );
      };
    } catch {
      setIsListening(false);
      setVoiceError(
        t('ভয়েস সার্চ চালু করা যায়নি। অনুগ্রহ করে লিখে খুঁজুন।', 'Could not start voice search.')
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-start justify-center p-2.5 sm:p-6 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) setActiveModal(null);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('পণ্য খুঁজুন', 'Search Products')}
        className="bg-white rounded-xl w-full max-w-3xl overflow-hidden my-auto sm:my-8 border border-[#e6e3dd]"
      >
        {/* Search Input Bar */}
        <div className="p-3.5 sm:p-5 border-b border-[#e6e3dd] bg-[#faf9f7]">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inputVal}
                onChange={e => {
                  setInputVal(e.target.value);
                  setSearchQuery(e.target.value);
                }}
                autoFocus
                placeholder={t(
                  'আপনি কী খুঁজছেন? যেমন: ছেলেদের কালো শার্ট ১০০০ টাকার মধ্যে...',
                  'What are you looking for? e.g. Men black shirt under 1000...'
                )}
                className="w-full min-h-[44px] bg-white text-[#111827] text-sm sm:text-base pl-11 pr-28 py-2.5 rounded-lg border border-[#e6e3dd] focus:border-[#15803d] focus:outline-none"
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {inputVal && (
                  <button
                    onClick={() => {
                      setInputVal('');
                      setSearchQuery('');
                    }}
                    aria-label={t('মুছুন', 'Clear')}
                    className="p-1.5 text-gray-400 hover:text-[#111827] rounded-lg hover:bg-gray-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveModal('imageSearch')}
                  title={t('ছবি দিয়ে খুঁজুন', 'Search by Image / Camera')}
                  aria-label={t('ছবি দিয়ে খুঁজুন', 'Search by Image or Camera')}
                  className="p-2 rounded-lg text-[#08783D] hover:bg-[#f0fdf4] transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  onClick={handleVoiceListen}
                  title={t('ভয়েস সার্চ', 'Voice Search')}
                  className={`p-2 rounded-lg transition-colors cursor-pointer ${
                    isListening
                      ? 'bg-[#15803d] text-white'
                      : 'text-gray-500 hover:text-[#15803d] hover:bg-[#faf9f7]'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>
            </div>
            <button
              onClick={() => setActiveModal(null)}
              aria-label={t('বন্ধ করুন', 'Close')}
              className="p-2.5 min-h-[44px] min-w-[44px] text-gray-500 hover:text-[#111827] hover:bg-white rounded-xl transition-colors cursor-pointer flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {isListening && (
            <div className="mt-2.5 text-xs text-[#15803d] font-medium">
              {t('শুনছি... আপনার প্রয়োজনীয় পণ্যের নাম বলুন', 'Listening... speak the product you want')}
            </div>
          )}

          {voiceError && (
            <div className="mt-2.5 text-xs text-[#b91c1c] font-medium">
              {voiceError}
            </div>
          )}

          {/* Smart Parsing Filter Indicators */}
          {(parsed.categoryFilter || parsed.colorFilter || parsed.itemKeyword || parsed.maxPrice) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#e6e3dd] text-xs">
              <span className="text-gray-500 font-medium flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-[#15803d]" />
                <span>{t('শনাক্তকৃত ফিল্টার:', 'Matched filters:')}</span>
              </span>
              {parsed.categoryFilter && (
                <span className="text-[#111827] font-medium bg-white border border-[#e6e3dd] px-2.5 py-0.5 rounded-md">
                  {parsed.categoryFilter}
                </span>
              )}
              {parsed.colorFilter && (
                <span className="text-[#111827] font-medium bg-white border border-[#e6e3dd] px-2.5 py-0.5 rounded-md">
                  {t('রং:', 'Color:')} {parsed.colorFilter}
                </span>
              )}
              {parsed.itemKeyword && (
                <span className="text-[#111827] font-medium bg-white border border-[#e6e3dd] px-2.5 py-0.5 rounded-md flex items-center gap-1">
                  <Tag className="w-3 h-3 text-gray-500" />
                  {parsed.itemKeyword}
                </span>
              )}
              {parsed.maxPrice && (
                <span className="text-[#15803d] font-semibold bg-white border border-[#e6e3dd] px-2.5 py-0.5 rounded-md tabular-nums">
                  {t('সর্বোচ্চ:', 'Max:')} {formatPrice(parsed.maxPrice)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="p-3.5 sm:p-5 max-h-[65dvh] overflow-y-auto">
          {/* Real Categories quick browse when search is empty */}
          {!inputVal && categories.length > 0 && (
            <div className="mb-5">
              <p className="text-xs font-semibold text-gray-500 mb-2.5">
                {t('ক্যাটাগরি অনুযায়ী দেখুন', 'Browse Categories')}
              </p>
              <div className="flex flex-wrap gap-2">
                {categories.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      navigateTo(buildCategoryUrl(cat.id));
                    }}
                    className="bg-[#faf9f7] hover:bg-white text-[#111827] text-xs font-medium px-3 py-1.5 min-h-[34px] rounded-lg transition-colors cursor-pointer border border-[#e6e3dd] hover:border-[#15803d] flex items-center gap-1.5"
                  >
                    <Tag className="w-3 h-3 text-[#15803d]" />
                    <span>{language === 'bn' ? cat.nameBn || cat.name : cat.name || cat.nameBn}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Suggestions Bar */}
          {inputVal && parsed.suggestions.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-1.5 items-center">
              <span className="text-xs text-gray-500 mr-1">{t('সাজেশন:', 'Suggested:')}</span>
              {parsed.suggestions.map((sug, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setInputVal(sug);
                    setSearchQuery(sug);
                  }}
                  className="bg-[#faf9f7] hover:bg-[#111827] text-[#111827] hover:text-white border border-[#e6e3dd] text-xs px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  {sug}
                </button>
              ))}
            </div>
          )}

          {/* Results */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-gray-500 font-medium tabular-nums">
              <span>
                {t(
                  `পাওয়া গেছে ${filteredProducts.length}টি পণ্য`,
                  `Found ${filteredProducts.length} matching products`
                )}
              </span>
              {inputVal && (
                <span className="text-[#15803d] font-medium">
                  {t('সারা বাংলাদেশে দ্রুত ডেলিভারি', 'Nationwide Delivery')}
                </span>
              )}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-14 h-14 rounded-full bg-[#faf9f7] border border-[#e6e3dd] text-gray-400 flex items-center justify-center mx-auto mb-3">
                  <Search className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold text-[#111827]">
                  {t('কোনো পণ্য পাওয়া যায়নি', 'No matching products found')}
                </h4>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                  {t(
                    'অন্য কোনো শব্দ লিখে খুঁজুন, অথবা আমাদের ক্যাটাগরিগুলো দেখুন।',
                    'Try another keyword or browse our categories.'
                  )}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#e6e3dd]">
                {filteredProducts.map(prod => {
                  const liveProd = products.find(p => p.id === prod.id) || prod;
                  const available = getAvailableStock(liveProd);
                  const isOut = available <= 0;
                  const hasReviews = Array.isArray(liveProd.reviews) && liveProd.reviews.length > 0;

                  return (
                    <div
                      key={prod.id}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-[#faf9f7] px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-16 h-16 rounded-lg border border-[#e6e3dd] bg-[#faf9f7] shrink-0 overflow-hidden flex items-center justify-center">
                          {prod.images[0] ? (
                            <img
                              src={prod.images[0]}
                              alt={language === 'bn' ? prod.nameBn : prod.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] font-medium text-gray-500">
                            {language === 'bn' ? prod.categoryBn : prod.category}
                          </span>
                          <a
                            href={buildProductUrl(prod.id)}
                            onClick={e => {
                              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                              e.preventDefault();
                              setActiveModal(null);
                              navigateTo(buildProductUrl(prod.id));
                            }}
                            className="block text-xs sm:text-sm font-semibold text-[#111827] hover:text-[#15803d] line-clamp-2 break-words leading-snug cursor-pointer transition-colors mt-0.5"
                          >
                            {getLocalizedProductName(liveProd, language)}
                          </a>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-gray-500 mt-1 tabular-nums">
                            {hasReviews && (
                              <span className="flex items-center text-[#111827] font-semibold">
                                <Star className="w-3 h-3 fill-amber-500 text-amber-500 mr-0.5" />
                                {liveProd.rating} ({liveProd.reviews.length})
                              </span>
                            )}
                            <span className={`flex items-center font-medium ${isOut ? 'text-[#b91c1c]' : 'text-[#15803d]'}`}>
                              <Check className="w-3 h-3 mr-0.5" />
                              {isOut ? t('স্টক শেষ', 'Out of Stock') : t('স্টকে আছে', 'In Stock')}
                            </span>
                            <span className="hidden sm:flex items-center text-gray-500">
                              <Truck className="w-3 h-3 mr-1 shrink-0" />
                              {normalizeProductDeliveryText(
                                language === 'bn' ? prod.deliveryDaysBn || prod.deliveryDays : prod.deliveryDays || prod.deliveryDaysBn,
                                deliverySettings,
                                language
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Highlighted Price and CTA */}
                      <div className="text-right shrink-0 tabular-nums">
                        <PriceDisplay
                          price={liveProd.price}
                          oldPrice={liveProd.oldPrice}
                          discountPercent={liveProd.discountPercent}
                          size="sm"
                          showDiscountPercent
                          align="right"
                        />

                        <div className="mt-2 flex items-center justify-end">
                          {isOut ? (
                            <span className="text-[11px] font-medium text-gray-400">
                              {t('স্টক আউট', 'Out of Stock')}
                            </span>
                          ) : (
                            <button
                              onClick={() => addToCart(liveProd, 1)}
                              className="bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold px-3 py-1.5 min-h-[34px] rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>{t('ব্যাগে নিন', 'Add')}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer info */}
        <div className="px-4 py-3 bg-[#faf9f7] border-t border-[#e6e3dd] flex items-center justify-between text-xs text-gray-600">
          <span>{t('সহজ ও নিরাপদ অর্ডারিং — ক্যাশ অন ডেলিভারি সুবিধা', 'Simple checkout with Cash on Delivery')}</span>
          <button
            onClick={() => {
              setActiveModal(null);
              navigateTo(buildCategoryUrl('all', { q: inputVal.trim() || null }));
            }}
            className="text-[#15803d] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{t('সব পণ্য দেখুন', 'View All')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
