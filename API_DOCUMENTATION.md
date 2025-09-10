# Stocky API Documentation

## Base URL
```
http://localhost:3000/api
```

## Authentication
Currently, all endpoints are public for development. In production, implement proper authentication.

---

## Reward Management Endpoints

### 1. Create Stock Reward
**Endpoint**: `POST /api/reward`

**Description**: Record that a user has been rewarded X shares of a stock.

**Request Body**:
<!-- ```json   test data -->
{
  "userId": "user123",
  "stockSymbol": "RELIANCE",
  "quantity": 2.5,
  "reason": "onboarding",
  "rewardedAt": "2023-09-08T10:30:00.000Z",
  "idempotencyKey": "unique-key-123",
  "getCurrentPrice":646444446
}
```

**Response Success (201)**:
```json
{
  "success": true,
  "message": "Reward processed successfully",
  "data": {
    "reward": {
      "rewardId": "reward_user123_1694123456_abc123",
      "userId": "user123",
      "stockSymbol": "RELIANCE",
      "quantity": 2.5,
      "pricePerShare": 2500.0000,
      "totalValue": 6250.0000,
      "reason": "onboarding",
      "status": "processed",
      "rewardedAt": "2023-09-08T10:30:00.000Z"
    },
    "fees": {
      "brokerage": 15.6250,
      "stt": 6.2500,
      "gst": 2.8125,
      "regulatory": 3.1250,
      "total": 27.8125
    },
    "totalCost": 6277.8125,
    "ledgerEntriesCount": 10
  }
}
```

**Response Error (400)**:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "quantity",
      "message": "quantity must be a positive number"
    }
  ]
}
```

---

### 2. Get Today's Stock Rewards
**Endpoint**: `GET /today-stocks/:userId`

**Description**: Return all stock rewards for the user for today.

**Parameters**:
- `userId` (path): User identifier

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Found 2 stock rewards for today",
  "data": {
    "userId": "user123",
    "date": "2023-09-08",
    "rewards": [
      {
        "rewardId": "reward_user123_1694123456_abc123",
        "stockSymbol": "RELIANCE",
        "quantity": 2.5,
        "pricePerShare": 2500.0000,
        "totalValue": 6250.0000,
        "reason": "onboarding",
        "rewardedAt": "2023-09-08T10:30:00.000Z"
      },
      {
        "rewardId": "reward_user123_1694127056_def456",
        "stockSymbol": "TCS",
        "quantity": 1.0,
        "pricePerShare": 3200.0000,
        "totalValue": 3200.0000,
        "reason": "referral",
        "rewardedAt": "2023-09-08T14:15:00.000Z"
      }
    ],
    "totalRewards": 2,
    "totalValue": 9450.0000
  }
}
```

---

### 3. Get Historical INR Values
**Endpoint**: `GET /historical-inr/:userId`

**Description**: Return the INR value of the user's stock rewards for all past days (up to yesterday).

**Parameters**:
- `userId` (path): User identifier

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Historical data retrieved for 5 days",
  "data": {
    "userId": "user123",
    "historicalData": [
      {
        "date": "2023-09-01",
        "totalValue": 5000.0000,
        "cumulativeValue": 5000.0000
      },
      {
        "date": "2023-09-03",
        "totalValue": 3200.0000,
        "cumulativeValue": 8200.0000
      },
      {
        "date": "2023-09-05",
        "totalValue": 1500.0000,
        "cumulativeValue": 9700.0000
      }
    ],
    "totalDays": 3,
    "totalHistoricalValue": 9700.0000
  }
}
```

---

### 4. Get User Statistics
**Endpoint**: `GET /stats/:userId`

**Description**: Return total shares rewarded today (grouped by stock) and current INR value of portfolio.

**Parameters**:
- `userId` (path): User identifier

**Response Success (200)**:
```json
{
  "success": true,
  "message": "User statistics retrieved successfully",
  "data": {
    "userId": "user123",
    "todayRewards": [
      {
        "stockSymbol": "RELIANCE",
        "totalShares": 2.500000,
        "totalValue": 6250.0000,
        "rewardCount": 1
      },
      {
        "stockSymbol": "TCS",
        "totalShares": 1.000000,
        "totalValue": 3200.0000,
        "rewardCount": 1
      }
    ],
    "currentPortfolioValue": 15847.5000,
    "summary": {
      "totalStocksToday": 2,
      "totalSharesToday": 3.500000,
      "totalValueToday": 9450.0000
    }
  }
}
```

---

### 5. Get User Portfolio
**Endpoint**: `GET /portfolio/:userId`

**Description**: Show holdings per stock symbol with current INR value.

**Parameters**:
- `userId` (path): User identifier

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Portfolio retrieved with 3 holdings",
  "data": {
    "userId": "user123",
    "portfolio": [
      {
        "stockSymbol": "RELIANCE",
        "quantity": 5.000000,
        "avgCostPerShare": 2450.0000,
        "totalInvested": 12250.0000,
        "currentPrice": 2520.0000,
        "currentMarketValue": 12600.0000,
        "unrealizedPnL": 350.0000,
        "unrealizedPnLPercent": 2.86,
        "firstRewardDate": "2023-09-01T10:30:00.000Z",
        "lastRewardDate": "2023-09-08T10:30:00.000Z",
        "lastPriceUpdate": "2023-09-08T15:00:00.000Z"
      },
      {
        "stockSymbol": "TCS",
        "quantity": 2.000000,
        "avgCostPerShare": 3150.0000,
        "totalInvested": 6300.0000,
        "currentPrice": 3180.0000,
        "currentMarketValue": 6360.0000,
        "unrealizedPnL": 60.0000,
        "unrealizedPnLPercent": 0.95,
        "firstRewardDate": "2023-09-03T14:15:00.000Z",
        "lastRewardDate": "2023-09-08T14:15:00.000Z",
        "lastPriceUpdate": "2023-09-08T15:00:00.000Z"
      }
    ],
    "summary": {
      "totalHoldings": 2,
      "totalInvested": 18550.0000,
      "currentMarketValue": 18960.0000,
      "totalUnrealizedPnL": 410.0000,
      "totalUnrealizedPnLPercent": 2.21,
      "totalShares": 7.000000
    }
  }
}
```

---

### 6. Refund Reward
**Endpoint**: `POST /reward/refund`

**Description**: Refund a previously awarded reward (reverse the transaction).

**Request Body**:
```json
{
  "rewardId": "string (required)",
  "reason": "string (optional)"
}
```

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Reward refunded successfully",
  "data": {
    "rewardId": "reward_user123_1694123456_abc123",
    "userId": "user123",
    "stockSymbol": "RELIANCE",
    "quantity": 2.5,
    "totalValue": 6250.0000,
    "status": "refunded",
    "refundedAt": "2023-09-08T16:00:00.000Z"
  }
}
```

---

## Price Management Endpoints

### 1. Get Stock Price
**Endpoint**: `GET /prices/:stockSymbol`

**Description**: Get current price for a specific stock.

**Parameters**:
- `stockSymbol` (path): Stock symbol (e.g., RELIANCE)

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Price retrieved for RELIANCE",
  "data": {
    "stockSymbol": "RELIANCE",
    "price": 2520.0000,
    "previousClose": 2500.0000,
    "change": 20.0000,
    "changePercent": 0.80,
    "volume": 1250000,
    "marketStatus": "open",
    "priceTime": "2023-09-08T15:00:00.000Z",
    "source": "demo_api"
  }
}
```

---

### 2. Get Multiple Stock Prices
**Endpoint**: `GET /prices?symbols=RELIANCE,TCS,INFOSYS`

**Description**: Get current prices for multiple stocks.

**Query Parameters**:
- `symbols` (query): Comma-separated list of stock symbols

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Retrieved prices for 3 out of 3 stocks",
  "data": {
    "prices": [
      {
        "stockSymbol": "RELIANCE",
        "price": 2520.0000,
        "previousClose": 2500.0000,
        "change": 20.0000,
        "changePercent": 0.80,
        "volume": 1250000,
        "marketStatus": "open",
        "priceTime": "2023-09-08T15:00:00.000Z",
        "source": "demo_api"
      }
    ],
    "errors": [],
    "requestedCount": 3,
    "successCount": 3,
    "errorCount": 0
  }
}
```

---

### 3. Update Stock Prices
**Endpoint**: `POST /prices/update`

**Description**: Manually trigger stock price updates.

**Request Body (Optional)**:
```json
{
  "symbols": ["RELIANCE", "TCS", "INFOSYS"]
}
```

If no symbols provided, updates all active stocks.

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Price update completed for 3 stocks",
  "data": {
    "requestedSymbols": ["RELIANCE", "TCS", "INFOSYS"],
    "successCount": 3,
    "errorCount": 0,
    "results": [
      {
        "stockSymbol": "RELIANCE",
        "price": 2520.0000,
        "priceTime": "2023-09-08T15:00:00.000Z"
      }
    ],
    "errors": []
  }
}
```

---

### 4. Get Historical Prices
**Endpoint**: `GET /prices/historical/:stockSymbol?days=30`

**Description**: Get historical price data for a stock.

**Parameters**:
- `stockSymbol` (path): Stock symbol
- `days` (query, optional): Number of days (default: 30)

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Historical prices retrieved for RELIANCE",
  "data": {
    "stockSymbol": "RELIANCE",
    "days": 30,
    "historicalPrices": [
      {
        "date": "2023-08-09",
        "price": "2480.0000",
        "volume": 1150000
      },
      {
        "date": "2023-08-10",
        "price": "2495.0000",
        "volume": 1200000
      }
    ],
    "dataPoints": 30
  }
}
```

---

### 5. Get Market Status
**Endpoint**: `GET /prices/market-status`

**Description**: Get current market status.

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Market status retrieved",
  "data": {
    "marketStatus": "open",
    "currentTime": "2023-09-08T15:00:00.000Z",
    "timezone": "IST",
    "marketHours": {
      "preMarket": "08:00 - 09:15",
      "regular": "09:15 - 15:30",
      "afterMarket": "15:30 - 16:00",
      "closed": "Other times and weekends"
    }
  }
}
```

---

### 6. Get Active Stock Symbols
**Endpoint**: `GET /prices/active-symbols`

**Description**: Get all stock symbols that have been awarded as rewards.

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Found 5 active stock symbols",
  "data": {
    "activeSymbols": ["RELIANCE", "TCS", "INFOSYS", "HDFC", "ITC"],
    "count": 5,
    "pricesData": [
      {
        "stockSymbol": "RELIANCE",
        "price": 2520.0000,
        "priceTime": "2023-09-08T15:00:00.000Z",
        "marketStatus": "open"
      }
    ]
  }
}
```

---

## Utility Endpoints

### 1. Health Check
**Endpoint**: `GET /health`

**Description**: Check if the API is running and healthy.

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Stocky API is running",
  "timestamp": "2023-09-08T15:00:00.000Z",
  "version": "1.0.0"
}
```

---

### 2. API Documentation
**Endpoint**: `GET /docs`

**Description**: Get API documentation with examples.

**Response Success (200)**:
```json
{
  "success": true,
  "message": "Stocky API Documentation",
  "endpoints": {
    "rewards": {
      "POST /reward": "Record a stock reward for a user",
      "GET /today-stocks/:userId": "Get user's stock rewards for today"
    }
  },
  "examples": {
    "createReward": {
      "method": "POST",
      "url": "/api/reward",
      "body": {
        "userId": "user123",
        "stockSymbol": "RELIANCE",
        "quantity": 2.5,
        "reason": "onboarding"
      }
    }
  }
}
```

---

## Error Responses

### Standard Error Format
```json
{
  "success": false,
  "message": "Error description",
  "error": "ERROR_CODE",
  "timestamp": "2023-09-08T15:00:00.000Z"
}
```

### Common Error Codes
- `VALIDATION_ERROR` (400): Invalid input data
- `NOT_FOUND` (404): Resource not found
- `DUPLICATE_ERROR` (409): Duplicate resource
- `RATE_LIMIT_EXCEEDED` (429): Too many requests
- `INTERNAL_SERVER_ERROR` (500): Server error
- `STOCK_PRICE_ERROR` (503): Price service unavailable

### Validation Error Format
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "quantity",
      "message": "quantity must be a positive number"
    },
    {
      "field": "stockSymbol",
      "message": "stockSymbol is required"
    }
  ]
}
```

---

## Rate Limiting

- **Limit**: 100 requests per 15 minutes per IP
- **Headers**: 
  - `X-RateLimit-Limit`: Request limit
  - `X-RateLimit-Remaining`: Remaining requests
  - `X-RateLimit-Reset`: Reset time

---

## Data Types and Constraints

### Stock Symbols
- **Format**: Uppercase strings (e.g., "RELIANCE", "TCS")
- **Length**: 1-20 characters
- **Supported**: Indian stocks (NSE/BSE)

### Quantities
- **Type**: Decimal with up to 6 decimal places
- **Range**: Positive numbers only
- **Example**: 2.500000 (fractional shares supported)

### Amounts (INR)
- **Type**: Decimal with up to 4 decimal places
- **Range**: Positive numbers only
- **Example**: 2500.0000

### User IDs
- **Type**: String
- **Length**: 1-100 characters
- **Format**: Alphanumeric with hyphens/underscores

### Reward Reasons
- **Enum**: onboarding, referral, trading_milestone, bonus, other

---

## Idempotency

Use the `idempotencyKey` field in reward creation to prevent duplicate processing:

```json
{
  "userId": "user123",
  "stockSymbol": "RELIANCE",
  "quantity": 2.5,
  "reason": "onboarding",
  "idempotencyKey": "unique-key-for-this-reward"
}
```

If the same key is used again, the original reward will be returned without creating a duplicate.
