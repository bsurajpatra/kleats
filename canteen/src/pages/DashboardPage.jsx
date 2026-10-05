import React, { useState, useEffect } from 'react';

// --- Component Imports ---
import Layout from '../components/Layout';
import LiveOrderFeed from '../components/LiveOrderFeed';
import TopSellingItems from '../components/TopSellingItems';
import OrderDetailModal from '../components/OrderDetailModal';
import { fetchCanteenProfile, updateCanteenProfile } from '../api/profile';

const DashboardPage = ({ onLogout, navigateTo, currentPage }) => {
  const [dashboardData, setDashboardData] = useState({
    metrics: { todaySales: 0, todayOrders: 0, monthlySales: 0, totalSales: 0 },
    liveOrders: [],
    topSellingItems: []
  });
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isStoreOpen, setIsStoreOpen] = useState(true);
  const [isTogglingStore, setIsTogglingStore] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  useEffect(() => {
    fetchCanteenProfile()
      .then((data) => {
        if (data && typeof data.isOpen === 'boolean') {
          setIsStoreOpen(data.isOpen);
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleStoreOpen = async () => {
    if (isTogglingStore) return;
    const nextState = !isStoreOpen;
    setIsStoreOpen(nextState);
    setIsTogglingStore(true);
    try {
      await updateCanteenProfile({ isOpen: nextState });
      setToastMessage({
        text: `Live ordering is now ${nextState ? 'ACTIVE' : 'PAUSED'}`,
        isError: false
      });
    } catch (err) {
      setIsStoreOpen(!nextState); // revert
      setToastMessage({
        text: err?.message || 'Failed to update store status',
        isError: true
      });
    } finally {
      setIsTogglingStore(false);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  const handleSelectOrder = (order) => {
    const normalized = {
      ...order,
      id: order.id,
      orderId: order.orderId ?? order.id,
      transactionId: order.transactionId ?? order.transaction_id ?? order.transaction ?? order.txnId ?? null,
      customer: order.customer,
      type: order.type,
      orderType: order.orderType || (order.type === 'Parcel' ? 'pickup' : 'dinein'),
      orderTime: order.orderTime ?? order.date ?? order.createdAt ?? null,
      deliveryTime: order.deliveryTime ?? order.expectedDeliveryTime ?? null,
      total: order.total,
      parcelPrice: order.parcelPrice,
      items: Array.isArray(order.items) ? order.items.map(it => ({
        id: it.itemId ?? it.id ?? Math.random().toString(36).slice(2,8),
        name: it.name ?? it.ItemName ?? `#${it.itemId ?? it.id}`,
        price: it.price ?? it.Price ?? 0,
        quantity: it.quantity ?? it.qty ?? 1,
      })) : [],
    };
    setSelectedOrder(normalized);
  };

  const handleCloseModal = () => {
    setSelectedOrder(null);
  };

  const parseItemsField = (itemsField) => {
    if (!itemsField) return [];
    if (Array.isArray(itemsField)) return itemsField;
    if (typeof itemsField === 'string') {
      try { return JSON.parse(itemsField); } catch { return []; }
    }
    return [];
  };

  const computeTotalFromItems = (items, parcelPrice) => {
    if (!Array.isArray(items)) return parseFloat(parcelPrice || 0) || 0;
    const sum = items.reduce((s, it) => {
      const price = parseFloat(it.Price ?? it.price ?? it.rate ?? 0) || 0;
      const qty = parseFloat(it.qty ?? it.quantity ?? it.count ?? 1) || 1;
      return s + price * qty;
    }, 0);
    return sum + (parseFloat(parcelPrice || 0) || 0);
  };

  const fetchLiveRevenue = async () => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const url = `${base}/api/Canteen/order/delivered?offset=0&limit=1000`;
      const token = localStorage.getItem('authToken');
      const headers = token ? { Authorization: token } : {};
      const res = await fetch(url, { headers });
      const text = await res.text();
      let body = null;
      try { body = text ? JSON.parse(text) : null; } catch { body = text; }
      if (!res.ok) return;

      let list = [];
      if (Array.isArray(body)) list = body;
      else if (Array.isArray(body?.orders)) list = body.orders;
      else if (Array.isArray(body?.data)) list = body.data;
      else { const arr = Object.values(body || {}).find(v => Array.isArray(v)); if (arr) list = arr; }

      const now = new Date();
      const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
      let todaySales = 0, monthlySales = 0, totalSales = 0, todayOrders = 0;

      list.forEach(o => {
        const t = o.orderTime ?? o.order_time ?? o.createdAt ?? null;
        const date = t ? new Date(t) : null;
        const items = parseItemsField(o.items ?? o.orderItems ?? o.itemsJson);
        const parcel = parseFloat(o.parcelPrice ?? o.parcel_price ?? o.deliveryCharge ?? 0) || 0;
        const total = parseFloat(o.totalAmount ?? o.total ?? computeTotalFromItems(items, parcel)) || 0;
        
        totalSales += total;
        if (date) {
          const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
          if (key === todayKey) {
            todaySales += total;
            todayOrders += 1;
          }
          if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()) {
            monthlySales += total;
          }
        }
      });

      setDashboardData(prev => ({
        ...prev,
        metrics: { todaySales, monthlySales, totalSales, todayOrders }
      }));
    } catch (err) {
      console.debug('Failed to compute live revenue metrics in Dashboard', err);
    }
  };

  const fetchPaidOrders = async () => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const url = `${base}/api/Canteen/order/paid?offset=0&limit=50`;
      const token = localStorage.getItem('authToken');
      const headers = token ? { Authorization: token } : {};

      const res = await fetch(url, { method: 'GET', headers });
      const text = await res.text();
      let body = null;
      try { body = text ? JSON.parse(text) : null; } catch { body = text; }

      const list = Array.isArray(body?.orders) ? body.orders : (Array.isArray(body?.data) ? body.data : (Array.isArray(body) ? body : []));

      // collect unique userIds to fetch names in bulk
      const userIdSet = new Set();
      list.forEach(o => {
        const uid = o.userId ?? o.user_id ?? (o.user && (o.user.id || o.userId));
        if (uid !== undefined && uid !== null) userIdSet.add(uid);
      });

      const userMap = new Map();
      if (userIdSet.size) {
        await Promise.all(Array.from(userIdSet).map(async (uid) => {
          try {
            const uurl = `${base}/api/Canteen/user/get-user-details?userId=${encodeURIComponent(uid)}`;
            const r = await fetch(uurl, { headers });
            const t = await r.text();
            let b = null;
            try { b = t ? JSON.parse(t) : null; } catch { b = t; }
            let name = null;
            if (b) {
              if (b.name) name = b.name;
              else if (b.username) name = b.username;
              else if (b.data && (b.data.name || b.data.username)) name = b.data.name || b.data.username;
              else if (b.data && b.data.user && (b.data.user.name || b.data.user.username)) name = b.data.user.name || b.data.user.username;
            }
            userMap.set(uid, name || `#${uid}`);
          } catch (err) {
            userMap.set(uid, `#${uid}`);
          }
        }));
      }

      // Collect unique itemIds to fetch item names in bulk
      const itemIdSet = new Set();
      list.forEach(o => {
        const rawItems = o.items ?? o.orderItems ?? o.order_items ?? o.cart ?? o.line_items ?? [];
        if (Array.isArray(rawItems)) rawItems.forEach(it => {
          const iid = it.itemId ?? it.id ?? it.ItemId ?? it.ItemID ?? null;
          if (iid !== undefined && iid !== null) itemIdSet.add(String(iid));
        });
      });

      const itemMap = new Map();
      if (itemIdSet.size) {
        await Promise.all(Array.from(itemIdSet).map(async (iid) => {
          try {
            const iurl = `${base}/api/explore/item?item_id=${encodeURIComponent(iid)}`;
            const r = await fetch(iurl, { headers });
            const t = await r.text();
            let b = null;
            try { b = t ? JSON.parse(t) : null; } catch { b = t; }
            let iname = null;
            if (b) {
              if (b.ItemName) iname = b.ItemName;
              else if (b.name) iname = b.name;
              else if (b.data && (b.data.ItemName || b.data.name)) iname = b.data.ItemName || b.data.name;
              else if (b.data && b.data.item && (b.data.item.ItemName || b.data.item.name)) iname = b.data.item.ItemName || b.data.item.name;
            }
            itemMap.set(String(iid), iname || `#${iid}`);
          } catch (err) {
            itemMap.set(String(iid), `#${iid}`);
          }
        }));
      }

      // Map and filter actionable orders (payment charged and not delivered/cancelled)
      const actionable = (list || []).map(o => {
        const orderId = o.orderId ?? o.id ?? o.order_id ?? (o.transactionId ? `ORD-${o.transactionId}` : null);
        const txn = o.transactionId ?? o.transaction_id ?? o.transaction ?? o.txnId ?? o.transactionId ?? null;
        const uid = o.userId ?? o.user_id ?? (o.user && (o.user.id || o.userId));
        const customerFromPayload = (o.user && (o.user.name || o.user.username)) || o.customerName || o.userName || o.customer || 'Guest';
        const customer = (uid && userMap.has(uid)) ? userMap.get(uid) : customerFromPayload;
        const statusRaw = String(o.status ?? o.orderStatus ?? o.statusText ?? '').toLowerCase();
        const paymentStatus = String(o.paymentStatus ?? o.payment_status ?? '').toLowerCase();

        const isCharged = /charg|paid|success|settled/.test(paymentStatus);
        const isDeliveredLike = /deliv|deliver|delivered|completed|cancel|refun|refunded/.test(statusRaw);
        const actionableFlag = isCharged && !isDeliveredLike;

        const displayStatus = actionableFlag ? 'Preparing' : statusRaw || '';
        const type = /parcel|pickup|takeaway|takeway/i.test(o.orderType || o.type || '') ? 'Parcel' : 'Dine-in';
        const orderTime = o.orderTime ?? o.createdAt ?? o.created_at ?? o.placedAt ?? null;
        const deliveryTime = o.deliveryTime ?? o.expectedDeliveryTime ?? null;
        const rawItems = o.items ?? o.orderItems ?? o.order_items ?? o.cart ?? o.line_items ?? [];
        const items = Array.isArray(rawItems) ? rawItems.map(it => {
          const iid = it.itemId ?? it.id ?? it.ItemId ?? it.ItemID ?? Math.random().toString(36).slice(2,8);
          const key = String(iid);
          const resolvedName = it.name ?? it.ItemName ?? itemMap.get(key) ?? `#${iid}`;
          return {
            id: iid,
            name: resolvedName,
            price: parseFloat(it.price ?? it.Price ?? it.rate ?? 0) || 0,
            quantity: it.quantity ?? it.qty ?? it.Quantity ?? 1,
          };
        }) : [];

        const itemsTotal = items.reduce((s, it) => s + (it.price * it.quantity), 0);
        const parcelPrice = Number(o.parcelPrice || 0);
        const total = Number(o.totalAmount || o.total || (itemsTotal + parcelPrice));

        return {
          id: orderId || `#${o.id || Math.random().toString(36).slice(2,8)}`,
          orderId: o.orderId ?? orderId,
          transactionId: txn,
          customer,
          status: displayStatus,
          type,
          orderType: o.orderType || (type === 'Parcel' ? 'pickup' : 'dinein'),
          orderTime,
          deliveryTime,
          items,
          total,
          parcelPrice,
          _actionable: actionableFlag,
        };
      }).filter(o => o._actionable);

      setDashboardData(prev => ({ ...prev, liveOrders: actionable }));
    } catch (err) {
      console.error('fetchPaidOrders error', err);
    }
  };

  const fetchTopSelling = async () => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const token = localStorage.getItem('authToken');
      const headers = token ? { Authorization: token } : {};
      const res = await fetch(`${base}/api/explore/get/popular-items`, { headers, method: 'GET' });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = null; }
      if (!res.ok || data?.code !== 1) return;
      const list = Array.isArray(data.data) ? data.data : [];
      const sorted = [...list].sort((a,b) => (b.totalQuantity || 0) - (a.totalQuantity || 0) || (b.orderCount || 0) - (a.orderCount || 0));
      const mapped = sorted.map(entry => ({
        name: entry.item?.ItemName || entry.item?.name || `#${entry.itemId}`,
        count: entry.totalQuantity ?? 0,
        orderCount: entry.orderCount ?? 0,
        itemId: entry.itemId
      }));
      setDashboardData(prev => ({ ...prev, topSellingItems: mapped.slice(0, 10) }));
    } catch (err) {
      console.error('fetchTopSelling error', err);
    }
  };

  // --- Handlers for Modal Actions ---
  const handleUpdateOrderStatus = async (identifier, newStatus) => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const url = `${base}/api/Canteen/order/${encodeURIComponent(identifier)}/status`;
      const token = localStorage.getItem('authToken');
      const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) };

      const resp = await fetch(url, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: newStatus }),
      });

      if (!resp.ok) {
        const text = await resp.text();
        console.error('Failed to update order status', resp.status, text);
        alert(`Failed to update order: ${text || resp.status}`);
      } else {
        fetchPaidOrders();
        fetchLiveRevenue();
      }
      handleCloseModal();
    } catch (err) {
      console.error('handleUpdateOrderStatus error', err);
      handleCloseModal();
    }
  };

  useEffect(() => {
    fetchPaidOrders();
    fetchTopSelling();
    fetchLiveRevenue();
    const interval = setInterval(fetchPaidOrders, 15000);
    const revenueInterval = setInterval(fetchLiveRevenue, 30000);
    const popularInterval = setInterval(fetchTopSelling, 60000);
    return () => {
      clearInterval(interval);
      clearInterval(revenueInterval);
      clearInterval(popularInterval);
    };
  }, []);

  return (
    <Layout 
      metrics={dashboardData.metrics} 
      onLogout={onLogout} 
      navigateTo={navigateTo} 
      currentPage={currentPage}
    >
      <div className="space-y-6">
        {/* Standard Page Header with Live Accepting Orders Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">Dashboard</h1>
            <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
              Overview of today's kitchen operations, active orders & revenue
            </p>
          </div>

          {/* Quick Store Open/Close Toggle */}
          <div className="flex items-center gap-3 bg-white border border-gray-200/80 px-4 py-2.5 rounded-xl shadow-sm self-start sm:self-auto">
            <div>
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${isStoreOpen ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                <p className="text-xs font-bold text-gray-800">
                  {isStoreOpen ? 'Accepting Orders' : 'Ordering Paused'}
                </p>
              </div>
              <p className="text-[11px] text-gray-400">
                {isStoreOpen ? 'Live ordering active' : 'Click switch to resume'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleStoreOpen}
              disabled={isTogglingStore}
              title={isStoreOpen ? 'Pause live incoming orders' : 'Resume live incoming orders'}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                isStoreOpen ? 'bg-emerald-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  isStoreOpen ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Live Status Toast Banner */}
        {toastMessage && (
          <div className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between transition-all ${
            toastMessage.isError ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}>
            <span>{toastMessage.text}</span>
            <button onClick={() => setToastMessage(null)} className="text-gray-400 hover:text-gray-600 font-bold ml-2">×</button>
          </div>
        )}

        {/* Live Revenue & Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Today's Revenue */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Today's Revenue</span>
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="mt-2">
              <div className="text-2xl font-black text-gray-900">
                ₹{Number(dashboardData.metrics.todaySales || 0).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-gray-400 mt-1 font-medium flex items-center gap-1.5">
                <span className="text-red-600 font-semibold">{dashboardData.metrics.todayOrders || 0} orders</span>
                <span>delivered today</span>
              </div>
            </div>
          </div>

          {/* Monthly Revenue */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Monthly Revenue</span>
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
            </div>
            <div className="mt-2">
              <div className="text-2xl font-black text-gray-900">
                ₹{Number(dashboardData.metrics.monthlySales || 0).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-gray-400 mt-1 font-medium">
                Delivered this month
              </div>
            </div>
          </div>

          {/* Total All-Time Revenue */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Total Revenue</span>
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
            </div>
            <div className="mt-2">
              <div className="text-2xl font-black text-gray-900">
                ₹{Number(dashboardData.metrics.totalSales || 0).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-gray-400 mt-1 font-medium">
                All-time delivered sales
              </div>
            </div>
          </div>

          {/* Live Active Orders */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Active Orders</span>
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
            </div>
            <div className="mt-2">
              <div className="text-2xl font-black text-gray-900 flex items-center gap-2">
                <span>{dashboardData.liveOrders.length}</span>
                {dashboardData.liveOrders.length > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                )}
              </div>
              <div className="text-xs text-gray-400 mt-1 font-medium">
                Preparing in kitchen now
              </div>
            </div>
          </div>
        </div>

        {/* Live Orders Feed & Top Selling Items */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <LiveOrderFeed 
              orders={dashboardData.liveOrders} 
              onSelectOrder={handleSelectOrder}
            />
          </div>
          <div className="lg:col-span-1">
            <TopSellingItems items={dashboardData.topSellingItems} />
          </div>
        </div>
      </div>

      {/* Conditionally render the modal */}
      {selectedOrder && (
        <OrderDetailModal 
          order={selectedOrder}
          onClose={handleCloseModal}
          onComplete={() => handleUpdateOrderStatus(selectedOrder.transactionId ?? selectedOrder.id, 'Completed')}
          onCancel={() => handleUpdateOrderStatus(selectedOrder.transactionId ?? selectedOrder.id, 'Cancelled')}
        />
      )}
    </Layout>
  );
};

export default DashboardPage;
