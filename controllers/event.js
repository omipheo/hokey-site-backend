const db = require('../config/db');
const clients = require('../config/clients');

exports.getEvents = async (req, res) => {
    const { gameId, team, type } = req.query;

    let query = `
        SELECT 
            e.event_id, e.game_id, e.event_type, 
            e.minute, e.second, e.event_period, e.goal_type,
            e.team_id, e.show_id, e.penalty,
            e.event_player, e.assist_player,
            p1.player_name AS event_player_name,
            p2.player_name AS assist_player_name,
            e.goal_x, e.goal_y, e.shot_x, e.shot_y,
            e.description, e.link, g.goalie_id, g.game_type,
            t.team_logo_url
        FROM 
            game_events e
        LEFT JOIN 
            players p1 ON e.event_player = p1.player_id
        LEFT JOIN 
            players p2 ON e.assist_player = p2.player_id
        LEFT JOIN
            games g ON g.game_id = e.game_id
        LEFT JOIN
            teams t ON t.team_id = e.team_id
    `;

    let filters = [];
    if (gameId) {
        filters.push(`e.game_id = ${gameId}`);
    }
    if (team) {
        filters.push(`e.team = '${team}'`);
    }
    if (type) {
        filters.push(`e.event_type = '${type}'`);
    }

    if (filters.length > 0) {
        query += ` WHERE ${filters.join(' AND ')}`;
    }

    query += ' ORDER BY e.minute ASC, e.second ASC'

    db.query(query, async (err, results) => {
        if (err) {
            console.error("Error getting game events: ", err);
            return res.status(500).send('Error getting game events: ' + err.message);
        }

        res.status(200).json(results);
    });
}

exports.addEvent = async (req, res) => {
    const { gameId, type, minutes, seconds, goalType, teamId, showId, period, player, assist, penalty, goalPos, shotPos, description, link } = req.body;

    if (!gameId || !type || !teamId || !showId) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = `
        INSERT INTO game_events 
        (game_id, event_type, minute, second, event_period, goal_type, team_id, show_id, event_player, assist_player, penalty, goal_x, goal_y, shot_x, shot_y, description, link)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(query, [gameId, type, minutes ? minutes : 0, seconds ? seconds : 0, period, goalType, teamId, showId, player, assist, penalty, goalPos.x, goalPos.y, shotPos.x, shotPos.y, description, link], async (err) => {
        if (err) {
            console.error("Error inserting game event: ", err);
            return res.status(500).send('Error inserting game event: ' + err.message);
        }

        res.status(201).json({ message: 'Game event added successfully' });

        const timestamp = new Date().toISOString();

        clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'event update', timestamp: timestamp })}\n\n`));
    });
}

exports.deleteEvent = async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ message: 'Event ID is required' });
    }

    const query = 'DELETE FROM game_events WHERE event_id = ?';

    db.query(query, [id], async (err) => {
        if (err) {
            console.error('Error deleting event:', err);
            res.status(500).json({ message: 'Error deleting event' });
        }

        res.status(201).json({ message: 'Team deleted successfully' });

        const timestamp = new Date().toISOString();

        clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'event update', timestamp: timestamp })}\n\n`));
    });
}

exports.updateEvent = async (req, res) => {
    const { eventId, gameId, type, minutes, seconds, goalType, teamId, showId, period, player, assist, penalty, goalPos, shotPos, description, link } = req.body;

    if (!eventId || !gameId) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = `
        UPDATE game_events
        SET game_id = ?, event_type = ?, minute = ?, second = ?, event_period = ?, goal_type = ?, team_id = ?, show_id = ?, event_player = ?, assist_player = ?, penalty = ?, goal_x = ?, goal_y = ?, shot_x = ?, shot_y = ?, description = ?, link = ?
        WHERE event_id = ?
    `;

    const values = [gameId, type, minutes, seconds, period, goalType, teamId, showId, player, assist, penalty, goalPos.x, goalPos.y, shotPos.x, shotPos.y, description, link, eventId];

    db.query(query, values, async (err) => {
        if (err) {
            console.log(err);
            return res.status(500).send('Error updating the event data: ' + err.message);
        }

        res.status(201).json({ message: 'Event data updated successfully' });

        const timestamp = new Date().toISOString();

        clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'event update', timestamp: timestamp })}\n\n`));
    });
}