/**
 * Aggregation Routes
 * Handles job aggregation endpoints
 */

const express = require('express');
const router = express.Router();
const aggregationController = require('../controllers/aggregationController');
const greenhouseService = require('../services/jobSources/greenhouseService');
const { cleanJobDescription } = require('../services/normalizationHelper');

/**
 * GET /aggregation
 * Display aggregation status page
 */
router.get('/', aggregationController.showAggregationStatus);
router.post('/sources', aggregationController.updateSourceSettings);
router.get('/debug', aggregationController.debugAggregation);

/**
 * POST /aggregation/run
 * Trigger job aggregation
 */
router.post('/run', aggregationController.runAggregation);
// Ensure JSON endpoint is reachable from AJAX clients (accept any method)
router.all('/run-json', aggregationController.runAggregationJson);

/**
 * GET /aggregation/logs
 * Get aggregation logs
 */
router.get('/logs', aggregationController.getLogs);

/**
 * GET /aggregation/test-greenhouse
 * Temporary test route for verifying live Greenhouse fetching with cleanup
 */
router.get('/test-greenhouse', async (req, res) => {
	try {
		const jobs = await greenhouseService.fetchJobsFromGreenhouse({
			keywords: 'data',
			location: 'remote',
			limit: 5
		});

		// Ensure descriptions are cleaned before returning
		const cleanedJobs = jobs.map(job => ({
			...job,
			job_description: cleanJobDescription(job.job_description)
		}));

		res.json({
			success: true,
			total: cleanedJobs.length,
			jobs: cleanedJobs
		});
	} catch (error) {
		res.status(500).json({
			error: error.message
		});
	}
});

module.exports = router;
