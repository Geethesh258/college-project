const User = require('../models/User');
const crypto = require('crypto');

exports.showRegister = (req, res) => {
  res.render('auth/register', {
    layout: 'layouts/auth-layout',
    title: 'Register',
    errors: req.flash('errors') || [],
    old: req.flash('old')[0] || {}
  });
};

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, confirm_password } = req.body;
    const errors = [];
    if (!email || !password) errors.push('Email and password are required');
    if (password !== confirm_password) errors.push('Passwords do not match');

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Please enter a valid email address');

    if (errors.length) {
      req.flash('errors', errors);
      req.flash('old', { name, email });
      return res.redirect('/auth/register');
    }

    try {
      const created = await User.create({ name, email, password });
      req.flash('success', 'Account created. You can now login.');
      return res.redirect('/auth/login');
    } catch (e) {
      // handle duplicate or validation errors
      console.error('Registration error:', e);
      const message = e && (e.sqlMessage || e.code) ? 'Something went wrong' : (e.message || 'Registration failed');
      req.flash('errors', [message]);
      req.flash('old', { name, email });
      return res.redirect('/auth/register');
    }
  } catch (error) {
    next(error);
  }
};

exports.showLogin = (req, res) => {
  res.render('auth/login', {
    layout: 'layouts/auth-layout',
    title: 'Login',
    errors: req.flash('errors') || [],
    success: req.flash('success') || ''
  });
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findByEmail(email);
    if (!user) {
      req.flash('errors', ['Invalid email or password']);
      return res.redirect('/auth/login');
    }

    const ok = await User.comparePassword(password, user.password);
    if (!ok) {
      req.flash('errors', ['Invalid email or password']);
      return res.redirect('/auth/login');
    }

    // Create session
    req.session.userId = user.id;
    req.session.user = {
      id: user.id,
      name: user.display_name || user.name || user.full_name || 'User',
      display_name: user.display_name || user.name || user.full_name || 'User',
      email: user.email,
      avatar: user.avatar || ''
    };
    return res.redirect('/dashboard');
  } catch (error) {
    next(error);
  }
};

exports.logout = (req, res) => {
  req.session.destroy(err => {
    res.clearCookie('connect.sid');
    return res.redirect('/');
  });
};

exports.showForgot = (req, res) => {
  res.render('auth/forgot', {
    layout: 'layouts/auth-layout',
    title: 'Forgot Password',
    errors: req.flash('errors') || [],
    success: req.flash('success') || ''
  });
};

exports.forgot = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findByEmail(email);
    if (!user) {
      req.flash('errors', ['If that email is registered, you will receive reset instructions.']);
      return res.redirect('/auth/forgot');
    }

    const token = await User.setResetToken(email);
    // In production, send email. For now show token in flash (developer mode)
    req.flash('success', `Password reset token: ${token}`);
    return res.redirect('/auth/forgot');
  } catch (error) {
    next(error);
  }
};

exports.showReset = async (req, res, next) => {
  try {
    const token = req.params.token;
    const user = await User.findByResetToken(token);
    if (!user) return res.status(400).render('error', { message: 'Invalid or expired token', error: {} });
    res.render('auth/reset', {
      layout: 'layouts/auth-layout',
      title: 'Reset Password',
      token,
      errors: req.flash('errors') || []
    });
  } catch (error) {
    next(error);
  }
};

exports.reset = async (req, res, next) => {
  try {
    const token = req.params.token;
    const { password, confirm_password } = req.body;
    if (!password || password !== confirm_password) {
      req.flash('errors', ['Passwords are required and must match']);
      return res.redirect(`/auth/reset/${token}`);
    }
    const user = await User.findByResetToken(token);
    if (!user) return res.status(400).render('error', { message: 'Invalid or expired token', error: {} });

    await User.updatePassword(user.id, password);
    req.flash('success', 'Password updated. Please login.');
    return res.redirect('/auth/login');
  } catch (error) {
    next(error);
  }
};
