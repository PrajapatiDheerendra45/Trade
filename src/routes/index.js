const express = require('express');
const rewardRoutes = require('./rewards');
const priceRoutes = require('./prices');

const router = express.Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Stocky API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API routes
router.use('/', rewardRoutes);
router.use('/prices', priceRoutes);

// API documentation endpoint
router.get('/docs', (req, res) => {
  res.json({
    success: true,
    message: 'Stocky API Documentation',
    endpoints: {
      rewards: {
        'POST /reward': 'Record a stock reward for a user',
        'GET /today-stocks/:userId': 'Get user\'s stock rewards for today',
        'GET /historical-inr/:userId': 'Get historical INR value of user\'s rewards',
        'GET /stats/:userId': 'Get user statistics',
        'GET /portfolio/:userId': 'Get user\'s complete portfolio',
        'POST /reward/refund': 'Refund a reward'
      },
      prices: {
        'GET /prices/:stockSymbol': 'Get current price for a stock',
        'GET /prices': 'Get prices for multiple stocks',
        'POST /prices/update': 'Update stock prices',
        'GET /prices/historical/:stockSymbol': 'Get historical prices',
        'GET /prices/market-status': 'Get current market status',
        'GET /prices/active-symbols': 'Get all active stock symbols'
      },
      utility: {
        'GET /health': 'Health check endpoint',
        'GET /docs': 'API documentation'
      }
    },
    examples: {
      createReward: {
        method: 'POST',
        url: '/api/reward',
        body: {
          userId: 'user123',
          stockSymbol: 'RELIANCE',
          quantity: 2.5,
          reason: 'onboarding',
          idempotencyKey: 'unique-key-123'
        }
      },
      getTodayStocks: {
        method: 'GET',
        url: '/api/today-stocks/user123'
      },
      getPortfolio: {
        method: 'GET',
        url: '/api/portfolio/user123'
      },
      getStockPrice: {
        method: 'GET',
        url: '/api/prices/RELIANCE'
      },
      updatePrices: {
        method: 'POST',
        url: '/api/prices/update',
        body: {
          symbols: ['RELIANCE', 'TCS', 'INFOSYS']
        }
      }
    }
  });
});

module.exports = router;
