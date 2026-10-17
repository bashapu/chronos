import "dotenv/config";
import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";

interface JobPayLoad {
    message?: string;
}

const worker = new Worker<JobPayLoad>(
    "chronos-jobs",
    async (job) => {
        console.log(`Processing job ${job.id}`);
        console.log("Job name:", job.name);
        console.log("Job data:", job.data);

        //Temp handler for verifying the queue/worker connection.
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

console.log("ChronOs worker started");