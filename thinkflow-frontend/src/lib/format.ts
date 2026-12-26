import type { RecordingStatus } from '../services/api';

export const formatTimer = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

export const formatDurationLabel = (seconds: number | null | undefined): string => {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return '—';
  const safe = Math.max(0, Math.round(seconds));
  if (safe < 60) return `${safe}s`;
  return formatTimer(safe);
};

export const formatTotalDuration = (seconds: number): string => {
  const safe = Math.max(0, Math.round(seconds));
  if (safe === 0) return '0s';
  if (safe < 60) return `${safe}s`;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  return secs > 0 ? `${minutes}m ${secs}s` : `${minutes}m`;
};

export const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
};

export const formatDateShort = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
};

export const formatDateTime = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
};

export const formatDeadlineTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(date);
};

export const describeDeadline = (
  iso: string | null | undefined,
  completed = false,
): { text: string; overdue: boolean; soon: boolean } | null => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDue = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOfDue - startOfToday) / 86400000);
  const time = formatDeadlineTime(iso);

  if (dayDiff < 0) {
    const overdueDays = Math.abs(dayDiff);
    return {
      text: `${overdueDays === 1 ? 'Yesterday' : `${overdueDays}d overdue`} · ${time}`,
      overdue: !completed,
      soon: false,
    };
  }
  if (dayDiff === 0) {
    return {
      text: `Today · ${time}`,
      overdue: !completed && date.getTime() < now.getTime(),
      soon: !completed,
    };
  }
  if (dayDiff === 1) {
    return { text: `Tomorrow · ${time}`, overdue: false, soon: !completed };
  }
  if (dayDiff < 7) {
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date);
    return { text: `${weekday} · ${time}`, overdue: false, soon: false };
  }
  const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
  return { text: `${monthDay} · ${time}`, overdue: false, soon: false };
};

export const formatBytes = (bytes: number | null | undefined): string => {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const formatPercent = (score: number | null | undefined): string | null => {
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  const normalized = score > 1 ? score / 100 : score;
  return `${Math.round(Math.max(0, Math.min(1, normalized)) * 100)}%`;
};

export const formatLanguage = (language: string | null | undefined): string => {
  if (!language) return '—';
  const trimmed = language.trim();
  if (!trimmed) return '—';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

export const initialsOf = (name: string | null | undefined): string => {
  const clean = (name || '').trim();
  if (!clean) return 'T';
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

export const greetingForHour = (hour: number): string => {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

export const statusLabel = (status: RecordingStatus | string): string => {
  switch (status) {
    case 'UPLOADED':
      return 'Queued';
    case 'TRANSCRIBING':
      return 'Transcribing';
    case 'ANALYZING':
      return 'Analyzing';
    case 'REVIEW_REQUIRED':
      return 'Needs review';
    case 'COMPLETED':
      return 'Completed';
    case 'FAILED':
      return 'Failed';
    default:
      return status;
  }
};

export const statusTone = (
  status: RecordingStatus | string,
): 'mint' | 'amber' | 'rose' | 'sky' | 'neutral' => {
  switch (status) {
    case 'COMPLETED':
      return 'mint';
    case 'TRANSCRIBING':
    case 'ANALYZING':
      return 'amber';
    case 'REVIEW_REQUIRED':
      return 'sky';
    case 'FAILED':
      return 'rose';
    default:
      return 'neutral';
  }
};

export const isProcessingStatus = (status: RecordingStatus | string): boolean =>
  status === 'TRANSCRIBING' || status === 'ANALYZING';

export const isInProgressStatus = (status: RecordingStatus | string): boolean =>
  status === 'UPLOADED' || status === 'TRANSCRIBING' || status === 'ANALYZING' || status === 'REVIEW_REQUIRED';

export const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
};
