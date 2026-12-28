
import { useCallback, useEffect, useState } from "react";
import "./App.css";
import {
  createJob,
  fetchJobExecutions,
  fetchJobs,
} from "./api/jobs";
import type { Execution } from "./types/execution";
import type { Job } from "./types/job";

type StatusFilter = "all" | Job["status"];

function App() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [executionsLoading, setExecutionsLoading] = useState(false);
  const [executionsError, setExecutionsError] = useState<string | null>(null);
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newJobName, setNewJobName] = useState("");
  const [newJobDescription, setNewJobDescription] = useState("");
  const [newJobPriority, setNewJobPriority] = useState("0");
  const [newJobScheduledAt, setNewJobScheduledAt] = useState("");
  const [newJobRecurrence, setNewJobRecurrence] = useState("");


  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchJobs();
      setJobs(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load jobs.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleCreateJob = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const name = newJobName.trim();

    if (!name) {
      setCreateError("Job name is required.");
      return;
    }

    const priority = Number(newJobPriority);

    if (!Number.isInteger(priority)) {
      setCreateError("Priority must be a whole number.");
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      await createJob({
        name,
        description: newJobDescription.trim() || undefined,
        priority,
        scheduledAt: newJobScheduledAt
          ? new Date(newJobScheduledAt).toISOString()
          : undefined,
        recurrence: newJobRecurrence
          ? newJobRecurrence as "hourly" | "daily" | "weekly" | "monthly"
          : null,
      });

      setNewJobName("");
      setNewJobDescription("");
      setNewJobPriority("0");
      setNewJobScheduledAt("");
      setNewJobRecurrence("");
      setIsCreateFormOpen(false);

      await loadJobs();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Failed to create job.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  useEffect(() => {
    let ignore = false;

    async function loadInitialJobs() {
      try {
        const data = await fetchJobs();

        if (!ignore) {
          setJobs(data);
          setError(null);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err instanceof Error ? err.message : "Failed to load jobs.",
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    void loadInitialJobs();

    return () => {
      ignore = true;
    };
  }, []);

  const handleViewExecutions = async (job: Job) => {
    setSelectedJob(job);
    setExecutions([]);
    setExecutionsError(null);
    setExecutionsLoading(true);

    try {
      const data = await fetchJobExecutions(job.id);
      setExecutions(data);
    } catch (err) {
      setExecutionsError(
        err instanceof Error
          ? err.message
          : "Failed to load execution history.",
      );
    } finally {
      setExecutionsLoading(false);
    }
  };

  const filteredJobs = jobs.filter((job) => {
    const query = searchTerm.trim().toLowerCase();

    const matchesSearch =
      job.name.toLowerCase().includes(query) ||
      (job.description ?? "").toLowerCase().includes(query);

    const matchesStatus =
      statusFilter === "all" || job.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const summaryCards = [
    {
      label: "Total Jobs",
      value: jobs.length,
      detail: "All scheduled jobs",
    },
    {
      label: "Pending",
      value: jobs.filter((job) => job.status === "pending").length,
      detail: "Waiting to execute",
    },
    {
      label: "Completed",
      value: jobs.filter((job) => job.status === "completed").length,
      detail: "Successfully executed",
    },
    {
      label: "Failed",
      value: jobs.filter((job) => job.status === "failed").length,
      detail: "Require investigation",
    },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">C</div>
          <div>
            <h1>ChronOS</h1>
            <span>JOB SCHEDULER</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="navigation">
          <a className="nav-item active" href="#overview">
            <span>▦</span> Overview
          </a>
          <a className="nav-item" href="#jobs">
            <span>☷</span> All Jobs
          </a>
          <a className="nav-item" href="#executions">
            <span>↻</span> Executions
          </a>
        </nav>

        <div className="sidebar-footer">
          <div className="connection-dot" />
          <div>
            <strong>ChronOS API</strong>
            <span>{error ? "Connection issue" : "API connected"}</span>
          </div>
        </div>
      </aside>

      <main className="main-content" id="overview">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> Overview
          </div>
          <div className="environment">
            <span className="environment-dot" />
            Development
          </div>
        </header>

        <section className="page-heading">
          <div>
            <p className="eyebrow">YOUR SCHEDULING WORKSPACE</p>
            <h2>Job Overview</h2>
            <p className="subtitle">
              Monitor scheduled tasks and track execution performance.
            </p>
          </div>
          <button
            className="primary-button"
            onClick={() => {
              setCreateError(null);
              setIsCreateFormOpen(true);
            }}
          >
            + Create Job
          </button>
        </section>

        {isCreateFormOpen && (
          <section className="jobs-panel create-job-panel">
            <div className="panel-heading">
              <div>
                <h3>Create Job</h3>
                <p>Configure a new scheduled background task.</p>
              </div>
              <button
                type="button"
                className="filter-button"
                disabled={isCreating}
                onClick={() => {
                  setIsCreateFormOpen(false);
                  setCreateError(null);
                }}
              >
                Close
              </button>
            </div>

            <form className="create-job-form" onSubmit={handleCreateJob}>
              <label>
                Job name *
                <input
                  required
                  maxLength={200}
                  value={newJobName}
                  onChange={(event) => setNewJobName(event.target.value)}
                  placeholder="e.g. Generate daily report"
                />
              </label>

              <label>
                Description
                <textarea
                  value={newJobDescription}
                  onChange={(event) => setNewJobDescription(event.target.value)}
                  placeholder="What should this job do?"
                  rows={3}
                />
              </label>

              <label>
                Priority
                <input
                  type="number"
                  step={1}
                  value={newJobPriority}
                  onChange={(event) => setNewJobPriority(event.target.value)}
                />
              </label>

              <label>
                Scheduled time (optional)
                <input
                  type="datetime-local"
                  value={newJobScheduledAt}
                  onChange={(event) => setNewJobScheduledAt(event.target.value)}
                />
              </label>

              <label>
                Recurrence
                <select
                  value={newJobRecurrence}
                  onChange={(event) => setNewJobRecurrence(event.target.value)}
                >
                  <option value="">No recurrence</option>
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </label>

              {createError && (
                <p className="create-job-error" role="alert">
                  {createError}
                </p>
              )}

              <div className="create-job-actions">
                <button
                  type="button"
                  className="filter-button"
                  disabled={isCreating}
                  onClick={() => {
                    setIsCreateFormOpen(false);
                    setCreateError(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={isCreating}
                >
                  {isCreating ? "Creating..." : "Create Job"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="summary-grid" aria-label="Job statistics">
          {summaryCards.map((card) => (
            <article className="summary-card" key={card.label}>
              <p>{card.label}</p>
              <div className="card-value">
                {loading ? "—" : error ? "—" : card.value}
              </div>
              <span>{card.detail}</span>
            </article>
          ))}
        </section>

        <section className="jobs-panel" id="jobs">
          <div className="panel-heading">
            <div>
              <h3>Scheduled Jobs</h3>
              <p>Review and monitor your background tasks.</p>
            </div>
            <span className="count-badge">
              {loading || error ? "— jobs" : `${filteredJobs.length} jobs`}
            </span>
          </div>

          <div className="table-toolbar">
            <label className="search-box">
              <span>⌕</span>
              <input
                type="search"
                placeholder="Search jobs..."
                aria-label="Search jobs"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </label>
            <select
              className="filter-button"
              aria-label="Filter jobs by status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>JOB</th>
                  <th>STATUS</th>
                  <th>SCHEDULE</th>
                  <th>LAST EXECUTION</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="empty-state">
                      <strong>Loading jobs...</strong>
                      <p>Fetching scheduled jobs from the ChronOS API.</p>
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={5} className="empty-state">
                      <strong>Unable to load jobs</strong>
                      <p>{error}</p>
                      <button
                        className="filter-button"
                        onClick={() => void loadJobs()}
                      >
                        Try again
                      </button>
                    </td>
                  </tr>
                ) : filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-state">
                      <div className="empty-icon">◷</div>
                          <strong>
                            {jobs.length === 0
                              ? "No jobs to display"
                              : "No matching jobs"}
                          </strong>
                          <p>
                            {jobs.length === 0
                              ? "Your scheduled jobs will appear here once they have been created."
                              : "Try a different search term or status filter."}
                          </p>
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job) => (
                    <tr key={job.id}>
                      <td>
                        <strong>{job.name}</strong>
                        {job.description && <p>{job.description}</p>}
                      </td>
                      <td>
                        <span className={`status-badge status-${job.status}`}>
                          {job.status}
                        </span>
                      </td>
                      <td>
                        {job.scheduledAt
                          ? new Date(job.scheduledAt).toLocaleString()
                          : job.recurrence ?? "Not scheduled"}
                      </td>
                      <td>—</td>
                      <td>
                        <button
                          className="filter-button"
                          onClick={() => void handleViewExecutions(job)}
                        >
                          View history
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <footer className="table-footer">
            <span>
              {loading
                ? "Loading jobs..."
                : error
                  ? "Jobs unavailable"
                  : `Showing ${filteredJobs.length} of ${jobs.length} jobs`}
            </span>
            <span>Execution history available per job</span>
          </footer>
        </section>
        {selectedJob && (
          <section className="jobs-panel" id="executions">
            <div className="panel-heading">
              <div>
                <h3>Execution History</h3>
                <p>
                  Job: <strong>{selectedJob.name}</strong>
                </p>
              </div>
              <button
                className="filter-button"
                onClick={() => {
                  setSelectedJob(null);
                  setExecutions([]);
                  setExecutionsError(null);
                }}
              >
                Close
              </button>
            </div>

            {executionsLoading ? (
              <p>Loading execution history...</p>
            ) : executionsError ? (
              <div className="empty-state">
                <strong>Unable to load execution history</strong>
                <p>{executionsError}</p>
                <button
                  className="filter-button"
                  onClick={() => void handleViewExecutions(selectedJob)}
                >
                  Try again
                </button>
              </div>
            ) : executions.length === 0 ? (
              <div className="empty-state">
                <strong>No executions recorded</strong>
                <p>
                  This job exists, but no execution history is available yet.
                </p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>ATTEMPT</th>
                      <th>STATUS</th>
                      <th>STARTED</th>
                      <th>FINISHED</th>
                      <th>DURATION</th>
                      <th>ERROR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {executions.map((execution) => (
                      <tr key={execution.id}>
                        <td>{execution.attemptNumber}</td>
                        <td>
                          <span
                            className={`status-badge status-${execution.status}`}
                          >
                            {execution.status}
                          </span>
                        </td>
                        <td>
                          {new Date(execution.startedAt).toLocaleString()}
                        </td>
                        <td>
                          {execution.finishedAt
                            ? new Date(execution.finishedAt).toLocaleString()
                            : "—"}
                        </td>
                        <td>
                          {execution.durationMs !== null
                            ? `${execution.durationMs} ms`
                            : "—"}
                        </td>
                        <td>{execution.errorMessage ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
        <footer className="page-footer">
          ChronOS <span>•</span> Distributed Job Scheduling System
        </footer>
      </main>
    </div>
  );
}

export default App;
