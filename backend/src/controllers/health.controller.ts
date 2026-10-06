import type { Request, Response } from "express";
import { pool } from "../config/database.js";

export async function getHealth(_req: Request, res: Response) {
    try {
        await pool.query("SELECT 1");

        res.status(200).json({
            status: "ok",
            service: "chronos-api",
            database: "connected",
        });
    }
    catch (error) {
        console.error("Database health check failed:", error);

        res.status(503).json({
            status: "error",
            service: "chronos-api",
            database: "disconnected",
        });
    }
}