import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  AudioLines,
  CircleX,
  Info,
  ListChecks,
  LoaderCircle,
  Mic,
  RefreshCw,
  Sparkles,
  Trash,
} from 'lucide-react';
import { api, ApiError, type RecordingDetail as RecordingDetailData, type TaskItem } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import AudioPlayer from '../components/AudioPlayer';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { CheckBox, DueDate, PriorityChip, StatusPill } from '../components/StatusPill';
import {
  formatBytes,
  formatDate,
  formatDateTime,
  formatDurationLabel,
  formatLanguage,
  formatPercent,
} from '../lib/format';

const isProcessingStatus = (status: string): boolean =>
  status === 'TRANSCRIBING' || status === 'ANALYZING';

const countWords = (text: string): number => {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
};

const DetailSkeleton = () => (
  <div className="detail" aria-busy="true" aria-label="Loading recording">
    <div className="sk sk-line sk-line--sm" style={{ width: 92, marginBottom: 22 }} />
    <div className="sk sk-line sk-line--sm" style={{ width: 150 }} />
    <div className="sk" style={{ width: 'min(560px, 88%)', height: 46, marginTop: 16, borderRadius: 12 }} />
    <div className="sk sk-line" style={{ width: 'min(380px, 70%)', marginTop: 18 }} />
    <div className="detail-player-wrap">
      <div className="sk" style={{ height: 82, borderRadius: 18 }} />
    </div>
    <div className="detail-skeleton-grid">
      <div className="detail-card">
        <div className="ai-shimmer">
          <div className="sk sk-line" style={{ width: '32%', marginBottom: 12 }} />
          <div className="sk sk-line sk-line--lg" style={{ width: '52%' }} />
          <div className="sk" style={{ height: 200, marginTop: 10, borderRadius: 14 }} />
          <div className="sk sk-line" style={{ width: '46%' }} />
        </div>
      </div>
      <div className="detail-col">
        <div className="detail-card">
          <div className="ai-shimmer">
            <div className="sk sk-line" style={{ width: '34%' }} />
            <div className="sk sk-line sk-line--lg" style={{ width: '48%' }} />
            <div className="sk sk-line" style={{ width: '96%' }} />
            <div className="sk sk-line" style={{ width: '84%' }} />
            <div className="sk sk-line" style={{ width: '68%' }} />
          </div>
        </div>
        <div className="detail-card">
          <div className="ai-shimmer">
            <div className="sk sk-line" style={{ width: '38%' }} />
            <div className="sk sk-line sk-line--lg" style={{ width: '46%' }} />
            <div className="sk" style={{ height: 58, borderRadius: 14 }} />
            <div className="sk" style={{ height: 58, borderRadius: 14 }} />
          </div>
        </div>
      </div>
    </div>
  </div>
);

const RecordingDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { token } = useAuth();
  const toast = useToast();

  const validId = !!id && /^\d+$/.test(id);

  const [detail, setDetail] = useState<RecordingDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(!validId);
  const [error, setError] = useState<string | null>(null);

  const [transcriptText, setTranscriptText] = useState('');
  const [savedText, setSavedText] = useState('');
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const dirty = transcriptText !== savedText;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const applyDetail = useCallback((next: RecordingDetailData, preserveDraft = false) => {
    const nextText = next.transcript?.text ?? '';
    setDetail(next);
    setSavedText(nextText);
    if (preserveDraft) {
      if (!dirtyRef.current) setTranscriptText(nextText);
    } else {
      setTranscriptText(nextText);
    }
  }, []);

  const load = useCallback(
    async (silent = false, signal?: AbortSignal) => {
      if (!token || !validId) return;
      if (!silent) {
        setLoading(true);
        setError(null);
        setNotFound(false);
      }
      try {
        const data = await api.recordings.get(token, id as string, signal);
        if (signal?.aborted) return;
        applyDetail(data, silent);
        setError(null);
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiError && err.status === 404) {
          if (!silent) {
            setNotFound(true);
            setLoading(false);
          }
          return;
        }
        if (silent) return;
        setError(err instanceof Error ? err.message : 'We could not load this recording.');
      } finally {
        if (!silent && !signal?.aborted) setLoading(false);
      }
    },
    [applyDetail, id, token, validId],
  );

  useEffect(() => {
    if (!validId) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    void load(false, controller.signal);
    return () => controller.abort();
  }, [load, validId]);

  useEffect(() => {
    setDetail(null);
    setTranscriptText('');
    setSavedText('');
    setError(null);
    setNotFound(!validId);
  }, [id, validId]);

  const status = detail?.recording.status ?? '';
  const statusProcessing = isProcessingStatus(status);

  useEffect(() => {
    if (!statusProcessing) return;
    const interval = window.setInterval(() => {
      void load(true);
    }, 1500);
    return () => window.clearInterval(interval);
  }, [statusProcessing, load]);

  const persistTranscript = useCallback(async (): Promise<boolean> => {
    if (!token || !detail?.transcript || saving) return false;
    const text = transcriptText.trim();
    if (!text) {
      toast.error('Transcript can’t be empty', 'Write at least a word before saving.');
      return false;
    }
    setSaving(true);
    try {
      const updated = await api.transcripts.update(token, detail.transcript.id, text);
      setDetail((prev) => (prev ? { ...prev, transcript: updated } : prev));
      setTranscriptText(updated.text);
      setSavedText(updated.text);
      return true;
    } catch (err) {
      toast.error(
        'Could not save the transcript',
        err instanceof Error ? err.message : 'Please try again.',
      );
      return false;
    } finally {
      setSaving(false);
    }
  }, [detail, saving, toast, token, transcriptText]);

  const handleSave = async () => {
    const ok = await persistTranscript();
    if (ok) toast.success('Transcript saved', 'Your edits are stored with this recording.');
  };

  const handleAnalyze = async () => {
    if (!token || !detail?.transcript || saving || analyzing || processing) return;
    if (dirty) {
      const ok = await persistTranscript();
      if (!ok) return;
    }
    setAnalyzing(true);
    try {
      const next = await api.transcripts.analyze(token, detail.transcript.id);
      applyDetail(next);
      toast.success('Analysis refreshed', 'Summary, key points, and tasks were updated.');
    } catch (err) {
      toast.error(
        'Could not re-run the analysis',
        err instanceof Error ? err.message : 'Please try again.',
      );
      void load(true);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleProcess = async () => {
    if (!token || !detail || processing || analyzing) return;
    setProcessing(true);
    try {
      const next = await api.recordings.process(token, detail.recording.id);
      applyDetail(next);
      toast.success('Processing complete', 'Transcript, summary, and tasks are ready.');
    } catch (err) {
      toast.error(
        'Processing didn’t finish',
        err instanceof Error ? err.message : 'Please try again from this page.',
      );
      void load(true);
    } finally {
      setProcessing(false);
    }
  };

  const toggleTask = async (task: TaskItem) => {
    if (!token || togglingIds.has(task.id)) return;
    const nextCompleted = !task.completed;
    const nextStatus = nextCompleted ? 'COMPLETED' : 'PENDING';
    const previous = detail;

    setTogglingIds((prev) => new Set(prev).add(task.id));
    setDetail((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((item) =>
              item.id === task.id
                ? {
                    ...item,
                    completed: nextCompleted,
                    status: nextStatus,
                    completedAt: nextCompleted ? new Date().toISOString() : null,
                  }
                : item,
            ),
          }
        : prev,
    );

    try {
      const updated = await api.tasks.update(token, task.id, {
        status: nextStatus,
        completed: nextCompleted,
      });
      setDetail((prev) =>
        prev
          ? { ...prev, tasks: prev.tasks.map((item) => (item.id === task.id ? updated : item)) }
          : prev,
      );
      toast.success(nextCompleted ? 'Task completed' : 'Task reopened', task.description.slice(0, 72));
    } catch (err) {
      setDetail(previous);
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

  const handleDelete = async () => {
    if (!token || !detail || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await api.recordings.remove(token, detail.recording.id);
      toast.success('Recording deleted', 'The audio, transcript, and analysis are gone.');
      navigate('/results', { replace: true });
    } catch (err) {
      toast.error(
        'Could not delete the recording',
        err instanceof Error ? err.message : 'Please try again.',
      );
      setDeleteBusy(false);
      setDeleteOpen(false);
    }
  };

  const saveRef = useRef<() => void>(() => undefined);
  saveRef.current = () => {
    if (dirty && !saving) void handleSave();
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        if (!detail?.transcript) return;
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detail?.transcript]);

  const wordCount = useMemo(() => countWords(transcriptText), [transcriptText]);
  const confidence = formatPercent(detail?.transcript?.confidenceScore);

  if (loading) {
    return <DetailSkeleton />;
  }

  if (notFound) {
    return (
      <div className="detail">
        <Link to="/results" className="back-link">
          <ArrowLeft size={14} aria-hidden="true" />
          AI results
        </Link>
        <div className="detail-state-card card card-pad">
          <div className="detail-state-inner">
            <EmptyState
              icon={<AudioLines size={19} />}
              title="We couldn’t find that recording"
              text="It may have been deleted, or it belongs to a different account. Your other notes are waiting in AI results."
              action={
                <Link to="/results" className="btn btn-primary btn-sm">
                  Back to AI results
                </Link>
              }
            />
          </div>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="detail">
        <Link to="/results" className="back-link">
          <ArrowLeft size={14} aria-hidden="true" />
          AI results
        </Link>
        <div className="detail-state-card card card-pad">
          <div className="detail-state-inner">
            <EmptyState
              icon={<CircleX size={19} />}
              title="This note didn’t load"
              text={error || 'Something went wrong while loading this recording.'}
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void load()}>
                  <RefreshCw size={14} aria-hidden="true" />
                  Try again
                </button>
              }
            />
          </div>
        </div>
      </div>
    );
  }

  const transcript = detail.transcript;
  const hasSummary = !!detail.summary && detail.summary.trim().length > 0;
  const hasKeyPoints = detail.keyPoints.length > 0;
  const displayName = detail.recording.originalFilename || 'Voice note';
  const canProcess = status === 'UPLOADED' || status === 'FAILED';
  const needsAnalysis = status === 'REVIEW_REQUIRED';
  const busyPipeline = processing || analyzing;
  const editDisabled = saving || analyzing || processing;

  return (
    <div className="detail">
      <Link to="/results" className="back-link">
        <ArrowLeft size={14} aria-hidden="true" />
        AI results
      </Link>

      <div className="detail-title-row">
        <div className="detail-title-wrap">
          <span className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Recording · {formatDate(detail.recording.createdAt)}
          </span>
          <h1 className="detail-title">{displayName}</h1>
          <div className="detail-meta">
            <StatusPill status={status} />
            <span>{formatDateTime(detail.recording.createdAt)}</span>
            <span className="sep">·</span>
            <span>{formatDurationLabel(detail.recording.durationSeconds)}</span>
            {detail.recording.fileSize ? (
              <>
                <span className="sep">·</span>
                <span>{formatBytes(detail.recording.fileSize)}</span>
              </>
            ) : null}
          </div>
        </div>

        <div className="detail-actions">
          {transcript && (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => void handleAnalyze()}
              disabled={busyPipeline || saving || statusProcessing}
            >
              {analyzing ? (
                <LoaderCircle size={14} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
              ) : (
                <RefreshCw size={14} aria-hidden="true" />
              )}
              {analyzing ? 'Analyzing…' : 'Re-analyze'}
            </button>
          )}
          {(canProcess || needsAnalysis) && !transcript?.text && (
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={() => void handleProcess()}
              disabled={busyPipeline || statusProcessing}
            >
              {processing ? (
                <LoaderCircle size={14} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
              ) : (
                <Sparkles size={14} aria-hidden="true" />
              )}
              {processing ? 'Processing…' : 'Run AI processing'}
            </button>
          )}
          {needsAnalysis && transcript?.text && (
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={() => void handleProcess()}
              disabled={busyPipeline || statusProcessing}
            >
              {processing ? (
                <LoaderCircle size={14} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
              ) : (
                <Sparkles size={14} aria-hidden="true" />
              )}
              {processing ? 'Processing…' : 'Run analysis'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setDeleteOpen(true)}
            disabled={deleteBusy}
          >
            <Trash size={14} aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>

      <div className="detail-player-wrap">
        <AudioPlayer
          token={token}
          recordingId={detail.recording.id}
          fallbackDuration={detail.recording.durationSeconds}
        />
      </div>

      {statusProcessing && (
        <div className="notice notice--info rec-notice" role="status">
          <LoaderCircle size={16} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
          <div className="notice-body">
            <div className="notice-title">Still working on this note</div>
            <div className="notice-desc">
              {status === 'TRANSCRIBING'
                ? 'Whisper is turning the audio into text. This page refreshes on its own.'
                : 'The summary, key points, and tasks are being extracted. This page refreshes on its own.'}
            </div>
          </div>
        </div>
      )}

      {status === 'REVIEW_REQUIRED' && (
        <div className="notice notice--warn rec-notice" role="status">
          <Info size={16} aria-hidden="true" />
          <div className="notice-body">
            <div className="notice-title">The analysis hasn’t run yet</div>
            <div className="notice-desc">
              The transcript is ready, but the summary, key points, and tasks haven’t been extracted.
              {transcript?.text
                ? ' Run the analysis below, or edit the transcript first.'
                : ' Run the AI processing to transcribe and analyze this note.'}
              {transcript?.text && (
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => void handleAnalyze()}
                  disabled={busyPipeline || saving || statusProcessing}
                >
                  {analyzing && (
                    <LoaderCircle size={14} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
                  )}
                  {analyzing ? 'Analyzing…' : 'Run analysis'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {status === 'FAILED' && (
        <div className="notice notice--error rec-notice" role="alert">
          <CircleX size={16} aria-hidden="true" />
          <div className="notice-body">
            <div className="notice-title">Processing didn’t finish</div>
            <div className="notice-desc">
              The last processing run failed. Your audio is still here.
              {transcript?.text
                ? ' You can retry the analysis, or re-run the whole pipeline.'
                : ' Try processing this note again.'}
            </div>
          </div>
        </div>
      )}

      {status === 'UPLOADED' && (
        <div className="notice notice--info rec-notice" role="status">
          <Info size={16} aria-hidden="true" />
          <div className="notice-body">
            <div className="notice-title">This note is waiting to be processed</div>
            <div className="notice-desc">
              The audio was uploaded but hasn’t been transcribed yet.
              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={() => void handleProcess()}
                disabled={busyPipeline || statusProcessing}
              >
                {processing && (
                  <LoaderCircle size={14} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
                )}
                {processing ? 'Processing…' : 'Run AI processing'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-col">
          <section className="detail-card">
            <div className="detail-card-head">
              <div>
                <div className="detail-card-kicker">
                  <Mic size={13} aria-hidden="true" />
                  Transcript
                </div>
                <h2 className="detail-card-title">What was said</h2>
              </div>
            </div>

            {transcript ? (
              <>
                <textarea
                  className="textarea transcript-textarea"
                  value={transcriptText}
                  onChange={(event) => setTranscriptText(event.target.value)}
                  disabled={editDisabled}
                  spellCheck
                  aria-label="Transcript text"
                  placeholder="The transcript will appear here."
                />
                <div className="transcript-foot">
                  <div className="editor-meta">
                    <span>
                      {wordCount} word{wordCount === 1 ? '' : 's'}
                    </span>
                    <span>
                      {transcriptText.length} character{transcriptText.length === 1 ? '' : 's'}
                    </span>
                    {confidence && <span>{confidence} confidence</span>}
                    {transcript.language && <span>{formatLanguage(transcript.language)}</span>}
                    {transcript.isEditable === false && <span>Editing locked</span>}
                  </div>
                  <div className="editor-actions">
                    {dirty && <span className="dirty-flag">Unsaved changes</span>}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setTranscriptText(savedText)}
                      disabled={!dirty || editDisabled}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void handleSave()}
                      disabled={!dirty || editDisabled || !transcriptText.trim()}
                    >
                      {saving && <span className="btn-spinner" aria-hidden="true" />}
                      {saving ? 'Saving…' : 'Save changes'}
                    </button>
                  </div>
                </div>
                <p className="task-card-note">
                  Fix names or jargon, then save. Press <strong>Ctrl/⌘ + S</strong> to save quickly;
                  re-run the analysis afterwards to refresh the summary and tasks.
                </p>
              </>
            ) : statusProcessing ? (
              <div className="ai-shimmer" aria-hidden="true">
                <div className="sk sk-line" style={{ width: '94%' }} />
                <div className="sk sk-line" style={{ width: '88%' }} />
                <div className="sk sk-line" style={{ width: '71%' }} />
                <div className="sk sk-line" style={{ width: '90%' }} />
                <div className="sk sk-line" style={{ width: '54%' }} />
                <div className="sk" style={{ height: 84, marginTop: 12, borderRadius: 14 }} />
              </div>
            ) : (
              <EmptyState
                icon={<Mic size={18} />}
                title="No transcript yet"
                text={
                  status === 'REVIEW_REQUIRED'
                    ? 'The analysis needs a transcript first. Run AI processing to transcribe the audio and extract the rest.'
                    : 'This note hasn’t been transcribed. Run the AI pipeline to turn the audio into text, a summary, and tasks.'
                }
                action={
                  (canProcess || needsAnalysis) && (
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      onClick={() => void handleProcess()}
                      disabled={busyPipeline}
                    >
                      {processing && (
                        <LoaderCircle
                          size={14}
                          style={{ animation: 'spin 0.9s linear infinite' }}
                          aria-hidden="true"
                        />
                      )}
                      {processing ? 'Processing…' : 'Run AI processing'}
                    </button>
                  )
                }
              />
            )}
          </section>
        </div>

        <div className="detail-col">
          <section className="detail-card">
            <div className="detail-card-head">
              <div>
                <div className="detail-card-kicker">
                  <Sparkles size={13} aria-hidden="true" />
                  AI summary
                </div>
                <h2 className="detail-card-title">The gist</h2>
              </div>
            </div>

            {hasSummary ? (
              <p className="ai-summary">{detail.summary}</p>
            ) : statusProcessing ? (
              <div className="ai-shimmer" aria-hidden="true">
                <div className="sk sk-line" style={{ width: '92%' }} />
                <div className="sk sk-line" style={{ width: '84%' }} />
                <div className="sk sk-line" style={{ width: '58%' }} />
              </div>
            ) : (
              <p className="task-card-note" style={{ marginTop: 0 }}>
                No summary yet.{needsAnalysis ? ' Run the analysis to generate one from the transcript.' : ''}
              </p>
            )}

            {hasKeyPoints ? (
              <ol className="keypoints">
                {detail.keyPoints.map((point, index) => (
                  <li className="kp-item" key={`${index}-${point.slice(0, 24)}`}>
                    <span className="kp-index">{String(index + 1).padStart(2, '0')}</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ol>
            ) : statusProcessing ? (
              <div className="keypoints" aria-hidden="true">
                <div className="ai-shimmer" style={{ paddingTop: 14 }}>
                  <div className="sk sk-line" style={{ width: '86%' }} />
                  <div className="sk sk-line" style={{ width: '72%' }} />
                  <div className="sk sk-line" style={{ width: '80%' }} />
                </div>
              </div>
            ) : null}
          </section>

          <section className="detail-card">
            <div className="detail-card-head">
              <div>
                <div className="detail-card-kicker">
                  <ListChecks size={13} aria-hidden="true" />
                  Action items
                </div>
                <h2 className="detail-card-title">What to do next</h2>
              </div>
              {detail.tasks.length > 0 && (
                <span className="count-chip">{detail.tasks.length}</span>
              )}
            </div>

            {detail.tasks.length > 0 ? (
              <>
                <div className="task-list">
                  {detail.tasks.map((task) => (
                    <div
                      key={task.id}
                      className={`task-card${task.completed ? ' is-completed' : ''}`}
                    >
                      <CheckBox
                        checked={task.completed}
                        disabled={togglingIds.has(task.id)}
                        label={`${task.completed ? 'Reopen' : 'Complete'} task: ${task.description.slice(0, 60)}`}
                        onChange={() => void toggleTask(task)}
                      />
                      <div className="task-card-body">
                        <div className="task-desc">{task.description}</div>
                        <div className="task-tags">
                          <PriorityChip priority={task.priority} />
                          <DueDate deadline={task.deadline} completed={task.completed} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="task-card-note">
                  Ticks are saved instantly.{' '}
                  <Link to="/tasks" className="link">
                    Manage all tasks
                  </Link>
                </p>
              </>
            ) : statusProcessing ? (
              <div className="ai-shimmer" aria-hidden="true">
                <div className="sk" style={{ height: 58, borderRadius: 14 }} />
                <div className="sk" style={{ height: 58, borderRadius: 14 }} />
              </div>
            ) : (
              <p className="task-card-note" style={{ marginTop: 0 }}>
                No tasks were extracted from this note.
                {needsAnalysis ? ' Run the analysis to look for action items.' : ''}
              </p>
            )}
          </section>

          <section className="detail-card">
            <div className="detail-card-head">
              <div>
                <div className="detail-card-kicker">
                  <Info size={13} aria-hidden="true" />
                  Details
                </div>
                <h2 className="detail-card-title">The fine print</h2>
              </div>
            </div>
            <div className="meta-list">
              <div className="meta-row">
                <span className="meta-key">Status</span>
                <span className="meta-val">
                  <StatusPill status={status} />
                </span>
              </div>
              <div className="meta-row">
                <span className="meta-key">Recorded</span>
                <span className="meta-val">{formatDateTime(detail.recording.createdAt)}</span>
              </div>
              <div className="meta-row">
                <span className="meta-key">Duration</span>
                <span className="meta-val">
                  {formatDurationLabel(detail.recording.durationSeconds)}
                </span>
              </div>
              <div className="meta-row">
                <span className="meta-key">File size</span>
                <span className="meta-val">{formatBytes(detail.recording.fileSize)}</span>
              </div>
              {transcript && (
                <>
                  <div className="meta-row">
                    <span className="meta-key">Transcript updated</span>
                    <span className="meta-val">{formatDateTime(transcript.updatedAt)}</span>
                  </div>
                  <div className="meta-row">
                    <span className="meta-key">Key points</span>
                    <span className="meta-val">{detail.keyPoints.length}</span>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this recording?"
        text={`“${displayName}”, its audio, transcript, and analysis will be permanently removed. This can’t be undone.`}
        confirmLabel="Delete recording"
        cancelLabel="Keep it"
        busy={deleteBusy}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!deleteBusy) setDeleteOpen(false);
        }}
      />
    </div>
  );
};

export default RecordingDetail;
