
const pool = require("../config/db");

// 1. Team-wise demand analysis.
exports.getTeamDemand = async (req, res) => {
    try {
        const { teamId } = req.params;
        const { poll_id } = req.query;

        const result = await pool.query(`
            SELECT
                t.team_id,
                t.team_name,
                pl.player_id,
                pl.full_name,
                pl.playing_role,

                COUNT(b.bid_id)::int AS total_bids,

                COUNT(DISTINCT b.bidder_user_id)::int
                    AS unique_bidders,

                COALESCE(MAX(b.bid_amount), 0)
                    AS highest_bid,

                COALESCE(AVG(b.bid_amount), 0)::numeric(12,2)
                    AS average_bid

            FROM poll_teams pt

            JOIN teams t
                ON t.team_id = pt.team_id

            JOIN bidding_polls p
                ON p.poll_id = pt.poll_id

            JOIN poll_players pp
                ON pp.poll_team_id = pt.poll_team_id

            JOIN players pl
                ON pl.player_id = pp.player_id

            LEFT JOIN poll_bids b
                ON b.poll_player_id = pp.poll_player_id

            WHERE t.team_id = $1
              AND ($2::bigint IS NULL OR p.poll_id = $2)

            GROUP BY
                t.team_id,
                t.team_name,
                pl.player_id,
                pl.full_name,
                pl.playing_role

            ORDER BY total_bids DESC, highest_bid DESC
        `, [teamId, poll_id || null]);

        res.json({
            team_id: Number(teamId),
            player_demand: result.rows
        });
    } catch (error) {
        console.error("Team demand:", error);
        res.status(500).json({ message: "Server error" });
    }
};


// 2. Most frequently bid-on players.
exports.getMostPopularPlayers = async (req, res) => {
    try {
        const { poll_id, limit = 10 } = req.query;
        const safeLimit = Math.min(
            Math.max(parseInt(limit, 10) || 10, 1),
            50
        );

        const result = await pool.query(`
            SELECT
                pl.player_id,
                pl.full_name,
                pl.playing_role,
                t.team_id,
                t.team_name,

                COUNT(b.bid_id)::int AS total_bids,

                COUNT(DISTINCT b.bidder_user_id)::int
                    AS unique_bidders,

                MAX(b.bid_amount) AS highest_bid,

                AVG(b.bid_amount)::numeric(12,2)
                    AS average_bid

            FROM poll_players pp

            JOIN poll_teams pt
                ON pt.poll_team_id = pp.poll_team_id

            JOIN bidding_polls p
                ON p.poll_id = pt.poll_id

            JOIN teams t
                ON t.team_id = pt.team_id

            JOIN players pl
                ON pl.player_id = pp.player_id

            JOIN poll_bids b
                ON b.poll_player_id = pp.poll_player_id

            WHERE ($1::bigint IS NULL OR p.poll_id = $1)

            GROUP BY
                pl.player_id,
                pl.full_name,
                pl.playing_role,
                t.team_id,
                t.team_name

            ORDER BY total_bids DESC, unique_bidders DESC

            LIMIT $2
        `, [poll_id || null, safeLimit]);

        res.json({
            most_popular_players: result.rows
        });
    } catch (error) {
        console.error("Popular players:", error);
        res.status(500).json({ message: "Server error" });
    }
};


// 3. Individual player demand statistics.
exports.getPlayerDemand = async (req, res) => {
    try {
        const { playerId } = req.params;
        const { poll_id } = req.query;

        const result = await pool.query(`
            SELECT
                pl.player_id,
                pl.full_name,
                pl.playing_role,
                t.team_id,
                t.team_name,
                p.poll_id,
                p.poll_name,

                COUNT(b.bid_id)::int AS total_bids,

                COUNT(DISTINCT b.bidder_user_id)::int
                    AS unique_bidders,

                MAX(b.bid_amount) AS highest_bid,

                MIN(b.bid_amount) AS lowest_bid,

                AVG(b.bid_amount)::numeric(12,2)
                    AS average_bid

            FROM poll_players pp

            JOIN poll_teams pt
                ON pt.poll_team_id = pp.poll_team_id

            JOIN bidding_polls p
                ON p.poll_id = pt.poll_id

            JOIN teams t
                ON t.team_id = pt.team_id

            JOIN players pl
                ON pl.player_id = pp.player_id

            LEFT JOIN poll_bids b
                ON b.poll_player_id = pp.poll_player_id

            WHERE pl.player_id = $1
              AND ($2::bigint IS NULL OR p.poll_id = $2)

            GROUP BY
                pl.player_id,
                pl.full_name,
                pl.playing_role,
                t.team_id,
                t.team_name,
                p.poll_id,
                p.poll_name

            ORDER BY total_bids DESC
        `, [playerId, poll_id || null]);

        res.json({
            player_demand: result.rows
        });
    } catch (error) {
        console.error("Player demand:", error);
        res.status(500).json({ message: "Server error" });
    }
};


// 4. Daily bidding trend for a poll.
exports.getPollTrends = async (req, res) => {
    try {
        const { id } = req.params;

        const poll = await pool.query(`
            SELECT poll_id, poll_name, start_time, end_time
            FROM bidding_polls
            WHERE poll_id = $1
        `, [id]);

        if (!poll.rows.length) {
            return res.status(404).json({
                message: "Poll not found"
            });
        }

        const result = await pool.query(`
            SELECT
                DATE(b.bid_time AT TIME ZONE 'UTC') AS bid_date,
                COUNT(*)::int AS total_bids,
                COUNT(DISTINCT b.bidder_user_id)::int
                    AS unique_bidders

            FROM poll_bids b

            JOIN poll_players pp
                ON pp.poll_player_id = b.poll_player_id

            JOIN poll_teams pt
                ON pt.poll_team_id = pp.poll_team_id

            WHERE pt.poll_id = $1

            GROUP BY DATE(b.bid_time AT TIME ZONE 'UTC')

            ORDER BY bid_date
        `, [id]);

        res.json({
            poll: poll.rows[0],
            daily_activity: result.rows
        });
    } catch (error) {
        console.error("Poll trends:", error);
        res.status(500).json({ message: "Server error" });
    }
};


// 5. Overall poll summary.
exports.getPollSummary = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(`
            SELECT
                p.poll_id,
                p.poll_name,
                p.status,
                p.start_time,
                p.end_time,

                COUNT(DISTINCT pt.team_id)::int AS total_teams,

                COUNT(DISTINCT pp.poll_player_id)::int
                    AS total_players,

                COUNT(DISTINCT b.bid_id)::int AS total_bids,

                COUNT(DISTINCT b.bidder_user_id)::int
                    AS total_users,

                COALESCE(MAX(b.bid_amount), 0)
                    AS highest_bid,

                COALESCE(AVG(b.bid_amount), 0)::numeric(12,2)
                    AS average_bid

            FROM bidding_polls p

            LEFT JOIN poll_teams pt
                ON pt.poll_id = p.poll_id

            LEFT JOIN poll_players pp
                ON pp.poll_team_id = pt.poll_team_id

            LEFT JOIN poll_bids b
                ON b.poll_player_id = pp.poll_player_id

            WHERE p.poll_id = $1

            GROUP BY p.poll_id
        `, [id]);

        if (!result.rows.length) {
            return res.status(404).json({
                message: "Poll not found"
            });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error("Poll summary:", error);
        res.status(500).json({ message: "Server error" });
    }
};
