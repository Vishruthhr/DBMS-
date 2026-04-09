// ============================================================
// Authentication Middleware
// Protects routes that require login
// ============================================================

// Middleware: require student login
function requireStudent(req, res, next) {
    if (req.session && req.session.student) {
        return next();
    }
    return res.status(401).json({ error: 'Unauthorized. Please log in as a student.' });
}

// Middleware: require admin login
function requireAdmin(req, res, next) {
    if (req.session && req.session.admin) {
        return next();
    }
    return res.status(401).json({ error: 'Unauthorized. Please log in as an admin.' });
}

module.exports = { requireStudent, requireAdmin };
