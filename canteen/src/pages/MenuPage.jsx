import React, { useState, useEffect, useRef } from 'react';
import { addItem, deleteItem, fetchItemsByCategory, fetchCategories, addCategory, updateCategory, deleteCategory, updateItem } from '../api/items.js';
import Layout from '../components/Layout';
import MenuItemCard from '../components/MenuItemCard';
import { itemAvailability } from '../utils/availability';
import EditMenuItemModal from '../components/EditMenuItemModal';
import CategoryCard from '../components/CategoryCard';
import CategoryEditModal from '../components/CategoryEditModal';
import MessageBox from '../components/MessageBox';

// --- DUMMY DATA using backend schema ---
const initialMenuItems = [];

const dummyMetrics = { todaySales: 7550.5, todayOrders: 125, monthlySales: 185750.0 };

const MenuPage = ({ onLogout, navigateTo, currentPage }) => {
  const [menuItems, setMenuItems] = useState(initialMenuItems);
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [prefetchedCounts, setPrefetchedCounts] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [msgBox, setMsgBox] = useState(null);
  const fetchedCountsRef = useRef(new Set());

  const showMsg = ({ title, message, type = 'info', confirmText = 'OK', cancelText, onConfirm }) => {
    setMsgBox({
      title,
      message,
      type,
      confirmText,
      cancelText,
      onConfirm: () => {
        setMsgBox(null);
        if (onConfirm) onConfirm();
      },
      onCancel: () => setMsgBox(null)
    });
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingCategories(true);
      try {
        const cats = await fetchCategories({});
        if (!active) return;
        if (!cats || !cats.length) {
          setCategories([]);
          return;
        }
        // Fetch item counts for all categories in parallel and apply in one update
        try {
          const counts = await Promise.all(cats.map(async (c) => {
            try {
              const items = await fetchItemsByCategory(c.name);
              return Array.isArray(items) ? items.length : 0;
            } catch (e) { return 0; }
          }));
          if (!active) return;
          const catsWithCounts = cats.map((c, i) => ({ ...c, itemCount: counts[i] }));
          setCategories(catsWithCounts);
          // mark fetched counts
          counts.forEach((_, i) => fetchedCountsRef.current.add(cats[i].name));
        } catch (countErr) {
          // If counts fetch fails, still set categories without counts
          setCategories(cats);
        }
      } catch (err) {
        console.warn('Fetch categories failed:', err.message);
        if (active) setCategories([]);
      } finally {
        if (active) setLoadingCategories(false);
      }
    })();
    return () => { active = false; };
  }, []);

  // counts are fetched in initial load to avoid per-category race updates

  const handleSelectCategory = async (name) => {
    setSelectedCategory(name);
    setLoadingItems(true);
    try {
      const items = await fetchItemsByCategory(name);
      // If server returned no items, keep existing items for this category instead of removing them
      if (!Array.isArray(items) || items.length === 0) {
        // don't overwrite existing items — just update counts if needed
        setCategories(prev => prev.map(c => c.name === name ? { ...c, itemCount: 0 } : c));
      } else {
        setMenuItems(prev => {
          const others = prev.filter(i => i.category !== name);
          return [...others, ...items];
        });
        // update count for this category
        setCategories(prev => prev.map(c => c.name === name ? { ...c, itemCount: items.length } : c));
      }
  // update count for this category
  setCategories(prev => prev.map(c => c.name === name ? { ...c, itemCount: items.length } : c));
    } catch (err) {
      showMsg({ title: 'Fetch Items Failed', message: err.message, type: 'danger' });
    } finally {
      setLoadingItems(false);
    }
  };
  const handleBackToCategories = () => setSelectedCategory(null);
  const handleCloseAllModals = () => { setEditingItem(null); setIsAddingNew(false); setIsCategoryModalOpen(false); setEditingCategory(null); };
  const handleAddNewItem = () => { setIsAddingNew(true); setEditingItem({ ItemName: '', tags: [], Description: '', Price: 0, ava: true, category: selectedCategory, image: '' }); };
  const handleEditItem = (item) => { setIsAddingNew(false); setEditingItem(item); };

  const handleSaveItem = async (payload) => {
    if (isAddingNew) {
      try {
        // Build item JSON excluding id and imageFile fields; category may be optional depending on backend
        const itemJson = {
          ItemName: payload.ItemName,
          tags: payload.tags,
          Description: payload.Description,
          Price: payload.Price,
          ava: payload.ava,
          category: payload.category
        };
        const apiData = await addItem({ imageFile: payload.imageFile, itemJson });
        const newItem = {
          id: apiData.ItemId,
          ItemName: apiData.ItemName,
            tags: apiData.tags,
            Description: apiData.Description,
            Price: apiData.Price,
            ava: apiData.ava,
            category: apiData.category,
            image: apiData.ImagePath,
            imagePreview: payload.imagePreview
        };
        setMenuItems(prev => [...prev, newItem]);
        // increment category count if known
        if (newItem.category) {
          setCategories(prev => prev.map(c => c.name === newItem.category ? { ...c, itemCount: (c.itemCount || 0) + 1 } : c));
        }
      } catch (err) {
        showMsg({ title: 'Add Item Failed', message: err.message, type: 'danger' });
        return;
      }
    } else {
      try {
        const prev = menuItems.find(i => i.id === payload.id);
        const prevCategory = prev?.category;
        const itemJson = {
          ItemName: payload.ItemName,
          tags: payload.tags,
          Description: payload.Description,
          Price: payload.Price,
          ava: payload.ava,
          category: payload.category
        };
        const apiData = await updateItem({ id: payload.id, imageFile: payload.imageFile, itemJson });
        const updated = {
          id: apiData.ItemId ?? payload.id,
          ItemName: apiData.ItemName ?? payload.ItemName,
          tags: apiData.tags ?? payload.tags,
          Description: apiData.Description ?? payload.Description,
          Price: apiData.Price ?? payload.Price,
          ava: apiData.ava ?? payload.ava,
          category: apiData.category ?? payload.category,
          image: apiData.ImagePath ?? payload.image,
          imagePreview: payload.imagePreview || apiData.ImagePath
        };
        setMenuItems(prev => prev.map(i => i.id === payload.id ? { ...i, ...updated } : i));
        // If category changed, adjust counts
        const newCategory = updated.category;
        if (prevCategory && newCategory && prevCategory !== newCategory) {
          setCategories(prevCats => prevCats.map(c => {
            if (c.name === prevCategory) return { ...c, itemCount: Math.max(0, (c.itemCount || 0) - 1) };
            if (c.name === newCategory) return { ...c, itemCount: (c.itemCount || 0) + 1 };
            return c;
          }));
        }
      } catch (err) {
        showMsg({ title: 'Update Item Failed', message: err.message, type: 'danger' });
        return;
      }
    }
    handleCloseAllModals();
  };

  const handleStockToggle = (id) => {
    setMenuItems(prev => prev.map(i => i.id === id ? { ...i, ava: !i.ava } : i));
  };

  const handleDeleteItem = async (id) => {
    try {
      await deleteItem(id);
    } catch (err) {
      console.warn('Delete item API warning:', err.message);
    }
    setMenuItems(prev => prev.filter(i => i.id !== id));
    handleCloseAllModals();
  };

  const handleSaveCategory = async (catData) => {
    // Editing existing
    if (editingCategory) {
      setAddingCategory(true);
      try {
        // Try to update on server and capture response
        let apiResp = null;
        try {
          apiResp = await updateCategory(editingCategory.name, { name: catData.name, startTime: catData.startTime, endTime: catData.endTime });
        } catch (apiErr) {
          console.warn('Update category API failed (will attempt refetch or local fallback):', apiErr.message);
        }

        // If server returned updated category, apply it locally. Otherwise try to refetch list.
        if (apiResp) {
          const norm = (t) => {
            if (!t) return '';
            const parts = String(t).split(':');
            if (parts.length >= 2) return parts[0].padStart(2,'0') + ':' + parts[1].padStart(2,'0');
            return String(t);
          };
          const updatedCat = {
            name: apiResp.name || catData.name || editingCategory.name,
            startTime: norm(apiResp.startTime || apiResp.start_time || catData.startTime),
            endTime: norm(apiResp.endTime || apiResp.end_time || catData.endTime),
          };
          setCategories(prev => {
            const newCats = prev.map(c => c.name === editingCategory.name ? { ...c, ...updatedCat } : c);
            try { localStorage.setItem('kleats:categories', JSON.stringify(newCats)); } catch (e) { /* ignore */ }
            return newCats;
          });
        } else {
          // Always refetch to ensure persisted times reflect backend normalization
          try {
            setLoadingCategories(true);
            const refreshed = await fetchCategories({});
            setCategories(refreshed);
          } catch (err) {
            // fallback to local update if refetch fails
            setCategories(prev => prev.map(c => c.name === editingCategory.name ? { ...c, name: catData.name, startTime: catData.startTime, endTime: catData.endTime } : c));
          } finally {
            setLoadingCategories(false);
          }
        }

        handleCloseAllModals();
      } catch (err) {
        showMsg({ title: 'Update Category Failed', message: err.message, type: 'danger' });
      } finally {
        setAddingCategory(false);
      }
      return;
    }
    // Adding new
    if (categories.some(c => c.name.toLowerCase() === catData.name.toLowerCase())) {
      showMsg({ title: 'Category Exists', message: `A category named "${catData.name}" already exists. Please choose a different name.`, type: 'warning' });
      return;
    }
    setAddingCategory(true);
    try {
      await addCategory({ name: catData.name, startTime: catData.startTime, endTime: catData.endTime });
      try {
        setLoadingCategories(true);
        const refreshed = await fetchCategories({});
        setCategories(refreshed);
      } catch (err) {
        setCategories(prev => [...prev, { ...catData, itemCount: 0 }]);
      } finally {
        setLoadingCategories(false);
      }
      handleCloseAllModals();
    } catch (err) {
      showMsg({ title: 'Add Category Failed', message: err.message, type: 'danger' });
    } finally {
      setAddingCategory(false);
    }
  };

  const handleDeleteCategory = async (categoryOrName) => {
    const catName = typeof categoryOrName === 'string' ? categoryOrName : categoryOrName?.name;
    if (!catName) return;

    // Determine current item count from categories state or loaded menu items
    const catObj = categories.find(c => c.name.toLowerCase() === catName.toLowerCase());
    const itemsInCat = menuItems.filter(i => (i.category || '').toLowerCase() === catName.toLowerCase());
    const count = (catObj && typeof catObj.itemCount === 'number') ? catObj.itemCount : itemsInCat.length;

    if (count > 0) {
      showMsg({
        title: 'Cannot Delete Category',
        message: `Category "${catName}" contains ${count} item${count > 1 ? 's' : ''}.\n\nCategories with existing items cannot be deleted. Please delete or reassign all items in this category first.`,
        type: 'warning',
        confirmText: 'Understood'
      });
      return;
    }

    showMsg({
      title: 'Delete Category',
      message: `Are you sure you want to delete the empty category "${catName}"?\n\nThis action cannot be undone.`,
      type: 'danger',
      confirmText: 'Delete Category',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          setLoadingCategories(true);
          await deleteCategory(catName);

          // Remove from categories state
          setCategories(prev => prev.filter(c => c.name.toLowerCase() !== catName.toLowerCase()));

          // If user was currently viewing this category, navigate back to category list
          if (selectedCategory && selectedCategory.toLowerCase() === catName.toLowerCase()) {
            setSelectedCategory(null);
          }

          handleCloseAllModals();
        } catch (err) {
          showMsg({
            title: 'Delete Failed',
            message: err.message || 'Unable to delete category.',
            type: 'danger'
          });
        } finally {
          setLoadingCategories(false);
        }
      }
    });
  };

  // Build itemsToShow but keep last-known items if server returns empty; also annotate availability
  const itemsToShow = selectedCategory ? menuItems
    .filter(i => i.category === selectedCategory)
    .map(i => ({
      ...i,
      _availability: itemAvailability(i, categories.find(c => c.name === selectedCategory) || {}),
    })) : [];

  const [loadingItems, setLoadingItems] = useState(false);

  return (
    <Layout metrics={dummyMetrics} onLogout={onLogout} navigateTo={navigateTo} currentPage={currentPage}>
      {!selectedCategory ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">Menu Items</h1>
              <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
                Manage food categories, items, pricing and availability
              </p>
            </div>
            <button
              onClick={() => setIsCategoryModalOpen(true)}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg shadow-sm hover:bg-red-700 transition-colors self-start sm:self-auto"
            >
              + Add New Category
            </button>
          </div>
          {loadingCategories ? (
            <p className="text-sm text-gray-500">Loading categories...</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {categories.map(cat => (
                <CategoryCard
                  key={cat.name}
                  category={cat}
                  onSelectCategory={handleSelectCategory}
                  onEdit={(c) => { setEditingCategory(c); setIsCategoryModalOpen(true); }}
                  onDelete={handleDeleteCategory}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <div>
              <button
                onClick={handleBackToCategories}
                className="text-xs font-semibold text-red-600 hover:text-red-700 transition-colors mb-1 inline-flex items-center"
              >
                ← Back to Categories
              </button>
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">{selectedCategory}</h1>
              <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
                Manage items, pricing and stock for {selectedCategory}
              </p>
            </div>
            <button
              onClick={handleAddNewItem}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg shadow-sm hover:bg-red-700 transition-colors self-start sm:self-auto"
            >
              + Add New Item
            </button>
          </div>
          {loadingItems ? (
            <p className="text-sm text-gray-500">Loading items...</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {itemsToShow.map(item => <MenuItemCard key={item.id} item={item} onEdit={handleEditItem} onStockToggle={handleStockToggle} />)}
            </div>
          )}
        </>
      )}
  {editingItem && <EditMenuItemModal item={editingItem} isAddingNew={isAddingNew} onClose={handleCloseAllModals} onSave={handleSaveItem} onDelete={handleDeleteItem} />}
  {isCategoryModalOpen && (
    <CategoryEditModal
      category={editingCategory}
      onClose={handleCloseAllModals}
      onSave={handleSaveCategory}
      onDelete={handleDeleteCategory}
      loading={addingCategory}
      categoryNames={categories.map(c => c.name)}
    />
  )}
  <MessageBox
    isOpen={Boolean(msgBox)}
    title={msgBox?.title}
    message={msgBox?.message}
    type={msgBox?.type}
    confirmText={msgBox?.confirmText}
    cancelText={msgBox?.cancelText}
    onConfirm={msgBox?.onConfirm}
    onCancel={msgBox?.onCancel}
  />
    </Layout>
  );
};

export default MenuPage;
