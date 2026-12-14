
const express = require("express");
const router = express.Router();

const {
    createInnings,
    addBattingPerformance,
    addBowlingPerformance,
    updateInningsTotals,
    getMatchScorecard
} = require("../controllers/scorecardController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// View complete scorecard
router.get(
    "/matches/:matchId",
    getMatchScorecard
);

// Create innings
router.post(
    "/matches/:matchId/innings",
    authenticateToken,
    authorizeRoles("ADMIN"),
    createInnings
);

// Add batting performance
router.post(
    "/innings/:inningsId/batting",
    authenticateToken,
    authorizeRoles("ADMIN"),
    addBattingPerformance
);

// Add bowling performance
router.post(
    "/innings/:inningsId/bowling",
    authenticateToken,
    authorizeRoles("ADMIN"),
    addBowlingPerformance
);

// Update innings totals
router.put(
    "/innings/:inningsId/totals",
    authenticateToken,
    authorizeRoles("ADMIN"),
    updateInningsTotals
);

module.exports = router;
