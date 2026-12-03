import { actor, body, clients, field, HttpError, json, unwrap } from './lib.js';

function sessionPayload(session) {
  if (!session) throw new HttpError(401, 'No session was created. Check email confirmation settings.');
  return { accessToken: session.access_token, refreshToken: session.refresh_token, expiresAt: session.expires_at };
}

async function ensureProfile(user, data = {}) {
  const { db } = clients();
  const existing = unwrap(await db.from('profiles').select('*').eq('user_id', user.id).maybeSingle());
  if (existing) return existing;
  const profile = {
    user_id: user.id,
    email: user.email || '',
    full_name: field(data, 'fullName', user.user_metadata?.full_name || user.email?.split('@')[0] || ''),
    phone_number: field(data, 'phoneNumber', user.user_metadata?.phone_number || ''),
    address: field(data, 'address', user.user_metadata?.address || ''),
    governorate: field(data, 'governorate', user.user_metadata?.governorate || ''),
    role: 'Customer',
  };
  return unwrap(await db.from('profiles').insert(profile).select().single());
}

export async function authRoutes(request, parts) {
  const method = request.method;
  const data = method === 'POST' ? await body(request) : {};
  const { db, auth } = clients();
  if (method === 'POST' && parts[1] === 'register') {
    const email = String(field(data, 'email', '')).trim();
    const password = String(field(data, 'password', ''));
    if (!email.includes('@') || password.length < 6) throw new HttpError(400, 'Valid email and password of at least 6 characters required.');
    const origin = new URL(request.url).origin;
    const result = await auth.auth.signUp({ email, password, options: { emailRedirectTo: `${origin}/login`, data: { full_name: field(data, 'fullName', ''),
      phone_number: field(data, 'phoneNumber', ''), address: field(data, 'address', ''), governorate: field(data, 'governorate', '') } } });
    if (result.error) throw new HttpError(400, result.error.message);
    return json({ message: 'Check your email to confirm your account.' }, 201);
  }
  if (method === 'POST' && parts[1] === 'login') {
    const result = await auth.auth.signInWithPassword({ email: field(data, 'email'), password: field(data, 'password') });
    if (result.error) throw new HttpError(401, result.error.message);
    await ensureProfile(result.data.user);
    return json(sessionPayload(result.data.session));
  }
  if (method === 'POST' && parts[1] === 'google-login') {
    const result = await auth.auth.signInWithIdToken({ provider: 'google', token: field(data, 'token') });
    if (result.error) throw new HttpError(401, result.error.message);
    await ensureProfile(result.data.user);
    return json(sessionPayload(result.data.session));
  }
  if (method === 'POST' && parts[1] === 'refresh-token') {
    const result = await auth.auth.refreshSession({ refresh_token: field(data, 'refreshToken') });
    if (result.error) throw new HttpError(401, result.error.message);
    return json(sessionPayload(result.data.session));
  }
  if (method === 'GET' && parts[1] === 'me') {
    const user = await actor(request, true);
    return json({ id: user.id, email: user.email, role: user.profile?.role || 'Customer', name: user.profile?.full_name || user.email?.split('@')[0], phoneNumber: user.profile?.phone_number, address: user.profile?.address, governorate: user.profile?.governorate, createdAt: user.profile?.created_at });
  }
  if (method === 'POST' && parts[1] === 'forgot-password') {
    const origin = new URL(request.url).origin;
    const result = await auth.auth.resetPasswordForEmail(field(data, 'email'), { redirectTo: `${origin}/reset-password` });
    if (result.error) throw new HttpError(400, result.error.message);
    return json({ message: 'If the account exists, a reset email has been sent.' });
  }
  if (method === 'POST' && parts[1] === 'reset-password') {
    const token = field(data, 'token');
    const password = field(data, 'newPassword');
    if (!token || !password || String(password).length < 6) throw new HttpError(400, 'A recovery token and new password are required.');
    const session = await auth.auth.setSession({ access_token: token, refresh_token: field(data, 'refreshToken', '') });
    if (session.error) throw new HttpError(400, session.error.message);
    const result = await auth.auth.updateUser({ password });
    if (result.error) throw new HttpError(400, result.error.message);
    return json({ message: 'Password updated.' });
  }
  if (method === 'POST' && parts[1] === 'send-email-verification') {
    const result = await auth.auth.resend({ type: 'signup', email: field(data, 'email') });
    if (result.error) throw new HttpError(400, result.error.message);
    return json({ message: 'Verification email sent.' });
  }
  if (method === 'POST' && parts[1] === 'logout') {
    await actor(request, true);
    return json({ message: 'Signed out on this device.' });
  }
  throw new HttpError(404, 'Route not found.');
}

export async function userRoutes(request, parts, url) {
  const user = await actor(request, true, parts[1] === 'customers');
  const { db } = clients();
  if (parts[1] === 'customers' && request.method === 'GET') {
    const { pagination, page } = await import('./lib.js');
    const { from, pageSize } = pagination(url);
    const result = await db.from('profiles').select('*', { count: 'exact' }).eq('role', 'Customer').range(from, from + pageSize - 1);
    const rows = unwrap(result) || [];
    return json(page(rows.map(p => ({ id: p.user_id, email: p.email, fullName: p.full_name, phoneNumber: p.phone_number, address: p.address, governorate: p.governorate, createdAt: p.created_at })), result.count || 0, url));
  }
  const p = user.profile || await ensureProfile({ id: user.id, email: user.email });
  if (parts[1] === 'profile-status' && request.method === 'GET') return json({ isProfileComplete: !!(p.full_name && p.phone_number && p.governorate) });
  if (parts[1] === 'profile' && request.method === 'GET') return json({ id: p.user_id, fullName: p.full_name, email: p.email, phoneNumber: p.phone_number, address: p.address, governorate: p.governorate, role: p.role });
  if ((parts[1] === 'profile' && request.method === 'PUT') || (parts[1] === 'complete-profile' && request.method === 'POST')) {
    const data = await body(request);
    const next = {
      full_name: field(data, 'fullName', p.full_name),
      phone_number: field(data, 'phoneNumber', p.phone_number),
      address: field(data, 'address', p.address),
      governorate: field(data, 'governorate', p.governorate),
    };
    unwrap(await db.from('profiles').update(next).eq('user_id', user.id));
    return json({ message: 'Profile updated.', fullName: next.full_name, phoneNumber: next.phone_number, address: next.address, governorate: next.governorate });
  }
  throw new HttpError(404, 'Route not found.');
}
