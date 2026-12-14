
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

function initializePollSocket(httpServer) {
    const io = new Server(httpServer, {
        cors: {
            origin: process.env.FRONTEND_URL || "http://localhost:5173",
            methods: ["GET", "POST"]
        }
    });

    // Authenticate socket connections using the existing JWT.
    io.use((socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (!token) {
                return next(new Error("Authentication token required"));
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            socket.user = {
                user_id: decoded.user_id,
                role: decoded.role
            };

            next();
        } catch (error) {
            next(new Error("Invalid or expired token"));
        }
    });

    io.on("connection", (socket) => {
        console.log(
            `Socket connected: user ${socket.user.user_id}`
        );

        // Join a live cricket match room.
        socket.on("join-match", async (matchId, callback) => {
            try {
                if (!/^[1-9]\d*$/.test(String(matchId))) {
                    return callback?.({
                        success: false,
                        message: "Invalid match ID"
                    });
                }
                if (typeof callback === "function") {
                    callback({
                        success: true,
                        message: "Joined live match",
                        match_id: Number(matchId),
                        match_status: result.rows[0].match_status
                    });
                }

                const result = await pool.query(`
                    SELECT match_id, match_status
                    FROM matches
                    WHERE match_id = $1
                `, [matchId]);

                if (!result.rows.length) {
                    return callback?.({
                        success: false,
                        message: "Match not found"
                    });
                }

                await socket.join(`match-${matchId}`);

                callback?.({
                    success: true,
                    message: "Joined live match",
                    match_id: Number(matchId),
                    match_status: result.rows[0].match_status
                });

            } catch (error) {
                console.error("Join match error:", error);

                callback?.({
                    success: false,
                    message: "Could not join match"
                });
            }
        });

        // Leave a live cricket match room.
        socket.on("leave-match", async (matchId) => {
            if (/^[1-9]\d*$/.test(String(matchId))) {
                await socket.leave(`match-${matchId}`);
            }
        });

        // Join a poll-specific room.
        socket.on("join-poll", async (pollId, callback) => {
            try {
                if (typeof callback === "function") {
                    callback({
                        success: true,
                        message: "Joined live match",
                        match_id: Number(matchId),
                        match_status: result.rows[0].match_status
                    });
                }
                if (
                    !/^[1-9]\d*$/.test(String(pollId))
                ) {
                    return callback?.({
                        success: false,
                        message: "Invalid poll ID"
                    });
                }

                const result = await pool.query(`
                    SELECT poll_id
                    FROM bidding_polls
                    WHERE poll_id = $1
                `, [pollId]);

                if (!result.rows.length) {
                    return callback?.({
                        success: false,
                        message: "Poll not found"
                    });
                }

                const room = `poll-${pollId}`;

                // Avoid duplicate room joins.
                await socket.join(room);

                callback?.({
                    success: true,
                    message: "Joined poll successfully",
                    poll_id: Number(pollId)
                });

            } catch (error) {
                console.error("Join poll socket error:", error);

                callback?.({
                    success: false,
                    message: "Could not join poll"
                });
            }
        });

        // Leave a poll room.
        socket.on("leave-poll", async (pollId) => {
            if (/^[1-9]\d*$/.test(String(pollId))) {
                await socket.leave(`poll-${pollId}`);
            }
        });

        socket.on("disconnect", () => {
            console.log(
                `Socket disconnected: user ${socket.user.user_id}`
            );
        });
    });

    return io;
}

module.exports = initializePollSocket;
