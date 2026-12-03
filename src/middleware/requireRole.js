'use strict';

// Debe ejecutarse después de authenticate, que establece req.user.
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: { code: 'AUTH_REQUIRED', message: 'Debes iniciar sesión.' } });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'No tienes permisos para realizar esta acción.' } });
    }
    return next();
  };
}

module.exports = requireRole;
