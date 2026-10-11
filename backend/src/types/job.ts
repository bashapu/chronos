export type JobStatus = "pending" | "cancelled";

export interface Job {
    id: string;
    name: string;
    description: string | null;
    status: JobStatus;
    priority: number;
    scheduledAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}