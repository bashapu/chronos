import express from "express";
import healthRoutes from "./routes/health.routes.js";
import jobRoutes from "./routes/jobs.routes.js";

const app = express();

app.use(express.json());

app.use("/api", healthRoutes);
app.use("/api", jobRoutes);

export default app;