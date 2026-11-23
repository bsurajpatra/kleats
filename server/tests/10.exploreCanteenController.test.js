/**
 * Test Suite 10: Explore Canteen Controller
 * File: Controller/Explore/canteen/canteenController.js
 */

jest.mock('../Services/itemsServices/itemsCRUD');
jest.mock('../Services/Helper/GetCanteenId');
jest.mock('../Config/redis');

const itemsCRUD = require('../Services/itemsServices/itemsCRUD');
const canteenHelper = require('../Services/Helper/GetCanteenId');
const redis = require('../Config/redis');

// Mock getOrSetCache to call fetchFn directly (bypass Redis in tests)
redis.getOrSetCache = jest.fn().mockImplementation(async (_key, _ttl, fetchFn) => fetchFn());

const { getCanteens, getCanteenById, getCanteenCategories } =
  require('../Controller/Explore/canteen/canteenController');

function mockRes() {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  return r;
}

const sampleCanteen = {
  canteenId: 1,
  CanteenName: 'KL Adda',
  Location: 'C-Block',
  fromTime: '08:00',
  ToTime: '22:00',
  isOpen: true
};

describe('Explore Canteen Controller', () => {
  beforeEach(() => jest.clearAllMocks());

  // ─── getCanteens ─────────────────────────────────────────────
  describe('getCanteens()', () => {
    test('returns all canteens with code 1', async () => {
      canteenHelper.getIds = jest.fn().mockResolvedValue([1, 2]);
      itemsCRUD.getCanteenDataById = jest.fn()
        .mockResolvedValueOnce(sampleCanteen)
        .mockResolvedValueOnce({ ...sampleCanteen, canteenId: 2, CanteenName: 'KL Cafe' });

      const req = {};
      const res = mockRes();

      await getCanteens(req, res);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        code: 1,
        data: expect.arrayContaining([
          expect.objectContaining({ CanteenName: 'KL Adda' })
        ])
      }));
    });

    test('returns empty array when no canteens exist', async () => {
      canteenHelper.getIds = jest.fn().mockResolvedValue([]);
      itemsCRUD.getCanteenDataById = jest.fn();

      const req = {};
      const res = mockRes();

      await getCanteens(req, res);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 1, data: [] }));
    });

    test('returns 500 on DB error', async () => {
      canteenHelper.getIds = jest.fn().mockRejectedValue(new Error('DB Error'));

      const req = {};
      const res = mockRes();

      await getCanteens(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: -1 }));
    });
  });

  // ─── getCanteenById ───────────────────────────────────────────
  describe('getCanteenById()', () => {
    test('returns 400 when canteen_id param missing', async () => {
      const req = { params: {} };
      const res = mockRes();

      await getCanteenById(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('returns 404 when canteen is not in the list', async () => {
      canteenHelper.getIds = jest.fn().mockResolvedValue([1, 2]);
      itemsCRUD.getCanteenDataById = jest.fn();

      const req = { params: { canteen_id: '999' } };
      const res = mockRes();

      await getCanteenById(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    test('returns canteen data with code 1 when found', async () => {
      canteenHelper.getIds = jest.fn().mockResolvedValue([1]);
      itemsCRUD.getCanteenDataById = jest.fn().mockResolvedValue(sampleCanteen);

      const req = { params: { canteen_id: '1' } };
      const res = mockRes();

      await getCanteenById(req, res);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        code: 1,
        data: expect.objectContaining({ CanteenName: 'KL Adda' })
      }));
    });

    test('returns 500 on unexpected error', async () => {
      canteenHelper.getIds = jest.fn().mockRejectedValue(new Error('Unexpected'));

      const req = { params: { canteen_id: '1' } };
      const res = mockRes();

      await getCanteenById(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  // ─── getCanteenCategories ─────────────────────────────────────
  describe('getCanteenCategories()', () => {
    test('returns 400 when canteen_id param missing', async () => {
      const req = { params: {} };
      const res = mockRes();

      await getCanteenCategories(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('returns categories with code 1', async () => {
      const cats = [{ name: 'Biryani', no_of_items: 5 }];
      itemsCRUD.getCategoryCanteen = jest.fn().mockResolvedValue(cats);

      const req = { params: { canteen_id: '1' } };
      const res = mockRes();

      await getCanteenCategories(req, res);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        code: 1,
        data: expect.arrayContaining([expect.objectContaining({ name: 'Biryani' })])
      }));
    });

    test('returns 500 on DB error', async () => {
      itemsCRUD.getCategoryCanteen = jest.fn().mockRejectedValue(new Error('DB Error'));

      const req = { params: { canteen_id: '1' } };
      const res = mockRes();

      await getCanteenCategories(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
