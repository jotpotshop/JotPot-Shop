import { Product, Category, BundleOffer, Coupon, Order, SavedAddress, UserNotification } from '../types';

export const CATEGORIES: Category[] = [
  {
    id: 'men-fashion',
    name: 'Men Fashion',
    nameBn: 'ছেলেদের ফ্যাশন',
    icon: '/assets/aistudio/01_mens_16592f29.png',
    subcategories: ['Shirts', 'T-Shirts', 'Panjabi', 'Pants', 'Polo'],
    subcategoriesBn: ['শার্ট', 'টি-শার্ট', 'পাঞ্জাবি', 'প্যান্ট', 'পোলো'],
    bannerImage: '/assets/aistudio/01_mens_16592f29.png',
  },
  {
    id: 'women-fashion',
    name: 'Women Fashion',
    nameBn: 'মেয়েদের ফ্যাশন',
    icon: '/assets/aistudio/02_womens_391d7b6b.png',
    subcategories: ['Sarees', 'Salwar Kameez', 'Kurtis', 'Tops', 'Hijabs'],
    subcategoriesBn: ['শাড়ি', 'সালোয়ার কামিজ', 'কুর্তি', 'টপস', 'হিজাব'],
    bannerImage: '/assets/aistudio/02_womens_391d7b6b.png',
  },
  {
    id: 'gadgets',
    name: 'Gadgets',
    nameBn: 'গ্যাজেট ও ডিভাইস',
    icon: '/assets/aistudio/03_gadgets_9786b907.png',
    subcategories: ['Smartwatches', 'Earbuds', 'Power Banks', 'Chargers', 'Speakers'],
    subcategoriesBn: ['স্মার্টওয়াচ', 'ইয়ারবাডস', 'পাওয়ার ব্যাংক', 'চার্জার', 'স্পিকার'],
    bannerImage: '/assets/aistudio/03_gadgets_9786b907.png',
  },
  {
    id: 'jewelry',
    name: 'Jewelry',
    nameBn: 'জুয়েলারি ও গয়না',
    icon: '/assets/aistudio/04_jewellery_4b99eb5f.png',
    subcategories: ['Necklaces', 'Earrings', 'Bangles', 'Rings', 'Anklets'],
    subcategoriesBn: ['গলার হার', 'কানের দুল', 'বালা ও চুড়ি', 'আংটি', 'নূপুর'],
    bannerImage: '/assets/aistudio/04_jewellery_4b99eb5f.png',
  },
  {
    id: 'shoes',
    name: 'Shoes',
    nameBn: 'জুতো ও ফুটওয়্যার',
    icon: '/assets/aistudio/05_shoes_d6248519.png',
    subcategories: ['Sneakers', 'Loafers', 'Formal Shoes', 'Sandals', 'Heels'],
    subcategoriesBn: ['স্নিকার্স', 'লোফার', 'ফর্মাল জুতো', 'স্যান্ডেল', 'হিল'],
    bannerImage: '/assets/aistudio/05_shoes_d6248519.png',
  },
  {
    id: 'bags',
    name: 'Bags',
    nameBn: 'ব্যাগ ও লাগেজ',
    icon: '/assets/aistudio/06_bags_74559288.png',
    subcategories: ['Backpacks', 'Handbags', 'Wallets', 'Crossbody', 'Travel Bags'],
    subcategoriesBn: ['ব্যাকপ্যাক', 'হ্যান্ডব্যাগ', 'ওয়ালেট', 'ক্রসবডি', 'ট্রাভেল ব্যাগ'],
    bannerImage: '/assets/aistudio/06_bags_74559288.png',
  },
  {
    id: 'accessories',
    name: 'Accessories',
    nameBn: 'ফ্যাশন এক্সেসরিজ',
    icon: '/assets/aistudio/07_fashion_a949c011.png',
    subcategories: ['Sunglasses', 'Belts', 'Watches', 'Caps', 'Bracelets'],
    subcategoriesBn: ['সানগ্লাস', 'বেল্ট', 'ঘড়ি', 'ক্যাপ', 'ব্রেসলেট'],
    bannerImage: '/assets/aistudio/07_fashion_a949c011.png',
  },
  {
    id: 'gift-items',
    name: 'Gift Items',
    nameBn: 'উপহার সামগ্রী',
    icon: '/assets/aistudio/08_gifts_115ba772.png',
    subcategories: ['Combos', 'Perfume Sets', 'Couple Gifts', 'Custom Keepsakes'],
    subcategoriesBn: ['কম্বো গিফট', 'পারফিউম সেট', 'কাপল গিফট', 'কাস্টম স্মারক'],
    bannerImage: '/assets/aistudio/08_gifts_115ba772.png',
  },
  {
    id: 'home-lifestyle',
    name: 'Home & Lifestyle',
    nameBn: 'হোম ও লাইফস্টাইল',
    icon: '/assets/aistudio/09_home_2410eca8.png',
    subcategories: ['Bedding', 'Lighting', 'Organizers', 'Kitchen Decor', 'Cushions'],
    subcategoriesBn: ['বেডিং', 'লাইটিং', 'অর্গানাইজার', 'কিচেন ডেকর', 'কুশন'],
    bannerImage: '/assets/aistudio/09_home_2410eca8.png',
  },
  {
    id: 'deals-offers',
    name: 'Deals & Offers',
    nameBn: 'অফার ও ধামাকা ডিল',
    icon: '/assets/aistudio/10_offers_fb720d7c.png',
    subcategories: ['Flash Sale', 'Under 999', 'Buy 1 Get 1', 'Clearance'],
    subcategoriesBn: ['ফ্ল্যাশ সেল', '৯৯৯ এর নিচে', 'একটি কিনলে একটি ফ্রি', 'ক্লিয়ারেন্স'],
    bannerImage: '/assets/aistudio/10_offers_fb720d7c.png',
  },
];

// Real products, bundles, coupons, orders, addresses, and notifications live exclusively in Firestore.
export const INITIAL_PRODUCTS: Product[] = [];
export const INITIAL_BUNDLES: BundleOffer[] = [];
export const INITIAL_COUPONS: Coupon[] = [];
export const INITIAL_SAVED_ADDRESSES: SavedAddress[] = [];
export const INITIAL_ORDERS: Order[] = [];
export const INITIAL_NOTIFICATIONS: UserNotification[] = [];

export const BD_DISTRICTS = [
  'Dhaka (ঢাকা)',
  'Chattogram (চট্টগ্রাম)',
  'Sylhet (সিলেট)',
  'Rajshahi (রাজশাহী)',
  'Khulna (খুলনা)',
  'Barishal (বরিশাল)',
  'Rangpur (রংপুর)',
  'Mymensingh (ময়মনসিংহ)',
  'Cumilla (কুমিল্লা)',
  'Gazipur (গাজীপুর)',
  'Narayanganj (নারায়ণগঞ্জ)',
  'Bogura (বগুড়া)',
  'Kushtia (কুষ্টিয়া)',
  "Cox's Bazar (কক্সবাজার)",
  'Tangail (টাঙ্গাইল)',
  'Faridpur (ফরিদপুর)',
  'Jessore (যশোর)',
  'Pabna (পাবনা)',
  'Dinajpur (দিনাজপুর)',
  'Noakhali (নোয়াখালী)',
];
