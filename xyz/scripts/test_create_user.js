const User = require('../models/User');
(async () => {
  try {
    const email = 'test.user@example.com';
    // Clean up any existing test user
    const existing = await User.findByEmail(email);
    if (existing) {
      console.log('Test user already exists, id=', existing.id);
    } else {
      const created = await User.create({ name: 'Test User', full_name: 'Test User', email, password: 'Password123!' });
      console.log('Created user id=', created.id);
    }

    const user = await User.findByEmail(email);
    console.log('Fetched user:', user ? `${user.id} ${user.email} ${user.full_name}` : 'not found');
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    process.exit(0);
  }
})();
