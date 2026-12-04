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

export async function sendTelegramOrder({ kind, orderNumber, amount }) {
  const targets = telegramTargets();
  if (!targets.length) return;

  const custom = kind === 'custom_order';
  const price = new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP' }).format(amount);
  const link = orderLink(kind);
  const text = [
    custom ? '🎂 طلب مخصص جديد' : '🛒 طلب عادي جديد',
    `رقم الطلب: ${orderNumber}`,
    `${custom ? 'التكلفة التقديرية' : 'الإجمالي'}: ${price}`,
  ].join('\n');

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
