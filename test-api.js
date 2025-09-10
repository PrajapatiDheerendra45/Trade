/**
 * Simple test script to demonstrate the Stocky API
 * Run this after starting the server to see the system in action
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3000/api';

async function testAPI() {
  console.log('🚀 Testing Stocky API...\n');

  try {
    // 1. Health Check
    console.log('1. Health Check...');
    const health = await axios.get(`${BASE_URL}/health`);
    console.log('✅ Health:', health.data.message);
    console.log('');

    // 2. Create a reward
    console.log('2. Creating stock reward...');
    const rewardData = {
      userId: 'test_user_123',
      stockSymbol: 'RELIANCE',
      quantity: 2.5,
      reason: 'onboarding',
      idempotencyKey: `test_reward_${Date.now()}`
    };
    
    const rewardResponse = await axios.post(`${BASE_URL}/reward`, rewardData);
    console.log('✅ Reward created:', rewardResponse.data.data.reward.rewardId);
    console.log('💰 Total cost to company:', rewardResponse.data.data.totalCost, 'INR');
    console.log('📊 Fees breakdown:', rewardResponse.data.data.fees);
    console.log('');

    // 3. Create another reward
    console.log('3. Creating another stock reward...');
    const reward2Data = {
      userId: 'test_user_123',
      stockSymbol: 'TCS',
      quantity: 1.0,
      reason: 'referral',
      idempotencyKey: `test_reward_2_${Date.now()}`
    };
    
    const reward2Response = await axios.post(`${BASE_URL}/reward`, reward2Data);
    console.log('✅ Second reward created:', reward2Response.data.data.reward.rewardId);
    console.log('');

    // 4. Get today's stocks
    console.log('4. Getting today\'s stocks...');
    const todayStocks = await axios.get(`${BASE_URL}/today-stocks/test_user_123`);
    console.log('✅ Today\'s rewards:', todayStocks.data.data.totalRewards);
    console.log('📈 Total value today:', todayStocks.data.data.totalValue, 'INR');
    console.log('');

    // 5. Get user stats
    console.log('5. Getting user stats...');
    const stats = await axios.get(`${BASE_URL}/stats/test_user_123`);
    console.log('✅ Portfolio value:', stats.data.data.currentPortfolioValue, 'INR');
    console.log('📊 Stocks today:', stats.data.data.todayRewards.length);
    console.log('');

    // 6. Get portfolio
    console.log('6. Getting user portfolio...');
    const portfolio = await axios.get(`${BASE_URL}/portfolio/test_user_123`);
    console.log('✅ Portfolio holdings:', portfolio.data.data.portfolio.length);
    console.log('💼 Total invested:', portfolio.data.data.summary.totalInvested, 'INR');
    console.log('📈 Current value:', portfolio.data.data.summary.currentMarketValue, 'INR');
    console.log('💹 P&L:', portfolio.data.data.summary.totalUnrealizedPnL, 'INR');
    console.log('');

    // 7. Get stock price
    console.log('7. Getting stock price...');
    const priceResponse = await axios.get(`${BASE_URL}/prices/RELIANCE`);
    console.log('✅ RELIANCE price:', priceResponse.data.data.price, 'INR');
    console.log('📊 Change:', priceResponse.data.data.change, 'INR');
    console.log('');

    // 8. Update prices
    console.log('8. Updating stock prices...');
    const updateResponse = await axios.post(`${BASE_URL}/prices/update`, {
      symbols: ['RELIANCE', 'TCS']
    });
    console.log('✅ Price update completed:', updateResponse.data.data.successCount, 'stocks');
    console.log('');

    // 9. Get historical data
    console.log('9. Getting historical INR data...');
    const historicalResponse = await axios.get(`${BASE_URL}/historical-inr/test_user_123`);
    console.log('✅ Historical data points:', historicalResponse.data.data.totalDays);
    console.log('');

    console.log('🎉 All tests completed successfully!');
    console.log('\n📚 Check the API documentation at: http://localhost:3000/api/docs');

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

// Run the test
if (require.main === module) {
  testAPI();
}

module.exports = testAPI;
