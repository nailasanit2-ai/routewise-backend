const jwt = require('jsonwebtoken');

// Checks that the request carries a valid login token
function auth(req, res, next) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ error: "Please log in first" });
    }

    try {
        req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
        next();
    } catch (error) {
        return res.status(401).json({ error: "Invalid or expired token" });
    }
}

// Must run AFTER auth. Blocks anyone who is not an admin
function isAdmin(req, res, next) {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: "Admins only" });
    }
    next();
}

module.exports = { auth, isAdmin };