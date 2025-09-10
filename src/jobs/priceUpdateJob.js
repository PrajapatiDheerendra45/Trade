const cron = require('node-cron');
const priceController = require('../controllers/priceController');
const logger = require('../config/logger');

class PriceUpdateJob {
  constructor() {
    this.isRunning = false;
    this.lastRunTime = null;
    this.nextRunTime = null;
    this.runCount = 0;
    this.errorCount = 0;
  }

  /**
   * Start the scheduled price update job
   */
  start() {
    // Run every hour at minute 0
    const cronExpression = '0 * * * *'; // Every hour
    
    // For testing, you can use '*/5 * * * *' to run every 5 minutes
    // const cronExpression = '*/5 * * * *';

    logger.info('Starting price update job scheduler...');
    
    this.job = cron.schedule(cronExpression, async () => {
      await this.runPriceUpdate();
    }, {
      scheduled: true,
      timezone: 'Asia/Kolkata'
    });

    // Calculate next run time
    this.updateNextRunTime();
    
    logger.info(`Price update job scheduled with cron expression: ${cronExpression}`);
    logger.info(`Next run time: ${this.nextRunTime}`);

    // Run immediately on startup if in development
    if (process.env.NODE_ENV === 'development') {
      logger.info('Development mode: Running price update immediately');
      setTimeout(() => this.runPriceUpdate(), 5000); // Wait 5 seconds after startup
    }
  }

  /**
   * Stop the scheduled job
   */
  stop() {
    if (this.job) {
      this.job.stop();
      logger.info('Price update job stopped');
    }
  }

  /**
   * Run the price update process
   */
  async runPriceUpdate() {
    if (this.isRunning) {
      logger.warn('Price update job is already running, skipping this execution');
      return;
    }

    this.isRunning = true;
    const startTime = new Date();
    
    try {
      logger.info('Starting scheduled price update...');
      
      // Get active symbols and update them
      const activeSymbols = await priceController.getActiveStockSymbols();
      
      if (activeSymbols.length === 0) {
        logger.info('No active stocks found to update prices');
        return;
      }

      const results = [];
      const errors = [];

      for (const symbol of activeSymbols) {
        try {
          const result = await priceController.updateStockPrice(symbol);
          results.push(result);
        } catch (error) {
          errors.push({ symbol, error: error.message });
        }
      }
      
      const duration = new Date() - startTime;
      this.runCount++;
      this.lastRunTime = startTime;
      this.updateNextRunTime();

      logger.info(`Price update completed successfully in ${duration}ms`, {
        successCount: results.length,
        errorCount: errors.length,
        totalRunCount: this.runCount,
        duration
      });

      // Log any errors
      if (errors.length > 0) {
        this.errorCount += errors.length;
        logger.warn('Some price updates failed:', errors);
      }

    } catch (error) {
      this.errorCount++;
      const duration = new Date() - startTime;
      
      logger.error('Price update job failed:', {
        error: error.message,
        duration,
        totalRunCount: this.runCount,
        totalErrorCount: this.errorCount
      });

      // Don't throw the error to prevent the job from stopping
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Update the next run time calculation
   */
  updateNextRunTime() {
    const now = new Date();
    const nextHour = new Date(now);
    nextHour.setHours(now.getHours() + 1, 0, 0, 0);
    this.nextRunTime = nextHour;
  }

  /**
   * Get job status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      lastRunTime: this.lastRunTime,
      nextRunTime: this.nextRunTime,
      runCount: this.runCount,
      errorCount: this.errorCount,
      isScheduled: this.job ? this.job.scheduled : false
    };
  }

  /**
   * Run price update manually (for testing/admin purposes)
   */
  async runManual() {
    logger.info('Manual price update triggered');
    await this.runPriceUpdate();
  }
}

module.exports = new PriceUpdateJob();
