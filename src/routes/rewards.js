const express = require('express');
const rewardController = require('../controllers/rewardController');
const { validate } = require('../middleware/validation');

const router = express.Router();

router.post('/reward', validate('reward'), (req, res, next) => rewardController.createReward(req, res, next));
router.get('/today-stocks/:userId', validate('userId'), (req, res, next) => rewardController.getTodayStocks(req, res, next));
router.get('/historical-inr/:userId', validate('userId'), (req, res, next) => rewardController.getHistoricalInr(req, res, next));
router.get('/stats/:userId', validate('userId'), (req, res, next) => rewardController.getUserStats(req, res, next));
router.get('/portfolio/:userId', validate('userId'), (req, res, next) => rewardController.getUserPortfolio(req, res, next));
router.post('/reward/refund', validate('refund'), (req, res, next) => rewardController.refundReward(req, res, next));

module.exports = router;
