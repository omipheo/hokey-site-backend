const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Sign-in logic
exports.signIn = (req, res) => {
    const { userId, password } = req.body;
    
    const query = `SELECT * FROM users WHERE user_name = '${userId}'`;
    db.query(query, async (err, results) => {
        if (err || results.length === 0) {
            return res.status(401).json({ message: 'Invalid user id or password' });
        }

        const user = results[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid user id or password' });
        }

        const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

        if (user['role'] !== 'super') {
            const log_query = 'INSERT INTO login_logs (user_id, login_datetime, ip_address) VALUES (?, NOW(), ?)';

            db.query(log_query, [user['user_id'], ip_address], async (error) => {
                if (error) {
                    console.error(error);
                }
            });
        }

        const token = jwt.sign({ id: user.user_id, role: user.role }, process.env.JWT_SECRET, {
            expiresIn: '30m',
        });

        res.json({ token });
    });
};
