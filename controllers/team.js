const db = require('../config/db');
const homeTeamId = process.env.HOME_ID;

exports.getTeams = async (req, res) => {
    const { season } = req.query;

    // Base SQL query for fetching player data
    const query = `
        WITH GameResults AS (
            SELECT 
                g.game_id,
                g.home_team_id,
                g.visit_team_id,
                SUM(CASE WHEN ge.team_id = g.home_team_id AND ge.event_type = 'goal' THEN 1 ELSE 0 END) AS home_goals,
                SUM(CASE WHEN ge.team_id = g.visit_team_id AND ge.event_type = 'goal' THEN 1 ELSE 0 END) AS visit_goals,
                SUM(CASE WHEN ge.team_id != g.home_team_id AND ge.event_type = 'penalty' THEN 1 ELSE 0 END) AS home_power_plays,
                SUM(CASE WHEN ge.team_id != g.visit_team_id AND ge.event_type = 'penalty' THEN 1 ELSE 0 END) AS visit_power_plays,
                SUM(CASE WHEN ge.team_id = g.home_team_id AND ge.goal_type = 'ppg' THEN 1 ELSE 0 END) AS home_power_play_goals,
                SUM(CASE WHEN ge.team_id = g.visit_team_id AND ge.goal_type = 'ppg' THEN 1 ELSE 0 END) AS visit_power_play_goals,
                SUM(CASE WHEN ge.team_id = g.home_team_id AND ge.event_type = 'penalty' THEN 1 ELSE 0 END) AS home_penalties,
                SUM(CASE WHEN ge.team_id = g.visit_team_id AND ge.event_type = 'penalty' THEN 1 ELSE 0 END) AS visit_penalties,
                SUM(CASE WHEN ge.team_id = g.home_team_id AND ge.event_type = 'penalty' THEN ge.penalty ELSE 0 END) AS home_penalty_minutes,
                SUM(CASE WHEN ge.team_id = g.visit_team_id AND ge.event_type = 'penalty' THEN ge.penalty ELSE 0 END) AS visit_penalty_minutes,
                SUM(CASE WHEN ge.team_id = g.home_team_id AND ge.event_type = 'faceoff' THEN 1 ELSE 0 END) AS home_faceoff_wins,
                SUM(CASE WHEN ge.team_id = g.visit_team_id AND ge.event_type = 'faceoff' THEN 1 ELSE 0 END) AS visit_faceoff_wins
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type IN ('goal', 'penalty', 'faceoff')
                AND g.game_season = IFNULL(?, g.game_season)
            GROUP BY 
                g.game_id
        ),
        TeamStats AS (
            SELECT 
                t.team_id,
                COUNT(g.game_id) AS games_played,
                SUM(
                    CASE 
                        WHEN t.team_id = gr.home_team_id AND gr.home_goals > gr.visit_goals THEN 1
                        WHEN t.team_id = gr.visit_team_id AND gr.visit_goals > gr.home_goals THEN 1
                        ELSE 0
                    END
                ) AS wins,
                SUM(
                    CASE 
                        WHEN t.team_id = gr.home_team_id AND gr.home_goals < gr.visit_goals THEN 1
                        WHEN t.team_id = gr.visit_team_id AND gr.visit_goals < gr.home_goals THEN 1
                        ELSE 0
                    END
                ) AS losses,
                SUM(
                    CASE 
                        WHEN gr.home_goals = gr.visit_goals THEN 1
                        ELSE 0
                    END
                ) AS ties,
                SUM(
                    CASE 
                        WHEN t.team_id = gr.home_team_id AND gr.home_goals > gr.visit_goals THEN 2
                        WHEN t.team_id = gr.visit_team_id AND gr.visit_goals > gr.home_goals THEN 2
                        WHEN gr.home_goals = gr.visit_goals THEN 1
                        ELSE 0
                    END
                ) AS points,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN gr.home_goals WHEN t.team_id = gr.visit_team_id THEN gr.visit_goals ELSE 0 END) AS goals,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN gr.visit_goals WHEN t.team_id = gr.visit_team_id THEN gr.home_goals ELSE 0 END) AS goals_against,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN gr.home_power_plays WHEN t.team_id = gr.visit_team_id THEN gr.visit_power_plays ELSE 0 END) AS power_plays,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN gr.home_power_play_goals WHEN t.team_id = gr.visit_team_id THEN gr.visit_power_play_goals ELSE 0 END) AS power_play_goals,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN gr.home_penalties WHEN t.team_id = gr.visit_team_id THEN gr.visit_penalties ELSE 0 END) AS penalties,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN gr.home_penalty_minutes WHEN t.team_id = gr.visit_team_id THEN gr.visit_penalty_minutes ELSE 0 END) AS penalty_minutes,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN gr.visit_power_play_goals WHEN t.team_id = gr.visit_team_id THEN gr.home_power_play_goals ELSE 0 END) AS power_play_goals_against,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN gr.home_faceoff_wins WHEN t.team_id = gr.visit_team_id THEN gr.visit_faceoff_wins ELSE 0 END) AS faceoff_wins,
                SUM(CASE WHEN t.team_id = gr.home_team_id THEN (gr.home_faceoff_wins + gr.visit_faceoff_wins) WHEN t.team_id = gr.visit_team_id THEN (gr.home_faceoff_wins + gr.visit_faceoff_wins) ELSE 0 END) AS total_faceoffs
            FROM 
                teams t
            LEFT JOIN 
                games g ON t.team_id = g.home_team_id OR t.team_id = g.visit_team_id
            LEFT JOIN 
                GameResults gr ON gr.game_id = g.game_id
            WHERE 
                g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                t.team_id
        )

        SELECT 
            t.team_id, t.team_name, t.team_logo_url, t.team_location,
            COALESCE(ts.games_played, 0) AS games_played,
            COALESCE(ts.wins, 0) AS wins,
            COALESCE(ts.losses, 0) AS losses,
            COALESCE(ts.ties, 0) AS ties,
            COALESCE(ts.points, 0) AS points,
            COALESCE(ts.goals, 0) AS goals,
            COALESCE(ts.goals_against, 0) AS goals_against,
            COALESCE(ts.goals - ts.goals_against, 0) AS goal_difference,
            COALESCE(ts.power_plays, 0) AS power_plays,
            COALESCE(ts.power_play_goals, 0) AS power_play_goals,
            CASE
                WHEN COALESCE(ts.power_plays, 0) = 0 THEN 0
                ELSE COALESCE(ts.power_play_goals, 0) / COALESCE(ts.power_plays, 0) * 100
            END AS ppg_percentage,
            COALESCE(ts.penalties, 0) AS penalties,
            COALESCE(ts.penalty_minutes, 0) AS penalty_minutes,
            CASE
                WHEN COALESCE(ts.penalties, 0) = 0 THEN 0
                ELSE (COALESCE(ts.penalties, 0) - COALESCE(ts.power_play_goals_against, 0)) / COALESCE(ts.penalties, 0) * 100
            END AS pk_percentage,
            COALESCE(ts.power_play_goals_against, 0) AS power_play_goals_against,
            CASE 
                WHEN COALESCE(ts.total_faceoffs, 0) = 0 THEN 0
                ELSE (COALESCE(ts.faceoff_wins, 0) / COALESCE(ts.total_faceoffs, 0)) * 100
            END AS faceoff_win_percentage,
            CASE 
                WHEN COALESCE(ts.games_played, 0) = 0 THEN 0
                ELSE (COALESCE(ts.wins, 0) / COALESCE(ts.games_played, 0)) * 100
            END AS win_percentage
        FROM 
            teams t
        LEFT JOIN 
            TeamStats ts ON ts.team_id = t.team_id
    `;

    db.query(query, [season, season], async (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send('Error getting the teams: ' + err.message);
        }

        res.json(results);
    });
}

exports.getTeamList = async (req, res) => {

    const query = `
        SELECT *
        FROM teams
    `;

    db.query(query, async (err, results) => {
        if (err) {
            console.error("Error getting the team list: ", err);
            return res.status(500).send('Error getting the team list: ' + err.message);
        }

        res.status(200).json(results);
    });
}

exports.getDetails = async (req, res) => {
    const { teamId, season } = req.query;

    if (!teamId) {
        return res.status(400).json({ success: false, message: 'Team Id is required' });
    }

    const query = `
        SELECT 
            ge.game_id,
            ge.event_type,
            ge.team_id,
            ge.show_id,
            ge.goal_x,
            ge.goal_y,
            ge.shot_x,
            ge.shot_y
        FROM 
            game_events ge
        JOIN 
            games g ON ge.game_id = g.game_id
        WHERE 
            ge.event_type IN ('goal', 'shot', 'chance')
            AND g.game_season = IFNULL(?, g.game_season)
            AND g.game_stats = 'game over'
            AND (ge.team_id = ? OR ge.show_id = ?)
    `;

    db.query(query, [season, teamId, teamId], async (err, results) => {
        if (err) {
            console.error("Error getting the teams: ", err);
            return res.status(500).send('Error getting the teams: ' + err.message);
        }

        res.status(200).json(results);
    });
}

exports.deleteTeam = async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ success: false, message: 'Team ID is required' });
    }

    const query = 'DELETE FROM teams WHERE team_id = ?';

    db.query(query, [id], async (err) => {
        if (err) {
            console.error('Error deleting team:', err);
            res.status(500).json({ success: false, message: 'Error deleting team' });
        } else {
            res.json({ success: true, message: 'Team deleted successfully' });
        }
    });
};

exports.addTeam = async (req, res) => {
    const { name, location } = req.body;
    let rinks = req.body.rinks;

    try {
        rinks = JSON.parse(rinks);
    } catch (e) {
        return res.status(400).json({ error: 'Invalid rinks format' });
    }

    if (!name || !location || !req.file || !Array.isArray(rinks) || rinks.length === 0) {
        return res.status(400).json({ error: 'All fields, including rinks, are required' });
    }

    // Get the saved file name from multer (set in multerMiddleware)
    const logoPath = `/team-logos/${req.savedFilename}`;

    // Insert the team data into the database, including the logo path
    const query = 'INSERT INTO teams (team_name, team_location, team_logo_url) VALUES (?, ?, ?)';

    db.beginTransaction((transactionErr) => {
        if (transactionErr) {
            return res.status(500).json({ success: false, message: 'Transaction error' });
        }

        // Insert the team first
        db.query(query, [name, location, logoPath], async (teamErr, result) => {
            if (teamErr) {
                return db.rollback(() => {
                    console.error('Team Insert Error:', teamErr);
                    res.status(500).json({ success: false, message: 'Database error while inserting team' });
                });
            }

            const teamId = result.insertId; // Get the team ID of the newly inserted team

            // Now insert the rinks for this team
            const rinkQuery = 'INSERT INTO rinks (team_id, rink_name) VALUES (?, ?)';
            const rinkInserts = rinks.map((rinkName) => {
                return new Promise((resolve, reject) => {
                    db.query(rinkQuery, [teamId, rinkName], (rinkErr) => {
                        if (rinkErr) {
                            return reject(rinkErr);
                        }
                        resolve();
                    });
                });
            });

            // Execute all rink inserts
            Promise.all(rinkInserts)
                .then(() => {
                    // Commit transaction after successful insertion of both team and rinks
                    db.commit((commitErr) => {
                        if (commitErr) {
                            return db.rollback(() => {
                                res.status(500).json({ success: false, message: 'Commit error' });
                            });
                        }

                        res.status(201).json({ success: true, message: 'Team and rinks added successfully' });
                    });
                })
                .catch((rinkErr) => {
                    db.rollback(() => {
                        console.error('Rink Insert Error:', rinkErr);
                        res.status(500).json({ success: false, message: 'Database error while inserting rinks' });
                    });
                });
        });
    });
}

exports.updateTeam = async (req, res) => {
    const { name, location, rinks, avatar, teamId } = req.body;

    if (!name || !location || !rinks || !teamId) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const avatarUrl = req.file ? `/team-logos/${req.savedFilename}` : avatar ? avatar : '/team-logos/blank.svg';

    const query = `
        UPDATE teams
        SET team_name = ?, team_logo_url = ?, team_location = ?
        WHERE team_id = ? 
    `;

    const values = [name, avatarUrl, location, teamId];

    db.query(query, values, async (err) => {
        if (err) {
            return res.status(500).send('Error updating the teams data: ' + err.message);
        }
    });

    const rinkArray = JSON.parse(rinks);

    const rinkQuery = `INSERT rinks (team_id, rink_name) values (?, ?)`;

    rinkArray.forEach((rink) => {
        db.query(rinkQuery, [teamId, rink], (err, result) => {
            if (err) {
                return res.status(500).send('Error updating the Rinks while Teams Updating' + err.message);
            }
        });
    })

    res.status(201).json({ message: 'Teams data updated successfully' });
};