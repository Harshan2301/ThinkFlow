import { Clock } from 'lucide-react';
import type { RecordingStatus, TaskPriority } from '../services/api';
import {
  describeDeadline,
  isProcessingStatus,
  statusLabel,
  statusTone,
} from '../lib/format';

export const StatusPill = ({ status }: { status: RecordingStatus | string }) => {
  const tone = statusTone(status);
  const processing = isProcessingStatus(status);
  return (
    <span className={`pill pill--${tone}${processing ? ' pill--pulse' : ''}`}>
      <span className="pill-dot" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
};

export const PriorityChip = ({ priority }: { priority: TaskPriority }) => (
  <span className={`priority priority--${priority}`}>
    <span className="priority-dot" aria-hidden="true" />
    {priority}
  </span>
);

interface CheckBoxProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}

export const CheckBox = ({ checked, onChange, label, disabled = false }: CheckBoxProps) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    className={`check${checked ? ' is-checked' : ''}`}
    disabled={disabled}
    onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();
      onChange();
    }}
  >
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3 8.5L6.5 12L13 4.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </button>
);

interface DueDateProps {
  deadline: string | null | undefined;
  completed?: boolean;
  withIcon?: boolean;
}

export const DueDate = ({ deadline, completed = false, withIcon = true }: DueDateProps) => {
  const info = describeDeadline(deadline, completed);
  if (!info) return null;
  const tone = info.overdue ? ' is-overdue' : info.soon ? ' is-soon' : '';
  return (
    <span className={`due${tone}`}>
      {withIcon && <Clock size={12} aria-hidden="true" />}
      {info.text}
    </span>
  );
};
