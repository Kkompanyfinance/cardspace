import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import authRoutes from "./src/routes/auth.js";
import cardRoutes from "./src/routes/cards.js";
import transactionRoutes from "./src/routes/transactions.js";
import webhookRoutes from "./src/routes/webhooks.js";
import blockchainRoutes from "./src/routes/blockchain.js";
import fundingRoutes from "./src/routes/funding.js";
import { requireAuth } from "./src/middleware/auth.js";
import { checkLithicConnection, issuerConfigured } from "./src/services/issuer.js";

const app = express();
const port = Number(process.env.PORT || 3000);
const host = "0.0.0.0";
let issuerConnection = "not_configured";

app.disable("x-powered-by");
app.set("trust proxy", process.env.TRUST_PROXY === "true" ? 1 : false);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: (process.env.APP_ORIGIN || "http://localhost:3000").split(",").map((value) => value.trim()),
  credentials: true
}));
app.use("/webhooks", express.raw({ type: "application/json", limit: "256kb" }), webhookRoutes);
app.use(express.json({ limit: "32kb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.use(express.static("public"));

app.get("/healthz", (_req, res) => res.status(200).json({ ok: true, service: "cardspace-api" }));

app.get("/api/health", (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    ok: databaseReady,
    service: "virtual-card-platform",
    database: databaseReady ? "connected" : "disconnected",
    issuer: process.env.ISSUER_PROVIDER || "lithic",
    issuerConfigured: issuerConfigured(),
    issuerConnection,
    environment: process.env.LITHIC_ENV || "sandbox",
    liveIssuingReady: process.env.LITHIC_ENV === "production" && issuerConfigured(),
    apiBaseUrl: process.env.LITHIC_ENV === "production" ? "https://api.lithic.com/v1" : "https://sandbox.lithic.com/v1",
    note: "Production issuance requires issuer approval, verified account holders, and required compliance sign-off."
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/cards", requireAuth, cardRoutes);
app.use("/api/transactions", requireAuth, transactionRoutes);
app.use("/api/blockchain", requireAuth, blockchainRoutes);
app.use("/api/funding", requireAuth, fundingRoutes);

app.use((err, _req, res, _next) => {
  console.error("Request error:", err.message);
  res.status(err.status || 500).json({ error: err.expose ? err.message : "Internal server error" });
});

let retryTimer;
async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    console.log("MongoDB Atlas connection established.");
  } catch (err) {
    const code = err?.code ? ` code=${err.code}` : "";
    console.error(`MongoDB connection failed (${err?.name || "Error"}${code}). Check the Atlas database username/password, authSource, URI-encode special password characters, and Atlas Network Access allowlist. The connection string is not logged.`);
    if (!retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        void connectDatabase();
      }, 15000);
      retryTimer.unref?.();
    }
  }
}
mongoose.connection.on("disconnected", () => console.warn("MongoDB connection disconnected."));
mongoose.connection.on("error", (err) => {
  const code = err?.code ? ` code=${err.code}` : "";
  console.error(`MongoDB runtime error (${err?.name || "Error"}${code}). Connection details are redacted.`);
});

function start() {
  if (!["sandbox", "production"].includes(process.env.LITHIC_ENV || "sandbox")) {
    throw new Error("LITHIC_ENV must be either sandbox or production.");
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
  }
  if (process.env.LITHIC_ENV === "production" && !(process.env.LITHIC_PROGRAM_APPROVED === "true" && process.env.ENABLE_LIVE_ISSUING === "true")) {
    throw new Error("Production card issuing is locked. Confirm written Lithic program approval before setting LITHIC_PROGRAM_APPROVED and ENABLE_LIVE_ISSUING.");
  }
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required. Configure a private MongoDB database before starting the API.");
  }

  const server = app.listen(port, host, () => {
    console.log(`Cardspace API listening on ${host}:${port}.`);
  });
  server.on("error", (err) => {
    console.error("HTTP server failed to bind:", err.message);
    process.exit(1);
  });

  // Start accepting HTTP traffic before the database handshake. A bad Atlas
  // credential must not prevent Render from detecting the assigned HTTP port.
  void connectDatabase();

  if (issuerConfigured()) {
    void checkLithicConnection()
      .then(() => { issuerConnection = "authenticated"; console.log("Lithic Sandbox API authentication succeeded."); })
      .catch((err) => {
        issuerConnection = err?.status === 401 ? "authentication_failed" : "check_failed";
        console.error(`Lithic Sandbox API check failed (HTTP ${err?.status || "network"}). API key value is redacted.`);
      });
  } else {
    issuerConnection = process.env.LITHIC_API_KEY ? "configuration_incomplete" : "missing_api_key";
    console.warn("Lithic Sandbox check skipped: LITHIC_API_KEY or issuer configuration is missing.");
  }
}
start();
