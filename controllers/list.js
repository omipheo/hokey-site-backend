const db = require('../config/db');

exports.getLists = async (req, res) => {
    const { userId } = req.query;

    if (!userId) {
        return res.status(400).json({ error: 'User Id is required' });
    }

    const query = `
        SELECT 
            el.list_id, 
            el.list_name, 
            COUNT(e.event_id) AS event_count
        FROM 
            event_lists el
        LEFT JOIN 
            events e ON el.list_id = e.list_id
        WHERE 
            el.user_id = ?
        GROUP BY 
            el.list_id;
    `;

    db.query(query, [userId], async (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).send('Error getting the lists: ' + err.message);
        } else {
            res.json(results);
        }
    });
}

exports.addList = async (req, res) => {
    const { userId, name } = req.body;

    if (!userId || !name) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = 'INSERT INTO event_lists (user_id, list_name) VALUES (?, ?)';

    db.query(query, [userId, name], async (err) => {
        if (err) {
            res.status(500).json({ success: false, message: 'Error inserting list' });
        }

        res.status(201).json({ message: 'List added successfully' });
    });
}

exports.updateList = async (req, res) => {
    const { listId, name } = req.body;

    if (!listId || !name) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = `
        UPDATE event_lists
        SET list_name = ?
        WHERE list_id = ?
    `;

    db.query(query, [name, listId], async (err) => {
        if (err) {
            return res.status(500).send('Error updating the list data: ' + err.message);
        }

        res.status(201).json({ message: 'Lists data updated successfully' });
    });
}

exports.deleteList = async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ message: 'List Id is required' });
    }

    const query = 'DELETE FROM event_lists WHERE list_id = ?';

    db.query(query, [id], async (err) => {
        if (err) {
            console.error('Error deleting list:', err);
            return res.status(500).json({ message: 'Error deleting list' });
        }

        res.status(201).json({ message: 'Lists deleted successfully' });
    });
}

exports.getEvents = async (req, res) => {
    const { listId } = req.query;

    if (!listId) {
        return res.status(400).json({ message: 'List Id is required' });
    }

    const query = `
        SELECT
            *
        FROM
            events
        WHERE
            list_id = ?
    `;

    db.query(query, [listId], async (err, results) => {
        if (err) {
            console.error('Error getting events:', err);
            return res.status(500).json({ message: 'Error getting events' });
        }

        res.json(results);
    });
}

exports.addEvent = async (req, res) => {
    const { listId, name, description, link } = req.body;

    if (!listId || !name || !description || !link) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = 'INSERT INTO events (list_id, event_name, event_description, event_link) VALUES (?, ?, ?, ?)';

    db.query(query, [listId, name, description, link], async (err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ message: 'Error inserting event' });
        }

        res.status(201).json({ message: 'Event added successfully' });
    });
}

exports.updateEvent = async (req, res) => {
    const { eventId, name, description, link } = req.body;

    if (!eventId || !name || !description || !link) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = `
        UPDATE events
        SET event_name = ?, event_description = ?, event_link = ?
        WHERE event_id = ?
    `;

    db.query(query, [name, description, link, eventId], async (err) => {
        if (err) {
            return res.status(500).send('Error updating the event data: ' + err.message);
        }

        res.status(201).json({ message: 'Event data updated successfully' });
    });
}

exports.deleteEvent = async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ message: 'Event Id is required' });
    }

    const query = 'DELETE FROM events WHERE event_id = ?';

    db.query(query, [id], async (err) => {
        if (err) {
            console.error('Error deleting event:', err);
            return res.status(500).json({ message: 'Error deleting event' });
        }

        res.status(201).json({ message: 'Event deleted successfully' });
    });
}