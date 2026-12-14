
const pool = require("../config/db");

// Close expired polls whenever poll APIs are accessed.
async function closeExpiredPolls() {
    await pool.query(`
        UPDATE bidding_polls
        SET status = 'CLOSED'
        WHERE status = 'ACTIVE'
          AND end_time <= NOW()
    `);
}

// Create a poll. Its duration is exactly seven days.
exports.createAuction = async (req, res) => {
    try {
        const { poll_name, description } = req.body;

        if (!poll_name || !poll_name.trim()) {
            return res.status(400).json({
                message: "Poll name is required"
            });
        }

        const result = await pool.query(`
            INSERT INTO bidding_polls
                (poll_name, description, created_by, start_time, end_time)
            VALUES
                ($1, $2, $3, NOW(), NOW() + INTERVAL '7 days')
            RETURNING *
        `, [poll_name.trim(), description || null, req.user.user_id]);

        res.status(201).json({
            message: "Seven-day community poll created",
            poll: result.rows[0]
        });
    } catch (error) {
        console.error("Create poll:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Get all polls.
exports.getAuctions = async (req, res) => {
    try {
        await closeExpiredPolls();

        const result = await pool.query(`
            SELECT
                p.*,
                COUNT(DISTINCT pt.poll_team_id)::int AS team_count,
                COUNT(DISTINCT pp.poll_player_id)::int AS player_count,
                COUNT(DISTINCT b.bid_id)::int AS total_bids
            FROM bidding_polls p
            LEFT JOIN poll_teams pt
                ON pt.poll_id = p.poll_id
            LEFT JOIN poll_players pp
                ON pp.poll_team_id = pt.poll_team_id
            LEFT JOIN poll_bids b
                ON b.poll_player_id = pp.poll_player_id
            GROUP BY p.poll_id
            ORDER BY p.created_at DESC
        `);

        res.json(result.rows);
    } catch (error) {
        console.error("Get polls:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Get one poll.
exports.getAuctionById = async (req, res) => {
    try {
        await closeExpiredPolls();

        const result = await pool.query(`
            SELECT *
            FROM bidding_polls
            WHERE poll_id = $1
        `, [req.params.id]);

        if (!result.rows.length) {
            return res.status(404).json({
                message: "Poll not found"
            });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error("Get poll:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Add a team to a poll.
exports.addAuctionTeam = async (req, res) => {
    try {
        const { team_id } = req.body;
        const pollId = req.params.id;

        if (!team_id) {
            return res.status(400).json({
                message: "team_id is required"
            });
        }

        await closeExpiredPolls();

        const poll = await pool.query(`
            SELECT poll_id
            FROM bidding_polls
            WHERE poll_id = $1 AND status = 'ACTIVE'
              AND end_time > NOW()
        `, [pollId]);

        if (!poll.rows.length) {
            return res.status(400).json({
                message: "Poll is not active"
            });
        }

        const result = await pool.query(`
            INSERT INTO poll_teams (poll_id, team_id)
            VALUES ($1, $2)
            ON CONFLICT (poll_id, team_id) DO NOTHING
            RETURNING *
        `, [pollId, team_id]);

        if (!result.rows.length) {
            return res.status(409).json({
                message: "Team is already part of this poll"
            });
        }

        res.status(201).json({
            message: "Team added to poll",
            poll_team: result.rows[0]
        });
    } catch (error) {
        console.error("Add poll team:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Get teams participating in a poll.
exports.getAuctionTeams = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                pt.poll_team_id,
                pt.poll_id,
                t.team_id,
                t.team_name,
                t.team_type
            FROM poll_teams pt
            JOIN teams t ON t.team_id = pt.team_id
            WHERE pt.poll_id = $1
            ORDER BY t.team_name
        `, [req.params.id]);

        res.json(result.rows);
    } catch (error) {
        console.error("Get poll teams:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Add a player for a particular team in a poll.
exports.addAuctionPlayer = async (req, res) => {
    try {
        const { team_id, player_id, base_price = 0 } = req.body;
        const pollId = req.params.id;

        if (!team_id || !player_id) {
            return res.status(400).json({
                message: "team_id and player_id are required"
            });
        }

        if (!Number.isFinite(Number(base_price)) || Number(base_price) < 0) {
            return res.status(400).json({
                message: "base_price must be a non-negative number"
            });
        }

        await closeExpiredPolls();

        const team = await pool.query(`
            SELECT pt.poll_team_id
            FROM poll_teams pt
            JOIN bidding_polls p ON p.poll_id = pt.poll_id
            WHERE pt.poll_id = $1
              AND pt.team_id = $2
              AND p.status = 'ACTIVE'
              AND p.end_time > NOW()
        `, [pollId, team_id]);

        if (!team.rows.length) {
            return res.status(404).json({
                message: "Active poll team not found"
            });
        }

        const result = await pool.query(`
            INSERT INTO poll_players
                (poll_team_id, player_id, base_price)
            VALUES ($1, $2, $3)
            ON CONFLICT (poll_team_id, player_id) DO NOTHING
            RETURNING *
        `, [team.rows[0].poll_team_id, player_id, base_price]);

        if (!result.rows.length) {
            return res.status(409).json({
                message: "Player is already added for this team"
            });
        }

        res.status(201).json({
            message: "Player added to poll",
            poll_player: result.rows[0]
        });
    } catch (error) {
        console.error("Add poll player:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Get all players in a poll, optionally filter by team.
exports.getAuctionPlayers = async (req, res) => {
    try {
        const { team_id } = req.query;

        const result = await pool.query(`
            SELECT
                pp.poll_player_id,
                pp.base_price,
                pl.player_id,
                pl.full_name,
                pl.playing_role,
                t.team_id,
                t.team_name,
                COALESCE(MAX(b.bid_amount), 0) AS highest_bid,
                COUNT(b.bid_id)::int AS total_bids,
                COUNT(DISTINCT b.bidder_user_id)::int AS unique_bidders
            FROM poll_players pp
            JOIN poll_teams pt
                ON pt.poll_team_id = pp.poll_team_id
            JOIN teams t
                ON t.team_id = pt.team_id
            JOIN players pl
                ON pl.player_id = pp.player_id
            LEFT JOIN poll_bids b
                ON b.poll_player_id = pp.poll_player_id
            WHERE pt.poll_id = $1
              AND ($2::bigint IS NULL OR t.team_id = $2)
            GROUP BY
                pp.poll_player_id, pp.base_price,
                pl.player_id, pl.full_name, pl.playing_role,
                t.team_id, t.team_name
            ORDER BY total_bids DESC, highest_bid DESC
        `, [req.params.id, team_id || null]);

        res.json(result.rows);
    } catch (error) {
        console.error("Get poll players:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Place a bid. Any authenticated user may participate.

exports.placeBid = async (req, res) => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        const { bid_amount } = req.body;
        const pollId = req.params.id;
        const pollPlayerId = req.params.auctionPlayerId;

        if (
            bid_amount === undefined ||
            bid_amount === null ||
            !Number.isFinite(Number(bid_amount)) ||
            Number(bid_amount) <= 0
        ) {
            return res.status(400).json({
                message: "Enter a valid positive bid amount"
            });
        }

        await client.query("BEGIN");
        transactionStarted = true;

        // Lock the poll first.
        // This prevents a concurrent poll closure from racing with bidding.
        const pollResult = await client.query(`
            SELECT poll_id, status, end_time
            FROM bidding_polls
            WHERE poll_id = $1
            FOR SHARE
        `, [pollId]);

        if (!pollResult.rows.length) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "Poll not found"
            });
        }

        const poll = pollResult.rows[0];

        // Lock the selected player.
        const playerResult = await client.query(`
            SELECT
                pp.poll_player_id,
                pp.base_price
            FROM poll_players pp
            JOIN poll_teams pt
                ON pt.poll_team_id = pp.poll_team_id
            WHERE pp.poll_player_id = $1
              AND pt.poll_id = $2
            FOR UPDATE OF pp
        `, [pollPlayerId, pollId]);

        if (!playerResult.rows.length) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "Player not found in this poll"
            });
        }

        // Use the database clock after acquiring the locks.
        const deadlineResult = await client.query(`
            SELECT
                status,
                end_time > clock_timestamp() AS is_open
            FROM bidding_polls
            WHERE poll_id = $1
        `, [pollId]);

        const deadline = deadlineResult.rows[0];

        if (deadline.status !== "ACTIVE" || !deadline.is_open) {
            if (deadline.status === "ACTIVE") {
                await client.query(`
                    UPDATE bidding_polls
                    SET status = 'CLOSED'
                    WHERE poll_id = $1
                `, [pollId]);
            }

            await client.query("COMMIT");
            transactionStarted = false;

            return res.status(400).json({
                message: "This poll has closed. Bidding is no longer allowed."
            });
        }

        const player = playerResult.rows[0];

        const highestResult = await client.query(`
            SELECT MAX(bid_amount) AS highest_bid
            FROM poll_bids
            WHERE poll_player_id = $1
        `, [pollPlayerId]);

        const highestBid = highestResult.rows[0].highest_bid;

        const minimumBid = highestBid === null
            ? Number(player.base_price)
            : Number(highestBid);

        if (Number(bid_amount) <= minimumBid) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "Bid must be higher than the current highest bid",
                current_highest_bid: minimumBid
            });
        }

        
        const bidResult = await client.query(`
            INSERT INTO poll_bids (
                poll_player_id,
                bidder_user_id,
                bid_amount
            )
            VALUES ($1, $2, $3)
            RETURNING *
        `, [
            pollPlayerId,
            req.user.user_id,
            bid_amount
        ]);

        // Retrieve bidder information before committing.
        const userResult = await client.query(`
            SELECT username
            FROM users
            WHERE user_id = $1
        `, [req.user.user_id]);

        const bid = {
            ...bidResult.rows[0],
            username: userResult.rows[0].username
        };

        // Commit first. Never broadcast an uncommitted bid.
        await client.query("COMMIT");
        transactionStarted = false;

        // Broadcast the accepted bid to everyone in this poll room.
        const io = req.app.get("io");

        if (io) {
            io.to(`poll-${pollId}`).emit("new-bid", {
                poll_id: Number(pollId),
                poll_player_id: Number(pollPlayerId),
                bid_id: bid.bid_id,
                bidder_user_id: bid.bidder_user_id,
                username: bid.username,
                bid_amount: bid.bid_amount,
                bid_time: bid.bid_time
            });
        }

        return res.status(201).json({
            message: "Bid accepted successfully",
            bid
        });


        return res.status(201).json({
            message: "Bid accepted successfully",
            bid: bidResult.rows[0]
        });

    } catch (error) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }

        console.error("Place bid error:", error);

        return res.status(500).json({
            message: "Failed to place bid"
        });

    } finally {
        client.release();
    }
};

// Get complete bid history for a player.
exports.getBidHistory = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                b.bid_id,
                b.bid_amount,
                b.bid_time,
                u.user_id,
                u.username
            FROM poll_bids b
            JOIN users u ON u.user_id = b.bidder_user_id
            JOIN poll_players pp
                ON pp.poll_player_id = b.poll_player_id
            JOIN poll_teams pt
                ON pt.poll_team_id = pp.poll_team_id
            WHERE pt.poll_id = $1
              AND pp.poll_player_id = $2
            ORDER BY b.bid_time DESC
        `, [req.params.id, req.params.auctionPlayerId]);

        res.json(result.rows);
    } catch (error) {
        console.error("Bid history:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Get final poll results.
exports.getAuctionResults = async (req, res) => {
    try {
        await closeExpiredPolls();

        const result = await pool.query(`
            SELECT
                t.team_id,
                t.team_name,
                pl.player_id,
                pl.full_name,
                pp.base_price,
                COUNT(b.bid_id)::int AS total_bids,
                COUNT(DISTINCT b.bidder_user_id)::int AS unique_bidders,
                COALESCE(MAX(b.bid_amount), 0) AS highest_bid,
                COALESCE(AVG(b.bid_amount), 0)::numeric(12,2)
                    AS average_bid
            FROM bidding_polls p
            JOIN poll_teams pt ON pt.poll_id = p.poll_id
            JOIN teams t ON t.team_id = pt.team_id
            JOIN poll_players pp ON pp.poll_team_id = pt.poll_team_id
            JOIN players pl ON pl.player_id = pp.player_id
            LEFT JOIN poll_bids b
                ON b.poll_player_id = pp.poll_player_id
            WHERE p.poll_id = $1
            GROUP BY
                t.team_id, t.team_name,
                pl.player_id, pl.full_name,
                pp.base_price
            ORDER BY total_bids DESC, highest_bid DESC
        `, [req.params.id]);

        res.json(result.rows);
    } catch (error) {
        console.error("Poll results:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// Admin manually closes a poll.
exports.closeAuction = async (req, res) => {
    try {
        const result = await pool.query(`
            UPDATE bidding_polls
            SET status = 'CLOSED'
            WHERE poll_id = $1
              AND status = 'ACTIVE'
            RETURNING *
        `, [req.params.id]);

        if (!result.rows.length) {
            return res.status(404).json({
                message: "Active poll not found"
            });
        }

        res.json({
            message: "Poll closed successfully",
            poll: result.rows[0]
        });
    } catch (error) {
        console.error("Close poll:", error);
        res.status(500).json({ message: "Server error" });
    }
};
