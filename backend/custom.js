import { actor, body, bool, cleanData, clients, field, getOne, HttpError, json, number, page, pagination, paymentDetails, positive, unwrap, uploadImage, view, walletFeeFor } from './lib.js';
import { sendTelegramOrder } from './telegram.js';

const config = { occasions: 'cake_occasions', sizes: 'cake_sizes', flavors: 'cake_flavors' };
const allowed = {
  occasions: ['nameAr', 'name', 'icon', 'isActive', 'displayOrder'],
  sizes: ['nameAr', 'name', 'personsCount', 'personsCountAr', 'isActive', 'displayOrder'],
  flavors: ['nameAr', 'name', 'color', 'additionalPrice', 'sizeExtras', 'isActive', 'displayOrder'],
};

async function cakePrice(occasionId, sizeId, flavorIds) {
  const { db } = clients();
  const row = unwrap(await db.from('occasion_sizes').select('*').eq('occasion_id', occasionId).eq('size_id', sizeId).eq('is_active', true).maybeSingle());
  if (!row) throw new HttpError(400, 'This cake size is unavailable for the occasion.');
  let price = Number(row.price);
  if (flavorIds.length) {
    const flavors = unwrap(await db.from('cake_flavors').select('*').in('id', flavorIds).eq('is_active', true)) || [];
    if (flavors.length !== new Set(flavorIds).size) throw new HttpError(400, 'Invalid cake flavor.');
    // Each flavor can have its own extra price per size; otherwise its general extra price applies.
    price += flavors.reduce((sum, f) => sum + number(f.data.sizeExtras?.[sizeId] ?? f.data.additionalPrice), 0);
  }
  return price;
}

export async function cakeRoutes(request, parts, url) {
  const { db } = clients();
  const section = parts[1];
  const id = parts[2];
  const method = request.method;
  if (section === 'price' && method === 'GET') {
    return json({ price: await cakePrice(url.searchParams.get('occasionId'), url.searchParams.get('sizeId'), url.searchParams.getAll('flavorIds')) });
  }
  if (section === 'options' && method === 'GET') {
    const [occasions, sizes, flavors] = await Promise.all(Object.values(config).map(table => db.from(table).select('*').eq('is_active', true)));
    return json({ occasions: unwrap(occasions).map(view), sizes: unwrap(sizes).map(view), flavors: unwrap(flavors).map(view) });
  }
  if (section === 'occasions' && id && parts[3] === 'sizes') {
    if (method === 'GET') {
      const rows = unwrap(await db.from('occasion_sizes').select('*,cake_sizes(*)').eq('occasion_id', id)) || [];
      return json(rows.map(row => ({ occasionId: id, sizeId: row.size_id, sizeName: row.cake_sizes?.data?.nameAr || row.cake_sizes?.data?.name,
        price: Number(row.price), isActive: row.is_active })));
    }
    await actor(request, true, true);
    if (method === 'POST') {
      const values = await body(request);
      if (!Array.isArray(values)) throw new HttpError(400, 'Expected an array of prices.');
      const rows = values.map(v => ({ occasion_id: id, size_id: field(v, 'sizeId'), price: positive(field(v, 'price'), 'Price'), is_active: bool(field(v, 'isActive'), true) }));
      unwrap(await db.from('occasion_sizes').upsert(rows, { onConflict: 'occasion_id,size_id' }));
      return json({ message: 'Prices saved.' });
    }
    if (method === 'DELETE' && parts[4]) {
      unwrap(await db.from('occasion_sizes').delete().eq('occasion_id', id).eq('size_id', parts[4]));
      return json({ message: 'Price deleted.' });
    }
  }
  const table = config[section];
  if (!table) throw new HttpError(404, 'Route not found.');
  if (method === 'GET' && !id) {
    const includeInactive = bool(url.searchParams.get('includeInactive'));
    const query = q => includeInactive ? q : q.eq('is_active', true);
    const { from, pageSize } = pagination(url);
    const result = await query(db.from(table).select('*', { count: 'exact' })).range(0, 999);
    const order = row => (row.data?.displayOrder !== '' && row.data?.displayOrder != null && Number.isFinite(Number(row.data.displayOrder)) ? Number(row.data.displayOrder) : Number.MAX_SAFE_INTEGER);
    const sorted = (unwrap(result) || []).slice().sort((a, b) => order(a) - order(b) || String(a.data?.createdAt || '').localeCompare(String(b.data?.createdAt || '')));
    return json(page(sorted.slice(from, from + pageSize).map(view), sorted.length, url));
  }
  if (method === 'GET' && id) {
    const row = await getOne(table, id);
    if (!row) throw new HttpError(404, 'Not found.');
    return json(view(row));
  }
  await actor(request, true, true);
  if (method === 'POST' || method === 'PUT') {
    const input = await body(request);
    const previous = method === 'PUT' ? await getOne(table, id) : null;
    if (method === 'PUT' && !previous) throw new HttpError(404, 'Not found.');
    const data = { ...(previous?.data || {}), ...cleanData(input, allowed[section]) };
    if (!String(data.name || '').trim() || !String(data.nameAr || '').trim()) throw new HttpError(400, 'Arabic and English names are required.');
    if (section === 'flavors') {
      data.additionalPrice = positive(data.additionalPrice || 0, 'Additional price');
      const extras = data.sizeExtras && typeof data.sizeExtras === 'object' ? data.sizeExtras : {};
      data.sizeExtras = Object.fromEntries(Object.entries(extras).map(([sizeId, value]) => [sizeId, Number(value)])
        .filter(([, value]) => Number.isFinite(value) && value >= 0));
    }
    const row = { data, is_active: bool(data.isActive, true) };
    if (method === 'POST') row.data.createdAt = new Date().toISOString();
    if (method === 'POST') return json(view(unwrap(await db.from(table).insert(row).select().single())), 201);
    unwrap(await db.from(table).update(row).eq('id', id));
    return json({ message: 'Updated.' });
  }
  if (method === 'DELETE' && id) {
    unwrap(await db.from(table).delete().eq('id', id));
    return json({ message: 'Deleted.' });
  }
  throw new HttpError(404, 'Route not found.');
}

function customView(row) {
  return { ...row.data, id: row.id, orderNumber: row.order_number, userId: row.user_id,
    customerPhone: row.customer_phone, status: row.status, createdAt: row.created_at };
}

export async function customOrderRoutes(request, parts, url) {
  const { db } = clients();
  const method = request.method;
  const id = parts[1];
  if (method === 'POST' && !id) {
    const user = await actor(request);
    const input = await body(request);
    const occasionId = field(input, 'occasionId');
    const sizeId = field(input, 'sizeId');
    const flavorIds = [].concat(field(input, 'flavorIds', [])).filter(Boolean);
    const customerName = String(field(input, 'customerName', '')).trim();
    const customerPhone = String(field(input, 'customerPhone', '')).trim();
    const pickupDate = field(input, 'pickupDate');
    if (!customerName || !customerPhone || !pickupDate || Number.isNaN(Date.parse(pickupDate))) throw new HttpError(400, 'Customer, phone and pickup date are required.');
    const [occasion, size, flavors] = await Promise.all([
      getOne('cake_occasions', occasionId), getOne('cake_sizes', sizeId),
      flavorIds.length ? db.from('cake_flavors').select('*').in('id', flavorIds) : Promise.resolve({ data: [], error: null }),
    ]);
    if (!occasion || !size) throw new HttpError(400, 'Invalid cake configuration.');
    const estimatedPrice = await cakePrice(occasionId, sizeId, flavorIds);
    const { paymentMethod, paymentScreenshotUrl } = await paymentDetails(input);
    const image = field(input, 'designImage');
    const designImageUrl = image instanceof File ? await uploadImage(image, 'designs') : null;
    const data = { customerName, customerPhone, additionalPhone: field(input, 'additionalPhone', ''), address: field(input, 'address', ''),
      occasionId, sizeId, flavorIds, occasionName: occasion.data.nameAr || occasion.data.name,
      sizeName: size.data.nameAr || size.data.name, flavorNames: (unwrap(flavors) || []).map(f => f.data.nameAr || f.data.name),
      customText: field(input, 'customText', ''), pickupDate, pickupTime: field(input, 'pickupTime', ''),
      notes: field(input, 'notes', ''), paymentMethod, paymentScreenshotUrl,
      walletFee: walletFeeFor(estimatedPrice + (designImageUrl ? 100 : 0), paymentMethod),
      designImageUrl, estimatedPrice: estimatedPrice + (designImageUrl ? 100 : 0), finalPrice: null };
    const created = unwrap(await db.from('custom_orders').insert({ order_number: `PC-C-${Date.now()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      user_id: user?.id || null, customer_phone: customerPhone, data }).select().single());
    const [notice] = await Promise.all([
      db.from('notifications').insert({ kind: 'custom_order', source_id: created.id,
        data: { customOrderId: created.id, title: 'New custom cake order', body: `${customerName}: ${data.estimatedPrice} EGP`, sentAt: new Date().toISOString(), success: true } }),
      sendTelegramOrder({ kind: 'custom_order', orderNumber: created.order_number, amount: data.estimatedPrice, order: created }),
    ]);
    if (notice.error) console.error('Custom order notification failed:', notice.error);
    return json(customView(created), 201);
  }
  if (method === 'GET' && ['my-orders', 'stats', 'upcoming', undefined].includes(id)) {
    const user = await actor(request, true, id !== 'my-orders');
    if (id === 'stats') {
      const rows = unwrap(await db.from('custom_orders').select('*')) || [];
      const now = new Date();
      return json({ totalOrders: rows.length, pendingOrders: rows.filter(r => r.status === 0).length,
        inProgressOrders: rows.filter(r => r.status === 2).length, completedOrders: rows.filter(r => r.status === 4).length,
        cancelledOrders: rows.filter(r => r.status === 5).length,
        todayOrders: rows.filter(r => r.created_at.slice(0, 10) === now.toISOString().slice(0, 10)).length,
        thisMonthOrders: rows.filter(r => r.created_at.slice(0, 7) === now.toISOString().slice(0, 7)).length,
        totalRevenue: rows.filter(r => r.status === 4).reduce((s, r) => s + number(r.data.finalPrice || r.data.estimatedPrice), 0),
        thisMonthRevenue: rows.filter(r => r.status === 4 && r.created_at.slice(0, 7) === now.toISOString().slice(0, 7)).reduce((s, r) => s + number(r.data.finalPrice || r.data.estimatedPrice), 0) });
    }
    let query = db.from('custom_orders').select('*', { count: 'exact' }).order('created_at', { ascending: false });
    if (id === 'my-orders') query = query.eq('user_id', user.id);
    const { from, pageSize } = pagination(url);
    const result = await query.range(from, from + pageSize - 1);
    return json(page((unwrap(result) || []).map(customView), result.count || 0, url));
  }
  if (method === 'GET' && id) {
    const row = id === 'by-number'
      ? unwrap(await db.from('custom_orders').select('*').eq('order_number', parts[2]).maybeSingle())
      : id === 'by-phone'
        ? unwrap(await db.from('custom_orders').select('*').eq('customer_phone', parts[2]).order('created_at', { ascending: false }).limit(1).maybeSingle())
        : await getOne('custom_orders', id);
    if (!row) throw new HttpError(404, 'Order not found.');
    const user = await actor(request, true);
    if (!user.admin && row.user_id !== user.id) throw new HttpError(403, 'Forbidden.');
    return json(customView(row));
  }
  await actor(request, true, true);
  if (method === 'PUT' && id && parts[2] === 'status') {
    const row = await getOne('custom_orders', id);
    if (!row) throw new HttpError(404, 'Order not found.');
    const input = await body(request);
    const status = number(field(input, 'status'), -1);
    if (!Number.isInteger(status) || status < 0 || status > 5) throw new HttpError(400, 'Invalid status.');
    const data = { ...row.data, finalPrice: field(input, 'finalPrice', row.data.finalPrice), adminNotes: field(input, 'adminNotes', row.data.adminNotes) };
    unwrap(await db.from('custom_orders').update({ status, data }).eq('id', id));
    return json({ message: 'Status updated.' });
  }
  if (method === 'DELETE' && id) {
    unwrap(await db.from('custom_orders').delete().eq('id', id));
    return json({ message: 'Order deleted.' });
  }
  throw new HttpError(404, 'Route not found.');
}
