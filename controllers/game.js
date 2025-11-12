const db = require('../config/db');
const clients = require('../config/clients');

const getSeason = (dateString) => {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = date.getMonth();

    if (month >= 9) {
        return `${year}-${year + 1}`;
    } else {
        return `${year - 1}-${year}`;
    }
}

exports.getGames = async (req, res) => {
    const { season, over } = req.query;

    let query = `
        SELECT 
            g.game_id,
            g.game_type as type,
            CASE 
                WHEN g.game_type = 'regular' THEN 'Regular'
                WHEN g.game_type = 'tournament' THEN 'Tournament'
                WHEN g.game_type = 'exhibition' THEN 'Exhibition'
                WHEN g.game_type = 'playoff' THEN 'Playoff'
                ELSE g.game_type
            END AS game_type,
            DATE_FORMAT(g.game_date, '%Y-%m-%d') AS game_date,
            DATE_FORMAT(g.game_time, '%H:%i') AS game_time,
            g.game_stats,
            g.game_place,
            g.game_duration,
            home_team.team_id AS home_team_id,
            home_team.team_name AS home_team_name,
            home_team.team_logo_url AS home_team_logo,
            visit_team.team_id AS visit_team_id,
            visit_team.team_name AS visit_team_name,
            visit_team.team_logo_url AS visit_team_logo,
            COALESCE(SUM(CASE WHEN ge.event_type = 'goal' AND ge.team_id = g.home_team_id THEN 1 END), 0) AS home_team_goals,
            COALESCE(SUM(CASE WHEN ge.event_type = 'goal' AND ge.team_id = g.visit_team_id THEN 1 END), 0) AS visit_team_goals,
            COALESCE(SUM(CASE WHEN (ge.event_type = 'shot' OR ge.event_type = 'goal') AND ge.team_id = g.home_team_id THEN 1 END), 0) AS home_team_shots,
            COALESCE(SUM(CASE WHEN (ge.event_type = 'shot' OR ge.event_type = 'goal') AND ge.team_id = g.visit_team_id THEN 1 END), 0) AS visit_team_shots,
            COALESCE(SUM(CASE WHEN ge.event_type = 'faceoff' AND ge.team_id = g.home_team_id THEN 1 END), 0) AS home_team_faceoffs,
            COALESCE(SUM(CASE WHEN ge.event_type = 'faceoff' AND ge.team_id = g.visit_team_id THEN 1 END), 0) AS visit_team_faceoffs,
            r.rink_id,
            r.rink_name,
            goalie.goalie_name,
            goalie.goalie_id,
            goalie.jersey_number,
            g.dashboard,
            g.players
        FROM
            games g
        LEFT JOIN 
            teams home_team ON g.home_team_id = home_team.team_id
        LEFT JOIN 
            teams visit_team ON g.visit_team_id = visit_team.team_id
        LEFT JOIN 
            rinks r ON g.rink_id = r.rink_id
        LEFT JOIN 
            goalies goalie ON g.goalie_id = goalie.goalie_id
        LEFT JOIN 
            game_events ge ON g.game_id = ge.game_id
    `;

    let filters = [];

    if (season) {
        filters.push(`g.game_season = '${season}'`);
    }

    if (over) {
        filters.push(`g.game_stats = 'game over'`);
    }

    if (filters.length > 0) {
        query += ` WHERE ${filters.join(' AND ')}`;
    }

    query += `
        GROUP BY g.game_id
        ORDER BY g.game_date DESC, g.game_time DESC
    `;

    db.query(query, async (err, results) => {
        if (err) {
            console.error("Error getting games: ", err);
            return res.status(500).send('Error getting games: ' + err.message);
        }

        res.status(200).json(results);
    });
}

exports.getCurrentGame = async (req, res) => {
    const query = `
        SELECT 
            g.game_id,
            g.game_type,
            DATE_FORMAT(g.game_date, '%Y-%m-%d') AS game_date,
            DATE_FORMAT(g.game_time, '%H:%i') AS game_time,
            g.game_place,
            home_team.team_id AS home_team_id,
            home_team.team_name AS home_team_name,
            home_team.team_logo_url AS home_team_logo,
            visit_team.team_id AS visit_team_id,
            visit_team.team_name AS visit_team_name,
            visit_team.team_logo_url AS visit_team_logo,
            COALESCE(SUM(CASE WHEN ge.event_type = 'goal' AND ge.team_id = g.home_team_id THEN 1 END), 0) AS home_team_goals,
            COALESCE(SUM(CASE WHEN ge.event_type = 'goal' AND ge.team_id = g.visit_team_id THEN 1 END), 0) AS visit_team_goals,
            COALESCE(SUM(CASE WHEN (ge.event_type = 'shot' OR ge.event_type = 'goal') AND ge.team_id = g.home_team_id THEN 1 END), 0) AS home_team_shots,
            COALESCE(SUM(CASE WHEN (ge.event_type = 'shot' OR ge.event_type = 'goal') AND ge.team_id = g.visit_team_id THEN 1 END), 0) AS visit_team_shots,
            COALESCE(SUM(CASE WHEN ge.event_type = 'faceoff' AND ge.team_id = g.home_team_id THEN 1 END), 0) AS home_team_faceoff,
            COALESCE(SUM(CASE WHEN ge.event_type = 'faceoff' AND ge.team_id = g.visit_team_id THEN 1 END), 0) AS visit_team_faceoff,
            g.period AS game_period,
            g.game_stats AS game_stats,
            r.rink_name,
            g.goalie_id,
            goalie.goalie_name,
            goalie.jersey_number,
            gs.failure,
            gs.dump_lose,
            gs.pass_out,
            gs.carry_out,
            gs.dump_recover,
            gs.carry_in,
            gs.dump_in,
            gs.pass_in,
            gs.single_touch,
            gs.multi_touch
        FROM 
            games g
        LEFT JOIN 
            teams home_team ON g.home_team_id = home_team.team_id
        LEFT JOIN 
            teams visit_team ON g.visit_team_id = visit_team.team_id
        LEFT JOIN 
            rinks r ON g.rink_id = r.rink_id
        LEFT JOIN 
            goalies goalie ON g.goalie_id = goalie.goalie_id
        LEFT JOIN 
            game_stats gs ON g.game_id = gs.game_id
        LEFT JOIN 
            game_events ge ON g.game_id = ge.game_id
        WHERE 
            g.dashboard = 1
        GROUP BY 
            g.game_id
        LIMIT 1;
    `;

    db.query(query, async (err, results) => {
        if (err) {
            console.error("Error getting the current game: ", err);
            return res.status(500).send('Error getting the current game: ' + err.message);
        }

        res.status(200).json(results);
    });
}

exports.deleteGame = async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ success: false, message: 'Game ID is required' });
    }

    const query = 'DELETE FROM games WHERE game_id = ?';

    db.query(query, [id], async (err) => {
        if (err) {
            console.error('Error deleting game:', err);
            res.status(500).json({ success: false, message: 'Error deleting game' });
        } else {
            res.json({ success: true, message: 'Game deleted successfully' });
        }
    });
};

exports.addGame = async (req, res) => {
    const { type, date, time, homeTeam, visitTeam, place, location, goalie, players } = req.body;

    if (!type || !date || !time || !homeTeam || !visitTeam || !place || !location || !goalie) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const gameDate = new Date(date).toISOString().slice(0, 10);
    const gameTime = new Date(time).toISOString().slice(11, 19);

    const season = getSeason(date);

    const query = 'INSERT INTO games (game_type, game_date, game_time, game_season, game_place, home_team_id, visit_team_id, rink_id, goalie_id, players) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(?))';

    db.query(query, [type, gameDate, gameTime, season, place, homeTeam, visitTeam, location, goalie, players], async (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ message: 'Error inserting game' });
        }

        const insertedGameId = result.insertId;

        const newQuery = 'INSERT INTO game_stats (game_id) VALUES (?)';

        db.query(newQuery, [insertedGameId], async (err1) => {
            if (err1) {
                console.error(err1);
                return res.status(500).json({ message: 'Error in game stats' });
            }

            const playerStatsQuery = 'INSERT INTO player_stats (player_id, game_id) VALUES (?, ?)';

            players.forEach((playerId) => {
                db.query(playerStatsQuery, [playerId, insertedGameId], (err2) => {
                    if (err2) {
                        console.error(`Error inserting stats for player ${playerId}:`, err2);
                        // Optionally, you might handle errors here, such as rolling back the transaction if needed
                    }
                });
            });

            res.status(201).json({ message: 'Game added successfully' });

            const timestamp = new Date().toISOString();
            clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'game update', timestamp: timestamp })}\n\n`));
        });
    });
}

exports.getGameDetails = async (req, res) => {
    const { gameId } = req.query;

    const query = `
        SELECT 
            g.game_place,
            COALESCE(SUM(CASE WHEN ge.event_type = 'faceoff' AND ge.team_id = g.home_team_id THEN 1 END), 0) AS home_team_faceoff,
            COALESCE(SUM(CASE WHEN ge.event_type = 'faceoff' AND ge.team_id = g.visit_team_id THEN 1 END), 0) AS visit_team_faceoff,
            gs.failure,
            gs.dump_lose,
            gs.pass_out,
            gs.carry_out,
            gs.dump_recover,
            gs.carry_in,
            gs.dump_in,
            gs.pass_in,
            gs.single_touch,
            gs.multi_touch
        FROM 
            games g
        LEFT JOIN 
            game_stats gs ON g.game_id = gs.game_id
        LEFT JOIN 
            game_events ge ON g.game_id = ge.game_id
        WHERE
            g.game_id = ?
    `;

    db.query(query, [gameId], async (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).send('Error getting the game details: ' + err.message);
        } else {
            res.status(200).json(results);
        }
    });
}

exports.updateCurrentStatus = async (req, res) => {
    const { gameId, status, period } = req.body;

    if (!status || !period || !gameId) {
        return res.status(400).send('Missing required fields: status, period, or gameId');
    }

    const query = `
        UPDATE games
        SET game_stats = ?, period = ?
        WHERE game_id = ?
    `;

    db.query(query, [status, period, gameId], async (err) => {
        if (err) {
            console.error(err);
            return res.status(500).send('Error updating the game: ' + err.message);
        }

        res.status(201).json({ message: 'Game updated successfully' });

        const timestamp = new Date().toISOString();

        clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'game update', timestamp: timestamp })}\n\n`));
    });
}

exports.updateDetails = async (req, res) => {
    const { gameId, failure, dumpLose, passOut, carryOut, dumpRecover, carryIn, dumpIn, passIn, singleTouch, multiTouch, update } = req.body;

    if (!gameId) {
        return res.status(400).send('Missing required fields: gameId');
    }

    const query = `
        UPDATE game_stats
        SET failure = ?, dump_lose = ?, pass_out = ?, carry_out = ?, dump_recover = ?, carry_in = ?, dump_in = ?, pass_in = ?, single_touch = ?, multi_touch = ?
        WHERE game_id = ?
    `;

    const values = [failure, dumpLose, passOut, carryOut, dumpRecover, carryIn, dumpIn, passIn, singleTouch, multiTouch, gameId];

    db.query(query, values, async (err) => {
        if (err) {
            console.error(err);
            return res.status(500).send('Error updating the game stats: ' + err.message);
        }

        res.status(201).json({ message: 'Game stats updated successfully' });

        if (update) {
            const timestamp = new Date().toISOString();

            clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'game stats update', timestamp: timestamp })}\n\n`));
        }
    });
}

exports.updateGame = async (req, res) => {
    const { gameId, date, time, duration, type, homeTeam, visitTeam, place, location, goalie, players } = req.body;

    if (!gameId || !homeTeam || !visitTeam) {
        return res.status(400).send('All fields are required');
    }

    const query = `
        UPDATE games
        SET game_date = ?, game_time = ?, game_duration = ?, game_type = ?, home_team_id = ?, visit_team_id = ?, game_place = ?, rink_id = ?, goalie_id = ?, players = ?
        WHERE game_id = ?
    `;

    const values = [date, time, duration, type, homeTeam, visitTeam, place, location, goalie, JSON.stringify(players), gameId];

    db.query(query, values, async (err) => {
        if (err) {
            console.error(err);
            return res.status(500).send('Error updating the game details: ' + err.message);
        }

        res.status(201).json({ message: 'Game details updated successfully' });

        const timestamp = new Date().toISOString();

        clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'game stats update', timestamp: timestamp })}\n\n`));
    });
}

exports.setDashboardGame = async (req, res) => {
    const { id, flg } = req.body;

    if (!id) {
        return res.status(400).send('Missing required id field');
    }

    const isDashboardActive = flg ? 1 : 0;

    const query = `
        UPDATE games
        SET dashboard = CASE 
            WHEN game_id = ? THEN ? 
            ELSE 0 
        END
    `;

    db.query(query, [id, isDashboardActive], async (err) => {
        if (err) {
            return res.status(500).send('Error updating the dashboard game: ' + err.message);
        } else {
            res.status(201).json({ message: 'The dashboard game has been successfully set up.' });

            const timestamp = new Date().toISOString();

            clients.forEach(client => client.res.write(`data: ${JSON.stringify({ type: 'game update', timestamp: timestamp })}\n\n`));
        }
    });
}