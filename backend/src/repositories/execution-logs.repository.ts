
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

export async function findExecutionLogsByJobId(
    jobId: string,
): Promise<ExecutionLog[]> {
    const result = await pool.query(
        `
        SELECT
            id,
            job_id,
            attempt_number,
            status,
            started_at,
            finished_at,
            duration_ms,
            error_message
        FROM job_execution_logs
        WHERE job_id = $1
        ORDER BY started_at DESC
        `,
        [jobId],
    );

    return result.rows.map((row) => ({
        id: row.id as string,
        jobId: row.job_id as string,
        attemptNumber: row.attempt_number as number,
        status: row.status as ExecutionStatus,
        startedAt: row.started_at as Date,
        finishedAt: row.finished_at as Date | null,
        durationMs: row.duration_ms as number | null,
        errorMessage: row.error_message as string | null,
    }));
}
