const db = require('../config/db');
const passGen = require('../config/passgen');
const clients = require('../config/clients');

exports.getUsers = async (req, res) => {
    const { id } = req.query;

    let query = `
        SELECT
            user_id, avatar_url, first_name, last_name, position, user_name, password_hash, role
        FROM 
            users
    `;

    // Filters based on provided season, id, or name
    let filters = [];
    if (id) {
        filters.push(`user_id = ${id}`);
    }

    // Append filters to the query if any exist
    if (filters.length > 0) {
        query += ` WHERE ${filters.join(' AND ')}`;
    }

    db.query(query, async (err, results) => {
        if (err) {
            res.send({ success: false });
        } else {
            res.json({ success: true, data: results });
        }
    });
}

exports.updateUser = async (req, res) => {
    const { id, userId, firstName, lastName, position, password, hashPassword, avatarUrl } = req.body;

    if (!id || !userId || !firstName || !lastName || !position) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const newAvatarUrl = req.file ? `/avatars/${req.savedFilename}` : avatarUrl ? avatarUrl : '/avatars/blank.svg';

    const newHashPassword = await passGen(password);

    const newPassword = password !== '' ? newHashPassword : hashPassword;

    const query = `
        UPDATE users
        SET avatar_url = ?, first_name = ?, last_name = ?, position = ?, user_name = ?, password_hash = ?
        WHERE user_id = ?
    `;

    const values = [newAvatarUrl, firstName, lastName, position, userId, newPassword, id];

    db.query(query, values, async (err) => {
        if (err) {
            return res.status(500).send('Error updating the users data: ' + err.message);
        } else {
            res.status(201).json({ message: 'User data updated successfully' });

            const timestamp = new Date().toISOString();

            clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'user update', timestamp: timestamp })}\n\n`));
        }
    });
}

exports.deleteUser = async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ success: false, message: 'User ID is required' });
    }

    const query = 'DELETE FROM users WHERE user_id = ?';

    db.query(query, [id], async (err) => {
        if (err) {
            res.status(500).json({ success: false, message: 'Error deleting user' });
        } else {
            res.json({ success: true, message: 'User deleted successfully' });
        }
    });
}

exports.addUser = async (req, res) => {
    const { userId, password, firstName, lastName, position, role } = req.body;

    if (!userId || !password || !firstName || !lastName || !position || !role || !req.file) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const avatarUrl = `/avatars/${req.savedFilename}`;
    const hashPassword = await passGen(password);

    const query = 'INSERT INTO users (avatar_url, first_name, last_name, position, user_name, password_hash, role) VALUES (?, ?, ?, ?, ?, ?, ?)';

    db.query(query, [avatarUrl, firstName, lastName, position, userId, hashPassword, role], async (err) => {
        if (err) {
            res.status(500).json({ success: false, message: 'Error inserting user' });
        } else {
            res.status(201).json({ message: 'User inserted successfully' });
        }
    });
}

exports.getLogs = async (req, res) => {
    const query =`
        SELECT 
            ll.user_id, 
            ll.ip_address, 
            u.avatar_url, 
            u.first_name, 
            u.last_name,
            ll.login_datetime AS datetime
        FROM 
            login_logs ll
        JOIN 
            users u ON ll.user_id = u.user_id
        ORDER BY
            ll.login_datetime DESC;
    `;

    db.query(query, async (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).send('Error getting the login logs: ' + err.message);
        }

        res.json(results);
    });
}