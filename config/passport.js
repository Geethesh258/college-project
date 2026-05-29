const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User');

// Local Strategy (Email + Password)
passport.use('local', new LocalStrategy({
  usernameField: 'email',
  passwordField: 'password'
}, async (email, password, done) => {
  try {
    const user = await User.findByEmail(email);
    if (!user) {
      return done(null, false, { message: 'Invalid email or password' });
    }

    const isMatch = await User.comparePassword(password, user.password);
    if (!isMatch) {
      return done(null, false, { message: 'Invalid email or password' });
    }

    return done(null, user);
  } catch (error) {
    return done(error);
  }
}));

// Google OAuth Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use('google', new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback'
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      // Prefer finding by google_id first
      let user = await User.findByGoogleId(profile.id);
      if (user) return done(null, user);

      const email = profile.emails && profile.emails[0] && profile.emails[0].value;
      if (email) {
        user = await User.findByEmail(email);
        if (user) {
          // link google id to existing account
          await User.linkOAuth(user.id, { google_id: profile.id, provider: 'google', avatar: profile.photos?.[0]?.value || user.avatar });
          user.google_id = profile.id;
          user.provider = 'google';
          return done(null, user);
        }
      }

      // Create new user
      const created = await User.create({
        full_name: profile.displayName,
        name: profile.displayName,
        email: email || null,
        avatar: profile.photos[0]?.value || '',
        provider: 'google',
        google_id: profile.id
      });

      const newUser = await User.findById(created.id);
      return done(null, newUser);
    } catch (error) {
      return done(error);
    }
  }));
}

// GitHub OAuth Strategy
if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  passport.use('github', new GitHubStrategy({
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: process.env.GITHUB_CALLBACK_URL || '/auth/github/callback'
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      let user = await User.findByGithubId(profile.id);
      if (user) return done(null, user);

      const email = profile.emails && profile.emails[0] && profile.emails[0].value;
      if (email) {
        user = await User.findByEmail(email);
        if (user) {
          await User.linkOAuth(user.id, { github_id: profile.id, provider: 'github', avatar: profile.photos?.[0]?.value || user.avatar, github: profile.profileUrl });
          user.github_id = profile.id;
          user.provider = 'github';
          return done(null, user);
        }
      }

      const created = await User.create({
        full_name: profile.displayName || profile.username,
        name: profile.displayName || profile.username,
        email: email || `${profile.username}@github.local`,
        avatar: profile.photos[0]?.value || '',
        provider: 'github',
        github_id: profile.id,
        github: profile.profileUrl
      });

      const newUser = await User.findById(created.id);
      return done(null, newUser);
    } catch (error) {
      return done(error);
    }
  }));
}

// Serialize user
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error);
  }
});

module.exports = passport;
