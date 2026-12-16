// Vercel Serverless Function: sends instant Telegram notifications when a new order is placed.
// Secrets TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are read exclusively from server-side environment variables.

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
}

interface OrderNotifyPayload {
  mode?: unknown;
  orderNumber?: unknown;
  childName?: unknown;
  childVocative?: unknown;
  childAge?: unknown;
  scenarioTitle?: unknown;
  heroesNames?: unknown;
  language?: unknown;
  paymentRegion?: unknown;
  totalPrice?: unknown;
  currency?: unknown;
  customerContact?: unknown;
  customerEmail?: unknown;
  photoCount?: unknown;
  photoViaMessenger?: unknown;
  wishes?: unknown;
}

const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_MAX_REQUESTS = 15;
const ipHits = new Map<string, number[]>();

function getEnvVar(name: string): string {
  const proc = (
    globalThis as unknown as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process;
  return (proc?.env?.[name] || '').trim();
}

function getHeader(req: ApiRequest, name: string): string {
  const val = req.headers[name] ?? req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function getRequestHost(req: ApiRequest): string {
  const raw = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
  return raw.split(',')[0]?.trim().toLowerCase() || '';
}

function getClientIp(req: ApiRequest): string {
  const xff = getHeader(req, 'x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipHits.set(ip, timestamps);
  return false;
}

function isSameOriginRequest(req: ApiRequest): boolean {
  const host = getRequestHost(req);
  if (!host) return true;

  const origin = getHeader(req, 'origin');
  if (origin) {
    try {
      const parsed = new URL(origin);
      return parsed.host.toLowerCase() === host;
    } catch {
      return false;
    }
  }

  const referer = getHeader(req, 'referer');
  if (referer) {
    try {
      const parsed = new URL(referer);
      return parsed.host.toLowerCase() === host;
    } catch {
      return false;
    }
  }

  return true;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function buildSafePublicAdminUrl(req: ApiRequest): string | null {
  const rawHost = getRequestHost(req);
  if (!rawHost || !/^[a-z0-9.-]+(:\d+)?$/.test(rawHost)) return null;
  const hostname = rawHost.split(':')[0];
  if (
    !hostname.includes('.') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('10.') ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('169.254.')
  ) {
    return null;
  }
  const proto = getHeader(req, 'x-forwarded-proto') === 'http' ? 'http' : 'https';
  if (proto !== 'https') return null;
  return `https://${rawHost}/#admin`;
}

async function sendTelegramMessage(
  botToken: string,
  payload: Record<string, unknown>,
): Promise<{ ok: true } | { ok: false; status: number; hint: string }> {
  const endpoint = `https://api.telegram.org/bot${botToken}/sendMessage`;

  const attempt = async (bodyObj: Record<string, unknown>) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj),
    });
    let description = '';
    try {
      const data = (await response.json()) as { description?: string };
      description = (data?.description || '').toLowerCase();
    } catch {
      // Ignore non-JSON error body
    }
    return { ok: response.ok, status: response.status, description };
  };

  let result = await attempt(payload);

  // If Telegram rejected reply_markup (e.g. URL validation), retry once without buttons
  if (!result.ok && payload.reply_markup && result.status === 400) {
    const fallbackPayload = { ...payload };
    delete fallbackPayload.reply_markup;
    result = await attempt(fallbackPayload);
  }

  if (result.ok) {
    return { ok: true };
  }

  let hint = 'telegram_error';
  if (result.status === 401 || result.status === 404 || result.description.includes('unauthorized')) {
    hint = 'invalid_token';
  } else if (result.status === 403 || result.description.includes('blocked')) {
    hint = 'bot_blocked';
  } else if (
    result.description.includes('chat not found') ||
    result.description.includes('user not found') ||
    result.description.includes('chat_id')
  ) {
    hint = 'chat_not_found';
  }

  return { ok: false, status: result.status, hint };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  if (!isSameOriginRequest(req)) {
    res.status(403).json({ ok: false, error: 'Forbidden origin' });
    return;
  }

  if (isRateLimited(getClientIp(req))) {
    res.status(429).json({ ok: false, error: 'Too many requests' });
    return;
  }

  const botToken = getEnvVar('TELEGRAM_BOT_TOKEN');
  const chatId = getEnvVar('TELEGRAM_CHAT_ID');

  // If Telegram env vars are not configured yet, succeed gracefully so storefront orders are never disrupted
  if (!botToken || !chatId) {
    res.status(200).json({ ok: false, skipped: true, hint: 'missing_env' });
    return;
  }

  let body: OrderNotifyPayload;
  try {
    if (typeof req.body === 'string') {
      body = JSON.parse(req.body) as OrderNotifyPayload;
    } else if (req.body && typeof req.body === 'object') {
      body = req.body as OrderNotifyPayload;
    } else {
      res.status(400).json({ ok: false, error: 'Invalid payload' });
      return;
    }
  } catch {
    res.status(400).json({ ok: false, error: 'Invalid JSON' });
    return;
  }

  const adminUrl = buildSafePublicAdminUrl(req);

  // Admin diagnostic test ping
  if (body.mode === 'test') {
    const testPayload: Record<string, unknown> = {
      chat_id: chatId,
      text: '✅ <b>Проверка связи прошла успешно!</b>\nУведомления о новых заказах с сайта «Лист із Нового року» работают.',
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    };
    if (adminUrl) {
      testPayload.reply_markup = {
        inline_keyboard: [[{ text: '📋 Открыть CRM', url: adminUrl }]],
      };
    }
    try {
      const outcome = await sendTelegramMessage(botToken, testPayload);
      if (!outcome.ok) {
        res.status(502).json({
          ok: false,
          error: 'Telegram delivery failed',
          hint: outcome.hint,
          telegramStatus: outcome.status,
        });
        return;
      }
      res.status(200).json({ ok: true });
    } catch {
      res.status(502).json({ ok: false, error: 'Telegram network error', hint: 'network_error' });
    }
    return;
  }

  const orderNumber = cleanText(body.orderNumber, 24);
  if (!/^NY-\d{4,8}$/.test(orderNumber)) {
    res.status(400).json({ ok: false, error: 'Invalid order number' });
    return;
  }

  const childName = cleanText(body.childName, 80);
  const childVocative = cleanText(body.childVocative, 80);
  const scenarioTitle = cleanText(body.scenarioTitle, 120);
  const customerContact = cleanText(body.customerContact, 120);
  const customerEmail = cleanText(body.customerEmail, 120);
  const currency = cleanText(body.currency, 16) || 'грн';
  const wishes = cleanText(body.wishes, 300);

  if (!childName || !customerContact) {
    res.status(400).json({ ok: false, error: 'Missing required fields' });
    return;
  }

  const childAgeNum = Number(body.childAge);
  const childAge =
    Number.isFinite(childAgeNum) && childAgeNum >= 0 && childAgeNum <= 18
      ? Math.round(childAgeNum)
      : null;

  const totalPriceNum = Number(body.totalPrice);
  const totalPrice =
    Number.isFinite(totalPriceNum) && totalPriceNum >= 0 && totalPriceNum <= 1000000
      ? Math.round(totalPriceNum)
      : 0;

  const photoCountNum = Number(body.photoCount);
  const photoCount =
    Number.isFinite(photoCountNum) && photoCountNum >= 0 && photoCountNum <= 10
      ? Math.round(photoCountNum)
      : 0;

  const heroesList = Array.isArray(body.heroesNames)
    ? body.heroesNames
        .filter((h): h is string => typeof h === 'string')
        .map((h) => cleanText(h, 50))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const languageLabel = body.language === 'ru' ? 'Русский' : 'Українська';
  const regionLabel =
    body.paymentRegion === 'PL' ? '🇵🇱 Польша (mBank / BLIK)' : '🇺🇦 Україна (ПриватБанк)';

  const ageLabel =
    childAge === null ? '' : childAge === 0 ? ', до 1 года' : `, ${childAge} лет`;

  const lines: string[] = [
    `🎄 <b>Новый заказ ${escapeHtml(orderNumber)}</b>`,
    '',
    `👧 <b>Ребёнок:</b> ${escapeHtml(childName)}${childVocative ? ` (${escapeHtml(childVocative)})` : ''}${ageLabel}`,
    `🎬 <b>Сценарий:</b> ${escapeHtml(scenarioTitle || 'Срібна казка')}`,
  ];

  if (heroesList.length > 0) {
    lines.push(`✨ <b>Герои:</b> ${escapeHtml(heroesList.join(', '))}`);
  }

  const photoLine =
    photoCount > 0
      ? `📸 <b>Фото ребёнка:</b> ${photoCount} шт.`
      : body.photoViaMessenger === true
      ? `📸 <b>Фото ребёнка:</b> пришлёт в Telegram / на почту`
      : `📸 <b>Фото ребёнка:</b> не прикреплено`;

  lines.push(
    `🗣 <b>Язык видео:</b> ${languageLabel}`,
    `💳 <b>Оплата:</b> ${regionLabel}`,
    `💰 <b>Сумма:</b> <b>${totalPrice} ${escapeHtml(currency)}</b>`,
    photoLine,
    `📱 <b>Контакт:</b> ${escapeHtml(customerContact)}`,
  );

  if (customerEmail) {
    lines.push(`📧 <b>Email:</b> ${escapeHtml(customerEmail)}`);
  }

  if (wishes) {
    lines.push(`📝 <b>Пожелания:</b> ${escapeHtml(wishes)}`);
  }

  const telegramPayload: Record<string, unknown> = {
    chat_id: chatId,
    text: lines.join('\n'),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };

  if (adminUrl) {
    telegramPayload.reply_markup = {
      inline_keyboard: [
        [
          {
            text: '📋 Открыть заказ в CRM',
            url: adminUrl,
          },
        ],
      ],
    };
  }

  try {
    const outcome = await sendTelegramMessage(botToken, telegramPayload);
    if (!outcome.ok) {
      res.status(502).json({
        ok: false,
        error: 'Telegram delivery failed',
        hint: outcome.hint,
        telegramStatus: outcome.status,
      });
      return;
    }

    res.status(200).json({ ok: true });
  } catch {
    res.status(502).json({ ok: false, error: 'Telegram network error', hint: 'network_error' });
  }
}
