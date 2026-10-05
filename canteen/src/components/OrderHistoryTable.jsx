import React, { useState } from 'react';
import { getToken } from '../api/auth';
import { formatOrderDateTime } from '../utils/timeUtils';

// Simple in-memory cache for usernames
export const usernameCache = new Map();

const UserIdCell = ({ userId }) => {
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState(() => {
    const v = usernameCache.get(userId);
    if (!v) return null;
    return typeof v === 'string' ? v : (v.name || `#${userId}`);
  });

  const fetchName = async () => {
    if (usernameCache.has(userId)) {
      const cached = usernameCache.get(userId);
      const display = (typeof cached === 'string') ? cached : (cached?.name || `#${userId}`);
      setName(display);
      return cached;
    }
    setLoading(true);
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const token = getToken();
      const headers = token ? { Authorization: token } : {};
      const url = `${base}/api/Canteen/user/get-user-details?userId=${encodeURIComponent(userId)}`;
      const res = await fetch(url, { headers });
      const text = await res.text();
      let body = null;
      try { body = text ? JSON.parse(text) : null; } catch { body = text; }
      let found = null;
      if (body) {
        if (body.name) found = body.name;
        else if (body.username) found = body.username;
        else if (body.data && (body.data.name || body.data.username)) found = body.data.name || body.data.username;
        else if (body.data && body.data.user && (body.data.user.name || body.data.user.username)) found = body.data.user.name || body.data.user.username;
      }
      const finalName = found || `#${userId}`;
      const details = (body && body.data) ? {
        name: (body.data.name || found),
        email: body.data.email || body.email || null,
        phoneNo: body.data.phoneNo || body.phoneNo || body.data.phone || null,
        role: body.data.role || body.role || null,
        DayOrHos: body.data.DayOrHos || body.DayOrHos || null
      } : { name: finalName, email: body?.email || null, phoneNo: body?.phoneNo || null, role: body?.role || null, DayOrHos: body?.DayOrHos || null };
      usernameCache.set(userId, details);
      setName(details.name || finalName);
      return details;
    } catch (err) {
      console.warn('failed to fetch username', err);
      const fallback = `#${userId}`;
      usernameCache.set(userId, { name: fallback });
      setName(fallback);
      return fallback;
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      if (!name && userId) await fetchName();
    })();
    return () => { mounted = false; };
  }, [userId]);

  return (
    <span className="text-sm font-medium text-gray-900">
      {loading ? <span className="text-gray-400">…</span> : (name || `#${userId}`)}
    </span>
  );
};

const StatusBadge = ({ status }) => {
  const s = String(status || '').toLowerCase();
  let cls = 'bg-blue-50 text-blue-700 ring-blue-100';
  let label = status || 'Pending';

  if (s.includes('deliv') || s.includes('complet')) {
    cls = 'bg-emerald-50 text-emerald-700 ring-emerald-100';
    label = 'Delivered';
  } else if (s.includes('cancel') || s.includes('refun') || s.includes('reject')) {
    cls = 'bg-red-50 text-red-700 ring-red-100';
    label = 'Cancelled';
  } else if (s.includes('charg') || s.includes('paid') || s.includes('success')) {
    cls = 'bg-amber-50 text-amber-700 ring-amber-100';
    label = 'Paid';
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold ring-1 ring-inset ${cls}`}>
      {label}
    </span>
  );
};

const OrderHistoryTable = ({ orders, onSelectOrder }) => {
  const sortedOrders = React.useMemo(() => {
    return [...(orders || [])].sort((a, b) => {
      const timeA = a.date ? new Date(a.date).getTime() : (a.orderTime ? new Date(a.orderTime).getTime() : 0);
      const timeB = b.date ? new Date(b.date).getTime() : (b.orderTime ? new Date(b.orderTime).getTime() : 0);
      if (timeB !== timeA) return timeB - timeA;
      const idA = parseInt(a.orderId ?? a.id, 10) || 0;
      const idB = parseInt(b.orderId ?? b.id, 10) || 0;
      return idB - idA;
    });
  }, [orders]);

  if (!sortedOrders || sortedOrders.length === 0) {
    return (
      <div className="py-16 text-center">
        <svg className="mx-auto h-10 w-10 text-gray-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
        <p className="text-sm text-gray-400">No orders found for the selected filters.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100">
            <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide pl-1">Order</th>
            <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">Placed At</th>
            <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">Expected Slot</th>
            <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">Customer</th>
            <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">Items</th>
            <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">Type</th>
            <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">Amount</th>
            <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">Status</th>
            <th className="pb-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {sortedOrders.map((order) => {
            const itemsSubtotal = (order.items || []).reduce((s, it) => {
              const qty = parseFloat(it.quantity ?? it.qty ?? it.count ?? 1) || 1;
              const unit = parseFloat(it.price ?? it.Price ?? it.rate ?? 0) || 0;
              return s + unit * qty;
            }, 0);
            const parcel = parseFloat(order.parcelPrice || 0) || 0;
            const total = Number(order.total || itemsSubtotal + parcel);

            const isPickup = /pick|pickup|takeaway|parcel/i.test(String(order.orderType || ''));

            const itemLines = (order.items || []).map((it, idx) => {
              const name = it.name ?? it.ItemName ?? it.itemName ?? `#${it.itemId ?? it.ItemId ?? it.id ?? idx}`;
              const qty = parseFloat(it.quantity ?? it.qty ?? it.count ?? 1) || 1;
              return `${name} ×${qty}`;
            });
            if (isPickup && parcel > 0) itemLines.push(`Parcel ×1`);

            return (
              <tr key={order.id || order.orderId || order.transactionId} className="hover:bg-gray-50/60 transition-colors group">
                {/* Order ID */}
                <td className="py-3.5 pl-1 pr-4">
                  <span className="font-mono text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded font-bold">
                    #{String(order.orderId ?? order.id ?? '').slice(-8) || '—'}
                  </span>
                </td>

                {/* Placed At (Date & Time) */}
                <td className="py-3.5 pr-4 whitespace-nowrap">
                  <div className="text-gray-900 font-semibold text-xs">
                    {order.orderTime || order.date ? new Date(order.orderTime || order.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                  </div>
                  <div className="text-gray-500 text-[11px] font-medium mt-0.5">
                    {order.orderTime || order.date ? new Date(order.orderTime || order.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : ''}
                  </div>
                </td>

                {/* Expected Slot (User selected Date & Time) */}
                <td className="py-3.5 pr-4 whitespace-nowrap">
                  {order.deliveryTime ? (
                    <div>
                      <div className="text-gray-900 font-semibold text-xs">
                        {formatOrderDateTime(order.deliveryTime)}
                      </div>
                      <div className="text-gray-400 text-[11px] font-medium mt-0.5">
                        Selected slot
                      </div>
                    </div>
                  ) : (
                    <span className="text-gray-400 text-xs italic">Immediate</span>
                  )}
                </td>

                {/* Customer */}
                <td className="py-3.5 pr-4">
                  {order.userId
                    ? <UserIdCell userId={order.userId} />
                    : <span className="text-gray-400 text-sm">Guest</span>}
                </td>

                {/* Items */}
                <td className="py-3.5 pr-4 max-w-[180px]">
                  <div className="text-xs text-gray-600 leading-relaxed">
                    {itemLines.length > 0 ? (
                      <>
                        <span>{itemLines[0]}</span>
                        {itemLines.length > 1 && (
                          <span className="text-gray-400 ml-1">+{itemLines.length - 1} more</span>
                        )}
                      </>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </div>
                </td>

                {/* Type */}
                <td className="py-3.5 pr-4 whitespace-nowrap">
                  <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 border border-gray-200">
                    {isPickup ? 'Pickup' : 'Dine-in'}
                  </span>
                </td>

                {/* Amount */}
                <td className="py-3.5 pr-4 whitespace-nowrap">
                  <span className="font-semibold text-gray-900">₹{total.toFixed(2)}</span>
                </td>

                {/* Status */}
                <td className="py-3.5 pr-4">
                  <StatusBadge status={order.status || order.paymentStatus} />
                </td>

                {/* Action */}
                <td className="py-3.5">
                  {onSelectOrder && (
                    <button
                      onClick={() => onSelectOrder(order)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1 text-xs font-medium text-gray-600 bg-white border border-gray-200 hover:border-gray-300 hover:bg-gray-50 rounded-lg shadow-sm"
                    >
                      View
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default OrderHistoryTable;