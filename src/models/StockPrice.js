const mongoose = require('mongoose');

const stockPriceSchema = new mongoose.Schema({
  // Stock symbol
  stockSymbol: {
    type: String,
    required: true,
    uppercase: true,
    index: true
  },
  
  // Current price in INR
  price: {
    type: mongoose.Schema.Types.Decimal128,
    required: true,
    min: 0
  },
  
  // Previous day's closing price
  previousClose: {
    type: mongoose.Schema.Types.Decimal128,
    min: 0
  },
  
  // Price change from previous close
  change: {
    type: mongoose.Schema.Types.Decimal128
  },
  
  // Percentage change
  changePercent: {
    type: mongoose.Schema.Types.Decimal128
  },
  
  // Trading volume
  volume: {
    type: Number,
    min: 0
  },
  
  // Market cap (if available)
  marketCap: {
    type: mongoose.Schema.Types.Decimal128,
    min: 0
  },
  
  // Price timestamp
  priceTime: {
    type: Date,
    required: true,
    index: true
  },
  
  // Market status
  marketStatus: {
    type: String,
    enum: ['open', 'closed', 'pre_market', 'after_market'],
    default: 'closed'
  },
  
  // Data source
  source: {
    type: String,
    default: 'api'
  },
  
  // Additional metadata
  metadata: {
    // 52-week high
    week52High: mongoose.Schema.Types.Decimal128,
    
    // 52-week low
    week52Low: mongoose.Schema.Types.Decimal128,
    
    // Average volume
    avgVolume: Number,
    
    // P/E ratio
    peRatio: mongoose.Schema.Types.Decimal128
  }
}, {
  timestamps: true,
  toJSON: { 
    transform: function(doc, ret) {
      // Convert Decimal128 to numbers for JSON response
      const decimalFields = ['price', 'previousClose', 'change', 'changePercent', 'marketCap'];
      decimalFields.forEach(field => {
        if (ret[field]) ret[field] = parseFloat(ret[field].toString());
      });
      
      if (ret.metadata) {
        const metadataDecimalFields = ['week52High', 'week52Low', 'peRatio'];
        metadataDecimalFields.forEach(field => {
          if (ret.metadata[field]) {
            ret.metadata[field] = parseFloat(ret.metadata[field].toString());
          }
        });
      }
      
      return ret;
    }
  }
});

// Compound indexes for efficient queries
stockPriceSchema.index({ stockSymbol: 1, priceTime: -1 });
stockPriceSchema.index({ priceTime: -1 });

// Ensure only one current price per stock
stockPriceSchema.index({ stockSymbol: 1 }, { unique: true });

module.exports = mongoose.model('StockPrice', stockPriceSchema);
