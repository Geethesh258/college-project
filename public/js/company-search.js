async function searchCompanies() {
  const companyName = document.getElementById('companySearchInput').value.trim();
  const sortBy = document.getElementById('companySortBy').value;
  const remote = document.getElementById('remoteOnly').checked;
  const fresher = document.getElementById('fresherJobs').checked;

  if (!companyName) {
    alert('Please enter a company name');
    return;
  }

  document.getElementById('searchLoader').style.display = 'block';
  document.getElementById('companySearchResults').style.display = 'none';
  document.getElementById('noResults').style.display = 'none';

  try {
    const params = new URLSearchParams({
      company: companyName,
      sort: sortBy,
      remote: remote ? 'true' : 'false',
      fresher: fresher ? 'true' : 'false'
    });

    const response = await fetch(`/jobs/company-search?${params}`);
    const data = await response.json();

    document.getElementById('searchLoader').style.display = 'none';

    if (!data.success || data.jobs.length === 0) {
      document.getElementById('noResults').style.display = 'block';
      document.getElementById('companySearchResults').innerHTML = '';
      return;
    }

    displayResults(data.jobs, companyName);
  } catch (error) {
    document.getElementById('searchLoader').style.display = 'none';
    alert('Search failed: ' + error.message);
  }
}

function searchByCompany(companyName) {
  document.getElementById('companySearchInput').value = companyName;
  searchCompanies();
  document.getElementById('companySearchInput').scrollIntoView({ behavior: 'smooth' });
}

function displayResults(jobs, companyName) {
  const resultsContainer = document.getElementById('companySearchResults');
  resultsContainer.innerHTML = '';

  jobs.forEach(job => {
    const isMatch = job.company.toLowerCase().includes(companyName.toLowerCase());
    const card = document.createElement('div');
    card.className = 'company-result-card';
    card.innerHTML = `
      <div class="result-info">
        <div class="result-company">${isMatch ? highlightText(job.company, companyName) : job.company}</div>
        <div class="result-title">${job.title}</div>
        <div class="result-details">
          <span>📍 ${job.location || 'N/A'}</span>
          <span>💰 ${job.salary || 'Not specified'}</span>
          <span>🔗 ${job.source || 'Internal'}</span>
        </div>
      </div>
      <div class="result-actions">
        <a href="/jobs/${job.id}" target="_blank">View</a>
      </div>
    `;
    resultsContainer.appendChild(card);
  });

  resultsContainer.style.display = 'grid';
  document.getElementById('noResults').style.display = 'none';
}

function highlightText(text, highlight) {
  const regex = new RegExp(`(${highlight})`, 'gi');
  return text.replace(regex, '<mark>$1</mark>');
}

document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('companySearchInput');
  if (input) {
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') searchCompanies();
    });
  }
});
