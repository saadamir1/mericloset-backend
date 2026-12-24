function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.auth?.role;
    if (!role || !roles.includes(role)) {
      return res.status(403).json({ message: 'You do not have access to this action.' });
    }
    next();
  };
}

module.exports = { requireRole };
