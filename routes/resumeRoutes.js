const express = require('express');
const resumeController = require('../controllers/resumeController');
const { resumeUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

// Routes
router.get('/', resumeController.showResumePage);

// Wrap multer to ensure errors are returned as JSON
router.post('/upload', (req, res) => {
	resumeUpload.single('resume')(req, res, function (err) {
		if (err) {
			console.error('[Resume Route] Multer error:', err && err.message);
			return res.status(400).json({ success: false, message: err.message || 'Upload failed' });
		}
		return resumeController.uploadResume(req, res);
	});
});

router.get('/analyze/:jobId', resumeController.analyzeResumeVsJob);
router.post('/analyze/:jobId', resumeController.analyzeResumeVsJob);

module.exports = router;
