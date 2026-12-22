import React, { useEffect, useState } from 'react';
import {
  Archive,
  RotateCcw,
  Trash2,
  ShieldCheck,
  History,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { Order } from '../../types';

export const OrderArchivePanel: React.FC = () => {
  const {
    orders,
    orderAuditLogs,
    refreshOrderAuditLogs,
    restoreOrders,
    permanentDeleteOrder,
    currentRole,
    adminUser,
    formatPrice,
    showToast,
  } = useShop();

  const [subView, setSubView] = useState<'archive' | 'audit'>('archive');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [permDeleteTarget, setPermDeleteTarget] = useState<Order | null>(null);
  const [permDeleteConfirmText, setPermDeleteConfirmText] = useState('');
  const [permDeleteReason, setPermDeleteReason] = useState('');
  const [working, setWorking] = useState(false);

  const isSuperAdmin = (adminUser?.role || currentRole) === 'SUPER_ADMIN';

  useEffect(() => {
    if (isSuperAdmin) {
      refreshOrderAuditLogs().catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin]);

  if (!isSuperAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center text-xs text-rose-800 font-semibold">
        শুধুমাত্র সুপার অ্যাডমিন আর্কাইভ এবং অডিট লগ দেখতে ও পরিচালনা করতে পারেন।
      </div>
    );
  }

  const archivedOrders = orders.filter(o => o.isDeleted === true);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleBulkRestore = async () => {
    if (selectedIds.length === 0) return;
    setWorking(true);
    try {
      const res = await restoreOrders(selectedIds);
      if (res.success) {
        setSelectedIds([]);
      } else {
        showToast(res.error || 'পুনরুদ্ধার করা যায়নি।', 'error');
      }
    } finally {
      setWorking(false);
    }
  };

  const handleSingleRestore = async (id: string) => {
    setWorking(true);
    try {
      const res = await restoreOrders([id]);
      if (!res.success) {
        showToast(res.error || 'পুনরুদ্ধার করা যায়নি।', 'error');
      }
    } finally {
      setWorking(false);
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!permDeleteTarget || permDeleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setWorking(true);
    try {
      const res = await permanentDeleteOrder(permDeleteTarget.id, permDeleteReason);
      if (res.success) {
        setPermDeleteTarget(null);
        setPermDeleteConfirmText('');
        setPermDeleteReason('');
        setSelectedIds(prev => prev.filter(x => x !== permDeleteTarget.id));
      } else {
        showToast(res.error || 'স্থায়ীভাবে মুছতে সমস্যা হয়েছে।', 'error');
      }
    } finally {
      setWorking(false);
    }
  };

  const formatActionLabel = (action: string) => {
    switch (action) {
      case 'soft_delete':
        return 'আর্কাইভ (Soft Delete)';
      case 'bulk_soft_delete':
        return 'বাল্ক আর্কাইভ';
      case 'restore':
        return 'পুনরুদ্ধার (Restore)';
      case 'permanent_delete':
        return 'স্থায়ী ডিলিট';
      case 'status_change':
        return 'স্ট্যাটাস পরিবর্তন';
      case 'note_updated':
        return 'নোট আপডেট';
      default:
        return action;
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-white border border-[#e6e3dd] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-extrabold text-sm text-[#111827] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#881337]" />
            <span>সুপার অ্যাডমিন: আর্কাইভ ও অডিট লগ</span>
          </h3>
          <p className="text-[11px] text-gray-500 mt-0.5">
            আর্কাইভ করা অর্ডারগুলো অ্যাক্টিভ সেলস রিপোর্টে হিসাব করা হয় না। গ্রাহকের অ্যাকাউন্ট বা পণ্য কখনো মুছে যায় না।
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSubView('archive')}
            className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
              subView === 'archive'
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-[#faf9f7] text-gray-700 border-[#e6e3dd]'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>আর্কাইভ ({archivedOrders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSubView('audit');
              refreshOrderAuditLogs().catch(() => {});
            }}
            className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
              subView === 'audit'
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-[#faf9f7] text-gray-700 border-[#e6e3dd]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>অডিট লগ ({orderAuditLogs.length})</span>
          </button>
        </div>
      </div>

      {subView === 'archive' ? (
        <div className="space-y-3">
          {selectedIds.length > 0 && (
            <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#15803d]">
                {selectedIds.length}টি আর্কাইভ অর্ডার নির্বাচিত
              </span>
              <button
                type="button"
                disabled={working}
                onClick={handleBulkRestore}
                className="bg-[#15803d] hover:bg-[#166534] text-white font-bold px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>সবগুলো রিস্টোর করুন</span>
              </button>
            </div>
          )}

          {archivedOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#e6e3dd] p-10 text-center space-y-1">
              <Archive className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="font-bold text-gray-700">আর্কাইভে কোনো অর্ডার নেই</p>
              <p className="text-[11px] text-gray-400">সফট ডিলিট করা পুরোনো অর্ডার এখানে সংরক্ষিত থাকবে।</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {archivedOrders.map(order => (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-rose-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(order.id)}
                      onChange={() => toggleSelect(order.id)}
                      className="mt-1 w-4 h-4 accent-[#881337] cursor-pointer"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#111827]">#{order.id}</span>
                        <span className="font-bold text-gray-800">{order.customerName}</span>
                        <span className="font-mono text-gray-500 tabular-nums">{order.phone}</span>
                        <span className="font-bold text-[#881337] tabular-nums">
                          {formatPrice(order.totalAmount)}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600">
                        আর্কাইভ করেছেন: <strong>{order.deletedBy || 'Super Admin'}</strong>
                        {order.deletedAt
                          ? ` • ${new Date(order.deletedAt).toLocaleString('en-GB')}`
                          : ''}
                      </p>
                      {order.deleteReason && (
                        <p className="text-[11px] text-rose-800">
                          কারণ: {order.deleteReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => handleSingleRestore(order.id)}
                      className="bg-[#f0fdf4] hover:bg-emerald-100 border border-[#bbf7d0] text-[#15803d] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>রিস্টোর</span>
                    </button>
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => {
                        setPermDeleteTarget(order);
                        setPermDeleteConfirmText('');
                        setPermDeleteReason('');
                      }}
                      className="bg-rose-50 hover:bg-rose-100 border border-rose-300 text-[#881337] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>স্থায়ী ডিলিট</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#e6e3dd] overflow-hidden">
          <div className="px-4 py-3 bg-[#faf9f7] border-b border-[#e6e3dd] flex items-center justify-between">
            <span className="font-bold text-[#111827]">অপরিবর্তনীয় অর্ডার অডিট ট্রেল</span>
            <button
              type="button"
              onClick={() => refreshOrderAuditLogs().catch(() => {})}
              className="text-[11px] font-bold text-[#881337] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>রিফ্রেশ</span>
            </button>
          </div>
          {orderAuditLogs.length === 0 ? (
            <div className="p-8 text-center text-gray-500">এখনো কোনো অডিট লগ রেকর্ড নেই।</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[#faf9f7] text-gray-600 border-b border-[#e6e3dd]">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">সময়</th>
                    <th className="py-2.5 px-3 font-bold">অর্ডার</th>
                    <th className="py-2.5 px-3 font-bold">কাজ</th>
                    <th className="py-2.5 px-3 font-bold">পরিবর্তন</th>
                    <th className="py-2.5 px-3 font-bold">পরিচালক</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e6e3dd]">
                  {orderAuditLogs.map(log => (
                    <tr key={log.id} className="hover:bg-[#faf9f7]/60">
                      <td className="py-2 px-3 font-mono text-gray-500 whitespace-nowrap tabular-nums">
                        {log.timestamp ? new Date(log.timestamp).toLocaleString('en-GB') : '-'}
                      </td>
                      <td className="py-2 px-3">
                        <span className="font-mono font-bold text-[#111827]">#{log.orderId}</span>
                        {log.customerName && (
                          <span className="block text-gray-500">{log.customerName}</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-bold text-[#881337] whitespace-nowrap">
                        {formatActionLabel(log.action)}
                      </td>
                      <td className="py-2 px-3 text-gray-700">
                        {log.previousValue ? `${log.previousValue} → ` : ''}
                        {log.newValue || '-'}
                        {log.reason && <span className="block text-gray-500">কারণ: {log.reason}</span>}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="font-semibold text-[#111827]">{log.actorName}</span>
                        <span className="block text-[10px] text-gray-500">{log.actorRole}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Strictly Guarded Permanent Delete Modal */}
      {permDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-rose-300 max-w-md w-full p-5 space-y-3.5 text-xs">
            <div className="flex items-start gap-2.5 text-[#881337]">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-extrabold text-sm">স্থায়ী ডিলিট — এটি আর ফেরানো যাবে না!</h4>
                <p className="text-gray-700 mt-1">
                  অর্ডার <strong className="font-mono">#{permDeleteTarget.id}</strong> ({permDeleteTarget.customerName}) ডেটাবেস থেকে স্থায়ীভাবে মুছে ফেলা হবে।
                </p>
              </div>
            </div>

            <input
              type="text"
              value={permDeleteReason}
              onChange={e => setPermDeleteReason(e.target.value)}
              placeholder="স্থায়ী ডিলিটের কারণ (ঐচ্ছিক)"
              className="w-full bg-[#faf9f7] border border-[#e6e3dd] rounded-xl px-3 py-2"
            />

            <div>
              <label className="block font-bold text-[#111827] mb-1">
                নিশ্চিত করতে নিচে ইংরেজিতে <strong className="font-mono text-[#881337]">DELETE</strong> লিখুন:
              </label>
              <input
                type="text"
                value={permDeleteConfirmText}
                onChange={e => setPermDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full bg-white border border-rose-300 rounded-xl px-3 py-2 font-mono uppercase focus:outline-none focus:border-[#881337]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPermDeleteTarget(null)}
                className="bg-[#faf9f7] border border-[#e6e3dd] text-gray-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={permDeleteConfirmText.trim().toUpperCase() !== 'DELETE' || working}
                onClick={handleConfirmPermanentDelete}
                className="bg-[#881337] text-white font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-40"
              >
                {working ? 'মুছে ফেলা হচ্ছে...' : 'স্থায়ীভাবে মুছে ফেলুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
