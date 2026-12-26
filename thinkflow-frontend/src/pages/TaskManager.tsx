import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AudioLines,
  CircleX,
  ListChecks,
  Mic,
  Plus,
  RefreshCw,
  Trash,
} from 'lucide-react';
import {
  api,
  type TaskItem,
  type TaskPriority,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { CheckBox, DueDate, PriorityChip } from '../components/StatusPill';

type Filter = 'all' | 'active' | 'completed';

const PRIORITY_RANK: Record<string, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
const PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

const isDone = (task: TaskItem): boolean => task.completed || task.status === 'COMPLETED';

const truncate = (value: string, max: number): string =>
  value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;

const byPendingOrder = (a: TaskItem, b: TaskItem): number => {
  const aDeadline = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
  const bDeadline = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
  if (aDeadline !== bDeadline) return aDeadline - bDeadline;
  const rank = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  if (rank !== 0) return rank;
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
};

const byDoneOrder = (a: TaskItem, b: TaskItem): number => {
  const aTime = new Date(a.completedAt || a.createdAt).getTime();
  const bTime = new Date(b.completedAt || b.createdAt).getTime();
  if (aTime !== bTime) return bTime - aTime;
  return b.id - a.id;
};

const TaskManager = () => {
  const { token } = useAuth();
  const toast = useToast();

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [deadline, setDeadline] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());
  const [completingIds, setCompletingIds] = useState<Set<number>>(new Set());
  const [leavingIds, setLeavingIds] = useState<Set<number>>(new Set());
  const [hiddenIds, setHiddenIds] = useState<Set<number>>(new Set());

  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const leaveTimers = useRef(new Map<number, number>());
  const flashTimers = useRef(new Map<number, number>());

  const clearAnimationState = useCallback(() => {
    leaveTimers.current.forEach((timer) => window.clearTimeout(timer));
    leaveTimers.current.clear();
    flashTimers.current.forEach((timer) => window.clearTimeout(timer));
    flashTimers.current.clear();
    setCompletingIds(new Set());
    setLeavingIds(new Set());
    setHiddenIds(new Set());
  }, []);

  useEffect(
    () => () => {
      leaveTimers.current.forEach((timer) => window.clearTimeout(timer));
      leaveTimers.current.clear();
      flashTimers.current.forEach((timer) => window.clearTimeout(timer));
      flashTimers.current.clear();
    },
    [],
  );

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const data = await api.tasks.list(token, signal);
        if (signal?.aborted) return;
        setTasks(data);
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'We could not load your tasks.');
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

  const changeFilter = (next: Filter) => {
    setFilter(next);
    clearAnimationState();
  };

  const resetComposer = () => {
    setDescription('');
    setPriority('MEDIUM');
    setDeadline('');
    setComposerError(null);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || creating) return;

    const trimmed = description.trim();
    if (!trimmed) {
      setComposerError('Describe the task first — a few words is enough.');
      return;
    }
    if (deadline && Number.isNaN(new Date(deadline).getTime())) {
      setComposerError('That deadline doesn’t look like a real date. Try picking it again.');
      return;
    }

    setCreating(true);
    setComposerError(null);
    try {
      const created = await api.tasks.create(token, {
        description: trimmed,
        priority,
        deadline: deadline ? deadline : null,
      });
      setTasks((prev) => [created, ...prev]);
      if (hiddenIds.has(created.id)) {
        setHiddenIds((prev) => {
          const next = new Set(prev);
          next.delete(created.id);
          return next;
        });
      }
      if (filter === 'completed') setFilter('all');
      resetComposer();
      toast.success('Task added', truncate(created.description, 68));
    } catch (err) {
      setComposerError(
        err instanceof Error && err.message ? err.message : 'The task could not be added. Please try again.',
      );
    } finally {
      setCreating(false);
    }
  };

  const toggleTask = async (task: TaskItem) => {
    if (!token || togglingIds.has(task.id) || leavingIds.has(task.id)) return;
    const wasDone = isDone(task);
    const nextCompleted = !wasDone;
    const nextStatus = nextCompleted ? 'COMPLETED' : 'PENDING';
    const willLeave =
      (filter === 'active' && nextCompleted) || (filter === 'completed' && !nextCompleted);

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

    if (willLeave) {
      setLeavingIds((prev) => new Set(prev).add(task.id));
      if (nextCompleted) {
        setCompletingIds((prev) => new Set(prev).add(task.id));
      }
      const timer = window.setTimeout(() => {
        leaveTimers.current.delete(task.id);
        setHiddenIds((prev) => new Set(prev).add(task.id));
        setLeavingIds((prev) => {
          const next = new Set(prev);
          next.delete(task.id);
          return next;
        });
        setCompletingIds((prev) => {
          const next = new Set(prev);
          next.delete(task.id);
          return next;
        });
      }, 360);
      leaveTimers.current.set(task.id, timer);
    } else if (nextCompleted) {
      setCompletingIds((prev) => new Set(prev).add(task.id));
      const flash = window.setTimeout(() => {
        flashTimers.current.delete(task.id);
        setCompletingIds((prev) => {
          const next = new Set(prev);
          next.delete(task.id);
          return next;
        });
      }, 700);
      flashTimers.current.set(task.id, flash);
    }

    try {
      const updated = await api.tasks.update(token, task.id, {
        status: nextStatus,
        completed: nextCompleted,
      });
      setTasks((prev) => prev.map((item) => (item.id === task.id ? updated : item)));
      toast.success(
        nextCompleted ? 'Task completed' : 'Task reopened',
        truncate(task.description, 68),
      );
    } catch (err) {
      const leaveTimer = leaveTimers.current.get(task.id);
      if (leaveTimer) {
        window.clearTimeout(leaveTimer);
        leaveTimers.current.delete(task.id);
      }
      const flashTimer = flashTimers.current.get(task.id);
      if (flashTimer) {
        window.clearTimeout(flashTimer);
        flashTimers.current.delete(task.id);
      }
      setLeavingIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
      setCompletingIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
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

  const confirmDelete = async () => {
    if (!token || !deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.tasks.remove(token, deleteTarget.id);
      const removedId = deleteTarget.id;
      setTasks((prev) => prev.filter((item) => item.id !== removedId));
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(removedId);
        return next;
      });
      toast.success('Task deleted', truncate(deleteTarget.description, 68));
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        'Could not delete the task',
        err instanceof Error ? err.message : 'Please try again.',
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const view = useMemo(() => {
    const pending = tasks.filter((t) => !isDone(t));
    const done = tasks.filter((t) => isDone(t));
    const overdue = pending.filter(
      (t) => t.deadline && new Date(t.deadline).getTime() < Date.now(),
    ).length;

    const matches = (task: TaskItem): boolean => {
      if (hiddenIds.has(task.id)) return false;
      if (filter === 'all') return true;
      if (filter === 'active') return !isDone(task) || leavingIds.has(task.id);
      return isDone(task) || leavingIds.has(task.id);
    };

    const pendingVisible = pending.concat().filter(matches).sort(byPendingOrder);
    const leavingDone = tasks
      .filter((t) => isDone(t) && leavingIds.has(t.id) && !hiddenIds.has(t.id))
      .sort(byDoneOrder);
    const doneVisible = done.filter(matches).sort(byDoneOrder);

    let ordered: TaskItem[];
    if (filter === 'all') {
      const animatingOut = tasks.filter((t) => leavingIds.has(t.id) && !hiddenIds.has(t.id));
      ordered = [...pendingVisible, ...animatingOut, ...doneVisible].filter(
        (task, index, list) => list.findIndex((item) => item.id === task.id) === index,
      );
    } else if (filter === 'active') {
      ordered = pendingVisible;
    } else {
      ordered = doneVisible.concat(leavingDone).filter(
        (task, index, list) => list.findIndex((item) => item.id === task.id) === index,
      );
    }

    return {
      ordered,
      counts: { all: tasks.length, active: pending.length, completed: done.length },
      pendingCount: pending.length,
      doneCount: done.length,
      overdueCount: overdue,
    };
  }, [tasks, filter, hiddenIds, leavingIds]);

  const summaryParts = [`${view.pendingCount} open`, `${view.doneCount} completed`];
  if (view.overdueCount > 0) {
    summaryParts.push(`${view.overdueCount} overdue`);
  }
  const summaryText = summaryParts.join(' · ');
  const composerDirty = !!description || priority !== 'MEDIUM' || !!deadline;

  return (
    <div className="tasks-page">
      <div className="page-head">
        <div>
          <span className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Action items
          </span>
          <h1 className="page-title">What needs doing.</h1>
          <p className="page-sub">
            Everything your notes asked for, in one place. Add your own, tick things off, and
            adjust deadlines as the day moves.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/record" className="btn btn-ghost">
            <Mic size={15} aria-hidden="true" />
            Record a note
          </Link>
        </div>
      </div>

      <form className="tasks-composer" onSubmit={handleCreate} noValidate>
        <div className="composer-main">
          <input
            type="text"
            className="input composer-input"
            placeholder="Add a task — what needs doing?"
            aria-label="New task description"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              if (composerError) setComposerError(null);
            }}
            maxLength={2000}
            disabled={creating}
          />
          <button type="submit" className="btn btn-accent" disabled={creating}>
            {creating ? (
              <span className="btn-spinner" aria-hidden="true" />
            ) : (
              <Plus size={16} aria-hidden="true" />
            )}
            {creating ? 'Adding…' : 'Add task'}
          </button>
        </div>

        {composerError && (
          <div className="field-error" role="alert" style={{ marginTop: 10 }}>
            {composerError}
          </div>
        )}

        <div className="composer-extras">
          <div className="composer-extra">
            <label htmlFor="task-priority">Priority</label>
            <select
              id="task-priority"
              className="select"
              value={priority}
              onChange={(event) => setPriority(event.target.value as TaskPriority)}
              disabled={creating}
            >
              {PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {item.charAt(0) + item.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="composer-extra">
            <label htmlFor="task-deadline">Deadline</label>
            <input
              id="task-deadline"
              type="datetime-local"
              className="input"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              disabled={creating}
            />
          </div>
          {composerDirty && (
            <button
              type="button"
              className="btn btn-quiet btn-sm composer-reset"
              onClick={resetComposer}
              disabled={creating}
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="notice notice--error" role="alert" style={{ marginBottom: 18 }}>
          <CircleX size={16} aria-hidden="true" />
          <div className="notice-body">
            <div className="notice-title">Your tasks didn’t load</div>
            <div className="notice-desc">{error}</div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>
      )}

      <div className="tasks-toolbar">
        <div className="seg" role="tablist" aria-label="Filter tasks">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'active', label: 'Open' },
              { key: 'completed', label: 'Completed' },
            ] as { key: Filter; label: string }[]
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              className={`seg-btn${filter === item.key ? ' active' : ''}`}
              onClick={() => changeFilter(item.key)}
            >
              {item.label}
              <span className="seg-count">{view.counts[item.key]}</span>
            </button>
          ))}
        </div>
        {!loading && !error && <span className="tasks-summary">{summaryText}</span>}
      </div>

      {loading ? (
        <div className="tasks-skeleton" aria-busy="true" aria-label="Loading tasks">
          {[0, 1, 2, 3].map((row) => (
            <div className="tasks-skeleton-row" key={row} aria-hidden="true">
              <span className="sk" style={{ width: 22, height: 22, borderRadius: 7 }} />
              <div style={{ flex: 1 }}>
                <div className="sk sk-line" style={{ width: `${64 - row * 6}%` }} />
                <div className="sk sk-line sk-line--sm" style={{ width: '30%', marginTop: 10 }} />
              </div>
            </div>
          ))}
        </div>
      ) : error ? null : tasks.length === 0 ? (
        <div className="tasks-empty">
          <EmptyState
            icon={<ListChecks size={19} />}
            title="Nothing on your list yet"
            text="Record a voice note and ThinkFlow will pull out the action items with priorities and deadlines — or add the first task above."
            action={
              <Link to="/record" className="btn btn-ghost btn-sm">
                <Mic size={14} aria-hidden="true" />
                Record a note
              </Link>
            }
          />
        </div>
      ) : view.ordered.length === 0 ? (
        <div className="tasks-empty">
          <EmptyState
            icon={<ListChecks size={19} />}
            title={filter === 'active' ? 'You’re all caught up' : 'Nothing completed yet'}
            text={
              filter === 'active'
                ? 'No open tasks. Take the win — or add the next one above.'
                : 'Tick something off and it will land here, out of the way of your open list.'
            }
            action={
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => changeFilter('all')}>
                Show all tasks
              </button>
            }
          />
        </div>
      ) : (
        <div className="tasks-list">
          {view.ordered.map((task) => {
            const done = isDone(task);
            const leaving = leavingIds.has(task.id);
            const completing = completingIds.has(task.id);
            const busy = togglingIds.has(task.id) || leaving;
            return (
              <div
                key={task.id}
                className={`task-row${done ? ' is-completed' : ''}${completing ? ' is-completing' : ''}${
                  leaving ? ' is-leaving' : ''
                }`}
              >
                <CheckBox
                  checked={done}
                  disabled={busy}
                  label={`${done ? 'Reopen' : 'Complete'} task: ${truncate(task.description, 60)}`}
                  onChange={() => void toggleTask(task)}
                />
                <div className="task-row-main">
                  <div className="task-title-text">{task.description}</div>
                  <div className="task-row-meta">
                    <PriorityChip priority={task.priority} />
                    <DueDate deadline={task.deadline} completed={done} />
                    {task.recordingId && (
                      <Link
                        to={`/recordings/${task.recordingId}`}
                        className="task-source-link"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <AudioLines size={12} aria-hidden="true" />
                        Source note
                      </Link>
                    )}
                  </div>
                </div>
                <div className="task-row-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setDeleteTarget(task)}
                    aria-label={`Delete task: ${truncate(task.description, 50)}`}
                    title="Delete task"
                    disabled={leaving}
                  >
                    <Trash size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this task?"
        text={
          deleteTarget
            ? `“${truncate(deleteTarget.description, 120)}” will be removed from your list. This can’t be undone.`
            : ''
        }
        confirmLabel="Delete task"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
};

export default TaskManager;
