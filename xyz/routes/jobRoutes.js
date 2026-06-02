const express = require('express');
const router = express.Router();
const jobController = require('../controllers/jobController');
const companySearchController = require('../controllers/companySearchController');
const interviewController = require('../controllers/interviewController');
const resumeAnalysisController = require('../controllers/resumeAnalysisController');

router.get('/', jobController.getAllJobs);
router.get('/add', jobController.showAddJobForm);
router.post('/add', jobController.addJob);
router.get('/company-search', companySearchController.searchCompanies);
router.get('/:id/resume-analysis', resumeAnalysisController.getResumeAnalysis);
router.get('/:id/interview-prep', interviewController.getInterviewPrep);
router.get('/:id', jobController.getJobDetails);

module.exports = router;
