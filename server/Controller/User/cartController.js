const itemRepo = require('../../Services/itemsServices/itemsCRUD.js');

// In-memory state store for active user carts
const userCartStore = new Map();

async function addToCart(req, res) {
  try {
    const itemId = Number(req.query.id);
    const quantity = Number(req.query.quantity);
    const userId = req.payload.userId;

    if (!itemId || !quantity || Number.isNaN(itemId) || Number.isNaN(quantity) || quantity <= 0) {
      const missingParam = !itemId ? 'itemId' : 'quantity';
      return res.status(400).json({
        code: 0,
        message: `${missingParam} is missing. Please provide all required parameters.`
      });
    }

    const item = await itemRepo.getItemById(itemId);
    if (!item) {
      return res.status(404).json({
        code: 0,
        message: "Item not found."
      });
    }

    const { ava, startTime, endTime } = item;
    const currentTime = new Date();
    if (!ava) {
      return res.json({ code: -1, message: `Item Id ${itemId} is currently unavailable.` });
    }

    if (startTime && endTime) {
      let startTimef = new Date();
      let endTimef = new Date();

      const [startHour, startMinute] = startTime.split(":").map(Number);
      const [endHour, endMinute] = endTime.split(":").map(Number);

      startTimef.setHours(startHour, startMinute, 0);
      endTimef.setHours(endHour, endMinute, 0);

      if (currentTime < startTimef || currentTime > endTimef) {
        return res.json({ code: 0, message: `Item ID ${itemId} is only available from ${startTime} to ${endTime}.` });
      }
    }

    let userCart = userCartStore.get(userId);

    if (userCart) {
      if (userCart.canteenId && userCart.canteenId !== item.canteenId) {
        return res.status(409).json({
          code: 0,
          message: 'All items in the cart must be from the same canteen.'
        });
      }

      userCart.cart = userCart.cart || [];
      const idx = userCart.cart.findIndex(ci => Number(ci.itemId) === Number(itemId));
      if (idx >= 0) {
        const prevQ = Number(userCart.cart[idx].quantity || 0);
        userCart.cart[idx].quantity = prevQ + quantity;
      } else {
        userCart.cart.push({ itemId, quantity });
      }
    } else {
      userCart = {
        canteenId: item.canteenId,
        cart: [{ itemId, quantity }]
      };
    }

    userCartStore.set(userId, userCart);

    return res.status(200).json({
      code: 1,
      message: 'Item added to cart successfully'
    });

  } catch (err) {
    console.error('addToCart error:', err.message);
    return res.status(500).json({ code: -1, message: 'Internal Server error' });
  }
}

async function removeFromCart(req, res) {
  try {
    const itemId = Number(req.query.id);
    const userId = req.payload.userId;

    if (!itemId) {
      return res.status(400).json({
        code: 0,
        message: 'ItemId is missing. Please provide all required parameters.'
      });
    }

    const userCart = userCartStore.get(userId);
    if (!userCart || !userCart.cart || userCart.cart.length === 0) {
      return res.status(404).json({ code: 0, message: "Cart data not found." });
    }

    const initialLength = userCart.cart.length;
    userCart.cart = userCart.cart.filter(item => Number(item.itemId) !== itemId);

    if (userCart.cart.length === initialLength) {
      return res.status(404).json({
        code: 0,
        message: `Item with itemId ${itemId} not found in cart.`,
      });
    }

    if (userCart.cart.length === 0) {
      userCartStore.delete(userId);
    } else {
      userCartStore.set(userId, userCart);
    }

    return res.status(200).json({
      code: 1,
      message: "Item successfully removed from the cart.",
    });

  } catch (err) {
    console.error('removeFromCart error:', err.message);
    return res.status(500).json({ code: -1, message: 'Internal Server error' });
  }
}

async function clearCart(req, res) {
  try {
    const userId = req.payload.userId;

    if (!userCartStore.has(userId)) {
      return res.status(404).json({ code: 0, message: "Cart data not found." });
    }

    userCartStore.delete(userId);

    return res.status(200).json({ code: 1, message: "The cart has been cleared successfully." });

  } catch (err) {
    console.error('clearCart error:', err.message);
    return res.status(500).json({ code: -1, message: 'Internal Server error' });
  }
}

async function updateCart(req, res) {
  try {
    const userId = req.payload.userId;
    let obj = req.body;

    const userCart = userCartStore.get(userId);
    if (!userCart || !userCart.cart || userCart.cart.length === 0) {
      return res.status(404).json({ code: 0, message: "Cart data not found." });
    }

    if (!obj || Object.keys(obj).length === 0) {
      return res.status(400).json({
        code: 0,
        message: "Request body is empty. Please provide the necessary data."
      });
    }

    if (!Array.isArray(obj)) {
      obj = [obj];
    }

    const errors = [];
    const map = new Map(userCart.cart.map(it => [Number(it.itemId), { itemId: Number(it.itemId), quantity: Number(it.quantity || 0) }]));

    for (const item of obj) {
      const id = Number(item?.itemId);
      const qty = Number(item?.quantity);
      if (!id || Number.isNaN(id) || Number.isNaN(qty)) {
        errors.push(`Invalid item data: ${JSON.stringify(item)}`);
        continue;
      }
      if (qty <= 0) {
        map.delete(id);
        continue;
      }
      if (!map.has(id)) {
        errors.push(`Item ID ${id} not found in the cart.`);
        continue;
      }
      map.set(id, { itemId: id, quantity: qty });
    }

    userCart.cart = Array.from(map.values());
    if (userCart.cart.length === 0) {
      userCartStore.delete(userId);
    } else {
      userCartStore.set(userId, userCart);
    }

    return res.status(200).json({
      code: 1,
      message: 'Cart Updated Successfully.',
      errors: errors.length ? errors : undefined
    });

  } catch (err) {
    console.error('updateCart error:', err.message);
    return res.status(500).json({ code: -1, message: 'Internal Server error' });
  }
}

async function getCartItems(req, res) {
  const userId = req.payload.userId;

  try {
    const userCart = userCartStore.get(userId);

    if (!userCart || !userCart.cart || userCart.cart.length === 0) {
      return res.json({ code: 0, message: "Cart is empty." });
    }

    const currentTime = new Date();
    const fetchedItems = await Promise.all(
      userCart.cart.map(cartItem => itemRepo.getItemById(cartItem.itemId))
    );

    const cart = [];

    for (let i = 0; i < fetchedItems.length; i++) {
      const item = fetchedItems[i];
      const cartItem = userCart.cart[i];

      if (!item) continue;

      const { ava, startTime, endTime } = item;
      const itemWithMeta = { ...item, code: 1, quantity: cartItem.quantity || 1 };

      if (!ava) {
        itemWithMeta.code = -1;
        itemWithMeta.message = `Item ID ${cartItem.itemId} is currently unavailable.`;
      }

      if (startTime && endTime) {
        const [startHour, startMinute] = startTime.split(":").map(Number);
        const [endHour, endMinute] = endTime.split(":").map(Number);

        const startTimeObj = new Date(currentTime);
        startTimeObj.setHours(startHour, startMinute, 0, 0);

        const endTimeObj = new Date(currentTime);
        endTimeObj.setHours(endHour, endMinute, 0, 0);

        if (currentTime < startTimeObj || currentTime > endTimeObj) {
          itemWithMeta.code = 0;
          itemWithMeta.message = `Item ID ${cartItem.itemId} is only available from ${startTime} to ${endTime}.`;
        }
      }

      cart.push(itemWithMeta);
    }

    const canteenData = await itemRepo.getCanteenDataById(userCart.canteenId);

    const response = {
      canteenId: userCart.canteenId,
      CanteenName: canteenData?.CanteenName || '',
      Location: canteenData?.Location || '',
      fromTime: canteenData?.fromTime || '',
      ToTime: canteenData?.ToTime || '',
      cart
    };

    return res.json({ code: 1, message: "Cart Fetched Successfully.", data: response });

  } catch (err) {
    console.error("Cart fetch error:", err);
    return res.status(500).json({ code: -1, message: "Internal Server Error." });
  }
}

function getRawCart(userId) {
  return userCartStore.get(userId) || null;
}

function clearRawCart(userId) {
  userCartStore.delete(userId);
}

module.exports = {
  addToCart,
  removeFromCart,
  clearCart,
  updateCart,
  getCartItems,
  getRawCart,
  clearRawCart,
};