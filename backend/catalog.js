import { actor, body, bool, cleanData, clients, field, getOne, HttpError, json, list, number, page, pagination, positive, unwrap, uploadImage, view } from './lib.js';

const productFields = ['name', 'code', 'description', 'price', 'originalPrice', 'category', 'type', 'season', 'isFeatured', 'isAvailable', 'isHidden', 'isInstant', 'isBreakfast', 'rating', 'salesCount', 'priority'];

function productRow(input, prior = {}) {
  const data = { ...prior, ...cleanData(input, productFields) };
  if (!String(data.name || '').trim() || !String(data.code || '').trim()) throw new HttpError(400, 'Name and code are required.');
  data.price = positive(data.price, 'Price');
  data.originalPrice = positive(data.originalPrice || 0, 'Original price');
  for (const key of ['isFeatured', 'isAvailable', 'isHidden', 'isInstant', 'isBreakfast']) data[key] = bool(data[key], key === 'isAvailable');
  data.rating = number(data.rating);
  data.salesCount = number(data.salesCount);
  data.priority = data.priority === '' || data.priority == null ? null : Math.trunc(number(data.priority));
  return { code: String(data.code).trim(), name: String(data.name).trim(), price: data.price, is_hidden: data.isHidden, is_available: data.isAvailable, is_instant: data.isInstant, is_breakfast: data.isBreakfast, data };
}

async function productMedia(input, existing = []) {
  const images = [...existing];
  const deleted = Object.entries(input).filter(([key]) => /^imageIdsToDelete(?:\[\d+\])?$/.test(key)).flatMap(([, value]) => [].concat(value));
  const kept = images.filter(image => !deleted.includes(image.id));
  const files = [].concat(field(input, 'imageFiles', [])).filter(value => value instanceof File);
  for (const file of files) kept.push({ id: crypto.randomUUID(), imagePath: await uploadImage(file, 'products'), isMain: kept.length === 0 });
  if (kept.length && !kept.some(image => image.isMain)) kept[0].isMain = true;
  return kept;
}

export async function products(request, parts, url) {
  const { db } = clients();
  const method = request.method;
  const second = parts[1];
  if (method === 'GET' && (!second || second === 'instant' || second === 'breakfast')) {
    const user = await actor(request);
    let query = db.from('products').select('*', { count: 'exact' }).order('created_at', { ascending: false });
    if (!user?.admin) query = query.eq('is_hidden', false).eq('is_available', true);
    if (second === 'instant') query = query.eq('is_instant', true);
    if (second === 'breakfast') query = query.eq('is_breakfast', true);
    const { from, pageSize } = pagination(url);
    // Lower priority number shows first; equal or missing priorities fall back to newest first.
    const result = await query.range(0, 999);
    const rank = row => (Number.isFinite(row.data?.priority) && row.data.priority !== null ? row.data.priority : Number.MAX_SAFE_INTEGER);
    const sorted = (unwrap(result) || []).slice().sort((a, b) => rank(a) - rank(b) || new Date(b.created_at) - new Date(a.created_at));
    return json(page(sorted.slice(from, from + pageSize).map(view), sorted.length, url));
  }
  if (method === 'GET' && second) {
    const row = second === 'code'
      ? unwrap(await db.from('products').select('*').eq('code', parts[2] || '').maybeSingle())
      : await getOne('products', second);
    if (!row) throw new HttpError(404, 'Product not found.');
    const user = await actor(request);
    if ((row.is_hidden || !row.is_available) && !user?.admin) throw new HttpError(404, 'Product not found.');
    return json(view(row));
  }
  await actor(request, true, true);
  if (method === 'POST' || method === 'PUT') {
    const input = await body(request);
    const previous = method === 'PUT' ? await getOne('products', second) : null;
    if (method === 'PUT' && !previous) throw new HttpError(404, 'Product not found.');
    const row = productRow(input, previous?.data);
    row.data.sizes = Object.entries(input).filter(([key]) => key === 'sizes' || /^sizes\[\d+\]$/.test(key)).flatMap(([, v]) => [].concat(v)).filter(Boolean);
    if (input.sizeOptions !== undefined) {
      let parsed = [];
      try { parsed = JSON.parse(String(input.sizeOptions) || '[]'); } catch { throw new HttpError(400, 'Invalid size options.'); }
      const options = (Array.isArray(parsed) ? parsed : []).map(o => ({ name: String(o?.name || '').trim(), price: Number(o?.price) }))
        .filter(o => o.name && Number.isFinite(o.price) && o.price > 0).slice(0, 30);
      row.data.sizeOptions = options;
      if (options.length) {
        row.data.sizes = options.map(o => o.name);
        row.data.price = row.price = Math.min(...options.map(o => o.price));
      }
    }
    if (Object.keys(input).some(key => key === 'colors' || /^colors\[\d*\]$/.test(key))) {
      row.data.colors = Object.entries(input).filter(([key]) => key === 'colors' || /^colors\[\d*\]$/.test(key)).flatMap(([, v]) => [].concat(v)).filter(Boolean);
    } else if (!row.data.colors) row.data.colors = [];
    if (input.flavorOptions !== undefined) {
      let parsed = [];
      try { parsed = JSON.parse(String(input.flavorOptions) || '[]'); } catch { throw new HttpError(400, 'Invalid flavor options.'); }
      const cleanExtras = extras => Object.fromEntries(Object.entries(extras && typeof extras === 'object' ? extras : {})
        .map(([size, value]) => [String(size).trim(), Number(value)]).filter(([size, value]) => size && Number.isFinite(value) && value >= 0));
      const flavors = (Array.isArray(parsed) ? parsed : []).map(o => ({ name: String(o?.name || '').trim(), extraPrice: Math.max(0, Number(o?.extraPrice) || 0), sizeExtras: cleanExtras(o?.sizeExtras) }))
        .filter(o => o.name).slice(0, 50);
      row.data.flavorOptions = flavors;
      row.data.colors = flavors.map(o => o.name);
    }
    row.data.images = await productMedia(input, previous?.data?.images || []);
    if (method === 'POST') {
      const created = unwrap(await db.from('products').insert(row).select().single());
      return json({ id: created.id, message: 'Product created.' }, 201);
    }
    unwrap(await db.from('products').update(row).eq('id', second));
    return json({ message: 'Product updated.' });
  }
  if (method === 'DELETE' && second) {
    unwrap(await db.from('products').delete().eq('id', second));
    return json({ message: 'Product deleted.' });
  }
  throw new HttpError(404, 'Route not found.');
}

const simple = {
  offers: { table: 'offers', fields: ['title', 'description', 'imagePath', 'category', 'discountPercentage', 'originalPrice', 'salePrice', 'startDate', 'endDate', 'isFeatured'] },
  'shipping-fees': { table: 'shipping_fees', fields: ['governorate', 'fee', 'amount', 'deliveryTime', 'status', 'isActive'] },
  'discount-codes': { table: 'discount_codes', fields: ['code', 'type', 'percentageValue', 'fixedValue', 'minOrderAmount', 'maxDiscountAmount', 'usageLimit', 'usageCount', 'startDate', 'endDate', 'isActive'] },
};

function simpleView(table, row) {
  const data = view(row);
  if (table === 'shipping_fees') return { ...data, fee: Number(row.fee), amount: Number(row.fee), governorate: row.governorate };
  if (table === 'discount_codes') return { ...data, code: row.code };
  return data;
}

export async function simpleCatalog(request, parts, url) {
  const type = parts[0];
  const config = simple[type];
  const { db } = clients();
  const id = parts[1];
  const method = request.method;
  if (method === 'GET' && !id) {
    const user = await actor(request);
    let query = db.from(config.table).select('*', { count: 'exact' }).order('created_at', { ascending: false });
    if (type === 'offers' && !user?.admin) query = query.lte('data->>startDate', new Date().toISOString()).gte('data->>endDate', new Date().toISOString());
    const { from, pageSize } = pagination(url);
    const result = await query.range(from, from + pageSize - 1);
    return json(page((unwrap(result) || []).map(r => simpleView(config.table, r)), result.count || 0, url));
  }
  if (method === 'GET' && id) {
    let row;
    if (id === 'code' && type === 'discount-codes') row = unwrap(await db.from(config.table).select('*').eq('code', parts[2] || '').maybeSingle());
    else if (id === 'governorate' && type === 'shipping-fees') row = unwrap(await db.from(config.table).select('*').eq('governorate', parts[2] || '').maybeSingle());
    else row = await getOne(config.table, id);
    if (!row) throw new HttpError(404, 'Not found.');
    return json(simpleView(config.table, row));
  }
  await actor(request, true, true);
  if (method === 'POST' || method === 'PUT') {
    const input = await body(request);
    const previous = method === 'PUT' ? await getOne(config.table, id) : null;
    if (method === 'PUT' && !previous) throw new HttpError(404, 'Not found.');
    const data = { ...(previous?.data || {}), ...cleanData(input, config.fields) };
    const row = { data };
    if (type === 'shipping-fees') {
      row.governorate = String(data.governorate || '').trim();
      row.fee = positive(data.fee ?? data.amount, 'Fee');
      if (!row.governorate) throw new HttpError(400, 'Governorate is required.');
    }
    if (type === 'discount-codes') {
      row.code = String(data.code || '').trim().toUpperCase();
      if (!row.code) throw new HttpError(400, 'Code is required.');
      data.code = row.code;
    }
    if (method === 'POST') {
      const created = unwrap(await db.from(config.table).insert(row).select().single());
      return json(simpleView(config.table, created), 201);
    }
    unwrap(await db.from(config.table).update(row).eq('id', id));
    return json({ message: 'Updated.' });
  }
  if (method === 'DELETE' && id) {
    unwrap(await db.from(config.table).delete().eq('id', id));
    return json({ message: 'Deleted.' });
  }
  throw new HttpError(404, 'Route not found.');
}
