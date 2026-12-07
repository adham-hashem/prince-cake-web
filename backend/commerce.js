import { actor, body, clients, field, getOne, HttpError, json, number, page, pagination, paymentDetails, positive, unwrap, walletFeeFor } from './lib.js';
import { sendTelegramOrder } from './telegram.js';

async function savedCart(userId) {
  const { db } = clients();
  return unwrap(await db.from('carts').select('*').eq('user_id', userId).maybeSingle()) || { user_id: userId, items: [], discount_code: null };
}

async function storeCart(cart) {
  const { db } = clients();
  unwrap(await db.from('carts').upsert({ user_id: cart.user_id, items: cart.items, discount_code: cart.discount_code, updated_at: new Date().toISOString() }));
}

async function product(id) {
  const { db } = clients();
  const row = unwrap(await db.from('products').select('*').eq('id', id).maybeSingle());
  if (!row || row.is_hidden || !row.is_available) throw new HttpError(400, 'A selected product is unavailable.');
  return row;
}

async function validDiscount(code, subtotal) {
  if (!code) return { amount: 0, row: null };
  const { db } = clients();
  const row = unwrap(await db.from('discount_codes').select('*').eq('code', String(code).trim().toUpperCase()).maybeSingle());
  if (!row) throw new HttpError(400, 'Invalid discount code.');
  const d = row.data;
  const now = Date.now();
  if (!d.isActive || (d.startDate && now < Date.parse(d.startDate)) || (d.endDate && now > Date.parse(d.endDate)) ||
      (d.usageLimit && number(d.usageCount) >= number(d.usageLimit)) || subtotal < number(d.minOrderAmount)) {
    throw new HttpError(400, 'Discount code is inactive, expired or unavailable for this order.');
  }
  const raw = d.percentageValue ? subtotal * number(d.percentageValue) / 100 : number(d.fixedValue);
  return { amount: Math.min(subtotal, d.maxDiscountAmount ? Math.min(raw, number(d.maxDiscountAmount)) : raw), row };
}

function cartView(cart) {
  return { id: cart.user_id, userId: cart.user_id, createdAt: cart.updated_at, items: cart.items, discountCode: cart.discount_code,
    total: cart.items.reduce((sum, item) => sum + number(item.price) * number(item.quantity), 0) };
}

function sizePrice(p, size, flavor) {
  const option = (p.data?.sizeOptions || []).find(o => o.name === size);
  const flavorOption = (p.data?.flavorOptions || []).find(o => o.name === flavor);
  // A flavor can have its own extra price for each size; otherwise its general extra price applies.
  const extra = flavorOption ? Number(flavorOption.sizeExtras?.[size] ?? flavorOption.extraPrice ?? 0) : 0;
  return Number(option ? option.price : p.price) + extra;
}

export async function cartRoutes(request, parts) {
  const user = await actor(request, true, parts[1] === 'all');
  const { db } = clients();
  if (parts[1] === 'all' && request.method === 'GET') {
    const rows = unwrap(await db.from('carts').select('*')) || [];
    return json(rows.map(cartView));
  }
  const cart = await savedCart(user.id);
  if (!parts[1] && request.method === 'GET') return json(cartView(cart));
  if (!parts[1] && request.method === 'DELETE') {
    cart.items = [];
    cart.discount_code = null;
    await storeCart(cart);
    return json({ message: 'Cart cleared.' });
  }
  if (parts[1] === 'items' && request.method === 'POST') {
    const data = await body(request);
    const itemProduct = await product(field(data, 'productId'));
    const quantity = number(field(data, 'quantity', 1));
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) throw new HttpError(400, 'Invalid quantity.');
    const item = { id: crypto.randomUUID(), productId: itemProduct.id, productName: itemProduct.name,
      quantity, size: field(data, 'size', ''), color: field(data, 'color', ''), price: sizePrice(itemProduct, field(data, 'size', ''), field(data, 'color', '')), images: itemProduct.data.images || [] };
    cart.items.push(item);
    await storeCart(cart);
    return json(item, 201);
  }
  if (parts[1] === 'items' && parts[2] && ['PUT', 'DELETE'].includes(request.method)) {
    const index = cart.items.findIndex(item => item.id === parts[2]);
    if (index < 0) throw new HttpError(404, 'Cart item not found.');
    if (request.method === 'DELETE') cart.items.splice(index, 1);
    else {
      const payload = await body(request);
      const quantity = number(typeof payload === 'number' ? payload : field(payload, 'quantity'));
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) throw new HttpError(400, 'Invalid quantity.');
      cart.items[index].quantity = quantity;
    }
    await storeCart(cart);
    return json(cartView(cart));
  }
  if (parts[1] === 'discount' && request.method === 'POST') {
    const data = await body(request);
    const code = field(data, 'code');
    const subtotal = cart.items.reduce((sum, item) => sum + number(item.price) * number(item.quantity), 0);
    const discount = await validDiscount(code, subtotal);
    cart.discount_code = discount.row.code;
    await storeCart(cart);
    return json({ discountPercentage: number(discount.row.data.percentageValue), discountAmount: discount.amount });
  }
  throw new HttpError(404, 'Route not found.');
}

function orderView(row) {
  return { ...row.data, id: row.id, orderNumber: row.order_number, customerId: row.customer_id,
    total: Number(row.total), status: row.status, date: row.date };
}

export async function orderRoutes(request, parts, url) {
  const { db } = clients();
  const method = request.method;
  const id = parts[1];
  if (method === 'POST' && !id) {
    const user = await actor(request);
    const input = await body(request);
    let incoming = field(input, 'items', []);
    if (typeof incoming === 'string') { try { incoming = JSON.parse(incoming); } catch { throw new HttpError(400, 'Invalid items.'); } }
    if (!Array.isArray(incoming) || !incoming.length || incoming.length > 100) throw new HttpError(400, 'At least one order item is required.');
    const items = [];
    for (const raw of incoming) {
      const p = await product(field(raw, 'productId'));
      const quantity = number(field(raw, 'quantity'));
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) throw new HttpError(400, 'Invalid quantity.');
      items.push({ id: crypto.randomUUID(), productId: p.id, productName: p.name, productCode: p.code,
        quantity, priceAtPurchase: sizePrice(p, field(raw, 'size', ''), field(raw, 'color', '')), size: field(raw, 'size', ''), color: field(raw, 'color', '') });
    }
    const fullName = String(field(input, 'fullName', field(input, 'fullname', ''))).trim();
    const phoneNumber = String(field(input, 'phoneNumber', '')).trim();
    const address = String(field(input, 'address', '')).trim();
    const governorate = String(field(input, 'governorate', '')).trim();
    if (!fullName || !phoneNumber || !address || !governorate) throw new HttpError(400, 'Contact and delivery fields are required.');
    const shipping = unwrap(await db.from('shipping_fees').select('fee,data').eq('governorate', governorate).maybeSingle());
    if (!shipping || number(shipping.data?.status) === 1) throw new HttpError(400, 'Shipping is unavailable for this governorate.');
    const productsSubtotal = items.reduce((sum, item) => sum + item.priceAtPurchase * item.quantity, 0);
    const discount = await validDiscount(field(input, 'discountCode'), productsSubtotal);
    const { paymentMethod, paymentScreenshotUrl } = await paymentDetails(input);
    const totalBeforeFee = Math.max(0, Math.round((productsSubtotal - discount.amount + Number(shipping.fee)) * 100) / 100);
    const walletFee = walletFeeFor(totalBeforeFee, paymentMethod);
    const total = Math.round((totalBeforeFee + walletFee) * 100) / 100;
    const deliveryDate = field(input, 'deliveryDate');
    if (!deliveryDate || Number.isNaN(Date.parse(deliveryDate))) throw new HttpError(400, 'Valid delivery date is required.');
    const row = {
      order_number: `PC-${Date.now()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      customer_id: user?.id || null,
      total, status: 0,
      data: { items, fullName, phoneNumber, address, governorate, deliveryDate,
        paymentMethod, paymentScreenshotUrl, walletFee, discountCodeUsed: discount.row?.code || null, discountAmount: discount.amount,
        shippingFee: Number(shipping.fee), productsSubtotal, notes: field(input, 'notes', null), paymentTransactionId: null },
    };
    const created = unwrap(await db.from('orders').insert(row).select().single());
    const [notice] = await Promise.all([
      db.from('notifications').insert({ kind: 'order', source_id: created.id,
        data: { orderId: created.id, title: 'New order', body: `${fullName}: ${total} EGP`, sentAt: new Date().toISOString(), success: true } }),
      sendTelegramOrder({ kind: 'order', orderNumber: created.order_number, amount: total, order: created }),
    ]);
    if (notice.error) console.error('Order notification failed:', notice.error);
    return json(orderView(created), 201);
  }
  if (method === 'GET' && (!id || id === 'my-orders' || id === 'customer')) {
    const user = await actor(request, true, !id);
    let query = db.from('orders').select('*', { count: 'exact' }).order('date', { ascending: false });
    if (id === 'my-orders') query = query.eq('customer_id', user.id);
    if (id === 'customer') {
      if (!user.admin && parts[2] !== user.id) throw new HttpError(403, 'Forbidden.');
      query = query.eq('customer_id', parts[2]);
    }
    const { from, pageSize } = pagination(url);
    const result = await query.range(from, from + pageSize - 1);
    const items = (unwrap(result) || []).map(orderView);
    return json(id === 'customer' ? items : page(items, result.count || 0, url));
  }
  if (method === 'GET' && id) {
    const user = await actor(request, true);
    const row = id === 'number' ? unwrap(await db.from('orders').select('*').eq('order_number', parts[2]).maybeSingle()) : await getOne('orders', id);
    if (!row) throw new HttpError(404, 'Order not found.');
    if (!user.admin && row.customer_id !== user.id) throw new HttpError(403, 'Forbidden.');
    return json(orderView(row));
  }
  await actor(request, true, true);
  if (method === 'PUT' && id && parts[2] === 'status') {
    const input = await body(request);
    const raw = typeof input === 'number' || typeof input === 'string' ? input : field(input, 'status');
    const status = typeof raw === 'string' && Number.isNaN(Number(raw))
      ? { UnderReview: 0, Confirmed: 1, Shipped: 2, Delivered: 3, Cancelled: 4 }[raw] ?? -1
      : number(raw, -1);
    if (!Number.isInteger(status) || status < 0 || status > 4) throw new HttpError(400, 'Invalid status.');
    unwrap(await db.from('orders').update({ status }).eq('id', id));
    return json({ message: 'Status updated.' });
  }
  if (method === 'DELETE' && id) {
    unwrap(await db.from('orders').delete().eq('id', id));
    return json({ message: 'Order deleted.' });
  }
  throw new HttpError(404, 'Route not found.');
}

export async function notificationRoutes(request, parts, url) {
  await actor(request, true, true);
  const { db } = clients();
  const kind = parts[0].toLowerCase() === 'ordernotifications' ? 'order' : 'custom_order';
  if (request.method === 'GET' && !parts[1]) {
    const { from, pageSize } = pagination(url);
    const result = await db.from('notifications').select('*', { count: 'exact' }).eq('kind', kind).order('created_at', { ascending: false }).range(from, from + pageSize - 1);
    return json(page((unwrap(result) || []).map(r => ({ ...r.data, id: r.id, isRead: r.is_read, sentAt: r.created_at })), result.count || 0, url));
  }
  if (parts[1] && ['PUT', 'PATCH'].includes(request.method) && ['mark-as-read', 'mark-read'].includes(parts[2])) {
    unwrap(await db.from('notifications').update({ is_read: true }).eq('id', parts[1]).eq('kind', kind));
    return json({ message: 'Marked as read.' });
  }
  throw new HttpError(404, 'Route not found.');
}
