/**
 * Aggregation Test Script
 * Tests the complete aggregation flow with logging
 * 
 * Usage: node test-aggregation.js
 */

const { aggregateJobs } = require('./services/aggregatorService');

async function runTest() {
  console.log('\n' + '='.repeat(80));
  console.log('AGGREGATION TEST SCRIPT');
  console.log('='.repeat(80) + '\n');

  const testOptions = {
    sources: ['indeed', 'greenhouse', 'lever'],
    keywords: 'developer',
    location: '',
    limit: 5
  };

  console.log('Test Configuration:');
  console.log(JSON.stringify(testOptions, null, 2));
  console.log('\n' + '-'.repeat(80) + '\n');

  try {
    const result = await aggregateJobs(testOptions);

    console.log('\n' + '-'.repeat(80));
    console.log('AGGREGATION SUMMARY');
    console.log('-'.repeat(80));
    console.log(`Fetched:      ${result.fetched} jobs`);
    console.log(`Normalized:   ${result.normalized} jobs`);
    console.log(`Duplicates:   ${result.duplicates} jobs`);
    console.log(`Inserted:     ${result.inserted} jobs`);
    console.log(`Failed:       ${result.failed} jobs`);
    console.log('-'.repeat(80) + '\n');

    if (result.errors.length > 0) {
      console.log('ERRORS:');
      result.errors.forEach(err => console.log(`  ❌ ${err}`));
      console.log();
    }

    console.log('✅ Test completed successfully!');
  } catch (error) {
    console.error('\n❌ Test failed with error:', error.message);
    process.exit(1);
  }
}

runTest();
