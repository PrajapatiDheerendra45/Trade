const StockReward = require('../models/StockReward');
const UserPortfolio = require('../models/UserPortfolio');
const ledgerService = require('../services/ledgerService');
const logger = require('../config/logger');

class StockSplitHandler {
  /**
   * Handle stock split/merger events
   * @param {string} stockSymbol - Stock symbol affected
   * @param {number} splitRatio - Split ratio (e.g., 2 for 1:2 split, 0.5 for 2:1 merger)
   * @param {Date} effectiveDate - Date when split becomes effective
   * @param {string} eventType - 'split' or 'merger'
   */
  async processStockSplitMerger(stockSymbol, splitRatio, effectiveDate, eventType = 'split') {
    try {
      logger.info(`Processing ${eventType} for ${stockSymbol} with ratio ${splitRatio}`);

      // Get all rewards for this stock before the effective date
      const affectedRewards = await StockReward.find({
        stockSymbol: stockSymbol.toUpperCase(),
        rewardedAt: { $lt: effectiveDate },
        status: 'processed'
      });

      logger.info(`Found ${affectedRewards.length} rewards to adjust for ${stockSymbol}`);

      const adjustmentPromises = [];

      // Process each affected reward
      for (const reward of affectedRewards) {
        adjustmentPromises.push(this.adjustRewardForSplit(reward, splitRatio, eventType));
      }

      await Promise.all(adjustmentPromises);

      // Update user portfolios
      const affectedUsers = [...new Set(affectedRewards.map(r => r.userId))];
      for (const userId of affectedUsers) {
        await this.adjustUserPortfolio(userId, stockSymbol, splitRatio, eventType);
      }

      logger.info(`Successfully processed ${eventType} for ${stockSymbol}`);

      return {
        success: true,
        stockSymbol,
        eventType,
        splitRatio,
        effectiveDate,
        affectedRewards: affectedRewards.length,
        affectedUsers: affectedUsers.length
      };

    } catch (error) {
      logger.error(`Failed to process ${eventType} for ${stockSymbol}:`, error);
      throw error;
    }
  }

  /**
   * Adjust individual reward for stock split/merger
   */
  async adjustRewardForSplit(reward, splitRatio, eventType) {
    try {
      const originalQuantity = parseFloat(reward.quantity.toString());
      const originalPricePerShare = parseFloat(reward.pricePerShare.toString());

      // Calculate new values
      const newQuantity = originalQuantity * splitRatio;
      const newPricePerShare = originalPricePerShare / splitRatio;
      const totalValue = parseFloat(reward.totalValue.toString()); // Remains same

      // Create adjustment record
      const adjustmentReward = new StockReward({
        rewardId: `${reward.rewardId}_${eventType}_adj`,
        userId: reward.userId,
        stockSymbol: reward.stockSymbol,
        quantity: newQuantity - originalQuantity, // Difference
        pricePerShare: newPricePerShare,
        totalValue: 0, // No additional value for split adjustment
        rewardedAt: new Date(),
        reason: 'other',
        status: 'processed',
        metadata: {
          adjustmentFactor: splitRatio,
          originalRewardId: reward.rewardId,
          notes: `${eventType} adjustment: ${splitRatio}:1 ratio`
        }
      });

      await adjustmentReward.save();

      // Update original reward metadata
      reward.metadata = {
        ...reward.metadata,
        adjustmentFactor: splitRatio,
        notes: `Adjusted for ${eventType} on ${new Date().toISOString()}`
      };

      await reward.save();

      logger.info(`Adjusted reward ${reward.rewardId} for ${eventType}: ${originalQuantity} -> ${newQuantity} shares`);

    } catch (error) {
      logger.error(`Failed to adjust reward ${reward.rewardId}:`, error);
      throw error;
    }
  }

  /**
   * Adjust user portfolio for stock split/merger
   */
  async adjustUserPortfolio(userId, stockSymbol, splitRatio, eventType) {
    try {
      const portfolio = await UserPortfolio.findOne({
        userId,
        stockSymbol: stockSymbol.toUpperCase()
      });

      if (!portfolio) {
        logger.warn(`No portfolio found for user ${userId} and stock ${stockSymbol}`);
        return;
      }

      const originalQuantity = parseFloat(portfolio.totalQuantity.toString());
      const originalAvgCost = parseFloat(portfolio.avgCostPerShare.toString());
      const totalInvested = parseFloat(portfolio.totalInvested.toString());

      // Calculate new values
      const newQuantity = originalQuantity * splitRatio;
      const newAvgCost = originalAvgCost / splitRatio;

      // Update portfolio
      portfolio.totalQuantity = newQuantity;
      portfolio.avgCostPerShare = newAvgCost;
      // totalInvested remains the same

      await portfolio.save();

      logger.info(`Adjusted portfolio for user ${userId}, stock ${stockSymbol}: ${originalQuantity} -> ${newQuantity} shares`);

    } catch (error) {
      logger.error(`Failed to adjust portfolio for user ${userId}, stock ${stockSymbol}:`, error);
      throw error;
    }
  }

  /**
   * Handle stock delisting
   */
  async processStockDelisting(stockSymbol, delistingDate, reason = 'Delisted from exchange') {
    try {
      logger.info(`Processing delisting for ${stockSymbol}`);

      // Mark all portfolios as inactive
      const result = await UserPortfolio.updateMany(
        { stockSymbol: stockSymbol.toUpperCase(), status: 'active' },
        { 
          status: 'delisted',
          currentMarketValue: 0,
          unrealizedPnL: function() { 
            return 0 - this.totalInvested; 
          },
          unrealizedPnLPercent: -100,
          lastPriceUpdate: delistingDate
        }
      );

      logger.info(`Marked ${result.modifiedCount} portfolios as delisted for ${stockSymbol}`);

      return {
        success: true,
        stockSymbol,
        delistingDate,
        reason,
        affectedPortfolios: result.modifiedCount
      };

    } catch (error) {
      logger.error(`Failed to process delisting for ${stockSymbol}:`, error);
      throw error;
    }
  }

  /**
   * Get split/merger history for a stock
   */
  async getSplitHistory(stockSymbol) {
    try {
      const adjustments = await StockReward.find({
        stockSymbol: stockSymbol.toUpperCase(),
        'metadata.originalRewardId': { $exists: true },
        reason: 'other'
      }).sort({ rewardedAt: -1 });

      return adjustments.map(adj => ({
        adjustmentId: adj.rewardId,
        originalRewardId: adj.metadata.originalRewardId,
        adjustmentFactor: adj.metadata.adjustmentFactor,
        adjustmentDate: adj.rewardedAt,
        notes: adj.metadata.notes
      }));

    } catch (error) {
      logger.error(`Failed to get split history for ${stockSymbol}:`, error);
      throw error;
    }
  }
}

module.exports = new StockSplitHandler();
