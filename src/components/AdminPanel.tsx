import React, { useState, useEffect } from 'react';
import {
  Package,
  ShoppingCart,
  Users,
  AlertTriangle,
  TrendingUp,
  Plus,
  Trash2,
  Edit,
  CheckCircle,
  Clock,
  Printer,
  DollarSign,
  Download,
  Settings,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Layers,
  Sparkles,
  ArrowLeft,
  X,
  Phone,
  PhoneCall,
  MessageCircle,
  MessageSquare,
  Truck,
  Send,
  FileText,
  Search,
  Filter,
  Eye,
  EyeOff,
  PauseCircle,
  XCircle,
  ExternalLink,
  ChevronDown,
  RefreshCw,
  Bell,
  Volume2,
  Tag,
  Upload,
  Bot,
  Target,
  Sliders,
  HelpCircle,
  AlertCircle,
  Menu,
  PhoneOff,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Product, Order, OrderStatus, CourierPartner, UserRole, NeedTag } from '../types';
import { OCCASIONS_LIST, detectProductOccasions } from '../data/occasionsData';
import { RolePermissionManager } from './admin/RolePermissionManager';
import { BusinessSettingsManager } from './admin/BusinessSettingsManager';
import { CategoryManager } from './admin/CategoryManager';
import { BundleManager } from './admin/BundleManager';
import { OccasionsManager } from './admin/OccasionsManager';
import { OrderCallModal } from './admin/OrderCallModal';
import { OrderEditModal } from './admin/OrderEditModal';
import { OrderDetailsModal } from './admin/OrderDetailsModal';
import { OrderArchivePanel } from './admin/OrderArchivePanel';
import { CouponManager } from './admin/CouponManager';
import { CourierDispatchModal } from './admin/CourierDispatchModal';
import { CourierManager } from './admin/CourierManager';
import { ShippingLabelModal } from './admin/ShippingLabelModal';
import { OmnichannelChatManager } from './admin/OmnichannelChatManager';
import { HelpCenterManager } from './admin/HelpCenterManager';
import { TrustSectionManager } from './admin/TrustSectionManager';
import { RoleDashboards } from './admin/RoleDashboards';
import { buildWhatsAppUrl, isValidCustomerPhone, sanitizePhoneForDialer } from '../utils/cart';
import { parseOrderDateToIso } from '../utils/invoice';
import { getLocalizedProductName, toLocalizedDigits } from '../utils/localize';
import { LanguageSwitcher } from './LanguageSwitcher';
import {
  ProductAddModal,
  ProductEditModal,
  ProductDeleteModal,
  BulkProductEditModal,
  BulkProductDeleteModal,
} from './admin/ProductModals';

const AccessRestrictedCard: React.FC<{
  role: UserRole;
  requiredRole: string;
  moduleName: string;
  onGoBack: () => void;
  t: (bn: string, en: string) => string;
}> = ({ role, requiredRole, moduleName, onGoBack, t }) => (
  <div className="bg-white rounded-xl p-8 sm:p-10 border border-[#fecaca] text-center space-y-4 max-w-lg mx-auto my-12">
    <div className="w-12 h-12 rounded-xl bg-[#fef2f2] text-[#b91c1c] flex items-center justify-center mx-auto border border-[#fecaca]">
      <Lock className="w-6 h-6" />
    </div>
    <div className="space-y-1.5">
      <h3 className="text-base font-bold text-[#111827]">
        {t('এক্সেস সংরক্ষিত (Access Restricted)', 'Access Restricted')}
      </h3>
      <p className="text-xs text-[#4b5563] leading-relaxed">
        {t(
          `"${moduleName}" মডিউলে প্রবেশের অনুমতি আপনার বর্তমান রোলে (${role}) নেই। এটি শুধুমাত্র ${requiredRole}-এর জন্য সংরক্ষিত।`,
          `Your current role (${role}) does not have access to "${moduleName}". This module is restricted to ${requiredRole}.`
        )}
      </p>
    </div>
    <button
      onClick={onGoBack}
      className="bg-[#111827] hover:bg-black text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-colors"
    >
      {t('ড্যাশবোর্ডে ফিরে যান', 'Back to Dashboard')}
    </button>
  </div>
);

export const ROLE_PERMITTED_TABS: Record<UserRole, string[]> = {
  SUPER_ADMIN: [
    'dashboard',
    'orders',
    'livechat',
    'couriers',
    'products',
    'inventory',
    'categories',
    'bundles',
    'occasions',
    'customers',
    'coupons',
    'delivery',
    'reports',
    'helpcenter',
    'trustsection',
    'roles',
    'settings',
  ],
  ADMIN: [
    'dashboard',
    'orders',
    'livechat',
    'couriers',
    'products',
    'inventory',
    'categories',
    'bundles',
    'occasions',
    'customers',
    'coupons',
    'delivery',
    'reports',
    'helpcenter',
    'trustsection',
    'settings',
  ],
  MANAGER: [
    'dashboard',
    'orders',
    'livechat',
    'couriers',
    'inventory',
    'products',
    'categories',
  ],
  STAFF: [
    'dashboard',
    'orders',
    'livechat',
    'products',
  ],
};

export const AdminPanel: React.FC = () => {
  const {
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    bulkDeleteProducts,
    bulkUpdateProducts,
    orders,
    confirmOrder,
    cancelOrder,
    holdOrder,
    updateOrderStatus,
    updateCourierStatus,
    softDeleteOrders,
    setSelectedOrderForInvoice,
    setActiveModal,
    setOrderForCall,
    setOrderForEdit,
    setOrderForCourier,
    setOrderForShippingLabel,
    setIsAdminView,
    currentRole,
    setCurrentRole,
    hasPermission,
    websiteSettings,
    deliverySettings,
    courierConfigs,
    hasNewOrderAlert,
    dismissNewOrderAlert,
    conversations,
    registeredCustomers,
    updateCustomerStatus,
    adminUser,
    t,
    formatPrice,
    language,
  } = useShop();

  const unreadChatCount = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const [adminTab, setAdminTab] = useState<
    | 'dashboard'
    | 'orders'
    | 'products'
    | 'inventory'
    | 'categories'
    | 'bundles'
    | 'occasions'
    | 'couriers'
    | 'customers'
    | 'coupons'
    | 'delivery'
    | 'livechat'
    | 'roles'
    | 'settings'
    | 'reports'
    | 'helpcenter'
    | 'trustsection'
  >('dashboard'); // Defaults to role-specific dashboard

  // Strict RBAC Tab Access Enforcement: Prevent unauthorized role from accessing hidden tabs
  useEffect(() => {
    const permitted = ROLE_PERMITTED_TABS[currentRole] || ['dashboard'];
    if (!permitted.includes(adminTab)) {
      setAdminTab('dashboard');
    }
  }, [currentRole, adminTab]);

  // Mobile Sidebar Drawer & Order Action Confirm Dialog & Customer Details State
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [confirmOrderAction, setConfirmOrderAction] = useState<{
    order: Order;
    type: 'confirm' | 'hold' | 'cancel';
  } | null>(null);
  const [confirmActionReason, setConfirmActionReason] = useState('');
  const [confirmActionBusy, setConfirmActionBusy] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string | null>(null);
  const [customerNotesMap, setCustomerNotesMap] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('jps_admin_customer_notes_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [customerNoteDraft, setCustomerNoteDraft] = useState('');

  // Order Filters & Super Admin Archive / Bulk Soft-Delete
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<string>('all');
  const [orderCourierFilter, setOrderCourierFilter] = useState<string>('all');
  const [orderDateFrom, setOrderDateFrom] = useState<string>('');
  const [orderDateTo, setOrderDateTo] = useState<string>('');
  const [orderSearchQuery, setOrderSearchQuery] = useState<string>('');
  const [orderViewMode, setOrderViewMode] = useState<'active' | 'archive'>('active');
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [showBulkDeleteOrdersModal, setShowBulkDeleteOrdersModal] = useState(false);
  const [bulkDeleteReason, setBulkDeleteReason] = useState('');
  const [bulkDeleteConfirmCheck, setBulkDeleteConfirmCheck] = useState(false);
  const [bulkDeletingOrders, setBulkDeletingOrders] = useState(false);

  // Product Filters
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [productSearchQuery, setProductSearchQuery] = useState<string>('');

  // Add Product Modal State
  const [showAddProductModal, setShowAddProductModal] = useState(false);

  // Add Category Modal State
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatNameBn, setNewCatNameBn] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🛍️');
  const [newCatSubcategories, setNewCatSubcategories] = useState('T-Shirts, Jeans, Watches');

  // Edit & Delete Product Modals State
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [adminToast, setAdminToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Auto-dismiss toast
  useEffect(() => {
    if (adminToast) {
      const timer = setTimeout(() => setAdminToast(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [adminToast]);

  const handleCreateProductAsync = async (created: Product): Promise<{ success: boolean; error?: string }> => {
    const res = await addProduct(created);
    if (res.success) {
      setAdminToast({
        message: `"${created.nameBn || created.name}" পণ্যটি সফলভাবে Firebase-এ সংরক্ষিত ও স্টোরে লাইভ করা হয়েছে!`,
        type: 'success',
      });
      return { success: true };
    } else {
      setAdminToast({
        message: `পণ্য সংরক্ষণ ব্যর্থ: ${res.error || 'Firebase-এ সেভ করা সম্ভব হয়নি'}`,
        type: 'error',
      });
      return { success: false, error: res.error };
    }
  };

  const handleSaveProductEdit = async (updated: Product) => {
    const res = await updateProduct(updated);
    if (res.success) {
      setProductToEdit(null);
      setAdminToast({ message: `"${updated.nameBn || updated.name}" পণ্যটি সফলভাবে আপডেট করা হয়েছে!`, type: 'success' });
      return true;
    } else {
      setAdminToast({ message: `আপডেট ব্যর্থ: ${res.error || 'Firebase-এ আপডেট করা সম্ভব হয়নি'}`, type: 'error' });
      return false;
    }
  };

  const handleConfirmProductDelete = async (productId: string) => {
    const target = products.find(p => p.id === productId);
    const res = await deleteProduct(productId);
    if (res.success) {
      setProductToDelete(null);
      setAdminToast({ message: `"${target?.nameBn || target?.name || 'পণ্য'}" সফলভাবে মুছে ফেলা হয়েছে!`, type: 'success' });
    } else {
      setAdminToast({ message: `মুছে ফেলা ব্যর্থ: ${res.error || 'Firebase ত্রুটি'}`, type: 'error' });
    }
  };

  // Bulk Product Selection & Actions State
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showBulkEditModal, setShowBulkEditModal] = useState(false);

  const handleToggleSelectProduct = (productId: string) => {
    setSelectedProductIds(prev =>
      prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId]
    );
  };

  const handleClearSelection = () => {
    setSelectedProductIds([]);
  };

  const handleBulkDeleteConfirm = async (productIds: string[]) => {
    const res = await bulkDeleteProducts(productIds);
    if (res.success) {
      setSelectedProductIds([]);
      setShowBulkDeleteModal(false);
      setAdminToast({
        message: `নির্বাচিত ${productIds.length}টি পণ্য সফলভাবে Firebase থেকে মুছে ফেলা হয়েছে!`,
        type: 'success',
      });
    } else {
      setAdminToast({
        message: `বাল্ক ডিলিট ব্যর্থ: ${res.error || 'Firebase-এ মুছে ফেলা যায়নি'}`,
        type: 'error',
      });
    }
  };

  const handleBulkEditSave = async (
    productIds: string[],
    updates: Partial<Product>,
    perProductUpdates?: Record<string, Partial<Product>>
  ): Promise<{ success: boolean; error?: string }> => {
    const res = await bulkUpdateProducts(productIds, updates, perProductUpdates);
    if (res.success) {
      setSelectedProductIds([]);
      setShowBulkEditModal(false);
      setAdminToast({
        message: `নির্বাচিত ${productIds.length}টি পণ্যের তথ্য সফলভাবে Firebase-এ আপডেট করা হয়েছে!`,
        type: 'success',
      });
    } else {
      setAdminToast({
        message: `বাল্ক আপডেট ব্যর্থ: ${res.error || 'Firebase-এ সেভ করা যায়নি'}`,
        type: 'error',
      });
    }
    return res;
  };

  const handleRoleSwitch = (newRole: UserRole) => {
    setCurrentRole(newRole);
    const permitted = ROLE_PERMITTED_TABS[newRole] || ['dashboard'];
    if (!permitted.includes(adminTab)) {
      setAdminTab('dashboard');
    }
  };

  // Exclude soft-deleted (archived) orders from active KPIs, lists, and sales reports
  const isSuperAdminRole = (adminUser?.role || currentRole) === 'SUPER_ADMIN';
  const activeOrders = orders.filter(o => !o.isDeleted);
  const archivedOrdersCount = orders.filter(o => o.isDeleted === true).length;

  // Calculated Live Stats (active non-deleted orders only)
  const totalSales = activeOrders.filter(o => o.status !== 'Cancelled').reduce((sum, o) => sum + o.totalAmount, 0);
  const pendingOrdersCount = activeOrders.filter(o => o.status === 'Pending').length;
  const confirmedOrdersCount = activeOrders.filter(o => o.status === 'Confirmed').length;
  const processingOrdersCount = activeOrders.filter(o => o.status === 'Processing').length;
  const readyOrdersCount = activeOrders.filter(o => o.status === 'Packed').length;
  const shippedOrdersCount = activeOrders.filter(o => o.status === 'Shipped' || o.status === 'Out for Delivery').length;
  const deliveredOrdersCount = activeOrders.filter(o => o.status === 'Delivered').length;
  const cancelledOrdersCount = activeOrders.filter(o => o.status === 'Cancelled').length;
  const holdOrdersCount = activeOrders.filter(o => o.status === 'On Hold').length;
  const lowStockProducts = products.filter(p => p.stock <= p.lowStockThreshold);

  // Filter Active Orders
  const filteredOrders = activeOrders.filter(order => {
    if (orderStatusFilter !== 'all') {
      if (orderStatusFilter === 'pending' && order.status !== 'Pending') return false;
      if (orderStatusFilter === 'confirmed' && order.status !== 'Confirmed') return false;
      if (orderStatusFilter === 'processing' && order.status !== 'Processing') return false;
      if (orderStatusFilter === 'ready' && order.status !== 'Packed') return false;
      if (orderStatusFilter === 'shipped' && order.status !== 'Shipped' && order.status !== 'Out for Delivery') return false;
      if (orderStatusFilter === 'delivered' && order.status !== 'Delivered') return false;
      if (orderStatusFilter === 'hold' && order.status !== 'On Hold') return false;
      if (orderStatusFilter === 'cancelled' && order.status !== 'Cancelled') return false;
    }
    if (orderPaymentFilter !== 'all' && order.paymentStatus !== orderPaymentFilter) return false;
    if (orderCourierFilter !== 'all') {
      const cStatus = order.courierInfo?.courierStatus || 'Unassigned';
      if (cStatus !== orderCourierFilter) return false;
    }
    if (orderDateFrom || orderDateTo) {
      const orderIso = parseOrderDateToIso(order.orderDate);
      if (orderIso) {
        if (orderDateFrom && orderIso < orderDateFrom) return false;
        if (orderDateTo && orderIso > orderDateTo) return false;
      } else {
        return false;
      }
    }
    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.trim().toLowerCase();
      const matchesId = order.id.toLowerCase().includes(q);
      const matchesCustomer = (order.customerName || '').toLowerCase().includes(q);
      const matchesPhone =
        (order.phone || '').includes(q) || Boolean(order.alternativePhone && order.alternativePhone.includes(q));
      const matchesDistrict = (order.address?.district || '').toLowerCase().includes(q);
      const matchesTracking = (order.trackingNumber || '').toLowerCase().includes(q);
      return matchesId || matchesCustomer || matchesPhone || matchesDistrict || matchesTracking;
    }
    return true;
  });

  const handleSelectAdminTab = (tab: typeof adminTab) => {
    setAdminTab(tab);
    setIsMobileMenuOpen(false);
  };

  const handleExecuteOrderAction = async () => {
    if (!confirmOrderAction) return;
    setConfirmActionBusy(true);
    try {
      const { order, type } = confirmOrderAction;
      const actor = adminUser?.name || currentRole;
      if (type === 'confirm') {
        await confirmOrder(order.id, actor);
        setAdminToast({ message: `অর্ডার #${order.id} কনফার্ম করা হয়েছে।`, type: 'success' });
      } else if (type === 'hold') {
        await holdOrder(order.id, confirmActionReason.trim() || `${actor} হোল্ডে রেখেছেন`);
        setAdminToast({ message: `অর্ডার #${order.id} হোল্ডে রাখা হয়েছে।`, type: 'info' });
      } else {
        await cancelOrder(order.id, confirmActionReason.trim() || `${actor} বাতিল করেছেন`);
        setAdminToast({ message: `অর্ডার #${order.id} বাতিল করা হয়েছে।`, type: 'info' });
      }
      setConfirmOrderAction(null);
      setConfirmActionReason('');
    } finally {
      setConfirmActionBusy(false);
    }
  };

  const handleSaveCustomerNote = (customerKey: string) => {
    const next = { ...customerNotesMap, [customerKey]: customerNoteDraft.trim() };
    setCustomerNotesMap(next);
    try {
      localStorage.setItem('jps_admin_customer_notes_v1', JSON.stringify(next));
      setAdminToast({ message: 'গ্রাহকের অভ্যন্তরীণ নোট সংরক্ষণ করা হয়েছে।', type: 'success' });
    } catch {
      setAdminToast({ message: 'ব্রাউজার স্টোরেজে নোট সংরক্ষণ করা যায়নি।', type: 'error' });
    }
  };

  const handleToggleSelectOrder = (id: string) => {
    setSelectedOrderIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleBulkSoftDeleteConfirm = async () => {
    if (selectedOrderIds.length === 0 || !bulkDeleteConfirmCheck) return;
    setBulkDeletingOrders(true);
    try {
      const res = await softDeleteOrders(selectedOrderIds, bulkDeleteReason);
      if (res.success) {
        setSelectedOrderIds([]);
        setBulkDeleteReason('');
        setBulkDeleteConfirmCheck(false);
        setShowBulkDeleteOrdersModal(false);
      } else {
        setAdminToast({ message: res.error || 'বাল্ক আর্কাইভ ব্যর্থ হয়েছে।', type: 'error' });
      }
    } finally {
      setBulkDeletingOrders(false);
    }
  };

  // Filter Products
  const filteredProducts = products.filter(prod => {
    if (productCategoryFilter !== 'all' && prod.category !== productCategoryFilter) return false;
    if (productSearchQuery.trim()) {
      const q = productSearchQuery.toLowerCase();
      return (
        prod.name.toLowerCase().includes(q) ||
        prod.nameBn.includes(q) ||
        prod.sku.toLowerCase().includes(q) ||
        prod.subcategory.toLowerCase().includes(q)
      );
    }
    return true;
  });


  const handleExportCSV = () => {
    const headers = ['Order ID,Customer Name,Phone,Alt Phone,District,Address,Amount,Payment,Payment Status,Status,Courier,Tracking Code,Date\n'];
    const rows = activeOrders.map(
      o =>
        `"${o.id}","${o.customerName}","${o.phone}","${o.alternativePhone || ''}","${o.address.district}","${o.address.fullAddress.replace(/"/g, '""')}",${o.totalAmount},"${o.paymentMethod}","${o.paymentStatus}","${o.status}","${o.courier}","${o.trackingNumber}","${o.orderDate}"\n`
    );
    const blob = new Blob([...headers, ...rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `JotPotShop-Orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const openWhatsAppCustomer = (order: Order) => {
    const url = buildWhatsAppUrl(
      order.phone,
      `আসসালামু আলাইকুম ${order.customerName}! JotPotShop থেকে আপনার অর্ডার #${order.id} (মোট মূল্য: ৳${order.totalAmount}) সংক্রান্ত তথ্যের জন্য যোগাযোগ করা হয়েছে।`
    );
    if (!url) {
      setAdminToast({ message: 'গ্রাহকের সঠিক ফোন নম্বর না থাকায় WhatsApp খোলা যায়নি।', type: 'error' });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const fmtNum = (n: number) => toLocalizedDigits(String(n), language);

  const roleLabel =
    currentRole === 'SUPER_ADMIN'
      ? t('সুপার এডমিন', 'Super Admin')
      : currentRole === 'ADMIN'
      ? t('স্টোর এডমিন', 'Store Admin')
      : currentRole === 'MANAGER'
      ? t('অপারেশন ম্যানেজার', 'Operations Manager')
      : t('সাপোর্ট স্টাফ', 'Support Staff');

  const sidebarNavItems: {
    key: typeof adminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: 'warn' | 'err';
  }[] = [
    { key: 'dashboard', label: t('ড্যাশবোর্ড', 'Dashboard'), icon: TrendingUp },
    { key: 'orders', label: t('অর্ডার সমূহ', 'Orders'), icon: ShoppingCart, badge: pendingOrdersCount, badgeTone: 'warn' },
    { key: 'products', label: t('পণ্য তালিকা', 'Products'), icon: Package, badge: products.length },
    { key: 'inventory', label: t('ইনভেন্টরি', 'Inventory'), icon: AlertTriangle, badge: lowStockProducts.length, badgeTone: 'err' },
    { key: 'categories', label: t('ক্যাটাগরি', 'Categories'), icon: Layers },
    { key: 'bundles', label: t('কম্বো বান্ডেল', 'Combo Bundles'), icon: Sparkles },
    { key: 'occasions', label: t('উপলক্ষ কালেকশন', 'Occasions'), icon: Target },
    { key: 'customers', label: t('গ্রাহক তালিকা', 'Customers'), icon: Users },
    { key: 'coupons', label: t('কুপন কোড', 'Coupons'), icon: Tag },
    { key: 'delivery', label: t('ডেলিভারি চার্জ', 'Delivery Charges'), icon: Truck },
    { key: 'couriers', label: t('কুরিয়ার সার্ভিস', 'Couriers'), icon: Send },
    { key: 'livechat', label: t('লাইভ চ্যাট', 'Live Chat'), icon: MessageSquare, badge: unreadChatCount, badgeTone: 'warn' },
    { key: 'helpcenter', label: t('হেল্প সেন্টার', 'Help Center'), icon: HelpCircle },
    { key: 'trustsection', label: t('ট্রাস্ট সেকশন', 'Trust Section'), icon: ShieldCheck },
    { key: 'reports', label: t('রিপোর্ট ও বিক্রয়', 'Reports & Sales'), icon: FileText },
    { key: 'roles', label: t('রোল ও টিম', 'Roles & Team'), icon: Shield },
    { key: 'settings', label: t('সেটিংস', 'Settings'), icon: Settings },
  ];

  const permittedSidebarItems = sidebarNavItems.filter(item =>
    ROLE_PERMITTED_TABS[currentRole].includes(item.key)
  );

  const renderSidebarNav = () => (
    <nav className="space-y-0.5 text-xs font-medium text-[#374151]">
      {permittedSidebarItems.map(item => {
        const Icon = item.icon;
        const isActive = adminTab === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => handleSelectAdminTab(item.key)}
            className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors cursor-pointer ${
              isActive
                ? 'bg-[#15803d] text-white font-semibold'
                : 'hover:bg-[#f6f5f2] hover:text-[#111827]'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span
                className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                  isActive
                    ? 'text-white/90'
                    : item.badgeTone === 'err'
                    ? 'text-[#b91c1c]'
                    : item.badgeTone === 'warn'
                    ? 'text-[#b45309]'
                    : 'text-[#6b7280]'
                }`}
              >
                {fmtNum(item.badge)}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  const openOrderInvoice = (order: Order) => {
    setSelectedOrderForInvoice(order);
    setActiveModal('invoice');
  };

  return (
    <div className="min-h-screen bg-[#faf9f7] text-[#111827] flex flex-col">
      {/* Slim Clean Admin Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#e6e3dd] px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label={t('মেনু খুলুন', 'Open menu')}
            className="lg:hidden p-2 rounded-lg border border-[#e6e3dd] text-[#374151] hover:bg-[#faf9f7] cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAdminView(false);
              if (typeof window !== 'undefined') {
                window.history.pushState(null, '', '/');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
            }}
            className="p-2 rounded-lg border border-[#e6e3dd] text-[#374151] hover:text-[#111827] hover:bg-[#faf9f7] cursor-pointer shrink-0"
            title={t('গ্রাহক স্টোরে ফিরে যান', 'Back to Storefront')}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          {websiteSettings.logoUrl && (
            <img
              src={websiteSettings.logoUrl}
              alt={websiteSettings.storeName || 'Store'}
              referrerPolicy="no-referrer"
              className="h-7 max-w-[96px] object-contain hidden sm:block shrink-0"
            />
          )}
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-[#111827] truncate">
              {language === 'bn'
                ? websiteSettings.storeNameBn || websiteSettings.storeName || 'Admin Panel'
                : websiteSettings.storeName || websiteSettings.storeNameBn || 'Admin Panel'}
            </h1>
            <p className="text-[11px] text-[#6b7280] truncate hidden sm:block">
              {adminUser?.name || t('অ্যাডমিন', 'Admin')} · {roleLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Bilingual Switcher in Admin Header */}
          <LanguageSwitcher variant="circle" />

          {hasNewOrderAlert && (
            <button
              type="button"
              onClick={dismissNewOrderAlert}
              className="bg-[#fffbeb] border border-[#fde68a] text-[#92400e] px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer tabular-nums"
              title={t('নতুন অর্ডার অ্যালার্ট বন্ধ করুন', 'Dismiss new order alert')}
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {t('নতুন', 'New')} ({fmtNum(pendingOrdersCount)})
              </span>
            </button>
          )}
          {hasPermission('products', 'create') && (
            <button
              type="button"
              onClick={() => setShowAddProductModal(true)}
              className="bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('নতুন পণ্য', 'Add Product')}</span>
            </button>
          )}
          {hasPermission('orders', 'export') && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] text-xs font-semibold px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              title={t('অর্ডার CSV এক্সপোর্ট', 'Export Orders CSV')}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">CSV</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Sidebar Drawer */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-black/45 flex"
          onClick={e => {
            if (e.target === e.currentTarget) setIsMobileMenuOpen(false);
          }}
        >
          <aside className="w-64 max-w-[82vw] bg-white h-full border-r border-[#e6e3dd] p-4 flex flex-col gap-3 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#f0ede7]">
              <div>
                <p className="text-xs font-bold text-[#111827]">{websiteSettings.storeName || 'Admin'}</p>
                <p className="text-[11px] text-[#6b7280]">{roleLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label={t('মেনু বন্ধ করুন', 'Close menu')}
                className="p-1.5 text-[#6b7280] hover:text-[#111827] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Desktop Layout: Fixed-Width Sidebar + Flexible Content */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-[#e6e3dd] p-3.5">
          <div className="px-3 py-2 mb-3 rounded-lg bg-[#faf9f7] border border-[#e6e3dd]">
            <span className="text-[10px] text-[#6b7280] block">{t('বর্তমান ভূমিকা', 'Current Role')}</span>
            <span className="text-xs font-bold text-[#111827]">{roleLabel}</span>
          </div>
          {renderSidebarNav()}
        </aside>

        <main className="flex-1 min-w-0 p-3 sm:p-6 space-y-5">
          {!ROLE_PERMITTED_TABS[currentRole].includes(adminTab) ? (
            <AccessRestrictedCard
              role={currentRole}
              requiredRole={adminTab === 'roles' ? 'SUPER_ADMIN' : 'ADMIN / SUPER_ADMIN'}
              moduleName={adminTab.toUpperCase()}
              onGoBack={() => setAdminTab('dashboard')}
              t={t}
            />
          ) : (
            <>
              {/* TAB 1: ROLE-TAILORED DASHBOARD */}
              {adminTab === 'dashboard' && (
                <RoleDashboards
                  setAdminTab={setAdminTab}
                  onCallOrder={setOrderForCall}
                  onCourierDispatch={setOrderForCourier}
                  onEditOrder={setOrderForEdit}
                  onViewOrder={setSelectedOrderForDetails}
                  onOpenInvoice={openOrderInvoice}
                />
              )}

              {/* TAB 2: ORDERS MANAGEMENT */}
              {adminTab === 'orders' && (
            <div className="space-y-4">
              {/* Compact Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
                <div>
                  <h2 className="text-lg font-bold text-[#111827]">{t('অর্ডার ব্যবস্থাপনা', 'Order Management')}</h2>
                  <p className="text-xs text-[#6b7280] tabular-nums">
                    {t('সক্রিয়:', 'Active:')} {fmtNum(activeOrders.length)} · {t('নতুন:', 'Pending:')} {fmtNum(pendingOrdersCount)} · {t('কনফার্মড:', 'Confirmed:')} {fmtNum(confirmedOrdersCount)} · {t('প্রস্তুত:', 'Ready:')} {fmtNum(readyOrdersCount)} · {t('ডেলিভার্ড:', 'Delivered:')} {fmtNum(deliveredOrdersCount)} · {t('বাতিল:', 'Cancelled:')} {fmtNum(cancelledOrdersCount)}
                  </p>
                </div>

                {isSuperAdminRole && (
                  <div className="inline-flex items-center rounded-lg border border-[#e6e3dd] bg-white p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setOrderViewMode('active')}
                      className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                        orderViewMode === 'active'
                          ? 'bg-[#15803d] text-white'
                          : 'text-[#374151] hover:bg-[#faf9f7]'
                      }`}
                    >
                      {t('সক্রিয়', 'Active')} ({fmtNum(activeOrders.length)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderViewMode('archive')}
                      className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                        orderViewMode === 'archive'
                          ? 'bg-[#111827] text-white'
                          : 'text-[#374151] hover:bg-[#faf9f7]'
                      }`}
                    >
                      {t('আর্কাইভ', 'Archive')} ({fmtNum(archivedOrdersCount)})
                    </button>
                  </div>
                )}
              </div>

              {orderViewMode === 'archive' && isSuperAdminRole ? (
                <OrderArchivePanel />
              ) : (
                <>
                  {/* Filters Card */}
                  <div className="bg-white rounded-xl p-4 border border-[#e6e3dd] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
                      <div className="relative lg:col-span-2">
                        <Search className="w-3.5 h-3.5 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={orderSearchQuery}
                          onChange={e => setOrderSearchQuery(e.target.value)}
                          placeholder={t('অর্ডার #, নাম, মোবাইল বা জেলা...', 'Order #, name, phone or district...')}
                          className="w-full min-h-[36px] bg-[#faf9f7] border border-[#e6e3dd] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#111827] focus:bg-white focus:border-[#15803d] focus:outline-none"
                        />
                      </div>
                      <select
                        value={orderPaymentFilter}
                        onChange={e => setOrderPaymentFilter(e.target.value)}
                        className="min-h-[36px] bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#111827]"
                      >
                        <option value="all">{t('সব পেমেন্ট স্ট্যাটাস', 'All Payment Status')}</option>
                        <option value="Pending">{t('Pending (বাকি)', 'Pending')}</option>
                        <option value="Paid">{t('Paid (পরিশোধিত)', 'Paid')}</option>
                      </select>
                      <select
                        value={orderCourierFilter}
                        onChange={e => setOrderCourierFilter(e.target.value)}
                        className="min-h-[36px] bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#111827]"
                      >
                        <option value="all">{t('সব ডেলিভারি স্ট্যাটাস', 'All Delivery Status')}</option>
                        <option value="Unassigned">{t('কুরিয়ার এসাইন হয়নি', 'Unassigned')}</option>
                        <option value="Pending Pickup">Pending Pickup</option>
                        <option value="In Transit">In Transit</option>
                        <option value="Out for Delivery">Out for Delivery</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Returned">Returned</option>
                      </select>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="date"
                          value={orderDateFrom}
                          onChange={e => setOrderDateFrom(e.target.value)}
                          title={t('শুরুর তারিখ', 'From date')}
                          className="min-h-[36px] bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2 py-1 text-[11px] text-[#111827] w-full"
                        />
                        <input
                          type="date"
                          value={orderDateTo}
                          onChange={e => setOrderDateTo(e.target.value)}
                          title={t('শেষ তারিখ', 'To date')}
                          className="min-h-[36px] bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-2 py-1 text-[11px] text-[#111827] w-full"
                        />
                      </div>
                    </div>

                    {/* Status Tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs font-medium">
                      {[
                        { key: 'all', label: t('সব', 'All'), count: activeOrders.length },
                        { key: 'pending', label: t('নতুন / Pending', 'Pending'), count: pendingOrdersCount },
                        { key: 'confirmed', label: t('কনফার্মড', 'Confirmed'), count: confirmedOrdersCount },
                        { key: 'processing', label: t('প্রসেসিং', 'Processing'), count: processingOrdersCount },
                        { key: 'ready', label: t('ডিসপ্যাচে প্রস্তুত', 'Packed'), count: readyOrdersCount },
                        { key: 'shipped', label: t('শিপড', 'Shipped'), count: shippedOrdersCount },
                        { key: 'delivered', label: t('ডেলিভার্ড', 'Delivered'), count: deliveredOrdersCount },
                        { key: 'hold', label: t('হোল্ড', 'On Hold'), count: holdOrdersCount },
                        { key: 'cancelled', label: t('বাতিল', 'Cancelled'), count: cancelledOrdersCount },
                      ].map(tab => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setOrderStatusFilter(tab.key)}
                          className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                            orderStatusFilter === tab.key
                              ? 'bg-[#15803d] text-white font-semibold'
                              : 'bg-[#faf9f7] border border-[#e6e3dd] text-[#374151] hover:bg-[#f0ede7]'
                          }`}
                        >
                          {tab.label} ({fmtNum(tab.count)})
                        </button>
                      ))}
                    </div>

                    {/* Bulk Selection Bar (Super Admin only) */}
                    {isSuperAdminRole && selectedOrderIds.length > 0 && (
                      <div className="bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#b91c1c] tabular-nums">
                          {t(`${fmtNum(selectedOrderIds.length)}টি অর্ডার নির্বাচিত`, `${selectedOrderIds.length} orders selected`)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOrderIds([])}
                            className="bg-white border border-[#e6e3dd] text-[#374151] font-semibold px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            {t('বাতিল', 'Cancel')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBulkDeleteReason('');
                              setBulkDeleteConfirmCheck(false);
                              setShowBulkDeleteOrdersModal(true);
                            }}
                            className="bg-[#b91c1c] hover:bg-[#991b1b] text-white font-semibold px-3 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t('আর্কাইভে সরান', 'Move to Archive')}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Empty State */}
                  {filteredOrders.length === 0 ? (
                    <div className="bg-white rounded-xl p-12 text-center border border-[#e6e3dd] space-y-1">
                      <ShoppingCart className="w-8 h-8 text-[#9ca3af] mx-auto mb-1" />
                      <p className="font-semibold text-sm text-[#111827]">{t('কোনো অর্ডার পাওয়া যায়নি', 'No orders found')}</p>
                      <p className="text-xs text-[#6b7280]">{t('অন্য কোনো ফিল্টার বা অনুসন্ধান শব্দ চেষ্টা করুন।', 'Try a different filter or search keyword.')}</p>
                    </div>
                  ) : (
                    <>
                      {/* Desktop Compact Order Table */}
                      <div className="hidden lg:block bg-white rounded-xl border border-[#e6e3dd] overflow-x-auto">
                        <table className="w-full text-left text-xs tabular-nums">
                          <thead className="bg-[#faf9f7] text-[#6b7280] border-b border-[#e6e3dd] font-semibold">
                            <tr>
                              {isSuperAdminRole && <th className="py-3 pl-4 pr-2 w-8" />}
                              <th className="py-3 px-3">{t('অর্ডার #', 'Order #')}</th>
                              <th className="py-3 px-3">{t('তারিখ', 'Date')}</th>
                              <th className="py-3 px-3">{t('গ্রাহক', 'Customer')}</th>
                              <th className="py-3 px-3">{t('মোবাইল', 'Phone')}</th>
                              <th className="py-3 px-3 text-center">{t('পণ্য', 'Items')}</th>
                              <th className="py-3 px-3 text-right">{t('মোট', 'Total')}</th>
                              <th className="py-3 px-3">{t('পেমেন্ট', 'Payment')}</th>
                              <th className="py-3 px-3">{t('স্ট্যাটাস', 'Status')}</th>
                              <th className="py-3 px-3">{t('ডেলিভারি', 'Delivery')}</th>
                              <th className="py-3 px-4 text-right">{t('অ্যাকশন', 'Action')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f0ede7]">
                            {filteredOrders.map(order => {
                              const validPhone = isValidCustomerPhone(order.phone);
                              const itemsQty = (Array.isArray(order.items) ? order.items : []).reduce(
                                (s, it) => s + (Number(it.quantity) || 1),
                                0
                              );
                              const statusColor =
                                order.status === 'Delivered'
                                  ? 'text-[#15803d]'
                                  : order.status === 'Cancelled' || order.status === 'Returned'
                                  ? 'text-[#b91c1c]'
                                  : order.status === 'Pending' || order.status === 'On Hold'
                                  ? 'text-[#b45309]'
                                  : 'text-[#111827]';
                              return (
                                <tr key={order.id} className="hover:bg-[#faf9f7] transition-colors">
                                  {isSuperAdminRole && (
                                    <td className="py-3 pl-4 pr-2">
                                      <input
                                        type="checkbox"
                                        checked={selectedOrderIds.includes(order.id)}
                                        onChange={() => handleToggleSelectOrder(order.id)}
                                        aria-label={`অর্ডার ${order.id} নির্বাচন করুন`}
                                        className="w-3.5 h-3.5 accent-[#15803d] cursor-pointer"
                                      />
                                    </td>
                                  )}
                                  <td className="py-3 px-3 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedOrderForDetails(order)}
                                      className="font-mono font-bold text-[#111827] hover:text-[#15803d] hover:underline cursor-pointer"
                                    >
                                      #{order.id}
                                    </button>
                                  </td>
                                  <td className="py-3 px-3 text-[#6b7280] whitespace-nowrap">
                                    {order.orderDate}
                                  </td>
                                  <td className="py-3 px-3">
                                    <p className="font-semibold text-[#111827] whitespace-nowrap">{order.customerName}</p>
                                    <p className="text-[11px] text-[#6b7280] whitespace-nowrap">
                                      {order.address?.district || '—'}
                                    </p>
                                  </td>
                                  <td className="py-3 px-3 whitespace-nowrap font-mono">
                                    {validPhone ? (
                                      <a
                                        href={`tel:${sanitizePhoneForDialer(order.phone)}`}
                                        className="text-[#111827] hover:text-[#15803d] hover:underline"
                                      >
                                        {order.phone}
                                      </a>
                                    ) : (
                                      <span className="text-[#9ca3af]">—</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-3 text-center text-[#374151] whitespace-nowrap">
                                    {t(`${fmtNum(itemsQty)}টি`, `${itemsQty}`)}
                                  </td>
                                  <td className="py-3 px-3 text-right whitespace-nowrap">
                                    <span className="price-highlight">{formatPrice(order.totalAmount)}</span>
                                  </td>
                                  <td className="py-3 px-3 whitespace-nowrap">
                                    <span className="uppercase text-[#374151] font-medium">{order.paymentMethod}</span>
                                    <span className="mx-1 text-[#9ca3af]">·</span>
                                    <span className={order.paymentStatus === 'Paid' ? 'text-[#15803d] font-semibold' : 'text-[#b45309] font-medium'}>
                                      {order.paymentStatus}
                                    </span>
                                  </td>
                                  <td className={`py-3 px-3 font-semibold whitespace-nowrap ${statusColor}`}>
                                    {order.status}
                                  </td>
                                  <td className="py-3 px-3 whitespace-nowrap text-[#374151]">
                                    {order.courierInfo?.courierStatus || 'Unassigned'}
                                  </td>
                                  <td className="py-3 px-4 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedOrderForDetails(order)}
                                        title="বিস্তারিত দেখুন"
                                        className="p-1.5 rounded-lg text-[#374151] hover:text-[#111827] hover:bg-[#f0ede7] cursor-pointer"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openOrderInvoice(order)}
                                        title="ইনভয়েস প্রিন্ট"
                                        className="p-1.5 rounded-lg text-[#15803d] hover:bg-[#f0fdf4] cursor-pointer"
                                      >
                                        <Printer className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={!validPhone}
                                        onClick={() => setOrderForCall(order)}
                                        title={validPhone ? 'কল লগ ও কল' : 'সঠিক নম্বর নেই'}
                                        className="p-1.5 rounded-lg text-[#374151] hover:text-[#15803d] hover:bg-[#f0fdf4] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                                      >
                                        <Phone className="w-3.5 h-3.5" />
                                      </button>
                                      {validPhone && (
                                        <button
                                          type="button"
                                          onClick={() => openWhatsAppCustomer(order)}
                                          title="WhatsApp মেসেজ"
                                          className="p-1.5 rounded-lg text-[#15803d] hover:bg-[#f0fdf4] cursor-pointer"
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      {order.status === 'Pending' && hasPermission('orders', 'approve') && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setConfirmActionReason('');
                                            setConfirmOrderAction({ order, type: 'confirm' });
                                          }}
                                          title="অর্ডার কনফার্ম করুন"
                                          className="p-1.5 rounded-lg text-[#15803d] hover:bg-[#f0fdf4] cursor-pointer"
                                        >
                                          <CheckCircle className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      {order.status !== 'Cancelled' && order.status !== 'Delivered' && hasPermission('orders', 'delete') && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setConfirmActionReason('');
                                              setConfirmOrderAction({ order, type: 'hold' });
                                            }}
                                            title="হোল্ডে রাখুন"
                                            className="p-1.5 rounded-lg text-[#6b7280] hover:text-[#b45309] hover:bg-[#fffbeb] cursor-pointer"
                                          >
                                            <PauseCircle className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setConfirmActionReason('');
                                              setConfirmOrderAction({ order, type: 'cancel' });
                                            }}
                                            title="অর্ডার বাতিল করুন"
                                            className="p-1.5 rounded-lg text-[#6b7280] hover:text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
                                          >
                                            <XCircle className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile & Tablet Compact Card List */}
                      <div className="lg:hidden space-y-2.5 tabular-nums">
                        {filteredOrders.map(order => {
                          const validPhone = isValidCustomerPhone(order.phone);
                          const itemsQty = (Array.isArray(order.items) ? order.items : []).reduce(
                            (s, it) => s + (Number(it.quantity) || 1),
                            0
                          );
                          const statusColor =
                            order.status === 'Delivered'
                              ? 'text-[#15803d]'
                              : order.status === 'Cancelled' || order.status === 'Returned'
                              ? 'text-[#b91c1c]'
                              : order.status === 'Pending' || order.status === 'On Hold'
                              ? 'text-[#b45309]'
                              : 'text-[#111827]';
                          return (
                            <div
                              key={order.id}
                              className="bg-white rounded-xl border border-[#e6e3dd] p-3.5 space-y-2.5 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {isSuperAdminRole && (
                                    <input
                                      type="checkbox"
                                      checked={selectedOrderIds.includes(order.id)}
                                      onChange={() => handleToggleSelectOrder(order.id)}
                                      className="w-4 h-4 accent-[#15803d] shrink-0"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedOrderForDetails(order)}
                                    className="font-mono font-bold text-[#111827] hover:text-[#15803d] truncate cursor-pointer"
                                  >
                                    #{order.id}
                                  </button>
                                </div>
                                <span className={`font-semibold shrink-0 ${statusColor}`}>
                                  {order.status}
                                </span>
                              </div>

                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#111827] truncate">{order.customerName}</p>
                                  <p className="text-[11px] text-[#6b7280] font-mono">
                                    {order.phone || 'নম্বর নেই'} · {order.orderDate}
                                  </p>
                                  <p className="text-[11px] text-[#6b7280]">
                                    {itemsQty}টি পণ্য · {order.paymentMethod.toUpperCase()} ({order.paymentStatus}) · {order.courierInfo?.courierStatus || 'Unassigned'}
                                  </p>
                                </div>
                                <span className="price-highlight text-sm shrink-0">
                                  {formatPrice(order.totalAmount)}
                                </span>
                              </div>

                              <div className="pt-2 border-t border-[#f0ede7] flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrderForDetails(order)}
                                  className="bg-[#111827] text-white font-semibold px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer"
                                >
                                  {t('বিস্তারিত', 'Details')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOrderInvoice(order)}
                                  className="bg-[#15803d] text-white font-semibold px-2.5 py-1.5 rounded-lg text-[11px] flex items-center gap-1 cursor-pointer"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>{t('ইনভয়েস', 'Invoice')}</span>
                                </button>
                                {validPhone ? (
                                  <a
                                    href={`tel:${sanitizePhoneForDialer(order.phone)}`}
                                    className="bg-white border border-[#e6e3dd] text-[#111827] font-semibold px-2.5 py-1.5 rounded-lg text-[11px] flex items-center gap-1"
                                  >
                                    <Phone className="w-3 h-3" />
                                    <span>কল</span>
                                  </a>
                                ) : (
                                  <span className="bg-[#faf9f7] border border-[#e6e3dd] text-[#9ca3af] px-2.5 py-1.5 rounded-lg text-[11px] flex items-center gap-1">
                                    <PhoneOff className="w-3 h-3" />
                                    <span>নম্বর নেই</span>
                                  </span>
                                )}
                                {validPhone && (
                                  <button
                                    type="button"
                                    onClick={() => openWhatsAppCustomer(order)}
                                    className="bg-white border border-[#bbf7d0] text-[#15803d] font-semibold px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer"
                                  >
                                    WhatsApp
                                  </button>
                                )}
                                {order.status === 'Pending' && hasPermission('orders', 'approve') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmActionReason('');
                                      setConfirmOrderAction({ order, type: 'confirm' });
                                    }}
                                    className="bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] font-semibold px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer"
                                  >
                                    কনফার্ম
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB: COURIER LOGISTICS */}
          {adminTab === 'couriers' && <CourierManager />}

          {/* TAB: PRODUCTS CATALOG */}
          {adminTab === 'products' && (
            <div className="bg-white rounded-xl p-4 sm:p-6 border border-[#e6e3dd] space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-base text-[#111827]">
                    {t('পণ্য তালিকা ও ইনভেন্টরি ম্যানেজমেন্ট', 'Products Catalog & Inventory')}
                  </h3>
                  <p className="text-[#6b7280] text-xs">
                    {t('মূল্য, ডিসকাউন্ট, স্টক ও ভ্যারিয়েন্ট নিয়ন্ত্রণ', 'Manage pricing, discounts, stock and variants')}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productSearchQuery}
                      onChange={e => setProductSearchQuery(e.target.value)}
                      placeholder={t('খুঁজুন...', 'Search...')}
                      className="bg-[#faf9f7] border border-[#e6e3dd] rounded-lg pl-8 pr-3 py-1.5 text-xs w-44 focus:bg-white focus:border-[#15803d] focus:outline-none"
                    />
                  </div>

                  {hasPermission('products', 'create') && (
                    <button
                      onClick={() => setShowAddProductModal(true)}
                      className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition-colors"
                    >
                      {t('+ নতুন পণ্য', '+ Add Product')}
                    </button>
                  )}
                </div>
              </div>

              {/* Staff / Manager Role Awareness Notice */}
              {currentRole === 'STAFF' && (
                <div className="bg-[#faf9f7] border border-[#e6e3dd] text-[#374151] rounded-xl p-3 flex items-center gap-2 text-xs">
                  <Eye className="w-4 h-4 text-[#111827] shrink-0" />
                  <span>
                    {t(
                      'স্টাফ ভিউ (রিড-অনলি): কাস্টমার প্রশ্নের উত্তর দিতে স্টক ও মূল্য অনুসন্ধান করুন। পণ্য তৈরি বা মূল্য পরিবর্তন অনুমোদিত নয়।',
                      'Staff View (Read-only): Search stock and prices to assist customers. Editing catalog is restricted.'
                    )}
                  </span>
                </div>
              )}
              {currentRole === 'MANAGER' && (
                <div className="bg-[#faf9f7] border border-[#e6e3dd] text-[#374151] rounded-xl p-3 flex items-center gap-2 text-xs">
                  <Package className="w-4 h-4 text-[#15803d] shrink-0" />
                  <span>
                    {t(
                      'ম্যানেজার ভিউ: ক্যাটালগ ও ওয়্যারহাউজ স্টক নিরীক্ষণ। নতুন পণ্য তৈরি ও মূল্য পরিবর্তন স্টোর এডমিনের ক্ষমতা।',
                      'Manager View: Monitor catalog and warehouse stock. Creating products or editing prices requires Admin access.'
                    )}
                  </span>
                </div>
              )}

              {/* Bulk Actions Bar */}
              {(currentRole === 'SUPER_ADMIN' || currentRole === 'ADMIN') && selectedProductIds.length > 0 && (
                <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#15803d] text-white flex items-center justify-center font-bold text-xs tabular-nums">
                      {fmtNum(selectedProductIds.length)}
                    </div>
                    <div>
                      <span className="font-bold text-xs text-[#111827] block tabular-nums">
                        {t(`${fmtNum(selectedProductIds.length)}টি পণ্য নির্বাচিত`, `${selectedProductIds.length} products selected`)}
                      </span>
                      <span className="text-[11px] text-[#6b7280]">
                        {t('একসাথে একাধিক পণ্যের মূল্য, স্টক, ক্যাটাগরি পরিবর্তন বা মুছে ফেলুন', 'Bulk update prices, stock, categories or remove selected items')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBulkEditModal(true)}
                      className="min-h-[36px] bg-[#111827] hover:bg-black text-white font-semibold px-3.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>{t(`বাল্ক এডিট (${fmtNum(selectedProductIds.length)})`, `Bulk Edit (${selectedProductIds.length})`)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowBulkDeleteModal(true)}
                      className="min-h-[36px] bg-[#b91c1c] hover:bg-[#991b1b] text-white font-semibold px-3.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t(`বাল্ক ডিলিট (${fmtNum(selectedProductIds.length)})`, `Bulk Delete (${selectedProductIds.length})`)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="min-h-[36px] bg-white hover:bg-[#f3f1ed] text-[#374151] font-semibold px-3 py-1.5 rounded-lg text-xs border border-[#e6e3dd] transition-colors cursor-pointer"
                    >
                      {t('বাতিল', 'Cancel')}
                    </button>
                  </div>
                </div>
              )}

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-[#e6e3dd] rounded-xl overflow-hidden">
                  <thead className="bg-[#faf9f7] text-[#6b7280] border-b border-[#e6e3dd] font-semibold text-[11px]">
                    <tr>
                      {(currentRole === 'SUPER_ADMIN' || currentRole === 'ADMIN') && (
                        <th className="py-2.5 px-3 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={
                              filteredProducts.length > 0 &&
                              filteredProducts.every(p => selectedProductIds.includes(p.id))
                            }
                            ref={input => {
                              if (input) {
                                const allSel =
                                  filteredProducts.length > 0 &&
                                  filteredProducts.every(p => selectedProductIds.includes(p.id));
                                const someSel =
                                  filteredProducts.some(p => selectedProductIds.includes(p.id)) && !allSel;
                                input.indeterminate = someSel;
                              }
                            }}
                            onChange={() => {
                              const filteredIds = filteredProducts.map(p => p.id);
                              const allSel =
                                filteredProducts.length > 0 &&
                                filteredProducts.every(p => selectedProductIds.includes(p.id));
                              if (allSel) {
                                setSelectedProductIds(prev =>
                                  prev.filter(id => !filteredIds.includes(id))
                                );
                              } else {
                                setSelectedProductIds(prev =>
                                  Array.from(new Set([...prev, ...filteredIds]))
                                );
                              }
                            }}
                            className="w-4 h-4 rounded cursor-pointer accent-[#15803d]"
                            title={t('সবগুলো ফিল্টার্ড পণ্য নির্বাচন করুন', 'Select all filtered products')}
                          />
                        </th>
                      )}
                      <th className="py-2.5 px-3">{t('পণ্য', 'Product')}</th>
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3">{t('ক্যাটাগরি', 'Category')}</th>
                      <th className="py-2.5 px-3">{t('মূল্য', 'Price')}</th>
                      <th className="py-2.5 px-3">{t('স্টক', 'Stock')}</th>
                      <th className="py-2.5 px-3 text-right">{t('অ্যাকশন', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3f1ed]">
                    {filteredProducts.map(p => {
                      const isSelected = selectedProductIds.includes(p.id);
                      return (
                        <tr
                          key={p.id}
                          className={isSelected ? 'bg-[#f0fdf4] transition-colors' : 'hover:bg-[#faf9f7] transition-colors'}
                        >
                          {(currentRole === 'SUPER_ADMIN' || currentRole === 'ADMIN') && (
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectProduct(p.id)}
                                className="w-4 h-4 rounded cursor-pointer accent-[#15803d]"
                              />
                            </td>
                          )}
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              {p.images?.[0] ? (
                                <img
                                  src={p.images[0]}
                                  alt={getLocalizedProductName(p, language)}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 object-cover rounded-lg border border-[#e6e3dd] shrink-0 bg-[#faf9f7]"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-[#faf9f7] border border-[#e6e3dd] flex items-center justify-center text-[#9ca3af] shrink-0">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-[#111827] block truncate max-w-[200px]">
                                    {getLocalizedProductName(p, language)}
                                  </span>
                                  <span className="text-[11px] text-[#6b7280]">·</span>
                                  <span className={`text-[11px] font-medium ${p.isPublished === false ? 'text-[#6b7280]' : 'text-[#15803d]'}`}>
                                    {p.isPublished === false ? t('লুকানো', 'Hidden') : t('লাইভ', 'Live')}
                                  </span>
                                </div>
                                <span className="text-[11px] text-[#6b7280]">
                                  {language === 'bn' ? p.name : p.nameBn}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-medium text-[#6b7280] tabular-nums">{p.sku}</td>
                          <td className="py-2.5 px-3 text-[#374151]">{language === 'bn' ? p.categoryBn || p.category : p.category}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="price-highlight">{formatPrice(p.price)}</span>
                          </td>
                          <td className="py-2.5 px-3 tabular-nums">
                            <span
                              className={`font-semibold ${
                                p.stock <= p.lowStockThreshold ? 'text-[#b91c1c]' : 'text-[#111827]'
                              }`}
                            >
                              {t(`${fmtNum(p.stock)} পিস`, `${p.stock} pcs`)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {(currentRole === 'SUPER_ADMIN' || currentRole === 'ADMIN') && (
                                <>
                                  <button
                                    onClick={async () => {
                                      const nextPublished = !(p.isPublished !== false);
                                      const res = await updateProduct({ ...p, isPublished: nextPublished });
                                      if (res.success) {
                                        setAdminToast({
                                          message: nextPublished
                                            ? `"${p.nameBn || p.name}" স্টোরে প্রকাশিত হয়েছে।`
                                            : `"${p.nameBn || p.name}" স্টোর থেকে লুকানো হয়েছে।`,
                                          type: 'success',
                                        });
                                      } else {
                                        setAdminToast({ message: `ত্রুটি: ${res.error}`, type: 'error' });
                                      }
                                    }}
                                    className={`p-1.5 rounded-lg border border-transparent cursor-pointer transition-colors ${
                                      p.isPublished === false
                                        ? 'text-[#6b7280] hover:bg-[#f3f1ed]'
                                        : 'text-[#15803d] hover:bg-[#f0fdf4]'
                                    }`}
                                    title={p.isPublished === false ? 'স্টোরে প্রকাশ করুন' : 'স্টোর থেকে লুকান'}
                                  >
                                    {p.isPublished === false ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                  </button>
                                  <button
                                    onClick={() => setProductToEdit(p)}
                                    className="p-1.5 rounded-lg text-[#111827] hover:bg-[#faf9f7] border border-transparent hover:border-[#e6e3dd] cursor-pointer transition-colors"
                                    title="পণ্য সম্পাদনা করুন"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => setProductToDelete(p)}
                                    className="p-1.5 rounded-lg text-[#b91c1c] hover:bg-[#fef2f2] border border-transparent cursor-pointer transition-colors"
                                    title="পণ্য মুছে ফেলুন"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}

                              {currentRole === 'MANAGER' && (
                                <span className="text-[11px] text-[#15803d] font-medium">
                                  ওয়্যারহাউজ ভিউ
                                </span>
                              )}

                              {currentRole === 'STAFF' && (
                                <span className="text-[11px] text-[#6b7280]">লুকআপ অনলি</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: INVENTORY & LOW STOCK */}
          {adminTab === 'inventory' && (
            <div className="bg-white rounded-2xl p-6 border border-[#e6e3dd] space-y-4 text-xs">
              <div className="flex items-center gap-2 text-[#b91c1c]">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-bold text-base text-[#111827]">
                  লো স্টক ইনভেন্টরি অ্যালার্ট (৫টি বা তার কম বাকি)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {lowStockProducts.map(p => (
                  <div key={p.id} className="p-4 bg-[#fef2f2]/60 border border-[#fecaca] rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {p.images?.[0] ? (
                        <img
                          src={p.images[0]}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 object-cover rounded-xl border border-[#fecaca] shrink-0 bg-white"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-white border border-[#fecaca] flex items-center justify-center text-[#b91c1c] shrink-0">
                          <Package className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="font-bold text-[#111827] truncate">{p.name}</h4>
                        <span className="text-[11px] text-[#6b7280] font-mono tabular-nums block">SKU: {p.sku}</span>
                        <div className="text-[#b91c1c] font-bold mt-0.5 tabular-nums">মাত্র {p.stock}টি স্টকে বাকি</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {(currentRole === 'SUPER_ADMIN' || currentRole === 'ADMIN') && (
                        <button
                          onClick={() => setProductToEdit(p)}
                          className="bg-white hover:bg-[#faf9f7] border border-[#e6e3dd] text-[#111827] font-semibold px-2.5 py-1.5 rounded-xl cursor-pointer transition-colors text-xs flex items-center gap-1"
                          title="পণ্য সম্পাদনা করুন"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>এডিট</span>
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          const nextVariantStocks = p.variantStocks ? { ...p.variantStocks } : undefined;
                          if (nextVariantStocks) {
                            Object.keys(nextVariantStocks).forEach(k => {
                              nextVariantStocks[k] = (nextVariantStocks[k] || 0) + 20;
                            });
                          }
                          const res = await updateProduct({
                            ...p,
                            stock: p.stock + 20,
                            variantStocks: nextVariantStocks,
                          });
                          if (res.success) {
                            setAdminToast({ message: `"${p.name}" স্টকে ২০টি যোগ করা হয়েছে!`, type: 'success' });
                          } else {
                            setAdminToast({ message: `স্টক আপডেট ব্যর্থ: ${res.error}`, type: 'error' });
                          }
                        }}
                        className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition-colors tabular-nums"
                      >
                        {t('+২০ যোগ', '+20 Stock')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: CATEGORIES & BRANDS */}
          {adminTab === 'categories' && (
            <CategoryManager />
          )}

          {/* TAB: COMPLETE THE LOOK (BUNDLES) */}
          {adminTab === 'bundles' && (
            ROLE_PERMITTED_TABS[currentRole].includes('bundles') ? (
              <BundleManager />
            ) : (
              <AccessRestrictedCard
                role={currentRole}
                requiredRole="ADMIN / SUPER_ADMIN"
                moduleName={t('কম্বো ও বান্ডেল ম্যানেজার', 'Combo & Bundle Manager')}
                onGoBack={() => setAdminTab('dashboard')}
                t={t}
              />
            )
          )}

          {/* TAB: OCCASIONS & NEED COLLECTIONS */}
          {adminTab === 'occasions' && (
            ROLE_PERMITTED_TABS[currentRole].includes('occasions') ? (
              <OccasionsManager />
            ) : (
              <AccessRestrictedCard
                role={currentRole}
                requiredRole="ADMIN / SUPER_ADMIN"
                moduleName={t('উপলক্ষ ও কালেকশন ম্যানেজার', 'Occasions & Collections Manager')}
                onGoBack={() => setAdminTab('dashboard')}
                t={t}
              />
            )
          )}

          {/* TAB: CUSTOMERS */}
          {adminTab === 'customers' && (() => {
            const customerRows = registeredCustomers.map(c => {
              const cOrders = activeOrders.filter(
                o =>
                  o.customerUid === c.id ||
                  (c.phone && o.phone === c.phone) ||
                  (c.email && o.email && o.email.toLowerCase() === c.email.toLowerCase())
              );
              const totalSpent = cOrders
                .filter(o => o.status !== 'Cancelled')
                .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
              const addr = cOrders[0]?.address;
              return {
                id: c.id,
                noteKey: c.id,
                name: c.name,
                phone: c.phone || '',
                email: c.email || '',
                isRegistered: true,
                status: c.status || 'active',
                createdAt: c.createdAt,
                orderCount: cOrders.length,
                totalSpent,
                district: addr?.district || '—',
                fullAddress: addr ? [addr.fullAddress, addr.area, addr.district].filter(Boolean).join(', ') : '',
                orders: cOrders,
              };
            });

            const seenKeys = new Set<string>();
            customerRows.forEach(r => {
              if (r.phone) seenKeys.add(r.phone.replace(/\D/g, ''));
              if (r.email) seenKeys.add(r.email.toLowerCase());
            });
            const guestMap = new Map<string, typeof customerRows[number]>();
            activeOrders.forEach(o => {
              const cleanPh = (o.phone || '').replace(/\D/g, '');
              const cleanEm = (o.email || '').toLowerCase();
              if ((cleanPh && seenKeys.has(cleanPh)) || (cleanEm && seenKeys.has(cleanEm))) return;
              const key = cleanPh || cleanEm || o.id;
              const existing = guestMap.get(key);
              if (existing) {
                existing.orderCount += 1;
                if (o.status !== 'Cancelled') existing.totalSpent += o.totalAmount || 0;
                existing.orders.push(o);
              } else {
                guestMap.set(key, {
                  id: `guest-${key}`,
                  noteKey: `guest-${key}`,
                  name: o.customerName,
                  phone: o.phone || '',
                  email: o.email || '',
                  isRegistered: false,
                  status: 'active',
                  createdAt: o.orderDate,
                  orderCount: 1,
                  totalSpent: o.status !== 'Cancelled' ? o.totalAmount || 0 : 0,
                  district: o.address?.district || '—',
                  fullAddress: o.address
                    ? [o.address.fullAddress, o.address.area, o.address.district].filter(Boolean).join(', ')
                    : '',
                  orders: [o],
                });
              }
            });

            const allCustomers = [...customerRows, ...Array.from(guestMap.values())];
            const cq = customerSearchQuery.trim().toLowerCase();
            const filteredCustomers = cq
              ? allCustomers.filter(
                  c =>
                    c.name.toLowerCase().includes(cq) ||
                    c.phone.includes(cq) ||
                    c.email.toLowerCase().includes(cq) ||
                    c.district.toLowerCase().includes(cq)
                )
              : allCustomers;

            const activeCustomerDetail = selectedCustomerKey
              ? allCustomers.find(c => c.id === selectedCustomerKey) || null
              : null;

            return (
              <div className="space-y-4 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e3dd]">
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">{t('গ্রাহক তালিকা', 'Customers')}</h2>
                    <p className="text-xs text-[#6b7280] tabular-nums">
                      {t('নিবন্ধিত:', 'Registered:')} {fmtNum(registeredCustomers.length)} · {t('গেস্ট:', 'Guest:')} {fmtNum(guestMap.size)} · {t('মোট:', 'Total:')} {fmtNum(allCustomers.length)}
                    </p>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search className="w-3.5 h-3.5 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerSearchQuery}
                      onChange={e => setCustomerSearchQuery(e.target.value)}
                      placeholder={t('নাম, মোবাইল, ইমেইল বা জেলা...', 'Name, phone, email or district...')}
                      className="w-full min-h-[36px] bg-white border border-[#e6e3dd] rounded-lg pl-8 pr-3 py-1.5 text-xs focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-[#e6e3dd] overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="bg-[#faf9f7] text-[#6b7280] border-b border-[#e6e3dd] font-semibold">
                      <tr>
                        <th className="py-3 px-4">{t('গ্রাহক', 'Customer')}</th>
                        <th className="py-3 px-4">{t('যোগাযোগ', 'Contact')}</th>
                        <th className="py-3 px-4">{t('জেলা', 'District')}</th>
                        <th className="py-3 px-4">{t('অর্ডার / খরচ', 'Orders / Spend')}</th>
                        <th className="py-3 px-4">{t('অবস্থা', 'Status')}</th>
                        <th className="py-3 px-4 text-right">{t('অ্যাকশন', 'Action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0ede7]">
                      {filteredCustomers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-[#6b7280]">
                            {t('কোনো গ্রাহকের তথ্য পাওয়া যায়নি।', 'No customers found.')}
                          </td>
                        </tr>
                      ) : (
                        filteredCustomers.map(c => {
                          const validPhone = isValidCustomerPhone(c.phone);
                          return (
                            <tr key={c.id} className="hover:bg-[#faf9f7]">
                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCustomerKey(c.id);
                                    setCustomerNoteDraft(customerNotesMap[c.noteKey] || '');
                                  }}
                                  className="font-semibold text-[#111827] hover:text-[#15803d] hover:underline text-left cursor-pointer"
                                >
                                  {c.name}
                                </button>
                                <span className="text-[11px] text-[#6b7280] block">
                                  {c.isRegistered ? 'নিবন্ধিত' : 'গেস্ট'}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                {c.phone ? (
                                  validPhone ? (
                                    <a href={`tel:${sanitizePhoneForDialer(c.phone)}`} className="font-mono text-[#111827] hover:text-[#15803d] hover:underline block">
                                      {c.phone}
                                    </a>
                                  ) : (
                                    <span className="font-mono text-[#6b7280] block">{c.phone}</span>
                                  )
                                ) : (
                                  <span className="text-[#9ca3af] block">—</span>
                                )}
                                {c.email && <span className="text-[11px] text-[#6b7280] block">{c.email}</span>}
                              </td>
                              <td className="py-3 px-4 text-[#374151]">{c.district}</td>
                              <td className="py-3 px-4 text-[#111827]">
                                <span className="font-semibold">{t(`${fmtNum(c.orderCount)}টি`, `${c.orderCount}`)}</span>
                                <span className="mx-1 text-[#9ca3af]">·</span>
                                <span className="price-highlight">{formatPrice(c.totalSpent)}</span>
                              </td>
                              <td className="py-3 px-4">
                                {c.isRegistered ? (
                                  <span className={c.status === 'disabled' ? 'text-[#b91c1c] font-semibold' : 'text-[#15803d] font-semibold'}>
                                    {c.status === 'disabled' ? 'নিষ্ক্রিয়' : 'সক্রিয়'}
                                  </span>
                                ) : (
                                  <span className="text-[#6b7280]">গেস্ট</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedCustomerKey(c.id);
                                      setCustomerNoteDraft(customerNotesMap[c.noteKey] || '');
                                    }}
                                    className="font-semibold text-[#111827] hover:text-[#15803d] cursor-pointer"
                                  >
                                    বিস্তারিত
                                  </button>
                                  {c.isRegistered && (currentRole === 'SUPER_ADMIN' || currentRole === 'ADMIN') && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const nextStatus = c.status === 'disabled' ? 'active' : 'disabled';
                                        const res = await updateCustomerStatus(c.id, nextStatus);
                                        if (res.success) {
                                          setAdminToast({
                                            message:
                                              nextStatus === 'disabled'
                                                ? `"${c.name}"-এর অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে।`
                                                : `"${c.name}"-এর অ্যাকাউন্ট পুনরায় সক্রিয় করা হয়েছে।`,
                                            type: 'success',
                                          });
                                        } else {
                                          setAdminToast({
                                            message: `স্ট্যাটাস পরিবর্তন ব্যর্থ: ${res.error || 'Firebase ত্রুটি'}`,
                                            type: 'error',
                                          });
                                        }
                                      }}
                                      className={`px-2 py-1 rounded-md font-semibold cursor-pointer text-[11px] border ${
                                        c.status === 'disabled'
                                          ? 'bg-[#f0fdf4] text-[#15803d] border-[#bbf7d0]'
                                          : 'bg-white text-[#b91c1c] border-[#fecaca] hover:bg-[#fef2f2]'
                                      }`}
                                    >
                                      {c.status === 'disabled' ? 'সক্রিয় করুন' : 'নিষ্ক্রিয়'}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Customer Details Modal */}
                {activeCustomerDetail && (
                  <div
                    className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
                    onClick={e => {
                      if (e.target === e.currentTarget) setSelectedCustomerKey(null);
                    }}
                  >
                    <div
                      role="dialog"
                      aria-modal="true"
                      className="bg-white rounded-xl w-full max-w-2xl border border-[#e6e3dd] overflow-hidden my-auto max-h-[90dvh] flex flex-col"
                    >
                      <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold truncate">{activeCustomerDetail.name}</h3>
                          <p className="text-[11px] text-gray-300 tabular-nums">
                            {activeCustomerDetail.isRegistered ? 'নিবন্ধিত গ্রাহক' : 'গেস্ট গ্রাহক'} · মোট অর্ডার: {activeCustomerDetail.orderCount}টি · মোট খরচ: {formatPrice(activeCustomerDetail.totalSpent)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCustomerKey(null)}
                          className="p-1.5 text-gray-300 hover:text-white rounded-lg cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs bg-[#faf9f7]">
                        {/* Contact & Quick Actions */}
                        <div className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <p className="font-mono font-semibold text-[#111827]">{activeCustomerDetail.phone || 'মোবাইল নম্বর নেই'}</p>
                              {activeCustomerDetail.email && <p className="text-[#6b7280]">{activeCustomerDetail.email}</p>}
                            </div>
                            <div className="flex items-center gap-2">
                              {isValidCustomerPhone(activeCustomerDetail.phone) ? (
                                <a
                                  href={`tel:${sanitizePhoneForDialer(activeCustomerDetail.phone)}`}
                                  className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  <span>কল করুন</span>
                                </a>
                              ) : (
                                <span className="bg-[#faf9f7] border border-[#e6e3dd] text-[#9ca3af] px-3 py-1.5 rounded-lg">
                                  নম্বর নেই
                                </span>
                              )}
                            </div>
                          </div>
                          {activeCustomerDetail.fullAddress && (
                            <p className="text-[#374151] pt-1 border-t border-[#f0ede7]">
                              <strong>সর্বশেষ ঠিকানা:</strong> {activeCustomerDetail.fullAddress}
                            </p>
                          )}
                        </div>

                        {/* Customer Order History */}
                        <div className="bg-white border border-[#e6e3dd] rounded-xl overflow-hidden">
                          <div className="px-4 py-2.5 border-b border-[#e6e3dd] font-semibold text-[#111827]">
                            অর্ডার ইতিহাস ({activeCustomerDetail.orders.length}টি)
                          </div>
                          {activeCustomerDetail.orders.length === 0 ? (
                            <p className="p-4 text-[#6b7280] text-center">কোনো অর্ডার ইতিহাস নেই।</p>
                          ) : (
                            <div className="divide-y divide-[#f0ede7] max-h-56 overflow-y-auto tabular-nums">
                              {activeCustomerDetail.orders.map(ord => (
                                <div key={ord.id} className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-[#faf9f7]">
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedCustomerKey(null);
                                        setSelectedOrderForDetails(ord);
                                      }}
                                      className="font-mono font-bold text-[#111827] hover:text-[#15803d] hover:underline cursor-pointer"
                                    >
                                      #{ord.id}
                                    </button>
                                    <p className="text-[11px] text-[#6b7280]">
                                      {ord.orderDate} · {ord.status} · {ord.paymentStatus}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="font-semibold text-[#111827]">{formatPrice(ord.totalAmount)}</span>
                                    <button
                                      type="button"
                                      onClick={() => openOrderInvoice(ord)}
                                      title="ইনভয়েস প্রিন্ট"
                                      className="p-1.5 text-[#15803d] hover:bg-[#f0fdf4] rounded-lg cursor-pointer"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Customer Note */}
                        <div className="bg-white border border-[#e6e3dd] rounded-xl p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111827]">গ্রাহক নোট</span>
                            <span className="text-[10px] text-[#6b7280]">এই ব্রাউজারে সংরক্ষিত</span>
                          </div>
                          <textarea
                            rows={2}
                            value={customerNoteDraft}
                            onChange={e => setCustomerNoteDraft(e.target.value)}
                            placeholder="গ্রাহকের পছন্দ বা বিশেষ নির্দেশনা লিখে রাখুন..."
                            className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#15803d]"
                          />
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleSaveCustomerNote(activeCustomerDetail.noteKey)}
                              className="bg-[#111827] hover:bg-black text-white font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                            >
                              নোট সংরক্ষণ
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB: COUPONS (Private Admin Coupon Manager) */}
          {adminTab === 'coupons' && <CouponManager />}

          {/* TAB: DELIVERY CHARGE & CHATTOGRAM OFFER */}
          {adminTab === 'delivery' && <BusinessSettingsManager initialSection="delivery" />}

          {/* TAB: FLOATING CONTACT WIDGET, LIVE CHAT, WHATSAPP, MESSENGER, CALL (Omnichannel Inbox) */}
          {adminTab === 'livechat' && <OmnichannelChatManager />}

          {/* TAB: ROLES & RBAC MATRIX (Component) */}
          {adminTab === 'roles' && <RolePermissionManager />}

          {/* TAB: SUPER ADMIN BUSINESS SETTINGS (Component) */}
          {adminTab === 'settings' && <BusinessSettingsManager initialSection="general" />}

          {/* TAB: CUSTOMER SUPPORT & HELP CENTER (Super Admin) */}
          {adminTab === 'helpcenter' && <HelpCenterManager />}

          {/* TAB: SECTION MANAGEMENT — নিশ্চিন্ত কেনাকাটা ও বিশ্বস্ত ডেলিভারি সেবা */}
          {adminTab === 'trustsection' && <TrustSectionManager />}

          {/* TAB: REPORTS & ANALYTICS */}
          {adminTab === 'reports' && (() => {
            const validOrders = activeOrders.filter(o => o.status !== 'Cancelled');
            const catSalesMap: Record<string, { name: string; amount: number }> = {};
            let totalRevenueFromCategories = 0;

            validOrders.forEach(ord => {
              ord.items.forEach(item => {
                const cat = item.product.category || 'other';
                const catName = item.product.categoryBn || item.product.category || 'অন্যান্য';
                const lineUnitPrice =
                  typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
                    ? item.unitPrice
                    : item.product.price || 0;
                const itemTotal = lineUnitPrice * (item.quantity || 1);
                totalRevenueFromCategories += itemTotal;
                if (!catSalesMap[cat]) {
                  catSalesMap[cat] = { name: catName, amount: 0 };
                }
                catSalesMap[cat].amount += itemTotal;
              });
            });

            const categoryStats = Object.entries(catSalesMap)
              .map(([catKey, data]) => {
                const percent =
                  totalRevenueFromCategories > 0
                    ? Math.round((data.amount / totalRevenueFromCategories) * 100)
                    : 0;
                return { catKey, name: data.name, amount: data.amount, percent };
              })
              .sort((a, b) => b.amount - a.amount);

            return (
              <div className="bg-white rounded-xl p-6 border border-[#e6e3dd] space-y-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base text-[#111827]">
                      {t('বিক্রয় পারফরম্যান্স ও রিপোর্ট', 'Sales Performance & Reports')}
                    </h3>
                    <p className="text-[#6b7280] text-xs">
                      {t('বাস্তব অর্ডার অনুযায়ী ক্যাটাগরি ভিত্তিক বিক্রয় ও রাজস্ব বিশ্লেষণ', 'Category-wise actual revenue breakdown from active orders')}
                    </p>
                  </div>
                  <button
                    onClick={handleExportCSV}
                    className="bg-[#15803d] hover:bg-[#166534] text-white font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>{t('CSV ডাউনলোড', 'Download CSV')}</span>
                  </button>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-[#6b7280]">
                    {t('ক্যাটাগরি ভিত্তিক প্রকৃত বিক্রয়:', 'Actual Sales by Category:')}
                  </h4>
                  {categoryStats.length === 0 ? (
                    <div className="py-8 text-center border border-dashed border-[#e6e3dd] rounded-xl">
                      <p className="text-sm font-bold text-[#374151]">
                        {t('কোনো সম্পন্ন বা সক্রিয় অর্ডারের ডেটা নেই', 'No active order data yet')}
                      </p>
                      <p className="text-xs text-[#6b7280] mt-1">
                        {t('কাস্টমার অর্ডার প্লেস করলে স্বয়ংক্রিয়ভাবে পরিসংখ্যান আপডেট হবে।', 'Metrics update automatically as real orders arrive.')}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 tabular-nums">
                      {categoryStats.map((stat, idx) => {
                        const colors = ['bg-[#15803d]', 'bg-[#111827]', 'bg-[#166534]', 'bg-[#4b5563]', 'bg-[#9f1239]'];
                        const barColor = colors[idx % colors.length];
                        return (
                          <div key={stat.catKey}>
                            <div className="flex justify-between font-semibold mb-1 text-[#111827]">
                              <span>{stat.name}</span>
                              <span>
                                {fmtNum(stat.percent)}% (<span className="price-highlight">{formatPrice(stat.amount)}</span>)
                              </span>
                            </div>
                            <div className="w-full bg-[#faf9f7] border border-[#e6e3dd] h-2.5 rounded-full overflow-hidden">
                              <div className={`${barColor} h-full`} style={{ width: `${stat.percent}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
            </>
          )}
        </main>
      </div>

      {/* Confirmation Dialog for Quick Order Actions (Confirm / Hold / Cancel) */}
      {confirmOrderAction && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={e => {
            if (e.target === e.currentTarget && !confirmActionBusy) setConfirmOrderAction(null);
          }}
        >
          <div role="dialog" aria-modal="true" className="bg-white rounded-xl border border-[#e6e3dd] max-w-md w-full p-5 space-y-3 text-xs">
            <h4 className="font-bold text-sm text-[#111827]">
              {confirmOrderAction.type === 'confirm'
                ? `অর্ডার #${confirmOrderAction.order.id} কনফার্ম করবেন?`
                : confirmOrderAction.type === 'hold'
                ? `অর্ডার #${confirmOrderAction.order.id} হোল্ডে রাখবেন?`
                : `অর্ডার #${confirmOrderAction.order.id} বাতিল করবেন?`}
            </h4>
            <p className="text-[#4b5563]">
              গ্রাহক: <strong className="text-[#111827]">{confirmOrderAction.order.customerName}</strong> · {formatPrice(confirmOrderAction.order.totalAmount)}
            </p>
            {confirmOrderAction.type !== 'confirm' && (
              <input
                type="text"
                value={confirmActionReason}
                onChange={e => setConfirmActionReason(e.target.value)}
                placeholder="কারণ লিখুন (ঐচ্ছিক)"
                className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#15803d]"
              />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={confirmActionBusy}
                onClick={() => setConfirmOrderAction(null)}
                className="bg-white border border-[#e6e3dd] text-[#374151] font-semibold px-3.5 py-2 rounded-lg cursor-pointer"
              >
                না
              </button>
              <button
                type="button"
                disabled={confirmActionBusy}
                onClick={handleExecuteOrderAction}
                className={`text-white font-semibold px-4 py-2 rounded-lg cursor-pointer disabled:opacity-50 ${
                  confirmOrderAction.type === 'cancel'
                    ? 'bg-[#b91c1c] hover:bg-[#991b1b]'
                    : 'bg-[#15803d] hover:bg-[#166534]'
                }`}
              >
                {confirmActionBusy
                  ? 'সংরক্ষণ হচ্ছে...'
                  : confirmOrderAction.type === 'confirm'
                  ? 'হ্যাঁ, কনফার্ম করুন'
                  : confirmOrderAction.type === 'hold'
                  ? 'হ্যাঁ, হোল্ড করুন'
                  : 'হ্যাঁ, বাতিল করুন'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Product */}
      <ProductAddModal
        isOpen={showAddProductModal}
        onClose={() => setShowAddProductModal(false)}
        onSave={handleCreateProductAsync}
      />

      {/* Admin Specific Modals */}
      <OrderCallModal />
      <OrderEditModal />
      <CourierDispatchModal />
      <ShippingLabelModal />

      {/* Rich Order Details Modal */}
      <OrderDetailsModal
        order={
          selectedOrderForDetails
            ? orders.find(o => o.id === selectedOrderForDetails.id) || selectedOrderForDetails
            : null
        }
        onClose={() => setSelectedOrderForDetails(null)}
      />

      {/* Super Admin Bulk Soft Delete Confirmation Modal */}
      {showBulkDeleteOrdersModal && isSuperAdminRole && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#fecaca] max-w-md w-full p-5 space-y-3.5 text-xs">
            <div className="flex items-start gap-2.5 text-[#b91c1c]">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm">
                  {t(
                    `${fmtNum(selectedOrderIds.length)}টি অর্ডার আর্কাইভে সরাতে চান?`,
                    `Move ${selectedOrderIds.length} orders to archive?`
                  )}
                </h4>
                <p className="text-[#4b5563] mt-1">
                  {t(
                    'এগুলো সাধারণ তালিকা ও সেলস রিপোর্ট থেকে সরানো হবে, কিন্তু সুপার অ্যাডমিন আর্কাইভে সংরক্ষিত থাকবে এবং যেকোনো সময় রিস্টোর করা যাবে।',
                    'These will be removed from active lists and sales reports, preserved in the Super Admin Archive for restoration.'
                  )}
                </p>
              </div>
            </div>

            <div className="max-h-36 overflow-y-auto bg-[#faf9f7] border border-[#e6e3dd] rounded-lg p-2.5 space-y-1">
              {orders
                .filter(o => selectedOrderIds.includes(o.id))
                .map(o => (
                  <div key={o.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold text-[#111827]">#{o.id}</span>
                    <span className="text-[#374151] truncate">{o.customerName}</span>
                  </div>
                ))}
            </div>

            <input
              type="text"
              value={bulkDeleteReason}
              onChange={e => setBulkDeleteReason(e.target.value)}
              placeholder={t('আর্কাইভ করার কারণ (ঐচ্ছিক)', 'Reason for archiving (optional)')}
              className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-lg px-3 py-2"
            />

            <label className="flex items-center gap-2 cursor-pointer text-[#991b1b]">
              <input
                type="checkbox"
                checked={bulkDeleteConfirmCheck}
                onChange={e => setBulkDeleteConfirmCheck(e.target.checked)}
                className="accent-[#b91c1c]"
              />
              <span>{t('আমি নিশ্চিত যে এই অর্ডারগুলো আর্কাইভে সরাতে চাই', 'I confirm moving these orders to archive')}</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkDeleteOrdersModal(false)}
                className="bg-white border border-[#e6e3dd] text-[#374151] font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                {t('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={!bulkDeleteConfirmCheck || bulkDeletingOrders}
                onClick={handleBulkSoftDeleteConfirm}
                className="bg-[#b91c1c] hover:bg-[#991b1b] text-white font-semibold px-4 py-2 rounded-lg cursor-pointer disabled:opacity-40"
              >
                {bulkDeletingOrders ? t('আর্কাইভ হচ্ছে...', 'Archiving...') : t('আর্কাইভে সরান', 'Move to Archive')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Edit Modal */}
      <ProductEditModal
        product={productToEdit}
        isOpen={Boolean(productToEdit)}
        onClose={() => setProductToEdit(null)}
        onSave={handleSaveProductEdit}
      />

      {/* Product Delete Modal */}
      <ProductDeleteModal
        product={productToDelete}
        isOpen={Boolean(productToDelete)}
        onClose={() => setProductToDelete(null)}
        onConfirm={handleConfirmProductDelete}
      />

      {/* Bulk Product Edit Modal */}
      <BulkProductEditModal
        products={products.filter(p => selectedProductIds.includes(p.id))}
        isOpen={showBulkEditModal}
        onClose={() => setShowBulkEditModal(false)}
        onSave={handleBulkEditSave}
      />

      {/* Bulk Product Delete Modal */}
      <BulkProductDeleteModal
        products={products.filter(p => selectedProductIds.includes(p.id))}
        isOpen={showBulkDeleteModal}
        onClose={() => setShowBulkDeleteModal(false)}
        onConfirm={handleBulkDeleteConfirm}
      />

      {/* Admin Toast Notification */}
      {adminToast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center space-x-2.5 text-white px-4 py-3 rounded-xl shadow-md border text-xs animate-in slide-in-from-bottom-5 ${
            adminToast.type === 'error'
              ? 'bg-[#b91c1c] border-[#991b1b]'
              : 'bg-[#111827] border-[#374151]'
          }`}
        >
          {adminToast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="font-semibold">{adminToast.message}</span>
          <button
            onClick={() => setAdminToast(null)}
            className="text-gray-300 hover:text-white p-0.5 cursor-pointer ml-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
