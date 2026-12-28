import { randomUUID } from "node:crypto";
import { pool } from "../config/database.js";
import type { Job , JobRecurrence } from "../types/job.js";

interface CreateJobInput {
    name: string;
    description?: string;
    priority?: number;
    scheduledAt?: Date;
    recurrence?: JobRecurrence | null;
}

function mapRowToJob(row: Record<string, unknown>): Job {
    return {
        id: row.id as string,
        name: row.name as string,
        description: row.description as string | null,
        status: row.status as Job["status"],
        priority: row.priority as number,
        scheduledAt: row.scheduled_at as Date | null,
        recurrence: row.recurrence as JobRecurrence | null,
        createdAt: row.created_at as Date,
        updatedAt: row.updated_at as Date,
    };
}

//Create a Job
export async function createJob(input: CreateJobInput): Promise<Job> {
    const id = randomUUID();

    const result = await pool.query(
        `
        INSERT INTO jobs (
            id,
            name,
            description,
            priority,
            scheduled_at,
            recurrence
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING
            id,
            name,
            description,
            status,
            priority,
            scheduled_at,
            recurrence,
            created_at,
            updated_at
        `,
        [
            id,
            input.name,
            input.description ?? null,
            input.priority ?? 0,
            input.scheduledAt ?? null,
            input.recurrence ?? null,
            
        ],
    );

    return mapRowToJob(result.rows[0]);
}

//Get a Job based on id
export async function findJobById(id: string): Promise<Job | null> {
    const result = await pool.query(
        `
        SELECT
            id,
            name,
            description,
            status,
            priority,
            scheduled_at,
            recurrence,
            created_at,
            updated_at
        FROM jobs
        WHERE id = $1
        `,
        [id],
    );

    if (result.rows.length === 0) {
        return null;
    }

    return mapRowToJob(result.rows[0]);
}

//Find all the Jobs
export async function findJobs(): Promise<Job[]> {
    const result = await pool.query(
        `
        SELECT
            id,
            name,
            description,
            status,
            priority,
            scheduled_at,
            recurrence,
            created_at,
            updated_at
        FROM jobs
        ORDER BY created_at DESC
        `,
    );

    return result.rows.map(mapRowToJob);
}

//Cancelling the Job
export async function cancelJob(id: string): Promise<Job | null> {
    const result = await pool.query(
        `
        UPDATE jobs
        SET
            status = 'cancelled',
            updated_at = NOW()
        WHERE id = $1
            AND status = 'pending'
        RETURNING
            id,
            name,
            description,
            status,
            priority,
            scheduled_at,
            recurrence,
            created_at,
            updated_at
        `,
        [id],
    );

    if (result.rows.length === 0) {
        return null;
    }

    return mapRowToJob(result.rows[0]);
}

// Job Rescheduling
export async function rescheduleJob(
    id: string,
    scheduledAt: Date,
): Promise<Job | null> {
    const result = await pool.query(
        `
        UPDATE jobs
        SET
            scheduled_at = $1,
            updated_at = NOW()
        WHERE id = $2
            AND status = 'pending'
            AND recurrence IS NULL
        RETURNING
            id,
            name,
            description,
            status,
            priority,
            scheduled_at,
            recurrence,
            created_at,
            updated_at
        `,
        [scheduledAt, id],
    );

    if (result.rows.length === 0) {
        return null;
    }

    return mapRowToJob(result.rows[0]);
}

export async function updateJobStatus(
    id: string,
    status: Job["status"],
): Promise<Job | null> {
    const result = await pool.query(
        `
        UPDATE jobs
        SET
            status = $1,
            updated_at = NOW()
        WHERE id = $2
        RETURNING
            id,
            name,
            description,
            status,
            priority,
            scheduled_at,
            recurrence,
            created_at,
            updated_at
        `,
        [status, id],
    );

    if (result.rows.length === 0) {
        return null;
    }

    return mapRowToJob(result.rows[0]);
}

export async function claimJobForExecution(
    id: string,
    isRetry: boolean,
): Promise<boolean> {
    const result = await pool.query(
        `
        UPDATE jobs
        SET
            status = 'running',
            updated_at = NOW()
        WHERE id = $1
            AND (
                status = 'pending'
                OR ($2::boolean AND status = 'running')
            )
        RETURNING id
        `,
        [id, isRetry],
    );

    return result.rows.length > 0;
}
