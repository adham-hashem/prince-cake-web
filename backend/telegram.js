function orderLink(kind) {
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const site = process.env.TELEGRAM_SITE_URL?.trim() || (productionHost && `https://${productionHost}`);
  if (!site) return null;

  try {
    const url = new URL('/admin/orders', site);
    if (url.protocol !== 'https:') return null;
    url.hash = kind === 'custom_order' ? 'custom-orders' : 'regular-orders';
    return url.href;
  } catch {
    return null;
  }
}

// Each target is one bot + one or more chat IDs. Bot 1: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID,
// bot 2: TELEGRAM_BOT_TOKEN_2 / TELEGRAM_CHAT_ID_2. A chat ID variable may hold several IDs separated by commas.
function telegramTargets() {
  const targets = [];
  for (const suffix of ['', '_2']) {
    const token = process.env[`TELEGRAM_BOT_TOKEN${suffix}`]?.trim();
    const chatIds = (process.env[`TELEGRAM_CHAT_ID${suffix}`] || '').split(',').map(id => id.trim()).filter(Boolean);
    if (!token || !chatIds.length) {
      if (token || chatIds.length) console.warn(`Telegram order notifications require both bot token and chat ID (set${suffix || ' 1'}).`);
      continue;
    }
    for (const chatId of chatIds) targets.push({ token, chatId });
  }
  return targets;
}

const money = value => new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP' }).format(Number(value) || 0);
const dateText = value => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'full', timeStyle: typeof value === 'string' && value.length > 10 ? 'short' : undefined });
};
const paymentText = method => ({ 0: 'الدفع عند الاستلام', 1: 'محفظة إلكترونية', 2: 'إنستاباي' }[Number(method)] || `طريقة دفع رقم ${method}`);

// Lines that only appear when the value exists, so the message never shows empty fields.
function lines(entries) {
  return entries.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => `${label}: ${value}`);
}

function regularOrderText({ orderNumber, amount, order }) {
  const d = order?.data || {};
  const items = (d.items || []).map((item, index) => {
    const extras = [item.size && `المقاس: ${item.size}`, item.color && `النكهة/اللون: ${item.color}`].filter(Boolean).join(' | ');
    return [`${index + 1}. ${item.productName}${item.productCode ? ` (${item.productCode})` : ''}`,
      `   ${item.quantity} × ${money(item.priceAtPurchase)} = ${money(item.quantity * item.priceAtPurchase)}`,
      extras && `   ${extras}`].filter(Boolean).join('\n');
  });
  return [
    '🛒 طلب عادي جديد',
    `رقم الطلب: ${orderNumber}`,
    ...lines([['تاريخ الطلب', dateText(order?.date)], ['نوع العميل', order?.customer_id ? 'مسجّل' : 'زائر (Guest)']]),
    '',
    '👤 بيانات العميل',
    ...lines([['الاسم', d.fullName], ['الهاتف', d.phoneNumber], ['المحافظة', d.governorate], ['العنوان', d.address], ['موعد التسليم', dateText(d.deliveryDate)]]),
    '',
    '🍰 المنتجات',
    ...(items.length ? items : ['—']),
    '',
    '💰 الحساب',
    ...lines([['إجمالي المنتجات', money(d.productsSubtotal ?? amount)],
      ['كود الخصم', d.discountCodeUsed], ['قيمة الخصم', Number(d.discountAmount) > 0 ? `- ${money(d.discountAmount)}` : null],
      ['الشحن', money(d.shippingFee)], ['رسوم تحويل المحفظة (1%)', Number(d.walletFee) > 0 ? money(d.walletFee) : null], ['الإجمالي النهائي', money(amount)], ['طريقة الدفع', paymentText(d.paymentMethod)], ['إيصال الدفع', d.paymentScreenshotUrl]]),
    ...(d.notes ? ['', `📝 ملاحظات: ${d.notes}`] : []),
  ].join('\n');
}

function customOrderText({ orderNumber, amount, order }) {
  const d = order?.data || {};
  return [
    '🎂 طلب مخصص جديد',
    `رقم الطلب: ${orderNumber}`,
    ...lines([['تاريخ الطلب', dateText(order?.created_at)], ['نوع العميل', order?.user_id ? 'مسجّل' : 'زائر (Guest)']]),
    '',
    '👤 بيانات العميل',
    ...lines([['الاسم', d.customerName], ['الهاتف', d.customerPhone], ['هاتف إضافي', d.additionalPhone], ['العنوان', d.address]]),
    '',
    '🎂 تفاصيل التورتة',
    ...lines([['المناسبة', d.occasionName], ['المقاس', d.sizeName], ['النكهات', (d.flavorNames || []).join('، ')],
      ['الكتابة على التورتة', d.customText], ['صورة التصميم', d.designImageUrl]]),
    '',
    '📅 الاستلام',
    ...lines([['التاريخ', dateText(d.pickupDate)], ['الوقت', d.pickupTime], ['طريقة الدفع', paymentText(d.paymentMethod)], ['إيصال الدفع', d.paymentScreenshotUrl]]),
    '',
    ...lines([['رسوم تحويل المحفظة (1%)', Number(d.walletFee) > 0 ? money(d.walletFee) : null]]),
    `💰 التكلفة التقديرية${Number(d.walletFee) > 0 ? ' (شاملة الرسوم)' : ''}: ${money(Number(amount) + (Number(d.walletFee) || 0))}`,
    ...(d.notes ? ['', `📝 ملاحظات: ${d.notes}`] : []),
  ].join('\n');
}

export async function sendTelegramOrder({ kind, orderNumber, amount, order }) {
  const targets = telegramTargets();
  if (!targets.length) return;

  const link = orderLink(kind);
  const full = (kind === 'custom_order' ? customOrderText : regularOrderText)({ orderNumber, amount, order });
  // Telegram rejects messages over 4096 characters.
  const text = full.length > 4000 ? `${full.slice(0, 3990)}\n…` : full;

  await Promise.all(targets.map(async ({ token, chatId }) => {
    const message = { chat_id: chatId, text };
    if (link) message.reply_markup = { inline_keyboard: [[{ text: 'افتح لوحة الطلبات', url: link }]] };
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(3000),
        redirect: 'error',
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        console.error('Telegram rejected order notification', { status: response.status, orderNumber });
      }
    } catch {
      console.error('Telegram order notification failed', { orderNumber });
    }
  }));
}
