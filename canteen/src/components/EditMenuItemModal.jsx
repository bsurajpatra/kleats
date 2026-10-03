import React, { useState, useEffect } from 'react';

// Backend schema fields: ItemName, tags[], Description, Price, ava, category, image
// Category is provided automatically from parent (selectedCategory)
// Tags edited as comma separated string in UI.
const EditMenuItemModal = ({ item, isAddingNew, onClose, onSave, onDelete }) => {
  const [formData, setFormData] = useState({
    ItemName: item?.ItemName || '',
    Description: item?.Description || '',
    tags: item?.tags ? item.tags.join(', ') : '',
    Price: item?.Price || 0,
    ava: item?.ava ?? true,
    category: item?.category || '',
    imageFile: null,
    imagePreview: item?.imagePreview || item?.image || '',
    imageFileName: '',
    imageError: '',
    id: item?.id
  });

  useEffect(() => {
    setFormData({
      ItemName: item?.ItemName || '',
      Description: item?.Description || '',
      tags: item?.tags ? item.tags.join(', ') : '',
      Price: item?.Price || 0,
      ava: item?.ava ?? true,
      category: item?.category || '',
      imageFile: null,
      imagePreview: item?.imagePreview || item?.image || '',
      imageFileName: '',
      imageError: '',
      id: item?.id
    });
  }, [item]);

  const handleChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    if (name === 'imageFile' && files) {
      (async () => {
        const file = files[0];
        if (!file) return;
        const isImage = file.type && file.type.startsWith('image/');
        if (!isImage) {
          setFormData(prev => ({ ...prev, imageFile: null, imagePreview: '', imageFileName: '', imageError: 'Please select an image file (jpg, png, webp, svg, etc.)' }));
          return;
        }
        try {
          const finalFile = await convertImageToJpeg(file, 50 * 1024);
          const preview = URL.createObjectURL(finalFile);
          setFormData(prev => ({ ...prev, imageFile: finalFile, imagePreview: preview, imageFileName: finalFile.name, imageError: '' }));
        } catch (err) {
          console.error('Image conversion failed', err);
          setFormData(prev => ({ ...prev, imageFile: null, imagePreview: '', imageFileName: '', imageError: 'Failed to convert image to JPG' }));
        }
      })();
      return;
    }
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const convertImageToJpeg = async (file, maxBytes = 50 * 1024) => {
    try {
      if (file.size && file.size <= maxBytes) return file;
    } catch (e) { /* ignore */ }

    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          const w = img.naturalWidth || img.width || 800;
          const h = img.naturalHeight || img.height || 600;
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          const toBlob = (quality) => new Promise(res => canvas.toBlob(res, 'image/jpeg', quality));

          let minQ = 0.35, maxQ = 0.92, bestBlob = null;
          for (let i = 0; i < 8; i++) {
            const q = (minQ + maxQ) / 2;
            const blob = await toBlob(q);
            if (!blob) break;
            if (blob.size <= maxBytes) {
              bestBlob = blob;
              minQ = q;
            } else {
              maxQ = q;
            }
          }

          if (!bestBlob) {
            const final = await toBlob(minQ);
            if (final) bestBlob = final;
          }

          if (!bestBlob) { URL.revokeObjectURL(url); return reject(new Error('Conversion produced no blob')); }

          const jpgFile = new File([bestBlob], (file.name.replace(/\.[^/.]+$/, '') || 'image') + '.jpg', { type: 'image/jpeg' });
          URL.revokeObjectURL(url);
          resolve(jpgFile);
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load error')); };
      img.src = url;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ItemName: formData.ItemName.trim(),
      Description: formData.Description.trim(),
      tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean),
      Price: parseFloat(formData.Price) || 0,
      ava: !!formData.ava,
      category: formData.category,
      id: formData.id,
      imagePreview: formData.imagePreview,
      imageFile: formData.imageFile
    };
    onSave(payload);
  };

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this item? This action cannot be undone.')) {
      onDelete(formData.id);
    }
  };

  if (!item) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex justify-center items-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-red-50/50 to-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-red-600/10 text-red-600 flex items-center justify-center font-bold">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 leading-tight">
                {isAddingNew ? 'Add Menu Item' : 'Edit Menu Item'}
              </h2>
              <p className="text-xs text-gray-500">
                Category: <span className="font-semibold text-red-600">{formData.category || 'General'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-xl transition"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Scrollable Form Body - 2 Columns */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left Column: Essential Details */}
            <div className="space-y-4">
              {/* Item Name */}
              <div>
                <label htmlFor="ItemName" className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                  Item Name
                </label>
                <input
                  id="ItemName"
                  name="ItemName"
                  type="text"
                  value={formData.ItemName}
                  onChange={handleChange}
                  placeholder="e.g. Masala Dosa, Paneer Roll"
                  required
                  className="w-full px-3.5 py-2.5 text-sm text-gray-900 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 transition placeholder-gray-400"
                />
              </div>

              {/* Price */}
              <div>
                <label htmlFor="Price" className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                  Price (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold text-sm">₹</span>
                  <input
                    id="Price"
                    name="Price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.Price}
                    onChange={handleChange}
                    required
                    className="w-full pl-8 pr-3.5 py-2.5 text-sm font-semibold text-gray-900 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 transition"
                  />
                </div>
              </div>

              {/* Tags */}
              <div>
                <label htmlFor="tags" className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                  Tags <span className="text-[11px] text-gray-400 lowercase font-normal">(comma separated)</span>
                </label>
                <input
                  id="tags"
                  name="tags"
                  type="text"
                  value={formData.tags}
                  onChange={handleChange}
                  placeholder="e.g. Spicy, Veg, Best Seller"
                  className="w-full px-3.5 py-2.5 text-sm text-gray-900 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 transition placeholder-gray-400"
                />
              </div>

              {/* Availability Toggle Box */}
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
                <div>
                  <span className="block text-xs font-bold text-gray-800">In Stock Availability</span>
                  <span className="text-[11px] text-gray-500">Toggle if this item is currently available to order</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    id="ava"
                    name="ava"
                    type="checkbox"
                    checked={formData.ava}
                    onChange={handleChange}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
                </label>
              </div>
            </div>

            {/* Right Column: Description & Image */}
            <div className="space-y-4">
              {/* Description */}
              <div>
                <label htmlFor="Description" className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                  Description
                </label>
                <textarea
                  id="Description"
                  name="Description"
                  rows="3"
                  value={formData.Description}
                  onChange={handleChange}
                  placeholder="Freshly prepared delicious item with authentic flavors..."
                  className="w-full px-3.5 py-2.5 text-sm text-gray-900 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 transition placeholder-gray-400 resize-none"
                />
              </div>

              {/* Image Upload */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                  Item Image
                </label>
                <div className="border-2 border-dashed border-gray-200 hover:border-red-300 rounded-xl p-3 bg-gray-50/50 text-center transition flex flex-col items-center justify-center">
                  {formData.imagePreview ? (
                    <div className="relative group w-full">
                      <img
                        src={formData.imagePreview}
                        alt="Preview"
                        className="h-28 w-full object-cover rounded-lg border border-gray-100"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                      <label
                        htmlFor="imageFile"
                        className="absolute inset-0 bg-black/40 text-white text-xs font-semibold rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                      >
                        Click to change photo
                      </label>
                    </div>
                  ) : (
                    <label htmlFor="imageFile" className="cursor-pointer py-3 space-y-1 block w-full">
                      <div className="w-8 h-8 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <span className="text-xs font-semibold text-gray-700 block">Upload photo</span>
                      <span className="text-[10px] text-gray-400 block">Auto-compressed to under 50KB JPEG</span>
                    </label>
                  )}
                  <input
                    id="imageFile"
                    name="imageFile"
                    type="file"
                    accept="image/*"
                    onChange={handleChange}
                    className="hidden"
                  />
                  {formData.imageFileName && (
                    <p className="mt-1 text-[11px] text-gray-500 font-medium truncate max-w-full">
                      File: {formData.imageFileName}
                    </p>
                  )}
                  {formData.imageError && (
                    <p className="mt-1 text-[11px] text-red-600 font-medium">{formData.imageError}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Modal Footer / Actions */}
          <div className="pt-4 border-t border-gray-100 flex items-center justify-between flex-shrink-0">
            <div>
              {!isAddingNew && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-3.5 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition flex items-center gap-1.5"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span>Delete Item</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-md shadow-red-600/20 active:scale-[0.98] transition flex items-center gap-1.5"
              >
                <span>{isAddingNew ? 'Add Menu Item' : 'Save Changes'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditMenuItemModal;
