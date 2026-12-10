const { AppError } = require('../utils/appError');

const isAuthorizedForDataExport = (user) => {
  if (!user) return false;
  if (user.canAccessDataExport === false || user.dataExportAccess === false) return false;
  if (user.canAccessDataExport === true || user.dataExportAccess === true) return true;
  const role = String(user.role || '').trim().toLowerCase();
  if (role === 'admin' || role === 'super_admin') return true;
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes('data_export');
  }
  if (user.permissions && typeof user.permissions === 'object') {
    return Boolean(user.permissions.data_export);
  }
  return false;
};

const requireDataExportAuth = (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication is required.', 401));
  }

  if (!isAuthorizedForDataExport(req.user)) {
    return next(new AppError('Access denied: Centralized Data Export is restricted to authorized administrators.', 403));
  }

  next();
};

module.exports = {
  isAuthorizedForDataExport,
  requireDataExportAuth,
};
