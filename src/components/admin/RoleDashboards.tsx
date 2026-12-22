import React, { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Package,
  AlertTriangle,
  CheckCircle,
  Truck,
  Users,
  Phone,
  MessageSquare,
  ShieldCheck,
  Send,
  Settings,
  Search,
  ChevronRight,
  Tag,
  Lock,
  ArrowUpRight,
  CreditCard,
  Printer,
  Clock,
  XCircle,
  BarChart3,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { UserRole, Order, SystemModule } from '../../types';
import { computeDashboardMetrics } from '../../utils/invoice';
import { isValidCustomerPhone, sanitizePhoneForDialer } from '../../utils/cart';
import { getLocalizedProductName, toLocalizedDigits } from '../../utils/localize';
import { FirebaseConnectionDiagnosticCard } from './FirebaseConnectionDiagnosticCard';

interface RoleDashboardsProps {
  setAdminTab: (tab: any) => void;
  onCallOrder: (order: Order) => void;
  onCourierDispatch: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onViewOrder?: (order: Order) => void;
  onOpenInvoice?: (order: Order) => void;
}

interface QuickModuleMeta {
  id: string;
  systemModule: SystemModule;
  tabKey: string;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SYSTEM_MODULES: QuickModuleMeta[] = [
  {
    id: 'orders',
    systemModule: 'orders',
    tabKey: 'orders',
    titleBn: 'অর্ডার ব্যবস্থাপনা',
    titleEn: 'Order Management',
    descBn: 'অর্ডার যাচাই, কল, স্ট্যাটাস আপডেট ও ইনভয়েস প্রিন্ট।',
    descEn: 'Verify orders, log calls, update status and print invoices.',
    icon: ShoppingCart,
  },
  {
    id: 'products',
    systemModule: 'products',
    tabKey: 'products',
    titleBn: 'পণ্য তালিকা',
    titleEn: 'Products Catalog',
    descBn: 'নতুন পণ্য যোগ, মূল্য, স্টক ও ক্যাটালগ পরিবর্তন।',
    descEn: 'Add products, manage pricing, stock and catalog details.',
    icon: Package,
  },
  {
    id: 'inventory',
    systemModule: 'products',
    tabKey: 'inventory',
    titleBn: 'ইনভেন্টরি ও লো-স্টক',
    titleEn: 'Inventory & Low Stock',
    descBn: 'ন্যূনতম স্টকের নিচে নামা পণ্যের তালিকা ও স্টক নিয়ন্ত্রণ।',
    descEn: 'Monitor products below threshold and restock quickly.',
    icon: AlertTriangle,
  },
  {
    id: 'couriers',
    systemModule: 'couriers',
    tabKey: 'couriers',
    titleBn: 'কুরিয়ার ও ডিসপ্যাচ',
    titleEn: 'Couriers & Dispatch',
    descBn: 'Steadfast ও অন্যান্য কুরিয়ারে পার্সেল বুকিং ও ট্র্যাকিং।',
    descEn: 'Book parcels and track shipments with Steadfast & couriers.',
    icon: Truck,
  },
  {
    id: 'customers',
    systemModule: 'customers',
    tabKey: 'customers',
    titleBn: 'গ্রাহক তালিকা',
    titleEn: 'Customers',
    descBn: 'নিবন্ধিত ও গেস্ট গ্রাহকের যোগাযোগের তথ্য ও অর্ডার ইতিহাস।',
    descEn: 'View registered and guest customers with order history.',
    icon: Users,
  },
  {
    id: 'coupons',
    systemModule: 'coupons',
    tabKey: 'coupons',
    titleBn: 'কুপন ও ছাড়',
    titleEn: 'Coupons & Discounts',
    descBn: 'ডিসকাউন্ট কোড, মেয়াদ ও ন্যূনতম অর্ডার সীমা।',
    descEn: 'Manage promo codes, expiry dates and minimum spend rules.',
    icon: Tag,
  },
  {
    id: 'livechat',
    systemModule: 'homepage',
    tabKey: 'livechat',
    titleBn: 'লাইভ চ্যাট ইনবক্স',
    titleEn: 'Live Chat Inbox',
    descBn: 'গ্রাহকের বার্তা ও সাপোর্ট কথোপকথন পরিচালনা।',
    descEn: 'Respond to customer messages and support conversations.',
    icon: MessageSquare,
  },
  {
    id: 'reports',
    systemModule: 'reports',
    tabKey: 'reports',
    titleBn: 'বিক্রয় রিপোর্ট',
    titleEn: 'Sales Reports',
    descBn: 'ক্যাটাগরি ভিত্তিক প্রকৃত বিক্রয় ও CSV এক্সপোর্ট।',
    descEn: 'Category-wise real sales breakdown and CSV export.',
    icon: BarChart3,
  },
  {
    id: 'roles',
    systemModule: 'roles',
    tabKey: 'roles',
    titleBn: 'রোল ও টিম অ্যাক্সেস',
    titleEn: 'Roles & Team Access',
    descBn: 'স্টাফ অ্যাকাউন্ট ও অনুমতি নিয়ন্ত্রণ।',
    descEn: 'Manage staff accounts and role permissions.',
    icon: ShieldCheck,
  },
  {
    id: 'settings',
    systemModule: 'settings',
    tabKey: 'settings',
    titleBn: 'ব্যবসা ও পেমেন্ট সেটিংস',
    titleEn: 'Business & Payment Settings',
    descBn: 'দোকানের তথ্য, লোগো, ডেলিভারি ও পেমেন্ট মাধ্যম।',
    descEn: 'Store profile, logo, delivery zones and payment methods.',
    icon: Settings,
  },
];

function getRoleTitle(role: UserRole, t: (bn: string, en: string) => string): string {
  switch (role) {
    case 'SUPER_ADMIN':
      return t('সুপার এডমিন', 'Super Admin');
    case 'ADMIN':
      return t('স্টোর এডমিন', 'Store Admin');
    case 'MANAGER':
      return t('অপারেশন ম্যানেজার', 'Operations Manager');
    default:
      return t('সাপোর্ট স্টাফ', 'Support Staff');
  }
}

export const RoleDashboards: React.FC<RoleDashboardsProps> = ({
  setAdminTab,
  onCallOrder,
  onCourierDispatch,
  onEditOrder,
  onViewOrder,
  onOpenInvoice,
}) => {
  const {
    orders,
    products,
    confirmOrder,
    registeredCustomers,
    conversations,
    currentRole,
    adminUser,
    hasPermission,
    formatPrice,
    t,
    language,
  } = useShop();

  const [staffProductSearch, setStaffProductSearch] = useState('');
  const [showRestrictedModules, setShowRestrictedModules] = useState(false);

  const fmtNum = (n: number) => toLocalizedDigits(String(n), language);

  const activeOrders = useMemo(() => orders.filter(o => !o.isDeleted), [orders]);
  const pendingOrders = useMemo(() => activeOrders.filter(o => o.status === 'Pending'), [activeOrders]);
  const confirmedOrders = useMemo(() => activeOrders.filter(o => o.status === 'Confirmed'), [activeOrders]);
  const lowStockProducts = useMemo(
    () => products.filter(p => p.stock <= p.lowStockThreshold),
    [products]
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(orders, products, registeredCustomers),
    [orders, products, registeredCustomers]
  );

  const unreadChatCount = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const authorizedModules = SYSTEM_MODULES.filter(m => hasPermission(m.systemModule, 'view'));
  const restrictedModules = SYSTEM_MODULES.filter(m => !hasPermission(m.systemModule, 'view'));

  const searchedStaffProducts = useMemo(() => {
    const q = staffProductSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products
      .filter(
        p =>
          p.name.toLowerCase().includes(q) ||
          p.nameBn.includes(staffProductSearch.trim()) ||
          p.sku.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, staffProductSearch]);

  const roleTitle = getRoleTitle(currentRole, t);

  const statusTextColor = (status: Order['status']): string => {
    if (status === 'Delivered') return 'text-[#15803d]';
    if (status === 'Cancelled' || status === 'Returned') return 'text-[#b91c1c]';
    if (status === 'Pending' || status === 'On Hold') return 'text-[#b45309]';
    return 'text-[#111827]';
  };

  return (
    <div className="space-y-6">
      {/* Calm Workspace Heading & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#e6e3dd]">
        <div>
          <p className="text-xs font-medium text-[#6b7280]">
            {t(`${roleTitle} ড্যাশবোর্ড`, `${roleTitle} Dashboard`)}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight mt-0.5">
            {t('স্বাগতম,', 'Welcome,')} {adminUser?.name || t('টিম মেম্বার', 'Team Member')}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('orders', 'view') && (
            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className="min-h-[38px] bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>
                {t('অর্ডার দেখুন', 'View Orders')} ({fmtNum(metrics.newPendingCount)})
              </span>
            </button>
          )}
          {hasPermission('couriers', 'view') && (
            <button
              type="button"
              onClick={() => setAdminTab('couriers')}
              className="min-h-[38px] bg-white hover:bg-[#f6f5f2] border border-[#e6e3dd] text-[#111827] text-xs font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>
                {t('কুরিয়ার', 'Couriers')} ({fmtNum(metrics.confirmedCount)})
              </span>
            </button>
          )}
          {hasPermission('settings', 'view') && (
            <button
              type="button"
              onClick={() => setAdminTab('settings')}
              className="min-h-[38px] bg-white hover:bg-[#f6f5f2] border border-[#e6e3dd] text-[#111827] text-xs font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{t('সেটিংস', 'Settings')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Real Firebase KPI Overview Grid (Zero Fake/Estimated Metrics) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
        {hasPermission('orders', 'view') && (
          <>
            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className="text-left bg-white border border-[#e6e3dd] hover:border-[#15803d]/50 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-[#6b7280] font-medium block">{t('আজকের অর্ডার', "Today's Orders")}</span>
              <span className="text-2xl font-bold text-[#111827] block mt-1">{fmtNum(metrics.todaysOrdersCount)}</span>
              <span className="text-[11px] text-[#6b7280] block mt-1">
                {t('মোট অ্যাক্টিভ:', 'Total active:')} {fmtNum(metrics.activeOrdersCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className="text-left bg-white border border-[#e6e3dd] hover:border-[#b45309]/50 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-[#6b7280] font-medium block">{t('নতুন / Pending', 'New / Pending')}</span>
              <span className={`text-2xl font-bold block mt-1 ${metrics.newPendingCount > 0 ? 'text-[#b45309]' : 'text-[#111827]'}`}>
                {fmtNum(metrics.newPendingCount)}
              </span>
              <span className="text-[11px] text-[#6b7280] block mt-1">
                {t('কনফার্মড:', 'Confirmed:')} {fmtNum(metrics.confirmedCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className="text-left bg-white border border-[#e6e3dd] hover:border-[#15803d]/50 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-[#6b7280] font-medium block">{t('প্রসেসিং / প্যাকড', 'Processing / Packed')}</span>
              <span className="text-2xl font-bold text-[#111827] block mt-1">{fmtNum(metrics.processingPackedCount)}</span>
              <span className="text-[11px] text-[#6b7280] block mt-1">
                {t('শিপড:', 'Shipped:')} {fmtNum(metrics.shippedCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className="text-left bg-white border border-[#e6e3dd] hover:border-[#15803d]/50 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-[#6b7280] font-medium block">{t('ডেলিভার্ড', 'Delivered')}</span>
              <span className="text-2xl font-bold text-[#15803d] block mt-1">{fmtNum(metrics.deliveredCount)}</span>
              <span className="text-[11px] text-[#b91c1c] block mt-1">
                {t('বাতিল:', 'Cancelled:')} {fmtNum(metrics.cancelledCount)}
              </span>
            </button>
          </>
        )}

        {hasPermission('reports', 'view') && (
          <>
            <button
              type="button"
              onClick={() => setAdminTab('reports')}
              className="text-left bg-white border border-[#e6e3dd] hover:border-[#15803d]/50 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-[#6b7280] font-medium block">{t('আজকের বিক্রয়', "Today's Sales")}</span>
              <span className="text-xl sm:text-2xl font-bold text-[#15803d] block mt-1 truncate">
                {formatPrice(metrics.todaysSales)}
              </span>
              <span className="text-[11px] text-[#6b7280] block mt-1">{t('বাতিল অর্ডার ব্যতীত', 'Excluding cancelled')}</span>
            </button>

            <button
              type="button"
              onClick={() => setAdminTab('reports')}
              className="text-left bg-white border border-[#e6e3dd] hover:border-[#15803d]/50 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-[#6b7280] font-medium block">{t('মোট বিক্রয়', 'Total Sales')}</span>
              <span className="text-xl sm:text-2xl font-bold text-[#111827] block mt-1 truncate">
                {formatPrice(metrics.totalSales)}
              </span>
              <span className="text-[11px] text-[#6b7280] block mt-1">{t('সকল সক্রিয় অর্ডার', 'All active orders')}</span>
            </button>
          </>
        )}

        {hasPermission('customers', 'view') && (
          <button
            type="button"
            onClick={() => setAdminTab('customers')}
            className="text-left bg-white border border-[#e6e3dd] hover:border-[#15803d]/50 rounded-xl p-4 transition-colors cursor-pointer"
          >
            <span className="text-xs text-[#6b7280] font-medium block">{t('মোট গ্রাহক', 'Total Customers')}</span>
            <span className="text-2xl font-bold text-[#111827] block mt-1">{fmtNum(metrics.totalCustomersCount)}</span>
            <span className="text-[11px] text-[#6b7280] block mt-1">
              {t('নিবন্ধিত:', 'Registered:')} {fmtNum(metrics.registeredCustomersCount)} · {t('গেস্ট:', 'Guest:')} {fmtNum(metrics.guestCustomersCount)}
            </span>
          </button>
        )}

        {hasPermission('products', 'view') && (
          <button
            type="button"
            onClick={() => setAdminTab(metrics.lowStockCount > 0 ? 'inventory' : 'products')}
            className="text-left bg-white border border-[#e6e3dd] hover:border-[#15803d]/50 rounded-xl p-4 transition-colors cursor-pointer"
          >
            <span className="text-xs text-[#6b7280] font-medium block">{t('লো-স্টক পণ্য', 'Low-Stock Products')}</span>
            <span className={`text-2xl font-bold block mt-1 ${metrics.lowStockCount > 0 ? 'text-[#b91c1c]' : 'text-[#111827]'}`}>
              {fmtNum(metrics.lowStockCount)}
            </span>
            <span className="text-[11px] text-[#6b7280] block mt-1">
              {t('মোট পণ্য:', 'Products:')} {fmtNum(products.length)} · {t('স্টক শেষ:', 'Out:')} {fmtNum(metrics.outOfStockCount)}
            </span>
          </button>
        )}
      </div>

      {/* Real Payment Summary (Authorized for Reports/Finance) */}
      {hasPermission('reports', 'view') && (
        <section className="bg-white border border-[#e6e3dd] rounded-xl p-5 space-y-4 tabular-nums">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f0ede7]">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#15803d]" />
              <h3 className="text-sm font-bold text-[#111827]">{t('পেমেন্ট সারসংক্ষেপ', 'Payment Summary')}</h3>
            </div>
            <span className="text-[11px] text-[#6b7280]">{t('বাতিল অর্ডার বাদে বাস্তব হিসাব', 'Actual totals excluding cancelled')}</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 text-xs">
            <div>
              <span className="text-[#6b7280] block">{t('পরিশোধিত (Paid)', 'Paid')}</span>
              <span className="text-base font-bold text-[#15803d] block mt-0.5">
                {formatPrice(metrics.paymentSummary.paidAmount)}
              </span>
              <span className="text-[11px] text-[#6b7280]">
                {t(`${fmtNum(metrics.paymentSummary.paidCount)}টি অর্ডার`, `${metrics.paymentSummary.paidCount} orders`)}
              </span>
            </div>
            <div>
              <span className="text-[#6b7280] block">{t('বাকি / যাচাই বাকি', 'Pending / Due')}</span>
              <span className="text-base font-bold text-[#b45309] block mt-0.5">
                {formatPrice(metrics.paymentSummary.pendingAmount)}
              </span>
              <span className="text-[11px] text-[#6b7280]">
                {t(`${fmtNum(metrics.paymentSummary.pendingCount)}টি অর্ডার`, `${metrics.paymentSummary.pendingCount} orders`)}
              </span>
            </div>
            <div>
              <span className="text-[#6b7280] block">Cash on Delivery</span>
              <span className="text-base font-bold text-[#111827] block mt-0.5">
                {formatPrice(metrics.paymentSummary.codTotal)}
              </span>
            </div>
            <div>
              <span className="text-[#6b7280] block">bKash</span>
              <span className="text-base font-bold text-[#111827] block mt-0.5">
                {formatPrice(metrics.paymentSummary.bkashTotal)}
              </span>
            </div>
            <div>
              <span className="text-[#6b7280] block">Nagad</span>
              <span className="text-base font-bold text-[#111827] block mt-0.5">
                {formatPrice(metrics.paymentSummary.nagadTotal)}
              </span>
            </div>
            <div>
              <span className="text-[#6b7280] block">Rocket</span>
              <span className="text-base font-bold text-[#111827] block mt-0.5">
                {formatPrice(metrics.paymentSummary.rocketTotal)}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Role-Specific Operational Section */}
      {currentRole === 'STAFF' && (
        <div className="space-y-4">
          {/* Pending Call Queue */}
          <section className="bg-white border border-[#e6e3dd] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#e6e3dd] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">{t('কল ভেরিফিকেশন কিউ', 'Call Verification Queue')}</h3>
                <p className="text-[11px] text-[#6b7280]">
                  {t('নতুন অর্ডারে গ্রাহককে ফোন করে ঠিকানা নিশ্চিত করুন', 'Call customers to confirm new orders and addresses')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminTab('orders')}
                className="text-xs font-semibold text-[#15803d] hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>{t('সব অর্ডার', 'All Orders')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pendingOrders.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6b7280] space-y-1">
                <CheckCircle className="w-6 h-6 text-[#15803d] mx-auto" />
                <p className="font-semibold text-[#111827]">{t('কোনো পেন্ডিং অর্ডার নেই', 'No pending orders')}</p>
                <p>{t('নতুন অর্ডার আসলে এখানে প্রদর্শিত হবে।', 'New orders will appear here automatically.')}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#f0ede7]">
                {pendingOrders.slice(0, 8).map(o => {
                  const validPhone = isValidCustomerPhone(o.phone);
                  return (
                    <div
                      key={o.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#faf9f7]"
                    >
                      <div className="min-w-0 space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#111827]">#{o.id}</span>
                          <span className="font-semibold text-[#111827]">{o.customerName}</span>
                          <span className="text-[#9ca3af]">·</span>
                          <span className="price-highlight">{formatPrice(o.totalAmount)}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#6b7280] tabular-nums">
                          {validPhone ? (
                            <a href={`tel:${sanitizePhoneForDialer(o.phone)}`} className="font-mono text-[#15803d] font-medium hover:underline">
                              {o.phone}
                            </a>
                          ) : (
                            <span>{t('নম্বর নেই', 'No phone')}</span>
                          )}
                          <span>·</span>
                          <span>{[o.address?.area, o.address?.district].filter(Boolean).join(', ')}</span>
                          <span>·</span>
                          <span className="uppercase">{o.paymentMethod}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onCallOrder(o)}
                          className="bg-white hover:bg-[#f6f5f2] border border-[#e6e3dd] text-[#111827] font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{t('কল লগ', 'Call Log')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmOrder(o.id, `${adminUser?.name || 'Staff'} (Staff)`)}
                          className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>{t('কনফার্ম', 'Confirm')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Product Price & Stock Lookup */}
          <section className="bg-white border border-[#e6e3dd] rounded-xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">{t('দ্রুত পণ্য ও স্টক যাচাই', 'Quick Product & Stock Lookup')}</h3>
                <p className="text-[11px] text-[#6b7280]">{t('নাম বা SKU দিয়ে তাৎক্ষণিক দাম ও স্টক দেখুন', 'Search by product name or SKU')}</p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={staffProductSearch}
                  onChange={e => setStaffProductSearch(e.target.value)}
                  placeholder={t('পণ্যের নাম বা SKU...', 'Product name or SKU...')}
                  className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:border-[#15803d] focus:outline-none"
                />
              </div>
            </div>

            {searchedStaffProducts.length === 0 ? (
              <p className="text-xs text-[#6b7280] py-4 text-center">{t('কোনো পণ্য পাওয়া যায়নি।', 'No products found.')}</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {searchedStaffProducts.map(p => (
                  <div
                    key={p.id}
                    className="p-3 rounded-lg border border-[#e6e3dd] bg-[#faf9f7] flex items-center gap-3"
                  >
                    {p.images?.[0] ? (
                      <img
                        src={p.images[0]}
                        alt={getLocalizedProductName(p, language)}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover border border-[#e6e3dd] shrink-0 bg-white"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-white border border-[#e6e3dd] flex items-center justify-center text-[#9ca3af] shrink-0">
                        <Package className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 tabular-nums">
                      <h4 className="font-semibold text-xs text-[#111827] truncate">{getLocalizedProductName(p, language)}</h4>
                      <p className="text-[11px] text-[#6b7280] font-mono">SKU: {p.sku}</p>
                      <div className="flex items-center justify-between mt-0.5 text-[11px]">
                        <span className="price-highlight">{formatPrice(p.price)}</span>
                        <span className={p.stock <= p.lowStockThreshold ? 'text-[#b91c1c] font-semibold' : 'text-[#15803d] font-medium'}>
                          {t('স্টক:', 'Stock:')} {fmtNum(p.stock)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {currentRole === 'MANAGER' && (
        <div className="space-y-4">
          {/* Dispatch Queue */}
          <section className="bg-white border border-[#e6e3dd] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#e6e3dd] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">{t('কুরিয়ার ডিসপ্যাচ কিউ', 'Courier Dispatch Queue')}</h3>
                <p className="text-[11px] text-[#6b7280]">{t('কনফার্মড অর্ডারগুলো প্যাক করে কুরিয়ারে হস্তান্তর করুন', 'Pack confirmed orders and hand over to couriers')}</p>
              </div>
              <button
                type="button"
                onClick={() => setAdminTab('orders')}
                className="text-xs font-semibold text-[#15803d] hover:underline cursor-pointer"
              >
                {t('সব অর্ডার →', 'All Orders →')}
              </button>
            </div>
            {confirmedOrders.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6b7280]">
                {t('ডিসপ্যাচের জন্য কোনো কনফার্মড অর্ডার অপেক্ষমান নেই।', 'No confirmed orders awaiting dispatch.')}
              </div>
            ) : (
              <div className="divide-y divide-[#f0ede7]">
                {confirmedOrders.slice(0, 8).map(o => (
                  <div
                    key={o.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#faf9f7]"
                  >
                    <div className="space-y-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#111827]">#{o.id}</span>
                        <span className="font-semibold text-[#111827]">{o.customerName}</span>
                        <span className="text-[#9ca3af]">·</span>
                        <span className="text-[#374151] tabular-nums">
                          {t(`${fmtNum(o.items.length)}টি আইটেম`, `${o.items.length} items`)}
                        </span>
                        <span className="text-[#9ca3af]">·</span>
                        <span className="price-highlight">{formatPrice(o.totalAmount)}</span>
                      </div>
                      <p className="text-[11px] text-[#6b7280]">
                        {[o.address?.area, o.address?.district].filter(Boolean).join(', ')} · {t('কুরিয়ার:', 'Courier:')} {o.courier || t('অনির্ধারিত', 'Unassigned')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onCourierDispatch(o)}
                        className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t('কুরিয়ারে পাঠান', 'Dispatch')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => (onViewOrder ? onViewOrder(o) : onEditOrder(o))}
                        className="bg-white border border-[#e6e3dd] hover:bg-[#f6f5f2] text-[#111827] font-semibold text-xs px-3 py-1.5 rounded-lg cursor-pointer"
                      >
                        {t('বিস্তারিত', 'Details')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Low Stock Alerts */}
          <section className="bg-white border border-[#e6e3dd] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111827]">{t('লো-স্টক পণ্য', 'Low-Stock Products')}</h3>
              <button
                type="button"
                onClick={() => setAdminTab('inventory')}
                className="text-xs font-semibold text-[#15803d] hover:underline cursor-pointer"
              >
                {t('ইনভেন্টরি দেখুন →', 'View Inventory →')}
              </button>
            </div>
            {lowStockProducts.length === 0 ? (
              <p className="text-xs text-[#6b7280] py-3">{t('এই মুহূর্তে কোনো লো-স্টক সতর্কবার্তা নেই।', 'No low-stock alerts right now.')}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {lowStockProducts.slice(0, 6).map(p => (
                  <div
                    key={p.id}
                    className="p-3 bg-[#fef2f2]/60 border border-[#fecaca] rounded-lg flex items-center justify-between gap-2 text-xs tabular-nums"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111827] truncate">{getLocalizedProductName(p, language)}</p>
                      <p className="text-[11px] text-[#6b7280] font-mono">SKU: {p.sku}</p>
                    </div>
                    <span className="font-bold text-[#b91c1c] shrink-0">
                      {t('স্টক:', 'Stock:')} {fmtNum(p.stock)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Recent Orders Table for Admin & Super Admin */}
      {(currentRole === 'ADMIN' || currentRole === 'SUPER_ADMIN') && (
        <section className="bg-white border border-[#e6e3dd] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e6e3dd] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#111827]">{t('সাম্প্রতিক অর্ডারসমূহ', 'Recent Orders')}</h3>
              <p className="text-[11px] text-[#6b7280]">{t('সর্বশেষ ৮টি অ্যাক্টিভ অর্ডার', 'Latest 8 active orders')}</p>
            </div>
            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className="text-xs font-semibold text-[#15803d] hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              <span>{t('সব অর্ডার দেখুন', 'View All Orders')}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeOrders.length === 0 ? (
            <div className="p-10 text-center space-y-1 text-xs text-[#6b7280]">
              <Clock className="w-6 h-6 text-[#9ca3af] mx-auto" />
              <p className="font-semibold text-[#111827]">{t('এখনো কোনো অর্ডার আসেনি', 'No orders yet')}</p>
              <p>{t('নতুন অর্ডার প্লেস হলে এখানে সাথে সাথে প্রদর্শিত হবে।', 'New orders will appear here immediately.')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-[#faf9f7] text-[#6b7280] border-b border-[#e6e3dd] font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">{t('অর্ডার #', 'Order #')}</th>
                    <th className="py-2.5 px-4">{t('তারিখ', 'Date')}</th>
                    <th className="py-2.5 px-4">{t('গ্রাহক', 'Customer')}</th>
                    <th className="py-2.5 px-4">{t('মোবাইল', 'Phone')}</th>
                    <th className="py-2.5 px-4">{t('পেমেন্ট', 'Payment')}</th>
                    <th className="py-2.5 px-4 text-right">{t('মোট', 'Total')}</th>
                    <th className="py-2.5 px-4">{t('স্ট্যাটাস', 'Status')}</th>
                    <th className="py-2.5 px-4 text-right">{t('অ্যাকশন', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0ede7]">
                  {activeOrders.slice(0, 8).map(o => (
                    <tr key={o.id} className="hover:bg-[#faf9f7]">
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#111827] whitespace-nowrap">
                        #{o.id}
                      </td>
                      <td className="py-2.5 px-4 text-[#6b7280] whitespace-nowrap">{o.orderDate}</td>
                      <td className="py-2.5 px-4 font-medium text-[#111827] whitespace-nowrap">{o.customerName}</td>
                      <td className="py-2.5 px-4 font-mono text-[#374151] whitespace-nowrap">{o.phone || '—'}</td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[#374151]">
                        <span className="uppercase">{o.paymentMethod}</span>
                        <span className="mx-1 text-[#9ca3af]">·</span>
                        <span className={o.paymentStatus === 'Paid' ? 'text-[#15803d] font-medium' : 'text-[#b45309]'}>
                          {o.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span className="price-highlight">{formatPrice(o.totalAmount)}</span>
                      </td>
                      <td className={`py-2.5 px-4 font-semibold whitespace-nowrap ${statusTextColor(o.status)}`}>
                        {o.status}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => (onViewOrder ? onViewOrder(o) : onEditOrder(o))}
                            className="text-[#111827] hover:text-[#15803d] font-semibold cursor-pointer"
                          >
                            {t('বিস্তারিত', 'Details')}
                          </button>
                          {onOpenInvoice && (
                            <button
                              type="button"
                              onClick={() => onOpenInvoice(o)}
                              title={t('ইনভয়েস প্রিন্ট', 'Print Invoice')}
                              className="text-[#6b7280] hover:text-[#15803d] cursor-pointer p-1"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Super Admin Real Diagnostic Card */}
      {currentRole === 'SUPER_ADMIN' && <FirebaseConnectionDiagnosticCard />}

      {/* Clean Quick Modules Directory */}
      <section className="bg-white border border-[#e6e3dd] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f0ede7]">
          <div>
            <h3 className="text-sm font-bold text-[#111827]">{t('দ্রুত মডিউলসমূহ', 'Quick Modules')}</h3>
            <p className="text-[11px] text-[#6b7280]">
              {t(
                `আপনার ভূমিকার জন্য অনুমোদিত ${fmtNum(authorizedModules.length)}টি মডিউল`,
                `${authorizedModules.length} modules enabled for your role`
              )}
              {unreadChatCount > 0 && hasPermission('homepage', 'view')
                ? t(` · ${fmtNum(unreadChatCount)}টি অপঠিত চ্যাট`, ` · ${unreadChatCount} unread chats`)
                : ''}
            </p>
          </div>

          {restrictedModules.length > 0 && (
            <button
              type="button"
              onClick={() => setShowRestrictedModules(prev => !prev)}
              className="text-xs text-[#6b7280] hover:text-[#111827] font-medium flex items-center gap-1 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                {showRestrictedModules
                  ? t('সংরক্ষিত লুকান', 'Hide Restricted')
                  : t(`সংরক্ষিত (${fmtNum(restrictedModules.length)})`, `Restricted (${restrictedModules.length})`)}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {authorizedModules.map(mod => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setAdminTab(mod.tabKey)}
                className="text-left p-3.5 rounded-lg border border-[#e6e3dd] hover:border-[#15803d]/50 hover:bg-[#faf9f7] transition-colors flex items-start justify-between gap-3 cursor-pointer group"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] group-hover:text-[#15803d] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-[#111827] group-hover:text-[#15803d]">
                      {language === 'bn' ? mod.titleBn : mod.titleEn}
                    </p>
                    <p className="text-[11px] text-[#6b7280] leading-snug mt-0.5 line-clamp-2">
                      {language === 'bn' ? mod.descBn : mod.descEn}
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#9ca3af] group-hover:text-[#15803d] shrink-0 mt-1" />
              </button>
            );
          })}
        </div>

        {showRestrictedModules && restrictedModules.length > 0 && (
          <div className="pt-3 border-t border-[#f0ede7] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {restrictedModules.map(mod => (
              <div
                key={mod.id}
                className="px-3 py-2 rounded-lg bg-[#faf9f7] border border-[#e6e3dd] flex items-center gap-2 text-xs text-[#6b7280]"
              >
                <XCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{language === 'bn' ? mod.titleBn : mod.titleEn}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
