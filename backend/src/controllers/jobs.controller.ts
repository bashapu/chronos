import type { Request, Response } from "express";
import { createJob, findJobById } from "../repositories/jobs.repository";

export async function createJobController(
    req: Request,
    res: Response,
) {
    try {
        const { name, description, priority, scheduledAt } = req.body;

        if (!name || typeof name !== "string") {
            res.status(400).json({
                error: "Job name is required",
            });

            return;
        }

        const job = await createJob({
            name,
            description,
            priority,
            scheduledAt: scheduledAt
                ? new Date(scheduledAt)
                : undefined,
        });

        res.status(201).json(job);
    }
    catch (error) {
        console.error("Failed to create job:", error);

        res.status(500).json({
            error: "Failed to create job",
        });
    }
}

export async function getJobController(
    req: Request,
    res: Response,
) {
    try {
        const { id } = req.params;

        if (typeof id !== "string") {
            res.status(400).json({
                error: "Invalid job ID",
            });

            return;
        }

        const job = await findJobById(id);

        if (!job) {
            res.status(404).json({
                error: "Job not found",
            });

            return;
        }

        res.status(200).json(job);
    }
    catch (error) {
        console.error("Failed to retrieve job:", error);

        res.status(500).json({
            error: "Failed to retrieve job",
        });
    }
}