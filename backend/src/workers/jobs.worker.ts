import "dotenv/config";
import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import {
    findJobById,
    claimJobForExecution,
    updateJobStatus
 } from "../repositories/jobs.repository";
import {
    createExecutionLog,
    completeExecutionLog,
    failExecutionLog,
} from "../repositories/execution-logs.repository.js";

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

        // Execution logs require a valid database-backed parent job.
        let parentJob = null;

        if (job.data.jobId) {
            parentJob = await findJobById(job.data.jobId);
        }

        if (job.data.jobId && !parentJob) {
            console.log(
                `Skipping job ${job.id}: parent job does not exist.`,
            );

            return {
                success: true,
                skipped: true,
                reason: "Parent job does not exist",
            };
        }

        // Queue-only jobs without a database parent cannot be logged
        // because job_execution_logs.job_id is a required foreign key.
        if (!parentJob) {
            console.log("Job processed successfully.");

            return {
                success: true,
                processedAt: new Date().toISOString(),
            };
        }

        const startedAt = Date.now();
        let executionLogId: string | null = null;

        try {
            const wasClaimed = await claimJobForExecution(
                parentJob.id,
                job.attemptsMade > 0,
            );

            if (!wasClaimed) {
                console.log(
                    `Skipping job ${job.id}: parent job is not eligible for execution.`,
                );
                return {
                    success: true,
                    skipped: true,
                    reason: "Parent job is not eligible for execution",
                };
            }

            executionLogId = await createExecutionLog({
                jobId: parentJob.id,
                attemptNumber: job.attemptsMade + 1,
            });

            if (job.data.message === "TEST_EXECUTION_FAILURE") {
                throw new Error("Intentional failure for retry testing");
            }

            // Temporary handler until actual job execution is implemented.
            console.log("Job processed successfully.");

            await completeExecutionLog(
                executionLogId,
                Date.now() - startedAt,
            );

            await updateJobStatus(
                parentJob.id,
                parentJob.recurrence ? "pending" : "completed",
            );

            return {
                success: true,
                processedAt: new Date().toISOString(),
            };
        } catch (error) {
            const errorMessage =
                error instanceof Error
                    ? error.message
                    : String(error);

            if (executionLogId) {
                try {
                    await failExecutionLog(
                        executionLogId,
                        Date.now() - startedAt,
                        errorMessage,
                    );
                } catch (loggingError) {
                    console.error(
                        "Failed to update execution log:",
                        loggingError,
                    );
                }
            }

            const maxAttempts = job.opts.attempts ?? 1;
            const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;

            if (isFinalAttempt) {
                await updateJobStatus(
                    parentJob.id,
                    parentJob.recurrence ? "pending" : "failed",
                );
            }

            // Rethrowing is essential: BullMQ must see the failure
            // so its retry and exponential backoff policies still work.
            throw error;
        }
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
