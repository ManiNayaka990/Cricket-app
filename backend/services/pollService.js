
const pool = require("../config/db");

// Find and close all expired polls.
async function closeExpiredPolls() {
    const result = await pool.query(`
        UPDATE bidding_polls
        SET status = 'CLOSED'
        WHERE status = 'ACTIVE'
          AND end_time <= NOW()
        RETURNING poll_id, poll_name, end_time
    `);

    return result.rows;
}

module.exports = {
    closeExpiredPolls
};
