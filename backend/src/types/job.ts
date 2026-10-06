export type JobStatus = "pending";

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