const express = require('express');
const router = express.Router();
const companySearchController = require('../controllers/companySearchController');

// Company search route
router.get('/search', companySearchController.searchCompanies);
router.get('/top-hiring', companySearchController.getTopHiringCompanies);

module.exports = router;
