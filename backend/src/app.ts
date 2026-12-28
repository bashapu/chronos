import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import healthRoutes from "./routes/health.routes.js";
import jobRoutes from "./routes/jobs.routes.js";

const app = express();
const openApiDocument = JSON.parse(
    readFileSync(resolve(process.cwd(), "openapi.json"), "utf8"),
);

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

app.get("/api/openapi.json", (_req, res) => {
    res.json(openApiDocument);
});
app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
        customSiteTitle: "ChronOS API Reference",
    }),
);

app.use("/api", healthRoutes);
app.use("/api", jobRoutes);

export default app;
