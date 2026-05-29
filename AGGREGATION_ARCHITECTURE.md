# Job Aggregation Architecture

## Overview
The job aggregation system is designed to fetch jobs from multiple external platforms, normalize the data, deduplicate entries, and save them to the database. The architecture is modular and scalable for adding new job sources.

## Folder Structure

```
job-automation-system/
├── services/
│   ├── aggregatorService.js          # Main orchestrator
│   ├── jobSourceConfigService.js     # Source enable/disable state
│   ├── normalizationHelper.js        # Data standardization
│   └── jobSources/
│       ├── indeedService.js          # Legacy Indeed adapter
│       ├── greenhouseService.js      # Live Greenhouse source
│       ├── leverService.js           # Legacy Lever adapter
│       ├── remotiveService.js        # Live Remotive source
│       ├── remoteokService.js        # Live RemoteOK source
│       └── arbeitnowService.js       # Live Arbeitnow source
├── controllers/
│   └── aggregationController.js       # Aggregation endpoints
├── routes/
│   └── aggregationRoutes.js          # Aggregation routes
├── views/
│   └── aggregation-status.ejs        # UI for aggregation
├── models/
│   └── Job.js                        # Database model (existing)
└── test-aggregation.js               # Test script
```

## Core Components

### 1. Aggregator Service (`services/aggregatorService.js`)
**Purpose:** Orchestrates the complete aggregation pipeline

**Key Functions:**
- `aggregateJobs(options)` - Main entry point
- `fetchFromAllSources()` - Fetches from all registered sources
- `normalizeJobs()` - Standardizes job data
- `removeDuplicates()` - Uses existing Job model to detect duplicates
- `saveJobsToDatabase()` - Saves unique jobs to database
- `getEnabledSourceKeys()` - Loads enabled sources from DB when none are selected

**Output:** `AggregationResult` object with detailed metrics and logs

### 2. Normalization Helper (`services/normalizationHelper.js`)
**Purpose:** Standardizes job data across all sources

**Key Functions:**
- `normalizeJob()` - Complete job normalization
- `normalizeText()` - Text standardization (lowercase, trim, collapse spaces)
- `normalizeSalary()` - Salary field standardization
- `normalizeSkills()` - Skill deduplication and formatting
- `normalizeLink()` - URL standardization
- `isValidJob()` - Validates required fields

**Standardized Format:**
```javascript
{
  title: string,           // e.g., "Senior Full Stack Developer"
  company: string,         // e.g., "TechCorp"
  location: string,        // e.g., "remote"
  salary: string,          // e.g., "120000-150000"
  experience: string,      // e.g., "5+ years"
  skills: string,          // comma-separated, deduplicated
  job_description: string,
  source: string,          // e.g., "indeed"
  apply_link: string,      // full URL with https://
  created_at: Date
}
```

### 3. Job Source Services
Each source module exports a `fetchJobsFromXXX()` function

**Indeed Service** (`services/jobSources/indeedService.js`)
- Legacy mock adapter kept for compatibility

**Remotive Service** (`services/jobSources/remotiveService.js`)
- Live public remote job feed

**RemoteOK Service** (`services/jobSources/remoteokService.js`)
- Live public remote job feed

**Arbeitnow Service** (`services/jobSources/arbeitnowService.js`)
- Live public job feed

**Greenhouse Service** (`services/jobSources/greenhouseService.js`)
- Public Greenhouse API boards

**Lever Service** (`services/jobSources/leverService.js`)
- Legacy mock adapter kept for compatibility

**To Add New Source:**
1. Create file: `services/jobSources/newSourceService.js`
2. Export: `fetchJobsFromNewSource(options)`
3. Register in: `aggregatorService.js` → `sourceFunctions` object
4. Return jobs in standardized format

### 4. Aggregation Controller (`controllers/aggregationController.js`)
**Endpoints:**
- `GET /aggregation` - Display aggregation UI
- `POST /aggregation/run` - Trigger aggregation with options
- `POST /aggregation/sources` - Save source enable/disable settings
- `GET /aggregation/logs` - Retrieve logs (placeholder)

**Request Options:**
```javascript
{
  sources: ['greenhouse', 'remotive', 'remoteok', 'arbeitnow'],  // Array of sources
  keywords: 'python developer',                // Optional filter
  location: 'bangalore',                       // Optional filter
  limit: 10                                    // Jobs per source
}
```

### 5. UI (`views/aggregation-status.ejs`)
- Display aggregation page
- Form to select sources and configure options
- Information about supported sources
- Guide to monitoring via logs

## Data Flow

```
├─────────────────────────┐
│   External Job Sources  │
│ Greenhouse, Remotive, RemoteOK, Arbeitnow
└────────────┬────────────┘
             │ Step 1: Fetch
             ▼
┌─────────────────────────┐
│   aggregatorService.js  │
└────────────┬────────────┘
             │ Step 2: Normalize
             ▼
┌─────────────────────────┐
│ normalizationHelper.js  │
└────────────┬────────────┘
             │ Step 3: Deduplicate
             ▼
┌─────────────────────────┐
│   Job.findDuplicate()   │
└────────────┬────────────┘
             │ Step 4: Save
             ▼
┌─────────────────────────┐
│   MySQL Database        │
│   Jobs Table            │
└─────────────────────────┘
```

## Logging

Each step includes detailed logging:

```
[Indeed] Fetching jobs for: "developer" in "" (limit: 5)
[Aggregator] Fetched 1 jobs from indeed
[Normalizer] Skipped invalid job: missing required fields
[Deduplicator] Duplicate found: "Senior Developer" at TechCorp
[Database] Inserted: "senior full stack developer" at techcorp
[Aggregator] ✅ Aggregation completed in 0.33s
```

**Log Format:** `[Component] Message`

## Testing

### Run Aggregation Test
```bash
node test-aggregation.js
```

**Output includes:**
- Fetched count per source
- Total normalized jobs
- Duplicate count
- Successfully inserted count
- Any errors encountered
- Total execution time

### Via Web UI
1. Navigate to `/aggregation`
2. Configure sources and options
3. Click "Start Aggregation"
4. Check server console for live logs
5. Success message shows results

## Metrics Captured

```javascript
{
  fetched: 9,              // Total jobs from all sources
  normalized: 9,           // After normalization
  duplicates: 0,           // Already in database
  inserted: 9,             // Successfully saved
  failed: 0,               // Insert failures
  logs: [...],             // All log messages
  errors: [...]            // All error messages
}
```

## Future Enhancements

### Planned Sources
- **LinkedIn** - Requires browser automation (Puppeteer/Playwright)
- **Other Job Boards** - Stack Overflow, GitHub Jobs, etc.

### Planned Features
- Database-backed logging with timestamp and status
- Scheduled aggregation (cron jobs)
- Source-specific scheduling (e.g., daily from Indeed, weekly from Lever)
- Advanced filtering and rate limiting
- Aggregation history and statistics dashboard
- Email notifications on new jobs
- Bulk operations API

### Architecture Improvements
- Queue-based processing (Bull, RabbitMQ)
- Parallel source fetching with Promise.all()
- Configurable source registry (database-driven)
- Webhooks for job boards that support them
- Error recovery and retry logic
- Monitoring and alerting

## Code Quality

### Existing Reuse
- Uses existing `Job.findDuplicate()` for deduplication
- Uses existing `Job.addJob()` for database insertion
- Follows existing code patterns and naming conventions

### Modularity
- Each source is independent and testable
- Normalization logic is centralized
- Aggregator orchestrates without tight coupling
- Easy to add new sources or change logic

### Scalability
- Fetch from multiple sources in parallel (ready for Promise.all())
- Database connection pooling via existing mysql2 pool
- Normalization can handle large batches
- Deduplication checks existing database efficiently

## Configuration

### Environment Variables
Current setup uses mock data. To add real API integration:

```env
INDEED_API_KEY=your_key
GREENHOUSE_API_KEY=your_key
LEVER_API_KEY=your_key
```

Then update source services to use real endpoints.

## Troubleshooting

### All jobs are duplicates
- Check if jobs were already in database from previous run
- Filter by keywords to get different results

### No jobs inserted
- Verify database connection is working
- Check if jobs pass `isValidJob()` validation
- Look for missing required fields (title, company, location)

### Source returns 0 jobs
- Mock data returns only jobs matching keywords if provided
- Try without keyword filter
- Check source service is registered in aggregatorService.js

## Example Usage

### Programmatic
```javascript
const { aggregateJobs } = require('./services/aggregatorService');

const result = await aggregateJobs({
  sources: ['indeed'],
  keywords: 'python',
  location: 'remote',
  limit: 20
});

console.log(`Inserted: ${result.inserted} jobs`);
```

### Via Web UI
1. Go to `http://localhost:3000/aggregation`
2. Select sources
3. Enter keywords (optional)
4. Set job limit per source
5. Click "Start Aggregation"
6. Watch logs in browser console and server terminal

### Command Line
```bash
node test-aggregation.js
```

---

**Architecture Version:** 1.0
**Last Updated:** May 6, 2026
**Status:** Fully Functional with Mock Data
