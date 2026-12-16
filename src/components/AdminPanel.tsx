import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  Database,
  Download,
  ExternalLink,
  Film,
  ImagePlus,
  Link2,
  LogOut,
  Mail,
  MessageCircle,
  Music,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { DEFAULT_SCENARIOS, ORDER_STATUS_META } from '../data/defaults';
import { DEFAULT_SITE_MUSIC_URL } from './MagicEffects';
import {
  activateSribnaKazkaPreset,
  deleteHero,
  deleteOrderWithPhoto,
  deleteScenario,
  deleteScenarioVideoChunks,
  deleteSiteMusicChunks,
  fetchAdminCatalog,
  fetchOrderPhotos,
  fetchOrders,
  fetchScenarioVideoBlobUrl,
  fetchSiteMusicBlobUrl,
  isUploadedAudioUrl,
  isUploadedVideoUrl,
  parseUploadedAudioRef,
  parseUploadedVideoRef,
  saveHero,
  saveScenario,
  saveSiteSettings,
  seedDefaultCatalogToFirestore,
  updateOrderCrmFields,
  uploadScenarioVideoChunks,
  uploadSiteMusicChunks,
} from '../lib/catalogService';
import { ADMIN_BOOTSTRAP_EMAIL, auth, googleProvider } from '../lib/firebase';
import { compressImageFile, slugifyId } from '../lib/imageUtils';
import type {
  HeroItem,
  Lang,
  OrderPhotoRecord,
  OrderRecord,
  OrderStatus,
  ScenarioItem,
  SiteSettings,
} from '../types';
import { HeroAvatarSvg, ScenarioIconSvg } from './SvgArtwork';

export type AdminTab = 'orders' | 'heroes' | 'scenarios' | 'settings';

interface AdminPanelProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  user: User | null;
  authReady: boolean;
  initialTab?: AdminTab;
  initialScenarioId?: string | null;
  onBackToStore: () => void;
  onCatalogChanged: () => void;
}

const STATUS_KEYS: OrderStatus[] = [
  'new',
  'confirmed',
  'paid',
  'in_progress',
  'done',
  'cancelled',
];

const SVG_KEYS = [
  'snizhko',
  'pukhnastyk',
  'did-moroz-mykolay',
  'kotygoroshko',
  'ivasyk-telesyk',
  'lysycka-sestrychka',
  'kolobok',
  'rukavychka',
  'mavka',
  'lisovyk',
  'kit-murchyk',
  'pes-sirko',
  'koza',
];

const ICON_KEYS = [
  { key: 'envelope', labelUk: 'Конверт', labelRu: 'Конверт' },
  { key: 'gift', labelUk: 'Подарунок', labelRu: 'Подарок' },
  { key: 'music', labelUk: 'Концерт', labelRu: 'Концерт' },
  { key: 'star', labelUk: 'Зірка', labelRu: 'Звезда' },
];

function formatContactHref(contact: string): string | null {
  const trimmed = contact.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('@')) {
    return `https://t.me/${trimmed.slice(1)}`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (/^\+?[0-9\s\-()]{7,}$/.test(trimmed)) {
    return `tel:${trimmed.replace(/[\s\-()]/g, '')}`;
  }
  return `https://t.me/${trimmed}`;
}

export function AdminPanel({
  lang,
  onChangeLang,
  user,
  authReady,
  initialTab = 'orders',
  initialScenarioId = null,
  onBackToStore,
  onCatalogChanged,
}: AdminPanelProps) {
  const isRu = lang === 'ru';
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [authError, setAuthError] = useState('');
  const [authErrorCode, setAuthErrorCode] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [toast, setToast] = useState('');

  // Data state
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadError, setLoadError] = useState<{ isQuota: boolean; message: string } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [heroes, setHeroes] = useState<HeroItem[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [settingsForm, setSettingsForm] = useState<SiteSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [musicUploading, setMusicUploading] = useState(false);
  const [musicUploadProgress, setMusicUploadProgress] = useState(0);
  const [musicPreviewBlob, setMusicPreviewBlob] = useState('');
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [telegramTestResult, setTelegramTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const musicFileRef = useRef<HTMLInputElement | null>(null);

  // CRM Filters & selected order
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [orderPhotos, setOrderPhotos] = useState<OrderPhotoRecord[]>([]);
  const [lightboxPhoto, setLightboxPhoto] = useState<OrderPhotoRecord | null>(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [editStatus, setEditStatus] = useState<OrderStatus>('new');
  const [editNotes, setEditNotes] = useState('');
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [payLinkRegion, setPayLinkRegion] = useState<'UA' | 'PL'>('UA');
  const [payLinkAmount, setPayLinkAmount] = useState<string>('');

  // Hero Editor Modal
  const [editingHero, setEditingHero] = useState<HeroItem | null>(null);
  const [savingHero, setSavingHero] = useState(false);
  const [confirmDeleteHeroId, setConfirmDeleteHeroId] = useState<string | null>(null);
  const heroFileRef = useRef<HTMLInputElement | null>(null);

  // Scenario Editor Modal
  const [editingScenario, setEditingScenario] = useState<ScenarioItem | null>(null);
  const [savingScenario, setSavingScenario] = useState(false);
  const [uploadingVideoProgress, setUploadingVideoProgress] = useState<number | null>(null);
  const [scenarioVideoPreviewBlob, setScenarioVideoPreviewBlob] = useState<string>('');
  const [confirmDeleteScenarioId, setConfirmDeleteScenarioId] = useState<string | null>(null);
  const scenarioFileRef = useRef<HTMLInputElement | null>(null);
  const scenarioVideoFileRef = useRef<HTMLInputElement | null>(null);
  const handledInitialScenarioRef = useRef<string | null>(null);

  const isAdmin =
    Boolean(user) &&
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }, []);

  const loadAllAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [catalog, ordersList] = await Promise.all([fetchAdminCatalog(), fetchOrders()]);
      setSettingsForm(catalog.settings);
      setScenarios(catalog.scenarios);
      setHeroes(catalog.heroes);
      setOrders(ordersList);
      setHasLoadedOnce(true);
    } catch (err) {
      console.error(err);
      const raw = err instanceof Error ? err.message : String(err);
      const isQuota = /resource[-_]?exhausted|quota|429/i.test(raw);
      setLoadError({
        isQuota,
        message: isQuota
          ? isRu
            ? 'Ваши данные в безопасности и никуда не пропали! Просто сегодня исчерпан бесплатный дневной лимит чтений Firebase. Он автоматически обновится около 10:00 утра по Киеву (полночь по тихоокеанскому времени). Не нажимайте инициализацию — просто обновите страницу позже.'
            : 'Ваші дані в безпеці й нікуди не зникли! Просто сьогодні вичерпано безкоштовний денний ліміт читань Firebase. Він автоматично оновиться близько 10:00 ранку за Києвом. Не натискайте ініціалізацію — просто оновіть сторінку пізніше.'
          : isRu
          ? 'Не удалось загрузить данные из Firebase. Проверьте интернет и нажмите «Повторить».'
          : 'Не вдалося завантажити дані з Firebase. Перевірте інтернет і натисніть «Повторити».',
      });
      showToast(
        isQuota
          ? isRu
            ? 'Дневной лимит чтений Firebase временно исчерпан'
            : 'Денний ліміт читань Firebase тимчасово вичерпано'
          : isRu
          ? 'Ошибка загрузки данных Firebase'
          : 'Помилка завантаження даних Firebase',
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isRu, showToast]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAllAdminData();
    }
  }, [authReady, isAdmin, loadAllAdminData]);

  // Auto-open the requested scenario editor when arriving from a storefront flip-card
  useEffect(() => {
    if (!authReady || !isAdmin || loading || !initialScenarioId) return;
    if (handledInitialScenarioRef.current === initialScenarioId) return;
    handledInitialScenarioRef.current = initialScenarioId;
    const found =
      scenarios.find((s) => s.id === initialScenarioId) ||
      DEFAULT_SCENARIOS.find((s) => s.id === initialScenarioId);
    if (found) {
      setTab('scenarios');
      setEditingScenario({ ...found });
    }
  }, [authReady, isAdmin, loading, initialScenarioId, scenarios]);

  // Load inline video preview when editing a scenario with an uploaded video
  useEffect(() => {
    if (!editingScenario || !isUploadedVideoUrl(editingScenario.videoPreviewUrl)) {
      setScenarioVideoPreviewBlob('');
      return;
    }
    let cancelled = false;
    fetchScenarioVideoBlobUrl(editingScenario.id, editingScenario.videoPreviewUrl)
      .then((blobUrl) => {
        if (!cancelled) setScenarioVideoPreviewBlob(blobUrl);
      })
      .catch(() => {
        if (!cancelled) setScenarioVideoPreviewBlob('');
      });
    return () => {
      cancelled = true;
    };
  }, [editingScenario?.id, editingScenario?.videoPreviewUrl]);

  // Load inline audio preview in Settings when a custom song is uploaded
  useEffect(() => {
    const url = settingsForm?.musicUrl || '';
    if (!isUploadedAudioUrl(url)) {
      setMusicPreviewBlob('');
      return;
    }
    let cancelled = false;
    fetchSiteMusicBlobUrl(url)
      .then((blobUrl) => {
        if (!cancelled) setMusicPreviewBlob(blobUrl);
      })
      .catch(() => {
        if (!cancelled) setMusicPreviewBlob('');
      });
    return () => {
      cancelled = true;
    };
  }, [settingsForm?.musicUrl]);

  // Open order details & fetch all attached child photos lazily
  const openOrderModal = async (order: OrderRecord) => {
    setSelectedOrder(order);
    setEditStatus(order.status);
    setEditNotes(order.adminNotes || '');
    setEditVideoUrl(order.deliveryVideoUrl || '');
    setOrderPhotos([]);
    setLightboxPhoto(null);
    setConfirmDeleteOrderId(null);

    const detectedPl =
      /zł|pln|польщ|польш|mbank|blik/i.test(`${order.currency} ${order.wishes}`);
    setPayLinkRegion(detectedPl ? 'PL' : 'UA');
    setPayLinkAmount(String(order.totalPrice || ''));

    if (order.hasPhoto) {
      setLoadingPhoto(true);
      try {
        const loadedPhotos = await fetchOrderPhotos(order.id);
        setOrderPhotos(loadedPhotos);
      } catch {
        setOrderPhotos([]);
      } finally {
        setLoadingPhoto(false);
      }
    }
  };

  const getOrderDefaultRegion = (order: OrderRecord): 'UA' | 'PL' =>
    /zł|pln|польщ|польш|mbank|blik/i.test(`${order.currency} ${order.wishes}`) ? 'PL' : 'UA';

  const handleSwitchPayLinkRegion = (nextRegion: 'UA' | 'PL') => {
    setPayLinkRegion(nextRegion);
    if (!selectedOrder) return;
    const orderDefaultRegion = getOrderDefaultRegion(selectedOrder);
    if (nextRegion === orderDefaultRegion) {
      setPayLinkAmount(String(selectedOrder.totalPrice || ''));
    } else if (settingsForm) {
      setPayLinkAmount(
        String(
          nextRegion === 'PL'
            ? settingsForm.baseScenarioPricePln
            : settingsForm.baseScenarioPrice,
        ),
      );
    }
  };

  const getActivePayCurrency = (order: OrderRecord, region: 'UA' | 'PL'): string => {
    if (region === getOrderDefaultRegion(order) && order.currency) {
      return order.currency;
    }
    if (region === 'PL') {
      return 'zł';
    }
    return settingsForm?.currency || 'грн';
  };

  const buildOrderPaymentLink = (
    order: OrderRecord,
    region: 'UA' | 'PL',
    amountStr: string,
  ): string => {
    const cleanNum = Number(amountStr);
    const finalSum =
      Number.isFinite(cleanNum) && cleanNum > 0
        ? Math.round(cleanNum)
        : order.totalPrice;
    const cur = getActivePayCurrency(order, region);
    const params = new URLSearchParams({
      order: order.orderNumber,
      sum: String(finalSum),
      cur,
      region,
      child: order.childName,
      lang: order.language === 'ru' ? 'ru' : 'uk',
    });
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#pay?${params.toString()}`;
  };

  const buildOrderPaymentMessage = (
    order: OrderRecord,
    region: 'UA' | 'PL',
    amountStr: string,
  ): string => {
    const cleanNum = Number(amountStr);
    const finalSum =
      Number.isFinite(cleanNum) && cleanNum > 0
        ? Math.round(cleanNum)
        : order.totalPrice;
    const cur = getActivePayCurrency(order, region);
    const payUrl = buildOrderPaymentLink(order, region, amountStr);
    const msgRu = order.language === 'ru';

    const lines: string[] = [];
    if (msgRu) {
      lines.push(
        `Здравствуйте! 🎄 Ваше новогоднее видеопоздравление для ${order.childName} (заказ ${order.orderNumber}) готово к запуску в работу.`,
        `Сумма к оплате: ${finalSum} ${cur}.`,
        '',
      );
    } else {
      lines.push(
        `Вітаю! 🎄 Ваше новорічне відеопривітання для ${order.childName} (замовлення ${order.orderNumber}) готове до запуску в роботу.`,
        `Сума до сплати: ${finalSum} ${cur}.`,
        '',
      );
    }

    if (region === 'UA') {
      if (settingsForm?.privatCardUa?.trim()) {
        lines.push(
          msgRu
            ? `💳 Карта ПриватБанка: ${settingsForm.privatCardUa.trim()}`
            : `💳 Картка ПриватБанку: ${settingsForm.privatCardUa.trim()}`,
        );
      }
      if (settingsForm?.paymentLink?.trim()) {
        lines.push(
          msgRu
            ? `✉️ Конверт Приват24: ${settingsForm.paymentLink.trim()}`
            : `✉️ Конверт Приват24: ${settingsForm.paymentLink.trim()}`,
        );
      }
    } else {
      if (settingsForm?.blikPhonePl?.trim()) {
        lines.push(`📱 BLIK na telefon (mBank): ${settingsForm.blikPhonePl.trim()}`);
      }
      if (settingsForm?.bankAccountPl?.trim()) {
        lines.push(
          msgRu
            ? `🏦 Счёт mBank: ${settingsForm.bankAccountPl.trim()}`
            : `🏦 Рахунок mBank: ${settingsForm.bankAccountPl.trim()}`,
        );
      }
      if (settingsForm?.paymentLinkPl?.trim()) {
        lines.push(`🔗 mBank: ${settingsForm.paymentLinkPl.trim()}`);
      }
    }

    lines.push(
      '',
      msgRu
        ? `✨ Удобная страница оплаты с QR и кнопками копирования:\n${payUrl}`
        : `✨ Зручна сторінка оплати з QR та кнопками копіювання:\n${payUrl}`,
      '',
      msgRu
        ? `Пожалуйста, укажите в комментарии к переводу «Заказ ${order.orderNumber}» или отправьте сюда скриншот оплаты — и мы сразу начнём делать видео!`
        : `Будь ласка, вкажіть у коментарі до переказу «Замовлення ${order.orderNumber}» або надішліть сюди скриншот оплати — і ми одразу почнемо створювати відео!`,
    );

    return lines.join('\n');
  };

  const copyAdminText = async (text: string, toastMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(toastMsg);
  };

  const buildReadyVideoMessage = (order: OrderRecord, videoUrl: string): string => {
    const cleanUrl = videoUrl.trim();
    const msgRu = order.language === 'ru';
    if (msgRu) {
      return [
        `Здравствуйте! 🎄✨`,
        `Волшебное новогоднее видеопоздравление для ${order.childName} (заказ ${order.orderNumber}) уже готово!`,
        '',
        `🎬 Смотреть и скачать видео можно по ссылке:`,
        cleanUrl,
        '',
        `Желаем самых тёплых эмоций и счастливого Нового года! ❄️🎁`,
        `Будем очень рады вашему отзыву о реакции ребёнка 💛`,
      ].join('\n');
    }
    return [
      `Вітаю! 🎄✨`,
      `Чарівне новорічне відеопривітання для ${order.childName} (замовлення ${order.orderNumber}) вже готове!`,
      '',
      `🎬 Переглянути та завантажити відео можна за посиланням:`,
      cleanUrl,
      '',
      `Бажаємо найтепліших емоцій та щасливого Нового року! ❄️🎁`,
      `Будемо дуже раді вашому відгуку про реакцію дитини 💛`,
    ].join('\n');
  };

  const handleDownloadAllPhotos = () => {
    if (!selectedOrder || orderPhotos.length === 0) return;
    orderPhotos.forEach((photo, idx) => {
      setTimeout(() => {
        const link = document.createElement('a');
        link.href = photo.dataUrl;
        link.download = `${selectedOrder.orderNumber}-${idx + 1}-${photo.fileName}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }, idx * 180);
    });
  };

  const handleSaveOrder = async () => {
    if (!selectedOrder) return;
    setSavingOrder(true);
    try {
      await updateOrderCrmFields(selectedOrder.id, {
        status: editStatus,
        adminNotes: editNotes,
        deliveryVideoUrl: editVideoUrl,
      });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === selectedOrder.id
            ? { ...o, status: editStatus, adminNotes: editNotes, deliveryVideoUrl: editVideoUrl }
            : o,
        ),
      );
      setSelectedOrder((prev) =>
        prev
          ? { ...prev, status: editStatus, adminNotes: editNotes, deliveryVideoUrl: editVideoUrl }
          : null,
      );
      showToast(isRu ? 'Заказ обновлён' : 'Замовлення оновлено');
    } catch {
      showToast(isRu ? 'Не удалось обновить заказ' : 'Не вдалося оновити замовлення');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await deleteOrderWithPhoto(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setSelectedOrder(null);
      setConfirmDeleteOrderId(null);
      showToast(isRu ? 'Заказ удалён' : 'Замовлення видалено');
    } catch {
      showToast(isRu ? 'Ошибка удаления' : 'Помилка видалення');
    }
  };

  // Seed initial catalog into Firestore
  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      await seedDefaultCatalogToFirestore();
      await loadAllAdminData();
      onCatalogChanged();
      showToast(
        isRu
          ? 'Базовый каталог (3 сценария и 12 героев) сохранён в Firebase!'
          : 'Базовий каталог (3 сценарії та 12 героїв) збережено у Firebase!',
      );
    } catch {
      showToast(isRu ? 'Не удалось инициализировать каталог' : 'Не вдалося ініціалізувати каталог');
    } finally {
      setSeeding(false);
    }
  };

  // Hero CRUD
  const openNewHero = () => {
    setEditingHero({
      id: '',
      nameUk: '',
      nameRu: '',
      descUk: '',
      descRu: '',
      svgKey: 'snizhko',
      imageUrl: '',
      active: true,
      sortOrder: heroes.length + 1,
    });
  };

  const handleHeroImageUpload = async (file: File | undefined) => {
    if (!file || !editingHero) return;
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 420,
        maxChars: 220000,
        initialQuality: 0.84,
      });
      setEditingHero({ ...editingHero, imageUrl: compressed.dataUrl });
      showToast(isRu ? 'Картинка загружена и оптимизирована' : 'Картинку завантажено та оптимізовано');
    } catch {
      showToast(
        isRu
          ? 'Выберите JPG, PNG или WebP до 10 МБ'
          : 'Оберіть зображення JPG, PNG або WebP до 10 МБ',
      );
    }
  };

  const handleSaveHero = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHero || !editingHero.nameUk.trim() || !editingHero.descUk.trim()) {
      showToast(isRu ? 'Заполните имя и описание героя' : 'Заповніть ім’я та опис героя');
      return;
    }
    setSavingHero(true);
    try {
      const id = editingHero.id || slugifyId(editingHero.nameUk, 'hero');
      await saveHero({ ...editingHero, id });
      await loadAllAdminData();
      onCatalogChanged();
      setEditingHero(null);
      showToast(isRu ? 'Герой сохранён' : 'Героя збережено');
    } catch {
      showToast(isRu ? 'Ошибка сохранения героя' : 'Помилка збереження героя');
    } finally {
      setSavingHero(false);
    }
  };

  const handleDeleteHero = async (heroId: string) => {
    try {
      await deleteHero(heroId);
      setHeroes((prev) => prev.filter((h) => h.id !== heroId));
      setConfirmDeleteHeroId(null);
      onCatalogChanged();
      showToast(isRu ? 'Герой удалён' : 'Героя видалено');
    } catch {
      showToast(isRu ? 'Ошибка удаления героя' : 'Помилка видалення героя');
    }
  };

  // Scenario CRUD
  const openNewScenario = () => {
    setEditingScenario({
      id: '',
      titleUk: '',
      titleRu: '',
      descUk: '',
      descRu: '',
      durationUk: '~5 хвилин',
      durationRu: '~5 минут',
      priceOverride: 0,
      iconKey: 'star',
      imageUrl: '',
      videoPreviewUrl: '',
      active: true,
      sortOrder: scenarios.length + 1,
    });
  };

  const handleScenarioImageUpload = async (file: File | undefined) => {
    if (!file || !editingScenario) return;
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 640,
        maxChars: 220000,
        initialQuality: 0.82,
      });
      setEditingScenario({ ...editingScenario, imageUrl: compressed.dataUrl });
      showToast(isRu ? 'Обложка загружена' : 'Обкладинку завантажено');
    } catch {
      showToast(isRu ? 'Поддерживаются JPG, PNG или WebP' : 'Підтримуються JPG, PNG або WebP');
    }
  };

  const handleScenarioVideoUpload = async (file: File | undefined) => {
    if (!file || !editingScenario) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast(
        isRu
          ? 'Видео больше 10 МБ — сожмите его или вставьте ссылку на YouTube / Google Drive'
          : 'Відео більше 10 МБ — стисніть його або вставте посилання на YouTube / Google Drive',
      );
      return;
    }
    const targetId = editingScenario.id || slugifyId(editingScenario.titleUk || 'scenario', 'scenario');
    setUploadingVideoProgress(2);
    try {
      const refUrl = await uploadScenarioVideoChunks(targetId, file, (pct) => {
        setUploadingVideoProgress(pct);
      });
      const blobUrl = await fetchScenarioVideoBlobUrl(targetId, refUrl);
      setScenarioVideoPreviewBlob(blobUrl);
      setEditingScenario((prev) =>
        prev ? { ...prev, id: targetId, videoPreviewUrl: refUrl } : prev,
      );
      showToast(
        isRu
          ? 'Видео загружено! Нажмите «Сохранить», чтобы оно появилось на карточке.'
          : 'Відео завантажено! Натисніть «Зберегти», щоб воно з’явилося на картці.',
      );
    } catch (err) {
      console.error(err);
      showToast(
        isRu
          ? 'Не удалось загрузить видео. Проверьте формат (MP4/WebM/MOV до 10 МБ).'
          : 'Не вдалося завантажити відео. Перевірте формат (MP4/WebM/MOV до 10 МБ).',
      );
    } finally {
      setUploadingVideoProgress(null);
      if (scenarioVideoFileRef.current) scenarioVideoFileRef.current.value = '';
    }
  };

  const handleClearScenarioVideo = async () => {
    if (!editingScenario) return;
    if (editingScenario.id && isUploadedVideoUrl(editingScenario.videoPreviewUrl)) {
      await deleteScenarioVideoChunks(editingScenario.id);
    }
    setScenarioVideoPreviewBlob('');
    setEditingScenario({ ...editingScenario, videoPreviewUrl: '' });
  };

  const handleSaveScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingScenario || !editingScenario.titleUk.trim() || !editingScenario.descUk.trim()) {
      showToast(isRu ? 'Заполните название и описание сценария' : 'Заповніть назву та опис сценарію');
      return;
    }
    setSavingScenario(true);
    try {
      if (!settingsForm?.catalogSeeded && scenarios.length === 0) {
        await seedDefaultCatalogToFirestore();
      }
      const id = editingScenario.id || slugifyId(editingScenario.titleUk, 'scenario');
      await saveScenario({ ...editingScenario, id });
      await loadAllAdminData();
      onCatalogChanged();
      setEditingScenario(null);
      showToast(isRu ? 'Сценарий сохранён' : 'Сценарій збережено');
    } catch {
      showToast(isRu ? 'Ошибка сохранения сценария' : 'Помилка збереження сценарію');
    } finally {
      setSavingScenario(false);
    }
  };

  const handleDeleteScenario = async (scenarioId: string) => {
    try {
      await deleteScenario(scenarioId);
      setScenarios((prev) => prev.filter((s) => s.id !== scenarioId));
      setConfirmDeleteScenarioId(null);
      onCatalogChanged();
      showToast(isRu ? 'Сценарий удалён' : 'Сценарій видалено');
    } catch {
      showToast(isRu ? 'Ошибка удаления сценария' : 'Помилка видалення сценарію');
    }
  };

  const handleToggleScenarioActive = async (sc: ScenarioItem) => {
    const nextActive = !sc.active;
    try {
      await saveScenario({ ...sc, active: nextActive });
      setScenarios((prev) =>
        prev.map((item) => (item.id === sc.id ? { ...item, active: nextActive } : item)),
      );
      onCatalogChanged();
      showToast(
        nextActive
          ? isRu
            ? 'Сценарий показан на сайте'
            : 'Сценарій показано на сайті'
          : isRu
          ? 'Сценарий скрыт с сайта'
          : 'Сценарій приховано з сайту',
      );
    } catch {
      showToast(isRu ? 'Ошибка обновления сценария' : 'Помилка оновлення сценарію');
    }
  };

  const handleActivateSribnaKazka = async () => {
    setSeeding(true);
    try {
      await activateSribnaKazkaPreset(scenarios, heroes);
      await loadAllAdminData();
      onCatalogChanged();
      showToast(
        isRu
          ? 'Сценарий «Срібна казка» активен, остальные скрыты!'
          : 'Сценарій «Срібна казка» активний, інші приховано!',
      );
    } catch {
      showToast(isRu ? 'Не удалось обновить сценарии' : 'Не вдалося оновити сценарії');
    } finally {
      setSeeding(false);
    }
  };

  // Settings save
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      await saveSiteSettings(settingsForm);
      onCatalogChanged();
      showToast(isRu ? 'Настройки и цены сохранены!' : 'Налаштування та ціни збережено!');
    } catch {
      showToast(isRu ? 'Ошибка сохранения настроек' : 'Помилка збереження налаштувань');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSiteMusicFileUpload = async (file: File | undefined) => {
    if (!file || !settingsForm) return;
    setMusicUploading(true);
    setMusicUploadProgress(3);
    try {
      const refUrl = await uploadSiteMusicChunks(file, (pct) => setMusicUploadProgress(pct));
      const updatedSettings: SiteSettings = { ...settingsForm, musicUrl: refUrl };
      setSettingsForm(updatedSettings);
      await saveSiteSettings(updatedSettings);
      onCatalogChanged();
      showToast(
        isRu
          ? 'Ваша песня загружена и подключена на сайт!'
          : 'Вашу пісню завантажено та підключено на сайт!',
      );
    } catch (err) {
      const isTooLarge = err instanceof Error && err.message === 'AUDIO_TOO_LARGE';
      showToast(
        isTooLarge
          ? isRu
            ? 'Файл больше 10 МБ — сожмите песню в MP3 (до 10 МБ) и попробуйте снова'
            : 'Файл більший за 10 МБ — стисніть пісню у MP3 (до 10 МБ) і спробуйте ще раз'
          : isRu
          ? 'Не удалось загрузить аудиофайл'
          : 'Не вдалося завантажити аудіофайл',
      );
    } finally {
      setMusicUploading(false);
      setMusicUploadProgress(0);
      if (musicFileRef.current) musicFileRef.current.value = '';
    }
  };

  const handleRemoveSiteMusic = async () => {
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      await deleteSiteMusicChunks();
      const updatedSettings: SiteSettings = { ...settingsForm, musicUrl: '' };
      setSettingsForm(updatedSettings);
      setMusicPreviewBlob('');
      await saveSiteSettings(updatedSettings);
      onCatalogChanged();
      showToast(
        isRu
          ? 'Песня удалена — возвращена встроенная мелодия'
          : 'Пісню видалено — повернено вбудовану мелодію',
      );
    } catch {
      showToast(isRu ? 'Не удалось удалить песню' : 'Не вдалося видалити пісню');
    } finally {
      setSavingSettings(false);
    }
  };

  // Filtered Orders & CRM KPIs
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.childName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.customerContact.toLowerCase().includes(q) ||
        o.scenarioTitle.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, statusFilter]);

  const kpis = useMemo(() => {
    const totalCount = orders.length;
    const newCount = orders.filter((o) => o.status === 'new').length;
    const activeCount = orders.filter((o) => o.status === 'paid' || o.status === 'in_progress').length;
    const revenue = orders
      .filter((o) => o.status === 'paid' || o.status === 'in_progress' || o.status === 'done')
      .reduce((acc, o) => acc + (Number(o.totalPrice) || 0), 0);
    return { totalCount, newCount, activeCount, revenue };
  }, [orders]);

  const isInAppBrowser = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /(Telegram|FBAN|FBAV|Instagram|Viber|WhatsApp|Line|WebView|wv\))/i.test(
      navigator.userAgent || '',
    );
  }, []);

  const formatAuthError = useCallback(
    (err: unknown): { code: string; message: string } => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';

      if (code === 'auth/unauthorized-domain') {
        return {
          code,
          message: isRu
            ? `Домен «${host}» не авторизован в Firebase (проект srybnakazka). Проверьте точность написания домена (без https:// и слэша) в Firebase Console → Authentication → Settings → Authorized domains.`
            : `Домен «${host}» не авторизовано у Firebase (проєкт srybnakazka). Перевірте точність написання домену (без https:// і слеша) у Firebase Console → Authentication → Settings → Authorized domains.`,
        };
      }
      if (code === 'auth/popup-closed-by-user') {
        return {
          code,
          message: isRu
            ? 'Окно входа закрылось до завершения. Попробуйте ещё раз или нажмите «Войти без всплывающего окна» ниже.'
            : 'Вікно входу закрилося до завершення. Спробуйте ще раз або натисніть «Увійти без спливаючого вікна» нижче.',
        };
      }
      if (code === 'auth/popup-blocked') {
        return {
          code,
          message: isRu
            ? 'Браузер заблокировал всплывающее окно. Нажмите «Войти без всплывающего окна» ниже.'
            : 'Браузер заблокував спливаюче вікно. Натисніть «Увійти без спливаючого вікна» нижче.',
        };
      }
      if (code === 'auth/operation-not-allowed') {
        return {
          code,
          message: isRu
            ? 'Вход через Google выключен в Firebase Console → Authentication → Sign-in method.'
            : 'Вхід через Google вимкнено у Firebase Console → Authentication → Sign-in method.',
        };
      }
      if (code === 'auth/network-request-failed') {
        return {
          code,
          message: isRu
            ? 'Ошибка сети при обращении к Google. Проверьте интернет или отключите VPN/блокировщик.'
            : 'Помилка мережі при зверненні до Google. Перевірте інтернет або вимкніть VPN/блокувальник.',
        };
      }
      return {
        code,
        message:
          err instanceof Error
            ? err.message
            : isRu
            ? 'Не удалось войти через Google'
            : 'Не вдалося увійти через Google',
      };
    },
    [isRu],
  );

  // Catch result/error when returning from signInWithRedirect
  useEffect(() => {
    let active = true;
    getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const parsed = formatAuthError(err);
      setAuthErrorCode(parsed.code);
      setAuthError(parsed.message);
    });
    return () => {
      active = false;
    };
  }, [formatAuthError]);

  // Login Handlers (popup primary + redirect fallback for mobile/Safari)
  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthErrorCode('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const parsedRedirect = formatAuthError(redirectErr);
          setAuthErrorCode(parsedRedirect.code);
          setAuthError(parsedRedirect.message);
          return;
        }
      }
      const parsed = formatAuthError(err);
      setAuthErrorCode(parsed.code);
      setAuthError(parsed.message);
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleRedirectLogin = async () => {
    setAuthError('');
    setAuthErrorCode('');
    setSigningIn(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const parsed = formatAuthError(err);
      setAuthErrorCode(parsed.code);
      setAuthError(parsed.message);
      setSigningIn(false);
    }
  };

  // Auth Loading / Login Gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0b1326] text-[#f8fafc] flex items-center justify-center p-6">
        <p className="text-sm text-[#9eb2d4] font-semibold">
          {isRu ? 'Проверка доступа…' : 'Перевірка доступу…'}
        </p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
    const currentAdminUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}#admin` : '';

    return (
      <div className="min-h-screen bg-[#0b1326] text-[#f8fafc] flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-2xl bg-[#111d3a] border border-slate-700/70 p-7">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9eb2d4] hover:text-[#f4c86a] mb-5"
          >
            <ArrowLeft className="w-4 h-4" />
            {isRu ? 'Вернуться на сайт' : 'Повернутися на сайт'}
          </button>

          <h1 className="font-display font-bold text-2xl mb-2">
            {isRu ? 'Админ-панель и CRM' : 'Адмін-панель та CRM'}
          </h1>
          <p className="text-sm text-[#9eb2d4] mb-5 leading-relaxed">
            {isRu
              ? 'Войдите через Google-аккаунт владельца, чтобы управлять заказами, загружать картинки героев, добавлять сценарии и менять цены.'
              : 'Увійдіть через Google-акаунт власника, щоб керувати замовленнями, завантажувати картинки героїв, додавати сценарії та змінювати ціни.'}
          </p>

          {isInAppBrowser && (
            <div className="mb-4 p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/45 text-xs text-amber-100 leading-relaxed space-y-2">
              <p className="font-bold text-[#ffd56b]">
                {isRu
                  ? 'Вы открыли CRM внутри Telegram / мессенджера'
                  : 'Ви відкрили CRM всередині Telegram / месенджера'}
              </p>
              <p>
                {isRu
                  ? 'Google запрещает вход во встроенных браузерах. Нажмите «⋯» (или иконку компаса) и выберите «Открыть в Safari / Chrome», либо скопируйте ссылку:'
                  : 'Google забороняє вхід у вбудованих браузерах. Натисніть «⋯» (або іконку компаса) та оберіть «Відкрити в Safari / Chrome», або скопіюйте посилання:'}
              </p>
              <button
                type="button"
                onClick={() =>
                  copyAdminText(
                    currentAdminUrl,
                    isRu ? 'Ссылка на CRM скопирована' : 'Посилання на CRM скопійовано',
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-[#f4c86a] text-[#0b1530] font-extrabold text-xs inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                {isRu ? 'Скопировать ссылку на CRM' : 'Скопіювати посилання на CRM'}
              </button>
            </div>
          )}

          {user && !isAdmin && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 leading-relaxed">
              <p className="font-bold mb-1">
                {isRu ? 'Нет прав администратора' : 'Немає прав адміністратора'}
              </p>
              <p>
                {isRu ? 'Вы вошли как:' : 'Ви увійшли як:'} <strong>{user.email}</strong>.{' '}
                {isRu
                  ? `Для входа нужен аккаунт ${ADMIN_BOOTSTRAP_EMAIL}.`
                  : `Для входу потрібен акаунт ${ADMIN_BOOTSTRAP_EMAIL}.`}
              </p>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="mt-2.5 px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 font-bold text-white"
              >
                {isRu ? 'Выйти и выбрать другой аккаунт' : 'Вийти та обрати інший акаунт'}
              </button>
            </div>
          )}

          {toast && (
            <div className="mb-4 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 font-semibold">
              {toast}
            </div>
          )}

          {authError && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-100 space-y-2 leading-relaxed">
              <p>{authError}</p>
              {authErrorCode === 'auth/unauthorized-domain' && currentHost && (
                <button
                  type="button"
                  onClick={() =>
                    copyAdminText(
                      currentHost,
                      isRu ? `Домен ${currentHost} скопирован` : `Домен ${currentHost} скопійовано`,
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 text-white font-bold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {isRu ? `Скопировать домен: ${currentHost}` : `Скопіювати домен: ${currentHost}`}
                </button>
              )}
              {authErrorCode && (
                <p className="text-[11px] font-mono text-rose-300/80">
                  {authErrorCode} · {currentHost}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleLogin}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#f4c86a] hover:bg-[#e8b954] text-[#0b1530] font-extrabold text-sm transition-colors disabled:opacity-60"
            >
              {signingIn
                ? isRu
                  ? 'Открываем вход Google…'
                  : 'Відкриваємо вхід Google…'
                : isRu
                ? 'Войти через Google'
                : 'Увійти через Google'}
            </button>

            <button
              type="button"
              disabled={signingIn}
              onClick={handleGoogleRedirectLogin}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/60 text-slate-200 font-bold text-xs transition-colors disabled:opacity-60"
            >
              {isRu
                ? 'Не открывается окно? Войти напрямую (для телефона)'
                : 'Не відкривається вікно? Увійти напряму (для телефону)'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a1224] text-[#f8fafc] flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <aside className="lg:w-64 shrink-0 bg-[#0e1933] border-b lg:border-b-0 lg:border-r border-slate-800 p-4 lg:p-5 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-5">
            <span className="font-display font-bold text-base text-[#f4c86a] truncate">
              {isRu ? 'Лист · CRM' : 'Лист · CRM'}
            </span>
            <div className="inline-flex rounded-lg bg-[#081022] p-0.5 border border-slate-800">
              <button
                type="button"
                onClick={() => onChangeLang('uk')}
                className={`px-2 py-1 text-[11px] font-bold rounded-md ${
                  lang === 'uk' ? 'bg-[#f4c86a] text-[#0b1530]' : 'text-slate-400 hover:text-white'
                }`}
              >
                УКР
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('ru')}
                className={`px-2 py-1 text-[11px] font-bold rounded-md ${
                  lang === 'ru' ? 'bg-[#f4c86a] text-[#0b1530]' : 'text-slate-400 hover:text-white'
                }`}
              >
                РУС
              </button>
            </div>
          </div>

          <nav className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-2 text-sm font-bold transition-colors ${
                tab === 'orders'
                  ? 'bg-[#1a2c56] text-[#f4c86a]'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4" />
                {isRu ? 'Заказы (CRM)' : 'Замовлення (CRM)'}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-400">{orders.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('heroes')}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-2 text-sm font-bold transition-colors ${
                tab === 'heroes'
                  ? 'bg-[#1a2c56] text-[#f4c86a]'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Users className="w-4 h-4" />
                {isRu ? 'Герои и фото' : 'Герої та фото'}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-400">{heroes.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('scenarios')}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-2 text-sm font-bold transition-colors ${
                tab === 'scenarios'
                  ? 'bg-[#1a2c56] text-[#f4c86a]'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Film className="w-4 h-4" />
                {isRu ? 'Сценарии' : 'Сценарії'}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-400">{scenarios.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl flex items-center gap-2.5 text-sm font-bold transition-colors ${
                tab === 'settings'
                  ? 'bg-[#1a2c56] text-[#f4c86a]'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
              {isRu ? 'Цены и настройки' : 'Ціни та налаштування'}
            </button>
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-800 flex flex-wrap lg:flex-col gap-2">
          <div className="text-xs text-slate-400 truncate px-1">{user.email}</div>
          <button
            type="button"
            onClick={onBackToStore}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-200 hover:border-[#f4c86a] hover:text-[#f4c86a] inline-flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isRu ? 'Открыть сайт' : 'Відкрити сайт'}
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-rose-300 inline-flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isRu ? 'Выйти' : 'Вийти'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-5 lg:p-8 max-w-6xl">
        {/* Toast feedback */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-[120] px-4 py-3 rounded-xl bg-[#162d5e] border border-[#f4c86a]/60 text-sm font-bold text-[#f8fafc] shadow-xl flex items-center gap-2">
            <Check className="w-4 h-4 text-[#4ade80]" />
            {toast}
          </div>
        )}

        {/* Reassuring error banner when Firestore quota or network error prevents loading */}
        {!loading && loadError && (
          <div className="mb-6 rounded-2xl bg-amber-500/12 border border-amber-400/45 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 max-w-2xl">
              <Database className="w-6 h-6 text-[#ffd56b] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display font-bold text-base text-[#ffd56b]">
                  {loadError.isQuota
                    ? isRu
                      ? 'Временный дневной лимит Firebase (данные целы!)'
                      : 'Тимчасовий денний ліміт Firebase (дані цілі!)'
                    : isRu
                    ? 'Ошибка загрузки данных'
                    : 'Помилка завантаження даних'}
                </h2>
                <p className="text-xs sm:text-sm text-amber-100/90 mt-1 leading-relaxed">
                  {loadError.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadAllAdminData}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              {isRu ? 'Повторить загрузку' : 'Повторити завантаження'}
            </button>
          </div>
        )}

        {/* One-Click Seed Banner ONLY if Firestore load truly succeeded and catalog is empty */}
        {!loading && !loadError && hasLoadedOnce && scenarios.length === 0 && heroes.length === 0 && (
          <div className="mb-6 rounded-2xl bg-[#14254d] border border-[#f4c86a]/40 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <Database className="w-6 h-6 text-[#f4c86a] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display font-bold text-base text-[#f8fafc]">
                  {isRu ? 'База каталога пока пуста' : 'База каталогу ще порожня'}
                </h2>
                <p className="text-xs sm:text-sm text-[#d5e0f4] mt-0.5">
                  {isRu
                    ? 'Нажмите кнопку, чтобы загрузить в Firebase 3 базовых сценария, 12 героев и цены — после этого вы сможете менять их и загружать свои картинки.'
                    : 'Натисніть кнопку, щоб завантажити у Firebase 3 базові сценарії, 12 героїв і ціни — після цього ви зможете редагувати їх та додавати свої ілюстрації.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedCatalog}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-sm whitespace-nowrap disabled:opacity-60"
            >
              {seeding
                ? isRu
                  ? 'Загружаем…'
                  : 'Завантажуємо…'
                : isRu
                ? 'Загрузить базовый каталог в Firebase'
                : 'Ініціалізувати каталог у Firebase'}
            </button>
          </div>
        )}

        {/* ==================== TAB 1: ORDERS CRM ==================== */}
        {tab === 'orders' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div>
                <h1 className="font-display font-bold text-2xl">
                  {isRu ? 'Заказы (CRM)' : 'Замовлення (CRM)'}
                </h1>
                <p className="text-sm text-slate-400">
                  {isRu
                    ? 'Все заявки с сайта, фото детей, статусы оплаты и быстрая связь с родителями.'
                    : 'Усі заявки з сайту, фото дітей, статуси оплати та швидкий зв’язок із батьками.'}
                </p>
              </div>
              <button
                type="button"
                onClick={loadAllAdminData}
                disabled={loading}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 bg-[#101c38] hover:border-[#f4c86a] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                {isRu ? 'Обновить' : 'Оновити'}
              </button>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
              <div className="rounded-xl bg-[#101c38] border border-slate-800 p-4">
                <div className="text-xs font-semibold text-slate-400 mb-1">
                  {isRu ? 'Всего заявок' : 'Усього заявок'}
                </div>
                <div className="text-2xl font-extrabold tabular-nums">{kpis.totalCount}</div>
              </div>
              <div className="rounded-xl bg-[#101c38] border border-slate-800 p-4">
                <div className="text-xs font-semibold text-slate-400 mb-1">
                  {isRu ? 'Новые (ждут ответа)' : 'Нові (чекають відповіді)'}
                </div>
                <div className="text-2xl font-extrabold text-amber-300 tabular-nums">{kpis.newCount}</div>
              </div>
              <div className="rounded-xl bg-[#101c38] border border-slate-800 p-4">
                <div className="text-xs font-semibold text-slate-400 mb-1">
                  {isRu ? 'Оплачено / В работе' : 'Оплачено / У роботі'}
                </div>
                <div className="text-2xl font-extrabold text-sky-300 tabular-nums">{kpis.activeCount}</div>
              </div>
              <div className="rounded-xl bg-[#101c38] border border-slate-800 p-4">
                <div className="text-xs font-semibold text-slate-400 mb-1">
                  {isRu ? 'Оплаченная выручка' : 'Оплачена виручка'}
                </div>
                <div className="text-2xl font-extrabold text-emerald-300 tabular-nums">
                  {kpis.revenue} {settingsForm?.currency || 'грн'}
                </div>
              </div>
            </div>

            {/* Search & Status Filters */}
            <div className="flex flex-col md:flex-row gap-3 mb-5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isRu
                      ? 'Поиск по номеру, имени ребёнка, email или Telegram…'
                      : 'Пошук за номером, ім’ям дитини, email або Telegram…'
                  }
                  className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-[#101c38] border border-slate-700 text-sm text-white placeholder-slate-400 focus:border-[#f4c86a] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#101c38] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                    statusFilter === 'all' ? 'bg-[#1e3466] text-[#f4c86a]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isRu ? 'Все' : 'Усі'}
                </button>
                {STATUS_KEYS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                      statusFilter === st ? 'bg-[#1e3466] text-[#f4c86a]' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isRu ? ORDER_STATUS_META[st].ru : ORDER_STATUS_META[st].uk}
                  </button>
                ))}
              </div>
            </div>

            {/* Orders Table */}
            <div className="rounded-2xl bg-[#101c38] border border-slate-800 overflow-hidden">
              {filteredOrders.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  {orders.length === 0
                    ? isRu
                      ? 'Заказов пока нет. Как только родитель оформит заявку на сайте, она сразу появится здесь.'
                      : 'Замовлень ще немає. Щойно батьки оформлять заявку на сайті, вона миттєво з’явиться тут.'
                    : isRu
                    ? 'Ничего не найдено по вашему фильтру.'
                    : 'Нічого не знайдено за вашим фільтром.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs text-slate-400">
                        <th className="py-3 px-4 font-bold">{isRu ? 'Номер' : 'Номер'}</th>
                        <th className="py-3 px-4 font-bold">{isRu ? 'Ребёнок' : 'Дитина'}</th>
                        <th className="py-3 px-4 font-bold">{isRu ? 'Сценарий и герои' : 'Сценарій і герої'}</th>
                        <th className="py-3 px-4 font-bold">{isRu ? 'Контакт' : 'Контакт'}</th>
                        <th className="py-3 px-4 font-bold text-right">{isRu ? 'Сумма' : 'Сума'}</th>
                        <th className="py-3 px-4 font-bold">{isRu ? 'Статус' : 'Статус'}</th>
                        <th className="py-3 px-4 font-bold text-right">{isRu ? 'Детали' : 'Деталі'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => {
                        const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.new;
                        return (
                          <tr
                            key={order.id}
                            onClick={() => openOrderModal(order)}
                            className="border-b border-slate-800/70 last:border-b-0 hover:bg-[#17284f]/70 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-xs font-bold text-[#f4c86a] whitespace-nowrap">
                              {order.orderNumber}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-white">{order.childName}</div>
                              <div className="text-xs text-slate-400">
                                {order.childVocative} · {order.childAge}
                              </div>
                            </td>
                            <td className="py-3 px-4 max-w-[240px]">
                              <div className="font-semibold truncate">{order.scenarioTitle}</div>
                              <div className="text-xs text-slate-400 truncate">
                                {order.heroesNames.join(', ')}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-xs font-semibold text-slate-200">{order.customerContact}</div>
                              <div className="text-xs text-slate-400 truncate max-w-[170px]">{order.customerEmail}</div>
                            </td>
                            <td className="py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap">
                              {order.totalPrice} {order.currency}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className={`inline-block px-2.5 py-1 rounded-md border text-xs font-bold ${meta.colorClass}`}>
                                {isRu ? meta.ru : meta.uk}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openOrderModal(order);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#1c3264] hover:bg-[#25407e] text-xs font-bold text-[#f4c86a]"
                              >
                                {isRu ? 'Открыть' : 'Відкрити'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: HEROES CMS ==================== */}
        {tab === 'heroes' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div>
                <h1 className="font-display font-bold text-2xl">
                  {isRu ? 'Герои и иллюстрации' : 'Герої та ілюстрації'}
                </h1>
                <p className="text-sm text-slate-400">
                  {isRu
                    ? 'Загружайте свои красивые картинки для героев, редактируйте описания или добавляйте новых персонажей.'
                    : 'Завантажуйте власні ілюстрації для героїв, редагуйте описи або додавайте нових персонажів.'}
                </p>
              </div>
              <button
                type="button"
                onClick={openNewHero}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {isRu ? 'Добавить героя' : 'Додати героя'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {heroes.map((hero) => (
                <div
                  key={hero.id}
                  className={`rounded-2xl bg-[#101c38] border p-4 flex flex-col gap-3 ${
                    hero.active ? 'border-slate-800' : 'border-slate-800 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-16 rounded-full overflow-hidden border border-[#f4c86a]/30 bg-[#09142c] flex items-center justify-center shrink-0">
                      {hero.imageUrl ? (
                        <img
                          src={hero.imageUrl}
                          alt={hero.nameUk}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HeroAvatarSvg svgKey={hero.svgKey} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-base truncate">
                        {isRu ? hero.nameRu : hero.nameUk}
                      </div>
                      <div className="text-xs text-slate-400 line-clamp-2">
                        {isRu ? hero.descRu : hero.descUk}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {hero.imageUrl
                          ? isRu
                            ? 'Своя иллюстрация'
                            : 'Власна ілюстрація'
                          : 'SVG'}
                        {' · '}
                        {hero.active
                          ? isRu
                            ? 'Показан на сайте'
                            : 'Показано на сайті'
                          : isRu
                          ? 'Скрыт'
                          : 'Приховано'}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingHero({ ...hero })}
                      className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1a2c56] hover:bg-[#233a6e] text-xs font-bold text-[#f4c86a] inline-flex items-center justify-center gap-1.5"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      {isRu ? 'Изменить / Фото' : 'Редагувати / Фото'}
                    </button>

                    {confirmDeleteHeroId === hero.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteHero(hero.id)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                        >
                          {isRu ? 'Да' : 'Так'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteHeroId(null)}
                          className="min-h-[36px] px-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteHeroId(hero.id)}
                        aria-label="Delete hero"
                        className="min-h-[36px] px-2.5 rounded-lg border border-slate-700 text-slate-400 hover:text-rose-300 hover:border-rose-400/50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: SCENARIOS CMS ==================== */}
        {tab === 'scenarios' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div>
                <h1 className="font-display font-bold text-2xl">
                  {isRu ? 'Сценарии поздравлений' : 'Сценарії привітань'}
                </h1>
                <p className="text-sm text-slate-400">
                  {isRu
                    ? 'Добавляйте новые сценарии, задавайте индивидуальную цену, обложку и ссылку на пример видео.'
                    : 'Додавайте нові сценарії, задавайте індивідуальну ціну, обкладинку та посилання на приклад відео.'}
                </p>
              </div>
              <button
                type="button"
                onClick={openNewScenario}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {isRu ? 'Добавить сценарий' : 'Додати сценарій'}
              </button>
            </div>

            {/* One-click Sribna Kazka activation banner if Firebase was seeded earlier without it */}
            {scenarios.length > 0 && !scenarios.some((s) => s.id === 'sribna-kazka') && (
              <div className="mb-5 rounded-2xl bg-[#14254d] border border-[#f4c86a]/40 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-[#d5e0f4]">
                  <strong className="text-[#ffd56b] block mb-0.5">
                    {isRu
                      ? 'Оставить на сайте только «Срібну казку»?'
                      : 'Залишити на сайті лише «Срібну казку»?'}
                  </strong>
                  {isRu
                    ? 'Добавит сценарий «Срібна казка» (Снеговик, Коза и Дед Мороз) и скроет остальные, сохранив их в админке.'
                    : 'Додасть сценарій «Срібна казка» (Сніговик, Коза та Дід Мороз) і приховає інші, зберігши їх в адмінці.'}
                </div>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleActivateSribnaKazka}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-xs whitespace-nowrap disabled:opacity-60"
                >
                  {isRu ? 'Включить только «Срібну казку»' : 'Увімкнути лише «Срібну казку»'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scenarios.map((sc) => {
                const effectivePrice =
                  sc.priceOverride > 0 ? sc.priceOverride : settingsForm?.baseScenarioPrice || 500;
                return (
                  <div
                    key={sc.id}
                    className={`rounded-2xl bg-[#101c38] border p-5 flex flex-col gap-3 ${
                      sc.active ? 'border-slate-800' : 'border-slate-800 opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      {sc.imageUrl ? (
                        <img
                          src={sc.imageUrl}
                          alt={sc.titleUk}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-xl object-cover border border-[#f4c86a]/25 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-[#09142c] border border-[#f4c86a]/20 flex items-center justify-center shrink-0">
                          <ScenarioIconSvg iconKey={sc.iconKey} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-display font-bold text-lg">
                          {isRu ? sc.titleRu : sc.titleUk}
                        </div>
                        <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                          {isRu ? sc.descRu : sc.descUk}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-2 border-t border-slate-800">
                      <span className="tabular-nums font-bold text-[#f4c86a]">
                        {effectivePrice} {settingsForm?.currency || 'грн'}
                        {sc.priceOverride > 0
                          ? isRu
                            ? ' (своя цена)'
                            : ' (власна ціна)'
                          : isRu
                          ? ' (базовая)'
                          : ' (базова)'}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold ${
                            sc.videoPreviewUrl
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          <Video className="w-3 h-3" />
                          {sc.videoPreviewUrl
                            ? isUploadedVideoUrl(sc.videoPreviewUrl)
                              ? isRu
                                ? 'Видео загружено'
                                : 'Відео завантажено'
                              : isRu
                              ? 'Видео по ссылке'
                              : 'Відео за посиланням'
                            : isRu
                            ? 'Без видео'
                            : 'Без відео'}
                        </span>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-bold text-slate-200">
                          <input
                            type="checkbox"
                            checked={sc.active}
                            onChange={() => handleToggleScenarioActive(sc)}
                            className="w-4 h-4 accent-[#228a5c] cursor-pointer"
                          />
                          <span>
                            {sc.active
                              ? isRu
                                ? 'На сайте'
                                : 'На сайті'
                              : isRu
                              ? 'Скрыт'
                              : 'Прихований'}
                          </span>
                        </label>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingScenario({ ...sc })}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1a2c56] hover:bg-[#233a6e] text-xs font-bold text-[#f4c86a] inline-flex items-center justify-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {isRu ? 'Редактировать / Видео' : 'Редагувати / Відео'}
                      </button>

                      {confirmDeleteScenarioId === sc.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteScenario(sc.id)}
                            className="min-h-[38px] px-3 rounded-lg bg-rose-600 text-white text-xs font-bold"
                          >
                            {isRu ? 'Удалить' : 'Видалити'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteScenarioId(null)}
                            className="min-h-[38px] px-2 rounded-lg bg-slate-800 text-slate-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteScenarioId(sc.id)}
                          aria-label="Delete scenario"
                          className="min-h-[38px] px-3 rounded-lg border border-slate-700 text-slate-400 hover:text-rose-300 hover:border-rose-400/50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: SETTINGS & PRICING ==================== */}
        {tab === 'settings' && settingsForm && (
          <form onSubmit={handleSaveSettings} className="max-w-3xl space-y-6">
            <div>
              <h1 className="font-display font-bold text-2xl">
                {isRu ? 'Цены, оплата и контакты' : 'Ціни, оплата та контакти'}
              </h1>
              <p className="text-sm text-slate-400">
                {isRu
                  ? 'Все изменения сразу обновляются на сайте для клиентов.'
                  : 'Усі зміни миттєво оновлюються на сайті для клієнтів.'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#101c38] border border-slate-800 p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-[#f4c86a]">
                {isRu ? 'Цены и промокод' : 'Ціни та промокод'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Базовая цена сценария (вкл. 1 героя)' : 'Базова ціна сценарію (вкл. 1 героя)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={settingsForm.baseScenarioPrice}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, baseScenarioPrice: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 tabular-nums focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Доплата за доп. героя' : 'Доплата за додаткового героя'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={settingsForm.extraHeroPrice}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, extraHeroPrice: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 tabular-nums focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Максимум героев в видео' : 'Максимум героїв у відео'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={settingsForm.maxHeroes}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, maxHeroes: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 tabular-nums focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Валюта' : 'Валюта'}
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={settingsForm.currency}
                    onChange={(e) => setSettingsForm({ ...settingsForm, currency: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Промокод (оставьте пустым, чтобы скрыть)' : 'Промокод (залиште порожнім, щоб сховати)'}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="NEWYEAR15"
                    value={settingsForm.promoCode}
                    onChange={(e) => setSettingsForm({ ...settingsForm, promoCode: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 uppercase focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Скидка по промокоду (%)' : 'Знижка за промокодом (%)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={settingsForm.promoDiscountPercent}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        promoDiscountPercent: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 tabular-nums focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Regional Payments: Ukraine (PrivatBank) & Poland (mBank) */}
            <div className="rounded-2xl bg-[#101c38] border border-slate-800 p-6 space-y-5">
              <div>
                <h2 className="font-display font-bold text-base text-[#f4c86a]">
                  {isRu
                    ? 'Оплата по странам: Украина (ПриватБанк) и Польша (mBank)'
                    : 'Оплата за країнами: Україна (ПриватБанк) та Польща (mBank)'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isRu
                    ? 'Сайт автоматически определяет страну по браузеру и позволяет клиенту переключиться вручную между ПриватБанком (Украина) и mBank (Польша).'
                    : 'Сайт автоматично визначає країну за браузером і дозволяє клієнту перемикатися вручну між ПриватБанком (Україна) та mBank (Польща).'}
                </p>
              </div>

              {/* Ukraine — PrivatBank */}
              <div className="p-4 rounded-xl bg-[#091229] border border-slate-800 space-y-3">
                <div className="text-sm font-extrabold text-white">
                  🇺🇦 {isRu ? 'Украина — ПриватБанк' : 'Україна — ПриватБанк'}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu
                      ? 'Номер карты ПриватБанка (показывается клиенту с кнопкой «Скопировать» после заказа)'
                      : 'Номер картки ПриватБанку (показується клієнту з кнопкою «Скопіювати» після замовлення)'}
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    placeholder="4149 4991 0000 0000"
                    value={settingsForm.privatCardUa}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, privatCardUa: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm font-mono focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu
                      ? 'Ссылка на оплату ПриватБанк — «Конверт» / Privat24 (необязательно)'
                      : 'Посилання на оплату ПриватБанк — «Конверт» / Privat24 (необов’язково)'}
                  </label>
                  <input
                    type="url"
                    placeholder="https://next.privat24.ua/... или https://www.liqpay.ua/..."
                    value={settingsForm.paymentLink}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, paymentLink: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu
                      ? 'Комментарий по оплате для Украины (необязательно)'
                      : 'Коментар щодо оплати для України (необов’язково)'}
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    placeholder={
                      isRu
                        ? 'Например: Оплата на карту ПриватБанка, в комментарии укажите номер заказа'
                        : 'Наприклад: Оплата на картку ПриватБанку, у коментарі вкажіть номер замовлення'
                    }
                    value={settingsForm.paymentNoteUa}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, paymentNoteUa: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
              </div>

              {/* Poland — mBank / BLIK */}
              <div className="p-4 rounded-xl bg-[#091229] border border-slate-800 space-y-3">
                <div className="text-sm font-extrabold text-white">
                  🇵🇱 {isRu ? 'Польша — mBank / BLIK na telefon' : 'Польща — mBank / BLIK na telefon'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isRu
                        ? 'Польский номер для BLIK na telefon'
                        : 'Польський номер для BLIK na telefon'}
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="+48 451 641 095"
                      value={settingsForm.blikPhonePl}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, blikPhonePl: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm font-mono focus:border-[#f4c86a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isRu
                        ? 'Номер счёта mBank / IBAN (необязательно)'
                        : 'Номер рахунку mBank / IBAN (необов’язково)'}
                    </label>
                    <input
                      type="text"
                      maxLength={64}
                      placeholder="PL 00 1140 2004 ..."
                      value={settingsForm.bankAccountPl}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, bankAccountPl: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm font-mono focus:border-[#f4c86a] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu
                      ? 'Ссылка на оплату mBank (необязательно, если платите по BLIK)'
                      : 'Посилання на оплату mBank (необов’язково, якщо оплата через BLIK)'}
                  </label>
                  <input
                    type="url"
                    placeholder="https://online.mbank.pl/..."
                    value={settingsForm.paymentLinkPl}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, paymentLinkPl: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isRu
                        ? 'Цена в злотых (zł) для Польши (0 = авто по курсу ≈ 40 zł)'
                        : 'Ціна в злотих (zł) для Польщі (0 = авто за курсом ≈ 40 zł)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={settingsForm.baseScenarioPricePln}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          baseScenarioPricePln: Number(e.target.value),
                        })
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm tabular-nums focus:border-[#f4c86a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {isRu
                        ? 'Доплата за доп. героя в злотых (zł)'
                        : 'Доплата за дод. героя в злотих (zł)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={settingsForm.extraHeroPricePln}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          extraHeroPricePln: Number(e.target.value),
                        })
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm tabular-nums focus:border-[#f4c86a] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu
                      ? 'Комментарий или BLIK / IBAN mBank (необязательно)'
                      : 'Коментар або BLIK / IBAN mBank (необов’язково)'}
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    placeholder={
                      isRu
                        ? 'Например: Оплата в mBank или BLIK на номер +48...'
                        : 'Наприклад: Оплата в mBank або BLIK на номер +48...'
                    }
                    value={settingsForm.paymentNotePl}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, paymentNotePl: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#101c38] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#101c38] border border-slate-800 p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-[#f4c86a]">
                {isRu ? 'Контакты и уведомления' : 'Контакти та сповіщення'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Email</label>
                  <input
                    type="email"
                    value={settingsForm.contactEmail}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, contactEmail: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Telegram ник (@username)' : 'Telegram нік (@username)'}
                  </label>
                  <input
                    type="text"
                    value={settingsForm.telegramHandle}
                    onChange={(e) => {
                      const nextHandle = e.target.value;
                      const prevClean = settingsForm.telegramHandle
                        .trim()
                        .replace(/^@/, '')
                        .replace(/[^a-zA-Z0-9_]/g, '');
                      const nextClean = nextHandle
                        .trim()
                        .replace(/^@/, '')
                        .replace(/[^a-zA-Z0-9_]/g, '');
                      const curUrl = settingsForm.telegramUrl.trim();
                      const shouldSyncUrl =
                        !curUrl ||
                        /t\.me\/lyst_novoho_roku\/?$/i.test(curUrl) ||
                        (prevClean.length >= 3 &&
                          curUrl.toLowerCase() === `https://t.me/${prevClean.toLowerCase()}`);
                      setSettingsForm({
                        ...settingsForm,
                        telegramHandle: nextHandle,
                        ...(shouldSyncUrl && nextClean.length >= 3
                          ? { telegramUrl: `https://t.me/${nextClean}` }
                          : {}),
                      });
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Ссылка на Telegram (https://t.me/...)' : 'Посилання на Telegram (https://t.me/...)'}
                  </label>
                  <input
                    type="url"
                    value={settingsForm.telegramUrl}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, telegramUrl: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu
                      ? 'Formspree URL для дублирования заявок на email (необязательно)'
                      : 'Formspree URL для дублювання заявок на email (необов’язково)'}
                  </label>
                  <input
                    type="url"
                    placeholder="https://formspree.io/f/..."
                    value={settingsForm.formspreeEndpoint}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, formspreeEndpoint: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-slate-800/80 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[#9eb2d4]">
                      {isRu
                        ? 'Мгновенные уведомления о новых заказах в Telegram-бот (работают на основном сайте Vercel):'
                        : 'Миттєві сповіщення про нові замовлення в Telegram-бот (працюють на основному сайті Vercel):'}
                    </div>
                    <button
                      type="button"
                      disabled={testingTelegram}
                      onClick={async () => {
                        setTestingTelegram(true);
                        setTelegramTestResult(null);
                        try {
                          const resp = await fetch('/api/notify-telegram', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ mode: 'test' }),
                          });
                          const contentType = resp.headers.get('content-type') || '';
                          if (!contentType.includes('application/json')) {
                            setTelegramTestResult({
                              ok: false,
                              message: isRu
                                ? 'Сейчас открыт предпросмотр, а не основной сайт — Telegram-бот отправляет сообщения только с живого сайта на Vercel.'
                                : 'Зараз відкрито попередній перегляд, а не основний сайт — Telegram-бот надсилає повідомлення лише з живого сайту на Vercel.',
                            });
                            return;
                          }
                          const data = (await resp.json()) as {
                            ok?: boolean;
                            skipped?: boolean;
                            hint?: string;
                          };
                          if (data.ok) {
                            setTelegramTestResult({
                              ok: true,
                              message: isRu
                                ? 'Тестовое сообщение отправлено в ваш Telegram!'
                                : 'Тестове повідомлення надіслано у ваш Telegram!',
                            });
                          } else if (data.skipped || data.hint === 'missing_env') {
                            setTelegramTestResult({
                              ok: false,
                              message: isRu
                                ? 'В настройках Vercel не заданы TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID.'
                                : 'У налаштуваннях Vercel не задано TELEGRAM_BOT_TOKEN або TELEGRAM_CHAT_ID.',
                            });
                          } else if (data.hint === 'invalid_token') {
                            setTelegramTestResult({
                              ok: false,
                              message: isRu
                                ? 'Токен бота отклонён Telegram (возможно, его перевыпустили в BotFather). Обновите TELEGRAM_BOT_TOKEN в Vercel и сделайте Redeploy.'
                                : 'Токен бота відхилено Telegram (можливо, його перевипустили в BotFather). Оновіть TELEGRAM_BOT_TOKEN у Vercel і зробіть Redeploy.',
                            });
                          } else if (data.hint === 'bot_blocked' || data.hint === 'chat_not_found') {
                            setTelegramTestResult({
                              ok: false,
                              message: isRu
                                ? 'Бот не может написать в чат: откройте своего бота в Telegram, нажмите /start и проверьте TELEGRAM_CHAT_ID в Vercel.'
                                : 'Бот не може написати в чат: відкрийте свого бота в Telegram, натисніть /start і перевірте TELEGRAM_CHAT_ID у Vercel.',
                            });
                          } else {
                            setTelegramTestResult({
                              ok: false,
                              message: isRu
                                ? 'Telegram не принял запрос. Проверьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в Vercel.'
                                : 'Telegram не прийняв запит. Перевірте TELEGRAM_BOT_TOKEN та TELEGRAM_CHAT_ID у Vercel.',
                            });
                          }
                        } catch {
                          setTelegramTestResult({
                            ok: false,
                            message: isRu
                              ? 'Не удалось связаться с сервером уведомлений. Откройте живой сайт на Vercel и попробуйте снова.'
                              : 'Не вдалося зв’язатися із сервером сповіщень. Відкрийте живий сайт на Vercel і спробуйте ще раз.',
                          });
                        } finally {
                          setTestingTelegram(false);
                        }
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>
                        {testingTelegram
                          ? isRu
                            ? 'Отправка проверки…'
                            : 'Надсилання перевірки…'
                          : isRu
                          ? 'Проверить Telegram-бота'
                          : 'Перевірити Telegram-бота'}
                      </span>
                    </button>
                  </div>
                  {telegramTestResult && (
                    <div
                      className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
                        telegramTestResult.ok
                          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                          : 'bg-amber-500/15 border-amber-400/35 text-amber-100'
                      }`}
                    >
                      {telegramTestResult.message}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Background Holiday Song Upload */}
            <div className="rounded-2xl bg-[#111d3a] border border-slate-800 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Music className="w-5 h-5 text-[#f4c86a]" />
                <h2 className="font-display font-bold text-lg text-[#f4c86a]">
                  {isRu ? 'Фоновая песня / мелодия на сайте' : 'Фонова пісня / мелодія на сайті'}
                </h2>
              </div>
              <p className="text-xs text-[#9eb2d4] leading-relaxed">
                {isRu
                  ? 'Ваша авторская новогодняя песня («Щедрий вечір») уже вшита прямо в сайт — она тихо и плавно играет по умолчанию и не расходует лимит Firebase. Ниже можно при желании заменить её другим файлом.'
                  : 'Ваша авторська новорічна пісня («Щедрий вечір») вже вшита прямо в сайт — вона тихо й плавно грає за замовчуванням і не витрачає ліміт Firebase. Нижче за бажанням можна замінити її іншим файлом.'}
              </p>

              {!settingsForm.musicUrl && (
                <div className="rounded-xl bg-[#091229] border border-emerald-400/30 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-[#86efac]">
                    {isRu
                      ? '✓ Вшитая песня активна по умолчанию (тихая громкость)'
                      : '✓ Вшита пісня активна за замовчуванням (тиха гучність)'}
                  </div>
                  <audio controls src={DEFAULT_SITE_MUSIC_URL} className="w-full h-10" />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={musicFileRef}
                  type="file"
                  accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/ogg,audio/wav,audio/webm,.mp3,.m4a,.ogg,.wav"
                  onChange={(e) => handleSiteMusicFileUpload(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={musicUploading}
                  onClick={() => musicFileRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#f4c86a]/15 hover:bg-[#f4c86a]/25 border border-[#f4c86a]/50 text-[#ffd56b] text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>
                    {musicUploading
                      ? isRu
                        ? `Загрузка песни… ${musicUploadProgress}%`
                        : `Завантаження пісні… ${musicUploadProgress}%`
                      : isRu
                      ? 'Загрузить свою песню (до 10 МБ)'
                      : 'Завантажити свою пісню (до 10 МБ)'}
                  </span>
                </button>

                {settingsForm.musicUrl && (
                  <button
                    type="button"
                    disabled={savingSettings || musicUploading}
                    onClick={handleRemoveSiteMusic}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {isRu ? 'Удалить фоновую песню' : 'Видалити фонову пісню'}
                    </span>
                  </button>
                )}
              </div>

              {musicUploading && (
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#f4c86a] transition-all duration-200"
                    style={{ width: `${musicUploadProgress}%` }}
                  />
                </div>
              )}

              {settingsForm.musicUrl && (
                <div className="rounded-xl bg-[#091229] border border-[#f4c86a]/25 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-[#86efac]">
                    {isUploadedAudioUrl(settingsForm.musicUrl)
                      ? `${isRu ? 'Загружена песня:' : 'Завантажена пісня:'} ${
                          parseUploadedAudioRef(settingsForm.musicUrl)?.fileName || 'song.mp3'
                        }`
                      : isRu
                      ? 'Подключена песня по ссылке'
                      : 'Підключено пісню за посиланням'}
                  </div>
                  {(musicPreviewBlob || settingsForm.musicUrl.startsWith('http')) && (
                    <audio
                      controls
                      src={musicPreviewBlob || settingsForm.musicUrl}
                      className="w-full h-10"
                    />
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">
                  {isRu
                    ? 'Или прямая ссылка на MP3-файл (необязательно)'
                    : 'Або пряме посилання на MP3-файл (необов’язково)'}
                </label>
                <input
                  type="text"
                  placeholder="https://.../my-new-year-song.mp3"
                  value={isUploadedAudioUrl(settingsForm.musicUrl) ? '' : settingsForm.musicUrl}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, musicUrl: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#091229] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-sm inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingSettings
                ? isRu
                  ? 'Сохраняем…'
                  : 'Зберігаємо…'
                : isRu
                ? 'Сохранить настройки'
                : 'Зберегти налаштування'}
            </button>
          </form>
        )}
      </main>

      {/* ==================== ORDER DETAILS MODAL (CRM) ==================== */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#101c38] border border-slate-700 p-6">
            <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-slate-800">
              <div>
                <div className="font-mono text-xs font-bold text-[#f4c86a]">
                  {selectedOrder.orderNumber}
                </div>
                <h2 className="font-display font-bold text-xl mt-0.5">
                  {selectedOrder.childName} ({selectedOrder.childVocative}), {selectedOrder.childAge}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-9 h-9 rounded-lg bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Contact Actions */}
            <div className="flex flex-wrap gap-2.5 mb-4">
              {formatContactHref(selectedOrder.customerContact) && (
                <a
                  href={formatContactHref(selectedOrder.customerContact) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-sky-500/30"
                >
                  <MessageCircle className="w-4 h-4" />
                  {selectedOrder.customerContact}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <a
                href={`mailto:${selectedOrder.customerEmail}?subject=${encodeURIComponent(
                  `Лист із Нового року · ${selectedOrder.orderNumber}`,
                )}`}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-amber-500/25"
              >
                <Mail className="w-4 h-4" />
                {selectedOrder.customerEmail}
              </a>
            </div>

            {/* 1-Click Payment Link & Ready Message Generator */}
            <div className="mb-5 p-4 rounded-xl bg-[#0e2638]/75 border border-[#4ade80]/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#86efac]">
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span>
                    {isRu
                      ? 'Отправить клиенту ссылку / реквизиты на оплату'
                      : 'Надіслати клієнту посилання / реквізити на оплату'}
                  </span>
                </div>

                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#09142c] border border-slate-700">
                  <button
                    type="button"
                    onClick={() => handleSwitchPayLinkRegion('UA')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-colors ${
                      payLinkRegion === 'UA'
                        ? 'bg-[#228a5c] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    🇺🇦 ПриватБанк
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchPayLinkRegion('PL')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-colors ${
                      payLinkRegion === 'PL'
                        ? 'bg-[#228a5c] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    🇵🇱 BLIK / mBank
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 font-semibold">
                  <span>{isRu ? 'Сумма:' : 'Сума:'}</span>
                  <input
                    type="number"
                    min={0}
                    value={payLinkAmount}
                    onChange={(e) => setPayLinkAmount(e.target.value)}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-[#091229] border border-slate-700 text-xs font-extrabold text-[#f4c86a] tabular-nums focus:border-[#f4c86a] focus:outline-none"
                  />
                  <span className="text-xs font-bold text-slate-300">
                    {getActivePayCurrency(selectedOrder, payLinkRegion)}
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const url = buildOrderPaymentLink(selectedOrder, payLinkRegion, payLinkAmount);
                    copyAdminText(
                      url,
                      isRu
                        ? 'Персональная ссылка на оплату скопирована!'
                        : 'Персональне посилання на оплату скопійовано!',
                    );
                  }}
                  className="flex-1 min-w-[200px] min-h-[38px] px-3.5 py-2 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isRu ? 'Скопировать ссылку на оплату' : 'Скопіювати посилання на оплату'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const msg = buildOrderPaymentMessage(
                      selectedOrder,
                      payLinkRegion,
                      payLinkAmount,
                    );
                    copyAdminText(
                      msg,
                      isRu
                        ? 'Готовое сообщение с реквизитами скопировано!'
                        : 'Готове повідомлення з реквізитами скопійовано!',
                    );
                  }}
                  className="flex-1 min-w-[200px] min-h-[38px] px-3.5 py-2 rounded-xl bg-[#228a5c] hover:bg-[#1c734c] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isRu ? 'Скопировать сообщение для чата' : 'Скопіювати повідомлення для чату'}
                  </span>
                </button>

                <a
                  href={buildOrderPaymentLink(selectedOrder, payLinkRegion, payLinkAmount)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={isRu ? 'Открыть страницу оплаты' : 'Відкрити сторінку оплати'}
                  className="min-h-[38px] px-3 py-2 rounded-xl bg-[#091229] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-[#f4c86a] inline-flex items-center justify-center"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>

            {/* Child Photos Gallery + Download */}
            <div className="mb-5 p-4 rounded-xl bg-[#091229] border border-slate-800 space-y-3">
              {loadingPhoto ? (
                <div className="text-xs text-slate-400">
                  {isRu ? 'Загружаем фото ребёнка…' : 'Завантажуємо фото дитини…'}
                </div>
              ) : orderPhotos.length > 0 ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-300">
                      {isRu
                        ? `Прикреплённые фото (${orderPhotos.length})`
                        : `Прикріплені фото (${orderPhotos.length})`}
                    </div>
                    {orderPhotos.length > 1 && (
                      <button
                        type="button"
                        onClick={handleDownloadAllPhotos}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f4c86a] hover:bg-[#e5b550] text-xs font-extrabold text-[#0b1530]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {isRu
                          ? `Скачать все (${orderPhotos.length})`
                          : `Завантажити всі (${orderPhotos.length})`}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {orderPhotos.map((photo, idx) => (
                      <div
                        key={photo.id || idx}
                        className="rounded-xl bg-[#101c38] border border-slate-800 p-2 flex flex-col gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxPhoto(photo)}
                          className="relative aspect-square w-full rounded-lg overflow-hidden border border-[#f4c86a]/30 hover:border-[#f4c86a] transition-colors"
                        >
                          <img
                            src={photo.dataUrl}
                            alt={`${selectedOrder.childName} #${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-bold text-[#f4c86a] tabular-nums">
                            #{idx + 1}
                          </span>
                        </button>
                        <div className="text-[11px] text-slate-300 truncate" title={photo.fileName}>
                          {photo.fileName}
                        </div>
                        <a
                          href={photo.dataUrl}
                          download={`${selectedOrder.orderNumber}-${idx + 1}-${photo.fileName}`}
                          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1a2c56] hover:bg-[#243d75] text-xs font-bold text-[#f4c86a]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {isRu ? 'Скачать' : 'Завантажити'}
                        </a>
                      </div>
                    ))}
                  </div>
                </>
              ) : selectedOrder.photoFileName ? (
                <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-200">
                  <span>📩</span>
                  <span>
                    {isRu
                      ? `Фото: ${selectedOrder.photoFileName}`
                      : `Фото: ${selectedOrder.photoFileName}`}
                  </span>
                </div>
              ) : (
                <div className="text-xs text-slate-400">
                  {isRu ? 'Фото не прикреплено' : 'Фото не прикріплено'}
                </div>
              )}
            </div>

            {/* Order Info */}
            <dl className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-y-2.5 gap-x-4 text-sm mb-6">
              <dt className="text-slate-400 font-semibold">{isRu ? 'Сценарий' : 'Сценарій'}</dt>
              <dd className="font-bold">{selectedOrder.scenarioTitle}</dd>

              <dt className="text-slate-400 font-semibold">{isRu ? 'Герои' : 'Герої'}</dt>
              <dd className="font-bold">{selectedOrder.heroesNames.join(', ')}</dd>

              <dt className="text-slate-400 font-semibold">{isRu ? 'Сумма' : 'Сума'}</dt>
              <dd className="font-bold text-[#f4c86a] tabular-nums">
                {selectedOrder.totalPrice} {selectedOrder.currency}
                {selectedOrder.promoCodeUsed ? ` (${selectedOrder.promoCodeUsed})` : ''}
              </dd>

              <dt className="text-slate-400 font-semibold">{isRu ? 'Доброе дело' : 'Добра справа'}</dt>
              <dd className="text-slate-200">{selectedOrder.goodDeed}</dd>

              {selectedOrder.dreamGift && (
                <>
                  <dt className="text-slate-400 font-semibold">{isRu ? 'Мечта / подарок' : 'Мрія / подарунок'}</dt>
                  <dd className="text-slate-200">{selectedOrder.dreamGift}</dd>
                </>
              )}

              {selectedOrder.wishes && (
                <>
                  <dt className="text-slate-400 font-semibold">{isRu ? 'Пожелания' : 'Побажання'}</dt>
                  <dd className="text-slate-200">{selectedOrder.wishes}</dd>
                </>
              )}
            </dl>

            {/* CRM Controls */}
            <div className="space-y-3.5 pt-4 border-t border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Статус заказа' : 'Статус замовлення'}
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm font-bold focus:border-[#f4c86a] focus:outline-none"
                  >
                    {STATUS_KEYS.map((st) => (
                      <option key={st} value={st}>
                        {isRu ? ORDER_STATUS_META[st].ru : ORDER_STATUS_META[st].uk}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    {isRu ? 'Ссылка на готовое видео' : 'Посилання на готове відео'}
                  </label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/..."
                    value={editVideoUrl}
                    onChange={(e) => setEditVideoUrl(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!editVideoUrl.trim()) {
                        showToast(
                          isRu
                            ? 'Сначала вставьте ссылку на готовое видео выше'
                            : 'Спочатку вставте посилання на готове відео вище',
                        );
                        return;
                      }
                      const msg = buildReadyVideoMessage(selectedOrder, editVideoUrl);
                      copyAdminText(
                        msg,
                        isRu
                          ? 'Сообщение с готовым видео скопировано!'
                          : 'Повідомлення з готовим відео скопійовано!',
                      );
                    }}
                    className="mt-2 w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-[#228a5c]/25 hover:bg-[#228a5c]/40 border border-[#4ade80]/40 text-xs font-extrabold text-[#86efac] inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isRu
                        ? 'Скопировать сообщение с готовым видео'
                        : 'Скопіювати повідомлення з готовим відео'}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  {isRu ? 'Внутренние заметки' : 'Внутрішні нотатки'}
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder={isRu ? 'Например: оплатила на карту, видео отправить 28 декабря' : 'Наприклад: оплатила на картку, відео надіслати 28 грудня'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#091229] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {confirmDeleteOrderId === selectedOrder.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-rose-300 font-bold">
                      {isRu ? 'Точно удалить?' : 'Точно видалити?'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteOrder(selectedOrder.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                    >
                      {isRu ? 'Да, удалить' : 'Так, видалити'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOrderId(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold"
                    >
                      {isRu ? 'Отмена' : 'Скасувати'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOrderId(selectedOrder.id)}
                    className="text-xs font-bold text-slate-400 hover:text-rose-300 inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {isRu ? 'Удалить заказ' : 'Видалити замовлення'}
                  </button>
                )}

                <button
                  type="button"
                  disabled={savingOrder}
                  onClick={handleSaveOrder}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-sm inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  {savingOrder
                    ? isRu
                      ? 'Сохраняем…'
                      : 'Зберігаємо…'
                    : isRu
                    ? 'Сохранить изменения'
                    : 'Зберегти зміни'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-size Photo Lightbox */}
      {lightboxPhoto && selectedOrder && (
        <div
          className="fixed inset-0 z-[115] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-w-3xl max-h-[90vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="self-end w-9 h-9 rounded-lg bg-slate-800 text-slate-200 hover:text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.fileName}
              className="max-h-[76vh] max-w-full rounded-2xl border border-[#f4c86a]/40 object-contain"
            />
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-300">{lightboxPhoto.fileName}</span>
              <a
                href={lightboxPhoto.dataUrl}
                download={`${selectedOrder.orderNumber}-${lightboxPhoto.fileName}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#f4c86a] text-[#0b1530] text-xs font-extrabold"
              >
                <Download className="w-3.5 h-3.5" />
                {isRu ? 'Скачать' : 'Завантажити'}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ==================== HERO EDITOR MODAL ==================== */}
      {editingHero && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingHero(null);
          }}
        >
          <form
            onSubmit={handleSaveHero}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#101c38] border border-slate-700 p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-800">
              <h2 className="font-display font-bold text-lg">
                {editingHero.id
                  ? isRu
                    ? 'Редактировать героя'
                    : 'Редагувати героя'
                  : isRu
                  ? 'Новый герой'
                  : 'Новий герой'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingHero(null)}
                className="w-9 h-9 rounded-lg bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Illustration uploader */}
            <div className="p-4 rounded-xl bg-[#091229] border border-slate-800 flex flex-wrap items-center gap-4">
              <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#f4c86a]/45 bg-[#112247] flex items-center justify-center shrink-0">
                {editingHero.imageUrl ? (
                  <img
                    src={editingHero.imageUrl}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <HeroAvatarSvg svgKey={editingHero.svgKey} />
                )}
              </div>
              <div className="flex-1 min-w-[200px] space-y-2">
                <input
                  ref={heroFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleHeroImageUpload(e.target.files?.[0])}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => heroFileRef.current?.click()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#f4c86a] text-[#0b1530] font-extrabold text-xs inline-flex items-center gap-1.5"
                  >
                    <ImagePlus className="w-4 h-4" />
                    {isRu ? 'Загрузить свою картинку' : 'Завантажити свою картинку'}
                  </button>
                  {editingHero.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setEditingHero({ ...editingHero, imageUrl: '' })}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold hover:text-white"
                    >
                      {isRu ? 'Вернуть SVG' : 'Повернути SVG'}
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  placeholder={isRu ? 'Или вставьте URL картинки https://...' : 'Або вставте URL картинки https://...'}
                  value={editingHero.imageUrl.startsWith('data:') ? '' : editingHero.imageUrl}
                  onChange={(e) => setEditingHero({ ...editingHero, imageUrl: e.target.value })}
                  className="w-full min-h-[36px] px-3 rounded-lg bg-[#101c38] border border-slate-700 text-xs focus:border-[#f4c86a] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Ім’я (УКР) *</label>
                <input
                  type="text"
                  required
                  value={editingHero.nameUk}
                  onChange={(e) => setEditingHero({ ...editingHero, nameUk: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Имя (РУС)</label>
                <input
                  type="text"
                  value={editingHero.nameRu}
                  onChange={(e) => setEditingHero({ ...editingHero, nameRu: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Опис (УКР) *</label>
                <input
                  type="text"
                  required
                  value={editingHero.descUk}
                  onChange={(e) => setEditingHero({ ...editingHero, descUk: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Описание (РУС)</label>
                <input
                  type="text"
                  value={editingHero.descRu}
                  onChange={(e) => setEditingHero({ ...editingHero, descRu: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm focus:border-[#f4c86a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isRu ? 'Запасная SVG-иконка' : 'Запасна SVG-іконка'}
                </label>
                <select
                  value={editingHero.svgKey}
                  onChange={(e) => setEditingHero({ ...editingHero, svgKey: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm"
                >
                  {SVG_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isRu ? 'Порядок отображения' : 'Порядок відображення'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingHero.sortOrder}
                  onChange={(e) =>
                    setEditingHero({ ...editingHero, sortOrder: Number(e.target.value) })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm tabular-nums"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={editingHero.active}
                onChange={(e) => setEditingHero({ ...editingHero, active: e.target.checked })}
                className="w-4 h-4 accent-[#228a5c]"
              />
              {isRu ? 'Показывать героя на сайте' : 'Показувати героя на сайті'}
            </label>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setEditingHero(null)}
                className="min-h-[42px] px-4 rounded-xl bg-slate-800 text-slate-300 text-sm font-bold"
              >
                {isRu ? 'Отмена' : 'Скасувати'}
              </button>
              <button
                type="submit"
                disabled={savingHero}
                className="min-h-[42px] px-5 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-sm inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingHero ? (isRu ? 'Сохраняем…' : 'Зберігаємо…') : isRu ? 'Сохранить' : 'Зберегти'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== SCENARIO EDITOR MODAL ==================== */}
      {editingScenario && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingScenario(null);
          }}
        >
          <form
            onSubmit={handleSaveScenario}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#101c38] border border-slate-700 p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-800">
              <h2 className="font-display font-bold text-lg">
                {editingScenario.id
                  ? isRu
                    ? 'Редактировать сценарий'
                    : 'Редагувати сценарій'
                  : isRu
                  ? 'Новый сценарий'
                  : 'Новий сценарій'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingScenario(null)}
                className="w-9 h-9 rounded-lg bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cover Image Uploader */}
            <div className="p-4 rounded-xl bg-[#091229] border border-slate-800 flex flex-wrap items-center gap-4">
              {editingScenario.imageUrl ? (
                <img
                  src={editingScenario.imageUrl}
                  alt="Cover"
                  referrerPolicy="no-referrer"
                  className="w-24 h-16 rounded-xl object-cover border border-[#f4c86a]/35"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-[#101c38] border border-[#f4c86a]/20 flex items-center justify-center">
                  <ScenarioIconSvg iconKey={editingScenario.iconKey} />
                </div>
              )}
              <div className="flex-1 min-w-[180px] space-y-2">
                <input
                  ref={scenarioFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleScenarioImageUpload(e.target.files?.[0])}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => scenarioFileRef.current?.click()}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#f4c86a] text-[#0b1530] font-extrabold text-xs inline-flex items-center gap-1.5"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {isRu ? 'Загрузить обложку' : 'Завантажити обкладинку'}
                  </button>
                  {editingScenario.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setEditingScenario({ ...editingScenario, imageUrl: '' })}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold"
                    >
                      {isRu ? 'Убрать обложку' : 'Прибрати обкладинку'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Назва (УКР) *</label>
                <input
                  type="text"
                  required
                  value={editingScenario.titleUk}
                  onChange={(e) =>
                    setEditingScenario({ ...editingScenario, titleUk: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Название (РУС)</label>
                <input
                  type="text"
                  value={editingScenario.titleRu}
                  onChange={(e) =>
                    setEditingScenario({ ...editingScenario, titleRu: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1">Опис (УКР) *</label>
                <textarea
                  rows={2}
                  required
                  value={editingScenario.descUk}
                  onChange={(e) =>
                    setEditingScenario({ ...editingScenario, descUk: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#091229] border border-slate-700 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1">Описание (РУС)</label>
                <textarea
                  rows={2}
                  value={editingScenario.descRu}
                  onChange={(e) =>
                    setEditingScenario({ ...editingScenario, descRu: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#091229] border border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Тривалість (УКР)</label>
                <input
                  type="text"
                  value={editingScenario.durationUk}
                  onChange={(e) =>
                    setEditingScenario({ ...editingScenario, durationUk: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Длительность (РУС)</label>
                <input
                  type="text"
                  value={editingScenario.durationRu}
                  onChange={(e) =>
                    setEditingScenario({ ...editingScenario, durationRu: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isRu ? 'Своя цена (0 = базовая)' : 'Власна ціна (0 = базова)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={editingScenario.priceOverride}
                  onChange={(e) =>
                    setEditingScenario({
                      ...editingScenario,
                      priceOverride: Number(e.target.value),
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isRu ? 'Иконка' : 'Іконка'}
                </label>
                <select
                  value={editingScenario.iconKey}
                  onChange={(e) =>
                    setEditingScenario({ ...editingScenario, iconKey: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#091229] border border-slate-700 text-sm"
                >
                  {ICON_KEYS.map((ic) => (
                    <option key={ic.key} value={ic.key}>
                      {isRu ? ic.labelRu : ic.labelUk}
                    </option>
                  ))}
                </select>
              </div>
              {/* Video Preview Uploader + Link for Flip-Card Back */}
              <div className="sm:col-span-2 p-4 rounded-xl bg-[#091229] border border-[#f4c86a]/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#f4c86a]">
                    <Video className="w-4 h-4" />
                    <span>
                      {isRu
                        ? 'Пример видео (показывается на обороте перевёрнутой карточки)'
                        : 'Приклад відео (показується на звороті перевернутої картки)'}
                    </span>
                  </div>
                  {editingScenario.videoPreviewUrl && (
                    <button
                      type="button"
                      onClick={handleClearScenarioVideo}
                      className="text-xs font-bold text-rose-300 hover:underline"
                    >
                      {isRu ? 'Убрать видео' : 'Прибрати відео'}
                    </button>
                  )}
                </div>

                <input
                  ref={scenarioVideoFileRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                  className="hidden"
                  onChange={(e) => handleScenarioVideoUpload(e.target.files?.[0])}
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={uploadingVideoProgress !== null}
                    onClick={() => scenarioVideoFileRef.current?.click()}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-xs inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    <Upload className="w-4 h-4" />
                    {uploadingVideoProgress !== null
                      ? isRu
                        ? `Загружаем видео… ${uploadingVideoProgress}%`
                        : `Завантажуємо відео… ${uploadingVideoProgress}%`
                      : isRu
                      ? 'Загрузить видео с устройства (MP4 / WebM / MOV, до 10 МБ)'
                      : 'Завантажити відео з пристрою (MP4 / WebM / MOV, до 10 МБ)'}
                  </button>
                </div>

                {uploadingVideoProgress !== null && (
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#f4c86a] transition-all duration-200"
                      style={{ width: `${uploadingVideoProgress}%` }}
                    />
                  </div>
                )}

                {isUploadedVideoUrl(editingScenario.videoPreviewUrl) && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-emerald-300">
                      ✓ {isRu ? 'Загруженный файл:' : 'Завантажений файл:'}{' '}
                      {parseUploadedVideoRef(editingScenario.videoPreviewUrl)?.fileName || 'video.mp4'}
                    </div>
                    {scenarioVideoPreviewBlob && (
                      <video
                        src={scenarioVideoPreviewBlob}
                        controls
                        playsInline
                        className="w-full max-h-48 rounded-xl bg-black border border-slate-700"
                      />
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    {isRu
                      ? 'Или вставьте ссылку (YouTube, Shorts, Vimeo, Google Drive или прямой MP4 — для видео больше 10 МБ):'
                      : 'Або вставте посилання (YouTube, Shorts, Vimeo, Google Drive чи прямий MP4 — для відео понад 10 МБ):'}
                  </label>
                  <input
                    type="url"
                    placeholder="https://youtube.com/watch?v=... або https://drive.google.com/file/d/..."
                    value={
                      isUploadedVideoUrl(editingScenario.videoPreviewUrl)
                        ? ''
                        : editingScenario.videoPreviewUrl
                    }
                    onChange={(e) =>
                      setEditingScenario({ ...editingScenario, videoPreviewUrl: e.target.value })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#101c38] border border-slate-700 text-xs focus:border-[#f4c86a] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingScenario.active}
                  onChange={(e) =>
                    setEditingScenario({ ...editingScenario, active: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#228a5c]"
                />
                {isRu ? 'Показывать сценарий на сайте' : 'Показувати сценарій на сайті'}
              </label>

              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span>{isRu ? 'Порядок:' : 'Порядок:'}</span>
                <input
                  type="number"
                  min={0}
                  value={editingScenario.sortOrder}
                  onChange={(e) =>
                    setEditingScenario({
                      ...editingScenario,
                      sortOrder: Number(e.target.value),
                    })
                  }
                  className="w-20 min-h-[36px] px-2.5 rounded-lg bg-[#091229] border border-slate-700 tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setEditingScenario(null)}
                className="min-h-[42px] px-4 rounded-xl bg-slate-800 text-slate-300 text-sm font-bold"
              >
                {isRu ? 'Отмена' : 'Скасувати'}
              </button>
              <button
                type="submit"
                disabled={savingScenario}
                className="min-h-[42px] px-5 rounded-xl bg-[#f4c86a] hover:bg-[#e5b550] text-[#0b1530] font-extrabold text-sm inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {savingScenario ? (isRu ? 'Сохраняем…' : 'Зберігаємо…') : isRu ? 'Сохранить' : 'Зберегти'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
