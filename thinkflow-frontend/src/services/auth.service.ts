import { api, type AuthResponse } from './api';

export type { AuthResponse };

export interface RegisterData {
  username: string;
  email: string;
  password: string;
}

export interface LoginData {
  email: string;
  password: string;
}

const TOKEN_KEY = 'thinkflow_token';

export const register = async (data: RegisterData): Promise<AuthResponse> =>
  api.auth.register(data.username, data.email, data.password);

export const login = async (data: LoginData): Promise<AuthResponse> =>
  api.auth.login(data.email, data.password);

export const getToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
};

export const setToken = (token: string): void => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(TOKEN_KEY, token);
  }
};

export const removeToken = (): void => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(TOKEN_KEY);
  }
};

export const isAuthenticated = (): boolean => !!getToken();

export const logout = (): void => {
  removeToken();
};

const decodeJwtPayload = (token: string): Record<string, unknown> | null => {
  try {
    const segment = token.split('.')[1];
    if (!segment) return null;
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    return JSON.parse(decodeURIComponent(escape(atob(padded))));
  } catch {
    try {
      const segment = token.split('.')[1];
      return segment ? JSON.parse(atob(segment)) : null;
    } catch {
      return null;
    }
  }
};

export const getCurrentUsername = (): string | null => {
  const token = getToken();
  if (!token) return null;
  const payload = decodeJwtPayload(token);
  const username = payload?.username;
  return typeof username === 'string' && username.trim() ? username : null;
};

export default {
  register,
  login,
  getToken,
  setToken,
  removeToken,
  isAuthenticated,
  logout,
  getCurrentUsername,
};
