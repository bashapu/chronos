import express from "express";
import cors from "cors";
import healthRoutes from "./routes/health.routes.js";
import jobRoutes from "./routes/jobs.routes.js";

const app = express();

const allowedOrigins = [
    "http://localhost:5173",
    process.env.FRONTEND_URL,
].filter((origin): origin is string => Boolean(origin));

app.use(
    cors({
        origin: allowedOrigins,
    }),
);

app.use(express.json());

app.use("/api", healthRoutes);
app.use("/api", jobRoutes);

export default app;