/**
 * Job Scheduler Service
 * Automatically fetches and updates jobs from external sources at scheduled intervals
 * using node-cron. Prevents overlapping executions and logs all activities.
 */

const cron = require('node-cron');
const { aggregateJobs } = require('./aggregatorService');

class JobScheduler {
  constructor() {
    this.isRunning = false;
    this.cronJob = null;
    this.metadata = {
      isActive: false,
      lastRunTime: null,
      lastRunStatus: 'idle',
      lastJobsFetched: 0,
      lastJobsAdded: 0,
      totalRuns: 0,
      totalErrors: 0
    };
    this.cronExpression = process.env.SCHEDULER_CRON || '0 */6 * * *'; // Default: every 6 hours
  }

  /**
   * Start the scheduler with the configured cron expression
   * @param {Object} options - Aggregation options
   * @returns {boolean} - True if scheduler started successfully
   */
  start(options = {}) {
    if (this.metadata.isActive) {
      console.log('[Scheduler] ⚠️  Scheduler is already running');
      return false;
    }

    // Validate AUTO_AGGREGATION environment variable
    const autoAggregationEnabled = process.env.AUTO_AGGREGATION !== 'false';
    if (!autoAggregationEnabled) {
      console.log('[Scheduler] ❌ Scheduler disabled (AUTO_AGGREGATION=false)');
      return false;
    }

    try {
      this.cronJob = cron.schedule(this.cronExpression, () => {
        this.runAggregation(options);
      });

      this.metadata.isActive = true;
      console.log(`[Scheduler] ✅ Scheduler started with cron expression: "${this.cronExpression}"`);
      console.log('[Scheduler] Next 5 runs:');

      // Log next 5 scheduled run times (cron-parser for reference)
      const nextRuns = this.getNextRuns(5);
      nextRuns.forEach((time, idx) => {
        console.log(`[Scheduler]   ${idx + 1}. ${time}`);
      });

      return true;
    } catch (error) {
      console.error(`[Scheduler] ❌ Failed to start scheduler: ${error.message}`);
      this.metadata.isActive = false;
      return false;
    }
  }

  /**
   * Stop the scheduler
   * @returns {boolean} - True if scheduler was stopped
   */
  stop() {
    if (!this.metadata.isActive) {
      console.log('[Scheduler] ⚠️  Scheduler is not running');
      return false;
    }

    if (this.cronJob) {
      this.cronJob.stop();
      this.cronJob.destroy();
      this.cronJob = null;
    }

    this.metadata.isActive = false;
    console.log('[Scheduler] ⏹️  Scheduler stopped');
    return true;
  }

  /**
   * Manually trigger aggregation (prevents overlapping execution)
   * @param {Object} options - Aggregation options
   * @returns {Promise<Object>} - Aggregation result
   */
  async runAggregation(options = {}) {
    // Prevent overlapping executions
    if (this.isRunning) {
      console.log('[Scheduler] ⚠️  Aggregation already in progress, skipping this run');
      return null;
    }

    this.isRunning = true;
    const startTime = new Date();

    console.log('[Scheduler] Started');
    console.log('[Scheduler] Running aggregation...');

    try {
      // Run the aggregation
      const result = await aggregateJobs(options);

      // Update metadata
      this.metadata.lastRunTime = startTime;
      this.metadata.lastJobsFetched = result.fetched;
      this.metadata.lastJobsAdded = result.inserted;
      this.metadata.totalRuns++;
      this.metadata.lastRunStatus = 'success';

      // Log results
      console.log(`[Scheduler] ${result.fetched} jobs fetched`);
      console.log(`[Scheduler] ${result.inserted} jobs added`);
      console.log(`[Scheduler] ${result.duplicates} duplicates skipped`);

      if (result.failed > 0) {
        console.log(`[Scheduler] ⚠️  ${result.failed} jobs failed to insert`);
      }

      console.log('[Scheduler] Completed successfully');

      return result;
    } catch (error) {
      this.metadata.lastRunStatus = 'error';
      this.metadata.totalErrors++;
      console.error(`[Scheduler] Error: ${error.message}`);
      return null;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Get scheduler status
   * @returns {Object} - Current scheduler metadata
   */
  getStatus() {
    return {
      ...this.metadata,
      isCurrentlyRunning: this.isRunning,
      cronExpression: this.cronExpression
    };
  }

  /**
   * Get next scheduled run times (for display purposes)
   * @param {number} count - Number of next runs to return
   * @returns {string[]} - Array of formatted datetime strings
   */
  getNextRuns(count = 5) {
    if (!this.cronJob) return [];

    const nextRuns = [];
    try {
      // cron-parser is not available, so we'll estimate based on cron expression
      // For now, return a simple message
      return ['Check cron dashboard for accurate next run times'];
    } catch (error) {
      return [];
    }
  }

  /**
   * Change cron expression and restart scheduler
   * @param {string} newExpression - New cron expression for the schedule
   * @param {Object} options - Aggregation options
   * @returns {boolean} - True if cron was updated successfully
   */
  updateCronExpression(newExpression, options = {}) {
    try {
      // Validate cron expression
      if (!cron.validate(newExpression)) {
        console.error(`[Scheduler] ❌ Invalid cron expression: ${newExpression}`);
        return false;
      }

      this.stop();
      this.cronExpression = newExpression;
      console.log(`[Scheduler] Cron expression updated to: "${newExpression}"`);

      return this.start(options);
    } catch (error) {
      console.error(`[Scheduler] ❌ Failed to update cron expression: ${error.message}`);
      return false;
    }
  }

  /**
   * Reset metadata (useful for testing)
   */
  resetMetadata() {
    this.metadata = {
      isActive: this.metadata.isActive,
      lastRunTime: null,
      lastRunStatus: 'idle',
      lastJobsFetched: 0,
      lastJobsAdded: 0,
      totalRuns: 0,
      totalErrors: 0
    };
    console.log('[Scheduler] Metadata reset');
  }
}

// Export singleton instance
module.exports = new JobScheduler();
