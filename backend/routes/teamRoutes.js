
const express = require("express");

const {
    getTeams,
    getTeamById,
    addTeam,
    getTeamPlayers,
    addPlayerToTeam
} = require("../controllers/teamController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.get("/", getTeams);
router.get("/:id", getTeamById);
router.get("/:id/players", getTeamPlayers);

// ADMIN routes
router.post(
    "/",
    authenticateToken,
    authorizeRoles("ADMIN"),
    addTeam
);

router.post(
    "/:id/players",
    authenticateToken,
    authorizeRoles("ADMIN"),
    addPlayerToTeam
);

module.exports = router;
