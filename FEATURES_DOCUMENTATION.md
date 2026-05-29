# Company Insights & Workday Insights Features Documentation

## Overview

The job automation system now includes two powerful features to help users make better job decisions:

1. **Company Insights** - Shows company ratings, work-life balance scores, and descriptions
2. **Role-Based Workday Insight** - Displays realistic, context-aware descriptions of typical workdays

---

## 1. Company Insights Feature

### Purpose
Display company metadata alongside job listings to help users evaluate opportunities based on company performance and culture.

### Implementation

#### Database
Uses the existing `companies` table with fields:
- `id` (int)
- `name` (varchar)
- `rating` (float) - 0-5 star rating
- `work_life_balance` (float) - 0-5 score
- `description` (text) - Company overview

#### Backend Logic
**File:** `models/Job.js`

```javascript
// Get company by name
static async getCompanyByName(companyName = '') {
  if (!companyName || !String(companyName).trim()) {
    return null;
  }

  const connection = await pool.getConnection();
  try {
    const [rows] = await connection.query(
      'SELECT id, name, rating, work_life_balance, description FROM companies WHERE LOWER(name) = LOWER(?) LIMIT 1',
      [companyName]
    );
    return rows[0] || null;
  } finally {
    connection.release();
  }
}
```

**File:** `controllers/jobController.js`

In `getAllJobs()` function:
```javascript
// Fetch company insights for each job
const companyData = await Job.getCompanyByName(job.company);
const company_insights = companyData ? {
  rating: companyData.rating,
  work_life_balance: companyData.work_life_balance,
  description: companyData.description
} : {
  rating: 'N/A',
  work_life_balance: 'N/A',
  description: 'No data available'
};
```

#### Frontend Display
**File:** `views/jobs.ejs`

Company insights appear in a dedicated card section on each job:

```html
<div class="company-insights">
  <h4>Company Insights</h4>
  <div class="insights-grid">
    <!-- Rating -->
    <div class="insight-item">
      <span class="insight-icon">⭐</span>
      <div class="insight-content">
        <p class="insight-label">Rating</p>
        <p class="insight-value">
          <%= job.company_insights.rating !== 'N/A' 
            ? job.company_insights.rating + '/5' 
            : 'N/A' %>
        </p>
      </div>
    </div>
    
    <!-- Work-Life Balance -->
    <div class="insight-item">
      <span class="insight-icon">⚖️</span>
      <div class="insight-content">
        <p class="insight-label">Work-Life Balance</p>
        <p class="insight-value">
          <%= job.company_insights.work_life_balance !== 'N/A' 
            ? job.company_insights.work_life_balance + '/5' 
            : 'N/A' %>
        </p>
      </div>
    </div>
  </div>
  
  <!-- Company Description -->
  <div class="insight-description">
    <p class="insight-label">About</p>
    <p class="insight-text">
      <%= job.company_insights.description %>
    </p>
  </div>
</div>
```

#### Sample Data
15 companies are pre-populated in the database. To add more or update existing:

```sql
INSERT INTO companies (name, rating, work_life_balance, description) VALUES
('Company Name', 4.5, 4.2, 'Company description and culture info');
```

See `COMPANY_SAMPLE_DATA.sql` for full list of companies and their ratings.

---

## 2. Role-Based Workday Insight Feature

### Purpose
Provide realistic, role-specific and company-contextual descriptions of what a typical day looks like in a given job position.

### Key Features
- **Context-Aware:** Tailored to both role type AND company type
- **Non-Generic:** Specific details about tasks, tools, and workflows
- **Service vs Product Distinction:** Different insights for service-based (Infosys, TCS) vs product-based (Google, Amazon) companies

### Implementation

#### Backend Logic
**File:** `controllers/jobController.js`

**1. Company Classification**
```javascript
function classifyCompany(companyName = '') {
  const serviceBasedCompanies = ['infosys', 'tcs', 'capgemini', 'accenture', 'wipro', 'hcl', 'ibm', 'dell'];
  const productBasedCompanies = ['google', 'microsoft', 'oracle', 'amazon', 'meta', 'apple', 'netflix', 'uber', 'spotify', 'slack'];
  
  if (serviceBasedCompanies.some(company => name.includes(company))) {
    return 'service-based';
  }
  if (productBasedCompanies.some(company => name.includes(company))) {
    return 'product-based';
  }
  return 'unknown';
}
```

**2. Role Detection**
```javascript
function detectRoleType(jobTitle = '') {
  const title = String(jobTitle).toLowerCase();
  
  if (title.includes('data analyst')) return 'data-analyst';
  if (title.includes('developer')) {
    if (title.includes('frontend')) return 'frontend-developer';
    if (title.includes('backend')) return 'backend-developer';
    if (title.includes('devops')) return 'devops';
    return 'full-stack-developer';
  }
  if (title.includes('qa') || title.includes('tester')) return 'qa-engineer';
  if (title.includes('project manager')) return 'project-manager';
  if (title.includes('business analyst')) return 'business-analyst';
  return 'general';
}
```

**3. Workday Insight Generation**
```javascript
function getWorkdayInsight(jobTitle = '', companyName = '') {
  const roleType = detectRoleType(jobTitle);
  const companyType = classifyCompany(companyName);
  
  // Returns context-specific insight based on role + company type
  // Falls back gracefully if exact match not found
}
```

#### Supported Roles & Insights

| Role | Service-Based Example | Product-Based Example |
|------|----------------------|----------------------|
| **Data Analyst** | Client-driven projects, data cleaning, stakeholder meetings, Excel/Power BI, structured processes | Product metrics, A/B testing, dashboards, Python/SQL, fast-paced |
| **Frontend Developer** | Client UIs, code reviews, Agile sprints, client updates | Component development, UX focus, performance optimization, modern tooling |
| **Backend Developer** | Client APIs, architecture guidelines, testing emphasis | Microservices, scalability, cloud tech, CI/CD focus |
| **QA Engineer** | Manual testing, documented test plans, methodical work | Test automation, CI/CD integration, rapid feedback |
| **DevOps** | Multi-client infrastructure, deployment coordination | Kubernetes, containerization, infrastructure-as-code |
| **Project Manager** | Timeline tracking, Agile/Waterfall, status reports | Product roadmaps, team autonomy, stakeholder alignment |

#### Frontend Display
**File:** `views/jobs.ejs`

```html
<div class="workday-insight">
  <h4>Typical Day in This Role</h4>
  <p class="workday-text">
    <%= job.workday_insight %>
  </p>
</div>
```

**Example Output for Data Analyst at Infosys:**
> "At Infosys, a Data Analyst typically works on client-driven projects. Your day involves cleaning and transforming datasets, building reports using SQL and Power BI, and attending stakeholder meetings to understand business requirements. Work follows structured processes with defined timelines. You'll collaborate with business teams to translate complex data into actionable insights."

#### Integration in Controller
In `getAllJobs()`:
```javascript
// Generate workday insight
const workday_insight = getWorkdayInsight(job.title, job.company);

return {
  ...job,
  ...matchData,
  ...trustData,
  company_insights,
  workday_insight  // Added to job object
};
```

### CSS Styling
**File:** `public/css/style.css`

Workday insight section styled with:
- Warm amber background (`#fef3c7`) for visual distinction
- Border and padding for prominent display
- Readable font size (0.9rem) with increased line-height (1.6)
- Clear typography hierarchy

```css
.workday-insight {
  margin: 16px 0;
  padding: 14px;
  border-radius: 14px;
  background: #fef3c7;
  border: 1px solid #fcd34d;
}

.workday-text {
  margin: 0;
  font-size: 0.9rem;
  color: #78350f;
  line-height: 1.6;
  font-weight: 500;
}
```

---

## 3. Data Flow Diagram

```
User visits /jobs
    ↓
getAllJobs() controller function
    ↓
Fetch jobs from database
    ↓
For each job:
    ├─ Calculate match score
    ├─ Calculate trust score
    ├─ Fetch company data (Job.getCompanyByName())
    │   └─ Attach company_insights
    └─ Generate workday insight (getWorkdayInsight())
        ├─ Detect role type
        ├─ Classify company
        └─ Return context-specific insight
    ↓
Render jobs.ejs with enriched job data
    ↓
Display job cards with:
    - Match score badge
    - Trust score badge
    - Company Insights (rating, work-life, description)
    - Typical Day Workday Insight
```

---

## 4. Testing the Features

### Sample Jobs to Test
```sql
-- Data Analyst at service-based company
INSERT INTO jobs (title, company, location, salary, experience, skills, job_description, source)
VALUES ('Data Analyst', 'Infosys', 'Bangalore', '600000-1000000', '2-3 years', 
        'SQL, Excel, Power BI', 'Work on client-driven data projects', 'LinkedIn');

-- Frontend Developer at product-based company
INSERT INTO jobs (title, company, location, salary, experience, skills, job_description, source)
VALUES ('Frontend Developer', 'Google', 'Mountain View', '1500000-2000000', '3-5 years',
        'React, JavaScript, CSS', 'Build scalable UI components', 'LinkedIn');

-- Backend Developer at product-based company
INSERT INTO jobs (title, company, location, salary, experience, skills, job_description, source)
VALUES ('Backend Developer', 'Amazon', 'Seattle', '1200000-1800000', '2-4 years',
        'Node.js, Python, AWS', 'Design microservices', 'LinkedIn');
```

### Expected Behavior
1. Navigate to http://localhost:3000/jobs
2. For each job card, you should see:
   - ⭐ Company Rating
   - ⚖️ Work-Life Balance Score
   - Company description
   - **Typical Day in This Role** section with context-specific insights

---

## 5. How to Extend

### Add New Company
```sql
INSERT INTO companies (name, rating, work_life_balance, description)
VALUES ('Your Company', 4.3, 4.1, 'Description of your company');
```

### Add New Role Type
In `detectRoleType()`:
```javascript
if (title.includes('devops engineer')) {
  return 'devops-engineer';  // New role
}
```

Then add insights mapping:
```javascript
const insights = {
  'devops-engineer': {
    'service-based': 'Your service-based insight...',
    'product-based': 'Your product-based insight...',
    'unknown': 'Your generic insight...'
  }
};
```

### Improve Company Classification
Add more companies to `serviceBasedCompanies` or `productBasedCompanies` arrays in `classifyCompany()`.

---

## 6. Implementation Notes

- **Case-Insensitive Matching:** Company names and role detection use lowercase for reliable matching
- **Graceful Degradation:** Returns "N/A" or generic insights if company/role not found in database/mapping
- **Performance:** Minimal performance impact - single SQL query per job for company data, no external API calls
- **Maintainability:** Helper functions keep logic separate and testable
- **Scalability:** Can be extended with more roles, companies, and company types easily

---

## 7. Related Files

- **Backend:** `controllers/jobController.js`, `models/Job.js`
- **Frontend:** `views/jobs.ejs`
- **Styling:** `public/css/style.css`
- **Database:** `companies` table in `job_automation` database
- **Sample Data:** `COMPANY_SAMPLE_DATA.sql`

---

## 8. Future Enhancements

1. **Interview Experience:** Add user reviews of interview processes
2. **Salary History:** Track company salary ranges over time
3. **Career Growth:** Show typical progression paths by role
4. **Company Events:** Display upcoming hiring events or open houses
5. **Employee Reviews:** Integrate employee sentiment analysis from public reviews
6. **Dynamic Workday Insights:** Learn from job descriptions to generate insights on-the-fly
7. **Role Skill Requirements:** Show common skills needed for each role at each company
