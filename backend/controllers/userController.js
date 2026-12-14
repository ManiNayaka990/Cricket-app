
const pool = require("../config/db");

// GET LOGGED-IN USER PROFILE
const getMyProfile = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT user_id, username, email, role, created_at
             FROM users
             WHERE user_id = $1`,
            [req.user.user_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json({
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Profile error:", error.message);
        res.status(500).json({
            message: "Unable to fetch profile"
        });
    }
};


// GET TEAMS ASSIGNED TO LOGGED-IN USER
const getMyTeams = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                t.team_id,
                t.team_name,
                t.team_type,
                uta.access_role
             FROM user_team_access uta
             JOIN teams t
                ON uta.team_id = t.team_id
             WHERE uta.user_id = $1
             ORDER BY t.team_name`,
            [req.user.user_id]
        );

        res.json({
            count: result.rows.length,
            teams: result.rows
        });

    } catch (error) {
        console.error("Team access error:", error.message);
        res.status(500).json({
            message: "Unable to fetch assigned teams"
        });
    }
};


// ADMIN: GET ALL USERS
const getAllUsers = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT user_id, username, email, role, created_at
             FROM users
             ORDER BY user_id`
        );

        res.json({
            count: result.rows.length,
            users: result.rows
        });

    } catch (error) {
        console.error("Users error:", error.message);
        res.status(500).json({
            message: "Unable to fetch users"
        });
    }
};

module.exports = {
    getMyProfile,
    getMyTeams,
    getAllUsers
};
