
const express = require("express");
const router = express.Router();

const {
    getMatches,
    getMatchById,
    createMatch
} = require("../controllers/matchController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.get("/", getMatches);

router.get("/:id", getMatchById);

router.post(
    "/",
    authenticateToken,
    authorizeRoles("ADMIN"),
    createMatch
);

module.exports = router;
