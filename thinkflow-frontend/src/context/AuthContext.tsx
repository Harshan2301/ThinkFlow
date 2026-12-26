import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  login as serviceLogin,
  register as serviceRegister,
  getToken,
  setToken,
  removeToken,
  isAuthenticated,
  getCurrentUsername,
} from '../services/auth.service';

export interface AuthContextValue {
  isAuthenticated: boolean;
  token: string | null;
  username: string | null;
  isLoading: boolean;
  logout: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setTokenState] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    // Restore authentication state from localStorage on reload
    const storedToken = getToken();
    setTokenState(storedToken);

    if (storedToken) {
      setIsAuthenticated(true);
      setUsername(getCurrentUsername());
    }

    setIsLoading(false);
  }, []);

  // Listener to restore auth state if token is removed externally
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === 'thinkflow_token') {
        setTokenState(event.newValue || null);
        if (event.newValue) {
          setIsAuthenticated(true);
          setUsername(getCurrentUsername());
        } else {
          setIsAuthenticated(false);
          setUsername(null);
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Clear the session when the API reports an expired or invalid token
  useEffect(() => {
    const handleUnauthorized = () => {
      removeToken();
      setTokenState(null);
      setIsAuthenticated(false);
      setUsername(null);
    };
    window.addEventListener('thinkflow:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('thinkflow:unauthorized', handleUnauthorized);
  }, []);

  const logout = () => {
    removeToken();
    setTokenState(null);
    setIsAuthenticated(false);
    setUsername(null);
  };

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await serviceLogin({ email, password });
      setToken(response.token);
      setTokenState(response.token);
      setUsername(response.username);
      setIsAuthenticated(true);
    } catch (error) {
      setUsername(null);
      setIsAuthenticated(false);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (username: string, email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await serviceRegister({ username, email, password });
      setToken(response.token);
      setTokenState(response.token);
      setUsername(response.username);
      setIsAuthenticated(true);
    } catch (error) {
      setUsername(null);
      setIsAuthenticated(false);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{
      isAuthenticated,
      token,
      username,
      isLoading,
      logout,
      login,
      register,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
