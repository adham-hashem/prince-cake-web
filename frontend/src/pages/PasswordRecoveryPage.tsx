import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function PasswordRecoveryPage() {
  const location = useLocation();
  const reset = location.pathname === '/reset-password';
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (reset) {
        const fragment = new URLSearchParams(window.location.hash.slice(1));
        const token = fragment.get('access_token');
        const refreshToken = fragment.get('refresh_token');
        if (!token || !refreshToken) throw new Error('رابط إعادة التعيين غير صالح أو منتهي الصلاحية');
        const response = await fetch('/api/auth/reset-password', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, refreshToken, newPassword: password }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'تعذر تحديث كلمة المرور');
        history.replaceState(null, '', '/reset-password');
        setMessage('تم تغيير كلمة المرور. يمكنك تسجيل الدخول الآن.');
      } else {
        await forgotPassword(email);
        setMessage('إذا كان الحساب موجوداً، ستصلك رسالة لإعادة تعيين كلمة المرور.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حدث خطأ');
    } finally { setBusy(false); }
  }

  return <div className="min-h-screen bg-purple-50 px-4 py-10" dir="rtl">
    <div className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-xl">
      <h1 className="mb-5 text-2xl font-bold text-purple-900">{reset ? 'كلمة مرور جديدة' : 'نسيت كلمة المرور'}</h1>
      {message ? <p className="rounded-xl bg-green-50 p-4 text-green-800">{message}</p> :
        <form onSubmit={submit} className="space-y-4">
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
          <label className="block text-sm font-medium text-gray-700">{reset ? 'كلمة المرور الجديدة' : 'البريد الإلكتروني'}
            <input type={reset ? 'password' : 'email'} required minLength={reset ? 6 : undefined}
              value={reset ? password : email} onChange={event => reset ? setPassword(event.target.value) : setEmail(event.target.value)}
              className="mt-1 block w-full rounded-xl border border-purple-200 px-4 py-3" />
          </label>
          <button disabled={busy} className="w-full rounded-xl bg-purple-600 px-4 py-3 font-bold text-white disabled:opacity-50">{busy ? 'جاري الإرسال...' : 'إرسال'}</button>
        </form>}
      <Link to="/login" className="mt-5 inline-block text-purple-700 underline">العودة لتسجيل الدخول</Link>
    </div>
  </div>;
}
