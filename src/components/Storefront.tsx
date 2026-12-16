import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  ImagePlus,
  Lock,
  Play,
  QrCode,
  Send,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { STOREFRONT_I18N } from '../data/defaults';
import { createOrderWithPhotos, MAX_ORDER_PHOTOS } from '../lib/catalogService';
import { compressImageFile, type CompressedImage } from '../lib/imageUtils';
import type { HeroItem, Lang, ScenarioItem, SiteSettings } from '../types';
import {
  HeroAvatarSvg,
  HeroStageSvg,
  TopGarlandSvg,
} from './SvgArtwork';
import {
  resolveExternalVideoUrl,
  ScenarioFlipCard,
} from './ScenarioFlipCard';
import { MagicEffects } from './MagicEffects';
import type { AdminTab } from './AdminPanel';

interface StorefrontProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  settings: SiteSettings;
  scenarios: ScenarioItem[];
  heroes: HeroItem[];
  onOpenAdmin: (tab?: AdminTab, scenarioId?: string) => void;
}

interface CompletedOrderSummary {
  orderNumber: string;
  childName: string;
  childVocative: string;
  childAge: number;
  scenarioTitle: string;
  heroesNames: string[];
  totalPrice: number;
  currency: string;
  customerEmail: string;
  customerContact: string;
  sentPhotosLater?: boolean;
}

const LETTER_TILTS = [-4, 3, -2.5, 4, -3.5, 2.5, -3, 3.5];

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

function getNewYearCountdown(now: Date): {
  isHoliday: boolean;
  days: number;
  hours: number;
  minutes: number;
} {
  const month = now.getMonth(); // 0 = Jan
  const dayOfMonth = now.getDate();
  if (month === 0 && dayOfMonth <= 7) {
    return { isHoliday: true, days: 0, hours: 0, minutes: 0 };
  }
  const targetYear = now.getFullYear() + 1;
  const target = new Date(targetYear, 0, 1, 0, 0, 0, 0);
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return { isHoliday: false, days, hours, minutes };
}

function BouncyCartoonWords({
  text,
  startIndex = 0,
  className = '',
}: {
  text: string;
  startIndex?: number;
  className?: string;
}) {
  let cursor = startIndex;
  const words = text.split(' ');

  return (
    <>
      {words.map((word, wordIdx) => {
        const chars = Array.from(word);
        const wordStart = cursor;
        cursor += chars.length + 1;

        return (
          <React.Fragment key={`${word}-${wordIdx}`}>
            <span className={`inline-block whitespace-nowrap ${className}`}>
              {chars.map((char, charIdx) => {
                const idx = wordStart + charIdx;
                const rot = LETTER_TILTS[idx % LETTER_TILTS.length];
                const delayMs = (idx % 9) * 140;
                return (
                  <span
                    key={charIdx}
                    className="bouncy-letter"
                    style={
                      {
                        '--rot': `${rot}deg`,
                        '--delay': `${delayMs}ms`,
                      } as React.CSSProperties
                    }
                  >
                    {char}
                  </span>
                );
              })}
            </span>
            {wordIdx < words.length - 1 ? ' ' : ''}
          </React.Fragment>
        );
      })}
    </>
  );
}

export function Storefront({
  lang,
  onChangeLang,
  settings,
  scenarios,
  heroes,
  onOpenAdmin,
}: StorefrontProps) {
  const t = STOREFRONT_I18N[lang];
  const snowCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiParticlesRef = useRef<
    {
      x: number;
      y: number;
      vx: number;
      vy: number;
      gravity: number;
      rotation: number;
      rotSpeed: number;
      size: number;
      color: string;
      symbol: string;
      alpha: number;
    }[]
  >([]);
  const confettiRunningRef = useRef(false);

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  const findDefaultHero = (list: HeroItem[]): HeroItem | undefined =>
    list.find((h) => h.id === 'did-moroz-mykolay') ||
    list.find((h) => h.svgKey === 'did-moroz-mykolay') ||
    list.find((h) => /мороз|миколай|николай|санта/i.test(`${h.nameUk} ${h.nameRu}`)) ||
    list[0];

  // Selections
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(scenarios[0]?.id || '');
  const [selectedHeroIds, setSelectedHeroIds] = useState<string[]>(() => {
    const defaultHero = findDefaultHero(heroes);
    return defaultHero ? [defaultHero.id] : [];
  });
  const [customHeroName, setCustomHeroName] = useState('');
  const [heroLimitNotice, setHeroLimitNotice] = useState('');

  // Keep selected scenario & heroes synced when catalog loads from Firestore
  useEffect(() => {
    if (scenarios.length > 0 && !scenarios.some((s) => s.id === selectedScenarioId)) {
      setSelectedScenarioId(scenarios[0].id);
    }
  }, [scenarios, selectedScenarioId]);

  useEffect(() => {
    if (heroes.length > 0) {
      setSelectedHeroIds((prev) => {
        const valid = prev.filter((id) => heroes.some((h) => h.id === id));
        if (valid.length === 0) {
          const def = findDefaultHero(heroes);
          return def ? [def.id] : [];
        }
        return valid;
      });
    }
  }, [heroes]);

  // Promo code & regional payment state (auto-detects Poland vs Ukraine)
  const [promoInput, setPromoInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState(false);
  const [paymentRegion, setPaymentRegion] = useState<'UA' | 'PL'>(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      const navLang = (navigator.language || '').toLowerCase();
      if (tz === 'Europe/Warsaw' || navLang.startsWith('pl')) return 'PL';
    } catch {
      // Fallback to UA
    }
    return 'UA';
  });
  const [uaPayMethod, setUaPayMethod] = useState<'card' | 'link'>('card');

  // Form fields
  const [childName, setChildName] = useState('');
  const [childVocative, setChildVocative] = useState('');
  const [childAge, setChildAge] = useState('');
  const [goodDeed, setGoodDeed] = useState('');
  const [dreamGift, setDreamGift] = useState('');
  const [wishes, setWishes] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [parentConsent, setParentConsent] = useState(false);
  const [photos, setPhotos] = useState<(CompressedImage & { sizeLabel: string })[]>([]);
  const [sendPhotosLater, setSendPhotosLater] = useState(false);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [photoDragging, setPhotoDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<CompletedOrderSummary | null>(null);

  // UI modals, clipboard feedback & FAQ
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const handleCopyText = async (key: string, rawValue: string) => {
    const text = rawValue.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } finally {
        ta.remove();
      }
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? '' : prev));
    }, 2200);
  };
  const [previewModal, setPreviewModal] = useState<{
    scenario: ScenarioItem;
    blobUrl?: string;
  } | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  // Sync document title and lang
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.pageTitle;
  }, [lang, t.pageTitle]);

  // Subtle New Year countdown (updates once per minute)
  const [countdown, setCountdown] = useState(() => getNewYearCountdown(new Date()));
  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getNewYearCountdown(new Date()));
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  const safeTelegramChatUrl = useMemo(
    () => buildSafeTelegramUrl(settings.telegramUrl, settings.telegramHandle),
    [settings.telegramUrl, settings.telegramHandle],
  );

  // Snowfall canvas animation
  useEffect(() => {
    const canvas = snowCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let flakes: {
      x: number;
      y: number;
      r: number;
      speedY: number;
      drift: number;
      driftSpeed: number;
      opacity: number;
      isGold: boolean;
    }[] = [];

    const resize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      const count = Math.min(68, Math.max(26, Math.floor(width / 22)));
      flakes = Array.from({ length: count }, (_, idx) => {
        const isGold = idx % 4 === 0;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r: isGold ? 1.3 + Math.random() * 1.9 : 1.2 + Math.random() * 2.3,
          speedY: isGold ? 0.25 + Math.random() * 0.45 : 0.35 + Math.random() * 0.7,
          drift: Math.random() * Math.PI * 2,
          driftSpeed: 0.008 + Math.random() * 0.015,
          opacity: isGold ? 0.28 + Math.random() * 0.42 : 0.16 + Math.random() * 0.4,
          isGold,
        };
      });
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      flakes.forEach((f) => {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = f.isGold
          ? `rgba(255, 213, 107, ${f.opacity})`
          : `rgba(240, 248, 255, ${f.opacity})`;
        ctx.fill();
      });
    };

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      flakes.forEach((f) => {
        f.y += f.speedY;
        f.drift += f.driftSpeed;
        f.x += Math.sin(f.drift) * 0.4;
        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        const twinkle = f.isGold ? 0.7 + 0.3 * Math.sin(f.drift * 2.4) : 1;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = f.isGold
          ? `rgba(255, 213, 107, ${(f.opacity * twinkle).toFixed(3)})`
          : `rgba(240, 248, 255, ${f.opacity})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    if (reducedMotion) {
      drawStatic();
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  // Scroll reveal
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.reveal'));
    if (reducedMotion || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [reducedMotion]);

  // Confetti burst
  const launchConfetti = (count: number) => {
    if (reducedMotion) return;
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const palette = ['#f4c86a', '#fff6d6', '#e84b5a', '#4ade80', '#bae6fd'];
    const symbols = ['❄', '★', '✦', '✧'];

    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const speed = 5 + Math.random() * 9;
      confettiParticlesRef.current.push({
        x: canvas.width * (0.25 + Math.random() * 0.5),
        y: canvas.height * 0.58,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        gravity: 0.16 + Math.random() * 0.08,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.16,
        size: 13 + Math.random() * 11,
        color: palette[i % palette.length],
        symbol: symbols[i % symbols.length],
        alpha: 1,
      });
    }

    const animate = () => {
      const list = confettiParticlesRef.current;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.99;
        p.rotation += p.rotSpeed;
        p.alpha -= 0.0085;
        if (p.alpha <= 0 || p.y > canvas.height + 30) {
          list.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.font = `700 ${p.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.symbol, 0, 0);
        ctx.restore();
      }
      if (list.length > 0) {
        requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRunningRef.current = false;
      }
    };

    if (!confettiRunningRef.current) {
      confettiRunningRef.current = true;
      requestAnimationFrame(animate);
    }
  };

  // Sparkles on hero card selection
  const spawnCardSparkles = (cardEl: HTMLElement | null) => {
    if (reducedMotion || !cardEl) return;
    const symbols = ['✦', '❄', '★', '✧', '✦', '❄', '★', '✧'];
    symbols.forEach((sym, i) => {
      const el = document.createElement('span');
      el.className = 'spark-particle';
      el.textContent = sym;
      const angle = (Math.PI * 2 * i) / symbols.length + (Math.random() * 0.35 - 0.17);
      const dist = 52 + Math.random() * 34;
      el.style.setProperty('--sx', `${Math.cos(angle) * dist}px`);
      el.style.setProperty('--sy', `${Math.sin(angle) * dist}px`);
      el.style.color = i % 2 === 0 ? '#f4c86a' : '#bae6fd';
      cardEl.appendChild(el);
      setTimeout(() => el.remove(), 720);
    });
  };

  const selectedScenario =
    scenarios.find((s) => s.id === selectedScenarioId) || scenarios[0] || null;

  const effectiveHeroes = useMemo(() => {
    const list = selectedHeroIds
      .map((id) => heroes.find((h) => h.id === id))
      .filter((h): h is HeroItem => Boolean(h))
      .map((h) => ({ id: h.id, name: lang === 'uk' ? h.nameUk : h.nameRu, isCustom: false }));
    if (customHeroName.trim()) {
      list.push({ id: '__custom__', name: customHeroName.trim(), isCustom: true });
    }
    return list;
  }, [selectedHeroIds, heroes, customHeroName, lang]);

  const effectivePlnBase =
    Number(settings.baseScenarioPricePln) > 0
      ? Number(settings.baseScenarioPricePln)
      : Math.max(1, Math.round(settings.baseScenarioPrice / 10));
  const effectivePlnExtra =
    Number(settings.baseScenarioPricePln) > 0
      ? Number(settings.extraHeroPricePln) || 0
      : Math.max(0, Math.round(settings.extraHeroPrice / 10));

  const usePlnPricing = paymentRegion === 'PL';
  const activeCurrency = usePlnPricing ? 'zł' : settings.currency;
  const activeBaseScenarioPrice = usePlnPricing
    ? effectivePlnBase
    : settings.baseScenarioPrice;
  const activeExtraHeroPrice = usePlnPricing
    ? effectivePlnExtra
    : settings.extraHeroPrice;

  const hasUaCard = Boolean(settings.privatCardUa?.trim());
  const hasUaLink = Boolean(settings.paymentLink?.trim());
  const effectiveUaMethod: 'card' | 'link' =
    hasUaCard && hasUaLink ? uaPayMethod : hasUaCard ? 'card' : 'link';

  const activePaymentLink =
    paymentRegion === 'PL' ? settings.paymentLinkPl : settings.paymentLink;
  const activePaymentBtnLabel =
    paymentRegion === 'PL' ? t.paymentBtnPl : t.paymentBtnUaKonvert;
  const activePaymentNote =
    paymentRegion === 'PL'
      ? settings.paymentNotePl ||
        (settings.blikPhonePl || settings.bankAccountPl || settings.paymentLinkPl
          ? t.paymentNotePlDefault
          : t.paymentNote)
      : settings.paymentNoteUa ||
        (settings.privatCardUa || settings.paymentLink
          ? t.paymentNoteUaDefault
          : t.paymentNote);

  const renderPaymentDetails = (orderNumberForComment?: string) => {
    const showUaCard = paymentRegion === 'UA' && hasUaCard && effectiveUaMethod === 'card';
    const showUaLinkQr = paymentRegion === 'UA' && hasUaLink && effectiveUaMethod === 'link';
    const showPlDetails =
      paymentRegion === 'PL' &&
      Boolean(settings.blikPhonePl || settings.bankAccountPl || settings.paymentLinkPl);

    return (
      <div className="space-y-3 text-left">
        {/* Ukraine sub-choice when BOTH card number and Konvert/Privat24 link are configured */}
        {paymentRegion === 'UA' && hasUaCard && hasUaLink && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#09142c]/80 border border-[#f4c86a]/20">
            <button
              type="button"
              onClick={() => setUaPayMethod('card')}
              aria-pressed={effectiveUaMethod === 'card'}
              className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                effectiveUaMethod === 'card'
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
              aria-pressed={effectiveUaMethod === 'link'}
              className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                effectiveUaMethod === 'link'
                  ? 'bg-[#f4c86a] text-[#0b1530]'
                  : 'text-[#d5e0f4] hover:text-white'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>{t.paymentUaTabLink}</span>
            </button>
          </div>
        )}

        {/* UA Card Number + Copy */}
        {showUaCard && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#09142c]/85 border border-[#f4c86a]/30 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#9eb2d4]">
                {t.paymentPrivatCardLabel}
              </div>
              <div className="font-mono text-sm sm:text-base font-extrabold text-[#ffd56b] tracking-wider break-all">
                {settings.privatCardUa}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopyText('privatCardUa', settings.privatCardUa.replace(/\s+/g, ''))
              }
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              {copiedKey === 'privatCardUa' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  {t.copiedBtn}
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  {t.copyBtn}
                </>
              )}
            </button>
          </div>
        )}

        {/* UA Privat24 Konvert QR Code + Direct Link Button */}
        {showUaLinkQr && (
          <div className="rounded-xl bg-[#09142c]/85 border border-[#f4c86a]/30 p-3.5 flex flex-col items-center gap-3 text-center">
            <div className="p-2.5 rounded-2xl bg-white shadow-md">
              <QRCodeSVG
                value={settings.paymentLink}
                size={136}
                bgColor="#ffffff"
                fgColor="#0b1530"
                level="M"
              />
            </div>
            <p className="text-[11px] font-semibold text-[#bae6d0] leading-snug">
              {t.paymentQrHint}
            </p>
            <a
              href={settings.paymentLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#228a5c] hover:bg-[#1b734c] text-white font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_3px_0_#145739] transition-all"
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>{t.paymentBtnUaKonvert}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
            </a>
          </div>
        )}

        {/* Poland: BLIK phone + optional mBank account + optional link */}
        {showPlDetails && (
          <div className="space-y-2.5">
            {settings.blikPhonePl && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#09142c]/85 border border-[#f4c86a]/30 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#9eb2d4]">
                    {t.paymentBlikPhoneLabel}
                  </div>
                  <div className="font-mono text-sm sm:text-base font-extrabold text-[#ffd56b] tracking-wider">
                    {settings.blikPhonePl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      'blikPhonePl',
                      settings.blikPhonePl.replace(/[\s\-()]/g, ''),
                    )
                  }
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  {copiedKey === 'blikPhonePl' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {t.copiedBtn}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      {t.copyBtn}
                    </>
                  )}
                </button>
              </div>
            )}

            {settings.bankAccountPl && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#09142c]/85 border border-[#f4c86a]/25 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#9eb2d4]">
                    {t.paymentBankAccountPlLabel}
                  </div>
                  <div className="font-mono text-xs sm:text-sm font-extrabold text-[#f8fafc] tracking-wide break-all">
                    {settings.bankAccountPl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      'bankAccountPl',
                      settings.bankAccountPl.replace(/\s+/g, ''),
                    )
                  }
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#1a2c56] hover:bg-[#25407e] border border-[#f4c86a]/40 text-[#ffd56b] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  {copiedKey === 'bankAccountPl' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {t.copiedBtn}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      {t.copyBtn}
                    </>
                  )}
                </button>
              </div>
            )}

            {settings.paymentLinkPl && (
              <a
                href={settings.paymentLinkPl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#228a5c] hover:bg-[#1b734c] text-white font-display font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_3px_0_#145739] transition-all"
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>{t.paymentBtnPl}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
              </a>
            )}
          </div>
        )}

        {/* Transfer comment / title with order number (shown on Thank-You screen) */}
        {orderNumberForComment && (showUaCard || showUaLinkQr || showPlDetails) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#09142c]/65 border border-[#4ade80]/25 px-3.5 py-2">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#9eb2d4]">
                {t.paymentTransferTitleLabel}
              </div>
              <div className="font-mono text-xs sm:text-sm font-bold text-[#d9f7e8]">
                {t.paymentTransferTitleValue(orderNumberForComment)}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopyText(
                  'transferTitle',
                  t.paymentTransferTitleValue(orderNumberForComment),
                )
              }
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1a2c56] hover:bg-[#25407e] border border-[#4ade80]/35 text-[#86efac] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              {copiedKey === 'transferTitle' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  {t.copiedBtn}
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  {t.copyBtn}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  const pricing = useMemo(() => {
    const basePrice = usePlnPricing
      ? effectivePlnBase
      : selectedScenario && selectedScenario.priceOverride > 0
      ? selectedScenario.priceOverride
      : settings.baseScenarioPrice;
    const extraCount = Math.max(0, effectiveHeroes.length - 1);
    const extraCost = extraCount * activeExtraHeroPrice;
    const subtotal = basePrice + extraCost;
    const discountPct =
      promoApplied && settings.promoCode && settings.promoDiscountPercent > 0
        ? settings.promoDiscountPercent
        : 0;
    const discountAmount = Math.round((subtotal * discountPct) / 100);
    const total = Math.max(0, subtotal - discountAmount);
    return { basePrice, extraCost, subtotal, discountPct, discountAmount, total };
  }, [
    usePlnPricing,
    effectivePlnBase,
    selectedScenario,
    settings,
    effectiveHeroes.length,
    activeExtraHeroPrice,
    promoApplied,
  ]);

  const handleToggleHero = (heroId: string, cardEl: HTMLElement | null) => {
    setHeroLimitNotice('');
    if (selectedHeroIds.includes(heroId)) {
      setSelectedHeroIds((prev) => prev.filter((id) => id !== heroId));
      return;
    }
    const currentTotal = selectedHeroIds.length + (customHeroName.trim() ? 1 : 0);
    if (currentTotal >= settings.maxHeroes) {
      setHeroLimitNotice(t.heroesLimitMsg(settings.maxHeroes));
      return;
    }
    setSelectedHeroIds((prev) => [...prev, heroId]);
    spawnCardSparkles(cardEl);
  };

  const handlePhotoFiles = async (fileList: FileList | File[] | null | undefined) => {
    setErrors((prev) => ({ ...prev, childPhoto: '' }));
    if (!fileList || fileList.length === 0) return;

    const incomingFiles = Array.from(fileList);
    const remainingSlots = MAX_ORDER_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setErrors((prev) => ({ ...prev, childPhoto: t.errors.childPhotoLimit(MAX_ORDER_PHOTOS) }));
      return;
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    const filesToProcess = incomingFiles.slice(0, remainingSlots);
    let noticeError =
      incomingFiles.length > remainingSlots
        ? t.errors.childPhotoLimit(MAX_ORDER_PHOTOS)
        : '';

    setPhotoProcessing(true);
    const added: (CompressedImage & { sizeLabel: string })[] = [];

    for (const file of filesToProcess) {
      if (!allowed.includes(file.type)) {
        noticeError = t.errors.childPhotoType;
        continue;
      }
      if (file.size > 25 * 1024 * 1024) {
        noticeError = t.errors.childPhotoSize;
        continue;
      }
      try {
        const compressed = await compressImageFile(file, {
          maxDimension: 900,
          maxChars: 310000,
          initialQuality: 0.82,
        });
        added.push({
          ...compressed,
          sizeLabel: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
        });
      } catch {
        noticeError = t.errors.childPhotoSize;
      }
    }

    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added].slice(0, MAX_ORDER_PHOTOS));
      setSendPhotosLater(false);
    }
    if (noticeError) {
      setErrors((prev) => ({ ...prev, childPhoto: noticeError }));
    }
    setPhotoProcessing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = (indexToRemove: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setErrors((prev) => ({ ...prev, childPhoto: '' }));
  };

  const handleApplyPromo = () => {
    const clean = promoInput.trim().toUpperCase();
    if (
      clean &&
      settings.promoCode &&
      clean === settings.promoCode.trim().toUpperCase() &&
      settings.promoDiscountPercent > 0
    ) {
      setPromoApplied(true);
      setPromoError(false);
    } else {
      setPromoApplied(false);
      setPromoError(true);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError('');
    const nextErrors: Record<string, string> = {};

    if (effectiveHeroes.length === 0) {
      setGlobalError(t.errors.noHeroes);
      scrollToSection('heroes');
      return;
    }
    if (effectiveHeroes.length > settings.maxHeroes) {
      setGlobalError(t.errors.tooManyHeroes(settings.maxHeroes));
      scrollToSection('heroes');
      return;
    }

    if (!childName.trim()) nextErrors.childName = t.errors.childName;
    if (!childVocative.trim()) nextErrors.childVocative = t.errors.childVocative;
    const ageNum = Number(childAge);
    if (!childAge.trim() || Number.isNaN(ageNum) || ageNum < 0 || ageNum > 12) {
      nextErrors.childAge = t.errors.childAge;
    }
    if (!goodDeed.trim()) nextErrors.goodDeed = t.errors.goodDeed;
    if (photos.length === 0 && !sendPhotosLater) nextErrors.childPhoto = t.errors.childPhoto;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customerEmail.trim())) {
      nextErrors.customerEmail = t.errors.customerEmail;
    }
    if (!customerContact.trim()) nextErrors.customerContact = t.errors.customerContact;
    if (!parentConsent) nextErrors.parentConsent = t.errors.parentConsent;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setGlobalError(t.errors.globalFormError);
      return;
    }

    if (!selectedScenario) return;

    setSubmitting(true);
    try {
      const orderNumber = 'NY-' + String(Math.floor(100000 + Math.random() * 900000));
      const orderId = `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const scenarioTitle = lang === 'uk' ? selectedScenario.titleUk : selectedScenario.titleRu;
      const heroesNames = effectiveHeroes.map((h) => h.name);

      const paymentTag =
        paymentRegion === 'PL'
          ? '[Оплата: Польща — mBank]'
          : '[Оплата: Україна — ПриватБанк]';
      const combinedWishes = wishes.trim()
        ? `${wishes.trim()}\n${paymentTag}`
        : paymentTag;

      await createOrderWithPhotos(
        orderId,
        {
          orderNumber,
          status: 'new',
          language: lang,
          scenarioId: selectedScenario.id,
          scenarioTitle,
          heroesNames,
          basePrice: pricing.basePrice,
          extraCost: pricing.extraCost,
          discountAmount: pricing.discountAmount,
          promoCodeUsed: promoApplied ? settings.promoCode : '',
          totalPrice: pricing.total,
          currency: activeCurrency,
          childName: childName.trim(),
          childVocative: childVocative.trim(),
          childAge: ageNum,
          goodDeed: goodDeed.trim(),
          dreamGift: dreamGift.trim(),
          wishes: combinedWishes,
          hasPhoto: photos.length > 0,
          photoFileName:
            photos.length > 0
              ? photos.map((p) => p.fileName).join(', ').slice(0, 200)
              : sendPhotosLater
              ? lang === 'ru'
                ? 'Отправит в Telegram / на почту'
                : 'Надішле в Telegram / на пошту'
              : '',
          customerEmail: customerEmail.trim(),
          customerContact: customerContact.trim(),
          parentConsent: true,
          adminNotes: '',
          deliveryVideoUrl: '',
        },
        photos,
      );

      // Instant Telegram notification via Vercel Serverless Function (/api/notify-telegram)
      try {
        await fetch('/api/notify-telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            orderNumber,
            childName: childName.trim(),
            childVocative: childVocative.trim(),
            childAge: ageNum,
            scenarioTitle,
            heroesNames,
            language: lang,
            paymentRegion,
            totalPrice: pricing.total,
            currency: activeCurrency,
            customerContact: customerContact.trim(),
            customerEmail: customerEmail.trim(),
            photoCount: photos.length,
            photoViaMessenger: sendPhotosLater && photos.length === 0,
            wishes: wishes.trim(),
          }),
        });
      } catch {
        // Non-blocking: order is already saved safely in Firestore CRM
      }

      // Optional Formspree email copy if configured in Admin Settings
      if (
        settings.formspreeEndpoint &&
        settings.formspreeEndpoint.startsWith('https://') &&
        !settings.formspreeEndpoint.includes('YOUR_FORM_ID')
      ) {
        try {
          await fetch(settings.formspreeEndpoint, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              order_number: orderNumber,
              scenario: scenarioTitle,
              heroes: heroesNames.join(', '),
              payment_region: paymentRegion === 'PL' ? 'Poland (mBank)' : 'Ukraine (PrivatBank)',
              total: `${pricing.total} ${activeCurrency}`,
              child_name: childName.trim(),
              child_vocative: childVocative.trim(),
              child_age: ageNum,
              good_deed: goodDeed.trim(),
              dream_gift: dreamGift.trim(),
              wishes: wishes.trim(),
              email: customerEmail.trim(),
              contact: customerContact.trim(),
            }),
          });
        } catch {
          // Order already safely stored in Firestore CRM
        }
      }

      setCompletedOrder({
        orderNumber,
        childName: childName.trim(),
        childVocative: childVocative.trim(),
        childAge: ageNum,
        scenarioTitle,
        heroesNames,
        totalPrice: pricing.total,
        currency: activeCurrency,
        customerEmail: customerEmail.trim(),
        customerContact: customerContact.trim(),
        sentPhotosLater: sendPhotosLater && photos.length === 0,
      });
      launchConfetti(80);
      scrollToSection('order-section');
    } catch {
      setGlobalError(t.errors.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForNewOrder = () => {
    setCompletedOrder(null);
    setChildName('');
    setChildVocative('');
    setChildAge('');
    setGoodDeed('');
    setDreamGift('');
    setWishes('');
    setCustomerEmail('');
    setCustomerContact('');
    setParentConsent(false);
    setPhotos([]);
    setSendPhotosLater(false);
    setCustomHeroName('');
    setPromoInput('');
    setPromoApplied(false);
    setPromoError(false);
    setErrors({});
    setGlobalError('');
    scrollToSection('scenarios');
  };

  return (
    <div id="top" className="relative min-h-screen text-[#f8fafc]">
      <canvas ref={snowCanvasRef} className="fixed inset-0 w-full h-full pointer-events-none z-[1]" aria-hidden="true" />
      <canvas ref={confettiCanvasRef} className="fixed inset-0 w-full h-full pointer-events-none z-[90]" aria-hidden="true" />
      <MagicEffects lang={lang} reducedMotion={reducedMotion} musicUrl={settings.musicUrl} />

      <TopGarlandSvg />

      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#081126]/85 backdrop-blur-md border-b border-[#f4c86a]/15">
        <div className="max-w-[1160px] mx-auto px-5 md:px-7 py-3 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="font-cartoon text-xl md:text-2xl text-[#ffd56b] hover:text-white whitespace-nowrap shrink-0 transition-colors"
          >
            {t.brandName}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#d5e0f4]">
            <a href="#how-it-works" className="hover:text-[#f4c86a] whitespace-nowrap shrink-0 transition-colors">
              {t.navHow}
            </a>
            <a href="#scenarios" className="hover:text-[#f4c86a] whitespace-nowrap shrink-0 transition-colors">
              {t.navScenarios}
            </a>
            <a href="#heroes" className="hover:text-[#f4c86a] whitespace-nowrap shrink-0 transition-colors">
              {t.navHeroes}
            </a>
            <a href="#faq" className="hover:text-[#f4c86a] whitespace-nowrap shrink-0 transition-colors">
              {t.navFaq}
            </a>
          </nav>

          <button
            type="button"
            onClick={() => {
              launchConfetti(34);
              scrollToSection('order-section');
            }}
            className="font-display min-h-[40px] px-4 py-2 rounded-xl bg-[#d93848] hover:bg-[#c02b3a] text-white font-extrabold text-sm whitespace-nowrap shrink-0 shadow-[0_3px_0_#8d1a27] active:translate-y-0.5 transition-all"
          >
            {t.navOrder}
          </button>
        </div>
      </header>

      <main className="relative z-[5]">
        {/* 1. HERO SECTION */}
        <section className="pt-6 pb-12 md:pt-8 md:pb-16">
          <div className="max-w-[1160px] mx-auto px-5 md:px-7">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm font-semibold text-[#9eb2d4]">
                <span>{t.heroMetaAge}</span>
                <span className="text-[#f4c86a]/70" aria-hidden="true">·</span>
                <span>{t.heroMetaTime}</span>
                <span className="text-[#f4c86a]/70" aria-hidden="true">·</span>
                <span>{t.heroMetaDelivery}</span>
                <span className="text-[#f4c86a]/70 hidden sm:inline" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#ffd56b]/95 bg-[#122247]/85 border border-[#f4c86a]/25 rounded-lg px-2.5 py-0.5 tabular-nums">
                  <Sparkles className="w-3.5 h-3.5 text-[#f4c86a] shrink-0" />
                  {countdown.isHoliday ? (
                    <span>{t.countdownHolidayText}</span>
                  ) : (
                    <span>
                      {t.countdownLabel}{' '}
                      <strong className="text-white">
                        {countdown.days} {t.countdownDaysShort} {countdown.hours}{' '}
                        {t.countdownHoursShort}
                        {countdown.days === 0
                          ? ` ${countdown.minutes} ${t.countdownMinutesShort}`
                          : ''}
                      </strong>
                    </span>
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#122247]/90 border border-[#f4c86a]/20"
                  role="group"
                  aria-label={lang === 'ru' ? 'Валюта' : 'Валюта'}
                >
                  <button
                    type="button"
                    onClick={() => setPaymentRegion('UA')}
                    aria-pressed={paymentRegion === 'UA'}
                    className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      paymentRegion === 'UA'
                        ? 'bg-[#228a5c] text-white'
                        : 'text-[#d5e0f4] hover:text-white'
                    }`}
                  >
                    🇺🇦 {settings.currency}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentRegion('PL')}
                    aria-pressed={paymentRegion === 'PL'}
                    className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      paymentRegion === 'PL'
                        ? 'bg-[#228a5c] text-white'
                        : 'text-[#d5e0f4] hover:text-white'
                    }`}
                  >
                    🇵🇱 zł
                  </button>
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#122247]/90 border border-[#f4c86a]/20" role="group" aria-label="Мова">
                  <button
                    type="button"
                    onClick={() => onChangeLang('uk')}
                    aria-pressed={lang === 'uk'}
                    className={`min-h-[34px] px-3.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      lang === 'uk' ? 'bg-[#f4c86a] text-[#0b1530]' : 'text-[#d5e0f4] hover:text-white'
                    }`}
                  >
                    Українська
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLang('ru')}
                    aria-pressed={lang === 'ru'}
                    className={`min-h-[34px] px-3.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      lang === 'ru' ? 'bg-[#f4c86a] text-[#0b1530]' : 'text-[#d5e0f4] hover:text-white'
                    }`}
                  >
                    Русский
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-11 items-center">
              <div>
                <h1
                  aria-label={`${t.heroTitleLead}${t.heroTitleAccent}`}
                  className="font-cartoon text-4xl sm:text-5xl lg:text-[3.7rem] leading-[1.2] mb-5 [text-wrap:balance] cursor-default select-none"
                >
                  <span aria-hidden="true">
                    <BouncyCartoonWords
                      text={t.heroTitleLead.trim()}
                      startIndex={0}
                      className="hero-cartoon-lead"
                    />{' '}
                    <BouncyCartoonWords
                      text={t.heroTitleAccent.trim()}
                      startIndex={t.heroTitleLead.length}
                      className="hero-cartoon-accent"
                    />
                  </span>
                </h1>
                <p className="text-lg sm:text-xl text-[#d5e0f4] leading-relaxed mb-7 max-w-[48ch]">
                  {t.heroSubtitle}
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      launchConfetti(48);
                      scrollToSection('scenarios');
                    }}
                    className="toy-btn min-h-[54px] px-7 py-3.5 rounded-2xl bg-gradient-to-br from-[#e64555] to-[#cc2a3a] text-white font-extrabold text-base sm:text-lg whitespace-nowrap"
                  >
                    {t.heroCta}
                  </button>
                  <div className="text-sm sm:text-base font-bold text-[#9eb2d4] tabular-nums">
                    {t.heroPricePrefix}{' '}
                    <strong className="font-display text-[#ffd56b] font-extrabold">
                      {activeBaseScenarioPrice} {activeCurrency}
                    </strong>{' '}
                    · {t.heroPriceSuffix}
                  </div>
                </div>
              </div>

              <div
                className="relative rounded-3xl border border-[#f4c86a]/20 p-4 pb-3 overflow-hidden"
                style={{
                  background:
                    'radial-gradient(circle at 78% 18%, rgba(244,200,106,0.22), transparent 36%), radial-gradient(circle at 25% 80%, rgba(34,138,92,0.2), transparent 50%), linear-gradient(180deg, #112554 0%, #173068 62%, #1d3c74 100%)',
                }}
              >
                <HeroStageSvg
                  treeAlt={t.stageTree}
                  santaAlt={t.stageSanta}
                  snowmanAlt={t.stageSnizhko}
                />
                <div className="grid grid-cols-3 text-center pt-2.5 pb-1 gap-1 text-xs sm:text-sm font-bold text-[#d5e0f4]">
                  <span>{t.stageTree}</span>
                  <span>{t.stageSanta}</span>
                  <span>{t.stageSnizhko}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. HOW IT WORKS */}
        <section className="py-14 md:py-20 reveal" id="how-it-works">
          <div className="max-w-[1160px] mx-auto px-5 md:px-7">
            <div className="max-w-2xl mb-9">
              <p className="kicker-sticker text-sm sm:text-base mb-2">{t.howKicker}</p>
              <h2 className="font-cartoon text-3xl sm:text-4xl text-[#ffffff] mb-2.5 [text-wrap:balance]">
                {t.howTitle}
              </h2>
              <p className="text-[#d5e0f4] text-base sm:text-lg">{t.howLead}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
              {t.steps.map((step, i) => (
                <article
                  key={i}
                  className="rounded-2xl bg-[#122247]/88 border border-[#f4c86a]/16 p-6 flex flex-col gap-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-13 h-13 rounded-xl bg-[#f4c86a]/12 flex items-center justify-center text-[#f4c86a]">
                      {i === 0 && <Sparkles className="w-6 h-6" />}
                      {i === 1 && <ImagePlus className="w-6 h-6" />}
                      {i === 2 && <Play className="w-6 h-6" />}
                    </div>
                    <span className="font-display text-2xl font-bold text-[#f4c86a]/50 tabular-nums">
                      0{i + 1}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#f8fafc]">{step.title}</h3>
                  <p className="text-sm text-[#d5e0f4] leading-relaxed">{step.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 3. SCENARIOS CATALOG */}
        <section className="py-14 md:py-20 reveal" id="scenarios">
          <div className="max-w-[1160px] mx-auto px-5 md:px-7">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-9">
              <div className="max-w-2xl">
                <p className="kicker-sticker text-sm sm:text-base mb-2">{t.scenariosKicker}</p>
                <h2 className="font-cartoon text-3xl sm:text-4xl text-[#ffffff] mb-2.5 [text-wrap:balance]">
                  {t.scenariosTitle}
                </h2>
                <p className="text-[#d5e0f4] text-base sm:text-lg">{t.scenariosLead}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAdmin('scenarios')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#122247]/90 border border-[#f4c86a]/30 hover:border-[#f4c86a] text-xs sm:text-sm font-bold text-[#ffd56b] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                {t.manageScenariosBtn}
              </button>
            </div>

            <div
              className={
                scenarios.length === 1
                  ? 'max-w-lg mx-auto'
                  : scenarios.length === 2
                  ? 'grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-5 md:gap-6 items-stretch'
                  : 'grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 items-stretch'
              }
              role="radiogroup"
              aria-label={t.scenariosTitle}
            >
              {scenarios.map((sc) => {
                const isSelected = sc.id === selectedScenario?.id;
                const price = usePlnPricing
                  ? effectivePlnBase
                  : sc.priceOverride > 0
                  ? sc.priceOverride
                  : settings.baseScenarioPrice;

                return (
                  <ScenarioFlipCard
                    key={sc.id}
                    scenario={sc}
                    lang={lang}
                    isSelected={isSelected}
                    price={price}
                    currency={activeCurrency}
                    onSelect={() => setSelectedScenarioId(sc.id)}
                    onOpenFullscreen={(scenarioItem, resolvedBlobUrl) =>
                      setPreviewModal({ scenario: scenarioItem, blobUrl: resolvedBlobUrl })
                    }
                    onOpenAdminVideoUpload={(scenarioId) => onOpenAdmin('scenarios', scenarioId)}
                    labels={{
                      selected: t.scenarioSelected,
                      select: t.scenarioSelect,
                      flipToVideo: t.flipToVideo,
                      flipToVideoReady: t.flipToVideoReady,
                      flipBack: t.flipBack,
                      fullscreen: t.flipFullscreen,
                      loadingVideo: t.flipLoadingVideo,
                      noVideoTitle: t.flipNoVideoTitle,
                      noVideoDesc: t.flipNoVideoDesc,
                      uploadVideoBtn: t.flipUploadVideoBtn,
                      watchPreview: t.watchPreview,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. HEROES SELECTION */}
        <section className="py-14 md:py-20 reveal" id="heroes">
          <div className="max-w-[1160px] mx-auto px-5 md:px-7">
            <div className="max-w-2xl mb-6">
              <p className="kicker-sticker text-sm sm:text-base mb-2">{t.heroesKicker}</p>
              <h2 className="font-cartoon text-3xl sm:text-4xl text-[#ffffff] mb-2.5 [text-wrap:balance]">
                {t.heroesTitle}
              </h2>
              <p className="text-[#d5e0f4] text-base sm:text-lg">{t.heroesLead}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-3.5 border-b border-[#f4c86a]/15 text-sm">
              <div className="text-[#d5e0f4] font-semibold tabular-nums">
                {t.heroesCounter(
                  effectiveHeroes.length,
                  settings.maxHeroes,
                  activeExtraHeroPrice,
                  activeCurrency,
                )}
              </div>
              <div className="text-sm font-bold text-[#f4c86a]" role="status" aria-live="polite">
                {heroLimitNotice}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {heroes.map((hero) => {
                const isSelected = selectedHeroIds.includes(hero.id);
                const name = lang === 'uk' ? hero.nameUk : hero.nameRu;
                const desc = lang === 'uk' ? hero.descUk : hero.descRu;

                return (
                  <label
                    key={hero.id}
                    onClick={(e) => {
                      e.preventDefault();
                      handleToggleHero(hero.id, e.currentTarget);
                    }}
                    className={`hero-card-interactive relative flex flex-col items-center text-center rounded-2xl p-4 pt-5 border cursor-pointer select-none ${
                      isSelected
                        ? 'bg-[#1c3466]/96 border-[#f4c86a] ring-1 ring-[#f4c86a] shadow-[0_10px_26px_rgba(244,200,106,0.16)]'
                        : 'bg-[#122247]/88 border-[#f4c86a]/16 hover:border-[#f4c86a]/45'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="sr-only"
                      aria-label={name}
                    />
                    <span
                      aria-hidden="true"
                      className={`absolute top-3 right-3 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                        isSelected
                          ? 'bg-[#228a5c] border-[#4ade80] text-white scale-105'
                          : 'bg-[#081126]/60 border-[#f4c86a]/45 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={3} />
                    </span>

                    <div className="w-[88px] h-[88px] mb-3 rounded-full overflow-hidden border border-[#f4c86a]/25 bg-[#09142c]/75 flex items-center justify-center shrink-0">
                      {hero.imageUrl ? (
                        <img
                          src={hero.imageUrl}
                          alt={name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HeroAvatarSvg svgKey={hero.svgKey} />
                      )}
                    </div>

                    <h3 className="font-display font-bold text-[0.98rem] leading-snug text-[#f8fafc] mb-1.5">
                      {name}
                    </h3>
                    <p className="text-xs sm:text-[0.84rem] text-[#d5e0f4] leading-snug">{desc}</p>
                  </label>
                );
              })}
            </div>

            {/* Custom Hero Input */}
            <div className="mt-6 rounded-2xl bg-[#122247]/88 border border-[#f4c86a]/16 p-5 sm:p-6 grid grid-cols-1 md:grid-cols-[1fr_1.3fr] gap-4 items-center">
              <div>
                <label htmlFor="custom-hero-input" className="font-display font-bold text-base text-[#f8fafc] block mb-1">
                  {t.customHeroLabel}
                </label>
                <p className="text-sm text-[#9eb2d4]">{t.customHeroHint}</p>
              </div>
              <input
                id="custom-hero-input"
                type="text"
                maxLength={80}
                value={customHeroName}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomHeroName(val);
                  if (val.trim() && selectedHeroIds.length >= settings.maxHeroes) {
                    setHeroLimitNotice(t.heroesLimitMsg(settings.maxHeroes));
                  } else {
                    setHeroLimitNotice('');
                  }
                }}
                placeholder={t.customHeroPlaceholder}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#09142c]/88 border border-[#f4c86a]/25 text-[#f8fafc] placeholder-[#9eb2d4]/60 focus:border-[#f4c86a] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 5, 6, 7. ORDER FORM + LIVE SUMMARY + THANK YOU */}
        <section className="py-14 md:py-20 reveal" id="order-section">
          <div className="max-w-[1160px] mx-auto px-5 md:px-7">
            {completedOrder ? (
              <div className="max-w-3xl mx-auto rounded-3xl bg-[#122247]/92 border-2 border-[#f4c86a] p-7 sm:p-10 text-center">
                <div className="w-18 h-18 mx-auto mb-5 rounded-full bg-[#228a5c]/25 border-2 border-[#4ade80] flex items-center justify-center text-[#4ade80]">
                  <Check className="w-9 h-9" strokeWidth={3} />
                </div>
                <h2 className="font-cartoon text-3xl sm:text-4xl text-[#ffd56b] mb-2.5">{t.thankTitle}</h2>
                <p className="text-[#d5e0f4] max-w-xl mx-auto mb-6">{t.thankSub}</p>

                <div className="text-left rounded-2xl bg-[#09142c]/75 border border-[#f4c86a]/16 p-5 sm:p-6 mb-6">
                  <dl className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-y-2.5 gap-x-4 text-sm">
                    <dt className="text-[#9eb2d4] font-bold">{t.thankOrderNo}</dt>
                    <dd className="font-bold text-[#f4c86a] tabular-nums">{completedOrder.orderNumber}</dd>

                    <dt className="text-[#9eb2d4] font-bold">{t.thankChild}</dt>
                    <dd className="font-bold">
                      {completedOrder.childName} ({completedOrder.childVocative}), {completedOrder.childAge}
                    </dd>

                    <dt className="text-[#9eb2d4] font-bold">{t.thankScenario}</dt>
                    <dd className="font-bold">{completedOrder.scenarioTitle}</dd>

                    <dt className="text-[#9eb2d4] font-bold">{t.thankHeroes}</dt>
                    <dd className="font-bold">{completedOrder.heroesNames.join(', ')}</dd>

                    <dt className="text-[#9eb2d4] font-bold">{t.thankTotal}</dt>
                    <dd className="font-bold text-[#f4c86a] tabular-nums">
                      {completedOrder.totalPrice} {completedOrder.currency}
                    </dd>

                    <dt className="text-[#9eb2d4] font-bold">{t.thankContact}</dt>
                    <dd className="font-bold">
                      {completedOrder.customerEmail} · {completedOrder.customerContact}
                    </dd>

                    <dt className="text-[#9eb2d4] font-bold">{t.thankPayment}</dt>
                    <dd className="font-semibold text-[#d5e0f4]">{activePaymentNote}</dd>
                  </dl>
                </div>

                {/* Country payment switcher on Thank-You screen */}
                <div className="mb-5 flex flex-col items-center gap-2.5">
                  <span className="text-xs font-bold text-[#9eb2d4]">{t.paymentCountryLabel}</span>
                  <div className="inline-flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentRegion('UA')}
                      aria-pressed={paymentRegion === 'UA'}
                      className={`min-h-[38px] px-4 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                        paymentRegion === 'UA'
                          ? 'bg-[#228a5c]/25 border-[#4ade80] text-white'
                          : 'bg-[#09142c]/70 border-[#f4c86a]/20 text-[#d5e0f4] hover:border-[#f4c86a]/50'
                      }`}
                    >
                      🇺🇦 {t.paymentCountryUa}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentRegion('PL')}
                      aria-pressed={paymentRegion === 'PL'}
                      className={`min-h-[38px] px-4 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                        paymentRegion === 'PL'
                          ? 'bg-[#228a5c]/25 border-[#4ade80] text-white'
                          : 'bg-[#09142c]/70 border-[#f4c86a]/20 text-[#d5e0f4] hover:border-[#f4c86a]/50'
                      }`}
                    >
                      🇵🇱 {t.paymentCountryPl}
                    </button>
                  </div>
                </div>

                {/* Prominent Payment Comment / Receipt Reminder */}
                <div
                  role="note"
                  className="mb-5 rounded-2xl bg-[#f4c86a]/15 border-2 border-[#f4c86a]/60 px-4 py-3.5 text-left flex items-start gap-3 shadow-[0_6px_22px_rgba(244,200,106,0.14)]"
                >
                  <Sparkles className="w-5 h-5 text-[#ffd56b] shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm text-[#fff6dc] leading-relaxed">
                    <strong className="text-[#ffd56b] font-extrabold">
                      {t.thankPaymentReminderTitle}
                    </strong>{' '}
                    {t.thankPaymentReminderText(completedOrder.orderNumber)}
                  </p>
                </div>

                {/* Unified Payment Box on Thank-You Screen (Card / Konvert QR / BLIK + Order Number Copy) */}
                {((paymentRegion === 'UA' && (hasUaCard || hasUaLink)) ||
                  (paymentRegion === 'PL' &&
                    (settings.blikPhonePl || settings.bankAccountPl || settings.paymentLinkPl))) && (
                  <div className="mb-6 rounded-2xl bg-[#0e2638]/80 border border-[#4ade80]/35 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#86efac]">
                      <CreditCard className="w-4 h-4 shrink-0" />
                      <span>{t.paymentRequisitesTitle}</span>
                    </div>
                    {renderPaymentDetails(completedOrder.orderNumber)}
                  </div>
                )}

                {/* Send Payment Receipt to Telegram Button */}
                {(() => {
                  const basePrefill = t.thankReceiptPrefill(
                    completedOrder.orderNumber,
                    completedOrder.childName,
                    completedOrder.totalPrice,
                    completedOrder.currency,
                  );
                  const prefillMsg = completedOrder.sentPhotosLater
                    ? `${basePrefill} ${
                        lang === 'ru'
                          ? 'Также прикрепляю фото ребёнка 📸'
                          : 'Також додаю фото дитини 📸'
                      }`
                    : basePrefill;
                  const receiptUrl = buildSafeTelegramUrl(
                    settings.telegramUrl,
                    settings.telegramHandle,
                    prefillMsg,
                  );
                  if (!receiptUrl) return null;
                  return (
                    <div className="mb-6 text-center space-y-2">
                      <a
                        href={receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[52px] px-6 py-3 rounded-xl bg-gradient-to-br from-[#29a9eb] to-[#1c88c4] hover:from-[#36b6f7] hover:to-[#2195d6] text-white font-display font-extrabold text-sm sm:text-base shadow-[0_6px_20px_rgba(28,136,196,0.35),0_3px_0_#13618f] active:translate-y-0.5 transition-all"
                      >
                        <Send className="w-4 h-4 shrink-0" />
                        <span>{t.thankSendReceiptBtn}</span>
                      </a>
                      <p className="text-xs text-[#9eb2d4] max-w-md mx-auto">
                        {t.thankSendReceiptHint}
                      </p>
                    </div>
                  );
                })()}

                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={resetForNewOrder}
                    className="min-h-[48px] px-6 py-3 rounded-xl border border-[#f4c86a]/45 bg-[#f4c86a]/10 text-[#f4c86a] font-bold hover:bg-[#f4c86a]/20"
                  >
                    {t.thankNewOrder}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="max-w-2xl mb-9">
                  <p className="kicker-sticker text-sm sm:text-base mb-2">{t.orderKicker}</p>
                  <h2 className="font-cartoon text-3xl sm:text-4xl text-[#ffffff] mb-2.5 [text-wrap:balance]">
                    {t.orderTitle}
                  </h2>
                  <p className="text-[#d5e0f4] text-base sm:text-lg">{t.orderLead}</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.85fr] gap-7 items-start">
                  {/* Form */}
                  <form
                    onSubmit={handleSubmitOrder}
                    noValidate
                    className="rounded-3xl bg-[#122247]/88 border border-[#f4c86a]/16 p-6 sm:p-8"
                  >
                    <h3 className="font-display font-bold text-lg text-[#f4c86a] pb-2.5 mb-5 border-b border-[#f4c86a]/15">
                      {t.formChildSection}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label htmlFor="child-name" className="block text-sm font-bold mb-1.5">
                          {t.labelChildName} <span className="text-[#ff8b94]">*</span>
                        </label>
                        <input
                          id="child-name"
                          type="text"
                          value={childName}
                          onChange={(e) => {
                            setChildName(e.target.value);
                            setErrors((p) => ({ ...p, childName: '' }));
                          }}
                          placeholder={t.phChildName}
                          className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#09142c]/88 border text-[#f8fafc] placeholder-[#9eb2d4]/60 focus:border-[#f4c86a] focus:outline-none ${
                            errors.childName ? 'border-[#ff8b94]' : 'border-[#f4c86a]/22'
                          }`}
                        />
                        {errors.childName && <p className="text-xs font-bold text-[#ff8b94] mt-1">{errors.childName}</p>}
                      </div>

                      <div>
                        <label htmlFor="child-vocative" className="block text-sm font-bold mb-1.5">
                          {t.labelVocative} <span className="text-[#ff8b94]">*</span>
                        </label>
                        <input
                          id="child-vocative"
                          type="text"
                          value={childVocative}
                          onChange={(e) => {
                            setChildVocative(e.target.value);
                            setErrors((p) => ({ ...p, childVocative: '' }));
                          }}
                          placeholder={t.phVocative}
                          className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#09142c]/88 border text-[#f8fafc] placeholder-[#9eb2d4]/60 focus:border-[#f4c86a] focus:outline-none ${
                            errors.childVocative ? 'border-[#ff8b94]' : 'border-[#f4c86a]/22'
                          }`}
                        />
                        <span className="block text-xs text-[#9eb2d4] mt-1">{t.hintVocative}</span>
                        {errors.childVocative && (
                          <p className="text-xs font-bold text-[#ff8b94] mt-1">{errors.childVocative}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label htmlFor="child-age" className="block text-sm font-bold mb-1.5">
                          {t.labelAge} <span className="text-[#ff8b94]">*</span>
                        </label>
                        <input
                          id="child-age"
                          type="number"
                          min={0}
                          max={12}
                          value={childAge}
                          onChange={(e) => {
                            setChildAge(e.target.value);
                            setErrors((p) => ({ ...p, childAge: '' }));
                          }}
                          placeholder={t.phAge}
                          className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#09142c]/88 border text-[#f8fafc] placeholder-[#9eb2d4]/60 tabular-nums focus:border-[#f4c86a] focus:outline-none ${
                            errors.childAge ? 'border-[#ff8b94]' : 'border-[#f4c86a]/22'
                          }`}
                        />
                        {errors.childAge && <p className="text-xs font-bold text-[#ff8b94] mt-1">{errors.childAge}</p>}
                      </div>

                      <div>
                        <label htmlFor="dream-gift" className="block text-sm font-bold mb-1.5">
                          {t.labelDream} <span className="text-xs font-semibold text-[#9eb2d4]">{t.optionalTag}</span>
                        </label>
                        <input
                          id="dream-gift"
                          type="text"
                          value={dreamGift}
                          onChange={(e) => setDreamGift(e.target.value)}
                          placeholder={t.phDream}
                          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#09142c]/88 border border-[#f4c86a]/22 text-[#f8fafc] placeholder-[#9eb2d4]/60 focus:border-[#f4c86a] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="mb-4">
                      <label htmlFor="good-deed" className="block text-sm font-bold mb-1.5">
                        {t.labelGoodDeed} <span className="text-[#ff8b94]">*</span>
                      </label>
                      <textarea
                        id="good-deed"
                        rows={3}
                        value={goodDeed}
                        onChange={(e) => {
                          setGoodDeed(e.target.value);
                          setErrors((p) => ({ ...p, goodDeed: '' }));
                        }}
                        placeholder={t.phGoodDeed}
                        className={`w-full px-4 py-3 rounded-xl bg-[#09142c]/88 border text-[#f8fafc] placeholder-[#9eb2d4]/60 focus:border-[#f4c86a] focus:outline-none resize-y ${
                          errors.goodDeed ? 'border-[#ff8b94]' : 'border-[#f4c86a]/22'
                        }`}
                      />
                      {errors.goodDeed && <p className="text-xs font-bold text-[#ff8b94] mt-1">{errors.goodDeed}</p>}
                    </div>

                    {/* Multi-photo upload (up to 5 photos) */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label htmlFor="child-photo" className="block text-sm font-bold">
                          {t.labelPhoto} <span className="text-[#ff8b94]">*</span>
                        </label>
                        {photos.length > 0 && (
                          <span className="text-xs font-extrabold text-[#f4c86a] tabular-nums">
                            {photos.length} / {MAX_ORDER_PHOTOS}
                          </span>
                        )}
                      </div>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setPhotoDragging(true);
                        }}
                        onDragLeave={() => setPhotoDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setPhotoDragging(false);
                          handlePhotoFiles(e.dataTransfer.files);
                        }}
                        className={`relative rounded-xl border border-dashed p-4 sm:p-5 text-center transition-colors ${
                          errors.childPhoto
                            ? 'border-[#ff8b94] bg-[#d93848]/10'
                            : photoDragging
                            ? 'border-[#f4c86a] bg-[#f4c86a]/10'
                            : 'border-[#f4c86a]/40 bg-[#09142c]/85 hover:border-[#f4c86a]'
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          id="child-photo"
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handlePhotoFiles(e.target.files)}
                          className={
                            photos.length > 0
                              ? 'hidden'
                              : 'absolute inset-0 opacity-0 w-full h-full cursor-pointer'
                          }
                        />

                        {photos.length > 0 ? (
                          <div className="space-y-3 text-left">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                              {photos.map((item, idx) => (
                                <div
                                  key={`${item.fileName}-${idx}`}
                                  className="relative group rounded-xl bg-[#122247]/90 border border-[#f4c86a]/30 p-2 flex flex-col gap-1.5"
                                >
                                  <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-[#081126]">
                                    <img
                                      src={item.dataUrl}
                                      alt={`${item.fileName}`}
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-[#081126]/80 text-[10px] font-extrabold text-[#ffd56b] tabular-nums">
                                      #{idx + 1}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemovePhoto(idx)}
                                      aria-label={`${t.uploadRemove} ${item.fileName}`}
                                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-[#081126]/85 hover:bg-[#d93848] text-white flex items-center justify-center border border-white/20 transition-colors"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-xs truncate text-[#f8fafc]">
                                      {item.fileName}
                                    </div>
                                    <div className="text-[11px] text-[#9eb2d4] tabular-nums">
                                      {item.sizeLabel}
                                    </div>
                                  </div>
                                </div>
                              ))}

                              {photos.length < MAX_ORDER_PHOTOS && (
                                <button
                                  type="button"
                                  disabled={photoProcessing}
                                  onClick={() => fileInputRef.current?.click()}
                                  className="rounded-xl border border-dashed border-[#f4c86a]/45 hover:border-[#f4c86a] bg-[#0b1836]/80 hover:bg-[#f4c86a]/10 p-3 flex flex-col items-center justify-center gap-2 text-center min-h-[128px] transition-colors disabled:opacity-60"
                                >
                                  <ImagePlus className="w-6 h-6 text-[#f4c86a]" />
                                  <span className="text-xs font-extrabold text-[#f4c86a]">
                                    {photoProcessing ? t.uploadProcessing : t.uploadAddMore}
                                  </span>
                                  <span className="text-[11px] text-[#9eb2d4] tabular-nums">
                                    {photos.length} / {MAX_ORDER_PHOTOS}
                                  </span>
                                </button>
                              )}
                            </div>
                            <p className="text-[11px] text-[#9eb2d4]">{t.uploadFormatHint}</p>
                          </div>
                        ) : (
                          <div className="pointer-events-none flex flex-col items-center gap-1.5 py-1">
                            <ImagePlus className="w-7 h-7 text-[#f4c86a]" />
                            <strong className="text-sm text-[#f4c86a]">
                              {photoProcessing ? t.uploadProcessing : t.uploadBtnText}
                            </strong>
                            <span className="text-xs text-[#9eb2d4]">{t.uploadFormatHint}</span>
                          </div>
                        )}
                      </div>

                      <label className="mt-2.5 flex items-start gap-2.5 cursor-pointer rounded-xl bg-[#09142c]/65 border border-[#f4c86a]/18 px-3.5 py-2.5 hover:border-[#f4c86a]/45 transition-colors">
                        <input
                          type="checkbox"
                          checked={sendPhotosLater}
                          onChange={(e) => {
                            setSendPhotosLater(e.target.checked);
                            if (e.target.checked) {
                              setErrors((p) => ({ ...p, childPhoto: '' }));
                            }
                          }}
                          className="mt-0.5 w-4 h-4 rounded accent-[#f4c86a] shrink-0"
                        />
                        <span className="text-xs text-[#d5e0f4] leading-relaxed">
                          <span className="font-bold text-white">{t.photoLaterLabel}</span>
                          {sendPhotosLater && (
                            <span className="block text-[#86efac] font-semibold mt-1">
                              {t.photoLaterNote}
                            </span>
                          )}
                        </span>
                      </label>

                      {errors.childPhoto && <p className="text-xs font-bold text-[#ff8b94] mt-1">{errors.childPhoto}</p>}
                    </div>

                    <div className="mb-6">
                      <label htmlFor="wishes" className="block text-sm font-bold mb-1.5">
                        {t.labelWishes} <span className="text-xs font-semibold text-[#9eb2d4]">{t.optionalTag}</span>
                      </label>
                      <textarea
                        id="wishes"
                        rows={2}
                        value={wishes}
                        onChange={(e) => setWishes(e.target.value)}
                        placeholder={t.phWishes}
                        className="w-full px-4 py-3 rounded-xl bg-[#09142c]/88 border border-[#f4c86a]/22 text-[#f8fafc] placeholder-[#9eb2d4]/60 focus:border-[#f4c86a] focus:outline-none resize-y"
                      />
                    </div>

                    <h3 className="font-display font-bold text-lg text-[#f4c86a] pb-2.5 mb-5 border-b border-[#f4c86a]/15">
                      {t.formCustomerSection}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                      <div>
                        <label htmlFor="customer-email" className="block text-sm font-bold mb-1.5">
                          {t.labelEmail} <span className="text-[#ff8b94]">*</span>
                        </label>
                        <input
                          id="customer-email"
                          type="email"
                          value={customerEmail}
                          onChange={(e) => {
                            setCustomerEmail(e.target.value);
                            setErrors((p) => ({ ...p, customerEmail: '' }));
                          }}
                          placeholder="name@example.com"
                          className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#09142c]/88 border text-[#f8fafc] placeholder-[#9eb2d4]/60 focus:border-[#f4c86a] focus:outline-none ${
                            errors.customerEmail ? 'border-[#ff8b94]' : 'border-[#f4c86a]/22'
                          }`}
                        />
                        {errors.customerEmail && (
                          <p className="text-xs font-bold text-[#ff8b94] mt-1">{errors.customerEmail}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="customer-contact" className="block text-sm font-bold mb-1.5">
                          {t.labelContact} <span className="text-[#ff8b94]">*</span>
                        </label>
                        <input
                          id="customer-contact"
                          type="text"
                          value={customerContact}
                          onChange={(e) => {
                            setCustomerContact(e.target.value);
                            setErrors((p) => ({ ...p, customerContact: '' }));
                          }}
                          placeholder={t.phContact}
                          className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#09142c]/88 border text-[#f8fafc] placeholder-[#9eb2d4]/60 focus:border-[#f4c86a] focus:outline-none ${
                            errors.customerContact ? 'border-[#ff8b94]' : 'border-[#f4c86a]/22'
                          }`}
                        />
                        {errors.customerContact && (
                          <p className="text-xs font-bold text-[#ff8b94] mt-1">{errors.customerContact}</p>
                        )}
                      </div>
                    </div>

                    {/* Consent */}
                    <div className="mb-5">
                      <div className="flex items-start gap-3 p-4 rounded-xl bg-[#09142c]/65 border border-[#f4c86a]/16">
                        <input
                          id="parent-consent"
                          type="checkbox"
                          checked={parentConsent}
                          onChange={(e) => {
                            setParentConsent(e.target.checked);
                            setErrors((p) => ({ ...p, parentConsent: '' }));
                          }}
                          className="w-5 h-5 mt-0.5 accent-[#228a5c] shrink-0 cursor-pointer"
                        />
                        <label htmlFor="parent-consent" className="text-sm text-[#d5e0f4] leading-relaxed cursor-pointer">
                          {t.consentTextBefore}
                          <button
                            type="button"
                            onClick={() => setPrivacyOpen(true)}
                            className="text-[#f4c86a] font-bold underline underline-offset-2 hover:text-[#ffe39e]"
                          >
                            {t.privacyLink}
                          </button>
                          .
                        </label>
                      </div>
                      {errors.parentConsent && (
                        <p className="text-xs font-bold text-[#ff8b94] mt-1">{errors.parentConsent}</p>
                      )}
                    </div>

                    {globalError && (
                      <div className="mb-4 p-3 rounded-xl bg-[#d93848]/18 border border-[#ff8b94]/45 text-sm font-bold text-[#ffd0d5]" role="alert">
                        {globalError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="toy-btn w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-gradient-to-br from-[#e64555] to-[#cc2a3a] text-white font-extrabold text-base sm:text-lg disabled:opacity-60"
                    >
                      {submitting ? t.submittingBtn : t.submitBtn}
                    </button>
                  </form>

                  {/* Live Order Summary */}
                  <aside className="rounded-3xl bg-[#122247]/90 border border-[#f4c86a]/18 p-6 sm:p-7 lg:sticky lg:top-20">
                    <h3 className="font-display font-bold text-xl mb-4">{t.summaryTitle}</h3>

                    <div className="flex justify-between gap-3 py-2.5 border-b border-[#f4c86a]/12 text-sm">
                      <span className="text-[#9eb2d4] font-semibold">{t.summaryScenarioLabel}</span>
                      <span className="font-bold text-right">
                        {selectedScenario ? (lang === 'uk' ? selectedScenario.titleUk : selectedScenario.titleRu) : '—'}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3 py-2.5 border-b border-[#f4c86a]/12 text-sm">
                      <span className="text-[#9eb2d4] font-semibold">{t.summaryDurationLabel}</span>
                      <span className="font-bold">
                        {selectedScenario
                          ? lang === 'uk'
                            ? selectedScenario.durationUk
                            : selectedScenario.durationRu
                          : '—'}
                      </span>
                    </div>

                    <div className="py-3 border-b border-[#f4c86a]/12 text-sm">
                      <div className="flex justify-between items-baseline mb-2">
                        <span className="text-[#9eb2d4] font-semibold">{t.summaryHeroesLabel}</span>
                        <span className="font-bold tabular-nums">
                          {effectiveHeroes.length} / {settings.maxHeroes}
                        </span>
                      </div>
                      {effectiveHeroes.length === 0 ? (
                        <p className="text-xs font-bold text-[#ff8b94]">{t.summaryNoHeroes}</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {effectiveHeroes.map((h, idx) => (
                            <li key={h.id} className="flex justify-between gap-2 text-[#d5e0f4]">
                              <span>{h.isCustom ? `${h.name} (${t.customHeroBadge})` : h.name}</span>
                              <span className="text-[#f4c86a] font-bold whitespace-nowrap tabular-nums">
                                {idx === 0
                                  ? t.summaryIncluded
                                  : `+${activeExtraHeroPrice} ${activeCurrency}`}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Promo code box when enabled in Admin Settings */}
                    {settings.promoCode && settings.promoDiscountPercent > 0 && (
                      <div className="py-3.5 border-b border-[#f4c86a]/12">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={promoInput}
                            onChange={(e) => {
                              setPromoInput(e.target.value);
                              setPromoError(false);
                            }}
                            placeholder={t.promoPlaceholder}
                            className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#09142c]/85 border border-[#f4c86a]/25 text-sm uppercase placeholder:normal-case focus:border-[#f4c86a] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleApplyPromo}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#f4c86a]/15 border border-[#f4c86a]/40 text-xs font-bold text-[#f4c86a] hover:bg-[#f4c86a]/25 whitespace-nowrap"
                          >
                            {t.promoApply}
                          </button>
                        </div>
                        {promoApplied && (
                          <p className="flex items-center gap-1.5 text-xs font-bold text-[#6ee7b7] mt-1.5">
                            <Tag className="w-3.5 h-3.5" />
                            {t.promoApplied(settings.promoDiscountPercent)}
                          </p>
                        )}
                        {promoError && (
                          <p className="text-xs font-bold text-[#ff8b94] mt-1.5">{t.promoInvalid}</p>
                        )}
                      </div>
                    )}

                    {pricing.discountAmount > 0 && (
                      <div className="flex justify-between items-baseline pt-3 text-sm text-[#6ee7b7] font-bold tabular-nums">
                        <span>{t.summaryDiscount}</span>
                        <span>
                          −{pricing.discountAmount} {activeCurrency}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between items-baseline mt-4 pt-4 border-t border-[#f4c86a]/40">
                      <span className="font-display font-bold text-base">{t.summaryTotalLabel}</span>
                      <span className="font-display font-bold text-2xl text-[#f4c86a] tabular-nums">
                        {pricing.total} {activeCurrency}
                      </span>
                    </div>

                    {/* Regional Payment Box: Ukraine (PrivatBank) vs Poland (mBank) */}
                    <div className="mt-5 p-4 rounded-xl bg-[#228a5c]/15 border border-[#4ade80]/30 text-sm text-[#d9f7e8] space-y-3">
                      <div>
                        <strong className="block text-[#86efac] mb-1">{t.paymentTitle}</strong>
                        <p className="text-xs text-[#bae6d0]">{t.paymentCountryLabel}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-2" role="group" aria-label={t.paymentCountryLabel}>
                        <button
                          type="button"
                          onClick={() => setPaymentRegion('UA')}
                          aria-pressed={paymentRegion === 'UA'}
                          className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-extrabold transition-colors text-center ${
                            paymentRegion === 'UA'
                              ? 'bg-[#228a5c] border-[#86efac] text-white shadow-sm'
                              : 'bg-[#09142c]/70 border-[#4ade80]/25 text-[#d9f7e8] hover:border-[#86efac]/60'
                          }`}
                        >
                          🇺🇦 {t.paymentCountryUa}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentRegion('PL')}
                          aria-pressed={paymentRegion === 'PL'}
                          className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-extrabold transition-colors text-center ${
                            paymentRegion === 'PL'
                              ? 'bg-[#228a5c] border-[#86efac] text-white shadow-sm'
                              : 'bg-[#09142c]/70 border-[#4ade80]/25 text-[#d9f7e8] hover:border-[#86efac]/60'
                          }`}
                        >
                          🇵🇱 {t.paymentCountryPl}
                        </button>
                      </div>

                      <p className="text-xs sm:text-sm leading-relaxed">{activePaymentNote}</p>

                      {renderPaymentDetails()}
                    </div>
                  </aside>
                </div>
              </>
            )}
          </div>
        </section>

        {/* 8. DELIVERY TERMS */}
        <section className="py-12 reveal" id="terms">
          <div className="max-w-[1160px] mx-auto px-5 md:px-7">
            <div className="rounded-3xl bg-[#122247]/88 border border-[#f4c86a]/16 p-6 sm:p-8 grid grid-cols-1 md:grid-cols-[auto_1fr_auto] gap-5 items-center">
              <div className="w-16 h-16 rounded-2xl bg-[#f4c86a]/14 flex items-center justify-center text-[#f4c86a]">
                <Clock className="w-8 h-8" />
              </div>
              <div>
                <h2 className="font-cartoon text-2xl sm:text-3xl text-[#ffffff] mb-1.5">{t.termsTitle}</h2>
                <p className="text-[#d5e0f4] text-sm sm:text-base max-w-2xl">{t.termsText}</p>
              </div>
              <div className="font-cartoon text-2xl sm:text-3xl text-[#ffd56b] whitespace-nowrap">
                {t.termsBadge}
              </div>
            </div>
          </div>
        </section>

        {/* 9. FAQ & CONTACTS */}
        <section className="py-14 md:py-20 reveal" id="faq">
          <div className="max-w-[1160px] mx-auto px-5 md:px-7">
            <div className="max-w-2xl mb-8">
              <p className="kicker-sticker text-sm sm:text-base mb-2">{t.faqKicker}</p>
              <h2 className="font-cartoon text-3xl sm:text-4xl text-[#ffffff]">{t.faqTitle}</h2>
            </div>

            <div className="space-y-3 max-w-3xl">
              {t.faq.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-2xl bg-[#122247]/88 border border-[#f4c86a]/16 overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      className="w-full min-h-[56px] px-5 py-4 text-left flex items-center justify-between gap-4 font-bold text-base text-[#f8fafc] hover:text-[#f4c86a] transition-colors"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-5 h-5 text-[#f4c86a] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-sm sm:text-base text-[#d5e0f4] leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#122247]/88 border border-[#f4c86a]/16 p-5">
                <div className="text-xs font-bold text-[#9eb2d4] mb-1">{t.contactEmailLabel}</div>
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="text-base font-extrabold text-[#f4c86a] break-all hover:underline"
                >
                  {settings.contactEmail}
                </a>
              </div>
              <div className="rounded-2xl bg-[#122247]/88 border border-[#f4c86a]/16 p-5">
                <div className="text-xs font-bold text-[#9eb2d4] mb-1">Telegram</div>
                <a
                  href={safeTelegramChatUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-base font-extrabold text-[#f4c86a] break-all hover:underline"
                >
                  {settings.telegramHandle}
                </a>
              </div>
              <div className="rounded-2xl bg-[#122247]/88 border border-[#f4c86a]/16 p-5">
                <div className="text-xs font-bold text-[#9eb2d4] mb-1">{t.contactHoursLabel}</div>
                <div className="text-base font-extrabold text-[#f8fafc]">{t.contactHoursVal}</div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer with discreet Admin/CRM link */}
      <footer className="relative z-[5] mt-8 border-t border-[#f4c86a]/15 bg-[#060d1e]/75 py-7">
        <div className="max-w-[1160px] mx-auto px-5 md:px-7 flex flex-wrap items-center justify-between gap-4 text-sm text-[#9eb2d4]">
          <div>
            © {new Date().getFullYear()} {t.brandName}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="text-[#f4c86a] font-semibold hover:underline"
            >
              {t.privacyLink}
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('orders')}
              className="inline-flex items-center gap-1.5 text-[#9eb2d4] hover:text-[#f4c86a] font-semibold transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              {t.adminLink}
            </button>
            <a href="#top" className="text-[#9eb2d4] hover:text-white font-semibold">
              {t.backToTop}
            </a>
          </div>
        </div>
      </footer>

      {/* Privacy Policy Modal */}
      {privacyOpen && (
        <div
          className="fixed inset-0 z-[100] bg-[#040a18]/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPrivacyOpen(false);
          }}
        >
          <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl bg-[#122349] border border-[#f4c86a]/40 p-6 sm:p-7 text-[#d5e0f4]">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display font-bold text-xl text-[#f8fafc]">{t.privacyModalTitle}</h3>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label="Close"
                className="w-10 h-10 rounded-xl bg-[#09142c]/70 border border-[#f4c86a]/20 flex items-center justify-center text-[#f8fafc] hover:text-[#f4c86a]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm mb-3">{t.privacyParagraphs[0]}</p>
            <ul className="list-disc pl-5 space-y-2 text-sm mb-4">
              {t.privacyBullets.map((b, i) => (
                <li key={i}>
                  <strong className="text-[#f8fafc]">{b.bold}</strong> {b.text}
                </li>
              ))}
            </ul>
            <p className="text-sm">{t.privacyParagraphs[1]}</p>
          </div>
        </div>
      )}

      {/* Scenario Fullscreen Video Preview Modal */}
      {previewModal && (
        <div
          className="fixed inset-0 z-[100] bg-[#040a18]/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewModal(null);
          }}
        >
          <div className="w-full max-w-2xl rounded-3xl bg-[#122349] border border-[#f4c86a]/40 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display font-bold text-lg text-[#f8fafc]">
                {lang === 'uk' ? previewModal.scenario.titleUk : previewModal.scenario.titleRu}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                aria-label="Close"
                className="w-10 h-10 rounded-xl bg-[#09142c]/70 border border-[#f4c86a]/20 flex items-center justify-center text-[#f8fafc] hover:text-[#f4c86a]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {(() => {
              const media = previewModal.blobUrl
                ? { type: 'video' as const, src: previewModal.blobUrl }
                : resolveExternalVideoUrl(previewModal.scenario.videoPreviewUrl);
              if (media.type === 'iframe') {
                return (
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
                    <iframe
                      src={media.src}
                      title="Video preview"
                      className="w-full h-full border-0"
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                );
              }
              if (media.type === 'video') {
                return (
                  <video
                    src={media.src}
                    controls
                    autoPlay
                    playsInline
                    className="w-full rounded-xl max-h-[68vh] bg-black"
                  />
                );
              }
              return (
                <div className="py-8 text-center">
                  <a
                    href={media.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#f4c86a] text-[#0b1530] font-bold"
                  >
                    <Play className="w-4 h-4" />
                    {t.watchPreview}
                  </a>
                </div>
              );
            })()}
          </div>
        </div>
      )}
      {/* Floating Telegram Chat Button */}
      {safeTelegramChatUrl && (
        <a
          href={safeTelegramChatUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t.floatingTgLabel}
          className="fixed bottom-5 right-5 z-40 group inline-flex items-center gap-2.5 min-h-[52px] px-4 sm:px-5 py-3 rounded-2xl bg-gradient-to-br from-[#29a9eb] to-[#1c88c4] hover:from-[#36b6f7] hover:to-[#2195d6] text-white font-display font-extrabold text-sm shadow-[0_10px_28px_rgba(28,136,196,0.45),0_4px_0_#13618f] active:translate-y-0.5 transition-all"
        >
          <Send className="w-5 h-5 shrink-0 -rotate-6 group-hover:translate-x-0.5 transition-transform" />
          <span className="hidden sm:inline whitespace-nowrap">{t.floatingTgLabel}</span>
        </a>
      )}
    </div>
  );
}
