
const pool = require("../config/db");




function broadcastLiveScore(req, innings) {
    const io = req.app.get("io");

    if (!io) return;

    io.to(`match-${innings.match_id}`).emit("score-updated", {
        match_id: Number(innings.match_id),
        innings_id: Number(innings.innings_id),
        total_runs: innings.total_runs,
        wickets: innings.wickets,
        legal_balls: innings.legal_balls,
        extras: innings.extras,
        updated_at: new Date().toISOString()
    });
}

// CREATE INNINGS
// POST /api/scorecards/matches/:matchId/innings

const createInnings = async (req, res) => {
    const { matchId } = req.params;
    const {
        batting_team_id,
        bowling_team_id,
        innings_number
    } = req.body;

    if (!batting_team_id || !bowling_team_id || !innings_number) {
        return res.status(400).json({
            message: "Batting team, bowling team and innings number are required"
        });
    }

    if (String(batting_team_id) === String(bowling_team_id)) {
        return res.status(400).json({
            message: "Batting and bowling teams must be different"
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Confirm both teams are participating in this match.
        const teams = await client.query(
            `SELECT team_id
             FROM match_teams
             WHERE match_id = $1
               AND team_id IN ($2, $3)
             FOR UPDATE`,
            [matchId, batting_team_id, bowling_team_id]
        );

        if (teams.rows.length !== 2) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                message: "Both teams must belong to this match"
            });
        }

        const result = await client.query(
            `INSERT INTO innings
                (match_id, batting_team_id, bowling_team_id, innings_number)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [matchId, batting_team_id, bowling_team_id, innings_number]
        );

        await client.query("COMMIT");

        res.status(201).json({
            message: "Innings created successfully",
            innings: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Create innings error:", error);

        if (error.code === "23503") {
            return res.status(400).json({
                message: "Invalid match or team ID"
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                message: "This innings number may already exist for the match"
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "An innings value violates a database constraint",
                detail: error.message
            });
        }

        res.status(500).json({ message: "Server error" });

    } finally {
        client.release();
    }
};

// ADD BATTING PERFORMANCE
// POST /api/scorecards/innings/:inningsId/batting
const addBattingPerformance = async (req, res) => {
    const { inningsId } = req.params;
    const {
        player_id,
        runs = 0,
        balls_faced = 0,
        fours = 0,
        sixes = 0,
        dismissal_type = null,
        is_not_out = false
    } = req.body;

    if (!player_id) {
        return res.status(400).json({
            message: "Player ID is required"
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO batting_performances
                (innings_id, player_id, runs, balls_faced, fours,
                 sixes, dismissal_type, is_not_out)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [
                inningsId,
                player_id,
                runs,
                balls_faced,
                fours,
                sixes,
                dismissal_type,
                is_not_out
            ]
        );

        res.status(201).json({
            message: "Batting performance added successfully",
            performance: result.rows[0]
        });

    } catch (error) {
        console.error("Add batting performance error:", error);

        if (error.code === "23503") {
            return res.status(400).json({
                message: "Invalid innings ID or player ID"
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                message: "A batting record for this player may already exist in this innings"
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "Batting values violate a database constraint",
                detail: error.message
            });
        }

        res.status(500).json({ message: "Server error" });
    }
};

// ADD BOWLING PERFORMANCE
// POST /api/scorecards/innings/:inningsId/bowling
const addBowlingPerformance = async (req, res) => {
    const { inningsId } = req.params;
    const {
        player_id,
        legal_balls = 0,
        maidens = 0,
        runs_conceded = 0,
        wickets = 0,
        wides = 0,
        no_balls = 0
    } = req.body;

    if (!player_id) {
        return res.status(400).json({
            message: "Player ID is required"
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO bowling_performances
                (innings_id, player_id, legal_balls, maidens,
                 runs_conceded, wickets, wides, no_balls)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [
                inningsId,
                player_id,
                legal_balls,
                maidens,
                runs_conceded,
                wickets,
                wides,
                no_balls
            ]
        );

        res.status(201).json({
            message: "Bowling performance added successfully",
            performance: result.rows[0]
        });

    } catch (error) {
        console.error("Add bowling performance error:", error);

        if (error.code === "23503") {
            return res.status(400).json({
                message: "Invalid innings ID or player ID"
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                message: "A bowling record for this player may already exist in this innings"
            });
        }

        if (error.code === "23514") {
            return res.status(400).json({
                message: "Bowling values violate a database constraint",
                detail: error.message
            });
        }

        res.status(500).json({ message: "Server error" });
    }
};

// UPDATE INNINGS TOTALS
// PUT /api/scorecards/innings/:inningsId/totals

const updateInningsTotals = async (req, res) => {
    const { inningsId } = req.params;

    const {
        total_runs,
        wickets,
        legal_balls,
        extras
    } = req.body;

    if (
        total_runs === undefined ||
        wickets === undefined ||
        legal_balls === undefined ||
        extras === undefined
    ) {
        return res.status(400).json({
            message: "Total runs, wickets, legal balls and extras are required"
        });
    }

    try {
        const result = await pool.query(
            `UPDATE innings
             SET total_runs = $1,
                 wickets = $2,
                 legal_balls = $3,
                 extras = $4
             WHERE innings_id = $5
             RETURNING *`,
            [
                total_runs,
                wickets,
                legal_balls,
                extras,
                inningsId
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Innings not found"
            });
        }

        const innings = result.rows[0];

        // Broadcast only after the database update succeeds.
        broadcastLiveScore(
            req,
            innings.match_id,
            innings.innings_id
        );

        res.json({
            message: "Innings totals updated successfully",
            innings
        });

    } catch (error) {
        console.error("Update innings totals error:", error);

        if (error.code === "23514") {
            return res.status(400).json({
                message: "Totals violate a database constraint",
                detail: error.message
            });
        }

        res.status(500).json({
            message: "Server error"
        });
    }
};


// GET COMPLETE MATCH SCORECARD
// GET /api/scorecards/matches/:matchId
const getMatchScorecard = async (req, res) => {
    const { matchId } = req.params;

    try {
        const matchResult = await pool.query(
            `SELECT
                m.match_id,
                m.match_date,
                m.match_status,
                m.result_description,
                f.format_name
             FROM matches m
             JOIN cricket_formats f ON m.format_id = f.format_id
             WHERE m.match_id = $1`,
            [matchId]
        );

        if (matchResult.rows.length === 0) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const inningsResult = await pool.query(
            `SELECT
                i.*,
                bt.team_name AS batting_team,
                bw.team_name AS bowling_team
             FROM innings i
             JOIN teams bt ON i.batting_team_id = bt.team_id
             JOIN teams bw ON i.bowling_team_id = bw.team_id
             WHERE i.match_id = $1
             ORDER BY i.innings_number`,
            [matchId]
        );

        const scorecard = [];

        for (const inning of inningsResult.rows) {
            const battingResult = await pool.query(
                `SELECT
                    p.player_id,
                    p.full_name,
                    bp.runs,
                    bp.balls_faced,
                    bp.fours,
                    bp.sixes,
                    bp.dismissal_type,
                    bp.is_not_out
                 FROM batting_performances bp
                 JOIN players p ON bp.player_id = p.player_id
                 WHERE bp.innings_id = $1
                 ORDER BY bp.batting_id`,
                [inning.innings_id]
            );

            const bowlingResult = await pool.query(
                `SELECT
                    p.player_id,
                    p.full_name,
                    bp.legal_balls,
                    bp.maidens,
                    bp.runs_conceded,
                    bp.wickets,
                    bp.wides,
                    bp.no_balls
                 FROM bowling_performances bp
                 JOIN players p ON bp.player_id = p.player_id
                 WHERE bp.innings_id = $1
                 ORDER BY bp.bowling_id`,
                [inning.innings_id]
            );

            scorecard.push({
                ...inning,
                batting: battingResult.rows,
                bowling: bowlingResult.rows
            });
        }

        res.json({
            match: matchResult.rows[0],
            innings: scorecard
        });

    } catch (error) {
        console.error("Get scorecard error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

module.exports = {
    createInnings,
    addBattingPerformance,
    addBowlingPerformance,
    updateInningsTotals,
    getMatchScorecard
};
