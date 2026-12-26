import React, { useState, useEffect } from 'react';
import {
  PhoneCall,
  Mail,
  MapPin,
  Clock,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  ArrowLeft,
  ShieldCheck,
  FileText,
  Truck,
  RotateCcw,
  PackageSearch,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { HelpCenterFaqCategory } from '../types';
import { navigateTo } from '../utils/navigation';
import { isValidCustomerPhone, sanitizePhoneForDialer } from '../utils/cart';
import { getDeliveryTimeValues, replaceLegacyDhakaDeliveryText } from '../utils/deliveryTime';

export type InfoPageMode = 'contact' | 'help' | 'faq' | 'privacy' | 'terms';

interface InfoPageProps {
  mode: InfoPageMode;
}

export const InfoPage: React.FC<InfoPageProps> = ({ mode }) => {
  const {
    websiteSettings,
    helpCenterSettings,
    deliverySettings,
    returnPolicySettings,
    setActiveModal,
    language,
    t,
  } = useShop();

  const isBn = language === 'bn';
  const [activeCategory, setActiveCategory] = useState<'all' | HelpCenterFaqCategory>('all');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const pageMeta: Record<InfoPageMode, { titleBn: string; titleEn: string; descBn: string; descEn: string }> = {
    contact: {
      titleBn: 'যোগাযোগ করুন',
      titleEn: 'Contact Us',
      descBn: 'অর্ডার, পণ্য বা যেকোনো সহায়তার জন্য আমাদের প্রকৃত যোগাযোগ মাধ্যমে সরাসরি যুক্ত হোন।',
      descEn: 'Reach out directly through our verified customer support channels.',
    },
    help: {
      titleBn: 'সহায়তা কেন্দ্র',
      titleEn: 'Help Center',
      descBn: 'ডেলিভারি, রিটার্ন, পেমেন্ট ও অর্ডার সংক্রান্ত প্রয়োজনীয় তথ্য ও সরাসরি সহায়তা।',
      descEn: 'Essential guidance on delivery, returns, payments, and order support.',
    },
    faq: {
      titleBn: 'সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)',
      titleEn: 'Frequently Asked Questions',
      descBn: 'ক্রেতাদের সাধারণ প্রশ্ন ও নির্ভরযোগ্য উত্তর এক জায়গায়।',
      descEn: 'Clear answers to common shopping and order questions.',
    },
    privacy: {
      titleBn: 'গোপনীয়তা নীতিমালা',
      titleEn: 'Privacy Policy',
      descBn: 'গ্রাহকের ব্যক্তিগত তথ্য সংগ্রহ, সংরক্ষণ ও সুরক্ষা সংক্রান্ত নীতিমালা।',
      descEn: 'How customer data is collected, stored, and protected.',
    },
    terms: {
      titleBn: 'ব্যবহারের শর্তাবলি',
      titleEn: 'Terms & Conditions',
      descBn: 'অর্ডার, মূল্য, ডেলিভারি ও রিটার্ন সংক্রান্ত স্টোরের নীতিমালা।',
      descEn: 'Store policies governing orders, pricing, delivery, and returns.',
    },
  };

  const currentMeta = pageMeta[mode];

  useEffect(() => {
    const storeName = websiteSettings.storeName || 'JotPotShop';
    document.title = `${isBn ? currentMeta.titleBn : currentMeta.titleEn} | ${storeName}`;
  }, [mode, isBn, websiteSettings.storeName, currentMeta.titleBn, currentMeta.titleEn]);

  const rawHotline = (
    helpCenterSettings.contactButtons?.directCall?.phone ||
    helpCenterSettings.supportPhone ||
    websiteSettings.hotline ||
    ''
  ).trim();
  const hasHotline = rawHotline.length > 0 && isValidCustomerPhone(rawHotline);
  const dialerPhone = sanitizePhoneForDialer(rawHotline);

  const rawWhatsapp = (
    helpCenterSettings.contactButtons?.whatsapp?.number ||
    websiteSettings.whatsappNumber ||
    ''
  ).trim();
  const hasWhatsapp = rawWhatsapp.length > 0 && isValidCustomerPhone(rawWhatsapp);
  const waDigits = rawWhatsapp.replace(/\D/g, '');
  const cleanWa = waDigits.startsWith('880')
    ? waDigits
    : waDigits.startsWith('0')
    ? `88${waDigits}`
    : waDigits
    ? `880${waDigits}`
    : '';

  const supportEmail = (websiteSettings.supportEmail || '').trim();
  const officeAddress = isBn
    ? (websiteSettings.officeAddressBn || websiteSettings.officeAddress || '').trim()
    : (websiteSettings.officeAddress || websiteSettings.officeAddressBn || '').trim();
  const businessHours = isBn
    ? (helpCenterSettings.businessHoursBn || helpCenterSettings.businessHours || '').trim()
    : (helpCenterSettings.businessHours || helpCenterSettings.businessHoursBn || '').trim();

  const publishedFaqs = (helpCenterSettings.faqs || [])
    .filter(f => f.isPublished && (activeCategory === 'all' || f.category === activeCategory))
    .sort((a, b) => a.order - b.order);

  const openLiveChat = () => {
    window.dispatchEvent(new CustomEvent('jps:open-livechat'));
  };

  return (
    <div className="py-8 sm:py-12 max-w-4xl mx-auto space-y-6">
      {/* Breadcrumb & Back */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigateTo('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#111827] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('হোমপেজে ফিরে যান', 'Back to Home')}</span>
        </button>
      </div>

      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-[#e6e3dd] p-6 sm:p-8 space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#15803d]">
          {mode === 'privacy' ? (
            <ShieldCheck className="w-4 h-4" />
          ) : mode === 'terms' ? (
            <FileText className="w-4 h-4" />
          ) : mode === 'faq' ? (
            <HelpCircle className="w-4 h-4" />
          ) : (
            <PhoneCall className="w-4 h-4" />
          )}
          <span>{websiteSettings.storeName || 'JotPotShop'}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111827]">
          {isBn ? currentMeta.titleBn : currentMeta.titleEn}
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-2xl">
          {isBn ? currentMeta.descBn : currentMeta.descEn}
        </p>

        {/* Quick Navigation Strip */}
        <div className="pt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openLiveChat}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{t('লাইভ চ্যাট শুরু করুন', 'Open Live Chat')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('tracking')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-[#111827] text-xs font-semibold cursor-pointer transition-colors"
          >
            <PackageSearch className="w-3.5 h-3.5" />
            <span>{t('অর্ডার ট্র্যাক করুন', 'Track Order')}</span>
          </button>
        </div>
      </div>

      {/* Contact & Help Channels */}
      {(mode === 'contact' || mode === 'help') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {hasHotline && (
            <a
              href={`tel:${dialerPhone}`}
              className="bg-white rounded-2xl border border-[#e6e3dd] hover:border-[#111827] p-5 flex items-start gap-3.5 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#faf9f7] border border-[#e6e3dd] text-[#15803d] flex items-center justify-center shrink-0">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs text-gray-500 block">{t('সরাসরি হেল্পলাইন', 'Hotline')}</span>
                <strong className="text-sm font-bold text-[#111827] font-mono tabular-nums block mt-0.5">
                  {rawHotline}
                </strong>
              </div>
            </a>
          )}

          {hasWhatsapp && cleanWa && (
            <a
              href={`https://wa.me/${cleanWa}`}
              target="_blank"
              rel="noreferrer"
              className="bg-white rounded-2xl border border-[#e6e3dd] hover:border-[#15803d] p-5 flex items-start gap-3.5 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs text-gray-500 block">WhatsApp</span>
                <strong className="text-sm font-bold text-[#15803d] font-mono tabular-nums block mt-0.5">
                  +{cleanWa}
                </strong>
              </div>
            </a>
          )}

          {supportEmail && (
            <a
              href={`mailto:${supportEmail}`}
              className="bg-white rounded-2xl border border-[#e6e3dd] hover:border-[#111827] p-5 flex items-start gap-3.5 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs text-gray-500 block">{t('ইমেইল', 'Email')}</span>
                <strong className="text-sm font-bold text-[#111827] break-all block mt-0.5">
                  {supportEmail}
                </strong>
              </div>
            </a>
          )}

          {businessHours && (
            <div className="bg-white rounded-2xl border border-[#e6e3dd] p-5 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs text-gray-500 block">{t('সহায়তা সময়', 'Support Hours')}</span>
                <strong className="text-sm font-semibold text-[#111827] block mt-0.5">
                  {businessHours}
                </strong>
              </div>
            </div>
          )}

          {officeAddress && (
            <div className="bg-white rounded-2xl border border-[#e6e3dd] p-5 flex items-start gap-3.5 sm:col-span-2">
              <div className="w-10 h-10 rounded-xl bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs text-gray-500 block">{t('ঠিকানা', 'Address')}</span>
                <p className="text-sm font-medium text-[#111827] mt-0.5 leading-relaxed">
                  {officeAddress}
                </p>
              </div>
            </div>
          )}

          {!hasHotline && !hasWhatsapp && !supportEmail && !officeAddress && (
            <div className="sm:col-span-2 bg-white rounded-2xl border border-dashed border-[#e6e3dd] p-6 text-center text-xs text-gray-600 space-y-2">
              <p className="font-semibold text-[#111827]">
                {t(
                  'যোগাযোগের ফোন নম্বর ও ঠিকানা এখনো সেট করা হয়নি।',
                  'Contact phone and address have not been configured yet.'
                )}
              </p>
              <p>
                {t(
                  'যেকোনো সহায়তার জন্য উপরে থাকা লাইভ চ্যাট ব্যবহার করুন।',
                  'Please use Live Chat above for assistance.'
                )}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Delivery & Return Summary on Help Page */}
      {mode === 'help' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-[#e6e3dd] p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
              <Truck className="w-4 h-4 text-[#15803d]" />
              <span>{t('ডেলিভারি তথ্য', 'Delivery Information')}</span>
            </div>
            <div className="space-y-2 text-xs text-gray-700 leading-relaxed tabular-nums">
              <div className="space-y-1">
                <p className="font-semibold text-[#111827]">
                  {t('ডেলিভারি সময়', 'Delivery Time')}
                </p>
                {(() => {
                  const times = getDeliveryTimeValues(deliverySettings, language);
                  return (
                    <>
                      <p>
                        {t('চট্টগ্রাম শহরের ভিতরে:', 'Inside Chattogram:')}{' '}
                        <strong>{times.inside}</strong>
                      </p>
                      <p>
                        {t('চট্টগ্রামের বাইরে:', 'Outside Chattogram:')}{' '}
                        <strong>{times.outside}</strong>
                      </p>
                    </>
                  );
                })()}
              </div>
              <div className="space-y-1 pt-2 border-t border-[#e6e3dd]">
                <p className="font-semibold text-[#111827]">
                  {t('ডেলিভারি চার্জ', 'Delivery Charge')}
                </p>
                <p>
                  {t('চট্টগ্রামের ভিতরে:', 'Inside Chattogram:')}{' '}
                  <strong>
                    {deliverySettings.chattogramFreeDeliveryOffer
                      ? t('ফ্রি', 'Free')
                      : `৳${deliverySettings.chattogramFee}`}
                  </strong>
                </p>
                <p>
                  {t('চট্টগ্রামের বাইরে:', 'Outside Chattogram:')}{' '}
                  <strong>
                    ৳{deliverySettings.outsideChattogramFee ?? deliverySettings.outsideDhakaFee}
                  </strong>
                </p>
              </div>
              {deliverySettings.chattogramFreeDeliveryOffer && (
                <p className="text-[#15803d] font-semibold">
                  {deliverySettings.chattogramOfferTextBn ||
                    t('চট্টগ্রামে বিশেষ ফ্রি ডেলিভারি চালু আছে।', 'Free delivery is active for Chattogram.')}
                </p>
              )}
              {deliverySettings.freeDeliveryEnabled !== false &&
                Number(deliverySettings.freeDeliveryThreshold) > 0 && (
                  <p className="text-[#15803d] font-semibold tabular-nums">
                    {t(
                      `ন্যূনতম ৳${Math.round(Number(deliverySettings.freeDeliveryThreshold)).toLocaleString('en-US')} টাকার অর্ডারে সারা দেশে ফ্রি ডেলিভারি।`,
                      `Free delivery nationwide on orders of ৳${Math.round(Number(deliverySettings.freeDeliveryThreshold)).toLocaleString('en-US')}+.`
                    )}
                  </p>
                )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#e6e3dd] p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
              <RotateCcw className="w-4 h-4 text-[#15803d]" />
              <span>{t('রিটার্ন ও এক্সচেঞ্জ', 'Returns & Exchanges')}</span>
            </div>
            <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-line">
              {(isBn ? returnPolicySettings?.policyNotesBn : returnPolicySettings?.policyNotesEn) ||
                t(
                  'পণ্য গ্রহণের পর কোনো ত্রুটি বা অমিল থাকলে দ্রুত আমাদের লাইভ চ্যাট বা অর্ডার ট্র্যাকিংয়ের মাধ্যমে যোগাযোগ করুন।',
                  'If you receive a damaged or incorrect item, contact us via Live Chat or order tracking promptly.'
                )}
            </p>
          </div>
        </div>
      )}

      {/* FAQ Section */}
      {(mode === 'faq' || mode === 'help') && (
        <div className="bg-white rounded-2xl border border-[#e6e3dd] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#15803d]" />
              <span>{t('সাধারণ প্রশ্নোত্তর', 'Frequently Asked Questions')}</span>
            </h2>

            <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs font-semibold scrollbar-none">
              {(
                [
                  { key: 'all', bn: 'সব', en: 'All' },
                  { key: 'delivery', bn: 'ডেলিভারি', en: 'Delivery' },
                  { key: 'order', bn: 'অর্ডার', en: 'Order' },
                  { key: 'payment', bn: 'পেমেন্ট', en: 'Payment' },
                  { key: 'return', bn: 'রিটার্ন', en: 'Return' },
                  { key: 'general', bn: 'সাধারণ', en: 'General' },
                ] as const
              ).map(cat => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveCategory(cat.key)}
                  className={`px-3 py-1.5 rounded-lg border cursor-pointer whitespace-nowrap transition-colors ${
                    activeCategory === cat.key
                      ? 'bg-[#111827] border-[#111827] text-white'
                      : 'bg-[#faf9f7] border-[#e6e3dd] text-gray-700 hover:border-[#111827]'
                  }`}
                >
                  {isBn ? cat.bn : cat.en}
                </button>
              ))}
            </div>
          </div>

          {publishedFaqs.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[#e6e3dd] rounded-xl text-xs space-y-1.5">
              <p className="font-semibold text-[#111827]">
                {t('বর্তমানে কোনো প্রশ্নোত্তর যুক্ত করা হয়নি।', 'No published FAQs are available yet.')}
              </p>
              <p className="text-gray-500">
                {t(
                  'কোনো প্রশ্ন থাকলে লাইভ চ্যাটে লিখে আমাদের জানান।',
                  'Please send your question via Live Chat.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {publishedFaqs.map(faq => {
                const isOpen = openFaqId === faq.id;
                const qText = replaceLegacyDhakaDeliveryText(
                  isBn ? faq.questionBn : faq.question || faq.questionBn,
                  language
                );
                const aText = replaceLegacyDhakaDeliveryText(
                  isBn ? faq.answerBn : faq.answer || faq.answerBn,
                  language
                );
                return (
                  <div
                    key={faq.id}
                    className="border border-[#e6e3dd] rounded-xl overflow-hidden bg-white text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full text-left p-4 font-semibold text-[#111827] flex items-center justify-between hover:bg-[#faf9f7] cursor-pointer"
                    >
                      <span>{qText}</span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-gray-500 shrink-0 ml-2" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-gray-500 shrink-0 ml-2" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="p-4 bg-[#faf9f7] text-gray-700 border-t border-[#e6e3dd] leading-relaxed whitespace-pre-line">
                        {aText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Privacy Policy */}
      {mode === 'privacy' && (
        <div className="bg-white rounded-2xl border border-[#e6e3dd] p-6 sm:p-8 space-y-5 text-xs sm:text-sm text-gray-700 leading-[1.8]">
          <section className="space-y-1.5">
            <h2 className="font-bold text-[#111827] text-base">
              {t('১. আমরা যে তথ্য সংগ্রহ করি', '1. Information We Collect')}
            </h2>
            <p>
              {t(
                'অর্ডার প্রক্রিয়াকরণ, ডেলিভারি ও গ্রাহক সহায়তার জন্য আমরা কেবল প্রয়োজনীয় তথ্য যেমন আপনার নাম, মোবাইল নম্বর, ডেলিভারি ঠিকানা এবং ঐচ্ছিকভাবে ইমেইল ঠিকানা সংগ্রহ করি।',
                'To process orders, arrange delivery, and provide support, we collect only necessary details such as your name, mobile number, delivery address, and optional email address.'
              )}
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-bold text-[#111827] text-base">
              {t('২. তথ্যের ব্যবহার ও সুরক্ষা', '2. Use & Protection of Data')}
            </h2>
            <p>
              {t(
                'আপনার ব্যক্তিগত তথ্য নিরাপদ Firebase Authentication ও Firestore সিস্টেমে সংরক্ষিত থাকে। অর্ডার ডেলিভারির প্রয়োজনে শুধু সংশ্লিষ্ট কুরিয়ার পার্টনারের সাথে প্রয়োজনীয় ঠিকানা ও নম্বর শেয়ার করা হয়।',
                'Your account and order data are stored in Firebase Authentication and Firestore. Only essential delivery details are shared with courier partners to fulfill orders.'
              )}
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-bold text-[#111827] text-base">
              {t('৩. লাইভ চ্যাট ও গোপনীয়তা', '3. Live Chat Privacy')}
            </h2>
            <p>
              {t(
                'লাইভ চ্যাট কথোপকথন আপনার লগইন করা অ্যাকাউন্টের সাথে সীমাবদ্ধ থাকে, যাতে অন্য কোনো ক্রেতা আপনার চ্যাট বা অর্ডার তথ্য দেখতে না পারেন।',
                'Live chat threads are strictly isolated to your signed-in account so other shoppers cannot view your conversations or order details.'
              )}
            </p>
          </section>
        </div>
      )}

      {/* Terms & Conditions */}
      {mode === 'terms' && (
        <div className="bg-white rounded-2xl border border-[#e6e3dd] p-6 sm:p-8 space-y-5 text-xs sm:text-sm text-gray-700 leading-[1.8]">
          <section className="space-y-1.5">
            <h2 className="font-bold text-[#111827] text-base">
              {t('১. অর্ডার ও মূল্য নির্ধারণ', '1. Orders & Pricing')}
            </h2>
            <p>
              {t(
                'ওয়েবসাইটে প্রদর্শিত সকল পণ্যের মূল্য ও স্টক সরাসরি আমাদের ডাটাবেস থেকে যাচাইকৃত। চেকআউট করার সময় চূড়ান্ত মূল্য, ডেলিভারি চার্জ ও প্রযোজ্য কুপন ছাড় স্পষ্টভাবে দেখানো হয়।',
                'All product prices and stock counts are verified directly against our catalog database. Final totals, delivery fees, and eligible coupon discounts are displayed before checkout confirmation.'
              )}
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-bold text-[#111827] text-base">
              {t('২. ডেলিভারি ও পেমেন্ট', '2. Delivery & Payment')}
            </h2>
            <p>
              {t(
                'সকল অর্ডার শুধু ক্যাশ অন ডেলিভারি (Cash on Delivery) মাধ্যমে গ্রহণ করা হয়। পণ্য হাতে পাওয়ার পর ডেলিভারি ম্যানকে টাকা পরিশোধ করবেন।',
                'All orders are accepted via Cash on Delivery only. Pay when you receive your parcel.'
              )}
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="font-bold text-[#111827] text-base">
              {t('৩. রিটার্ন ও বাতিল নীতিমালা', '3. Returns & Cancellations')}
            </h2>
            <p>
              {t(
                'পণ্য পাঠানোর আগে অর্ডার বাতিলের জন্য দ্রুত সাপোর্ট টিমের সাথে যোগাযোগ করুন। ত্রুটিপূর্ণ বা ভুল পণ্য ডেলিভারি হলে আমাদের রিটার্ন নীতিমালা অনুযায়ী সহায়তা প্রদান করা হবে।',
                'To cancel an order before dispatch, contact our support team promptly. Damaged or incorrect items are handled under our store return policy.'
              )}
            </p>
          </section>
        </div>
      )}
    </div>
  );
};
