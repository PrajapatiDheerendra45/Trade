const StockPrice = require('../models/StockPrice');
const StockReward = require('../models/StockReward');
const logger = require('../config/logger');

class PriceController {
  constructor() {
    this.fallbackPrices = new Map();
  }

  /**
   * Generate random stock price for demo purposes
   */
  generateRandomPrice(symbol, previousPrice = null) {
    const basePrices = {
      'RELIANCE': 2500,
      'TCS': 3200,
      'INFOSYS': 1400,
      'HDFC': 1600,
      'ITC': 350,
      'HDFCBANK': 1500,
      'WIPRO': 400,
      'BHARTIARTL': 800,
      'MARUTI': 9000,
      'ASIANPAINT': 3000
    };

    const basePrice = basePrices[symbol] || 1000;
    const volatility = 0.05; // 5% volatility
    const randomFactor = 1 + (Math.random() - 0.5) * 2 * volatility;
    const currentPrice = previousPrice ? previousPrice * randomFactor : basePrice * randomFactor;
    
    return Math.max(currentPrice, 1); // Ensure price is at least 1 INR
  }

  /**
   * Get market status
   */
  getMarketStatus() {
    const now = new Date();
    const hour = now.getHours();
    const day = now.getDay();

    if (day === 0 || day === 6) return 'closed'; // Weekend
    if (hour >= 9 && hour < 15) return 'open';
    else if (hour >= 8 && hour < 9) return 'pre_market';
    else if (hour >= 15 && hour < 16) return 'after_market';
    return 'closed';
  }

  /**
   * Update stock price in database
   */
  async updateStockPrice(symbol) {
    try {
      const existingPrice = await StockPrice.findOne({ stockSymbol: symbol });
      const previousPrice = existingPrice ? parseFloat(existingPrice.price.toString()) : null;
      
      const price = this.generateRandomPrice(symbol, previousPrice);
      const previousClose = previousPrice || price;
      const change = price - previousClose;
      const changePercent = previousClose > 0 ? (change / previousClose) * 100 : 0;

      const updatedPrice = await StockPrice.findOneAndUpdate(
        { stockSymbol: symbol },
        {
          stockSymbol: symbol,
          price: price.toFixed(4),
          previousClose: previousClose.toFixed(4),
          change: change.toFixed(4),
          changePercent: changePercent.toFixed(2),
          volume: Math.floor(Math.random() * 1000000) + 100000,
          priceTime: new Date(),
          marketStatus: this.getMarketStatus(),
          source: 'demo_api'
        },
        { 
          upsert: true, 
          new: true,
          runValidators: true
        }
      );

      this.fallbackPrices.set(symbol, price.toFixed(4));
      logger.info(`Updated price for ${symbol}: ${price.toFixed(4)} INR`);
      return updatedPrice;
    } catch (error) {
      logger.error(`Failed to update price for ${symbol}:`, error);
      throw error;
    }
  }

  /**
   * Get all unique stock symbols from rewards
   */
  async getActiveStockSymbols() {
    const symbols = await StockReward.distinct('stockSymbol', { status: 'processed' });
    return symbols;
  }
  /**
   * GET /api/prices/:stockSymbol - Get current price for a stock
   */
  async getStockPrice(req, res, next) {
    try {
      const { stockSymbol } = req.params;

      logger.info(`Fetching price for ${stockSymbol}`);

      let stockPrice = await StockPrice.findOne({ stockSymbol: stockSymbol.toUpperCase() });
      
      if (!stockPrice) {
        // If no price exists, create one
        stockPrice = await this.updateStockPrice(stockSymbol.toUpperCase());
      } else {
        // Check if price is stale (older than 2 hours)
        const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
        if (stockPrice.priceTime < twoHoursAgo) {
          logger.info(`Price for ${stockSymbol} is stale, updating...`);
          stockPrice = await this.updateStockPrice(stockSymbol.toUpperCase());
        }
      }

      res.json({
        success: true,
        message: `Price retrieved for ${stockSymbol}`,
        data: {
          stockSymbol: stockPrice.stockSymbol,
          price: stockPrice.price,
          previousClose: stockPrice.previousClose,
          change: stockPrice.change,
          changePercent: stockPrice.changePercent,
          volume: stockPrice.volume,
          marketStatus: stockPrice.marketStatus,
          priceTime: stockPrice.priceTime,
          source: stockPrice.source
        }
      });

    } catch (error) {
      logger.error('Error in getStockPrice:', error);
      next(error);
    }
  }

  /**
   * GET /api/prices - Get prices for multiple stocks
   */
  async getMultiplePrices(req, res, next) {
    try {
      const { symbols } = req.query;
      
      if (!symbols) {
        return res.status(400).json({
          success: false,
          message: 'Symbols parameter is required'
        });
      }

      const symbolArray = symbols.split(',').map(s => s.trim().toUpperCase());
      
      logger.info(`Fetching prices for multiple stocks: ${symbolArray.join(', ')}`);

      const prices = [];
      const errors = [];

      for (const symbol of symbolArray) {
        try {
          let stockPrice = await StockPrice.findOne({ stockSymbol: symbol });
          
          if (!stockPrice) {
            stockPrice = await this.updateStockPrice(symbol);
          } else {
            const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
            if (stockPrice.priceTime < twoHoursAgo) {
              stockPrice = await this.updateStockPrice(symbol);
            }
          }

          prices.push({
            stockSymbol: stockPrice.stockSymbol,
            price: stockPrice.price,
            previousClose: stockPrice.previousClose,
            change: stockPrice.change,
            changePercent: stockPrice.changePercent,
            volume: stockPrice.volume,
            marketStatus: stockPrice.marketStatus,
            priceTime: stockPrice.priceTime,
            source: stockPrice.source
          });
        } catch (error) {
          errors.push({
            symbol,
            error: error.message
          });
        }
      }

      res.json({
        success: true,
        message: `Retrieved prices for ${prices.length} out of ${symbolArray.length} stocks`,
        data: {
          prices,
          errors,
          requestedCount: symbolArray.length,
          successCount: prices.length,
          errorCount: errors.length
        }
      });

    } catch (error) {
      logger.error('Error in getMultiplePrices:', error);
      next(error);
    }
  }

  /**
   * POST /api/prices/update - Update stock prices
   */
  async updatePrices(req, res, next) {
    try {
      const { symbols } = req.body;

      if (symbols && Array.isArray(symbols)) {
        // Update specific symbols
        logger.info(`Updating prices for specific stocks: ${symbols.join(', ')}`);
        const results = [];
        const errors = [];

        for (const symbol of symbols.map(s => s.toUpperCase())) {
          try {
            const result = await this.updateStockPrice(symbol);
            results.push(result);
          } catch (error) {
            errors.push({ symbol, error: error.message });
          }
        }
        
        res.json({
          success: true,
          message: `Price update completed for ${symbols.length} stocks`,
          data: {
            requestedSymbols: symbols,
            successCount: results.length,
            errorCount: errors.length,
            results: results.map(r => ({
              stockSymbol: r.stockSymbol,
              price: r.price,
              priceTime: r.priceTime
            })),
            errors
          }
        });
      } else {
        // Update all active stock prices
        logger.info('Updating all active stock prices');
        const activeSymbols = await this.getActiveStockSymbols();
        
        if (activeSymbols.length === 0) {
          return res.json({
            success: true,
            message: 'No active stocks found to update prices',
            data: {
              successCount: 0,
              errorCount: 0,
              results: [],
              errors: []
            }
          });
        }

        const results = [];
        const errors = [];

        for (const symbol of activeSymbols) {
          try {
            const result = await this.updateStockPrice(symbol);
            results.push(result);
          } catch (error) {
            errors.push({ symbol, error: error.message });
          }
        }
        
        res.json({
          success: true,
          message: `Price update completed for all active stocks`,
          data: {
            successCount: results.length,
            errorCount: errors.length,
            results: results.map(r => ({
              stockSymbol: r.stockSymbol,
              price: r.price,
              priceTime: r.priceTime
            })),
            errors
          }
        });
      }

    } catch (error) {
      logger.error('Error in updatePrices:', error);
      next(error);
    }
  }

  /**
   * GET /api/prices/historical/:stockSymbol - Get historical prices
   */
  async getHistoricalPrices(req, res, next) {
    try {
      const { stockSymbol } = req.params;
      const { days = 30 } = req.query;

      logger.info(`Fetching historical prices for ${stockSymbol}, ${days} days`);

      // Get current price for base calculation
      let currentPrice = await StockPrice.findOne({ stockSymbol: stockSymbol.toUpperCase() });
      if (!currentPrice) {
        currentPrice = await this.updateStockPrice(stockSymbol.toUpperCase());
      }

      const basePrice = parseFloat(currentPrice.price.toString());
      const historicalPrices = [];

      // Generate sample historical data
      for (let i = parseInt(days); i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        
        const volatility = 0.03;
        const randomFactor = 1 + (Math.random() - 0.5) * 2 * volatility;
        const price = basePrice * randomFactor;
        
        historicalPrices.push({
          date: date.toISOString().split('T')[0],
          price: price.toFixed(4),
          volume: Math.floor(Math.random() * 500000) + 100000
        });
      }

      res.json({
        success: true,
        message: `Historical prices retrieved for ${stockSymbol}`,
        data: {
          stockSymbol: stockSymbol.toUpperCase(),
          days: parseInt(days),
          historicalPrices,
          dataPoints: historicalPrices.length
        }
      });

    } catch (error) {
      logger.error('Error in getHistoricalPrices:', error);
      next(error);
    }
  }

  /**
   * GET /api/prices/market-status - Get current market status
   */
  async getMarketStatus(req, res, next) {
    try {
      const marketStatus = this.getMarketStatus();
      const now = new Date();

      res.json({
        success: true,
        message: 'Market status retrieved',
        data: {
          marketStatus,
          currentTime: now,
          timezone: 'IST',
          marketHours: {
            preMarket: '08:00 - 09:15',
            regular: '09:15 - 15:30',
            afterMarket: '15:30 - 16:00',
            closed: 'Other times and weekends'
          }
        }
      });

    } catch (error) {
      logger.error('Error in getMarketStatus:', error);
      next(error);
    }
  }

  /**
   * GET /api/prices/active-symbols - Get all active stock symbols
   */
  async getActiveSymbols(req, res, next) {
    try {
      const symbols = await this.getActiveStockSymbols();
      
      // Get latest prices for these symbols
      const pricesData = await StockPrice.find(
        { stockSymbol: { $in: symbols } },
        { stockSymbol: 1, price: 1, priceTime: 1, marketStatus: 1 }
      ).sort({ stockSymbol: 1 });

      res.json({
        success: true,
        message: `Found ${symbols.length} active stock symbols`,
        data: {
          activeSymbols: symbols,
          count: symbols.length,
          pricesData: pricesData.map(p => ({
            stockSymbol: p.stockSymbol,
            price: p.price,
            priceTime: p.priceTime,
            marketStatus: p.marketStatus
          }))
        }
      });

    } catch (error) {
      logger.error('Error in getActiveSymbols:', error);
      next(error);
    }
  }
}

module.exports = new PriceController();
