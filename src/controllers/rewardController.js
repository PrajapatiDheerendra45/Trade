const { v4: uuidv4 } = require('uuid');
const StockReward = require('../models/StockReward');
const UserPortfolio = require('../models/UserPortfolio');
const LedgerEntry = require('../models/LedgerEntry');
const StockPrice = require('../models/StockPrice');
const axios = require('axios');
const logger = require('../config/logger');

class RewardController {
  constructor() {
    // Fee rates configuration
    this.feeRates = {
      brokerage: parseFloat(process.env.BROKERAGE_FEE) || 0.25,    // 0.25%
      stt: parseFloat(process.env.STT_FEE) || 0.1,                // 0.1%
      gst: parseFloat(process.env.GST_FEE) || 18.0,               // 18% on brokerage
      regulatory: parseFloat(process.env.REGULATORY_FEE) || 0.05   // 0.05%
    };
    this.fallbackPrices = new Map();

    this.createReward = this.createReward.bind(this);
    this.getTodayStocks = this.getTodayStocks.bind(this);
    this.getHistoricalInr = this.getHistoricalInr.bind(this);
    this.getUserStats = this.getUserStats.bind(this);
    this.getUserPortfolio = this.getUserPortfolio.bind(this);
    this.refundReward = this.refundReward.bind(this);
  }

  /**
   * Calculate all fees for a stock purchase
   */
  calculateFees(totalValue) {
    const brokerage = (totalValue * this.feeRates.brokerage) / 100;
    const stt = (totalValue * this.feeRates.stt) / 100;
    const gstOnBrokerage = (brokerage * this.feeRates.gst) / 100;
    const regulatory = (totalValue * this.feeRates.regulatory) / 100;

    return {
      brokerage: parseFloat(brokerage.toFixed(4)),
      stt: parseFloat(stt.toFixed(4)),
      gst: parseFloat(gstOnBrokerage.toFixed(4)),
      regulatory: parseFloat(regulatory.toFixed(4)),
      total: parseFloat((brokerage + stt + gstOnBrokerage + regulatory).toFixed(4))
    };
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
   * Get current stock price
   */
  async getCurrentPrice(symbol) {
    try {
      const stockPrice = await StockPrice.findOne({ stockSymbol: symbol });
      
      if (!stockPrice) {
        // If no price exists, create one
        await this.updateStockPrice(symbol);
        return await StockPrice.findOne({ stockSymbol: symbol });
      }

      // Check if price is stale (older than 2 hours)
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      if (stockPrice.priceTime < twoHoursAgo) {
        logger.info(`Price for ${symbol} is stale, updating...`);
        await this.updateStockPrice(symbol);
        return await StockPrice.findOne({ stockSymbol: symbol });
      }

      return stockPrice;
    } catch (error) {
      logger.error(`Error getting current price for ${symbol}:`, error);
      throw error;
    }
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
   * Create ledger entries for a stock reward using double-entry bookkeeping
   */
  async createRewardLedgerEntries(rewardData) {
    const {
      rewardId,
      userId,
      stockSymbol,
      quantity,
      pricePerShare,
      totalValue,
      rewardedAt
    } = rewardData;

    const batchId = uuidv4();
    const fees = this.calculateFees(totalValue);
    const totalCost = totalValue + fees.total;

    const entries = [];

    try {
      // 1. Debit: Stock Inventory (User receives stocks)
      entries.push({
        entryId: uuidv4(),
        rewardId,
        userId,
        entryType: 'debit',
        accountType: 'stock_inventory',
        stockSymbol,
        amountINR: totalValue,
        quantity,
        description: `Stock reward: ${quantity} shares of ${stockSymbol} @ ${pricePerShare} INR`,
        transactionDate: rewardedAt,
        status: 'posted',
        batchId
      });

      // 2. Credit: Cash Outflow (Company spends cash for stocks)
      entries.push({
        entryId: uuidv4(),
        rewardId,
        userId,
        entryType: 'credit',
        accountType: 'cash_outflow',
        stockSymbol,
        amountINR: totalValue,
        quantity: 0,
        description: `Cash outflow for stock purchase: ${stockSymbol}`,
        transactionDate: rewardedAt,
        status: 'posted',
        batchId
      });

      // 3-10. Fee entries (brokerage, STT, GST, regulatory)
      const feeTypes = [
        { type: 'brokerage_expense', amount: fees.brokerage, desc: 'Brokerage fee' },
        { type: 'stt_expense', amount: fees.stt, desc: 'STT' },
        { type: 'gst_expense', amount: fees.gst, desc: 'GST on brokerage' },
        { type: 'regulatory_expense', amount: fees.regulatory, desc: 'Regulatory fees' }
      ];

      for (const feeType of feeTypes) {
        // Debit expense
        entries.push({
          entryId: uuidv4(),
          rewardId,
          userId,
          entryType: 'debit',
          accountType: feeType.type,
          stockSymbol,
          amountINR: feeType.amount,
          quantity: 0,
          description: `${feeType.desc} for ${stockSymbol} purchase`,
          transactionDate: rewardedAt,
          status: 'posted',
          batchId
        });

        // Credit cash outflow
        entries.push({
          entryId: uuidv4(),
          rewardId,
          userId,
          entryType: 'credit',
          accountType: 'cash_outflow',
          stockSymbol,
          amountINR: feeType.amount,
          quantity: 0,
          description: `Cash outflow for ${feeType.desc}: ${stockSymbol}`,
          transactionDate: rewardedAt,
          status: 'posted',
          batchId
        });
      }

      // Insert all entries in a single batch
      const createdEntries = await LedgerEntry.insertMany(entries);
      
      logger.info(`Created ${createdEntries.length} ledger entries for reward ${rewardId}`);
      logger.info(`Total cost breakdown - Stock: ${totalValue}, Fees: ${fees.total}, Total: ${totalCost}`);

      return {
        entries: createdEntries,
        batchId,
        fees,
        totalCost
      };

    } catch (error) {
      logger.error(`Failed to create ledger entries for reward ${rewardId}:`, error);
      
      // Attempt to clean up any partially created entries
      if (batchId) {
        await LedgerEntry.deleteMany({ batchId });
        logger.info(`Cleaned up partial ledger entries for batch ${batchId}`);
      }
      
      throw error;
    }
  }

  /**
   * Update user portfolio with new reward
   */
  async updateUserPortfolio(userId, stockSymbol, quantity, pricePerShare, rewardedAt) {
    try {
      const existingPortfolio = await UserPortfolio.findOne({ userId, stockSymbol });

      if (existingPortfolio) {
        // Update existing holding
        const currentQuantity = parseFloat(existingPortfolio.totalQuantity.toString());
        const currentInvested = parseFloat(existingPortfolio.totalInvested.toString());
        
        const newQuantity = currentQuantity + quantity;
        const newInvested = currentInvested + (quantity * pricePerShare);
        const newAvgCost = newInvested / newQuantity;

        existingPortfolio.totalQuantity = newQuantity;
        existingPortfolio.totalInvested = newInvested;
        existingPortfolio.avgCostPerShare = newAvgCost;
        existingPortfolio.lastRewardDate = rewardedAt;

        await existingPortfolio.save();
        logger.info(`Updated portfolio for ${userId} - ${stockSymbol}: ${newQuantity} shares`);
      } else {
        // Create new portfolio entry
        const newPortfolio = new UserPortfolio({
          userId,
          stockSymbol,
          totalQuantity: quantity,
          avgCostPerShare: pricePerShare,
          totalInvested: quantity * pricePerShare,
          firstRewardDate: rewardedAt,
          lastRewardDate: rewardedAt
        });

        await newPortfolio.save();
        logger.info(`Created new portfolio entry for ${userId} - ${stockSymbol}: ${quantity} shares`);
      }
    } catch (error) {
      logger.error(`Failed to update portfolio for ${userId} - ${stockSymbol}:`, error);
      throw error;
    }
  }
  /**
   * POST /api/reward - Record a stock reward for a user
   */
  async createReward(req, res, next) {
    console.log('DEBUG this.getCurrentPrice:', typeof this.getCurrentPrice);
    try {
      const { userId, stockSymbol, quantity, reason, rewardedAt, idempotencyKey } = req.body;

      logger.info(`Processing reward request for user ${userId}: ${quantity} shares of ${stockSymbol}`);

      // Generate unique reward ID
      const rewardId = idempotencyKey || `reward_${userId}_${Date.now()}_${uuidv4().slice(0, 8)}`;

      // Check for duplicate reward (idempotency)
      const existingReward = await StockReward.findOne({ rewardId });
      if (existingReward) {
        logger.warn(`Duplicate reward attempt: ${rewardId}`);
        return res.status(201).json({
          success: true,
          message: 'Reward already processed (duplicate detected)',
          data: {
            reward: {
              rewardId: existingReward.rewardId,
              userId: existingReward.userId,
              stockSymbol: existingReward.stockSymbol,
              quantity: existingReward.quantity,
              pricePerShare: existingReward.pricePerShare,
              totalValue: existingReward.totalValue,
              reason: existingReward.reason,
              status: existingReward.status,
              rewardedAt: existingReward.rewardedAt
            },
            fees: null,
            totalCost: null,
            ledgerEntriesCount: 0
          }
        });
      }

      // Get current stock price
      const stockPrice = await this.getCurrentPrice(stockSymbol.toUpperCase());
      const pricePerShare = parseFloat(stockPrice.price.toString());
      const totalValue = quantity * pricePerShare;

      // Create the reward record
      const reward = new StockReward({
        rewardId,
        userId,
        stockSymbol: stockSymbol.toUpperCase(),
        quantity,
        pricePerShare,
        totalValue,
        rewardedAt: rewardedAt ? new Date(rewardedAt) : new Date(),
        reason,
        status: 'pending'
      });

      await reward.save();
      logger.info(`Created reward record: ${rewardId}`);

      // Create ledger entries
      const ledgerResult = await this.createRewardLedgerEntries({
        rewardId,
        userId,
        stockSymbol: stockSymbol.toUpperCase(),
        quantity,
        pricePerShare,
        totalValue,
        rewardedAt: reward.rewardedAt
      });

      // Update reward with ledger entry references
      reward.ledgerEntries = ledgerResult.entries.map(entry => entry._id);
      reward.status = 'processed';
      await reward.save();

      // Update user portfolio
      await this.updateUserPortfolio(userId, stockSymbol.toUpperCase(), quantity, pricePerShare, reward.rewardedAt);

      logger.info(`Successfully processed reward: ${rewardId} - ${quantity} shares of ${stockSymbol} for user ${userId}`);

      res.status(201).json({
        success: true,
        message: 'Reward processed successfully',
        data: {
          reward: {
            rewardId: reward.rewardId,
            userId: reward.userId,
            stockSymbol: reward.stockSymbol,
            quantity: reward.quantity,
            pricePerShare: reward.pricePerShare,
            totalValue: reward.totalValue,
            reason: reward.reason,
            status: reward.status,
            rewardedAt: reward.rewardedAt
          },
          fees: ledgerResult.fees,
          totalCost: ledgerResult.totalCost,
          ledgerEntriesCount: ledgerResult.entries.length
        }
      });

    } catch (error) {
      logger.error('Error in createReward:', error);
      next(error);
    }
  }

  /**
   * GET /api/today-stocks/:userId - Get user's stock rewards for today
   */
  async getTodayStocks(req, res, next) {
    try {
      const { userId } = req.params;

      logger.info(`Fetching today's stocks for user ${userId}`);

      const today = new Date();
      const startOfDay = new Date(today.setHours(0, 0, 0, 0));
      const endOfDay = new Date(today.setHours(23, 59, 59, 999));

      const todayStocks = await StockReward.find({
        userId,
        rewardedAt: { $gte: startOfDay, $lte: endOfDay },
        status: 'processed'
      }).sort({ rewardedAt: -1 });

      const response = todayStocks.map(reward => ({
        rewardId: reward.rewardId,
        stockSymbol: reward.stockSymbol,
        quantity: reward.quantity,
        pricePerShare: reward.pricePerShare,
        totalValue: reward.totalValue,
        reason: reward.reason,
        rewardedAt: reward.rewardedAt
      }));

      res.json({
        success: true,
        message: `Found ${todayStocks.length} stock rewards for today`,
        data: {
          userId,
          date: new Date().toISOString().split('T')[0],
          rewards: response,
          totalRewards: todayStocks.length,
          totalValue: response.reduce((sum, reward) => sum + reward.totalValue, 0)
        }
      });

    } catch (error) {
      logger.error('Error in getTodayStocks:', error);
      next(error);
    }
  }

  /**
   * GET /api/historical-inr/:userId - Get historical INR value of user's rewards
   */
  async getHistoricalInr(req, res, next) {
    try {
      const { userId } = req.params;

      logger.info(`Fetching historical INR values for user ${userId}`);

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(23, 59, 59, 999);

      // Get all processed rewards up to yesterday
      const rewards = await StockReward.find({
        userId,
        rewardedAt: { $lte: yesterday },
        status: 'processed'
      }).sort({ rewardedAt: 1 });

      // Group by date and calculate daily values
      const dailyValues = new Map();

      for (const reward of rewards) {
        const date = reward.rewardedAt.toISOString().split('T')[0];
        const value = parseFloat(reward.totalValue.toString());

        if (dailyValues.has(date)) {
          dailyValues.set(date, dailyValues.get(date) + value);
        } else {
          dailyValues.set(date, value);
        }
      }

      // Convert to array and sort
      const historicalData = Array.from(dailyValues.entries()).map(([date, value]) => ({
        date,
        totalValue: parseFloat(value.toFixed(4))
      })).sort((a, b) => new Date(a.date) - new Date(b.date));

      // Calculate cumulative values
      let cumulativeValue = 0;
      const dataWithCumulative = historicalData.map(item => {
        cumulativeValue += item.totalValue;
        return {
          ...item,
          cumulativeValue: parseFloat(cumulativeValue.toFixed(4))
        };
      });

      res.json({
        success: true,
        message: `Historical data retrieved for ${historicalData.length} days`,
        data: {
          userId,
          historicalData: dataWithCumulative,
          totalDays: historicalData.length,
          totalHistoricalValue: parseFloat(cumulativeValue.toFixed(4))
        }
      });

    } catch (error) {
      logger.error('Error in getHistoricalInr:', error);
      next(error);
    }
  }

  /**
   * GET /api/stats/:userId - Get user statistics
   */
  async getUserStats(req, res, next) {
    try {
      const { userId } = req.params;

      logger.info(`Fetching stats for user ${userId}`);

      const today = new Date();
      const startOfDay = new Date(today.setHours(0, 0, 0, 0));
      const endOfDay = new Date(today.setHours(23, 59, 59, 999));

      // Get today's rewards grouped by stock
      const todayRewards = await StockReward.aggregate([
        {
          $match: {
            userId,
            rewardedAt: { $gte: startOfDay, $lte: endOfDay },
            status: 'processed'
          }
        },
        {
          $group: {
            _id: '$stockSymbol',
            totalShares: { $sum: { $toDouble: '$quantity' } },
            totalValue: { $sum: { $toDouble: '$totalValue' } },
            rewardCount: { $sum: 1 }
          }
        }
      ]);

      // Get current portfolio value
      const portfolio = await UserPortfolio.find({ userId, status: 'active' });
      let currentPortfolioValue = 0;

      for (const holding of portfolio) {
        try {
          const currentPrice = await this.getCurrentPrice(holding.stockSymbol);
          const marketValue = parseFloat(holding.totalQuantity.toString()) * parseFloat(currentPrice.price.toString());
          currentPortfolioValue += marketValue;

          // Update portfolio with current market value
          holding.currentMarketValue = marketValue;
          holding.lastPrice = parseFloat(currentPrice.price.toString());
          holding.lastPriceUpdate = new Date();
          
          const totalInvested = parseFloat(holding.totalInvested.toString());
          holding.unrealizedPnL = marketValue - totalInvested;
          holding.unrealizedPnLPercent = totalInvested > 0 ? ((marketValue - totalInvested) / totalInvested) * 100 : 0;
          
          await holding.save();
        } catch (error) {
          logger.error(`Failed to update market value for ${holding.stockSymbol}:`, error);
        }
      }

      const formattedTodayRewards = todayRewards.map(item => ({
        stockSymbol: item._id,
        totalShares: parseFloat(item.totalShares.toFixed(6)),
        totalValue: parseFloat(item.totalValue.toFixed(4)),
        rewardCount: item.rewardCount
      }));

      res.json({
        success: true,
        message: 'User statistics retrieved successfully',
        data: {
          userId,
          todayRewards: formattedTodayRewards,
          currentPortfolioValue: parseFloat(currentPortfolioValue.toFixed(4)),
          summary: {
            totalStocksToday: formattedTodayRewards.length,
            totalSharesToday: formattedTodayRewards.reduce((sum, item) => sum + item.totalShares, 0),
            totalValueToday: formattedTodayRewards.reduce((sum, item) => sum + item.totalValue, 0)
          }
        }
      });

    } catch (error) {
      logger.error('Error in getUserStats:', error);
      next(error);
    }
  }

  /**
   * GET /api/portfolio/:userId - Get user's complete portfolio
   */
  async getUserPortfolio(req, res, next) {
    try {
      const { userId } = req.params;

      logger.info(`Fetching portfolio for user ${userId}`);

      const portfolio = await UserPortfolio.find({ userId, status: 'active' });
      const result = [];

      for (const holding of portfolio) {
        try {
          const currentPrice = await this.getCurrentPrice(holding.stockSymbol);
          const quantity = parseFloat(holding.totalQuantity.toString());
          const currentMarketValue = quantity * parseFloat(currentPrice.price.toString());
          const totalInvested = parseFloat(holding.totalInvested.toString());
          const unrealizedPnL = currentMarketValue - totalInvested;
          const unrealizedPnLPercent = totalInvested > 0 ? (unrealizedPnL / totalInvested) * 100 : 0;

          result.push({
            stockSymbol: holding.stockSymbol,
            quantity: parseFloat(quantity.toFixed(6)),
            avgCostPerShare: parseFloat(holding.avgCostPerShare.toString()),
            totalInvested: parseFloat(totalInvested.toFixed(4)),
            currentPrice: parseFloat(currentPrice.price.toString()),
            currentMarketValue: parseFloat(currentMarketValue.toFixed(4)),
            unrealizedPnL: parseFloat(unrealizedPnL.toFixed(4)),
            unrealizedPnLPercent: parseFloat(unrealizedPnLPercent.toFixed(2)),
            firstRewardDate: holding.firstRewardDate,
            lastRewardDate: holding.lastRewardDate,
            lastPriceUpdate: currentPrice.priceTime
          });

          // Update the portfolio record with current values
          holding.currentMarketValue = currentMarketValue;
          holding.lastPrice = parseFloat(currentPrice.price.toString());
          holding.lastPriceUpdate = new Date();
          holding.unrealizedPnL = unrealizedPnL;
          holding.unrealizedPnLPercent = unrealizedPnLPercent;
          await holding.save();

        } catch (error) {
          logger.error(`Failed to get current price for ${holding.stockSymbol}:`, error);
          
          // Return with last known values
          result.push({
            stockSymbol: holding.stockSymbol,
            quantity: parseFloat(holding.totalQuantity.toString()),
            avgCostPerShare: parseFloat(holding.avgCostPerShare.toString()),
            totalInvested: parseFloat(holding.totalInvested.toString()),
            currentPrice: holding.lastPrice ? parseFloat(holding.lastPrice.toString()) : 0,
            currentMarketValue: holding.currentMarketValue ? parseFloat(holding.currentMarketValue.toString()) : 0,
            unrealizedPnL: holding.unrealizedPnL ? parseFloat(holding.unrealizedPnL.toString()) : 0,
            unrealizedPnLPercent: holding.unrealizedPnLPercent ? parseFloat(holding.unrealizedPnLPercent.toString()) : 0,
            firstRewardDate: holding.firstRewardDate,
            lastRewardDate: holding.lastRewardDate,
            lastPriceUpdate: holding.lastPriceUpdate,
            priceError: true
          });
        }
      }

      const summary = {
        totalHoldings: result.length,
        totalInvested: result.reduce((sum, item) => sum + item.totalInvested, 0),
        currentMarketValue: result.reduce((sum, item) => sum + item.currentMarketValue, 0),
        totalUnrealizedPnL: result.reduce((sum, item) => sum + item.unrealizedPnL, 0),
        totalShares: result.reduce((sum, item) => sum + item.quantity, 0)
      };

      summary.totalUnrealizedPnLPercent = summary.totalInvested > 0 
        ? parseFloat(((summary.totalUnrealizedPnL / summary.totalInvested) * 100).toFixed(2))
        : 0;

      res.json({
        success: true,
        message: `Portfolio retrieved with ${result.length} holdings`,
        data: {
          userId,
          portfolio: result,
          summary: {
            ...summary,
            totalInvested: parseFloat(summary.totalInvested.toFixed(4)),
            currentMarketValue: parseFloat(summary.currentMarketValue.toFixed(4)),
            totalUnrealizedPnL: parseFloat(summary.totalUnrealizedPnL.toFixed(4)),
            totalShares: parseFloat(summary.totalShares.toFixed(6))
          }
        }
      });

    } catch (error) {
      logger.error('Error in getUserPortfolio:', error);
      next(error);
    }
  }

  /**
   * POST /api/reward/refund - Refund a reward
   */
  async refundReward(req, res, next) {
    try {
      const { rewardId, reason = 'Reward refund' } = req.body;

      logger.info(`Processing refund for reward ${rewardId}`);

      const reward = await StockReward.findOne({ rewardId, status: 'processed' });
      
      if (!reward) {
        return res.status(404).json({
          success: false,
          message: `Processed reward not found: ${rewardId}`,
          error: 'NOT_FOUND'
        });
      }

      // Reverse ledger entries
      const originalEntries = await LedgerEntry.find({ rewardId, status: 'posted' });
      
      if (originalEntries.length === 0) {
        return res.status(400).json({
          success: false,
          message: `No posted ledger entries found for reward ${rewardId}`,
          error: 'NO_LEDGER_ENTRIES'
        });
      }

      const batchId = uuidv4();
      const reversalEntries = [];

      for (const entry of originalEntries) {
        // Create reversal entry with opposite debit/credit
        const reversalEntry = {
          entryId: uuidv4(),
          rewardId,
          userId: entry.userId,
          entryType: entry.entryType === 'debit' ? 'credit' : 'debit',
          accountType: entry.accountType,
          stockSymbol: entry.stockSymbol,
          amountINR: entry.amountINR,
          quantity: entry.quantity,
          description: `${reason} - Reversal of: ${entry.description}`,
          transactionDate: new Date(),
          status: 'posted',
          batchId,
          reversalOf: entry._id
        };

        reversalEntries.push(reversalEntry);
      }

      // Create reversal entries
      await LedgerEntry.insertMany(reversalEntries);

      // Mark original entries as reversed
      await LedgerEntry.updateMany(
        { rewardId, status: 'posted' },
        { status: 'reversed' }
      );

      // Update reward status
      reward.status = 'refunded';
      await reward.save();

      // Update user portfolio (subtract the refunded shares)
      const quantity = parseFloat(reward.quantity.toString());
      const pricePerShare = parseFloat(reward.pricePerShare.toString());
      
      const portfolio = await UserPortfolio.findOne({
        userId: reward.userId,
        stockSymbol: reward.stockSymbol
      });

      if (portfolio) {
        const currentQuantity = parseFloat(portfolio.totalQuantity.toString());
        const currentInvested = parseFloat(portfolio.totalInvested.toString());
        
        const newQuantity = Math.max(0, currentQuantity - quantity);
        const newInvested = Math.max(0, currentInvested - (quantity * pricePerShare));
        
        if (newQuantity > 0) {
          portfolio.totalQuantity = newQuantity;
          portfolio.totalInvested = newInvested;
          portfolio.avgCostPerShare = newInvested / newQuantity;
        } else {
          // If no shares left, mark as inactive
          portfolio.totalQuantity = 0;
          portfolio.totalInvested = 0;
          portfolio.avgCostPerShare = 0;
          portfolio.status = 'inactive';
        }
        
        await portfolio.save();
      }

      logger.info(`Successfully refunded reward: ${rewardId}`);

      res.json({
        success: true,
        message: 'Reward refunded successfully',
        data: {
          rewardId: reward.rewardId,
          userId: reward.userId,
          stockSymbol: reward.stockSymbol,
          quantity: reward.quantity,
          totalValue: reward.totalValue,
          status: reward.status,
          refundedAt: new Date()
        }
      });

    } catch (error) {
      logger.error('Error in refundReward:', error);
      next(error);
    }
  }
}

module.exports = new RewardController();
