const jwt = require('jsonwebtoken');
const User = require('../models/User');

const jwtSecret = process.env.JWT_SECRET || 'change_this_to_a_secure_secret';

function generateToken(user) {
    const payload = {
        id: user.id,
        email: user.email,
        role: user.role
    };
    const token = jwt.sign(payload, jwtSecret, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    return token;
}

// Express middleware to protect routes and attach user
async function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ success: false, error: 'No token provided' });
        }
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, jwtSecret);
        // Optionally load user from DB
        const user = await User.findOne({ id: decoded.id }).select('-password').lean();
        if (!user) return res.status(401).json({ success: false, error: 'Invalid token (user not found)' });
        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ success: false, error: 'Invalid or expired token' });
    }
}

module.exports = { generateToken, authMiddleware };
