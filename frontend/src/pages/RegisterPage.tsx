import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ fullName: '', email: '', phoneNumber: '', address: '', governorate: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register(form.fullName, form.email, form.phoneNumber, form.address, form.governorate, form.password);
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إنشاء الحساب');
    } finally {
      setBusy(false);
    }
  }

  return <div className="min-h-screen bg-purple-50 px-4 py-10" dir="rtl">
    <div className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-xl">
      <h1 className="mb-5 text-2xl font-bold text-purple-900">إنشاء حساب</h1>
      {sent ? <p className="rounded-xl bg-green-50 p-4 text-green-800">تم إرسال رسالة تأكيد إلى بريدك الإلكتروني. أكد الحساب ثم <Link to="/login" className="underline">سجل الدخول</Link>.</p> :
        <form onSubmit={submit} className="space-y-4">
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
          {([
            ['fullName', 'الاسم الكامل', 'text'], ['email', 'البريد الإلكتروني', 'email'],
            ['phoneNumber', 'رقم الهاتف', 'tel'], ['address', 'العنوان', 'text'],
            ['governorate', 'المحافظة', 'text'], ['password', 'كلمة المرور', 'password'],
          ] as const).map(([key, label, type]) => <label key={key} className="block text-sm font-medium text-gray-700">
            {label}
            <input type={type} value={form[key]} required minLength={key === 'password' ? 6 : undefined}
              autoComplete={key === 'password' ? 'new-password' : undefined}
              onChange={event => setForm(previous => ({ ...previous, [key]: event.target.value }))}
              className="mt-1 block w-full rounded-xl border border-purple-200 px-4 py-3" />
          </label>)}
          <button disabled={busy} className="w-full rounded-xl bg-purple-600 px-4 py-3 font-bold text-white disabled:opacity-50">{busy ? 'جاري الإنشاء...' : 'إنشاء حساب'}</button>
        </form>}
      <Link to="/login" className="mt-5 inline-block text-purple-700 underline">لديك حساب؟ سجل الدخول</Link>
    </div>
  </div>;
}
