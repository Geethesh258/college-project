require('dotenv').config();
const express = require('express');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const session = require('express-session');
const flash = require('connect-flash');
const passport = require('passport');
require('./config/passport');
const scheduler = require('./services/schedulerService');
const alertEngine = require('./services/alertEngine');
const reminderDelivery = require('./services/reminderDelivery');

const app = express();

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(expressLayouts);

// Sessions + flash
app.use(session({
  secret: process.env.SESSION_SECRET || 'change_this_secret_key_for_production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 * 7 // 7 days
  }
}));
app.use(flash());

// Passport initialization
app.use(passport.initialize());
app.use(passport.session());

// Ensure `activePage` and flash/user are available to views
app.use((req, res, next) => {
  res.locals.activePage = '';
  res.locals.title = app.locals.appTitle;
  res.locals.user = req.session && req.session.user ? req.session.user : null;
  const sessionUser = res.locals.user;
  const currentUserName = sessionUser ? (sessionUser.display_name || sessionUser.name || sessionUser.full_name || 'User') : 'User';
  res.locals.currentUserName = currentUserName;
  res.locals.currentUserInitials = currentUserName.slice(0, 2).toUpperCase();
  res.locals.flash = {
    success: req.flash('success'),
    errors: req.flash('errors')
  };
  res.locals.layout = 'layout';
  next();
});

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('layout', 'layout');

// App locals
app.locals.appTitle = 'Job Automation System';

// Routes
const indexRoutes = require('./routes/index');
app.use('/', indexRoutes);
const jobRoutes = require('./routes/jobRoutes');
app.use('/jobs', jobRoutes);
const applicationRoutes = require('./routes/applicationRoutes');
app.use('/applications', applicationRoutes);
const aggregationRoutes = require('./routes/aggregationRoutes');
app.use('/aggregation', aggregationRoutes);

const resumeRoutes = require('./routes/resumeRoutes');
app.use('/resume', resumeRoutes);

const searchRoutes = require('./routes/searchRoutes');
app.use('/', searchRoutes);

const interviewRoutes = require('./routes/interviewRoutes');
app.use('/jobs', interviewRoutes);

// Auth routes
const authRoutes = require('./routes/authRoutes');
app.use('/auth', authRoutes);
const notificationRoutes = require('./routes/notificationRoutes');
app.use('/notifications', notificationRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err);
  console.error(err && err.stack ? err.stack : err);
  console.error('[Request error]', err.stack || err.message || err);
  if (err && err.sqlMessage) {
    console.error('[SQL error]', {
      code: err.code,
      errno: err.errno,
      sqlMessage: err.sqlMessage,
      sql: err.sql
    });
  }
  res.status(err.status || 500).render('error', {
    message: err.status === 404 ? 'Page Not Found' : 'Something went wrong',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).render('error', {
    message: 'Page Not Found',
    error: { status: 404 }
  });
});

// Global error handlers to prevent crashes
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

// Initialize Job Scheduler
scheduler.start();

// Start alert engine scans periodically (every 10 minutes)
try {
  alertEngine.scanForJobAlerts().catch(() => {});
  alertEngine.scanFollowUps().catch(() => {});
  alertEngine.scanInterviewReminders().catch(() => {});
  reminderDelivery.deliverDueReminders().catch(() => {});
  reminderDelivery.deliverUpcomingReminders().catch(() => {});
  setInterval(() => {
    alertEngine.scanForJobAlerts().catch(() => {});
    alertEngine.scanFollowUps().catch(() => {});
    alertEngine.scanInterviewReminders().catch(() => {});
    reminderDelivery.deliverDueReminders().catch(() => {});
    reminderDelivery.deliverUpcomingReminders().catch(() => {});
  }, 10 * 60 * 1000);
} catch (e) {
  console.error('Alert engine init error:', e.message);
}

// Store scheduler instance in app locals for access in routes/controllers
app.locals.scheduler = scheduler;

// Initialize Resume table
const Resume = require('./models/Resume');
Resume.createTable().catch(err => console.error('Resume table init error:', err));
const RecommendationEvent = require('./models/RecommendationEvent');
RecommendationEvent.createTable().catch(err => console.error('Recommendation event table init error:', err));
const Notification = require('./models/Notification');
Notification.ensureTable().catch(err => console.error('Notification table init error:', err));


// Start server with automatic port fallback if default is busy
const DEFAULT_PORT = Number(process.env.PORT || 3001);

function startServer(port) {
  const server = app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
  });

  server.on('error', (error) => {
    if (error && error.code === 'EADDRINUSE') {
      console.error(`[Startup] Port ${port} is already in use. Please free the port or set PORT to a different value and restart the server.`);
      process.exit(1);
    }

    console.error('[Startup] Server failed to start:', error);
    process.exit(1);
  });

  return server;
}

// Start on the configured default port only (do not auto-increment)
startServer(DEFAULT_PORT);
