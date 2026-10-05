import React, { useState, useMemo, useEffect } from 'react';
import { getToken } from '../api/auth';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import Layout from '../components/Layout';
import OrderHistoryTable, { usernameCache as sharedUsernameCache } from '../components/OrderHistoryTable';
import OrderDetailModal from '../components/OrderDetailModal';

// --- Export helpers ---
const generatePdfFromOrders = async (orders, statusLabel = 'All') => {
  try {
    const doc = new jsPDF();
    const tableColumn = ['Order ID', 'Date', 'Customer', 'Status', 'Total (INR)'];
    const tableRows = [];
    orders.forEach(order => {
      tableRows.push([
        String(order.id),
        String(new Date(order.date).toLocaleDateString()),
        String(order.customer),
        String(order.status),
        String((order.total || 0).toFixed(2))
      ]);
    });
    const logoUrl = import.meta.env.VITE_LOGO_URL || '/KL-eats.png';
    let logoHeight = 0;
    try {
      const res = await fetch(logoUrl);
      if (res.ok) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const img = await new Promise((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = reject;
          i.crossOrigin = 'anonymous';
          i.src = objectUrl;
        });
        const renderWidth = 80;
        const aspect = img.naturalHeight / img.naturalWidth || 0.25;
        logoHeight = renderWidth * aspect;
        try { doc.addImage(img, 'PNG', 14, 10, renderWidth, logoHeight); }
        catch {
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          doc.addImage(dataUrl, 'PNG', 14, 10, renderWidth, logoHeight);
        }
        URL.revokeObjectURL(objectUrl);
      }
    } catch (e) { console.debug('Logo fetch failed', e); }
    const titleY = logoHeight ? 10 + logoHeight + 6 : 15;
    doc.text(`Order Report (${statusLabel})`, 14, titleY);
    autoTable(doc, { head: [tableColumn], body: tableRows, startY: titleY + 6 });
    doc.save(`orders-report-${Date.now()}.pdf`);
  } catch (err) {
    console.error('PDF export failed', err);
    alert('Failed to export PDF. See console.');
  }
};

const generateCsvFromOrders = (orders) => {
  const headers = ['OrderID', 'Placed At', 'Expected Slot', 'Customer', 'Type', 'Status', 'Total (INR)'];
  const csvContent = [
    headers.join(','),
    ...orders.map(o => [
      o.id,
      `"${o.orderTime || o.date ? new Date(o.orderTime || o.date).toLocaleString('en-IN') : ''}"`,
      `"${o.deliveryTime ? new Date(o.deliveryTime).toLocaleString('en-IN') : 'Immediate'}"`,
      `"${o.customer || 'Student'}"`,
      o.orderType || o.type || 'dinein',
      o.status,
      (o.total || 0).toFixed(2)
    ].join(','))
  ].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `orders-${Date.now()}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// --- Date helpers ---
const formatDateForInput = (date) => {
  const d = new Date(date);
  let month = '' + (d.getMonth() + 1);
  let day = '' + d.getDate();
  const year = d.getFullYear();
  if (month.length < 2) month = '0' + month;
  if (day.length < 2) day = '0' + day;
  return [year, month, day].join('-');
};

const normalizeFilterDate = (d) => {
  if (!d) return null;
  const s = String(d).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{2}[-\/]\d{2}[-\/]\d{4}$/.test(s)) {
    const parts = s.includes('/') ? s.split('/') : s.split('-');
    const [dd, mm, yyyy] = parts;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) return formatDateForInput(dt);
  return null;
};

const dummyMetrics = { todaySales: 0, todayOrders: 0, monthlySales: 0 };

// --- Status config ---
const STATUS_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'charged', label: 'Paid' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'refunded', label: 'Cancelled' },
];

const OrdersPage = ({ onLogout, navigateTo, currentPage }) => {
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [totalCount, setTotalCount] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);

  const [filters, setFilters] = useState({
    status: 'All',
    startDate: formatDateForInput(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)),
    endDate: formatDateForInput(new Date()),
    type: 'All',
  });

  const handleFilterChange = (name, value) => {
    setFilters(prev => ({ ...prev, [name]: value }));
    setPage(0);
  };

  const handleUpdateOrderStatus = async (identifier, newStatus) => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const url = `${base}/api/Canteen/order/${encodeURIComponent(identifier)}/status`;
      const token = getToken();
      const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) };
      const resp = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify({ status: newStatus }) });
      if (!resp.ok) {
        const text = await resp.text();
        alert(`Failed to update order: ${text || resp.status}`);
      } else {
        setSelectedOrder(null);
        setReloadTrigger(r => r + 1);
      }
    } catch (err) {
      console.error('handleUpdateOrderStatus error', err);
      setSelectedOrder(null);
    }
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

  const canonicalizeStatus = (val) => {
    if (val === null || typeof val === 'undefined') return '';
    if (typeof val === 'number') {
      if (val === 2) return 'delivered';
      if (val === 1) return 'charged';
      if (val === 0) return 'pending';
      if (val === 3) return 'refunded';
      return '';
    }
    const s = String(val).trim().toLowerCase();
    if (!s) return '';
    if (/^\d+$/.test(s)) {
      const n = parseInt(s, 10);
      if (n === 2) return 'delivered';
      if (n === 1) return 'charged';
      if (n === 0) return 'pending';
      if (n === 3) return 'refunded';
    }
    if (/deliver|complete|served|fulfilled/.test(s)) return 'delivered';
    if (/paid|charge|charged|success|settled/.test(s)) return 'charged';
    if (/pending|wait|created|initiated|inprogress|processing/.test(s)) return 'pending';
    if (/refund|refunded|reversed|cancel|cancelled|canceled/.test(s)) return 'refunded';
    return '';
  };

  const normalizeOrder = (o) => {
    const now = new Date();
    const orderId = o.orderId ?? o.order_id ?? o.id ?? null;
    const transactionId = o.transactionId ?? o.txnId ?? o.transaction_id ?? null;
    const status = (o.status ?? 'pending');
    const canteenId = o.canteenId ?? o.canteen_id ?? o.canteen ?? null;
    const orderTime = o.orderTime ?? o.order_time ?? o.order_created ?? o.orderCreated ?? o.createdAt ?? o.created_at ?? o.created ?? o.placedAt ?? o.placed_at ?? o.placed ?? now.toISOString();
    const deliveryTime = o.deliveryTime ?? o.delivery_time ?? o.expectedDeliveryTime ?? null;
    const userId = o.userId ?? o.user_id ?? (o.user && (o.user.id || o.userId)) ?? null;
    const items = parseItemsField(o.items ?? o.orderItems ?? o.itemsJson);
    const orderType = o.orderType ?? o.type ?? 'dinein';
    const parcelPrice = parseFloat(o.parcelPrice ?? o.parcel_price ?? o.deliveryCharge ?? 0) || 0;
    const paymentStatus = o.paymentStatus ?? (o.payment_status ?? 'PENDING');
    const customerName = (o.user && (o.user.name || o.user.fullName)) || o.customerName || o.userName || 'Guest';
    const total = parseFloat(o.totalAmount ?? o.total ?? computeTotalFromItems(items, parcelPrice)) || 0;
    return {
      orderId, transactionId, status, canteenId, orderTime, deliveryTime, userId,
      items, orderType, parcelPrice, paymentStatus,
      id: orderId ? String(orderId) : (transactionId ? String(transactionId) : `ORD-${Math.random().toString(36).substr(2, 8)}`),
      customer: customerName,
      date: orderTime ? new Date(orderTime) : now,
      total, raw: o
    };
  };

  useEffect(() => {
    let mounted = true;
    const STATUS_ENDPOINTS = {
      charged: '/api/Canteen/order/paid',
      delivered: '/api/Canteen/order/delivered'
    };

    const fetchOrdersForStatus = async (statusKey, startDate, endDate, offset = 0, limit = 50) => {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const token = getToken();
      const headers = token ? { Authorization: token } : {};
      if (!STATUS_ENDPOINTS[statusKey]) return [];
      let url = `${base}${STATUS_ENDPOINTS[statusKey]}?offset=${offset}&limit=${limit}`;
      if (statusKey === 'charged') {
        if (startDate) url += `&start=${encodeURIComponent(startDate)}`;
        if (endDate) url += `&end=${encodeURIComponent(endDate)}`;
      }
      const res = await fetch(url, { headers });
      const text = await res.text();
      let body = null;
      try { body = text ? JSON.parse(text) : null; } catch { body = text; }
      if (!res.ok) throw new Error(`${statusKey} fetch failed: ${res.status}`);
      let list = [];
      if (Array.isArray(body)) list = body;
      else if (Array.isArray(body?.orders)) list = body.orders;
      else if (Array.isArray(body?.data)) list = body.data;
      else if (Array.isArray(body?.result)) list = body.result;
      else { const arr = Object.values(body || {}).find(v => Array.isArray(v)); if (arr) list = arr; }
      const meta = body?.meta || body?.pagination || body?.paging || null;
      const count = meta?.totalCount ?? meta?.total ?? body?.totalCount ?? null;
      return { orders: list.map(normalizeOrder), meta: { totalCount: count } };
    };

    const fetchAllOrdersList = async (startDate, endDate, offset = 0, limit = 20) => {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const token = getToken();
      const headers = token ? { Authorization: token } : {};
      const start = startDate ? encodeURIComponent(startDate) : '';
      const end = endDate ? encodeURIComponent(endDate) : '';
      let url = `${base}/api/Canteen/order/list?offset=${offset}&limit=${limit}`;
      if (start) url += `&start=${start}`;
      if (end) url += `&end=${end}`;
      const res = await fetch(url, { headers });
      const text = await res.text();
      let body = null; try { body = text ? JSON.parse(text) : null; } catch { body = text; }
      if (!res.ok) throw new Error(`list fetch failed: ${res.status}`);
      let list = [];
      if (Array.isArray(body)) list = body;
      else if (Array.isArray(body?.orders)) list = body.orders;
      else if (Array.isArray(body?.data)) list = body.data;
      else if (Array.isArray(body?.result)) list = body.result;
      else { const arr = Object.values(body || {}).find(v => Array.isArray(v)); if (arr) list = arr; }
      const meta = body?.meta || body?.pagination || body?.paging || null;
      const count = meta?.totalCount ?? meta?.total ?? body?.totalCount ?? null;
      return { orders: list.map(normalizeOrder), meta: { totalCount: count } };
    };

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const statusRaw = filters.status ?? 'All';
        const statusSel = Array.isArray(statusRaw) ? statusRaw.map(s => String(s).toLowerCase()) : [String(statusRaw).toLowerCase()];
        let normalizedAll = [];
        const startNorm = normalizeFilterDate(filters.startDate);
        const endNorm = normalizeFilterDate(filters.endDate);
        const start = startNorm ? `${startNorm} 00:00` : '';
        const end = endNorm ? `${endNorm} 23:59` : '';

        const applyOrderTimeFilter = (list) => {
          if (!startNorm && !endNorm) return list;
          return (list || []).filter(o => {
            const orderDateString = formatDateForInput(o.date);
            if (startNorm && orderDateString < startNorm) return false;
            if (endNorm && orderDateString > endNorm) return false;
            return true;
          });
        };

        if (statusSel.length === 1 && statusSel[0] === 'all') {
          const resp = (startNorm || endNorm) ? await fetchAllOrdersList('', '', page * pageSize, pageSize) : await fetchAllOrdersList(start, end, page * pageSize, pageSize);
          normalizedAll = applyOrderTimeFilter(resp.orders);
          normalizedAll.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || (b.orderId - a.orderId));
          if (resp.meta && resp.meta.totalCount != null && !(startNorm || endNorm)) setTotalCount(resp.meta.totalCount);
        } else if (statusSel && !(statusSel.length === 1 && statusSel[0] === 'all')) {
          const selectedCanonSet = new Set(statusSel.map(s => canonicalizeStatus(s) || s));
          if (statusSel.length === 1 && (selectedCanonSet.has('charged') || selectedCanonSet.has('delivered'))) {
            const useKey = selectedCanonSet.has('charged') ? 'charged' : 'delivered';
            try {
              const largeLimit = 1000;
              if (startNorm || endNorm) {
                const resp = await fetchAllOrdersList(start, end, 0, largeLimit);
                let fetched = resp.orders || [];
                const filteredByTime = applyOrderTimeFilter(fetched).filter(o => {
                  const payCanon = canonicalizeStatus(o.paymentStatus ?? o.raw?.paymentStatus ?? '');
                  const statCanon = canonicalizeStatus(o.status ?? o.raw?.status ?? '');
                  return selectedCanonSet.has(payCanon) || selectedCanonSet.has(statCanon);
                });
                filteredByTime.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || (b.orderId - a.orderId));
                setTotalCount(filteredByTime.length);
                normalizedAll = filteredByTime.slice(page * pageSize, (page + 1) * pageSize);
              } else {
                const resp = await fetchOrdersForStatus(useKey, start, end, 0, largeLimit);
                let fetched = resp.orders || [];
                const filteredByTime = applyOrderTimeFilter(fetched).filter(o => {
                  const payCanon = canonicalizeStatus(o.paymentStatus ?? o.raw?.paymentStatus ?? '');
                  const statCanon = canonicalizeStatus(o.status ?? o.raw?.status ?? '');
                  return selectedCanonSet.has(payCanon) || selectedCanonSet.has(statCanon);
                });
                filteredByTime.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || (b.orderId - a.orderId));
                setTotalCount(filteredByTime.length);
                normalizedAll = filteredByTime.slice(page * pageSize, (page + 1) * pageSize);
              }
            } catch (e) { console.warn('status endpoint/list fallback failed:', e); }
          }

          if (!normalizedAll || normalizedAll.length === 0) {
            const largeLimit = 1000;
            const resp = (startNorm || endNorm) ? await fetchAllOrdersList('', '', 0, largeLimit) : await fetchAllOrdersList(start, end, 0, largeLimit);
            let allFetched = resp.orders || [];
            const matching = allFetched.filter(o => {
              const payCanon = canonicalizeStatus(o.paymentStatus ?? o.raw?.paymentStatus ?? '');
              const statCanon = canonicalizeStatus(o.status ?? o.raw?.status ?? '');
              return selectedCanonSet.has(payCanon) || selectedCanonSet.has(statCanon);
            });
            const matchingFiltered = applyOrderTimeFilter(matching);
            matchingFiltered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || (b.orderId - a.orderId));
            setTotalCount(matchingFiltered.length);
            normalizedAll = matchingFiltered.slice(page * pageSize, (page + 1) * pageSize);
          }
        } else {
          normalizedAll = [];
        }

        // Enrich item names
        const idSet = new Set();
        normalizedAll.forEach(o => Array.isArray(o.items) && o.items.forEach(it => {
          const iid = it.ItemId ?? it.itemId ?? it.id ?? it.ItemID ?? null;
          if (iid !== null && typeof iid !== 'undefined') idSet.add(iid);
        }));
        const nameCache = new Map();
        const fetchItemName = async (itemId) => {
          if (nameCache.has(itemId)) return nameCache.get(itemId);
          try {
            const baseInner = import.meta.env.VITE_API_BASE_URL || '';
            const tokenInner = getToken();
            const headersInner = tokenInner ? { Authorization: tokenInner } : {};
            const urlInner = `${baseInner}/api/explore/item?item_id=${encodeURIComponent(itemId)}`;
            const r = await fetch(urlInner, { headers: headersInner });
            const t = await r.text();
            let b = null; try { b = t ? JSON.parse(t) : null; } catch { b = t; }
            let name = null;
            if (b) {
              if (b.ItemName) name = b.ItemName; else if (b.name) name = b.name;
              else if (b.data && b.data.ItemName) name = b.data.ItemName; else if (b.data && b.data.name) name = b.data.name;
              else if (Array.isArray(b) && b[0]) name = b[0].ItemName || b[0].name;
            }
            nameCache.set(itemId, name || null);
            return name || null;
          } catch { nameCache.set(itemId, null); return null; }
        };
        const idArray = Array.from(idSet);
        if (idArray.length) await Promise.all(idArray.map(id => fetchItemName(id)));
        const enriched = normalizedAll.map(o => ({
          ...o,
          items: Array.isArray(o.items) ? o.items.map(it => {
            const iid = it.ItemId ?? it.itemId ?? it.id ?? it.ItemID ?? null;
            const name = iid != null ? nameCache.get(iid) : null;
            return { ...it, name: name || it.ItemName || it.name || null };
          }) : []
        }));

        // Bulk user detail fetch
        const userIdSet = new Set();
        enriched.forEach(o => { if (o.userId) userIdSet.add(o.userId); });
        const userIdsToFetch = Array.from(userIdSet).filter(uid => !sharedUsernameCache.has(uid));
        if (userIdsToFetch.length) {
          await Promise.all(userIdsToFetch.map(async (uid) => {
            try {
              const baseU = import.meta.env.VITE_API_BASE_URL || '';
              const tokenU = getToken();
              const headersU = tokenU ? { Authorization: tokenU } : {};
              const uurl = `${baseU}/api/Canteen/user/get-user-details?userId=${encodeURIComponent(uid)}`;
              const r = await fetch(uurl, { headers: headersU });
              const t = await r.text();
              let b = null; try { b = t ? JSON.parse(t) : null; } catch { b = t; }
              let details = null;
              if (b) {
                const src = b.data || b;
                details = {
                  name: src.name || src.username || `#${uid}`,
                  email: src.email || null,
                  phoneNo: src.phoneNo || src.phone || null,
                  role: src.role || null,
                  DayOrHos: src.DayOrHos || null
                };
              }
              if (!details) details = { name: `#${uid}` };
              sharedUsernameCache.set(uid, details);
            } catch { sharedUsernameCache.set(uid, `#${uid}`); }
          }));
        }

        if (mounted) {
          setOrders(enriched);
          if (totalCount === null || typeof totalCount === 'undefined') {
            if (enriched.length < pageSize) setTotalCount(page * pageSize + enriched.length);
          }
          if (enriched.length === 0 && page > 0) setPage(p => Math.max(0, p - 1));
        }
      } catch (err) {
        if (mounted) { setError(String(err.message || err)); setOrders([]); setTotalCount(null); }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [filters.status, filters.startDate, filters.endDate, filters.type, page, pageSize, reloadTrigger]);

  const filteredOrders = useMemo(() => {
    const statusRaw = filters.status ?? 'All';
    let selectedSet = null;
    if (Array.isArray(statusRaw)) {
      const arr = statusRaw.length ? statusRaw : ['All'];
      if (arr.length === 1 && String(arr[0]).toLowerCase() === 'all') selectedSet = null;
      else selectedSet = new Set(arr.map(s => (canonicalizeStatus(s) || String(s).toLowerCase())));
    } else {
      const s = String(statusRaw).toLowerCase();
      if (s === 'all') selectedSet = null;
      else selectedSet = new Set([canonicalizeStatus(s) || s]);
    }
    const typeFilter = String(filters.type || 'All').toLowerCase();
    const filtered = orders.filter(order => {
      const paymentRaw = order.paymentStatus ?? order.raw?.paymentStatus ?? '';
      const statusRawOrder = order.status ?? order.raw?.status ?? '';
      const paymentCanon = canonicalizeStatus(paymentRaw) || '';
      const statusCanon = canonicalizeStatus(statusRawOrder) || '';
      if (selectedSet !== null) {
        if (!selectedSet.has(paymentCanon) && !selectedSet.has(statusCanon)) return false;
      }
      const orderType = String(order.orderType || order.raw?.orderType || order.raw?.type || '').toLowerCase();
      if (typeFilter !== 'all' && orderType !== typeFilter) return false;
      return true;
    });
    filtered.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const sNorm = normalizeFilterDate(filters.startDate);
    const eNorm = normalizeFilterDate(filters.endDate);
    return filtered.filter(order => {
      const orderDateString = formatDateForInput(order.date);
      if (sNorm && orderDateString < sNorm) return false;
      if (eNorm && orderDateString > eNorm) return false;
      return true;
    });
  }, [orders, filters]);

  const totalPages = typeof totalCount === 'number' ? Math.max(1, Math.ceil(totalCount / pageSize)) : null;

  return (
    <Layout
      metrics={dummyMetrics}
      onLogout={onLogout}
      navigateTo={navigateTo}
      currentPage={currentPage}
    >
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">All Orders</h1>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
            {typeof totalCount === 'number' ? `${totalCount} total orders recorded` : 'All historical and incoming orders'}
          </p>
        </div>

        {/* Export */}
        <div className="relative">
          <button
            onClick={() => setExportOpen(o => !o)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 hover:border-gray-300 hover:bg-gray-50 rounded-lg shadow-sm transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export
          </button>
          {exportOpen && (
            <div className="absolute right-0 mt-1.5 w-36 bg-white border border-gray-100 rounded-xl shadow-lg py-1 z-50">
              <button
                onClick={async () => { await generatePdfFromOrders(filteredOrders, 'Filtered'); setExportOpen(false); }}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Export PDF
              </button>
              <button
                onClick={() => { generateCsvFromOrders(filteredOrders); setExportOpen(false); }}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Export CSV
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filters Card */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-4">
        <div className="flex flex-wrap gap-4 items-end">
          {/* Status Pills */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Status</p>
            <div className="flex gap-1.5 flex-wrap">
              {STATUS_OPTIONS.map(opt => {
                const isActive = filters.status === opt.value ||
                  (opt.value === 'All' && (!filters.status || filters.status === 'All'));
                return (
                  <button
                    key={opt.value}
                    onClick={() => handleFilterChange('status', opt.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-red-600 text-white'
                        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date Range */}
          <div className="flex gap-2 items-end">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">From</p>
              <input
                type="date"
                value={filters.startDate}
                onChange={e => handleFilterChange('startDate', e.target.value)}
                className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300 text-gray-700"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">To</p>
              <input
                type="date"
                value={filters.endDate}
                onChange={e => handleFilterChange('endDate', e.target.value)}
                className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300 text-gray-700"
              />
            </div>
          </div>

          {/* Type */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Type</p>
            <select
              value={filters.type || 'All'}
              onChange={e => handleFilterChange('type', e.target.value)}
              className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300 text-gray-700 bg-white"
            >
              <option value="All">All Types</option>
              <option value="pickup">Pickup</option>
              <option value="dinein">Dine-in</option>
            </select>
          </div>

          {/* Page size */}
          <div className="ml-auto">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Show</p>
            <select
              value={pageSize}
              onChange={e => { setPageSize(parseInt(e.target.value, 10)); setPage(0); }}
              className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300 text-gray-700 bg-white"
            >
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        {/* Error */}
        {error && (
          <div className="px-6 py-4 text-sm text-red-600 bg-red-50 border-b border-red-100 rounded-t-xl">
            {error}
          </div>
        )}

        {/* Loading overlay */}
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3">
            <div className="w-7 h-7 border-2 border-gray-200 border-t-red-600 rounded-full animate-spin" />
            <p className="text-sm text-gray-400">Loading orders…</p>
          </div>
        ) : (
          <div className="px-6 py-5">
            <OrderHistoryTable orders={filteredOrders} onSelectOrder={setSelectedOrder} />
          </div>
        )}

        {/* Pagination */}
        {!loading && (
          <div className="px-6 py-4 border-t border-gray-50 flex items-center justify-between">
            <p className="text-xs text-gray-400">
              {totalPages
                ? `Page ${page + 1} of ${totalPages} — ${totalCount} orders`
                : `Page ${page + 1}`}
            </p>
            <div className="flex gap-1">
              <button
                disabled={page <= 0 || loading}
                onClick={() => setPage(p => Math.max(0, p - 1))}
                className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ← Prev
              </button>
              <button
                disabled={(typeof totalCount === 'number' && (page + 1) * pageSize >= totalCount) || loading}
                onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onComplete={() => handleUpdateOrderStatus(selectedOrder.orderId || selectedOrder.transactionId || selectedOrder.id, 'Completed')}
          onCancel={() => handleUpdateOrderStatus(selectedOrder.orderId || selectedOrder.transactionId || selectedOrder.id, 'Cancelled')}
          onStatusChange={handleUpdateOrderStatus}
        />
      )}
    </Layout>
  );
};

export default OrdersPage;
