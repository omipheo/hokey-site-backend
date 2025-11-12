const db = require('../config/db');
const homeTeamId = process.env.HOME_ID;

exports.getPlayers = async (req, res) => {
    const { season } = req.query;

    // Base SQL query for fetching player data
    const query = `
        WITH PlayerGoals AS (
            SELECT 
                event_player AS player_id,
                COUNT(*) AS goals_count
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type = 'goal'
                AND g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                event_player
        ),
        PlayerShots AS (
            SELECT 
                event_player AS player_id,
                COUNT(*) AS shots_count
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                (ge.event_type = 'goal' OR ge.event_type = 'shot')
                AND g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                event_player
        ),
        PlayerPowerPlayGoals AS (
            SELECT 
                event_player AS player_id,
                COUNT(*) AS power_play_goals_count
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type = 'goal'
                AND ge.goal_type = 'ppg'
                AND g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                event_player
        ),
        PlayerShortHandedGoals AS (
            SELECT 
                event_player AS player_id,
                COUNT(*) AS short_handed_goals_count
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type = 'goal'
                AND ge.goal_type = 'shg'
                AND g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                event_player
        ),
        PlayerPenaltyMinutes AS (
            SELECT 
                event_player AS player_id,
                SUM(penalty) AS penalty_minutes,
                COUNT(*) AS penalty_numbers
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type = 'penalty'
                AND g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                event_player
        ),
        PlayerAssists AS (
            SELECT 
                assist_player AS player_id,
                COUNT(*) AS assists_count
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type = 'goal'
                AND ge.event_player != ge.assist_player
                AND g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                assist_player
        ),
        PlayerGames AS (
            SELECT 
                p.player_id,
                COUNT(DISTINCT g.game_id) AS games_played
            FROM 
                players p
            JOIN 
                games g ON JSON_CONTAINS(g.players, CAST(p.player_id AS CHAR), '$')
            WHERE 
                g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                p.player_id
        ),
        GameResults AS (
            SELECT 
                g.game_id,
                SUM(CASE WHEN ge.team_id = g.home_team_id THEN 1 ELSE 0 END) AS home_score,
                SUM(CASE WHEN ge.team_id = g.visit_team_id THEN 1 ELSE 0 END) AS visit_score
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type = 'goal'
                AND g.game_stats = 'game over'
            GROUP BY 
                g.game_id
        ),
        PlayerPoints AS (
            SELECT 
                p.player_id,
                SUM(
                    CASE 
                        WHEN gr.home_score > gr.visit_score AND p.team_id = g.home_team_id THEN 2
                        WHEN gr.home_score < gr.visit_score AND p.team_id = g.visit_team_id THEN 2
                        WHEN gr.home_score = gr.visit_score THEN 1
                        ELSE 0
                    END
                ) AS points
            FROM 
                players p
            JOIN 
                games g ON JSON_CONTAINS(g.players, CAST(p.player_id AS CHAR), '$')
            JOIN 
                GameResults gr ON gr.game_id = g.game_id
            WHERE 
                g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                p.player_id
        ),
        PlayerStats AS (
            SELECT 
                ps.player_id,
                SUM(plus_minus) AS plus_minus,
                SUM(blocked_shots) AS blocked_shots
            FROM 
                player_stats ps
            JOIN
                games g ON JSON_CONTAINS(g.players, CAST(player_id AS CHAR), '$') AND g.game_id = ps.game_id
            WHERE 
                g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                ps.player_id
        )

        SELECT 
            p.player_id, p.player_name, p.position, p.jersey_number, 
            t.team_id, t.team_name, t.team_logo_url,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(pga.games_played, 0) ELSE 0 END AS games_played,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(pgo.goals_count, 0) ELSE 0 END AS goals_count,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(pls.shots_count, 0) ELSE 0 END AS shots_count,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(pppg.power_play_goals_count, 0) ELSE 0 END AS power_play_goals,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(pshg.short_handed_goals_count, 0) ELSE 0 END AS short_handed_goals,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(ppm.penalty_minutes, 0) ELSE 0 END AS penalty_minutes,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(ppm.penalty_numbers, 0) ELSE 0 END AS penalty_numbers,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(pa.assists_count, 0) ELSE 0 END AS assists_count,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(pp.points, 0) ELSE 0 END AS points,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(ps.plus_minus, 0) ELSE 0 END AS plus_minus,
            CASE WHEN t.team_id = ${homeTeamId} THEN COALESCE(ps.blocked_shots, 0) ELSE 0 END AS blocked_shots
        FROM 
            players p
        JOIN 
            teams t ON p.team_id = t.team_id
        LEFT JOIN 
            PlayerGames pga ON pga.player_id = p.player_id
        LEFT JOIN
            PlayerShots pls ON pls.player_id = p.player_id
        LEFT JOIN 
            PlayerGoals pgo ON pgo.player_id = p.player_id
        LEFT JOIN
            PlayerPowerPlayGoals pppg ON pppg.player_id = p.player_id
        LEFT JOIN
            PlayerShortHandedGoals pshg ON pshg.player_id = p.player_id
        LEFT JOIN
            PlayerPenaltyMinutes ppm ON ppm.player_id = p.player_id
        LEFT JOIN
            PlayerAssists pa ON pa.player_id = p.player_id
        LEFT JOIN
            PlayerPoints pp ON pp.player_id = p.player_id
        LEFT JOIN
            PlayerStats ps ON ps.player_id = p.player_id
    `;

    db.query(query, [season, season, season, season, season, season, season, season, season], async (err, results) => {
        if (err) {
            console.error("Error getting the players: ", err);
            return res.status(500).send('Error getting the players: ' + err.message);
        }

        res.status(200).json(results);
    });
}

exports.getPlayerList = async (req, res) => {
    const { teamId } = req.query;

    let query = `
        SELECT *
        FROM players
    `;

    let filters = [];
    if (teamId) {
        filters.push(`team_id = ${teamId}`);
    }

    // Append filters to the query if any exist
    if (filters.length > 0) {
        query += ` WHERE ${filters.join(' AND ')}`;
    }

    db.query(query, async (err, results) => {
        if (err) {
            console.error("Error getting the player list: ", err);
            return res.status(500).send('Error getting the player list: ' + err.message);
        }

        res.status(200).json(results);
    });
}

exports.getDetails = async (req, res) => {
    const { playerId, season } = req.query;

    if (!playerId) {
        return res.status(400).json({ success: false, message: 'Player Id is required' });
    }

    const query = `
        WITH GameResults AS (
            SELECT 
                g.game_id,
                SUM(CASE WHEN ge.team_id = g.home_team_id THEN 1 ELSE 0 END) AS home_score,
                SUM(CASE WHEN ge.team_id = g.visit_team_id THEN 1 ELSE 0 END) AS visit_score
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type = 'goal'
            GROUP BY 
                g.game_id
        ),
        PlayerGoals AS (
            SELECT 
                ge.game_id,
                ge.event_player AS player_id,
                COUNT(*) AS goals_count
            FROM 
                game_events ge
            WHERE 
                ge.event_type = 'goal'
            GROUP BY 
                ge.game_id, ge.event_player
        ),
        PlayerShots AS (
            SELECT 
                ge.game_id,
                ge.event_player AS player_id,
                COUNT(*) AS shots_count
            FROM 
                game_events ge
            WHERE 
                ge.event_type = 'goal' 
                OR ge.event_type = 'shot'
            GROUP BY 
                ge.game_id, ge.event_player
        ),
        PlayerPowerPlayGoals AS (
            SELECT 
                ge.game_id,
                ge.event_player AS player_id,
                COUNT(*) AS power_play_goals_count
            FROM 
                game_events ge
            WHERE 
                ge.event_type = 'goal'
                AND ge.goal_type = 'ppg'
            GROUP BY 
                ge.game_id, ge.event_player
        ),
        PlayerShortHandedGoals AS (
            SELECT 
                ge.game_id,
                ge.event_player AS player_id,
                COUNT(*) AS short_handed_goals_count
            FROM 
                game_events ge
            WHERE 
                ge.event_type = 'goal'
                AND ge.goal_type = 'shg'
            GROUP BY 
                ge.game_id, ge.event_player
        ),
        PlayerAssists AS (
            SELECT 
                ge.game_id,
                ge.assist_player AS player_id,
                COUNT(*) AS assists_count
            FROM 
                game_events ge
            WHERE 
                ge.event_type = 'goal'
                AND ge.event_player != ge.assist_player
            GROUP BY 
                ge.game_id, ge.assist_player
        ),
        PlayerPenaltyMinutes AS (
            SELECT 
                ge.game_id,
                event_player AS player_id,
                SUM(penalty) AS penalty_minutes,
                COUNT(*) AS penalty_numbers
            FROM 
                game_events ge
            WHERE 
                ge.event_type = 'penalty'
            GROUP BY 
                ge.game_id, ge.event_player
        ),
        PlayerStats AS (
            SELECT 
                ps.stats_id,
                ps.game_id,
                ps.player_id,
                SUM(ps.plus_minus) AS plus_minus,
                SUM(ps.blocked_shots) AS blocked_shots
            FROM 
                player_stats ps
            GROUP BY 
                ps.game_id, ps.player_id
        )

        SELECT 
            ps.stats_id,
            DATE_FORMAT(g.game_date, '%Y-%m-%d') AS game_date,
            CASE 
                WHEN p.team_id = g.home_team_id THEN g.visit_team_id
                ELSE g.home_team_id
            END AS opponent_team_id,
            t.team_name AS opponent_team_name,
            t.team_logo_url AS opponent_team_logo,
            CASE 
                WHEN (p.team_id = g.home_team_id AND COALESCE(gr.home_score, 0) > COALESCE(gr.visit_score, 0)) OR 
                    (p.team_id = g.visit_team_id AND COALESCE(gr.visit_score, 0) > COALESCE(gr.home_score, 0)) THEN 'win'
                WHEN COALESCE(gr.home_score, 0) = COALESCE(gr.visit_score, 0) THEN 'tie'
                ELSE 'loss'
            END AS game_result,
            CASE 
                WHEN (p.team_id = g.home_team_id AND COALESCE(gr.home_score, 0) > COALESCE(gr.visit_score, 0)) OR 
                    (p.team_id = g.visit_team_id AND COALESCE(gr.visit_score, 0) > COALESCE(gr.home_score, 0)) THEN 2
                WHEN COALESCE(gr.home_score, 0) = COALESCE(gr.visit_score, 0) THEN 1
                ELSE 0
            END AS points,
            CASE 
                WHEN p.team_id = g.home_team_id THEN COALESCE(gr.home_score, 0)
                ELSE COALESCE(gr.visit_score, 0)
            END AS home_score,
            CASE 
                WHEN p.team_id = g.home_team_id THEN COALESCE(gr.visit_score, 0)
                ELSE COALESCE(gr.home_score, 0)
            END AS visit_score,
            COALESCE(pg.goals_count, 0) AS goals,
            COALESCE(pa.assists_count, 0) AS assists,
            COALESCE(ps.plus_minus, 0) AS plus_minus,
            COALESCE(ps.blocked_shots, 0) AS blocked_shots,
            COALESCE(pls.shots_count, 0) AS shots_on_goal,
            COALESCE(ppg.power_play_goals_count, 0) AS power_play_goal,
            COALESCE(pshg.short_handed_goals_count, 0) AS short_handed_goal,
            COALESCE(ppm.penalty_minutes, 0) AS penalty_minutes
        FROM
            games g
        JOIN
            players p ON JSON_CONTAINS(g.players, CAST(p.player_id AS CHAR), '$')
        LEFT JOIN
            teams t ON t.team_id = CASE 
                WHEN p.team_id = g.home_team_id THEN g.visit_team_id
                ELSE g.home_team_id
            END
        LEFT JOIN
            GameResults gr ON gr.game_id = g.game_id
        LEFT JOIN
            PlayerGoals pg ON pg.game_id = g.game_id AND pg.player_id = p.player_id
        LEFT JOIN
            PlayerAssists pa ON pa.game_id = g.game_id AND pa.player_id = p.player_id
        LEFT JOIN
            PlayerStats ps ON ps.game_id = g.game_id AND ps.player_id = p.player_id
        LEFT JOIN
            PlayerShots pls ON pls.game_id = g.game_id AND pls.player_id = p.player_id
        LEFT JOIN
            PlayerPowerPlayGoals ppg ON ppg.game_id = g.game_id AND ppg.player_id = p.player_id
        LEFT JOIN
            PlayerShortHandedGoals pshg ON pshg.game_id = g.game_id AND pshg.player_id = p.player_id
        LEFT JOIN
            PlayerPenaltyMinutes ppm ON ppm.game_id = g.game_id AND ppm.player_id = p.player_id
        WHERE
            g.game_season = IFNULL(?, g.game_season)
            AND p.player_id = ?
            AND g.game_stats = 'game over'
        GROUP BY
            p.player_id, g.game_id
        ORDER BY
            g.game_date DESC
    `;

    db.query(query, [season, playerId], async (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ success: false, message: 'Error getting player details' });
        }

        return res.json(results);
    });
}

exports.deletePlayer = async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ success: false, message: 'Player ID is required' });
    }

    const query = 'DELETE FROM players WHERE player_id = ?';

    db.query(query, [id], async (err) => {
        if (err) {
            console.error('Error deleting player:', err);
            res.status(500).json({ success: false, message: 'Error deleting player' });
        } else {
            res.json({ success: true, message: 'Player deleted successfully' });
        }
    });
};

exports.addPlayer = async (req, res) => {
    const { name, team, position, jerseyNumber } = req.body;

    if (!name || !team || !position || !jerseyNumber) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = 'INSERT INTO players (player_name, team_id, position, jersey_number ) VALUES (?, ?, ?, ?)';

    db.query(query, [name, team, position, jerseyNumber], async (err) => {
        if (err) {
            res.status(500).json({ success: false, message: 'Error inserting player' });
        }

        res.status(201).json({ message: 'Player added successfully' });
    });
}

exports.updatePlayer = async (req, res) => {
    const { playerId, name, team, position, jerseyNumber } = req.body;

    if (!name || !team || !position || !jerseyNumber || !playerId) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = `
        UPDATE players
        SET player_name = ?, team_id = ?, position = ?, jersey_number = ?
        WHERE player_id = ?
    `;

    const values = [name, team, position, jerseyNumber, playerId];

    db.query(query, values, async (err) => {
        if (err) {
            return res.status(500).send('Error updating the Player data: ' + err.message);
        }
        res.status(201).json({ message: 'Player data updated successfully' });
    });
}

exports.updatePlayerStats = async (req, res) => {
    const { statsId, plusMinus, blockedShots } = req.body;

    if (!statsId) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = `
        UPDATE player_stats
        SET plus_minus = ?, blocked_shots = ?
        WHERE stats_id = ?
    `;

    db.query(query, [plusMinus, blockedShots, statsId], async (err) => {
        if (err) {
            return res.status(500).send('Error updating the Player Stats data: ' + err.message);
        }
        res.status(201).json({ message: 'Player Stats data updated successfully' });
    });
}