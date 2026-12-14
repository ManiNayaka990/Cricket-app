
const express = require("express");
const cors = require("cors");
const pool = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const testRoutes = require("./routes/testRoutes");
const userRoutes = require("./routes/userRoutes");
const countryRoutes = require("./routes/countryRoutes");
const playerRoutes = require("./routes/playerRoutes");
const teamRoutes = require("./routes/teamRoutes");
const tournamentRoutes = require("./routes/tournamentRoutes");
const matchRoutes = require("./routes/matchRoutes");
const scorecardRoutes = require("./routes/scorecardRoutes");
const auctionRoutes = require("./routes/auctionRoutes");

const http = require("http");
const initializePollSocket = require("./sockets/pollSocket");

const auctionRoutes = require("./routes/auctionRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");


const { closeExpiredPolls } = require("./services/pollService");

require("dotenv").config();

const app = express();


// Authentication routes
app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/test", testRoutes);
app.use("/api/users", userRoutes);
app.use("/api/countries", countryRoutes);
app.use("/api/players", playerRoutes);
app.use("/api/teams", teamRoutes);

app.use("/api/tournaments", tournamentRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/scorecards", scorecardRoutes);
app.use("/api/auctions", auctionRoutes);
// Mount routes
app.use("/api/auctions", auctionRoutes);
app.use("/api/analytics", analyticsRoutes);


// Automatically close expired polls.
async function runPollClosure() {
    try {
        const closedPolls = await closeExpiredPolls();

        closedPolls.forEach((poll) => {
            console.log(
                `Poll closed automatically: ${poll.poll_name} (ID: ${poll.poll_id})`
            );
        });
    } catch (error) {
        console.error("Automatic poll closure failed:", error);
    }
}

// Check immediately when the server starts.
runPollClosure();

// Check every 60 seconds.
setInterval(runPollClosure, 60 * 1000);

// Test route
app.get("/", (req, res) => {
    res.send("CricketVerse Backend is running!");
});

// Test PostgreSQL connection
app.get("/api/test-db", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT current_database(), NOW()"
        );

        res.json({
            message: "Database connected successfully",
            database: result.rows[0].current_database,
            time: result.rows[0].now
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

const PORT = process.env.PORT || 5000;

// Create HTTP server.
const httpServer = http.createServer(app);

// Attach Socket.IO.
const io = initializePollSocket(httpServer);

// Make Socket.IO available to controllers.
app.set("io", io);

// Start server.
httpServer.listen(PORT, () => {
    console.log(`CricketVerse server running on port ${PORT}`);
});

