
import express from "express";
import cors from "cors";
import healthRoutes from "./routes/health.routes.js";
import jobRoutes from "./routes/jobs.routes.js";

const app = express();

app.use(
    cors({
        origin: "http://localhost:5173",
    }),
);

app.use(express.json());

app.use("/api", healthRoutes);
app.use("/api", jobRoutes);

export default app;
