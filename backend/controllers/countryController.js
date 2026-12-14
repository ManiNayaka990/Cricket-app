
const pool = require("../config/db");

// GET ALL COUNTRIES
const getCountries = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT country_id, country_name, country_code
             FROM countries
             ORDER BY country_name`
        );

        res.status(200).json({
            count: result.rows.length,
            countries: result.rows
        });

    } catch (error) {
        console.error("Get countries error:", error.message);

        res.status(500).json({
            message: "Unable to fetch countries"
        });
    }
};


// ADD COUNTRY - ADMIN ONLY
const addCountry = async (req, res) => {
    try {
        const { country_name, country_code } = req.body;

        if (!country_name || !country_code) {
            return res.status(400).json({
                message: "Country name and country code are required"
            });
        }

        const result = await pool.query(
            `INSERT INTO countries (country_name, country_code)
             VALUES ($1, $2)
             RETURNING *`,
            [country_name.trim(), country_code.trim().toUpperCase()]
        );

        res.status(201).json({
            message: "Country added successfully",
            country: result.rows[0]
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Country name or code already exists"
            });
        }

        console.error("Add country error:", error.message);

        res.status(500).json({
            message: "Unable to add country"
        });
    }
};

module.exports = {
    getCountries,
    addCountry
};
