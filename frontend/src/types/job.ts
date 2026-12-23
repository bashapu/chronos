
export type JobStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface Job {
  id: string;
  name: string;
  description: string | null;
  status: JobStatus;
  priority: number;
  scheduledAt: string | null;
  recurrence: string | null;
  createdAt: string;
  updatedAt: string;
}
