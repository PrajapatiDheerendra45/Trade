const mongoose = require('mongoose');

const ledgerEntrySchema = new mongoose.Schema({
  // Unique identifier for the ledger entry
  entryId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Reference to the stock reward
  rewardId: {
    type: String,
    required: true,
    index: true
  },
  
  // User ID
  userId: {
    type: String,
    required: true,
    index: true
  },
  
  // Entry type for double-entry bookkeeping
  entryType: {
    type: String,
    enum: ['debit', 'credit'],
    required: true
  },
  
  // Account type
  accountType: {
    type: String,
    enum: [
      'stock_inventory',     // User's stock holdings
      'cash_outflow',        // Company's cash spent
      'brokerage_expense',   // Brokerage fees
      'stt_expense',         // Securities Transaction Tax
      'gst_expense',         // GST on brokerage
      'regulatory_expense',  // Other regulatory fees
      'adjustment_account'   // For corrections/refunds
    ],
    required: true,
    index: true
  },
  
  // Stock symbol (if applicable)
  stockSymbol: {
    type: String,
    uppercase: true,
    index: true
  },
  
  // Amount in INR
  amountINR: {
    type: mongoose.Schema.Types.Decimal128,
    required: true
  },
  
  // Quantity (for stock entries)
  quantity: {
    type: mongoose.Schema.Types.Decimal128,
    default: 0
  },
  
  // Description of the entry
  description: {
    type: String,
    required: true
  },
  
  // Transaction date
  transactionDate: {
    type: Date,
    required: true,
    index: true
  },
  
  // Status
  status: {
    type: String,
    enum: ['pending', 'posted', 'reversed'],
    default: 'pending',
    index: true
  },
  
  // Reference to the original entry (for reversals)
  reversalOf: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LedgerEntry'
  },
  
  // Batch ID for grouping related entries
  batchId: {
    type: String,
    index: true
  }
}, {
  timestamps: true,
  toJSON: { 
    transform: function(doc, ret) {
      // Convert Decimal128 to numbers for JSON response
      if (ret.amountINR) ret.amountINR = parseFloat(ret.amountINR.toString());
      if (ret.quantity) ret.quantity = parseFloat(ret.quantity.toString());
      return ret;
    }
  }
});

// Compound indexes for efficient queries
ledgerEntrySchema.index({ userId: 1, transactionDate: -1 });
ledgerEntrySchema.index({ rewardId: 1, accountType: 1 });
ledgerEntrySchema.index({ accountType: 1, transactionDate: -1 });
ledgerEntrySchema.index({ batchId: 1 });

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
