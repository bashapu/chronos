import type { Job } from "../types/job";
import { jobsQueue } from "../queues/job.queue";

const recurrencePatterns = {
    hourly: "0 0 * * * *",
    daily: "0 0 0 * * *",
    weekly: "0 0 0 * * 0",
    monthly: "0 0 0 1 * *",
} as const;

export async function scheduleRecurringJob(job: Job): Promise<void> {
    if (!job.recurrence) {
        return;
    }

    await jobsQueue.upsertJobScheduler(
        `chronos-job-${job.id}`,
        {
            pattern: recurrencePatterns[job.recurrence],
            tz: "UTC",
        },
        {
            name: job.name,
            data: {
                jobId: job.id,
                description: job.description,
            },
            opts: {
                attempts: 3,
                backoff: {
                    type: "exponential",
                    delay: 1000,
                },
                removeOnComplete: 1000,
                removeOnFail: false,
            },
        },
    );
}