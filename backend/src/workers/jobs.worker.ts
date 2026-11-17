import "dotenv/config";
import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import { findJobById } from "../repositories/jobs.repository";

interface JobPayLoad {
    jobId?: string;
    description?: string | null;
    message?: string;
}

const worker = new Worker<JobPayLoad>(
    "chronos-jobs",
    async (job) => {
        console.log(`Processing job ${job.id}`);
        console.log("Job name:", job.name);
        console.log("Job data:", job.data);

        // Check the parent database job before processing its occurrence.
        if (job.data.jobId) {
            const parentJob = await findJobById(job.data.jobId);

            if (!parentJob || parentJob.status !== "pending") {
                console.log(
                    `Skipping job ${job.id}: parent job is missing or not pending.`,
                );

                return {
                    success: true,
                    skipped: true,
                    reason: "Parent job is missing or cancelled",
                };
            }
        }

        // Temporary handler until actual job execution is implemented.
        console.log("Job processed successfully.");

        return {
            success: true,
            processedAt: new Date().toISOString(),
        };
    },
    {
        connection: redisConnection,
        concurrency: 5,
    },
);

worker.on("completed", (job, result) => {
    console.log(`Job ${job.id} completed`, result);
});

worker.on("failed", (job, error) => {
    console.error(`Job ${job?.id ?? "unknown"} failed:`, error.message);
});

worker.on("error", (error) => {
    console.error("BullMQ worker error:", error);
});

async function shutdown() {
    console.log("Shutting down ChronOS worker...");
    await worker.close();
    process.exit(0);
}

process.on("SIGINT", () => {
    void shutdown();
});

process.on("SIGTERM", () => {
    void shutdown();
});

console.log("ChronOS worker started");