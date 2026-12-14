
const express = require("express");
const router = express.Router();

const auctionController = require("../controllers/auctionController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Poll creation
router.post(
    "/",
    authenticateToken,
    authorizeRoles("ADMIN"),
    auctionController.createAuction
);

// Poll listing and details
router.get("/", auctionController.getAuctions);
router.get("/:id", auctionController.getAuctionById);

// Poll teams
router.post(
    "/:id/teams",
    authenticateToken,
    authorizeRoles("ADMIN"),
    auctionController.addAuctionTeam
);

router.get("/:id/teams", auctionController.getAuctionTeams);

// Poll players
router.post(
    "/:id/players",
    authenticateToken,
    authorizeRoles("ADMIN"),
    auctionController.addAuctionPlayer
);

router.get("/:id/players", auctionController.getAuctionPlayers);

// Bidding: any authenticated user
router.post(
    "/:id/players/:auctionPlayerId/bids",
    authenticateToken,
    auctionController.placeBid
);

// Bid history
router.get(
    "/:id/players/:auctionPlayerId/bids",
    auctionController.getBidHistory
);

// Poll results
router.get(
    "/:id/results",
    auctionController.getAuctionResults
);

// Admin manually closes poll
router.patch(
    "/:id/close",
    authenticateToken,
    authorizeRoles("ADMIN"),
    auctionController.closeAuction
);

module.exports = router;
