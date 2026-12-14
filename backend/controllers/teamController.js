
const pool = require("../config/db");

// GET ALL TEAMS
const getTeams = async (req, res) => {
    try {
        const { team_type, country_id } = req.query;

        const result = await pool.query(
            `SELECT
                t.team_id,
                t.team_name,
                t.team_type,
                t.country_id,
                c.country_name,
                t.home_venue_id,
                v.venue_name
             FROM teams t
             LEFT JOIN countries c
                ON t.country_id = c.country_id
             LEFT JOIN venues v
                ON t.home_venue_id = v.venue_id
             WHERE
                ($1::text IS NULL OR t.team_type = $1)
                AND ($2::bigint IS NULL OR t.country_id = $2)
             ORDER BY t.team_name`,
            [team_type || null, country_id || null]
        );

        res.json({
            count: result.rows.length,
            teams: result.rows
        });

    } catch (error) {
        console.error("Get teams error:", error.message);
        res.status(500).json({
            message: "Unable to fetch teams"
        });
    }
};


// GET TEAM BY ID
const getTeamById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                message: "Invalid team ID"
            });
        }

        const result = await pool.query(
            `SELECT
                t.*,
                c.country_name,
                v.venue_name
             FROM teams t
             LEFT JOIN countries c
                ON t.country_id = c.country_id
             LEFT JOIN venues v
                ON t.home_venue_id = v.venue_id
             WHERE t.team_id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Team not found"
            });
        }

        res.json({
            team: result.rows[0]
        });

    } catch (error) {
        console.error("Get team error:", error.message);
        res.status(500).json({
            message: "Unable to fetch team"
        });
    }
};


// ADD TEAM - ADMIN ONLY
const addTeam = async (req, res) => {
    try {
        const {
            team_name,
            team_type,
            country_id,
            home_venue_id
        } = req.body;

        if (!team_name || !team_type) {
            return res.status(400).json({
                message: "Team name and team type are required"
            });
        }

        const result = await pool.query(
            `INSERT INTO teams
                (team_name, team_type, country_id, home_venue_id)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [
                team_name.trim(),
                team_type,
                country_id || null,
                home_venue_id || null
            ]
        );

        res.status(201).json({
            message: "Team added successfully",
            team: result.rows[0]
        });

    } catch (error) {
        console.error("Add team error:", error.message);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Team name already exists"
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                message: "Invalid country ID or venue ID"
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "Invalid team type"
            });
        }

        res.status(500).json({
            message: "Unable to add team"
        });
    }
};


// GET CURRENT PLAYERS OF A TEAM
const getTeamPlayers = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                message: "Invalid team ID"
            });
        }

        const result = await pool.query(
            `SELECT
                p.player_id,
                p.full_name,
                p.playing_role,
                p.country_id,
                h.start_date,
                h.end_date
             FROM player_team_history h
             JOIN players p
                ON h.player_id = p.player_id
             WHERE h.team_id = $1
               AND (h.end_date IS NULL OR h.end_date >= CURRENT_DATE)
             ORDER BY p.full_name`,
            [id]
        );

        res.json({
            count: result.rows.length,
            players: result.rows
        });

    } catch (error) {
        console.error("Team players error:", error.message);
        res.status(500).json({
            message: "Unable to fetch team players"
        });
    }
};


// ADD PLAYER TEAM HISTORY - ADMIN ONLY
const addPlayerToTeam = async (req, res) => {
    try {
        const {
            player_id,
            start_date,
            end_date
        } = req.body;

        const team_id = req.params.id;

        if (!/^\d+$/.test(team_id)) {
            return res.status(400).json({
                message: "Invalid team ID"
            });
        }

        if (!player_id || !start_date) {
            return res.status(400).json({
                message: "Player ID and start date are required"
            });
        }

        const result = await pool.query(
            `INSERT INTO player_team_history
                (player_id, team_id, start_date, end_date)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [player_id, team_id, start_date, end_date || null]
        );

        res.status(201).json({
            message: "Player added to team history",
            history: result.rows[0]
        });

    } catch (error) {
        console.error("Add player history error:", error.message);

        if (error.code === "23503") {
            return res.status(400).json({
                message: "Invalid player ID or team ID"
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "Invalid date range"
            });
        }

        res.status(500).json({
            message: "Unable to add player to team"
        });
    }
};


module.exports = {
    getTeams,
    getTeamById,
    addTeam,
    getTeamPlayers,
    addPlayerToTeam
};
