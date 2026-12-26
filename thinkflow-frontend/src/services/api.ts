const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8080/api'
).replace(/\/+$/, '');

export type RecordingStatus =
  | 'UPLOADED'
  | 'TRANSCRIBING'
  | 'ANALYZING'
  | 'REVIEW_REQUIRED'
  | 'COMPLETED'
  | 'FAILED';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskStatus = 'PENDING' | 'COMPLETED';

export interface AuthResponse {
  token: string;
  userId: number;
  username: string;
}

export interface RecordingSummary {
  id: number;
  originalFilename: string | null;
  durationSeconds: number | null;
  fileSize: number | null;
  status: RecordingStatus;
  createdAt: string;
  summary: string | null;
  keyPoints: string[];
  taskCount: number;
  hasTranscript: boolean;
}

export interface Transcript {
  id: number;
  recordingId: number;
  text: string;
  language: string | null;
  confidenceScore: number | null;
  isEditable: boolean | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: number;
  recordingId: number | null;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  deadline: string | null;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface RecordingDetail {
  recording: RecordingSummary;
  transcript: Transcript | null;
  summary: string | null;
  keyPoints: string[];
  tasks: TaskItem[];
}

export interface CreateTaskPayload {
  description: string;
  priority?: TaskPriority;
  deadline?: string | null;
}

export interface UpdateTaskPayload {
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  deadline?: string | null;
  completed?: boolean;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
  formData?: FormData;
  raw?: boolean;
}

const statusMessage = (status: number): string => {
  switch (status) {
    case 400:
      return 'The request could not be completed. Please check the details and try again.';
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'You do not have permission to do that.';
    case 404:
      return 'We could not find what you were looking for.';
    case 409:
      return 'That already exists.';
    case 413:
      return 'That file is too large to upload.';
    case 502:
      return 'The AI service could not complete the request. Please try again.';
    case 503:
      return 'AI processing is not configured on the server.';
    default:
      return 'Something went wrong. Please try again.';
  }
};

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      if (data && typeof data.message === 'string' && data.message.trim()) {
        return data.message.trim();
      }
      if (data && typeof data.error === 'string' && data.error.trim()) {
        return data.error.trim();
      }
      if (data && Array.isArray(data.errors) && data.errors[0]) {
        const first = data.errors[0];
        if (typeof first === 'string') return first;
        if (typeof first.defaultMessage === 'string') return first.defaultMessage;
      }
    } else {
      const text = (await response.text()).trim();
      if (text) return text.slice(0, 300);
    }
  } catch {
    // fall through to the status-based message
  }
  return statusMessage(response.status);
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError(
      'Unable to reach the ThinkFlow server. Check your connection and try again.',
      0,
    );
  }

  if (!response.ok) {
    const message = await extractErrorMessage(response);
    if (response.status === 401 && options.token) {
      window.dispatchEvent(new Event('thinkflow:unauthorized'));
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (options.raw) {
    return (await response.blob()) as unknown as T;
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  const text = await response.text();
  return (text || undefined) as unknown as T;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }),
    register: (username: string, email: string, password: string) =>
      request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: { username, email, password },
      }),
  },
  recordings: {
    list: (token: string, signal?: AbortSignal) =>
      request<RecordingSummary[]>('/recordings', { token, signal }),
    get: (token: string, id: number | string, signal?: AbortSignal) =>
      request<RecordingDetail>(`/recordings/${id}`, { token, signal }),
    upload: (
      token: string,
      file: File | Blob,
      filename: string,
      durationSeconds: number,
      signal?: AbortSignal,
    ) => {
      const formData = new FormData();
      formData.append('file', file, filename);
      formData.append('durationSeconds', String(Math.max(1, Math.round(durationSeconds))));
      return request<RecordingSummary>('/recordings/upload', {
        method: 'POST',
        token,
        formData,
        signal,
      });
    },
    process: (token: string, id: number | string) =>
      request<RecordingDetail>(`/recordings/${id}/process`, { method: 'POST', token }),
    remove: (token: string, id: number | string) =>
      request<void>(`/recordings/${id}`, { method: 'DELETE', token }),
    audio: (token: string, id: number | string, signal?: AbortSignal) =>
      request<Blob>(`/recordings/${id}/audio`, { token, signal, raw: true }),
  },
  transcripts: {
    update: (token: string, id: number | string, text: string) =>
      request<Transcript>(`/transcripts/${id}`, {
        method: 'PUT',
        token,
        body: { text },
      }),
    analyze: (token: string, transcriptId: number | string) =>
      request<RecordingDetail>(`/transcripts/${transcriptId}/analyze`, {
        method: 'POST',
        token,
      }),
  },
  tasks: {
    list: (token: string, signal?: AbortSignal) =>
      request<TaskItem[]>('/tasks', { token, signal }),
    create: (token: string, payload: CreateTaskPayload) =>
      request<TaskItem>('/tasks', { method: 'POST', token, body: payload }),
    update: (token: string, id: number | string, payload: UpdateTaskPayload) =>
      request<TaskItem>(`/tasks/${id}`, { method: 'PATCH', token, body: payload }),
    remove: (token: string, id: number | string) =>
      request<void>(`/tasks/${id}`, { method: 'DELETE', token }),
  },
};

export default api;
