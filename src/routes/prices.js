const express = require('express');
const priceController = require('../controllers/priceController');
const { validate } = require('../middleware/validation');

const router = express.Router();

/**
 * @route   GET /api/prices/market-status
 * @desc    Get current market status
 * @access  Public
 */
router.get('/market-status', priceController.getMarketStatus);

/**
 * @route   GET /api/prices/active-symbols
 * @desc    Get all active stock symbols
 * @access  Public
 */
router.get('/active-symbols', priceController.getActiveSymbols);

/**
 * @route   GET /api/prices/historical/:stockSymbol
 * @desc    Get historical prices for a stock
 * @access  Public
 */
router.get('/historical/:stockSymbol', validate('stockSymbol'), priceController.getHistoricalPrices);

/**
 * @route   GET /api/prices/:stockSymbol
 * @desc    Get current price for a stock
 * @access  Public
 */
router.get('/:stockSymbol', validate('stockSymbol'), priceController.getStockPrice);

/**
 * @route   GET /api/prices
 * @desc    Get prices for multiple stocks (query: symbols=RELIANCE,TCS,INFOSYS)
 * @access  Public
 */
router.get('/', priceController.getMultiplePrices);

/**
 * @route   POST /api/prices/update
 * @desc    Update stock prices (all or specific symbols)
 * @access  Public (should be protected in production)
 */
router.post('/update', validate('priceUpdate'), priceController.updatePrices);

module.exports = router;
