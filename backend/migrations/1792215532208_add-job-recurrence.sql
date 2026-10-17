-- Up Migration
ALTER TABLE jobs
ADD COLUMN recurrence VARCHAR(20);

ALTER TABLE jobs
ADD CONSTRAINT jobs_recurrence_check
CHECK (
    recurrence IS NULL
    or recurrence IN ('hourly', 'daily', 'weekly', 'monthly')
);
-- Down Migration