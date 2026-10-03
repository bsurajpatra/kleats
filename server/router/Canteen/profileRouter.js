const express = require('express');
const router = express.Router();
const controller = require('../../Controller/Canteen/profileController');

router.get('/', controller.getCanteenProfile);
router.get('/details', controller.getCanteenProfile);
router.get('/timings', controller.getCanteenProfile);
router.patch('/', controller.updateCanteenTimings);
router.patch('/timings', controller.updateCanteenTimings);
router.put('/', controller.updateCanteenTimings);
router.put('/timings', controller.updateCanteenTimings);

module.exports = router;
