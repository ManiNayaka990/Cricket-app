
const express = require("express");
const router = express.Router();

const analyticsController =
    require("../controllers/analyticsController");

// Team-wise player demand
router.get(
    "/teams/:teamId/demand",
    analyticsController.getTeamDemand
);

// Most popular players
router.get(
    "/popular-players",
    analyticsController.getMostPopularPlayers
);

// Individual player demand
router.get(
    "/players/:playerId/demand",
    analyticsController.getPlayerDemand
);

// Daily bidding trends
router.get(
    "/polls/:id/trends",
    analyticsController.getPollTrends
);

// Poll summary
router.get(
    "/polls/:id/summary",
    analyticsController.getPollSummary
);

module.exports = router;
