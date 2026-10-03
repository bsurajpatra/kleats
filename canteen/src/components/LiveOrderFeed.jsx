import React, { useState, useEffect } from 'react';

const TimeLeftDisplay = ({ deliveryTime }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 10000);
    return () => clearInterval(interval);
  }, []);

  const calculateTimeLeft = () => {
    if (!deliveryTime) return { text: '-', color: 'text-gray-400' };
    const difference = new Date(deliveryTime) - currentTime;
    if (difference <= 0) return { text: 'Due Now', color: 'text-red-500 font-semibold' };
    const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((difference / 1000 / 60) % 60);
    let text = '';
    if (hours > 0) text += `${hours}hr `;
    if (minutes > 0 || hours === 0) text += `${minutes}min`;
    const color = hours === 0 && minutes < 5 ? 'text-red-500' : (hours === 0 && minutes < 15 ? 'text-orange-500' : 'text-gray-500');
    return { text: `${text.trim()} left`, color };
  };

  const { text, color } = calculateTimeLeft();
  return <p className={`text-xs font-medium ${color}`}>{text}</p>;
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
          <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-bold text-white bg-red-500 rounded-full">
            {pendingOrders.length}
          </span>
        )}
      </div>

      {/* Order list */}
      <div className="p-4 space-y-2.5">
        {pendingOrders.length > 0 ? (
          pendingOrders.map((order) => (
            <button
              key={order.id}
              onClick={() => onSelectOrder && onSelectOrder(order)}
              className="w-full text-left bg-red-50 hover:bg-red-100/70 border border-red-100 rounded-xl p-4 flex items-center justify-between transition-colors group"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-gray-400 bg-white px-1.5 py-0.5 rounded border border-gray-100">
                    #{String(order.id).slice(-8)}
                  </span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-md ${
                    order.type === 'Dine-in' ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'
                  }`}>
                    {order.type}
                  </span>
                </div>
                <p className="text-sm font-semibold text-gray-800 truncate">{order.customer}</p>
                <TimeLeftDisplay deliveryTime={order.deliveryTime} />
              </div>
              <div className="ml-4 flex-shrink-0">
                <span className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg shadow-sm group-hover:border-red-300 transition-colors">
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
