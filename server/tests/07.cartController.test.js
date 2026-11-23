/**
 * Test Suite 7: Cart Controller
 * File: Controller/User/cartController.js
 */

jest.mock('../Services/itemsServices/itemsCRUD.js');
const itemRepo = require('../Services/itemsServices/itemsCRUD.js');

const {
  addToCart,
  removeFromCart,
  clearCart,
  updateCart,
  getCartItems,
  getRawCart,
  clearRawCart
} = require('../Controller/User/cartController');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

function makeItem(overrides = {}) {
  return {
    ItemId: 101,
    ItemName: 'Biryani',
    Price: 80,
    canteenId: 1,
    ava: true,
    startTime: '08:00',
    endTime: '22:00',
    ...overrides
  };
}

describe('Cart Controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Clear the internal cart store between tests
    clearRawCart(1);
    clearRawCart(2);
    clearRawCart(99);
  });

  // ─── addToCart ───────────────────────────────────────────────
  describe('addToCart()', () => {
    test('returns 400 when itemId is missing', async () => {
      const req = { query: { quantity: '2' }, payload: { userId: 1 } };
      const res = mockRes();

      await addToCart(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('returns 400 when quantity is 0 or negative', async () => {
      const req = { query: { id: '101', quantity: '0' }, payload: { userId: 1 } };
      const res = mockRes();

      await addToCart(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('returns 404 when item does not exist', async () => {
      itemRepo.getItemById = jest.fn().mockResolvedValue(null);

      const req = { query: { id: '999', quantity: '1' }, payload: { userId: 1 } };
      const res = mockRes();

      await addToCart(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    test('returns error when item is not available (ava=false)', async () => {
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem({ ava: false }));

      const req = { query: { id: '101', quantity: '1' }, payload: { userId: 1 } };
      const res = mockRes();

      await addToCart(req, res);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: -1 }));
    });

    test('successfully adds item to empty cart', async () => {
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem());

      const req = { query: { id: '101', quantity: '2' }, payload: { userId: 1 } };
      const res = mockRes();

      await addToCart(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 1 }));

      const cart = getRawCart(1);
      expect(cart.cart[0].itemId).toBe(101);
      expect(cart.cart[0].quantity).toBe(2);
    });

    test('increments quantity when same item added twice', async () => {
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem());

      const req = { query: { id: '101', quantity: '1' }, payload: { userId: 1 } };
      const res = mockRes();

      await addToCart(req, res);
      await addToCart(req, res);

      const cart = getRawCart(1);
      expect(cart.cart[0].quantity).toBe(2);
    });

    test('returns 409 when item is from a different canteen', async () => {
      // Add item from canteen 1
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem({ ItemId: 101, canteenId: 1 }));
      const req1 = { query: { id: '101', quantity: '1' }, payload: { userId: 2 } };
      await addToCart(req1, mockRes());

      // Try to add item from canteen 2
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem({ ItemId: 202, canteenId: 2 }));
      const req2 = { query: { id: '202', quantity: '1' }, payload: { userId: 2 } };
      const res2 = mockRes();

      await addToCart(req2, res2);

      expect(res2.status).toHaveBeenCalledWith(409);
    });
  });

  // ─── removeFromCart ───────────────────────────────────────────
  describe('removeFromCart()', () => {
    test('returns 400 when itemId is missing', async () => {
      const req = { query: {}, payload: { userId: 1 } };
      const res = mockRes();

      await removeFromCart(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('returns 404 when cart is empty', async () => {
      const req = { query: { id: '101' }, payload: { userId: 99 } };
      const res = mockRes();

      await removeFromCart(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    test('successfully removes item from cart', async () => {
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem());
      const addReq = { query: { id: '101', quantity: '1' }, payload: { userId: 1 } };
      await addToCart(addReq, mockRes());

      const req = { query: { id: '101' }, payload: { userId: 1 } };
      const res = mockRes();
      await removeFromCart(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(getRawCart(1)).toBeNull();
    });
  });

  // ─── clearCart ───────────────────────────────────────────────
  describe('clearCart()', () => {
    test('returns 404 when cart does not exist', async () => {
      const req = { payload: { userId: 99 } };
      const res = mockRes();

      await clearCart(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    test('successfully clears the cart', async () => {
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem());
      const addReq = { query: { id: '101', quantity: '1' }, payload: { userId: 1 } };
      await addToCart(addReq, mockRes());

      const req = { payload: { userId: 1 } };
      const res = mockRes();
      await clearCart(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(getRawCart(1)).toBeNull();
    });
  });

  // ─── updateCart ───────────────────────────────────────────────
  describe('updateCart()', () => {
    test('returns 404 when cart is empty', async () => {
      const req = { payload: { userId: 99 }, body: { itemId: 101, quantity: 3 } };
      const res = mockRes();

      await updateCart(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    test('successfully updates quantity of an item', async () => {
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem());
      const addReq = { query: { id: '101', quantity: '1' }, payload: { userId: 1 } };
      await addToCart(addReq, mockRes());

      const req = { payload: { userId: 1 }, body: { itemId: 101, quantity: 5 } };
      const res = mockRes();
      await updateCart(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      const cart = getRawCart(1);
      expect(cart.cart[0].quantity).toBe(5);
    });

    test('removes item from cart when quantity set to 0', async () => {
      itemRepo.getItemById = jest.fn().mockResolvedValue(makeItem());
      const addReq = { query: { id: '101', quantity: '2' }, payload: { userId: 1 } };
      await addToCart(addReq, mockRes());

      const req = { payload: { userId: 1 }, body: { itemId: 101, quantity: 0 } };
      const res = mockRes();
      await updateCart(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(getRawCart(1)).toBeNull();
    });
  });
});
