import { actor, body, clients, HttpError, json, unwrap } from './lib.js';
import { authRoutes, userRoutes } from './auth.js';
import { products, simpleCatalog } from './catalog.js';
import { cartRoutes, orderRoutes, notificationRoutes } from './commerce.js';
import { cakeRoutes, customOrderRoutes } from './custom.js';

async function adminRoutes(request, parts) {
  await actor(request, true, true);
  const { db } = clients();
  if (parts[1] === 'season-visibility') {
    if (request.method === 'GET') {
      const row = unwrap(await db.from('app_settings').select('value').eq('key', 'season_visibility').single());
      return json(row.value);
    }
    if (request.method === 'PATCH') {
      const data = await body(request);
      const value = { showSummer: !!data.showSummer, showWinter: !!data.showWinter };
      unwrap(await db.from('app_settings').update({ value }).eq('key', 'season_visibility'));
      return json(value);
    }
  }
  if (parts[1] === 'update-device-token') return json({ message: 'Browser push is not configured in this deployment.' }, 501);
  throw new HttpError(404, 'Route not found.');
}

export async function handle(request) {
  try {
    const url = new URL(request.url);
    const route = url.searchParams.get('path') || url.pathname.replace(/^\/api\/?/, '');
    const parts = route.split('/').filter(Boolean).map(decodeURIComponent);
    const section = parts[0]?.toLowerCase();
    if (section === 'health') return json({ ok: true });
    if (section === 'auth') return await authRoutes(request, parts);
    if (section === 'users') return await userRoutes(request, parts, url);
    if (section === 'products') return await products(request, parts, url);
    if (['offers', 'shipping-fees', 'discount-codes'].includes(section)) return await simpleCatalog(request, [section, ...parts.slice(1)], url);
    if (section === 'cart') return await cartRoutes(request, parts);
    if (section === 'orders') return await orderRoutes(request, parts, url);
    if (section === 'customorders') return await customOrderRoutes(request, parts, url);
    if (section === 'cakeconfiguration') return await cakeRoutes(request, parts, url);
    if (section === 'ordernotifications' || section === 'custom-order-notifications') return await notificationRoutes(request, parts, url);
    if (section === 'admin') return await adminRoutes(request, parts);
    if (section === 'notification') return json({ message: 'Browser push is not configured in this deployment.' }, 501);
    throw new HttpError(404, 'Route not found.');
  } catch (error) {
    if (!(error instanceof HttpError)) console.error(error);
    return json({ message: error instanceof HttpError ? error.message : 'Internal server error.' }, error instanceof HttpError ? error.status : 500);
  }
}
