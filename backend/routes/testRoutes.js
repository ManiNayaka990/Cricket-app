
const express = require("express");

const {
    authenticateToken,
    authorizeRoles,
    requireTeamAccess
} = require("../middleware/authMiddleware");

const router = express.Router();

// Any authenticated user
router.get("/profile", authenticateToken, (req, res) => {
    res.json({
        message: "Authentication successful",
        user: req.user
    });
});

// Only ADMIN
router.get(
    "/admin",
    authenticateToken,
    authorizeRoles("ADMIN"),
    (req, res) => {
        res.json({
            message: "Welcome, Admin"
        });
    }
);

// Only ADMIN or BIDDER
router.get(
    "/bidder",
    authenticateToken,
    authorizeRoles("ADMIN", "BIDDER"),
    (req, res) => {
        res.json({
            message: "Auction access granted"
        });
    }
);

// Only users assigned to this team (or ADMIN)
router.get(
    "/team/:teamId",
    authenticateToken,
    requireTeamAccess,
    (req, res) => {
        res.json({
            message: "Team access granted",
            teamId: Number(req.params.teamId)
        });
    }
);

module.exports = router;
