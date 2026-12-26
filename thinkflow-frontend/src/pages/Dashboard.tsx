import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AudioLines,
  CalendarClock,
  ChevronRight,
  CircleX,
  ListChecks,
  Mic,
  RefreshCw,
  Timer,
} from 'lucide-react';
import { api, type RecordingSummary, type TaskItem } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import { CheckBox, DueDate, PriorityChip, StatusPill } from '../components/StatusPill';
import {
  describeDeadline,
  formatDate,
  formatDurationLabel,
  formatTotalDuration,
  greetingForHour,
  isInProgressStatus,
} from '../lib/format';

const PRIORITY_RANK: Record<string, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

const truncate = (value: string, max: number): string =>
  value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;

const SkeletonRow = () => (
  <div className="rec-row" aria-hidden="true">
    <span className="sk sk-circle" style={{ width: 42, height: 42, flexShrink: 0 }} />
    <div className="rec-info">
      <div className="sk sk-line" style={{ width: '48%' }} />
      <div className="sk sk-line sk-line--sm" style={{ width: '32%', marginTop: 9 }} />
    </div>
    <span className="sk sk-line sk-line--sm" style={{ width: 62 }} />
  </div>
);

const Dashboard = () => {
  const { token, username } = useAuth();
  const toast = useToast();

  const [recordings, setRecordings] = useState<RecordingSummary[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const [recs, taskList] = await Promise.all([
          api.recordings.list(token, signal),
          api.tasks.list(token, signal),
        ]);
        if (signal?.aborted) return;
        setRecordings(recs);
        setTasks(taskList);
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'We could not load your workspace.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const toggleTask = async (task: TaskItem) => {
    if (!token || togglingIds.has(task.id)) return;
    const nextCompleted = !task.completed;
    const nextStatus = nextCompleted ? 'COMPLETED' : 'PENDING';

    setTogglingIds((prev) => new Set(prev).add(task.id));
    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id
          ? {
              ...item,
              completed: nextCompleted,
              status: nextStatus,
              completedAt: nextCompleted ? new Date().toISOString() : null,
            }
          : item,
      ),
    );

    try {
      const updated = await api.tasks.update(token, task.id, {
        status: nextStatus,
        completed: nextCompleted,
      });
      setTasks((prev) => prev.map((item) => (item.id === task.id ? updated : item)));
      toast.success(
        nextCompleted ? 'Task completed' : 'Task reopened',
        truncate(task.description, 72),
      );
    } catch (err) {
      setTasks((prev) => prev.map((item) => (item.id === task.id ? task : item)));
      toast.error(
        nextCompleted ? 'Could not complete the task' : 'Could not reopen the task',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
    }
  };

  const view = useMemo(() => {
    const sorted = [...recordings].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const completedNotes = recordings.filter((r) => r.status === 'COMPLETED').length;
    const processingNotes = recordings.filter((r) => isInProgressStatus(r.status)).length;
    const totalDuration = recordings.reduce((sum, r) => sum + (r.durationSeconds || 0), 0);

    const pending = tasks.filter((t) => !t.completed && t.status !== 'COMPLETED');
    const doneCount = tasks.length - pending.length;

    const sortedPending = [...pending].sort((a, b) => {
      const aDeadline = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
      const bDeadline = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
      if (aDeadline !== bDeadline) return aDeadline - bDeadline;
      const rank = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
      if (rank !== 0) return rank;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const nextTask = sortedPending.find((t) => t.deadline) || null;
    const nextInfo = nextTask ? describeDeadline(nextTask.deadline, false) : null;
    const nextParts = nextInfo ? nextInfo.text.split(' · ') : [];

    return {
      recent: sorted.slice(0, 5),
      completedNotes,
      processingNotes,
      totalDuration,
      pending,
      doneCount,
      priorityTasks: sortedPending.slice(0, 5),
      nextTask,
      nextLabel: nextParts[0] || '',
      nextTime: nextParts[1] || '',
      nextOverdue: !!nextInfo?.overdue,
    };
  }, [recordings, tasks]);

  const now = new Date();
  const greeting = greetingForHour(now.getHours());
  const dateLine = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now);

  const summaryLine = loading
    ? 'Pulling your workspace together…'
    : view.pending.length > 0
      ? `You have ${view.pending.length} open task${view.pending.length === 1 ? '' : 's'}${
          view.nextTask
            ? `, with “${truncate(view.nextTask.description, 46)}” due ${view.nextLabel.toLowerCase()}.`
            : '.'
        }`
      : recordings.length > 0
        ? 'Everything is handled for now. Record a new thought whenever one shows up.'
        : 'Record your first voice note and we’ll turn it into a transcript, summary, and tasks.';

  return (
    <div>
      <div className="dash-hero">
        <section className="greeting-card">
          <div>
            <div className="greeting-date">{dateLine}</div>
            <h1 className="greeting-title">
              {greeting}, <em>{username?.trim() || 'there'}.</em>
            </h1>
            <p className="greeting-sub">{summaryLine}</p>
          </div>
          <div className="greeting-actions">
            <Link to="/record" className="btn btn-accent">
              <Mic size={16} aria-hidden="true" />
              Record a thought
            </Link>
            <Link to="/results" className="btn btn-ghost">
              View all notes
              <ArrowRight size={15} className="btn-arrow" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <Link to="/record" className="quick-capture" aria-label="Start a quick recording">
          <span className="quick-capture-glow" aria-hidden="true" />
          <div className="quick-capture-top">
            <span className="quick-capture-icon" aria-hidden="true">
              <Mic size={22} />
            </span>
            <span className="quick-capture-kicker">60 seconds is enough</span>
          </div>
          <div>
            <div className="quick-capture-title">What’s on your mind?</div>
            <p className="quick-capture-text">
              Talk it through the way you would with a colleague — names, deadlines, errands and
              all. We’ll sort it out.
            </p>
            <span className="quick-capture-cta">
              Start recording
              <ArrowRight size={15} aria-hidden="true" />
            </span>
          </div>
        </Link>
      </div>

      {error && (
        <div className="notice notice--error" role="alert" style={{ marginBottom: 18 }}>
          <CircleX size={16} aria-hidden="true" />
          <div className="notice-body">
            <div className="notice-title">Your workspace didn’t load</div>
            <div className="notice-desc">{error}</div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Notes</span>
            <AudioLines size={16} className="stat-icon" aria-hidden="true" />
          </div>
          <div className="stat-value">{loading ? '—' : recordings.length}</div>
          <div className="stat-meta">
            {loading
              ? 'Loading…'
              : view.processingNotes > 0
                ? `${view.processingNotes} processing`
                : view.completedNotes > 0
                  ? `${view.completedNotes} analyzed`
                  : 'No notes yet'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Voice time</span>
            <Timer size={16} className="stat-icon" aria-hidden="true" />
          </div>
          <div className="stat-value">{loading ? '—' : formatTotalDuration(view.totalDuration)}</div>
          <div className="stat-meta">Captured so far</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Open tasks</span>
            <ListChecks size={16} className="stat-icon" aria-hidden="true" />
          </div>
          <div className="stat-value">{loading ? '—' : view.pending.length}</div>
          <div className="stat-meta">
            {loading
              ? 'Loading…'
              : tasks.length === 0
                ? 'Nothing tracked yet'
                : `${view.doneCount} completed`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Next deadline</span>
            <CalendarClock size={16} className="stat-icon" aria-hidden="true" />
          </div>
          <div
            className="stat-value"
            style={view.nextOverdue && !loading ? { color: '#f2958c' } : undefined}
          >
            {loading ? '—' : view.nextTask ? view.nextLabel : 'Clear'}
            {!loading && view.nextTime && view.nextTask && <small>{view.nextTime}</small>}
          </div>
          <div className="stat-meta">
            {loading
              ? 'Loading…'
              : view.nextTask
                ? truncate(view.nextTask.description, 36)
                : 'Nothing scheduled'}
          </div>
        </div>
      </div>

      <div className="dash-columns">
        <section className="dash-card">
          <div className="section-head">
            <h2 className="section-title">Recent recordings</h2>
            <Link to="/results" className="link-quiet">
              All notes
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="rec-list">
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </div>
          ) : view.recent.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden="true">
                <Mic size={19} />
              </span>
              <p>No recordings yet. Speak for a minute and we’ll take it from there.</p>
              <Link to="/record" className="btn btn-accent btn-sm">
                <Mic size={14} aria-hidden="true" />
                Record your first note
              </Link>
            </div>
          ) : (
            <div className="rec-list">
              {view.recent.map((recording) => (
                <Link
                  key={recording.id}
                  to={`/recordings/${recording.id}`}
                  className="rec-row"
                  aria-label={`Open recording ${recording.originalFilename || 'voice note'}`}
                >
                  <span className="rec-icon" aria-hidden="true">
                    <AudioLines size={17} />
                  </span>
                  <div className="rec-info">
                    <div className="rec-name">{recording.originalFilename || 'Voice note'}</div>
                    <div className="rec-meta">
                      <span>{formatDate(recording.createdAt)}</span>
                      <span className="sep">·</span>
                      <span>{formatDurationLabel(recording.durationSeconds)}</span>
                      {recording.taskCount > 0 && (
                        <>
                          <span className="sep">·</span>
                          <span>
                            {recording.taskCount} task{recording.taskCount === 1 ? '' : 's'}
                          </span>
                        </>
                      )}
                    </div>
                    {recording.summary && <div className="rec-summary">{recording.summary}</div>}
                  </div>
                  <div className="rec-side">
                    <StatusPill status={recording.status} />
                    <ChevronRight size={16} className="rec-arrow" aria-hidden="true" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="dash-card">
          <div className="section-head">
            <h2 className="section-title">Priority tasks</h2>
            <Link to="/tasks" className="link-quiet">
              All tasks
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="mini-tasks">
              {[0, 1, 2].map((row) => (
                <div className="mini-task" key={row} aria-hidden="true">
                  <span className="sk" style={{ width: 22, height: 22, borderRadius: 7 }} />
                  <div className="mini-task-body">
                    <div className="sk sk-line" style={{ width: '78%' }} />
                    <div className="sk sk-line sk-line--sm" style={{ width: '42%', marginTop: 8 }} />
                  </div>
                </div>
              ))}
            </div>
          ) : view.priorityTasks.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden="true">
                <ListChecks size={19} />
              </span>
              <p>
                {tasks.length > 0
                  ? 'No open tasks. Everything on your list is done.'
                  : 'No open tasks. Record a conversation and they’ll show up here.'}
              </p>
              <Link to="/tasks" className="btn btn-ghost btn-sm">
                Add a task
              </Link>
            </div>
          ) : (
            <div className="mini-tasks">
              {view.priorityTasks.map((task) => (
                <div
                  key={task.id}
                  className={`mini-task${task.completed ? ' is-completed' : ''}`}
                >
                  <CheckBox
                    checked={task.completed}
                    disabled={togglingIds.has(task.id)}
                    label={`${task.completed ? 'Reopen' : 'Complete'} task: ${truncate(task.description, 60)}`}
                    onChange={() => void toggleTask(task)}
                  />
                  <div className="mini-task-body">
                    <div className="mini-task-desc">{task.description}</div>
                    <div className="mini-task-meta">
                      <PriorityChip priority={task.priority} />
                      <DueDate deadline={task.deadline} completed={task.completed} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
