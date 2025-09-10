const mongoose = require('mongoose');

const userPortfolioSchema = new mongoose.Schema({
  // User ID
  userId: {
    type: String,
    required: true,
    index: true
  },
  
  // Stock symbol
  stockSymbol: {
    type: String,
    required: true,
    uppercase: true,
    index: true
  },
  
  // Total quantity held (aggregated from all rewards)
  totalQuantity: {
    type: mongoose.Schema.Types.Decimal128,
    required: true,
    min: 0,
    default: 0
  },
  
  // Average cost per share (weighted average)
  avgCostPerShare: {
    type: mongoose.Schema.Types.Decimal128,
    required: true,
    min: 0,
    default: 0
  },
  
  // Total invested amount
  totalInvested: {
    type: mongoose.Schema.Types.Decimal128,
    required: true,
    min: 0,
    default: 0
  },
  
  // Current market value (updated hourly)
  currentMarketValue: {
    type: mongoose.Schema.Types.Decimal128,
    min: 0,
    default: 0
  },
  
  // Unrealized P&L
  unrealizedPnL: {
    type: mongoose.Schema.Types.Decimal128,
    default: 0
  },
  
  // Unrealized P&L percentage
  unrealizedPnLPercent: {
    type: mongoose.Schema.Types.Decimal128,
    default: 0
  },
  
  // Last price used for calculation
  lastPrice: {
    type: mongoose.Schema.Types.Decimal128,
    min: 0
  },
  
  // Last updated timestamp for market value
  lastPriceUpdate: {
    type: Date
  },
  
  // First reward date
  firstRewardDate: {
    type: Date,
    index: true
  },
  
  // Last reward date
  lastRewardDate: {
    type: Date,
    index: true
  },
  
  // Status
  status: {
    type: String,
    enum: ['active', 'inactive', 'delisted'],
    default: 'active',
    index: true
  }
}, {
  timestamps: true,
  toJSON: { 
    transform: function(doc, ret) {
      // Convert Decimal128 to numbers for JSON response
      const decimalFields = [
        'totalQuantity', 'avgCostPerShare', 'totalInvested', 
        'currentMarketValue', 'unrealizedPnL', 'unrealizedPnLPercent', 'lastPrice'
      ];
      decimalFields.forEach(field => {
        if (ret[field]) ret[field] = parseFloat(ret[field].toString());
      });
      return ret;
    }
  }
});

// Compound indexes for efficient queries
userPortfolioSchema.index({ userId: 1, stockSymbol: 1 }, { unique: true });
userPortfolioSchema.index({ userId: 1, status: 1 });
userPortfolioSchema.index({ stockSymbol: 1, status: 1 });

module.exports = mongoose.model('UserPortfolio', userPortfolioSchema);
