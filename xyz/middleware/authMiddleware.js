exports.ensureAuthenticated = (req, res, next) => {
  if (req.session && req.session.userId) return next();
  req.flash('errors', ['Please log in to continue']);
  return res.redirect('/auth/login');
};

exports.ensureGuest = (req, res, next) => {
  if (req.session && req.session.userId) return res.redirect('/dashboard');
  return next();
};
