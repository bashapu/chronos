import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import process from "node:process";
import { setTimeout as delayTimer } from "node:timers/promises";
import { fileURLToPath, URL } from "node:url";
import { after, before, test } from "node:test";
import { Queue } from "bullmq";
import appModule from "../dist/app.js";
import { pool } from "../dist/config/database.js";
import { redisConnection } from "../dist/config/redis.js";
import { jobsQueue as apiQueue } from "../dist/queues/job.queue.js";

const queue = new Queue("chronos-jobs", { connection: redisConnection });
const createdJobIds = new Set();
const queueJobIds = new Set();
const schedulerIds = new Set();
const backendDirectory = fileURLToPath(new URL("..", import.meta.url));
const app = appModule.default ?? appModule;

let server;
let workerProcess;
let baseUrl;

function delay(milliseconds) {
  return delayTimer(milliseconds);
}

async function api(path, options = {}) {
  const response = await globalThis.fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const body = await response.json();
  return { response, body };
}

async function createJob(input = {}) {
  const { response, body } = await api("/api/jobs", {
    method: "POST",
    body: JSON.stringify({ name: `Integration ${randomUUID()}`, ...input }),
  });

  assert.equal(response.status, 201, JSON.stringify(body));
  createdJobIds.add(body.id);
  return body;
}

async function waitFor(predicate, message, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const result = await predicate();

    if (result) {
      return result;
    }

    await delay(100);
  }

  assert.fail(message);
}

async function waitForJobStatus(jobId, expectedStatus) {
  return waitFor(async () => {
    const { response, body } = await api(`/api/jobs/${jobId}`);

    if (!response.ok) {
      return null;
    }

    return body.status === expectedStatus ? body : null;
  }, `Job ${jobId} did not reach ${expectedStatus}`);
}

async function waitForQueueJob(jobId, expectedState) {
  return waitFor(async () => {
    const job = await queue.getJob(jobId);

    if (!job || (await job.getState()) !== expectedState) {
      return null;
    }

    return job;
  }, `Queue job ${jobId} did not reach ${expectedState}`);
}

before(async () => {
  const databaseUrl = new URL(process.env.DATABASE_URL);
  const redisUrl = new URL(process.env.REDIS_URL);
  assert.equal(databaseUrl.pathname, "/chronos_test");
  assert.equal(redisUrl.port, "6380");

  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  workerProcess = spawn(
    process.execPath,
    ["dist/workers/jobs.worker.js"],
    {
      cwd: backendDirectory,
      env: process.env,
      stdio: ["ignore", "ignore", "pipe"],
    },
  );

  let workerError = "";
  workerProcess.stderr.setEncoding("utf8");
  workerProcess.stderr.on("data", (chunk) => {
    workerError += chunk;
  });

  await waitFor(async () => {
    if (workerProcess.exitCode !== null) {
      assert.fail(`Worker exited during startup: ${workerError}`);
    }

    return (await queue.getWorkers()).length === 1;
  }, "Worker did not register with the test queue");
});

after(async () => {
  for (const schedulerId of schedulerIds) {
    await queue.removeJobScheduler(schedulerId).catch(() => undefined);
  }

  for (const jobId of queueJobIds) {
    const job = await queue.getJob(jobId);
    if (job) {
      await job.remove().catch(() => undefined);
    }
  }

  if (workerProcess && workerProcess.exitCode === null) {
    const workerExited = once(workerProcess, "exit");
    workerProcess.kill("SIGTERM");
    await workerExited;
  }

  if (server) {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  if (createdJobIds.size > 0) {
    await pool.query("DELETE FROM jobs WHERE id = ANY($1::uuid[])", [
      [...createdJobIds],
    ]);
  }

  await queue.close();
  await apiQueue.close();
  await pool.end();
});

test("health, validation, CRUD, and successful one-time execution", async () => {
  const health = await api("/api/health");
  assert.equal(health.response.status, 200);
  assert.equal(health.body.database, "connected");

  const invalid = await api("/api/jobs", {
    method: "POST",
    body: JSON.stringify({ name: "", recurrence: "yearly" }),
  });
  assert.equal(invalid.response.status, 400);

  const malformedId = await api("/api/jobs/not-a-uuid");
  assert.equal(malformedId.response.status, 400);
  const missingJob = await api("/api/jobs/00000000-0000-4000-8000-000000000000");
  assert.equal(missingJob.response.status, 404);

  const created = await createJob();
  const completed = await waitForJobStatus(created.id, "completed");
  assert.equal(completed.status, "completed");

  const retrieved = await api(`/api/jobs/${created.id}`);
  assert.equal(retrieved.response.status, 200);

  const listed = await api("/api/jobs");
  assert.equal(listed.response.status, 200);
  assert.ok(listed.body.some((job) => job.id === created.id));

  const executions = await api(`/api/jobs/${created.id}/executions`);
  assert.equal(executions.response.status, 200);
  assert.equal(executions.body.length, 1);
  assert.equal(executions.body[0].attemptNumber, 1);
  assert.equal(executions.body[0].status, "completed");
});

test("cancellation prevents a delayed one-time job from executing", async () => {
  const created = await createJob({
    scheduledAt: new Date(Date.now() + 60_000).toISOString(),
  });
  const queueJobId = `chronos-once-${created.id}`;
  queueJobIds.add(queueJobId);

  const cancelled = await api(`/api/jobs/${created.id}/cancel`, {
    method: "POST",
  });
  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.body.status, "cancelled");

  await delay(150);
  const executions = await api(`/api/jobs/${created.id}/executions`);
  assert.deepEqual(executions.body, []);
  assert.equal(await queue.getJob(queueJobId), undefined);
});

test("rescheduling updates both PostgreSQL and the delayed BullMQ job", async () => {
  const firstTime = new Date(Date.now() + 10 * 60_000);
  const secondTime = new Date(Date.now() + 20 * 60_000);
  const created = await createJob({ scheduledAt: firstTime.toISOString() });
  const queueJobId = `chronos-once-${created.id}`;
  queueJobIds.add(queueJobId);

  const rescheduled = await api(`/api/jobs/${created.id}/schedule`, {
    method: "PATCH",
    body: JSON.stringify({ scheduledAt: secondTime.toISOString() }),
  });

  assert.equal(rescheduled.response.status, 200);
  assert.equal(new Date(rescheduled.body.scheduledAt).toISOString(), secondTime.toISOString());

  const queueJob = await queue.getJob(queueJobId);
  assert.ok(queueJob);
  assert.equal(await queueJob.getState(), "delayed");
  assert.ok(Math.abs(queueJob.timestamp + queueJob.delay - secondTime.getTime()) < 1500);
});

test("three failed attempts log each failure and fail the parent only at the end", async () => {
  const created = await createJob({
    scheduledAt: new Date(Date.now() + 10 * 60_000).toISOString(),
  });
  const queueJobId = `chronos-once-${created.id}`;
  queueJobIds.add(queueJobId);

  const queuedJob = await queue.getJob(queueJobId);
  assert.ok(queuedJob);
  assert.equal(queuedJob.opts.attempts, 3);
  assert.deepEqual(queuedJob.opts.backoff, {
    type: "exponential",
    delay: 1000,
  });
  await queuedJob.updateData({
    ...queuedJob.data,
    message: "TEST_EXECUTION_FAILURE",
  });
  await queuedJob.changeDelay(0);

  const parentStatuses = new Map();
  const failedJob = await waitFor(async () => {
    const current = await queue.getJob(queueJobId);
    if (!current) {
      return null;
    }

    if (current.attemptsMade > 0 && current.attemptsMade < 3) {
      const row = await pool.query("SELECT status FROM jobs WHERE id = $1", [created.id]);
      parentStatuses.set(current.attemptsMade, row.rows[0]?.status);
    }

    if ((await current.getState()) !== "failed") {
      return null;
    }

    return queue.getJob(queueJobId);
  }, "Failure job did not exhaust its attempts");

  assert.equal(failedJob.attemptsMade, 3);
  assert.equal(failedJob.failedReason, "Intentional failure for retry testing");
  assert.equal(failedJob.stacktrace.length, 3);
  assert.equal(parentStatuses.get(1), "running");
  assert.equal(parentStatuses.get(2), "running");

  const parent = await pool.query("SELECT status FROM jobs WHERE id = $1", [created.id]);
  assert.equal(parent.rows[0].status, "failed");

  const logs = await api(`/api/jobs/${created.id}/executions`);
  assert.deepEqual(
    logs.body
      .toSorted((left, right) => left.attemptNumber - right.attemptNumber)
      .map((log) => [log.attemptNumber, log.status, log.errorMessage]),
    [
      [1, "failed", "Intentional failure for retry testing"],
      [2, "failed", "Intentional failure for retry testing"],
      [3, "failed", "Intentional failure for retry testing"],
    ],
  );
});

test("recurring occurrences remain eligible after successful executions", async () => {
  const created = await createJob({ recurrence: "daily" });
  const schedulerId = `chronos-job-${created.id}`;
  schedulerIds.add(schedulerId);
  assert.ok(await queue.getJobScheduler(schedulerId));

  for (let occurrence = 1; occurrence <= 2; occurrence += 1) {
    const queueJobId = `test-occurrence-${randomUUID()}`;
    queueJobIds.add(queueJobId);

    await queue.add(
      "recurring-test-occurrence",
      { jobId: created.id },
      { jobId: queueJobId, attempts: 1, removeOnComplete: false },
    );
    await waitForQueueJob(queueJobId, "completed");

    const parent = await pool.query("SELECT status FROM jobs WHERE id = $1", [created.id]);
    assert.equal(parent.rows[0].status, "pending");

    const executions = await api(`/api/jobs/${created.id}/executions`);
    assert.equal(executions.body.length, occurrence);
    assert.ok(executions.body.every((log) => log.status === "completed"));
  }

  const failedOccurrenceId = `test-occurrence-${randomUUID()}`;
  queueJobIds.add(failedOccurrenceId);
  await queue.add(
    "recurring-test-failure",
    { jobId: created.id, message: "TEST_EXECUTION_FAILURE" },
    { jobId: failedOccurrenceId, attempts: 1, removeOnFail: false },
  );
  await waitForQueueJob(failedOccurrenceId, "failed");

  const parentAfterFailure = await pool.query(
    "SELECT status FROM jobs WHERE id = $1",
    [created.id],
  );
  assert.equal(parentAfterFailure.rows[0].status, "pending");

  const nextOccurrenceId = `test-occurrence-${randomUUID()}`;
  queueJobIds.add(nextOccurrenceId);
  await queue.add(
    "recurring-test-after-failure",
    { jobId: created.id },
    { jobId: nextOccurrenceId, attempts: 1, removeOnComplete: false },
  );
  await waitForQueueJob(nextOccurrenceId, "completed");

  const executionsAfterFailure = await api(`/api/jobs/${created.id}/executions`);
  assert.equal(executionsAfterFailure.body.length, 4);
  assert.ok(
    executionsAfterFailure.body.some(
      (log) =>
        log.status === "failed" &&
        log.errorMessage === "Intentional failure for retry testing",
    ),
  );

  const cancelled = await api(`/api/jobs/${created.id}/cancel`, {
    method: "POST",
  });
  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.body.status, "cancelled");
  assert.equal(await queue.getJobScheduler(schedulerId), undefined);
});

test("worker processes a small concurrent batch without duplicate logs", async () => {
  const jobs = await Promise.all(
    Array.from({ length: 6 }, () => createJob()),
  );

  await Promise.all(jobs.map((job) => waitForJobStatus(job.id, "completed")));

  for (const job of jobs) {
    const executions = await api(`/api/jobs/${job.id}/executions`);
    assert.equal(executions.body.length, 1);
    assert.equal(executions.body[0].status, "completed");
  }
});
