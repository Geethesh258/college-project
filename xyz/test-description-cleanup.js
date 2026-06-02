/**
 * Test: Description Cleanup Integration
 * Verifies that cleanJobDescription is properly integrated throughout the aggregation pipeline
 */

const { fetchJobsFromGreenhouse } = require('./services/jobSources/greenhouseService');
const { cleanJobDescription, normalizeJob } = require('./services/normalizationHelper');

/**
 * Test 1: Direct cleanJobDescription function
 */
async function testDirectCleanup() {
  console.log('\n📋 TEST 1: Direct cleanJobDescription Function\n');

  const testCases = [
    {
      name: 'HTML tags removal',
      input: '<p>Build <strong>scalable</strong> systems &amp; APIs</p>',
      expected: 'Build scalable systems & APIs'
    },
    {
      name: 'Truncation at 400 chars',
      input: '<div>' + 'Lorem ipsum '.repeat(40) + '</div>',
      expectedLength: 403 // 400 + "..."
    },
    {
      name: 'Fallback text',
      input: '',
      expected: 'No description available'
    },
    {
      name: 'HTML entities',
      input: 'Requirements: &lt;2 years &nbsp; PHP &quot;experience&quot; &#39;required&#39;',
      expected: "Requirements: <2 years PHP \"experience\" 'required'"
    }
  ];

  for (const testCase of testCases) {
    const result = cleanJobDescription(testCase.input);
    const passed = testCase.expected
      ? result === testCase.expected
      : result.length === testCase.expectedLength;

    console.log(`${passed ? '✅' : '❌'} ${testCase.name}`);
    if (!passed) {
      console.log(`   Expected: ${testCase.expected || 'length=' + testCase.expectedLength}`);
      console.log(`   Got:      ${result} (length=${result.length})`);
    }
  }
}

/**
 * Test 2: Normalize job function
 */
async function testNormalizeJob() {
  console.log('\n📋 TEST 2: normalizeJob with Description Cleanup\n');

  const rawJob = {
    title: 'Senior Engineer',
    company: 'TechCorp',
    location: 'Remote',
    job_description: '<p>We need someone with <strong>React</strong> &amp; <strong>Node.js</strong></p><p>Join our team!</p>',
    source: 'test',
    apply_link: 'https://example.com'
  };

  const normalized = normalizeJob(rawJob);

  console.log('Input description:');
  console.log(`  ${rawJob.job_description}\n`);
  console.log('Normalized description:');
  console.log(`  ${normalized.job_description}\n`);

  // Check for HTML tags
  const hasHTML = /<[^>]*>/.test(normalized.job_description);
  console.log(`${!hasHTML ? '✅' : '❌'} HTML tags removed: ${!hasHTML}`);

  // Check for HTML entities (should be decoded)
  const hasEntities = /&[a-z]+;/.test(normalized.job_description);
  console.log(`${!hasEntities ? '✅' : '❌'} HTML entities decoded: ${!hasEntities}`);

  // Check length constraint
  const lenOk = normalized.job_description.length <= 403;
  console.log(`${lenOk ? '✅' : '❌'} Length constraint (≤403): ${normalized.job_description.length}`);
}

/**
 * Test 3: Greenhouse service integration
 */
async function testGreenhouseIntegration() {
  console.log('\n📋 TEST 3: Greenhouse Service Integration\n');

  try {
    console.log('Fetching 3 jobs from Greenhouse (stripe board)...');
    const jobs = await fetchJobsFromGreenhouse({
      companies: ['stripe'],
      keywords: 'engineer',
      limit: 3
    });

    console.log(`✅ Fetched ${jobs.length} jobs\n`);

    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      console.log(`Job ${i + 1}: ${job.title} @ ${job.company}`);

      // Check for HTML tags in description
      const hasHTML = /<[^>]*>/.test(job.job_description);
      console.log(`  ${!hasHTML ? '✅' : '❌'} No HTML tags: ${!hasHTML}`);

      // Check description length
      console.log(`  📏 Description length: ${job.job_description.length} chars`);

      // Check for truncation indicator if >400 chars
      if (job.job_description.length > 300) {
        const isTruncated = job.job_description.endsWith('...');
        console.log(`  ${job.job_description.length >= 403 ? '✅' : '❌'} Proper truncation with "...": ${isTruncated}`);
      }

      // Show first 100 chars
      console.log(`  📝 Preview: ${job.job_description.substring(0, 100)}...\n`);
    }
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
  }
}

/**
 * Test 4: Aggregator pipeline
 */
async function testAggregatorPipeline() {
  console.log('\n📋 TEST 4: Aggregator Pipeline\n');

  try {
    const { aggregateJobs } = require('./services/aggregatorService');

    console.log('Running aggregation with all sources (limit: 2 per source)...');
    const result = await aggregateJobs({
      sources: ['greenhouse'],
      greenhouseCompanies: ['stripe', 'notion'],
      keywords: 'engineer',
      limit: 2
    });

    console.log(`\n✅ Aggregation Results:`);
    console.log(`   Fetched: ${result.fetched}`);
    console.log(`   Normalized: ${result.normalized}`);
    console.log(`   Inserted: ${result.inserted}`);

    if (result.inserted > 0) {
      const Job = require('./models/Job');
      const allJobs = await Job.getAllJobs();
      const lastJob = allJobs[allJobs.length - 1];

      console.log(`\n✅ Last inserted job from database:`);
      console.log(`   Title: ${lastJob.title}`);
      console.log(`   Company: ${lastJob.company}`);
      console.log(`   Description (${lastJob.job_description.length} chars):`);
      console.log(`   ${lastJob.job_description.substring(0, 100)}...\n`);

      // Verify no HTML in DB
      const hasHTML = /<[^>]*>/.test(lastJob.job_description);
      console.log(`   ${!hasHTML ? '✅' : '❌'} No HTML tags in database: ${!hasHTML}`);
    }
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
  }
}

/**
 * Run all tests
 */
async function runAllTests() {
  console.log('🔍 DESCRIPTION CLEANUP INTEGRATION TEST SUITE\n');
  console.log('═══════════════════════════════════════════════\n');

  try {
    await testDirectCleanup();
    await testNormalizeJob();
    await testGreenhouseIntegration();
    await testAggregatorPipeline();

    console.log('\n═══════════════════════════════════════════════');
    console.log('✅ Test suite completed!\n');
  } catch (error) {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  }
}

// Run tests
runAllTests();
