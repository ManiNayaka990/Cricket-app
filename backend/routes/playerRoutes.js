
const express = require("express");

const {
    getPlayers,
    getPlayerById,
    addPlayer
} = require("../controllers/playerController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.get("/", getPlayers);
router.get("/:id", getPlayerById);

// ADMIN route
router.post(
    "/",
    authenticateToken,
    authorizeRoles("ADMIN"),
    addPlayer
);

module.exports = router;
