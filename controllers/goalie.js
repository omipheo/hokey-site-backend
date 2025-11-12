const db = require('../config/db');

exports.getTeamGoalies = async (req, res) => {
    const { team } = req.query;

    if (!team) {
        return res.status(400).json({ error: 'Team is required' });
    }

    const query = ` SELECT goalie_id, goalie_name, jersey_number FROM goalies WHERE team_id = ${team}`;

    db.query(query, async (err, results) => {
        if (err) {
            console.log(err);
            res.send({ success: false });
        } else {
            res.json({ success: true, data: results });
        }
    });
}

exports.getGoalies = async (req, res) => {
    const { season } = req.query;

    // Base SQL query for fetching player data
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
        GoalieGames AS (
            SELECT
                g.goalie_id,
                COUNT(*) AS games_played,
                SUM(
                    CASE 
                        WHEN g.home_team_id = go.team_id AND gr.home_score > gr.visit_score THEN 1
                        WHEN g.visit_team_id = go.team_id AND gr.visit_score > gr.home_score THEN 1
                        ELSE 0
                    END
                ) AS games_won,
                SUM(
                    CASE 
                        WHEN g.home_team_id = go.team_id AND gr.home_score < gr.visit_score THEN 1
                        WHEN g.visit_team_id = go.team_id AND gr.visit_score < gr.home_score THEN 1
                        ELSE 0
                    END
                ) AS games_lost
            FROM 
                games g
            LEFT JOIN 
                GameResults gr ON gr.game_id = g.game_id
            JOIN 
                goalies go ON g.goalie_id = go.goalie_id
            WHERE 
                g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                g.goalie_id
        ),
        ShotsAgainst AS (
            SELECT
                g.goalie_id,
                g.game_id,
                SUM(
                    CASE 
                        WHEN go.team_id = g.home_team_id AND ge.team_id = g.visit_team_id AND (ge.event_type = 'shot' OR ge.event_type = 'goal') THEN 1
                        WHEN go.team_id = g.visit_team_id AND ge.team_id = g.home_team_id AND (ge.event_type = 'shot' OR ge.event_type = 'goal') THEN 1
                        ELSE 0
                    END
                ) AS shots_against
            FROM 
                games g
            JOIN 
                game_events ge ON ge.game_id = g.game_id
            JOIN 
                goalies go ON g.goalie_id = go.goalie_id
            WHERE 
                g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                g.goalie_id
        ),
        TotalGoalsAgainst AS (
            SELECT
                g.goalie_id,
                g.game_id,
                SUM(
                    CASE 
                        WHEN go.team_id = g.home_team_id AND ge.team_id = g.visit_team_id AND ge.event_type = 'goal' THEN 1
                        WHEN go.team_id = g.visit_team_id AND ge.team_id = g.home_team_id AND ge.event_type = 'goal' THEN 1
                        ELSE 0
                    END
                ) AS goals_against
            FROM 
                games g
            JOIN 
                game_events ge ON ge.game_id = g.game_id
            JOIN 
                goalies go ON g.goalie_id = go.goalie_id
            WHERE 
                g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                g.goalie_id
        ),
        GoalsAgainst AS (
            SELECT
                g.goalie_id,
                g.game_id,
                SUM(
                    CASE 
                        WHEN go.team_id = g.home_team_id AND ge.team_id = g.visit_team_id AND ge.event_type = 'goal' THEN 1
                        WHEN go.team_id = g.visit_team_id AND ge.team_id = g.home_team_id AND ge.event_type = 'goal' THEN 1
                        ELSE 0
                    END
                ) AS goals_against
            FROM 
                games g
            JOIN 
                game_events ge ON ge.game_id = g.game_id
            JOIN 
                goalies go ON g.goalie_id = go.goalie_id
            WHERE 
                g.game_season = IFNULL(?, g.game_season)
                AND g.game_stats = 'game over'
            GROUP BY 
                g.game_id
        ),
        ShutOuts AS (
            SELECT 
                ga.goalie_id,
                COUNT(*) AS shut_outs
            FROM 
                GoalsAgainst ga
            WHERE 
                ga.goals_against = 0
            GROUP BY 
                ga.goalie_id
        )

        SELECT
            g.goalie_id, g.goalie_name, g.jersey_number,
            t.team_id, t.team_name, t.team_logo_url,
            COALESCE(gg.games_played, 0) AS games_played,
            COALESCE(gg.games_won, 0) AS games_won,
            COALESCE(gg.games_lost, 0) AS games_lost,
            COALESCE(sa.shots_against, 0) AS shots_against,
            COALESCE(ga.goals_against, 0) AS goals_against,
            COALESCE(sa.shots_against, 0) - COALESCE(ga.goals_against, 0) AS shots_saved,
            CASE
                WHEN COALESCE(sa.shots_against, 0) = 0 THEN 100
                ELSE ((COALESCE(sa.shots_against, 0) - COALESCE(ga.goals_against, 0)) / COALESCE(sa.shots_against, 0)) * 100
            END AS saved_percent,
            CASE
                WHEN COALESCE(sa.shots_against, 0) = 0 THEN 0
                ELSE COALESCE(ga.goals_against, 0) / COALESCE(sa.shots_against, 0) * 100
            END AS goals_against_average,
            COALESCE(su.shut_outs, 0) AS shut_outs
        FROM
            goalies g
        JOIN
            teams t ON g.team_id = t.team_id
        LEFT JOIN
            GoalieGames gg ON gg.goalie_id = g.goalie_id
        LEFT JOIN
            ShotsAgainst sa ON sa.goalie_id = g.goalie_id
        LEFT JOIN
            TotalGoalsAgainst ga ON ga.goalie_id = g.goalie_id
        LEFT JOIN
            ShutOuts su ON su.goalie_id = g.goalie_id
    `;

    db.query(query, [season, season, season, season], async (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).send('Error getting the goalies: ' + err.message);
        }

        res.json(results);
    });
}

exports.getDetails = async (req, res) => {
    const { goalieId, season } = req.query;

    if (!goalieId) {
        return res.status(400).json({ success: false, message: 'Goalie Id is required' });
    }

    const query = `
        WITH GameResults AS (
            SELECT 
                ge.game_id,
                SUM(CASE WHEN ge.team_id = g.home_team_id THEN 1 ELSE 0 END) AS home_score,
                SUM(CASE WHEN ge.team_id = g.visit_team_id THEN 1 ELSE 0 END) AS visit_score
            FROM 
                game_events ge
            JOIN 
                games g ON ge.game_id = g.game_id
            WHERE 
                ge.event_type = 'goal'
            GROUP BY 
                ge.game_id
        ),
        ShotsAgainst AS (
            SELECT
                g.goalie_id,
                g.game_id,
                SUM(
                    CASE 
                        WHEN go.team_id = g.home_team_id AND ge.team_id = g.visit_team_id AND (ge.event_type = 'shot' OR ge.event_type = 'goal') THEN 1
                        WHEN go.team_id = g.visit_team_id AND ge.team_id = g.home_team_id AND (ge.event_type = 'shot' OR ge.event_type = 'goal') THEN 1
                        ELSE 0
                    END
                ) AS shots_against
            FROM 
                games g
            JOIN 
                game_events ge ON ge.game_id = g.game_id
            JOIN 
                goalies go ON g.goalie_id = go.goalie_id
            GROUP BY 
                g.goalie_id, g.game_id
        ),
        GoalsAgainst AS (
            SELECT
                g.goalie_id,
                g.game_id,
                SUM(
                    CASE 
                        WHEN go.team_id = g.home_team_id AND ge.team_id = g.visit_team_id AND ge.event_type = 'goal' THEN 1
                        WHEN go.team_id = g.visit_team_id AND ge.team_id = g.home_team_id AND ge.event_type = 'goal' THEN 1
                        ELSE 0
                    END
                ) AS goals_against
            FROM 
                games g
            JOIN 
                game_events ge ON ge.game_id = g.game_id
            JOIN 
                goalies go ON g.goalie_id = go.goalie_id
            GROUP BY 
                g.goalie_id, g.game_id
        )

        SELECT 
            DATE_FORMAT(g.game_date, '%Y-%m-%d') AS game_date,
            t.team_id AS opponent_team_id,
            t.team_name AS opponent_team_name,
            t.team_logo_url AS opponent_team_logo,
            CASE 
                WHEN (go.team_id = g.home_team_id AND COALESCE(gr.home_score, 0) > COALESCE(gr.visit_score, 0)) OR 
                    (go.team_id = g.visit_team_id AND COALESCE(gr.visit_score, 0) > COALESCE(gr.home_score, 0)) THEN 'win'
                WHEN COALESCE(gr.home_score, 0) = COALESCE(gr.visit_score, 0) THEN 'tie'
                ELSE 'loss'
            END AS game_result,
            CASE 
                WHEN go.team_id = g.home_team_id THEN COALESCE(gr.home_score, 0)
                ELSE COALESCE(gr.visit_score, 0)
            END AS home_score,
            CASE 
                WHEN go.team_id = g.home_team_id THEN COALESCE(gr.visit_score, 0)
                ELSE COALESCE(gr.home_score, 0)
            END AS visit_score,
            COALESCE(sa.shots_against, 0) AS shots_against,
            COALESCE(ga.goals_against, 0) AS goals_against,
            COALESCE(sa.shots_against, 0) - COALESCE(ga.goals_against, 0) AS shots_saved,
            CASE
                WHEN COALESCE(sa.shots_against, 0) = 0 THEN 100
                ELSE ((COALESCE(sa.shots_against, 0) - COALESCE(ga.goals_against, 0)) / COALESCE(sa.shots_against, 0)) * 100
            END AS saved_percent,
            CASE
                WHEN COALESCE(sa.shots_against, 0) = 0 THEN 0
                ELSE COALESCE(ga.goals_against, 0) / COALESCE(sa.shots_against, 0) * 100
            END AS goals_against_average,
            CASE
                WHEN COALESCE(ga.goals_against, 0) = 0 THEN 1
                ELSE 0
            END AS shut_out
        FROM 
            games g
        JOIN 
            goalies go ON g.goalie_id = go.goalie_id
        JOIN 
            teams t ON t.team_id = CASE 
                WHEN go.team_id = g.home_team_id THEN g.visit_team_id
                ELSE g.home_team_id
            END
        LEFT JOIN 
            GameResults AS gr ON gr.game_id = g.game_id
        LEFT JOIN
            ShotsAgainst AS sa ON sa.game_id = g.game_id AND sa.goalie_id = g.goalie_id
        LEFT JOIN
            GoalsAgainst AS ga ON ga.game_id = g.game_id AND ga.goalie_id = g.goalie_id
        WHERE 
            g.goalie_id = ?
            AND g.game_season = IFNULL(?, g.game_season)
            AND g.game_stats = 'game over'
        ORDER BY 
            g.game_date;
    `;

    db.query(query, [goalieId, season], async (err, results) => {
        if (err) {
            return res.status(500).json({ success: false, message: 'Error getting goalie details' });
        }

        return res.json(results);
    });
}

exports.deleteGoalie = async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ success: false, message: 'Goalie ID is required' });
    }

    const query = 'DELETE FROM goalies WHERE goalie_id = ?';

    db.query(query, [id], async (err) => {
        if (err) {
            console.error('Error deleting goalie:', err);
            res.status(500).json({ success: false, message: 'Error deleting goalie' });
        } else {
            res.json({ success: true, message: 'Goalie deleted successfully' });
        }
    });
};

exports.addGoalie = async (req, res) => {
    const { name, team, jerseyNumber } = req.body;

    if (!name || !team || !jerseyNumber) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = 'INSERT INTO goalies (goalie_name, team_id, jersey_number ) VALUES (?, ?, ?)';

    db.query(query, [name, team, jerseyNumber], async (err) => {
        if (err) {
            res.status(500).json({ success: false, message: 'Error inserting goalie' });
        }

        res.status(201).json({ message: 'Goalie added successfully' });
    });
}

exports.updateGoalie = async (req, res) => {
    const { name, team, jerseyNumber, goalieId } = req.body;

    if (!name || !team || !jerseyNumber || !goalieId) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const query = `
        UPDATE goalies
        SET goalie_name = ?, team_id = ?, jersey_number = ?
        WHERE goalie_id = ?
    `;

    const values = [name, team, jerseyNumber, goalieId];

    db.query(query, values, async (err) => {
        if (err) {
            return res.status(500).send('Error updating the Goalies data: ' + err.message);
        } else {
            res.status(201).json({ message: 'Goalies data updated successfully' });
        }
    });
}
