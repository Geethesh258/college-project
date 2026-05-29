/**
 * Test Location Matching and Ranking System
 */

const locationHelper = require('./utils/locationHelper');
const rankingHelper = require('./utils/rankingHelper');

console.log('\n========== LOCATION MATCHING TESTS ==========\n');

// Test 1: Normalize location
console.log('Test 1: Location Normalization');
console.log('bangalore → ', locationHelper.normalizeLocation('bangalore'));
console.log('Bengaluru → ', locationHelper.normalizeLocation('Bengaluru'));
console.log('Work From Home → ', locationHelper.normalizeLocation('Work From Home'));
console.log('Remote → ', locationHelper.normalizeLocation('Remote'));
console.log('');

// Test 2: Location matching
console.log('Test 2: Location Matching');
const matchTests = [
  { user: 'remote', job: 'Remote', desc: 'Remote → Remote' },
  { user: 'remote', job: 'Fully Remote', desc: 'remote → Fully Remote' },
  { user: 'remote', job: 'Work From Home', desc: 'remote → Work From Home' },
  { user: 'bangalore', job: 'Bengaluru', desc: 'bangalore → Bengaluru' },
  { user: 'bangalore', job: 'Bangalore Urban', desc: 'bangalore → Bangalore Urban' },
  { user: 'mumbai', job: 'Pune', desc: 'mumbai → Pune (no match)' },
];

matchTests.forEach(test => {
  const result = locationHelper.isLocationMatch(test.user, test.job);
  console.log(`${test.desc}: ${result.matched ? '✓ MATCHED' : '✗ NO MATCH'} (score: ${result.score}, type: ${result.type})`);
});
console.log('');

// Test 3: Location badges
console.log('Test 3: Location Badges');
console.log('Remote:', locationHelper.getLocationBadge('Remote'));
console.log('Work From Home:', locationHelper.getLocationBadge('Work From Home'));
console.log('Hybrid Remote:', locationHelper.getLocationBadge('Hybrid Remote'));
console.log('Bangalore:', locationHelper.getLocationBadge('Bangalore'));
console.log('');

console.log('\n========== RANKING TESTS ==========\n');

// Test 4: Job ranking
console.log('Test 4: Job Ranking Calculation');

const testJobs = [
  {
    id: 1,
    title: 'Senior Node.js Developer',
    company: 'TechCorp',
    location: 'Remote',
    experience_level: '3',
    salary_max: '120000',
    skills: 'Node.js, Express, JavaScript, MongoDB',
    company_rating: 4.5,
  },
  {
    id: 2,
    title: 'Junior Web Developer',
    company: 'StartupXyz',
    location: 'Bangalore',
    experience_level: 'Fresher',
    salary_max: '40000',
    skills: 'HTML, CSS, JavaScript, React',
    company_rating: 3.8,
  },
  {
    id: 3,
    title: 'Python Developer',
    company: 'DataCorp',
    location: 'Bengaluru',
    experience_level: '2',
    salary_max: '60000',
    skills: 'Python, Django, SQL',
    company_rating: 4.2,
  }
];

const userPrefs = {
  skills: ['javascript', 'node.js', 'express', 'mongodb'],
  title: 'Node.js Developer',
  preferredLocation: 'Remote',
  experience: '2',
  salary_min: 50000,
};

testJobs.forEach(job => {
  const ranking = rankingHelper.calculateFinalScore(job, userPrefs);
  console.log(`Job: ${job.title}`);
  console.log(`  Score: ${ranking.final_score} | Label: ${ranking.ranking_label}`);
  console.log(`  Details: Skills=${Math.round(ranking.details.skills)}, Title=${Math.round(ranking.details.title)}, Location=${Math.round(ranking.details.location)}, Experience=${Math.round(ranking.details.experience)}`);
  console.log('');
});

// Test 5: Job sorting by ranking
console.log('Test 5: Jobs Sorted by Ranking');
const rankedJobs = rankingHelper.sortJobsByRanking(testJobs, userPrefs);
console.log('Ranking order:');
rankedJobs.forEach((job, idx) => {
  console.log(`${idx + 1}. ${job.title} (Score: ${job.ranking.final_score})`);
});
console.log('');

console.log('\n========== ALL TESTS COMPLETE ==========\n');
