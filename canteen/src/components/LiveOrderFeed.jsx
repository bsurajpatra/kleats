import React, { useState, useEffect } from 'react';
import { formatOrderDateTime } from '../utils/timeUtils';

const TimeLeftDisplay = ({ deliveryTime }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 10000);
    return () => clearInterval(interval);
  }, []);

  const calculateTimeLeft = () => {
    if (!deliveryTime) return { text: '', color: 'text-gray-400' };
    const difference = new Date(deliveryTime) - currentTime;
    if (difference <= 0) return { text: '(Due Now)', color: 'text-red-600 font-bold' };
    const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((difference / 1000 / 60) % 60);
    let text = '';
    if (hours > 0) text += `${hours}h `;
    if (minutes > 0 || hours === 0) text += `${minutes}m`;
    const color = hours === 0 && minutes < 5 ? 'text-red-600 font-semibold' : (hours === 0 && minutes < 15 ? 'text-amber-600 font-semibold' : 'text-gray-500 font-medium');
    return { text: `(${text.trim()} left)`, color };
  };

  const { text, color } = calculateTimeLeft();
  if (!text) return null;
  return <span className={`text-xs ${color}`}>{text}</span>;
};

const LiveOrderFeed = ({ orders, onSelectOrder }) => {
  const pendingOrders = (orders || [])
    .filter(order => String(order.status).toLowerCase() === 'preparing')
    .sort((a, b) => {
      const timeA = new Date(a.deliveryTime || a.orderTime || 0).getTime();
      const timeB = new Date(b.deliveryTime || b.orderTime || 0).getTime();
      return timeB - timeA;
    });

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm h-full">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-gray-900">Live Orders</h2>
          <p className="text-xs text-gray-400 mt-0.5">Orders awaiting action</p>
        </div>
        {pendingOrders.length > 0 && (
          <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold text-white bg-red-600 rounded-full">
            {pendingOrders.length}
          </span>
        )}
      </div>

      {/* Order list */}
      <div className="p-4 space-y-3">
        {pendingOrders.length > 0 ? (
          pendingOrders.map((order) => (
            <button
              key={order.id}
              onClick={() => onSelectOrder && onSelectOrder(order)}
              className="w-full text-left bg-white hover:bg-gray-50/80 border border-gray-200 rounded-xl p-4 flex items-center justify-between transition-all shadow-sm hover:shadow group"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="font-mono text-xs font-bold text-gray-800 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
                    #{String(order.id).slice(-8)}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700 border border-gray-200">
                    {order.type}
                  </span>
                </div>

                <p className="text-sm font-bold text-gray-900 truncate">{order.customer}</p>

                {/* Timings: Clean visible typography without color clutter */}
                <div className="mt-2 space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 text-gray-600">
                    <span className="text-gray-500 font-medium">Placed:</span>
                    <span className="font-semibold text-gray-900">{formatOrderDateTime(order.orderTime)}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-gray-600">
                    <span className="text-gray-500 font-medium">Target {order.type === 'Parcel' ? 'Pickup' : 'Dine-in'}:</span>
                    <span className="font-bold text-gray-900">
                      {order.deliveryTime ? formatOrderDateTime(order.deliveryTime) : 'Immediate'}
                    </span>
                    <TimeLeftDisplay deliveryTime={order.deliveryTime} />
                  </div>
                </div>
              </div>

              <div className="ml-4 flex-shrink-0 self-center">
                <span className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-lg group-hover:bg-red-600 group-hover:text-white group-hover:border-red-600 transition-all shadow-sm">
                  Manage →
                </span>
              </div>
            </button>
          ))
        ) : (
          <div className="text-center py-12">
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-sm font-medium text-gray-500">All caught up!</p>
            <p className="text-xs text-gray-400 mt-1">No orders pending right now.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveOrderFeed;
