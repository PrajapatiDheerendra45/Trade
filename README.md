# Stocky Backend - Stock Reward System

A comprehensive backend system for managing stock rewards using Node.js, Express.js, and MongoDB. Users earn shares of Indian stocks as incentives, with automatic fee tracking and portfolio management.

## 🚀 Features

### Core Functionality
- **Stock Rewards**: Award users fractional shares of Indian stocks (RELIANCE, TCS, INFOSYS, etc.)
- **Double-Entry Ledger**: Track all transactions, fees, and cash flows
- **Portfolio Management**: Real-time portfolio valuation and P&L tracking
- **Price Updates**: Hourly stock price updates with fallback mechanisms
- **Fee Calculation**: Automatic calculation of brokerage, STT, GST, and regulatory fees

### Edge Case Handling
- **Duplicate Prevention**: Idempotency keys prevent duplicate rewards
- **Stock Splits/Mergers**: Automatic adjustment of holdings and historical data
- **Price API Downtime**: Fallback pricing mechanisms and stale data detection
- **Rounding Errors**: Precise decimal handling for financial calculations
- **Reward Refunds**: Complete transaction reversal with ledger integrity

## 📋 API Endpoints

### Reward Management
- `POST /api/reward` - Record a stock reward for a user
- `GET /api/today-stocks/:userId` - Get user's stock rewards for today
- `GET /api/historical-inr/:userId` - Get historical INR value of rewards
- `GET /api/stats/:userId` - Get user statistics and today's summary
- `GET /api/portfolio/:userId` - Get complete user portfolio with current values
- `POST /api/reward/refund` - Refund a previously awarded reward

### Price Management
- `GET /api/prices/:stockSymbol` - Get current price for a stock
- `GET /api/prices` - Get prices for multiple stocks
- `POST /api/prices/update` - Update stock prices (manual trigger)
- `GET /api/prices/historical/:stockSymbol` - Get historical price data
- `GET /api/prices/market-status` - Get current market status
- `GET /api/prices/active-symbols` - Get all active stock symbols

### Utility
- `GET /api/health` - Health check endpoint
- `GET /api/docs` - API documentation

## 🗄️ Database Schema

### Stock Rewards (`stock_rewards`)
```javascript
{
  rewardId: String,           // Unique reward identifier
  userId: String,             // User identifier
  stockSymbol: String,        // Stock symbol (e.g., "RELIANCE")
  quantity: Decimal128,       // Shares awarded (supports fractional)
  pricePerShare: Decimal128,  // Price per share at reward time
  totalValue: Decimal128,     // Total reward value
  rewardedAt: Date,           // Reward timestamp
  reason: String,             // Reward reason (onboarding, referral, etc.)
  status: String,             // pending, processed, cancelled, refunded
  ledgerEntries: [ObjectId],  // References to ledger entries
  metadata: {                 // For handling splits, adjustments
    adjustmentFactor: Decimal128,
    originalRewardId: String,
    notes: String
  }
}
```

### Ledger Entries (`ledger_entries`)
```javascript
{
  entryId: String,            // Unique entry identifier
  rewardId: String,           // Reference to stock reward
  userId: String,             // User identifier
  entryType: String,          // 'debit' or 'credit'
  accountType: String,        // Account type (stock_inventory, cash_outflow, etc.)
  stockSymbol: String,        // Stock symbol (if applicable)
  amountINR: Decimal128,      // Amount in INR
  quantity: Decimal128,       // Stock quantity (for stock entries)
  description: String,        // Entry description
  transactionDate: Date,      // Transaction date
  status: String,             // pending, posted, reversed
  batchId: String            // Batch identifier for grouping
}
```

### Stock Prices (`stock_prices`)
```javascript
{
  stockSymbol: String,        // Stock symbol
  price: Decimal128,          // Current price in INR
  previousClose: Decimal128,  // Previous closing price
  change: Decimal128,         // Price change
  changePercent: Decimal128,  // Percentage change
  volume: Number,             // Trading volume
  priceTime: Date,            // Price timestamp
  marketStatus: String,       // open, closed, pre_market, after_market
  source: String             // Data source
}
```

### User Portfolio (`user_portfolios`)
```javascript
{
  userId: String,             // User identifier
  stockSymbol: String,        // Stock symbol
  totalQuantity: Decimal128,  // Total shares held
  avgCostPerShare: Decimal128, // Weighted average cost
  totalInvested: Decimal128,  // Total amount invested
  currentMarketValue: Decimal128, // Current market value
  unrealizedPnL: Decimal128,  // Unrealized profit/loss
  unrealizedPnLPercent: Decimal128, // P&L percentage
  lastPrice: Decimal128,      // Last known price
  lastPriceUpdate: Date,      // Last price update time
  status: String              // active, inactive, delisted
}
```

## 🔧 Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

### Installation Steps

1. **Clone and Install**
```bash
git clone <repository-url>
cd stocky-backend
npm install
```

2. **Environment Configuration**
```bash
cp env.example .env
# Edit .env with your configuration
```

3. **Environment Variables**
```env
# Server Configuration
PORT=3000
NODE_ENV=development

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/stocky

# Fee Configuration (in percentage)
BROKERAGE_FEE=0.25
STT_FEE=0.1
GST_FEE=18.0
REGULATORY_FEE=0.05

# Logging
LOG_LEVEL=info
```

4. **Start MongoDB**
```bash
# Using MongoDB service
sudo systemctl start mongod

# Or using Docker
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

5. **Run the Application**
```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3000`

## 📊 Double-Entry Ledger System

The system implements a comprehensive double-entry bookkeeping system to track all financial transactions:

### Account Types
- **stock_inventory**: User's stock holdings (Debit increases holdings)
- **cash_outflow**: Company's cash expenditure (Credit increases outflow)
- **brokerage_expense**: Brokerage fees (Debit increases expense)
- **stt_expense**: Securities Transaction Tax (Debit increases expense)
- **gst_expense**: GST on brokerage (Debit increases expense)
- **regulatory_expense**: Other regulatory fees (Debit increases expense)
- **adjustment_account**: For corrections and refunds

### Example: Rewarding 2.5 shares of RELIANCE at ₹2,500/share

**Total Value**: ₹6,250
**Fees**: Brokerage (₹15.63) + STT (₹6.25) + GST (₹2.81) + Regulatory (₹3.13) = ₹27.82
**Total Cost to Company**: ₹6,277.82

**Ledger Entries**:
1. Dr. Stock Inventory ₹6,250 (User receives stocks)
2. Cr. Cash Outflow ₹6,250 (Company pays for stocks)
3. Dr. Brokerage Expense ₹15.63
4. Cr. Cash Outflow ₹15.63
5. Dr. STT Expense ₹6.25
6. Cr. Cash Outflow ₹6.25
7. Dr. GST Expense ₹2.81
8. Cr. Cash Outflow ₹2.81
9. Dr. Regulatory Expense ₹3.13
10. Cr. Cash Outflow ₹3.13

**Total Debits = Total Credits = ₹6,277.82** ✅

## 🔄 Scheduled Jobs

### Price Update Job
- **Frequency**: Every hour (configurable)
- **Function**: Updates prices for all active stocks
- **Fallback**: Uses cached prices if API fails
- **Timezone**: Asia/Kolkata (IST)

## 📝 API Usage Examples

### 1. Award Stock Reward
```bash
curl -X POST http://localhost:3000/api/reward \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "stockSymbol": "RELIANCE",
    "quantity": 2.5,
    "reason": "onboarding",
    "idempotencyKey": "unique-key-123"
  }'
```

### 2. Get User Portfolio
```bash
curl http://localhost:3000/api/portfolio/user123
```

### 3. Get Today's Rewards
```bash
curl http://localhost:3000/api/today-stocks/user123
```

### 4. Update Stock Prices
```bash
curl -X POST http://localhost:3000/api/prices/update \
  -H "Content-Type: application/json" \
  -d '{
    "symbols": ["RELIANCE", "TCS", "INFOSYS"]
  }'
```

### 5. Get Stock Price
```bash
curl http://localhost:3000/api/prices/RELIANCE
```

## 🛡️ Error Handling

The system includes comprehensive error handling for:

- **Validation Errors**: Invalid input data
- **Duplicate Rewards**: Idempotency key conflicts
- **Stock Price Failures**: API downtime, stale data
- **Database Errors**: Connection issues, constraint violations
- **Ledger Imbalances**: Double-entry validation failures
- **External Service Errors**: Third-party API failures

## 🧪 Testing

```bash
# Run tests
npm test

# Test specific endpoints
npm run test:api

# Load testing
npm run test:load
```

## 📈 Monitoring & Logging

### Logging
- **Winston Logger**: Structured JSON logging
- **Log Levels**: error, warn, info, debug
- **Log Files**: `logs/error.log`, `logs/combined.log`

### Health Monitoring
- **Health Check**: `GET /api/health`
- **Database Connection**: Automatic reconnection
- **Graceful Shutdown**: Proper cleanup on termination

## 🔒 Security Features

- **Helmet.js**: Security headers
- **Rate Limiting**: 100 requests per 15 minutes per IP
- **Input Validation**: Joi schema validation
- **CORS**: Configurable cross-origin settings
- **Error Sanitization**: No sensitive data in responses

## 🚀 Production Deployment

### Docker Support
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

### Environment Considerations
- Use MongoDB Atlas or managed MongoDB
- Implement proper authentication/authorization
- Set up monitoring (Datadog, New Relic)
- Configure log aggregation (ELK stack)
- Use Redis for caching and sessions
- Implement circuit breakers for external APIs

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the API documentation at `/api/docs`
- Review the health status at `/api/health`

---

**Built with ❤️ for the Stocky platform**
#   T r a d e  
 