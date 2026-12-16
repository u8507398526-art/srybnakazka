import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  QrCode,
  Send,
  Sparkles,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { STOREFRONT_I18N } from '../data/defaults';
import type { Lang, SiteSettings } from '../types';

export interface ParsedPayLink {
  orderNumber: string;
  amount: number | null;
  currency: string;
  region: 'UA' | 'PL';
  childName: string;
  lang: Lang | null;
}

export function parsePayHash(hash: string): ParsedPayLink {
  const queryIndex = hash.indexOf('?');
  const params = new URLSearchParams(queryIndex >= 0 ? hash.slice(queryIndex + 1) : '');

  const rawOrder = (params.get('order') || '').trim();
  const orderNumber = rawOrder.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);

  const rawSum = params.get('sum');
  const parsedSum = rawSum !== null && rawSum.trim() !== '' ? Number(rawSum) : NaN;
  const amount =
    Number.isFinite(parsedSum) && parsedSum >= 0 && parsedSum <= 1000000
      ? Math.round(parsedSum)
      : null;

  const rawCur = (params.get('cur') || '').trim().slice(0, 12);
  const rawRegion = (params.get('region') || '').trim().toUpperCase();
  const region: 'UA' | 'PL' = rawRegion === 'PL' ? 'PL' : 'UA';

  const childName = (params.get('child') || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 60);

  const rawLang = (params.get('lang') || '').trim().toLowerCase();
  const lang: Lang | null = rawLang === 'ru' ? 'ru' : rawLang === 'uk' ? 'uk' : null;

  return {
    orderNumber,
    amount,
    currency: rawCur,
    region,
    childName,
    lang,
  };
}

function buildSafeTelegramUrl(
  rawUrl?: string,
  rawHandle?: string,
  prefillText?: string,
): string | null {
  const trimmedUrl = rawUrl?.trim() || '';
  const trimmedHandle = rawHandle?.trim() || '';
  const isDefaultPlaceholderUrl = /t\.me\/lyst_novoho_roku\/?$/i.test(trimmedUrl);
  const isDefaultPlaceholderHandle = /^@?lyst_novoho_roku$/i.test(trimmedHandle);
  const candidates =
    isDefaultPlaceholderUrl && trimmedHandle && !isDefaultPlaceholderHandle
      ? [trimmedHandle, trimmedUrl]
      : [trimmedUrl, trimmedHandle];
  let baseUrl: URL | null = null;

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (candidate.startsWith('@')) {
      const username = candidate.slice(1).replace(/[^a-zA-Z0-9_]/g, '');
      if (username.length >= 3) {
        baseUrl = new URL(`https://t.me/${username}`);
        break;
      }
      continue;
    }
    if (/^[a-zA-Z0-9_]{4,32}$/.test(candidate)) {
      baseUrl = new URL(`https://t.me/${candidate}`);
      break;
    }
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase();
      if (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        (host === 't.me' || host === 'telegram.me' || host === 'www.t.me')
      ) {
        baseUrl = new URL(`https://${host}${parsed.pathname}`);
        break;
      }
    } catch {
      // ignore invalid URL
    }
  }

  if (!baseUrl) return null;
  if (prefillText && prefillText.trim()) {
    baseUrl.searchParams.set('text', prefillText.trim());
  }
  return baseUrl.toString();
}

function isSafeHttpsUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface PaymentPageProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  settings: SiteSettings;
  payData: ParsedPayLink;
  onBackToStore: () => void;
}

export function PaymentPage({
  lang,
  onChangeLang,
  settings,
  payData,
  onBackToStore,
}: PaymentPageProps) {
  const t = STOREFRONT_I18N[lang];
  const isRu = lang === 'ru';

  const [region, setRegion] = useState<'UA' | 'PL'>(payData.region);
  const [uaPayMethod, setUaPayMethod] = useState<'card' | 'link'>(() =>
    settings.privatCardUa?.trim() ? 'card' : 'link',
  );
  const [copiedKey, setCopiedKey] = useState('');

  const copyText = async (value: string, key: string) => {
    const clean = value.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = clean;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? '' : prev));
    }, 2200);
  };

  const hasUaCard = Boolean(settings.privatCardUa?.trim());
  const hasUaLink = isSafeHttpsUrl(settings.paymentLink);
  const activeUaMethod: 'card' | 'link' =
    uaPayMethod === 'card' && hasUaCard
      ? 'card'
      : uaPayMethod === 'link' && hasUaLink
      ? 'link'
      : hasUaCard
      ? 'card'
      : 'link';

  const displayAmount = useMemo(() => {
    if (payData.amount !== null && region === payData.region) {
      return payData.amount;
    }
    if (region === 'PL') {
      return Number(settings.baseScenarioPricePln) > 0
        ? Number(settings.baseScenarioPricePln)
        : Math.max(1, Math.round(settings.baseScenarioPrice / 10));
    }
    return settings.baseScenarioPrice;
  }, [
    payData.amount,
    payData.region,
    region,
    settings.baseScenarioPrice,
    settings.baseScenarioPricePln,
  ]);

  const displayCurrency = useMemo(() => {
    if (payData.currency && region === payData.region) {
      return payData.currency;
    }
    return region === 'PL' ? 'zł' : settings.currency;
  }, [payData.currency, payData.region, region, settings.currency]);

  const transferTitle = payData.orderNumber
    ? t.paymentTransferTitleValue(payData.orderNumber)
    : isRu
    ? 'Оплата видеопоздравления'
    : 'Оплата відеопривітання';

  const receiptUrl = useMemo(() => {
    const orderLabel = payData.orderNumber || (isRu ? '(без номера)' : '(без номера)');
    const childLabel = payData.childName || (isRu ? 'ребёнка' : 'дитини');
    return buildSafeTelegramUrl(
      settings.telegramUrl,
      settings.telegramHandle,
      t.thankReceiptPrefill(orderLabel, childLabel, displayAmount, displayCurrency),
    );
  }, [
    settings.telegramUrl,
    settings.telegramHandle,
    payData.orderNumber,
    payData.childName,
    displayAmount,
    displayCurrency,
    isRu,
    t,
  ]);

  const safePlLink = isSafeHttpsUrl(settings.paymentLinkPl) ? settings.paymentLinkPl.trim() : '';

  return (
    <div className="min-h-screen bg-[#070f24] text-[#f8fafc] pb-14">
      <header className="sticky top-0 z-30 bg-[#081126]/90 backdrop-blur-md border-b border-[#f4c86a]/15">
        <div className="max-w-2xl mx-auto px-5 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#9eb2d4] hover:text-[#f4c86a] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.brandName}</span>
          </button>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#122247]/90 border border-[#f4c86a]/20"
            role="group"
            aria-label="Мова"
          >
            <button
              type="button"
              onClick={() => onChangeLang('uk')}
              aria-pressed={lang === 'uk'}
              className={`min-h-[30px] px-2.5 py-0.5 rounded-lg text-xs font-bold transition-colors ${
                lang === 'uk' ? 'bg-[#f4c86a] text-[#0b1530]' : 'text-[#d5e0f4] hover:text-white'
              }`}
            >
              UA
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('ru')}
              aria-pressed={lang === 'ru'}
              className={`min-h-[30px] px-2.5 py-0.5 rounded-lg text-xs font-bold transition-colors ${
                lang === 'ru' ? 'bg-[#f4c86a] text-[#0b1530]' : 'text-[#d5e0f4] hover:text-white'
              }`}
            >
              RU
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 pt-7 sm:pt-10">
        <div className="rounded-3xl bg-[#122247]/92 border-2 border-[#f4c86a]/30 p-5 sm:p-8 shadow-[0_24px_60px_rgba(3,9,24,0.55)]">
          <div className="text-center mb-6">
            <div className="w-14 h-14 mx-auto mb-3.5 rounded-2xl bg-[#f4c86a]/15 border border-[#f4c86a]/40 flex items-center justify-center text-[#ffd56b]">
              <CreditCard className="w-7 h-7" />
            </div>
            <h1 className="font-cartoon text-2xl sm:text-3xl text-white mb-1.5">
              {isRu ? 'Оплата видеопоздравления' : 'Оплата відеопривітання'}
            </h1>
            <p className="text-sm text-[#9eb2d4]">
              {isRu
                ? 'Персональные реквизиты по вашему заказу'
                : 'Персональні реквізити за вашим замовленням'}
            </p>
          </div>

          {/* Order Summary Card */}
          <div className="rounded-2xl bg-[#09142c]/80 border border-[#f4c86a]/20 p-4 sm:p-5 mb-5">
            <dl className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-y-2 gap-x-4 text-sm">
              {payData.orderNumber && (
                <>
                  <dt className="text-[#9eb2d4] font-bold">{t.thankOrderNo}</dt>
                  <dd className="font-mono font-extrabold text-[#ffd56b] tabular-nums">
                    {payData.orderNumber}
                  </dd>
                </>
              )}
              {payData.childName && (
                <>
                  <dt className="text-[#9eb2d4] font-bold">{t.thankChild}</dt>
                  <dd className="font-bold text-white">{payData.childName}</dd>
                </>
              )}
              <dt className="text-[#9eb2d4] font-bold">{t.thankTotal}</dt>
              <dd className="font-extrabold text-lg text-[#4ade80] tabular-nums">
                {displayAmount} {displayCurrency}
              </dd>
            </dl>
          </div>

          {/* Prominent Payment Reminder */}
          {payData.orderNumber && (
            <div
              role="note"
              className="mb-5 rounded-2xl bg-[#f4c86a]/15 border-2 border-[#f4c86a]/60 px-4 py-3.5 text-left flex items-start gap-3"
            >
              <Sparkles className="w-5 h-5 text-[#ffd56b] shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-[#fff6dc] leading-relaxed">
                <strong className="text-[#ffd56b] font-extrabold">
                  {t.thankPaymentReminderTitle}
                </strong>{' '}
                {t.thankPaymentReminderText(payData.orderNumber)}
              </p>
            </div>
          )}

          {/* Country Switcher */}
          <div className="mb-5 flex flex-col items-center gap-2">
            <span className="text-xs font-bold text-[#9eb2d4]">{t.paymentCountryLabel}</span>
            <div className="inline-flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setRegion('UA')}
                aria-pressed={region === 'UA'}
                className={`min-h-[38px] px-4 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                  region === 'UA'
                    ? 'bg-[#228a5c]/25 border-[#4ade80] text-white'
                    : 'bg-[#09142c]/70 border-[#f4c86a]/20 text-[#d5e0f4] hover:border-[#f4c86a]/50'
                }`}
              >
                🇺🇦 {t.paymentCountryUa}
              </button>
              <button
                type="button"
                onClick={() => setRegion('PL')}
                aria-pressed={region === 'PL'}
                className={`min-h-[38px] px-4 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                  region === 'PL'
                    ? 'bg-[#228a5c]/25 border-[#4ade80] text-white'
                    : 'bg-[#09142c]/70 border-[#f4c86a]/20 text-[#d5e0f4] hover:border-[#f4c86a]/50'
                }`}
              >
                🇵🇱 {t.paymentCountryPl}
              </button>
            </div>
          </div>

          {/* Payment Requisites Box */}
          <div className="mb-6 rounded-2xl bg-[#0e2638]/85 border border-[#4ade80]/35 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#86efac]">
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>{t.paymentRequisitesTitle}</span>
            </div>

            {region === 'UA' ? (
              <div className="space-y-3 text-left">
                {hasUaCard && hasUaLink && (
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#09142c]/90 border border-[#f4c86a]/20">
                    <button
                      type="button"
                      onClick={() => setUaPayMethod('card')}
                      aria-pressed={activeUaMethod === 'card'}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        activeUaMethod === 'card'
                          ? 'bg-[#f4c86a] text-[#0b1530]'
                          : 'text-[#d5e0f4] hover:text-white'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.paymentUaTabCard}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUaPayMethod('link')}
                      aria-pressed={activeUaMethod === 'link'}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        activeUaMethod === 'link'
                          ? 'bg-[#f4c86a] text-[#0b1530]'
                          : 'text-[#d5e0f4] hover:text-white'
                      }`}
                    >
                      <QrCode className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.paymentUaTabLink}</span>
                    </button>
                  </div>
                )}

                {activeUaMethod === 'card' && hasUaCard && (
                  <div className="rounded-xl bg-[#09142c]/80 border border-[#f4c86a]/25 p-3">
                    <div className="text-[11px] font-bold text-[#9eb2d4] mb-1">
                      {t.paymentPrivatCardLabel}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm sm:text-base font-extrabold text-[#ffd56b] tracking-wider select-all">
                        {settings.privatCardUa}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(settings.privatCardUa, 'pay-card')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f4c86a]/15 hover:bg-[#f4c86a]/25 border border-[#f4c86a]/40 text-xs font-extrabold text-[#ffd56b]"
                      >
                        {copiedKey === 'pay-card' ? (
                          <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedKey === 'pay-card' ? t.copiedBtn : t.copyBtn}
                      </button>
                    </div>
                  </div>
                )}

                {activeUaMethod === 'link' && hasUaLink && (
                  <div className="rounded-xl bg-[#09142c]/80 border border-[#4ade80]/35 p-3.5 space-y-3 text-center">
                    <div className="inline-flex flex-col items-center gap-2">
                      <div className="p-2.5 rounded-xl bg-white shadow-md">
                        <QRCodeSVG
                          value={settings.paymentLink.trim()}
                          size={156}
                          level="M"
                          bgColor="#ffffff"
                          fgColor="#09142c"
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-[#9eb2d4]">
                        {t.paymentQrHint}
                      </span>
                    </div>
                    <a
                      href={settings.paymentLink.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#228a5c] hover:bg-[#1c734c] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>{t.paymentBtnUaKonvert}</span>
                      <ExternalLink className="w-4 h-4 shrink-0" />
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-left">
                {settings.blikPhonePl && (
                  <div className="rounded-xl bg-[#09142c]/80 border border-[#4ade80]/35 p-3">
                    <div className="text-[11px] font-bold text-[#86efac] mb-1">
                      {t.paymentBlikPhoneLabel}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm sm:text-base font-extrabold text-white tracking-wide select-all">
                        {settings.blikPhonePl}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(settings.blikPhonePl, 'pay-blik')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#228a5c]/30 hover:bg-[#228a5c]/45 border border-[#4ade80]/45 text-xs font-extrabold text-[#bbf7d0]"
                      >
                        {copiedKey === 'pay-blik' ? (
                          <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedKey === 'pay-blik' ? t.copiedBtn : t.copyBtn}
                      </button>
                    </div>
                  </div>
                )}

                {settings.bankAccountPl && (
                  <div className="rounded-xl bg-[#09142c]/80 border border-[#f4c86a]/25 p-3">
                    <div className="text-[11px] font-bold text-[#9eb2d4] mb-1">
                      {t.paymentBankAccountPlLabel}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs sm:text-sm font-bold text-[#d5e0f4] break-all select-all">
                        {settings.bankAccountPl}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(settings.bankAccountPl, 'pay-iban')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f4c86a]/15 hover:bg-[#f4c86a]/25 border border-[#f4c86a]/40 text-xs font-extrabold text-[#ffd56b]"
                      >
                        {copiedKey === 'pay-iban' ? (
                          <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedKey === 'pay-iban' ? t.copiedBtn : t.copyBtn}
                      </button>
                    </div>
                  </div>
                )}

                {safePlLink && (
                  <a
                    href={safePlLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#228a5c] hover:bg-[#1c734c] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>{t.paymentBtnPl}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}
              </div>
            )}

            {/* Transfer Comment / Order Number Copy */}
            <div className="rounded-xl bg-[#09142c]/70 border border-[#f4c86a]/20 p-3 text-left">
              <div className="text-[11px] font-bold text-[#9eb2d4] mb-1">
                {t.paymentTransferTitleLabel}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs sm:text-sm font-extrabold text-white select-all">
                  {transferTitle}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(transferTitle, 'pay-title')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f4c86a]/15 hover:bg-[#f4c86a]/25 border border-[#f4c86a]/40 text-xs font-extrabold text-[#ffd56b]"
                >
                  {copiedKey === 'pay-title' ? (
                    <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedKey === 'pay-title' ? t.copiedBtn : t.copyBtn}
                </button>
              </div>
            </div>
          </div>

          {/* Send Payment Receipt to Telegram */}
          {receiptUrl && (
            <div className="text-center space-y-2 mb-5">
              <a
                href={receiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[52px] px-6 py-3 rounded-xl bg-gradient-to-br from-[#29a9eb] to-[#1c88c4] hover:from-[#36b6f7] hover:to-[#2195d6] text-white font-display font-extrabold text-sm sm:text-base shadow-[0_6px_20px_rgba(28,136,196,0.35),0_3px_0_#13618f] active:translate-y-0.5 transition-all"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>{t.thankSendReceiptBtn}</span>
              </a>
              <p className="text-xs text-[#9eb2d4] max-w-md mx-auto">{t.thankSendReceiptHint}</p>
            </div>
          )}

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={onBackToStore}
              className="text-xs font-bold text-[#9eb2d4] hover:text-[#f4c86a] underline underline-offset-4"
            >
              {isRu ? 'Вернуться на главную страницу сайта' : 'Повернутися на головну сторінку сайту'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
