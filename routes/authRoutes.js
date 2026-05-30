const express = require('express');
const router = express.Router();
const passport = require('passport');
const authController = require('../controllers/authController');
const { ensureGuest, ensureAuthenticated } = require('../middleware/authMiddleware');
const User = require('../models/User');

function buildSessionUser(user) {
	const displayName = User.getDisplayName(user);
	return {
		id: user.id,
		name: displayName,
		display_name: displayName,
		email: user.email,
		avatar: user.avatar || ''
	};
}

// Local Auth
router.get('/register', ensureGuest, (req, res) => {
	res.render('auth/register', {
		layout: 'layouts/auth-layout',
		title: 'Register',
		errors: req.flash('errors') || [],
		old: req.flash('old')[0] || {}
	});
});
router.post('/register', ensureGuest, authController.register);

router.get('/login', ensureGuest, (req, res) => {
	res.render('auth/login', {
		layout: 'layouts/auth-layout',
		title: 'Login',
		errors: req.flash('errors') || [],
		success: req.flash('success') || ''
	});
});
router.post('/login', ensureGuest, authController.login);

// Logout
router.get('/logout', ensureAuthenticated, authController.logout);

// Password Reset
router.get('/forgot', ensureGuest, (req, res) => {
	res.render('auth/forgot', {
		layout: 'layouts/auth-layout',
		title: 'Forgot Password',
		errors: req.flash('errors') || [],
		success: req.flash('success') || ''
	});
});
router.post('/forgot', ensureGuest, authController.forgot);

router.get('/reset/:token', ensureGuest, (req, res, next) => {
	authController.showReset(req, res, next);
});
router.post('/reset/:token', ensureGuest, authController.reset);

// OAuth - Google
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
router.get('/google/callback', passport.authenticate('google', { failureRedirect: '/auth/login' }), (req, res) => {
	req.session.userId = req.user.id;
	req.session.user = buildSessionUser(req.user);
	return res.redirect('/dashboard');
});

// OAuth - GitHub
router.get('/github', passport.authenticate('github', { scope: ['user:email'] }));
router.get('/github/callback', passport.authenticate('github', { failureRedirect: '/auth/login' }), (req, res) => {
	req.session.userId = req.user.id;
	req.session.user = buildSessionUser(req.user);
	return res.redirect('/dashboard');
});

module.exports = router;
