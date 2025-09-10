const mongoose = require('mongoose');

const stockRewardSchema = new mongoose.Schema({
  // Unique identifier for the reward event
  rewardId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // User information
  userId: {
    type: String,
    required: true,
    index: true
  },
  
  // Stock information
  stockSymbol: {
    type: String,
    required: true,
    uppercase: true,
    index: true
  },
  
  // Quantity of shares (supports fractional shares)
  quantity: {
    type: mongoose.Schema.Types.Decimal128,
    required: true,
    min: 0
  },
  
  // Stock price at the time of reward (INR per share)
  pricePerShare: {
    type: mongoose.Schema.Types.Decimal128,
    required: true,
    min: 0
  },
  
  // Total value of the reward (quantity * pricePerShare)
  totalValue: {
    type: mongoose.Schema.Types.Decimal128,
    required: true,
    min: 0
  },
  
  // Reward timestamp
  rewardedAt: {
    type: Date,
    required: true,
    index: true
  },
  
  // Reason for the reward
  reason: {
    type: String,
    enum: ['onboarding', 'referral', 'trading_milestone', 'bonus', 'other'],
    required: true
  },
  
  // Status of the reward
  status: {
    type: String,
    enum: ['pending', 'processed', 'cancelled', 'refunded'],
    default: 'pending',
    index: true
  },
  
  // Reference to ledger entries
  ledgerEntries: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LedgerEntry'
  }],
  
  // Metadata for handling edge cases
  metadata: {
    // For handling stock splits/mergers
    adjustmentFactor: {
      type: mongoose.Schema.Types.Decimal128,
      default: 1.0
    },
    
    // Original reward ID in case of adjustments
    originalRewardId: {
      type: String,
      index: true
    },
    
    // Additional context
    notes: String
  }
}, {
  timestamps: true,
  toJSON: { 
    transform: function(doc, ret) {
      // Convert Decimal128 to numbers for JSON response
      if (ret.quantity) ret.quantity = parseFloat(ret.quantity.toString());
      if (ret.pricePerShare) ret.pricePerShare = parseFloat(ret.pricePerShare.toString());
      if (ret.totalValue) ret.totalValue = parseFloat(ret.totalValue.toString());
      if (ret.metadata?.adjustmentFactor) {
        ret.metadata.adjustmentFactor = parseFloat(ret.metadata.adjustmentFactor.toString());
      }
      return ret;
    }
  }
});

// Compound indexes for efficient queries
stockRewardSchema.index({ userId: 1, rewardedAt: -1 });
stockRewardSchema.index({ userId: 1, stockSymbol: 1, rewardedAt: -1 });
stockRewardSchema.index({ rewardedAt: -1, status: 1 });

// Virtual for getting reward date without time
stockRewardSchema.virtual('rewardDate').get(function() {
  return this.rewardedAt.toISOString().split('T')[0];
});

module.exports = mongoose.model('StockReward', stockRewardSchema);
