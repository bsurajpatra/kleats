import React from 'react';

// Displays item using backend schema fields.
const MenuItemCard = ({ item, onEdit, onStockToggle }) => {
  const updateStock = async (itemId, newAva) => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const url = `${base}/api/Canteen/item/updateData?id=${itemId}`;
      const token = localStorage.getItem('authToken'); // Assuming token is stored in localStorage
      const body = new FormData();
      body.append('json', JSON.stringify({ ava: newAva })); // Send as form-data with key 'json'
      const headers = token ? { Authorization: token } : {};

      const response = await fetch(url, { method: 'PATCH', headers, body });
      const result = await response.json();
      console.log('Full response:', result); // Log the full response for debugging

      if (result.code === 1) {
        console.log('Stock updated successfully:', result.message);
        onStockToggle(itemId, newAva); // Update parent state or re-fetch items
      } else {
        console.error('Failed to update stock:', result.message);
        alert(`Failed to update stock: ${result.message}`); // Provide more descriptive error message
      }
    } catch (error) {
      console.error('Error updating stock:', error);
      alert('An error occurred while updating stock. Please try again.');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col">
      <div className="relative w-full h-44 overflow-hidden bg-gray-100">
        <img
          src={item.imagePreview || item.image || ''}
          alt={item.ItemName}
          className="w-full h-full object-cover"
          onError={(e) => { e.target.onerror = null; e.target.src='https://placehold.co/600x400/FEE2E2/DC2626?text=KL+Eats'; }}
        />
      </div>
      <div className="p-4 flex flex-col flex-grow">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-bold text-gray-900 leading-snug">{item.ItemName}</h3>
          <span className="text-base font-black text-red-600 flex-shrink-0">₹{item.Price.toFixed(2)}</span>
        </div>
        {item.Description && <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">{item.Description}</p>}
        <div className="flex flex-wrap gap-1 mt-2.5">
          {item.tags && item.tags.map((t,i) => <span key={i} className="bg-red-50 text-red-700 text-[11px] font-semibold px-2 py-0.5 rounded-md">{t}</span>)}
        </div>
        <div className="flex-grow" />
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold ${item.ava ? 'text-red-600' : 'text-gray-400'}`}>
              {item.ava ? 'In Stock' : 'Out of Stock'}
            </span>
            {item._availability && item._availability.reason === 'out_of_hours' && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold border border-amber-200">Out of hours</span>
            )}
          </div>
          <button
            onClick={() => updateStock(item.id, !item.ava)}
            className={`relative inline-flex items-center h-5 rounded-full w-10 transition-colors duration-300 focus:outline-none ${item.ava ? 'bg-red-600' : 'bg-gray-200'}`}
          >
            <span className={`inline-block w-3.5 h-3.5 transform bg-white rounded-full transition-transform duration-300 shadow-sm ${item.ava ? 'translate-x-5' : 'translate-x-1'}`} />
          </button>
        </div>
        <div className="mt-3">
          <button onClick={() => onEdit(item)} className="w-full text-center px-4 py-2 text-xs font-bold text-gray-700 hover:text-red-600 bg-gray-50 hover:bg-red-50 rounded-xl transition-colors border border-gray-100 hover:border-red-100">Edit Item</button>
        </div>
      </div>
    </div>
  );
};

export default MenuItemCard;
