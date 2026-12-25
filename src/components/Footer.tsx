import React from 'react';
import { Phone, Mail, MapPin, Store } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { buildCategoryUrl, navigateTo } from '../utils/navigation';
import { isValidCustomerPhone, sanitizePhoneForDialer } from '../utils/cart';
import {
  COPYRIGHT_YEAR,
  DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN,
  DEFAULT_CHATTOGRAM_DELIVERY_DAYS_EN,
  DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN,
  DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_EN,
} from '../data/adminSettings';

export const Footer: React.FC = () => {
  const { language, t, websiteSettings, categories } = useShop();
  const [logoErr, setLogoErr] = React.useState(false);

  const hotlineRaw = (websiteSettings.hotline || '').trim();
  const hasHotline = hotlineRaw.length > 0 && isValidCustomerPhone(hotlineRaw);
  const dialerHotline = sanitizePhoneForDialer(hotlineRaw);
  const supportEmail = (websiteSettings.supportEmail || '').trim();
  const officeAddress =
    language === 'bn'
      ? (websiteSettings.officeAddressBn || websiteSettings.officeAddress || '').trim()
      : (websiteSettings.officeAddress || websiteSettings.officeAddressBn || '').trim();

  React.useEffect(() => {
    setLogoErr(false);
  }, [websiteSettings.logoUrl]);

  return (
    <footer className="bg-[#0f172a] text-white pt-12 pb-24 md:pb-12 border-t border-gray-800 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 pb-10 border-b border-gray-800">
          {/* Col 1: Brand Info & Tagline */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center space-x-3">
              {websiteSettings.logoUrl && !logoErr ? (
                <div className="h-10 max-w-[140px] flex items-center justify-center p-1 rounded-lg bg-white overflow-hidden">
                  <img
                    src={websiteSettings.logoUrl}
                    alt={websiteSettings.storeName || 'JotPotShop'}
                    referrerPolicy="no-referrer"
                    className="h-8 w-auto max-w-[125px] object-contain"
                    onError={() => setLogoErr(true)}
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-lg bg-[#15803d] flex items-center justify-center text-white">
                  <Store className="w-5 h-5" />
                </div>
              )}
              <div>
                <span className="text-xl font-extrabold tracking-[-0.03em] text-white block leading-none">
                  {(() => {
                    const name = (websiteSettings.storeName || 'JotPotShop').trim();
                    const match = name.match(/^(jotpot)(shop)(.*)$/i);
                    if (match) {
                      return (
                        <>
                          <span className="text-white">JotPot</span>
                          <span className="text-[#ef4444]">Shop</span>
                          {match[3]}
                        </>
                      );
                    }
                    return name;
                  })()}
                </span>
                <span className="text-gray-400 text-[11px] block mt-1 font-normal">
                  {websiteSettings.domain || 'jotpotshop.com'}
                </span>
              </div>
            </div>

            <p className="text-gray-300 text-xs leading-[1.7] max-w-sm">
              {language === 'bn'
                ? websiteSettings.taglineBn
                  ? `“${websiteSettings.taglineBn}” — মানসম্মত পণ্য, স্বচ্ছ মূল্য ও নির্ভরযোগ্য ডেলিভারির একটি বিশ্বস্ত বাংলাদেশি অনলাইন স্টোর।`
                  : '“যা দরকার, এক জায়গায়” — মানসম্মত পণ্য, স্বচ্ছ মূল্য ও নির্ভরযোগ্য ডেলিভারির একটি বিশ্বস্ত বাংলাদেশি অনলাইন স্টোর।'
                : websiteSettings.tagline
                ? `“${websiteSettings.tagline}” — A trusted Bangladeshi online store for curated everyday quality.`
                : '“Everything you need, in one place” — A trusted Bangladeshi online store for curated everyday quality.'}
            </p>

            <div className="space-y-2 text-gray-300 pt-1">
              {hasHotline && (
                <div className="flex items-center space-x-2.5 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>
                    {t('হেল্পলাইন:', 'Helpline:')}{' '}
                    <a
                      href={`tel:${dialerHotline}`}
                      className="font-semibold text-white hover:underline"
                    >
                      {hotlineRaw}
                    </a>
                  </span>
                </div>
              )}
              {supportEmail && (
                <div className="flex items-center space-x-2.5">
                  <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>
                    {t('ইমেইল:', 'Email:')}{' '}
                    <a
                      href={`mailto:${supportEmail}`}
                      className="text-gray-200 hover:text-white hover:underline break-all"
                    >
                      {supportEmail}
                    </a>
                  </span>
                </div>
              )}
              {officeAddress && (
                <div className="flex items-start space-x-2.5">
                  <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{officeAddress}</span>
                </div>
              )}
            </div>
          </div>

          {/* Col 2: Categories */}
          <div>
            <h4 className="font-semibold text-white text-xs tracking-wide mb-3.5">
              {t('ক্যাটাগরিসমূহ', 'Categories')}
            </h4>
            <ul className="space-y-2.5 text-gray-400">
              {categories.slice(0, 6).map(c => (
                <li key={c.id}>
                  <a
                    href={buildCategoryUrl(c.id)}
                    onClick={e => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                      e.preventDefault();
                      navigateTo(buildCategoryUrl(c.id));
                    }}
                    className="hover:text-white transition-colors cursor-pointer text-left inline-block"
                  >
                    {language === 'bn' ? c.nameBn : c.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Customer Care & Policy */}
          <div>
            <h4 className="font-semibold text-white text-xs tracking-wide mb-3.5">
              {t('গ্রাহক সহায়তা', 'Customer Service')}
            </h4>
            <ul className="space-y-2.5 text-gray-400">
              <li>
                <a
                  href="/track-order"
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    navigateTo('/track-order');
                  }}
                  className="hover:text-white transition-colors cursor-pointer inline-block"
                >
                  {t('অর্ডার ট্র্যাক করুন', 'Track Order')}
                </a>
              </li>
              <li>
                <a
                  href="/help"
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    navigateTo('/help');
                  }}
                  className="hover:text-white transition-colors cursor-pointer inline-block"
                >
                  {t('সহায়তা ও রিটার্ন নীতিমালা', 'Help & Return Policy')}
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    navigateTo('/faq');
                  }}
                  className="hover:text-white transition-colors cursor-pointer inline-block"
                >
                  {t('সচরাচর জিজ্ঞাসিত প্রশ্ন', 'FAQ')}
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    navigateTo('/contact');
                  }}
                  className="hover:text-white transition-colors cursor-pointer inline-block"
                >
                  {t('যোগাযোগ করুন', 'Contact Us')}
                </a>
              </li>
              <li>
                <a
                  href="/privacy-policy"
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    navigateTo('/privacy-policy');
                  }}
                  className="hover:text-white transition-colors cursor-pointer inline-block"
                >
                  {t('গোপনীয়তা নীতিমালা', 'Privacy Policy')}
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    navigateTo('/terms');
                  }}
                  className="hover:text-white transition-colors cursor-pointer inline-block"
                >
                  {t('ব্যবহারের শর্তাবলি', 'Terms & Conditions')}
                </a>
              </li>
              <li>
                <a
                  href="/profile"
                  onClick={e => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    navigateTo('/profile');
                  }}
                  className="hover:text-white transition-colors cursor-pointer inline-block"
                >
                  {t('আমার অ্যাকাউন্ট ও পছন্দের তালিকা', 'My Account & Wishlist')}
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Payment & Delivery */}
          <div>
            <h4 className="font-semibold text-white text-xs tracking-wide mb-3.5">
              {t('পেমেন্ট মাধ্যম', 'Payment Methods')}
            </h4>
            <p className="text-gray-400 text-xs leading-relaxed mb-3">
              {t(
                'চট্টগ্রামসহ সারা বাংলাদেশে নিরাপদ ক্যাশ অন ডেলিভারি। পণ্য হাতে পেয়ে টাকা পরিশোধ করুন।',
                'Reliable Cash on Delivery in Chattogram and across Bangladesh. Pay when your parcel arrives.'
              )}
            </p>
            <p className="text-gray-300 text-[11px] leading-relaxed mb-3.5 tabular-nums">
              {t(
                `চট্টগ্রাম শহরের ভিতরে: ${DEFAULT_CHATTOGRAM_DELIVERY_DAYS_BN} · চট্টগ্রামের বাইরে: ${DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_BN}`,
                `Inside Chattogram: ${DEFAULT_CHATTOGRAM_DELIVERY_DAYS_EN} · Outside Chattogram: ${DEFAULT_OUTSIDE_CHATTOGRAM_DELIVERY_DAYS_EN}`
              )}
            </p>

            <div className="flex flex-wrap gap-2">
              <span className="bg-white/5 text-gray-200 border border-white/15 px-2.5 py-1 rounded-md font-medium text-[11px]">
                {t('ক্যাশ অন ডেলিভারি (COD)', 'Cash on Delivery (COD)')}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom row */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-gray-400 text-[11px] gap-2 tabular-nums">
          <p>© {COPYRIGHT_YEAR} {websiteSettings.storeName || 'JotPotShop'} ({websiteSettings.domain || 'jotpotshop.com'}). {t('সর্বস্বত্ব সংরক্ষিত।', 'All Rights Reserved.')}</p>
          <p className="text-gray-500">
            {t('চট্টগ্রাম, বাংলাদেশ · বিশ্বস্ত অনলাইন শপিং প্ল্যাটফর্ম', 'Chattogram, Bangladesh · Trusted Online Storefront')}
          </p>
        </div>
      </div>
    </footer>
  );
};
