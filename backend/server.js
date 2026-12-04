require("dotenv").config();

const path = require("path");
const express = require("express");
const db = require("./config/database");
const authRoutes = require("./routes/authRoutes");
const taskRoutes = require("./routes/taskRoutes");
const memberRoutes = require("./routes/memberRoutes");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing. Copy .env.example to .env and set it.");
  process.exit(1);
}

const app = express();
const port = Number(process.env.PORT);

app.use(express.json());
// The same server also serves the frontend, so the browser talks to /api on the same origin (no CORS needed).
app.use(express.static(path.join(__dirname, "..", "frontend")));

app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/members", memberRoutes);

app.get("/api/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});

app.use((req, res) => {
  res.status(404).json({ error: "Route not found." });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: "Internal server error." });
});

db.query("SELECT 1")
  .then(() => {
    app.listen(port, () => {
      console.log(`StayPulse server listening on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Cannot connect to MySQL:", error.message);
    console.error("Check DB_HOST / DB_USER / DB_PASSWORD / DB_NAME in backend/.env and that the schema is imported.");
    process.exit(1);
  });