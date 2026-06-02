const User = require('../models/User');
const bcrypt = require('bcryptjs');

exports.viewSettings = async (req, res, next) => {
  try {
    const userId = req.session && req.session.userId;
    if (!userId) return res.redirect('/auth/login');
    const user = await User.findById(userId);
    if (!user) return res.redirect('/auth/login');
    res.render('settings', { 
      title: 'Settings', 
      activePage: 'settings', 
      user,
      layout: 'layout'
    });
  } catch (e) { 
    console.error('Settings view error:', e);
    next(e); 
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const userId = req.session && req.session.userId;
    if (!userId) return res.redirect('/auth/login');
    
    const settings = {
      timezone: req.body.timezone || 'UTC',
      theme_preference: req.body.theme_preference || 'light'
    };

    // Handle notification preferences (checkboxes)
    const notifPrefs = [];
    if (req.body.notification_email) notifPrefs.push('email');
    if (req.body.notification_browser) notifPrefs.push('browser');
    if (req.body.notification_digest) notifPrefs.push('digest');
    settings.notification_preferences = notifPrefs.join(',');

    await User.updateProfile(userId, settings);
    req.flash('success', 'Settings updated successfully');
    res.redirect('/settings');
  } catch (e) { 
    console.error('Settings update error:', e);
    req.flash('errors', 'Failed to update settings');
    res.redirect('/settings');
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const userId = req.session && req.session.userId;
    if (!userId) return res.redirect('/auth/login');
    
    const { current_password, new_password, confirm_password } = req.body;

    // Validate
    if (!current_password || !new_password || !confirm_password) {
      req.flash('errors', 'All fields required');
      return res.redirect('/settings');
    }

    if (new_password !== confirm_password) {
      req.flash('errors', 'Passwords do not match');
      return res.redirect('/settings');
    }

    if (new_password.length < 8) {
      req.flash('errors', 'Password must be at least 8 characters');
      return res.redirect('/settings');
    }

    // Get user
    const user = await User.findById(userId);
    if (!user) return res.redirect('/auth/login');

    // Verify current password
    const isMatch = await User.comparePassword(current_password, user.password);
    if (!isMatch) {
      req.flash('errors', 'Current password is incorrect');
      return res.redirect('/settings');
    }

    // Update password
    await User.updatePassword(userId, new_password);
    req.flash('success', 'Password changed successfully');
    res.redirect('/settings');
  } catch (e) { 
    console.error('Password change error:', e);
    req.flash('errors', 'Failed to change password');
    res.redirect('/settings');
  }
};

module.exports = exports;
