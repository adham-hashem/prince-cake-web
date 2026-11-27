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

export async function sendTelegramOrder({ kind, orderNumber, amount }) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) {
    if (token || chatId) console.warn('Telegram order notifications require both bot token and chat ID.');
    return;
  }

  const custom = kind === 'custom_order';
  const price = new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP' }).format(amount);
  const link = orderLink(kind);
  const message = {
    chat_id: chatId,
    text: [
      custom ? '🎂 طلب مخصص جديد' : '🛒 طلب عادي جديد',
      `رقم الطلب: ${orderNumber}`,
      `${custom ? 'التكلفة التقديرية' : 'الإجمالي'}: ${price}`,
    ].join('\n'),
  };
  if (link) {
    message.reply_markup = { inline_keyboard: [[{ text: 'افتح لوحة الطلبات', url: link }]] };
  }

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
}
