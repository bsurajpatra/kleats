import React from 'react';

const getCategoryIconDetails = (name = '') => {
  const n = String(name).toLowerCase();
  if (n.includes('snack') || n.includes('starter') || n.includes('chat') || n.includes('crisp')) {
    return { icon: '🍟', bg: 'bg-amber-50 text-amber-700 border-amber-200/80' };
  }
  if (n.includes('roll') || n.includes('sandwich') || n.includes('burger') || n.includes('wrap')) {
    return { icon: '🌯', bg: 'bg-orange-50 text-orange-700 border-orange-200/80' };
  }
  if (n.includes('beverage') || n.includes('drink') || n.includes('juice') || n.includes('tea') || n.includes('coffee') || n.includes('soda')) {
    return { icon: '🥤', bg: 'bg-sky-50 text-sky-700 border-sky-200/80' };
  }
  if (n.includes('biryani') || n.includes('rice') || n.includes('thali') || n.includes('meal') || n.includes('curry')) {
    return { icon: '🍛', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' };
  }
  if (n.includes('pizza')) {
    return { icon: '🍕', bg: 'bg-red-50 text-red-700 border-red-200/80' };
  }
  if (n.includes('noodle') || n.includes('chinese') || n.includes('pasta') || n.includes('momo')) {
    return { icon: '🍜', bg: 'bg-purple-50 text-purple-700 border-purple-200/80' };
  }
  if (n.includes('dessert') || n.includes('sweet') || n.includes('ice') || n.includes('cake') || n.includes('bakery')) {
    return { icon: '🍨', bg: 'bg-pink-50 text-pink-700 border-pink-200/80' };
  }
  if (n.includes('breakfast') || n.includes('tiffin') || n.includes('dosa') || n.includes('idli')) {
    return { icon: '🥞', bg: 'bg-yellow-50 text-yellow-700 border-yellow-200/80' };
  }
  return { icon: '🍽️', bg: 'bg-gray-50 text-gray-700 border-gray-200' };
};

const CategoryCard = ({ category, onSelectCategory, onEdit }) => {
  const iconInfo = getCategoryIconDetails(category.name);

  return (
    <div className="relative group">
      <button
        onClick={() => onSelectCategory(category.name)}
        className="w-full bg-gradient-to-br from-white to-gray-50 rounded-xl shadow-md p-5 text-left transform hover:-translate-y-1 hover:shadow-lg transition-all duration-300 focus:outline-none ring-1 ring-gray-200 hover:ring-red-300"
      >
        <div className="flex items-center">
          <div className={`flex-shrink-0 w-14 h-14 rounded-xl border flex items-center justify-center text-2xl shadow-sm transition-transform duration-200 group-hover:scale-105 ${iconInfo.bg}`}>
            <span role="img" aria-label={category.name}>
              {iconInfo.icon}
            </span>
          </div>
          <div className="ml-4 flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-gray-900 truncate flex items-center gap-2">
              {category.name}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 text-red-700 font-medium">
                <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path d="M10 2a8 8 0 100 16 8 8 0 000-16zm.75 4a.75.75 0 00-1.5 0v4c0 .199.079.389.22.53l2.5 2.5a.75.75 0 101.06-1.06L10.75 9.19V6z"/></svg>
                {category.startTime || '--:--'} - {category.endTime || '--:--'}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-medium">
                <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path d="M6 2a1 1 0 000 2h1v1a1 1 0 002 0V4h2v1a1 1 0 002 0V4h1a1 1 0 100-2H6z"/><path fillRule="evenodd" d="M4 7a2 2 0 012-2h8a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7zm4 2a1 1 0 112 0v3a1 1 0 11-2 0V9zm5-1a1 1 0 00-2 0v5a1 1 0 102 0V8z" clipRule="evenodd" /></svg>
                {category.itemCount} item{category.itemCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        </div>
      </button>

      {/* Edit Category Button */}
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onEdit && onEdit(category); }}
        className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 bg-white/95 hover:bg-white text-gray-600 hover:text-red-600 border border-gray-200 hover:border-red-300 rounded-lg p-1.5 shadow-sm transition-opacity duration-200 focus:outline-none focus:ring-2 focus:ring-red-500"
        title="Edit / Manage Category"
        aria-label="Edit category"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793z"/>
          <path d="M11.379 5.793L4 13.172V16h2.828l7.38-7.379-2.83-2.828z"/>
        </svg>
      </button>
    </div>
  );
};

export default CategoryCard;
