import { randomUUID } from "node:crypto";
import { pool } from "../config/database.js";
import type { Job } from "../types/job.js";

interface CreateJobInput {
    name: string;
    description?: string;
    priority?: number;
    scheduledAt?: Date;
}

function mapRowToJob(row: Record<string, unknown>): Job {
    return {
        id: row.id as string,
        name: row.name as string,
        description: row.description as string | null,
        status: row.status as "pending",
        priority: row.priority as number,
        scheduledAt: row.scheduled_at as Date | null,
        createdAt: row.created_at as Date,
        updatedAt: row.updated_at as Date,
    };
}

export async function createJob(input: CreateJobInput): Promise<Job> {
    const id = randomUUID();

    const result = await pool.query(
        `
        INSERT INTO jobs (
            id,
            name,
            description,
            priority,
            scheduled_at
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
            id,
            name,
            description,
            status,
            priority,
            scheduled_at,
            created_at,
            updated_at
        `,
        [
            id,
            input.name,
            input.description ?? null,
            input.priority ?? 0,
            input.scheduledAt ?? null,
        ],
    );

    return mapRowToJob(result.rows[0]);
}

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