
const pool = require("../config/db");

// GET ALL TOURNAMENTS
const getTournaments = async (req, res) => {
    try {
        const { tournament_type, search } = req.query;

        const result = await pool.query(
            `SELECT
                tournament_id,
                tournament_name,
                tournament_type,
                organizer
             FROM tournaments
             WHERE
                ($1::text IS NULL OR tournament_type = $1)
                AND ($2::text IS NULL OR
                     tournament_name ILIKE '%' || $2 || '%')
             ORDER BY tournament_name`,
            [tournament_type || null, search || null]
        );

        res.json({
            count: result.rows.length,
            tournaments: result.rows
        });

    } catch (error) {
        console.error("Get tournaments error:", error.message);

        res.status(500).json({
            message: "Unable to fetch tournaments"
        });
    }
};


// GET TOURNAMENT BY ID
const getTournamentById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                message: "Invalid tournament ID"
            });
        }

        const result = await pool.query(
            `SELECT *
             FROM tournaments
             WHERE tournament_id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Tournament not found"
            });
        }

        res.json({
            tournament: result.rows[0]
        });

    } catch (error) {
        console.error("Get tournament error:", error.message);

        res.status(500).json({
            message: "Unable to fetch tournament"
        });
    }
};


// ADD TOURNAMENT - ADMIN ONLY
const addTournament = async (req, res) => {
    try {
        const {
            tournament_name,
            tournament_type,
            organizer
        } = req.body;

        if (!tournament_name || !tournament_type) {
            return res.status(400).json({
                message: "Tournament name and type are required"
            });
        }

        const result = await pool.query(
            `INSERT INTO tournaments
                (tournament_name, tournament_type, organizer)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [
                tournament_name.trim(),
                tournament_type,
                organizer || null
            ]
        );

        res.status(201).json({
            message: "Tournament added successfully",
            tournament: result.rows[0]
        });

    } catch (error) {
        console.error("Add tournament error:", error.message);

        if (error.code === "23514") {
            return res.status(400).json({
                message: "Invalid tournament type"
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Tournament already exists"
            });
        }

        res.status(500).json({
            message: "Unable to add tournament"
        });
    }
};


// GET SEASONS OF A TOURNAMENT
const getTournamentSeasons = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                message: "Invalid tournament ID"
            });
        }

        const result = await pool.query(
            `SELECT
                season_id,
                tournament_id,
                season_name,
                start_date,
                end_date
             FROM tournament_seasons
             WHERE tournament_id = $1
             ORDER BY start_date DESC`,
            [id]
        );

        res.json({
            count: result.rows.length,
            seasons: result.rows
        });

    } catch (error) {
        console.error("Get seasons error:", error.message);

        res.status(500).json({
            message: "Unable to fetch seasons"
        });
    }
};


// ADD SEASON - ADMIN ONLY
const addTournamentSeason = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            season_name,
            start_date,
            end_date
        } = req.body;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                message: "Invalid tournament ID"
            });
        }

        if (!season_name || !start_date || !end_date) {
            return res.status(400).json({
                message: "Season name, start date and end date are required"
            });
        }

        if (new Date(end_date) < new Date(start_date)) {
            return res.status(400).json({
                message: "End date cannot be before start date"
            });
        }

        const result = await pool.query(
            `INSERT INTO tournament_seasons
                (tournament_id, season_name, start_date, end_date)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [id, season_name.trim(), start_date, end_date]
        );

        res.status(201).json({
            message: "Tournament season added successfully",
            season: result.rows[0]
        });

    } catch (error) {
        console.error("Add season error:", error.message);

        if (error.code === "23503") {
            return res.status(404).json({
                message: "Tournament not found"
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                message: "This season already exists"
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "Invalid season date range"
            });
        }

        res.status(500).json({
            message: "Unable to add tournament season"
        });
    }
};


module.exports = {
    getTournaments,
    getTournamentById,
    addTournament,
    getTournamentSeasons,
    addTournamentSeason
};
