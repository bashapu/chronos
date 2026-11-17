
/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
  pgm.createTable("job_execution_logs", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    job_id: {
      type: "uuid",
      notNull: true,
      references: "jobs",
      onDelete: "CASCADE",
    },
    attempt_number: {
      type: "integer",
      notNull: true,
    },
    status: {
      type: "varchar(20)",
      notNull: true,
    },
    started_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    finished_at: {
      type: "timestamptz",
    },
    duration_ms: {
      type: "integer",
    },
    error_message: {
      type: "text",
    },
  });

  pgm.addConstraint("job_execution_logs", "job_execution_logs_attempt_number_check", {
    check: "attempt_number > 0",
  });

  pgm.addConstraint("job_execution_logs", "job_execution_logs_status_check", {
    check: "status IN ('running', 'completed', 'failed')",
  });

  pgm.createIndex("job_execution_logs", ["job_id", "started_at"]);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropTable("job_execution_logs");
};
