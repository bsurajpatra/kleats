import React from 'react';

const OrderDetailModal = ({ order, onClose, onComplete, onCancel, onStatusChange }) => {
  if (!order) return null;

  const totalCost = (order.items || []).reduce(
    (total, item) => total + (item.price || item.Price || 0) * (item.quantity || item.qty || 1),
    0
  );

  const statusStr = (order.status || order.paymentStatus || '').toLowerCase();
  const isDelivered = statusStr.includes('deliv') || statusStr.includes('complet');
  const isCancelled = statusStr.includes('cancel') || statusStr.includes('refun') || statusStr.includes('reject');

  const isPickup = /pick|pickup|takeaway|parcel/i.test(String(order.orderType || order.type || ''));

  const getStatusStyle = () => {
    if (isDelivered) return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';
    if (isCancelled) return 'bg-red-50 text-red-700 ring-1 ring-red-200';
    return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
  };

  const getStatusLabel = () => {
    if (isDelivered) return 'Delivered';
    if (isCancelled) return 'Cancelled';
    return order.status || order.paymentStatus || 'Pending';
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex justify-center items-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-5 pb-4 border-b border-gray-100">
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Order</p>
            <h2 className="text-lg font-bold text-gray-900 mt-0.5">
              #{String(order.orderId ?? order.id ?? '').slice(-10) || '—'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
              isPickup ? 'bg-orange-50 text-orange-700' : 'bg-purple-50 text-purple-700'
            }`}>
              {isPickup ? 'Pickup' : 'Dine-in'}
            </span>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5 max-h-[60vh] overflow-y-auto">

          {/* Customer + Status row */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-400 font-medium mb-0.5">Customer</p>
              <p className="font-semibold text-gray-900 text-sm">{order.customer || 'Student'}</p>
            </div>
            <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${getStatusStyle()}`}>
              {getStatusLabel()}
            </span>
          </div>

          {/* Items */}
          <div>
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-2">Items</p>
            <div className="space-y-2">
              {(order.items || []).map((item, idx) => (
                <div key={item.id || idx} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{item.name || item.ItemName || `Item #${item.id}`}</p>
                    <p className="text-xs text-gray-400">
                      ₹{item.price || item.Price || 0} × {item.quantity || item.qty || 1}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">
                    ₹{((item.price || item.Price || 0) * (item.quantity || item.qty || 1)).toFixed(2)}
                  </p>
                </div>
              ))}
              {order.items && order.items.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-3">No items</p>
              )}
            </div>
          </div>

          {/* Total */}
          <div className="flex items-center justify-between pt-3 border-t border-gray-100">
            <span className="text-sm font-semibold text-gray-600">Total</span>
            <span className="text-xl font-bold text-gray-900">₹{Number(order.total || totalCost).toFixed(2)}</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 pb-5 pt-4 border-t border-gray-100 space-y-2">
          {!isDelivered && !isCancelled && (
            <div className="flex gap-2">
              <button
                onClick={() => (onComplete ? onComplete(order.orderId || order.transactionId || order.id) : onStatusChange && onStatusChange(order.orderId || order.transactionId || order.id, 'Completed'))}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
              >
                ✓ Mark Delivered
              </button>
              <button
                onClick={() => (onCancel ? onCancel(order.orderId || order.transactionId || order.id) : onStatusChange && onStatusChange(order.orderId || order.transactionId || order.id, 'Cancelled'))}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors"
              >
                ✕ Cancel Order
              </button>
            </div>
          )}
          {(isDelivered || isCancelled) && (
            <button
              onClick={onClose}
              className="w-full px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
            >
              Close
            </button>
          )}
          {!isDelivered && !isCancelled && (
            <button
              onClick={onClose}
              className="w-full px-4 py-2 text-sm text-gray-400 hover:text-gray-600 transition-colors"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderDetailModal;
