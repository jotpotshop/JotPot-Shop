import React from 'react';
import { useShop } from '../context/ShopContext';
import { computeDiscountInfo, toLocalizedDigits } from '../utils/localize';

export type PriceDisplaySize = 'sm' | 'md' | 'lg' | 'xl';

interface PriceDisplayProps {
  price: number;
  oldPrice?: number | null;
  discountPercent?: number | null;
  size?: PriceDisplaySize;
  showSavings?: boolean;
  showDiscountPercent?: boolean;
  savingsAlwaysVisible?: boolean;
  align?: 'left' | 'right';
  className?: string;
}

const SIZE_CLASSES: Record<
  PriceDisplaySize,
  { current: string; old: string; meta: string }
> = {
  sm: {
    current: 'text-sm font-bold',
    old: 'text-[11px]',
    meta: 'text-[11px]',
  },
  md: {
    current: 'text-[15px] sm:text-base font-bold',
    old: 'text-xs',
    meta: 'text-[11px]',
  },
  lg: {
    current: 'text-lg sm:text-xl font-bold',
    old: 'text-xs sm:text-sm',
    meta: 'text-xs',
  },
  xl: {
    current: 'text-2xl sm:text-[30px] font-bold',
    old: 'text-base sm:text-lg',
    meta: 'text-xs',
  },
};

/**
 * Single source of truth for displaying product prices across JotPotShop.
 * Always highlights the current price in bold refined brand accent (--color-price / #9f1239)
 * with tabular numerals so prices stand out clearly from regular body text.
 */
export const PriceDisplay: React.FC<PriceDisplayProps> = ({
  price,
  oldPrice,
  discountPercent,
  size = 'md',
  showSavings = false,
  showDiscountPercent = false,
  savingsAlwaysVisible = false,
  align = 'left',
  className = '',
}) => {
  const { formatPrice, t, language } = useShop();
  const discount = computeDiscountInfo(price, oldPrice, discountPercent);
  const scale = SIZE_CLASSES[size];

  return (
    <div
      className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums ${
        align === 'right' ? 'justify-end text-right' : 'justify-start text-left'
      } ${className}`}
    >
      <span className={`price-highlight leading-tight ${scale.current}`}>
        {formatPrice(discount.currentPrice)}
      </span>

      {discount.originalPrice !== null && (
        <span className={`text-gray-400 line-through font-normal leading-tight ${scale.old}`}>
          {formatPrice(discount.originalPrice)}
        </span>
      )}

      {showDiscountPercent && discount.discountPercent > 0 && (
        <span className={`font-semibold text-[#9f1239] leading-tight ${scale.meta}`}>
          −{toLocalizedDigits(discount.discountPercent, language)}%
        </span>
      )}

      {showSavings && discount.saveAmount > 0 && (
        <span
          className={`font-semibold text-[#15803d] leading-tight ${scale.meta} ${
            savingsAlwaysVisible ? 'inline' : 'hidden sm:inline'
          }`}
        >
          {t(
            `সাশ্রয় ${formatPrice(discount.saveAmount)}`,
            `Save ${formatPrice(discount.saveAmount)}`
          )}
        </span>
      )}
    </div>
  );
};
