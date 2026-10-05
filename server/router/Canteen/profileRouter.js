const express = require('express');
const router = express.Router();
const controller = require('../../Controller/Canteen/profileController');

// Profile Read
router.get('/', controller.getCanteenProfile);
router.get('/details', controller.getCanteenProfile);
router.get('/timings', controller.getCanteenProfile);

// Profile & Operating Hours Update
router.patch('/', controller.updateCanteenProfile);
router.put('/', controller.updateCanteenProfile);
router.post('/update', controller.updateCanteenProfile);
router.patch('/timings', controller.updateCanteenProfile);
router.put('/timings', controller.updateCanteenProfile);

// Password Reset
router.post('/reset-password', controller.resetCanteenPassword);
router.put('/reset-password', controller.resetCanteenPassword);

// Photo Upload
router.post('/photo', controller.uploadCanteenPhoto);
router.post('/upload-photo', controller.uploadCanteenPhoto);

module.exports = router;
