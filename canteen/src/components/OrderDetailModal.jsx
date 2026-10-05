import React from 'react';
import { formatOrderDateTime } from '../utils/timeUtils';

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

  const placedTime =
    order.orderTime ||
    order.order_time ||
    order.placedAt ||
    order.placed_at ||
    order.createdAt ||
    order.created_at ||
    order.date ||
    order.raw?.orderTime ||
    order.raw?.order_time ||
    order.raw?.createdAt ||
    null;

  const expectedTime =
    order.deliveryTime ||
    order.delivery_time ||
    order.expectedDeliveryTime ||
    order.raw?.deliveryTime ||
    null;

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
            <span className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-gray-100 text-gray-700 border border-gray-200">
              {isPickup ? 'Pickup / Takeaway' : 'Dine-in'}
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
        <div className="px-6 py-5 space-y-4 max-h-[60vh] overflow-y-auto">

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

          {/* Order Schedule & Timings */}
          <div className="grid grid-cols-2 gap-3 p-3.5 bg-gray-50 border border-gray-100 rounded-xl">
            <div>
              <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
                Order Placed
              </p>
              <p className="text-xs font-bold text-gray-900 leading-snug">
                {formatOrderDateTime(placedTime)}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
                Target {isPickup ? 'Pickup' : 'Dining'}
              </p>
              <p className="text-xs font-bold text-gray-900 leading-snug">
                {expectedTime ? formatOrderDateTime(expectedTime) : 'As soon as ready'}
              </p>
            </div>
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

          {/* Packaging charge if pickup */}
          {Number(order.parcelPrice) > 0 && (
            <div className="flex items-center justify-between py-2 border-t border-gray-100 text-xs">
              <span className="text-gray-600 font-medium">📦 Packaging Charge</span>
              <span className="font-semibold text-gray-900">₹{Number(order.parcelPrice).toFixed(2)}</span>
            </div>
          )}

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
