import React from 'react';
import { useShop } from '../context/ShopContext';

interface LanguageSwitcherProps {
  /** Kept for backward compatibility; all variants render the clean circular EN / বাং button */
  variant?: 'circle' | 'segmented' | 'compact';
  className?: string;
}

/**
 * Minimal circular bilingual toggle placed beside the Shopping Bag icon.
 * Displays the active language code ("EN" or "বাং") and switches instantly
 * between English and Bangla without altering route, cart, or login state.
 */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  className = '',
}) => {
  const { language, setLanguage } = useShop();
  const isEnglish = language === 'en';
  const nextLanguage = isEnglish ? 'bn' : 'en';

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={
        isEnglish
          ? 'Switch language to Bangla (বর্তমান ভাষা: English)'
          : 'Switch language to English (বর্তমান ভাষা: বাংলা)'
      }
      title={isEnglish ? 'বাংলায় পরিবর্তন করুন' : 'Switch to English'}
      className={`inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#e6e3dd] bg-white hover:bg-[#faf9f7] hover:border-[#9ca3af] active:scale-95 text-[#111827] font-bold transition-all duration-150 cursor-pointer shrink-0 select-none focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#15803d]/40 ${className}`}
    >
      <span
        className={`leading-none ${
          isEnglish ? 'text-[11px] tracking-[0.04em]' : 'text-[11px] tracking-tight'
        }`}
      >
        {isEnglish ? 'EN' : 'বাং'}
      </span>
    </button>
  );
};
