
const pool = require("../config/db");

// GET ALL PLAYERS WITH FILTERS
const getPlayers = async (req, res) => {
    try {
        const {
            search,
            country_id,
            playing_role,
            is_active
        } = req.query;

        const result = await pool.query(
            `SELECT
                p.player_id,
                p.full_name,
                p.date_of_birth,
                p.country_id,
                c.country_name,
                p.playing_role,
                p.batting_style,
                p.bowling_style,
                p.is_active
             FROM players p
             LEFT JOIN countries c
                ON p.country_id = c.country_id
             WHERE
                ($1::text IS NULL OR p.full_name ILIKE '%' || $1 || '%')
                AND ($2::bigint IS NULL OR p.country_id = $2)
                AND ($3::text IS NULL OR p.playing_role = $3)
                AND ($4::boolean IS NULL OR p.is_active = $4)
             ORDER BY p.full_name`,
            [
                search || null,
                country_id || null,
                playing_role || null,
                is_active === undefined ? null : is_active === "true"
            ]
        );

        res.status(200).json({
            count: result.rows.length,
            players: result.rows
        });

    } catch (error) {
        console.error("Get players error:", error.message);

        res.status(500).json({
            message: "Unable to fetch players"
        });
    }
};


// GET PLAYER BY ID
const getPlayerById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                message: "Invalid player ID"
            });
        }

        const result = await pool.query(
            `SELECT
                p.*,
                c.country_name
             FROM players p
             LEFT JOIN countries c
                ON p.country_id = c.country_id
             WHERE p.player_id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Player not found"
            });
        }

        res.status(200).json({
            player: result.rows[0]
        });

    } catch (error) {
        console.error("Get player error:", error.message);

        res.status(500).json({
            message: "Unable to fetch player"
        });
    }
};


// ADD PLAYER - ADMIN ONLY
const addPlayer = async (req, res) => {
    try {
        const {
            full_name,
            date_of_birth,
            country_id,
            playing_role,
            batting_style,
            bowling_style
        } = req.body;

        if (!full_name || !country_id || !playing_role) {
            return res.status(400).json({
                message: "Full name, country and playing role are required"
            });
        }

        const result = await pool.query(
            `INSERT INTO players (
                full_name,
                date_of_birth,
                country_id,
                playing_role,
                batting_style,
                bowling_style
             )
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [
                full_name.trim(),
                date_of_birth || null,
                country_id,
                playing_role,
                batting_style || null,
                bowling_style || null
            ]
        );

        res.status(201).json({
            message: "Player added successfully",
            player: result.rows[0]
        });

    } catch (error) {
        console.error("Add player error:", error.message);

        if (error.code === "23503") {
            return res.status(400).json({
                message: "The specified country does not exist"
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "Invalid playing role. Check the database constraint."
            });
        }

        res.status(500).json({
            message: "Unable to add player"
        });
    }
};

module.exports = {
    getPlayers,
    getPlayerById,
    addPlayer
};

