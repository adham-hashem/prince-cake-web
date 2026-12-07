import { createClient } from '@supabase/supabase-js';

let adminClient;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function clients() {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !secret) throw new HttpError(503, 'Supabase environment variables are missing.');
  adminClient ??= createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
  const auth = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
  return { db: adminClient, auth };
}

export function unwrap(result) {
  if (result.error) {
    console.error('Supabase error:', result.error);
    if (result.error.code === '23505') throw new HttpError(409, 'This value already exists.');
    if (result.error.code === 'PGRST116') throw new HttpError(404, 'Not found.');
    throw new HttpError(500, 'Database request failed.');
  }
  return result.data;
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function body(request) {
  if (request.headers.get('content-type')?.includes('multipart/form-data')) {
    const form = await request.formData();
    const values = {};
    for (const [key, value] of form) {
      const normalized = key.replace(/\[\]$/, '');
      if (normalized in values) values[normalized] = [].concat(values[normalized], value);
      else values[normalized] = value;
    }
    return values;
  }
  try { return await request.json(); }
  catch { return {}; }
}

export function field(data, name, fallback = undefined) {
  const key = Object.keys(data || {}).find(k => k.toLowerCase() === name.toLowerCase());
  return key === undefined ? fallback : data[key];
}

export function bool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return value === true || value === 'true' || value === 1 || value === '1';
}

export function number(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function positive(value, name) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new HttpError(400, `${name} must be a non-negative number.`);
  return n;
}

export function pagination(url) {
  const pageNumber = Math.max(1, Math.min(100000, Math.floor(number(url.searchParams.get('pageNumber'), 1))));
  const pageSize = Math.max(1, Math.min(1000, Math.floor(number(url.searchParams.get('pageSize'), 10))));
  return { pageNumber, pageSize, from: (pageNumber - 1) * pageSize };
}

export function page(items, totalItems, url) {
  const { pageNumber, pageSize } = pagination(url);
  return { items, totalItems, pageNumber, pageSize, totalPages: Math.ceil(totalItems / pageSize) };
}

export async function actor(request, required = false, admin = false) {
  const bearer = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) {
    if (required || admin) throw new HttpError(401, 'Authentication required.');
    return null;
  }
  const { db } = clients();
  const result = await db.auth.getUser(bearer);
  if (result.error || !result.data.user) {
    if (!required && !admin) return null;
    throw new HttpError(401, 'Invalid or expired session.');
  }
  const user = result.data.user;
  const profile = unwrap(await db.from('profiles').select('*').eq('user_id', user.id).maybeSingle());
  const identity = { id: user.id, email: user.email, profile: profile || null, admin: profile?.role === 'Admin' };
  if (admin && !identity.admin) throw new HttpError(403, 'Admin access required.');
  return identity;
}

export function cleanData(input, allowed) {
  const output = {};
  for (const name of allowed) {
    const value = field(input, name);
    if (value !== undefined) output[name] = value;
  }
  return output;
}

export function view(row) {
  if (!row) return null;
  return { ...row.data, id: row.id, createdAt: row.created_at ?? row.data?.createdAt };
}

export async function getOne(table, id) {
  const { db } = clients();
  return unwrap(await db.from(table).select('*').eq('id', id).maybeSingle());
}

export async function list(table, url, transform = view, apply = q => q) {
  const { db } = clients();
  const { from, pageSize } = pagination(url);
  const result = await apply(db.from(table).select('*', { count: 'exact' })).range(from, from + pageSize - 1);
  const rows = unwrap(result) || [];
  return page(rows.map(transform), result.count || 0, url);
}

export async function uploadImage(file, folder) {
  if (!(file instanceof File)) return null;
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) || file.size > 4 * 1024 * 1024) {
    throw new HttpError(400, 'Image must be JPG, PNG, WebP or AVIF and at most 4 MB.');
  }
  const { db } = clients();
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' }[file.type];
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  unwrap(await db.storage.from('product-images').upload(path, await file.arrayBuffer(), { contentType: file.type }));
  return db.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

// Payment codes: 0 = cash on delivery, 1 = e-wallet, 2 = InstaPay. Online payments need a receipt screenshot.
export async function paymentDetails(input) {
  const method = number(field(input, 'paymentMethod', 0));
  if (![0, 1, 2].includes(method)) throw new HttpError(400, 'Invalid payment method.');
  if (method === 0) return { paymentMethod: 0, paymentScreenshotUrl: null };
  const screenshot = field(input, 'paymentScreenshot');
  if (!(screenshot instanceof File)) throw new HttpError(400, 'Payment screenshot is required for online payments.');
  return { paymentMethod: method, paymentScreenshotUrl: await uploadImage(screenshot, 'payments') };
}

// Paying with an e-wallet (method 1) adds a 1% transfer fee to the amount the customer pays.
export const WALLET_FEE_RATE = 0.01;
export function walletFeeFor(amount, method) {
  return Number(method) === 1 ? Math.round(Number(amount) * WALLET_FEE_RATE * 100) / 100 : 0;
}
