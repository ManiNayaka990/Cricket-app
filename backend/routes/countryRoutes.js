
const express = require("express");

const {
    getCountries,
    addCountry
} = require("../controllers/countryController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

// Public: view countries
router.get("/", getCountries);

// ADMIN: add country
router.post(
    "/",
    authenticateToken,
    authorizeRoles("ADMIN"),
    addCountry
);

module.exports = router;
