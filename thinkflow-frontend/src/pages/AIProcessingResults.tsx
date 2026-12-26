import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  AudioLines,
  CircleX,
  ListChecks,
  Mic,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { api, type RecordingSummary } from '../services/api';
import { useAuth } from '../context/AuthContext';
import EmptyState from '../components/EmptyState';
import { StatusPill } from '../components/StatusPill';
import {
  formatDate,
  formatDurationLabel,
  isInProgressStatus,
  statusLabel,
} from '../lib/format';

type Filter = 'all' | 'completed' | 'active' | 'failed';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'completed', label: 'Completed' },
  { key: 'active', label: 'In progress' },
  { key: 'failed', label: 'Failed' },
];

const matchesFilter = (recording: RecordingSummary, filter: Filter): boolean => {
  if (filter === 'all') return true;
  if (filter === 'completed') return recording.status === 'COMPLETED';
  if (filter === 'failed') return recording.status === 'FAILED';
  return isInProgressStatus(recording.status);
};

const placeholderFor = (recording: RecordingSummary): string => {
  switch (recording.status) {
    case 'FAILED':
      return 'Processing failed — open to see what happened and retry.';
    case 'UPLOADED':
      return 'Waiting to be processed.';
    case 'TRANSCRIBING':
      return 'Transcribing the audio now…';
    case 'ANALYZING':
      return 'Pulling out the summary and tasks…';
    case 'REVIEW_REQUIRED':
      return 'Transcript is ready — the analysis is still pending.';
    default:
      return 'No summary yet.';
  }
};

const CardSkeleton = () => (
  <div className="rec-card" aria-hidden="true">
    <div className="rec-card-top">
      <div className="rec-card-name-wrap" style={{ flex: 1 }}>
        <div className="sk sk-line sk-line--lg" style={{ width: '62%' }} />
        <div className="sk sk-line sk-line--sm" style={{ width: '34%', marginTop: 10 }} />
      </div>
      <div className="sk" style={{ width: 82, height: 24, borderRadius: 999 }} />
    </div>
    <div className="ai-shimmer">
      <div className="sk sk-line" style={{ width: '96%' }} />
      <div className="sk sk-line" style={{ width: '88%' }} />
      <div className="sk sk-line" style={{ width: '64%' }} />
    </div>
    <div className="sk sk-line sk-line--sm" style={{ width: '52%' }} />
  </div>
);

const AIProcessingResults = () => {
  const { token } = useAuth();
  const [recordings, setRecordings] = useState<RecordingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const data = await api.recordings.list(token, signal);
        if (signal?.aborted) return;
        setRecordings(data);
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'We could not load your notes.');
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

  const counts = useMemo<Record<Filter, number>>(
    () => ({
      all: recordings.length,
      completed: recordings.filter((r) => matchesFilter(r, 'completed')).length,
      active: recordings.filter((r) => matchesFilter(r, 'active')).length,
      failed: recordings.filter((r) => matchesFilter(r, 'failed')).length,
    }),
    [recordings],
  );

  const visible = useMemo(() => {
    return recordings
      .filter((recording) => matchesFilter(recording, filter))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [recordings, filter]);

  const countLabel =
    visible.length === 1 ? '1 note' : `${visible.length} notes`;

  return (
    <div className="results-page">
      <div className="page-head">
        <div>
          <span className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Library
          </span>
          <h1 className="page-title">Everything you’ve said.</h1>
          <p className="page-sub">
            Every voice note, its transcript, and what the AI pulled out of it. Open any note to
            read, edit, or act on it.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/record" className="btn btn-accent">
            <Mic size={16} aria-hidden="true" />
            Record a note
          </Link>
        </div>
      </div>

      {error && (
        <div className="notice notice--error" role="alert" style={{ marginBottom: 18 }}>
          <CircleX size={16} aria-hidden="true" />
          <div className="notice-body">
            <div className="notice-title">Your notes didn’t load</div>
            <div className="notice-desc">{error}</div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>
      )}

      <div className="results-tools">
        <div className="seg" role="tablist" aria-label="Filter notes" style={{ maxWidth: '100%', overflowX: 'auto' }}>
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              className={`seg-btn${filter === item.key ? ' active' : ''}`}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
              <span className="seg-count">{counts[item.key]}</span>
            </button>
          ))}
        </div>
        {!loading && !error && <span className="results-meta">{countLabel}</span>}
      </div>

      {loading ? (
        <div className="rec-cards" aria-busy="true" aria-label="Loading notes">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : error ? null : recordings.length === 0 ? (
        <div className="card results-empty">
          <EmptyState
            icon={<Mic size={19} />}
            title="No notes yet"
            text="Record your first voice note. We’ll transcribe it, summarize it, and pull out the tasks — then it will show up here."
            action={
              <Link to="/record" className="btn btn-accent">
                <Mic size={15} aria-hidden="true" />
                Record your first note
              </Link>
            }
          />
        </div>
      ) : visible.length === 0 ? (
        <div className="card results-empty">
          <EmptyState
            icon={<AudioLines size={19} />}
            title="Nothing in this view"
            text={`No notes are marked “${statusLabel(
              filter === 'active' ? 'UPLOADED' : filter === 'completed' ? 'COMPLETED' : 'FAILED',
            )}” right now. Try another filter to see the rest of your library.`}
            action={
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilter('all')}>
                Show all notes
              </button>
            }
          />
        </div>
      ) : (
        <div className="rec-cards">
          {visible.map((recording) => (
            <Link
              key={recording.id}
              to={`/recordings/${recording.id}`}
              className="rec-card"
              aria-label={`Open ${recording.originalFilename || 'voice note'}`}
            >
              <div className="rec-card-top">
                <div className="rec-card-name-wrap">
                  <div className="rec-card-name">
                    {recording.originalFilename || 'Voice note'}
                  </div>
                  <div className="rec-card-date">
                    {formatDate(recording.createdAt)} · {formatDurationLabel(recording.durationSeconds)}
                  </div>
                </div>
                <StatusPill status={recording.status} />
              </div>

              {recording.summary ? (
                <p className="rec-card-summary">{recording.summary}</p>
              ) : (
                <p className="rec-card-summary is-empty">{placeholderFor(recording)}</p>
              )}

              <div className="rec-card-foot">
                <span className="rec-card-metric">
                  <Sparkles size={13} aria-hidden="true" />
                  {recording.keyPoints.length} key point{recording.keyPoints.length === 1 ? '' : 's'}
                </span>
                <span className="rec-card-metric">
                  <ListChecks size={13} aria-hidden="true" />
                  {recording.taskCount} task{recording.taskCount === 1 ? '' : 's'}
                </span>
                <ArrowUpRight size={17} className="rec-card-arrow" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default AIProcessingResults;
