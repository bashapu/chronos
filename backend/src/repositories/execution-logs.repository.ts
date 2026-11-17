
import { randomUUID } from "node:crypto";
import { pool } from "../config/database.js";

export type ExecutionStatus = "running" | "completed" | "failed";

interface CreateExecutionLogInput {
    jobId: string;
    attemptNumber: number;
}

export interface ExecutionLog {
    id: string;
    jobId: string;
    attemptNumber: number;
    status: ExecutionStatus;
    startedAt: Date;
    finishedAt: Date | null;
    durationMs: number | null;
    errorMessage: string | null;
}

export async function createExecutionLog(
    input: CreateExecutionLogInput,
): Promise<string> {
    const id = randomUUID();

    await pool.query(
        `
        INSERT INTO job_execution_logs (
            id,
            job_id,
            attempt_number,
            status
        )
        VALUES ($1, $2, $3, 'running')
        `,
        [id, input.jobId, input.attemptNumber],
    );

    return id;
}

export async function completeExecutionLog(
    id: string,
    durationMs: number,
): Promise<void> {
    await pool.query(
        `
        UPDATE job_execution_logs
        SET
            status = 'completed',
            finished_at = NOW(),
            duration_ms = $2,
            error_message = NULL
        WHERE id = $1
        `,
        [id, durationMs],
    );
}

export async function failExecutionLog(
    id: string,
    durationMs: number,
    errorMessage: string,
): Promise<void> {
    await pool.query(
        `
        UPDATE job_execution_logs
        SET
            status = 'failed',
            finished_at = NOW(),
            duration_ms = $2,
            error_message = $3
        WHERE id = $1
        `,
        [id, durationMs, errorMessage],
    );
}
