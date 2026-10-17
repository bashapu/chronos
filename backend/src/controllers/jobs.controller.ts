import type { Request, Response } from "express";
import { 
    createJob, 
    findJobById,
    findJobs,
    cancelJob,
    rescheduleJob
 } from "../repositories/jobs.repository";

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

        const allowedRecurrences = [
            "hourly",
            "daily",
            "weekly",
            "monthly",
        ] as const;

        const recurrence = req.body.recurrence;

        if (
            recurrence != undefined &&
            recurrence != null &&
            !allowedRecurrences.includes(recurrence)
        ) {
            res.status(400).json({
                error: "recurrence must be hourly, daily, weekly, monthly, or null",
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

export async function listJobsController(
    _req: Request,
    res: Response,
) {
    try {
        const jobs = await findJobs();

        res.status(200).json(jobs);
    }
    catch (error) {
        console.error("Failed to retrieve jobs:", error);

        res.status(500).json({
            error: "Failed to retrieve jobs",
        });
    }
}

export async function cancelJobController(
    req: Request,
    res: Response,
) {
    try {
        const { id } = req.params;

        if (typeof id !== "string") {
            res.status(400).json({
                error: "Invalid Job ID",
            });

            return;
        }

        const job = await cancelJob(id);

        if (!job) {
            res.status(404).json({
                error: "Job not found or cannot be cancelled",
            });

            return;
        }

        res.status(200).json(job);
    }
    catch(error) {
        console.error("Failed to cancel job:", error);

        res.status(500).json({
            error: "Failed to cancel job",
        });
    }
}

export async function rescheduleJobController(
    req: Request,
    res: Response,
) {
    try {
        const { id } = req.params;
        const { scheduledAt } = req.body;

        if (typeof id !== "string") {
            res.status(400).json({
                error: "Invalid job ID",
            });

            return;
        }

        if (typeof scheduledAt !== "string") {
            res.status(400).json({
                error: "scheduledAt is required",
            });

            return;
        }

        const parsedScheduledAt = new Date(scheduledAt);

        if (Number.isNaN(parsedScheduledAt.getTime())) {
            res.status(400).json({
                error: "Invalid scheduledAt date",
            });

            return;
        }


        const job = await rescheduleJob(id, parsedScheduledAt);

        if (!job) {
            res.status(404).json({
                error: "Job not found or cannot be rescheduled",
            });

            return;
        }

        res.status(200).json(job);
    }
    catch (error) {
        console.error("Failed to reschedule job:", error);

        res.status(500).json({
            error: "Failed to reschedule job",
        });
    }
}