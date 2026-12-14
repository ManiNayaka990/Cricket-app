
const pool = require("../config/db");

// GET /api/matches
const getMatches = async (req, res) => {
    try {
        const { season_id, format_id, match_status } = req.query;

        let query = `
            SELECT
                m.match_id,
                m.match_date,
                m.match_status,
                m.result_description,
                f.format_name,
                ts.season_name,
                v.venue_name
            FROM matches m
            JOIN cricket_formats f ON m.format_id = f.format_id
            LEFT JOIN tournament_seasons ts ON m.season_id = ts.season_id
            LEFT JOIN venues v ON m.venue_id = v.venue_id
            WHERE 1 = 1
        `;

        const values = [];

        if (season_id) {
            values.push(season_id);
            query += ` AND m.season_id = $${values.length}`;
        }

        if (format_id) {
            values.push(format_id);
            query += ` AND m.format_id = $${values.length}`;
        }

        if (match_status) {
            values.push(match_status);
            query += ` AND m.match_status = $${values.length}`;
        }

        query += " ORDER BY m.match_date DESC";

        const result = await pool.query(query, values);

        res.json(result.rows);
    } catch (error) {
        console.error("Get matches error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// GET /api/matches/:id
const getMatchById = async (req, res) => {
    try {
        const { id } = req.params;

        const matchResult = await pool.query(
            `SELECT
                m.*,
                f.format_name,
                ts.season_name,
                v.venue_name
             FROM matches m
             JOIN cricket_formats f ON m.format_id = f.format_id
             LEFT JOIN tournament_seasons ts ON m.season_id = ts.season_id
             LEFT JOIN venues v ON m.venue_id = v.venue_id
             WHERE m.match_id = $1`,
            [id]
        );

        if (matchResult.rows.length === 0) {
            return res.status(404).json({ message: "Match not found" });
        }

        const teamsResult = await pool.query(
            `SELECT
                t.team_id,
                t.team_name,
                t.team_type,
                mt.is_home_team
             FROM match_teams mt
             JOIN teams t ON mt.team_id = t.team_id
             WHERE mt.match_id = $1`,
            [id]
        );

        res.json({
            match: matchResult.rows[0],
            teams: teamsResult.rows
        });
    } catch (error) {
        console.error("Get match error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// POST /api/matches
// ADMIN only
const createMatch = async (req, res) => {
    const {
        season_id,
        format_id,
        venue_id,
        match_date,
        match_status,
        result_description,
        team1_id,
        team2_id
    } = req.body;

    if (!format_id || !match_date || !match_status ||
        !team1_id || !team2_id) {
        return res.status(400).json({
            message: "Format, date, status and both team IDs are required"
        });
    }

    if (String(team1_id) === String(team2_id)) {
        return res.status(400).json({
            message: "A team cannot play against itself"
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const matchResult = await client.query(
            `INSERT INTO matches
                (season_id, format_id, venue_id, match_date,
                 match_status, result_description)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [
                season_id || null,
                format_id,
                venue_id || null,
                match_date,
                match_status,
                result_description || null
            ]
        );

        const match = matchResult.rows[0];

        await client.query(
            `INSERT INTO match_teams
                (match_id, team_id, is_home_team)
             VALUES
                ($1, $2, TRUE),
                ($1, $3, FALSE)`,
            [match.match_id, team1_id, team2_id]
        );

        await client.query("COMMIT");

        res.status(201).json({
            message: "Match created successfully",
            match
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Create match error:", error);

        if (error.code === "23503") {
            return res.status(400).json({
                message: "Invalid season, format, venue or team ID"
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Duplicate match team entry"
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "One of the values violates a database constraint",
                detail: error.message
            });
        }

        res.status(500).json({ message: "Server error" });

    } finally {
        client.release();
    }
};

module.exports = {
    getMatches,
    getMatchById,
    createMatch
};
