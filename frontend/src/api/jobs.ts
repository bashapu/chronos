
import type { Job } from "../types/job";
import type { Execution } from "../types/execution";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "/api";

export async function fetchJobs(): Promise<Job[]> {
  const response = await fetch(`${API_BASE_URL}/jobs`);

  if (!response.ok) {
    throw new Error(`Failed to fetch jobs: HTTP ${response.status}`);
  }

  const data: unknown = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("Invalid API response: expected an array of jobs");
  }

  return data as Job[];
}


export async function fetchJobExecutions(
  jobId: string,
): Promise<Execution[]> {
  const response = await fetch(
    `${API_BASE_URL}/jobs/${encodeURIComponent(jobId)}/executions`,
  );

  if (!response.ok) {
    throw new Error(
      `Failed to fetch job executions: HTTP ${response.status}`,
    );
  }

  const data: unknown = await response.json();

  if (!Array.isArray(data)) {
    throw new Error(
      "Invalid API response: expected an array of executions",
    );
  }

  return data as Execution[];
}


export interface CreateJobInput {
  name: string;
  description?: string;
  priority?: number;
  scheduledAt?: string;
  recurrence?: "hourly" | "daily" | "weekly" | "monthly" | null;
}

export async function createJob(input: CreateJobInput): Promise<Job> {
  const response = await fetch(`${API_BASE_URL}/jobs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    let message = `Failed to create job: HTTP ${response.status}`;

    try {
      const data: unknown = await response.json();

      if (
        typeof data === "object" &&
        data !== null &&
        "error" in data &&
        typeof data.error === "string"
      ) {
        message = data.error;
      }
    } catch {
      // Keep the HTTP error message if the response isn't JSON.
    }

    throw new Error(message);
  }

  return (await response.json()) as Job;
}
