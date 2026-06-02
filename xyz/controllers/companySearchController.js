const Job = require('../models/Job');

// Search companies by name
exports.searchCompanies = async (req, res) => {
  console.log('Company search route hit');
  
  const {
    company = '',
    sort = 'newest',
    remote = false,
    fresher = false
  } = req.query;

  if (!company || company.trim().length === 0) {
    return res.json({
      success: false,
      message: 'Please enter a company name',
      jobs: []
    });
  }

  try {
    const jobs = await Job.searchByCompany(company, {
      sortBy: sort,
      remote: remote === 'true',
      fresher: fresher === 'true'
    });

    res.json({
      success: true,
      jobs
    });
  } catch (error) {
    console.error('[CompanySearch] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Get top hiring companies
exports.getTopHiringCompanies = async (req, res) => {
  try {
    const companies = await Job.getTopHiringCompanies(10);
    res.json({
      success: true,
      companies
    });
  } catch (error) {
    console.error('[CompanySearch] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};
