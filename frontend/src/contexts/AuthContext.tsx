import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface User {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  address?: string;
  governorate?: string;
  role: 'user' | 'admin';
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ redirectTo: string }>;
  googleLogin: (idToken: string) => Promise<{ redirectTo: string }>;
  register: (fullName: string, email: string, phoneNumber: string, address: string, governorate: string, password: string) => Promise<void>;
  logout: () => void;
  updateUserProfile: (data: Partial<User>) => void;
  isAuthenticated: boolean;
  userRole: 'user' | 'admin' | null;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (email: string, token: string, newPassword: string) => Promise<void>;
  sendEmailVerification: (email: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}

const apiUrl = import.meta.env.VITE_API_BASE_URL || window.location.origin;

async function post(path: string, data: unknown) {
  const response = await fetch(`${apiUrl}/api/auth/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || result.Message || 'Request failed');
  return result;
}

async function refreshToken() {
  const token = localStorage.getItem('refreshToken');
  if (!token) throw new Error('No refresh token');
  const session = await post('refresh-token', { refreshToken: token });
  localStorage.setItem('accessToken', session.accessToken);
  localStorage.setItem('refreshToken', session.refreshToken);
  return session.accessToken as string;
}

async function loadUser(token: string): Promise<User> {
  let response = await fetch(`${apiUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 401) {
    token = await refreshToken();
    response = await fetch(`${apiUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  }
  if (!response.ok) throw new Error('Session expired');
  const p = await response.json();
  return { id: p.id, name: p.name || 'المستخدم', email: p.email, phoneNumber: p.phoneNumber,
    address: p.address, governorate: p.governorate, role: p.role === 'Admin' ? 'admin' : 'user',
    createdAt: p.createdAt || new Date().toISOString() };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) { setLoading(false); return; }
    loadUser(token).then(setUser).catch(() => {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
    }).finally(() => setLoading(false));
  }, []);

  const acceptSession = async (session: { accessToken: string; refreshToken: string }) => {
    localStorage.setItem('accessToken', session.accessToken);
    localStorage.setItem('refreshToken', session.refreshToken);
    const next = await loadUser(session.accessToken);
    setUser(next);
    return { redirectTo: next.role === 'admin' ? '/admin/notifications' : '/' };
  };

  const login = async (email: string, password: string) => acceptSession(await post('login', { email, password }));
  const googleLogin = async (token: string) => acceptSession(await post('google-login', { token }));
  const register = async (fullName: string, email: string, phoneNumber: string, address: string, governorate: string, password: string) => {
    await post('register', { fullName, email, phoneNumber, address, governorate, password });
  };
  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
  };
  const updateUserProfile = (data: Partial<User>) => setUser(previous => previous ? { ...previous, ...data } : null);
  const forgotPassword = async (email: string) => { await post('forgot-password', { email }); };
  const resetPassword = async (email: string, token: string, newPassword: string) => {
    await post('reset-password', { email, token, newPassword });
  };
  const sendEmailVerification = async (email: string) => { await post('send-email-verification', { email }); };

  return <AuthContext.Provider value={{ user, loading, login, googleLogin, register, logout,
    updateUserProfile, isAuthenticated: !!user, userRole: user?.role || null,
    forgotPassword, resetPassword, sendEmailVerification }}>{children}</AuthContext.Provider>;
}
