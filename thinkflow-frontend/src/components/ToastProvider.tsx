import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CircleCheck, CircleX, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
  leaving: boolean;
}

interface ToastContextValue {
  push: (tone: ToastTone, title: string, description?: string) => number;
  success: (title: string, description?: string) => number;
  error: (title: string, description?: string) => number;
  info: (title: string, description?: string) => number;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

const AUTO_DISMISS_MS = 4600;
const LEAVE_MS = 220;

const iconFor = (tone: ToastTone) => {
  if (tone === 'success') return <CircleCheck size={17} />;
  if (tone === 'error') return <CircleX size={17} />;
  return <Info size={17} />;
};

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number[]>());

  const clearTimers = useCallback((id: number) => {
    const ids = timers.current.get(id);
    if (ids) {
      ids.forEach((timer) => window.clearTimeout(timer));
      timers.current.delete(id);
    }
  }, []);

  const remove = useCallback(
    (id: number) => {
      clearTimers(id);
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    },
    [clearTimers],
  );

  const dismiss = useCallback(
    (id: number) => {
      clearTimers(id);
      setToasts((prev) =>
        prev.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)),
      );
      const timer = window.setTimeout(() => remove(id), LEAVE_MS);
      timers.current.set(id, [timer]);
    },
    [clearTimers, remove],
  );

  const push = useCallback(
    (tone: ToastTone, title: string, description?: string) => {
      const id = nextId.current++;
      setToasts((prev) => {
        const next = [...prev, { id, tone, title, description, leaving: false }];
        return next.slice(-4);
      });
      const auto = window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
      timers.current.set(id, [auto]);
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((ids) => ids.forEach((timer) => window.clearTimeout(timer)));
      map.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      push,
      success: (title, description) => push('success', title, description),
      error: (title, description) => push('error', title, description),
      info: (title, description) => push('info', title, description),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast--${toast.tone}${toast.leaving ? ' is-leaving' : ''}`}
            role={toast.tone === 'error' ? 'alert' : 'status'}
          >
            <span className="toast-icon" aria-hidden="true">
              {iconFor(toast.tone)}
            </span>
            <div className="toast-body">
              <div className="toast-title">{toast.title}</div>
              {toast.description && <div className="toast-desc">{toast.description}</div>}
            </div>
            <button
              type="button"
              className="toast-close"
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export default ToastProvider;
