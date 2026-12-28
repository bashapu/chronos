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

export async function scheduleOneTimeJob(job: Job): Promise<void> {
    if (job.recurrence) {
        return;
    }

    const scheduledTime = job.scheduledAt
        ? new Date(job.scheduledAt).getTime()
        : Date.now();

    const delay = Math.max(0, scheduledTime - Date.now());

    console.log("Scheduling one-time job:", job.id);

    const queuedJob = await jobsQueue.add(
        job.name,
        {
            jobId: job.id,
            description: job.description,
        },
        {
            jobId: `chronos-once-${job.id}`,
            delay,
            attempts: 3,
            backoff: {
                type: "exponential",
                delay: 1000,
            },
            removeOnComplete: 1000,
            removeOnFail: false,
        },
    );

    console.log("BullMQ job added:", queuedJob.id);
}

export async function cancelOneTimeJob(jobId: string): Promise<void> {
    const queueJob = await jobsQueue.getJob(`chronos-once-${jobId}`);

    if (!queueJob) {
        return;
    }

    const state = await queueJob.getState();

    if (state === "delayed" || state === "waiting") {
        await queueJob.remove();
    }
}

export async function rescheduleOneTimeJob(job: Job): Promise<void> {
    if (job.recurrence) {
        throw new Error("Recurring jobs cannot be rescheduled as one-time jobs");
    }

    const queueJobId = `chronos-once-${job.id}`;
    const queueJob = await jobsQueue.getJob(queueJobId);

    if (!queueJob) {
        await scheduleOneTimeJob(job);
        return;
    }

    const state = await queueJob.getState();

    if (state !== "delayed") {
        throw new Error(`Cannot reschedule a queue job in state ${state}`);
    }

    const scheduledTime = job.scheduledAt
        ? new Date(job.scheduledAt).getTime()
        : Date.now();

    await queueJob.changeDelay(Math.max(0, scheduledTime - Date.now()));
}
