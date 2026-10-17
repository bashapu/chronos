export type JobStatus = "pending" | "cancelled";

export type JobRecurrence = "hourly" | "daily" | "weekly" | "monthly";

export interface Job {
    id: string;
    name: string;
    description: string | null;
    status: JobStatus;
    priority: number;
    scheduledAt: Date | null;
    recurrence: JobRecurrence | null;
    createdAt: Date;
    updatedAt: Date;
}