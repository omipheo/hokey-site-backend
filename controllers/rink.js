const db = require('../config/db');

exports.getRinks = async(req, res) => {
    const { team } = req.query;

    if (!team) {
        return res.status(400).json({ error: 'Team is required' });
    }

    const query = `SELECT rink_id, rink_name FROM rinks WHERE team_id = ${team}`;

    db.query(query, async (err, results) => {
        if (err) {
            console.log(err);
            res.send({ success: false });
        } else {
            res.json({ success: true, data: results });
        }
    });
}
