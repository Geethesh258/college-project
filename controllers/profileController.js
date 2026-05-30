const User = require('../models/User');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const uploadDir = path.join(__dirname, '..', 'public', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `resume_${Date.now()}${ext}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

exports.viewProfile = async (req, res, next) => {
  try {
    const userId = req.session && req.session.userId;
    if (!userId) return res.redirect('/auth/login');
    const user = await User.findById(userId);
    if (!user) return res.redirect('/auth/login');
    res.render('profile', { 
      title: 'Profile', 
      activePage: 'profile', 
      user,
      layout: 'layout'
    });
  } catch (e) { 
    console.error('Profile view error:', e);
    next(e); 
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const userId = req.session && req.session.userId;
    if (!userId) return res.redirect('/auth/login');
    
    const profile = {
      name: req.body.name || req.body.full_name || '',
      headline: req.body.headline || '',
      bio: req.body.bio || '',
      phone: req.body.phone || '',
      location: req.body.location || '',
      linkedin: req.body.linkedin || '',
      github: req.body.github || '',
      portfolio: req.body.portfolio || '',
      experience: req.body.experience ? parseInt(req.body.experience) : null,
      salary_range: req.body.salary_range || '',
      skills: req.body.skills || '',
      role_preferences: req.body.role_preferences || ''
    };

    await User.updateProfile(userId, profile);
    req.flash('success', 'Profile updated successfully');
    res.redirect('/profile');
  } catch (e) { 
    console.error('Profile update error:', e);
    req.flash('errors', 'Failed to update profile');
    res.redirect('/profile');
  }
};

exports.uploadResume = [upload.single('resume'), async (req, res, next) => {
  try {
    const userId = req.session && req.session.userId;
    if (!userId) return res.status(401).json({ success: false, message: 'Not authenticated' });
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    
    const profile = { 
      resume_file: `/uploads/${req.file.filename}`, 
      resume_uploaded_at: new Date() 
    };
    
    await User.updateProfile(userId, profile);
    res.json({ success: true, file: profile.resume_file });
  } catch (e) { 
    console.error('Resume upload error:', e);
    res.status(500).json({ success: false, message: 'Upload failed' });
  }
}];

module.exports = exports;
