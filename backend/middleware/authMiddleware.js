
const jwt = require("jsonwebtoken");

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;

    const token = authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.split(" ")[1]
        : null;

    if (!token) {
        return res.status(401).json({
            message: "Access denied. Token required."
        });
    }

    try {
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = decoded;
        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
};


// Role-based authorization
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "You do not have permission"
            });
        }

        next();
    };
};


const pool = require("../config/db");

const requireTeamAccess = async (req, res, next) => {
    try {
        const teamId = Number(req.params.teamId);

        if (!Number.isSafeInteger(teamId) || teamId <= 0) {
            return res.status(400).json({
                message: "Invalid team ID"
            });
        }

        // Admins can access all teams
        if (req.user.role === "ADMIN") {
            return next();
        }

        // Check whether the logged-in user has access to this team
        const result = await pool.query(
            `SELECT 1
             FROM user_team_access
             WHERE user_id = $1 AND team_id = $2`,
            [req.user.user_id, teamId]
        );

        if (result.rows.length === 0) {
            return res.status(403).json({
                message: "You do not have access to this team"
            });
        }

        next();

    } catch (error) {
        console.error("Team access error:", error);

        res.status(500).json({
            message: "Unable to verify team access"
        });
    }
};

module.exports = {
    authenticateToken,
    authorizeRoles,
    requireTeamAccess
};
