
const express = require("express");

const {
    getMyProfile,
    getMyTeams,
    getAllUsers
} = require("../controllers/userController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

// Any authenticated user
router.get("/me", authenticateToken, getMyProfile);

router.get("/my-teams", authenticateToken, getMyTeams);

// Only ADMIN
router.get(
    "/",
    authenticateToken,
    authorizeRoles("ADMIN"),
    getAllUsers
);

module.exports = router;
