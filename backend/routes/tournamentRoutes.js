
const express = require("express");

const {
    getTournaments,
    getTournamentById,
    addTournament,
    getTournamentSeasons,
    addTournamentSeason
} = require("../controllers/tournamentController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.get("/", getTournaments);
router.get("/:id", getTournamentById);
router.get("/:id/seasons", getTournamentSeasons);

// ADMIN routes
router.post(
    "/",
    authenticateToken,
    authorizeRoles("ADMIN"),
    addTournament
);

router.post(
    "/:id/seasons",
    authenticateToken,
    authorizeRoles("ADMIN"),
    addTournamentSeason
);

module.exports = router;
