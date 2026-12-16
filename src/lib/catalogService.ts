import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_HEROES, DEFAULT_SCENARIOS, DEFAULT_SETTINGS } from '../data/defaults';
import type {
  HeroItem,
  OrderPhotoRecord,
  OrderRecord,
  OrderStatus,
  ScenarioItem,
  SiteSettings,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

// ================= PUBLIC STOREFRONT READS =================

export async function fetchPublicCatalog(): Promise<{
  settings: SiteSettings;
  scenarios: ScenarioItem[];
  heroes: HeroItem[];
  isSeededInDb: boolean;
}> {
  const settingsPromise = (async () => {
    let settings: SiteSettings = { ...DEFAULT_SETTINGS };
    let isSeededInDb = false;
    try {
      const snap = await getDoc(doc(db, 'settings', 'site'));
      if (snap.exists()) {
        const data = snap.data() as Partial<SiteSettings>;
        settings = { ...DEFAULT_SETTINGS, ...data };
        isSeededInDb = Boolean(data.catalogSeeded);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'settings/site');
    }
    return { settings, isSeededInDb };
  })();

  const scenariosPromise = (async () => {
    let scenarios: ScenarioItem[] = [];
    try {
      const q = query(collection(db, 'scenarios'), where('active', '==', true), limit(50));
      const snap = await getDocs(q);
      scenarios = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ScenarioItem, 'id'>) }))
        .sort((a, b) => a.sortOrder - b.sortOrder);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'scenarios');
    }
    return scenarios;
  })();

  const heroesPromise = (async () => {
    let heroes: HeroItem[] = [];
    try {
      const q = query(collection(db, 'heroes'), where('active', '==', true), limit(100));
      const snap = await getDocs(q);
      heroes = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<HeroItem, 'id'>) }))
        .sort((a, b) => a.sortOrder - b.sortOrder);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'heroes');
    }
    return heroes;
  })();

  const [{ settings, isSeededInDb }, scenarios, heroes] = await Promise.all([
    settingsPromise,
    scenariosPromise,
    heroesPromise,
  ]);

  // Fallback to defaults if admin has not seeded Firestore catalog yet
  return {
    settings,
    scenarios:
      scenarios.length > 0 || isSeededInDb
        ? scenarios
        : DEFAULT_SCENARIOS.filter((s) => s.active),
    heroes:
      heroes.length > 0 || isSeededInDb
        ? heroes
        : DEFAULT_HEROES.filter((h) => h.active),
    isSeededInDb,
  };
}

// ================= PUBLIC ORDER SUBMISSION =================

export const MAX_ORDER_PHOTOS = 5;

export async function createOrderWithPhotos(
  orderId: string,
  orderData: Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt'>,
  photos: { dataUrl: string; fileName: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }[],
): Promise<void> {
  const safePhotos = photos.slice(0, MAX_ORDER_PHOTOS);
  const batch = writeBatch(db);
  const orderRef = doc(db, 'orders', orderId);

  const photoFileSummary =
    safePhotos.length === 0
      ? orderData.photoFileName || ''
      : safePhotos.length === 1
      ? safePhotos[0].fileName
      : `${safePhotos.length} фото: ${safePhotos.map((p) => p.fileName).join(', ')}`;

  const payload = {
    orderNumber: orderData.orderNumber.slice(0, 32),
    status: 'new' as const,
    language: orderData.language,
    scenarioId: orderData.scenarioId.slice(0, 128),
    scenarioTitle: orderData.scenarioTitle.slice(0, 140),
    heroesNames: orderData.heroesNames.slice(0, 5).map((n) => n.slice(0, 100)),
    basePrice: Number(orderData.basePrice),
    extraCost: Number(orderData.extraCost),
    discountAmount: Number(orderData.discountAmount),
    promoCodeUsed: orderData.promoCodeUsed.slice(0, 40),
    totalPrice: Number(orderData.totalPrice),
    currency: orderData.currency.slice(0, 16),
    childName: orderData.childName.slice(0, 100),
    childVocative: orderData.childVocative.slice(0, 120),
    childAge: Number(orderData.childAge),
    goodDeed: orderData.goodDeed.slice(0, 1200),
    dreamGift: orderData.dreamGift.slice(0, 300),
    wishes: orderData.wishes.slice(0, 1200),
    hasPhoto: safePhotos.length > 0,
    photoFileName: photoFileSummary.slice(0, 200),
    customerEmail: orderData.customerEmail.slice(0, 160),
    customerContact: orderData.customerContact.slice(0, 140),
    parentConsent: true,
    adminNotes: '',
    deliveryVideoUrl: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(orderRef, payload);

  safePhotos.forEach((photo, idx) => {
    const photoRef = doc(db, 'orders', orderId, 'media', `photo_${idx}`);
    batch.set(photoRef, {
      dataUrl: photo.dataUrl,
      fileName: photo.fileName.slice(0, 200),
      mimeType: photo.mimeType,
      createdAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }
}

// ================= ADMIN READS & WRITES =================

export async function fetchAdminCatalog(): Promise<{
  settings: SiteSettings;
  scenarios: ScenarioItem[];
  heroes: HeroItem[];
}> {
  let settings: SiteSettings = { ...DEFAULT_SETTINGS };
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (snap.exists()) {
      settings = { ...DEFAULT_SETTINGS, ...(snap.data() as Partial<SiteSettings>) };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/site');
  }

  let scenarios: ScenarioItem[] = [];
  try {
    const snap = await getDocs(query(collection(db, 'scenarios'), limit(50)));
    scenarios = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ScenarioItem, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'scenarios');
  }

  let heroes: HeroItem[] = [];
  try {
    const snap = await getDocs(query(collection(db, 'heroes'), limit(100)));
    heroes = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<HeroItem, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'heroes');
  }

  return { settings, scenarios, heroes };
}

export async function seedDefaultCatalogToFirestore(): Promise<void> {
  const batch = writeBatch(db);

  batch.set(doc(db, 'settings', 'site'), {
    baseScenarioPrice: DEFAULT_SETTINGS.baseScenarioPrice,
    extraHeroPrice: DEFAULT_SETTINGS.extraHeroPrice,
    baseScenarioPricePln: DEFAULT_SETTINGS.baseScenarioPricePln,
    extraHeroPricePln: DEFAULT_SETTINGS.extraHeroPricePln,
    maxHeroes: DEFAULT_SETTINGS.maxHeroes,
    currency: DEFAULT_SETTINGS.currency,
    contactEmail: DEFAULT_SETTINGS.contactEmail,
    telegramHandle: DEFAULT_SETTINGS.telegramHandle,
    telegramUrl: DEFAULT_SETTINGS.telegramUrl,
    paymentLink: DEFAULT_SETTINGS.paymentLink,
    paymentLinkPl: DEFAULT_SETTINGS.paymentLinkPl,
    privatCardUa: DEFAULT_SETTINGS.privatCardUa,
    blikPhonePl: DEFAULT_SETTINGS.blikPhonePl,
    bankAccountPl: DEFAULT_SETTINGS.bankAccountPl,
    paymentNoteUa: DEFAULT_SETTINGS.paymentNoteUa,
    paymentNotePl: DEFAULT_SETTINGS.paymentNotePl,
    formspreeEndpoint: DEFAULT_SETTINGS.formspreeEndpoint,
    promoCode: DEFAULT_SETTINGS.promoCode,
    promoDiscountPercent: DEFAULT_SETTINGS.promoDiscountPercent,
    musicUrl: DEFAULT_SETTINGS.musicUrl,
    catalogSeeded: true,
    updatedAt: serverTimestamp(),
  });

  DEFAULT_SCENARIOS.forEach((sc) => {
    batch.set(doc(db, 'scenarios', sc.id), {
      titleUk: sc.titleUk,
      titleRu: sc.titleRu,
      descUk: sc.descUk,
      descRu: sc.descRu,
      durationUk: sc.durationUk,
      durationRu: sc.durationRu,
      priceOverride: sc.priceOverride,
      iconKey: sc.iconKey,
      imageUrl: sc.imageUrl,
      videoPreviewUrl: sc.videoPreviewUrl,
      active: sc.active,
      sortOrder: sc.sortOrder,
      updatedAt: serverTimestamp(),
    });
  });

  DEFAULT_HEROES.forEach((h) => {
    batch.set(doc(db, 'heroes', h.id), {
      nameUk: h.nameUk,
      nameRu: h.nameRu,
      descUk: h.descUk,
      descRu: h.descRu,
      svgKey: h.svgKey,
      imageUrl: h.imageUrl,
      active: h.active,
      sortOrder: h.sortOrder,
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'catalog_seed');
  }
}

export async function activateSribnaKazkaPreset(
  existingScenarios: ScenarioItem[],
  existingHeroes: HeroItem[],
): Promise<void> {
  const batch = writeBatch(db);
  const sribnaDefault = DEFAULT_SCENARIOS.find((s) => s.id === 'sribna-kazka') || DEFAULT_SCENARIOS[0];
  const existingSribna = existingScenarios.find((s) => s.id === 'sribna-kazka');

  batch.set(doc(db, 'scenarios', 'sribna-kazka'), {
    titleUk: existingSribna?.titleUk || sribnaDefault.titleUk,
    titleRu: existingSribna?.titleRu || sribnaDefault.titleRu,
    descUk: existingSribna?.descUk || sribnaDefault.descUk,
    descRu: existingSribna?.descRu || sribnaDefault.descRu,
    durationUk: existingSribna?.durationUk || sribnaDefault.durationUk,
    durationRu: existingSribna?.durationRu || sribnaDefault.durationRu,
    priceOverride: existingSribna?.priceOverride ?? 0,
    iconKey: existingSribna?.iconKey || 'star',
    imageUrl: existingSribna?.imageUrl || '',
    videoPreviewUrl: existingSribna?.videoPreviewUrl || '',
    active: true,
    sortOrder: 1,
    updatedAt: serverTimestamp(),
  });

  // Hide other existing scenarios without deleting them
  existingScenarios
    .filter((sc) => sc.id !== 'sribna-kazka')
    .forEach((sc, idx) => {
      batch.set(doc(db, 'scenarios', sc.id), {
        titleUk: sc.titleUk.trim().slice(0, 120),
        titleRu: (sc.titleRu.trim() || sc.titleUk.trim()).slice(0, 120),
        descUk: sc.descUk.trim().slice(0, 400),
        descRu: (sc.descRu.trim() || sc.descUk.trim()).slice(0, 400),
        durationUk: (sc.durationUk.trim() || '~5 хвилин').slice(0, 40),
        durationRu: (sc.durationRu.trim() || '~5 минут').slice(0, 40),
        priceOverride: Math.max(0, Math.min(100000, Number(sc.priceOverride) || 0)),
        iconKey: (sc.iconKey || 'envelope').slice(0, 40),
        imageUrl: (sc.imageUrl || '').slice(0, 250000),
        videoPreviewUrl: (sc.videoPreviewUrl || '').trim().slice(0, 400),
        active: false,
        sortOrder: idx + 2,
        updatedAt: serverTimestamp(),
      });
    });

  // Ensure Koza hero exists in catalog
  const kozaDefault = DEFAULT_HEROES.find((h) => h.id === 'koza');
  if (kozaDefault && !existingHeroes.some((h) => h.id === 'koza')) {
    batch.set(doc(db, 'heroes', kozaDefault.id), {
      nameUk: kozaDefault.nameUk,
      nameRu: kozaDefault.nameRu,
      descUk: kozaDefault.descUk,
      descRu: kozaDefault.descRu,
      svgKey: kozaDefault.svgKey,
      imageUrl: kozaDefault.imageUrl,
      active: true,
      sortOrder: existingHeroes.length + 1,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'scenarios/sribna-kazka');
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      baseScenarioPrice: Math.max(0, Math.min(100000, Number(settings.baseScenarioPrice) || 0)),
      extraHeroPrice: Math.max(0, Math.min(50000, Number(settings.extraHeroPrice) || 0)),
      baseScenarioPricePln: Math.max(0, Math.min(100000, Number(settings.baseScenarioPricePln) || 0)),
      extraHeroPricePln: Math.max(0, Math.min(50000, Number(settings.extraHeroPricePln) || 0)),
      maxHeroes: Math.max(1, Math.min(10, Number(settings.maxHeroes) || 3)),
      currency: (settings.currency || 'грн').trim().slice(0, 16),
      contactEmail: (settings.contactEmail || '').trim().slice(0, 160),
      telegramHandle: (settings.telegramHandle || '').trim().slice(0, 80),
      telegramUrl: (settings.telegramUrl || '').trim().slice(0, 240),
      paymentLink: (settings.paymentLink || '').trim().slice(0, 500),
      paymentLinkPl: (settings.paymentLinkPl || '').trim().slice(0, 500),
      privatCardUa: (settings.privatCardUa || '').trim().slice(0, 64),
      blikPhonePl: (settings.blikPhonePl || '').trim().slice(0, 40),
      bankAccountPl: (settings.bankAccountPl || '').trim().slice(0, 64),
      paymentNoteUa: (settings.paymentNoteUa || '').trim().slice(0, 300),
      paymentNotePl: (settings.paymentNotePl || '').trim().slice(0, 300),
      formspreeEndpoint: (settings.formspreeEndpoint || '').trim().slice(0, 300),
      promoCode: (settings.promoCode || '').trim().toUpperCase().slice(0, 40),
      promoDiscountPercent: Math.max(0, Math.min(90, Number(settings.promoDiscountPercent) || 0)),
      musicUrl: (settings.musicUrl || '').trim().slice(0, 400),
      catalogSeeded: Boolean(settings.catalogSeeded),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/site');
  }
}

export async function saveHero(hero: HeroItem): Promise<void> {
  try {
    await setDoc(doc(db, 'heroes', hero.id), {
      nameUk: hero.nameUk.trim().slice(0, 100),
      nameRu: (hero.nameRu.trim() || hero.nameUk.trim()).slice(0, 100),
      descUk: hero.descUk.trim().slice(0, 220),
      descRu: (hero.descRu.trim() || hero.descUk.trim()).slice(0, 220),
      svgKey: (hero.svgKey || 'snizhko').slice(0, 40),
      imageUrl: (hero.imageUrl || '').slice(0, 250000),
      active: Boolean(hero.active),
      sortOrder: Math.max(0, Math.min(10000, Number(hero.sortOrder) || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `heroes/${hero.id}`);
  }
}

export async function deleteHero(heroId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'heroes', heroId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `heroes/${heroId}`);
  }
}

export async function saveScenario(sc: ScenarioItem): Promise<void> {
  try {
    await setDoc(doc(db, 'scenarios', sc.id), {
      titleUk: sc.titleUk.trim().slice(0, 120),
      titleRu: (sc.titleRu.trim() || sc.titleUk.trim()).slice(0, 120),
      descUk: sc.descUk.trim().slice(0, 400),
      descRu: (sc.descRu.trim() || sc.descUk.trim()).slice(0, 400),
      durationUk: (sc.durationUk.trim() || '~5 хвилин').slice(0, 40),
      durationRu: (sc.durationRu.trim() || '~5 минут').slice(0, 40),
      priceOverride: Math.max(0, Math.min(100000, Number(sc.priceOverride) || 0)),
      iconKey: (sc.iconKey || 'envelope').slice(0, 40),
      imageUrl: (sc.imageUrl || '').slice(0, 250000),
      videoPreviewUrl: (sc.videoPreviewUrl || '').trim().slice(0, 400),
      active: Boolean(sc.active),
      sortOrder: Math.max(0, Math.min(10000, Number(sc.sortOrder) || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `scenarios/${sc.id}`);
  }
}

export async function deleteScenario(scenarioId: string): Promise<void> {
  try {
    await deleteScenarioVideoChunks(scenarioId);
    await deleteDoc(doc(db, 'scenarios', scenarioId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `scenarios/${scenarioId}`);
  }
}

// ================= SCENARIO PREVIEW VIDEO CHUNKS =================

const MAX_VIDEO_FILE_BYTES = 10 * 1024 * 1024; // 10 MB max (~29 chunks of 480 KB base64)
const VIDEO_CHUNK_CHARS = 480000;
const ALLOWED_VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'] as const;
type AllowedVideoMime = (typeof ALLOWED_VIDEO_MIMES)[number];

const videoBlobCache = new Map<string, string>();
const MEDIA_CACHE_NAME = 'sribna-kazka-media-v1';

async function readPersistentMediaBlob(cacheKey: string): Promise<Blob | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(MEDIA_CACHE_NAME);
    const reqUrl = `${window.location.origin}/__media_cache__/${encodeURIComponent(cacheKey)}`;
    const matched = await cache.match(reqUrl);
    if (!matched) return null;
    return await matched.blob();
  } catch {
    return null;
  }
}

async function writePersistentMediaBlob(cacheKey: string, blob: Blob): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(MEDIA_CACHE_NAME);
    const reqUrl = `${window.location.origin}/__media_cache__/${encodeURIComponent(cacheKey)}`;
    await cache.put(
      reqUrl,
      new Response(blob, {
        headers: { 'Content-Type': blob.type || 'application/octet-stream' },
      }),
    );
  } catch {
    // Ignore Cache Storage quota errors
  }
}

export interface ParsedUploadedVideoRef {
  chunks: number;
  mimeType: AllowedVideoMime;
  fileName: string;
  version: string;
}

export function isUploadedVideoUrl(url: string): boolean {
  return typeof url === 'string' && url.trim().startsWith('uploaded://');
}

export function parseUploadedVideoRef(url: string): ParsedUploadedVideoRef | null {
  if (!isUploadedVideoUrl(url)) return null;
  try {
    const queryPart = url.trim().slice('uploaded://'.length);
    const params = new URLSearchParams(queryPart);
    const chunks = Number(params.get('chunks') || '0');
    const mimeRaw = params.get('mime') || 'video/mp4';
    const mimeType: AllowedVideoMime = ALLOWED_VIDEO_MIMES.includes(mimeRaw as AllowedVideoMime)
      ? (mimeRaw as AllowedVideoMime)
      : 'video/mp4';
    const fileName = params.get('name') || 'preview.mp4';
    const version = params.get('v') || '1';
    if (!Number.isFinite(chunks) || chunks < 1 || chunks > 30) return null;
    return { chunks, mimeType, fileName, version };
  } catch {
    return null;
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function deleteScenarioVideoChunks(scenarioId: string): Promise<void> {
  if (!scenarioId) return;
  try {
    const snap = await getDocs(query(collection(db, 'scenarios', scenarioId, 'videoChunks'), limit(35)));
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch {
    // Non-fatal if no chunks exist or user lacks permission
  }
}

export async function uploadScenarioVideoChunks(
  scenarioId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const mime: AllowedVideoMime = ALLOWED_VIDEO_MIMES.includes(file.type as AllowedVideoMime)
    ? (file.type as AllowedVideoMime)
    : file.name.toLowerCase().endsWith('.webm')
    ? 'video/webm'
    : file.name.toLowerCase().endsWith('.mov')
    ? 'video/quicktime'
    : 'video/mp4';

  if (file.size > MAX_VIDEO_FILE_BYTES) {
    throw new Error('VIDEO_TOO_LARGE');
  }

  onProgress?.(5);
  const buffer = await file.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);
  const totalChunks = Math.ceil(base64.length / VIDEO_CHUNK_CHARS);
  if (totalChunks < 1 || totalChunks > 30) {
    throw new Error('VIDEO_TOO_LARGE');
  }

  const safeName = (file.name || 'preview.mp4').slice(0, 120);

  // Clean old chunks before writing new ones
  await deleteScenarioVideoChunks(scenarioId);

  for (let i = 0; i < totalChunks; i++) {
    const slice = base64.slice(i * VIDEO_CHUNK_CHARS, (i + 1) * VIDEO_CHUNK_CHARS);
    try {
      await setDoc(doc(db, 'scenarios', scenarioId, 'videoChunks', `chunk_${i}`), {
        index: i,
        totalChunks,
        mimeType: mime,
        fileName: safeName,
        data: slice,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `scenarios/${scenarioId}/videoChunks/chunk_${i}`);
    }
    onProgress?.(Math.min(98, Math.round(10 + ((i + 1) / totalChunks) * 88)));
  }

  const version = String(Date.now());
  const params = new URLSearchParams({
    chunks: String(totalChunks),
    mime,
    name: safeName.slice(0, 60),
    v: version,
  });
  const refUrl = `uploaded://${params.toString()}`;

  // Pre-populate local blob cache for instant playback
  const localBlobUrl = URL.createObjectURL(new Blob([buffer], { type: mime }));
  videoBlobCache.set(`${scenarioId}:${refUrl}`, localBlobUrl);
  onProgress?.(100);
  return refUrl;
}

export async function fetchScenarioVideoBlobUrl(
  scenarioId: string,
  videoPreviewUrl: string,
): Promise<string> {
  const cacheKey = `${scenarioId}:${videoPreviewUrl}`;
  const cached = videoBlobCache.get(cacheKey);
  if (cached) return cached;

  const parsed = parseUploadedVideoRef(videoPreviewUrl);
  if (!parsed) {
    throw new Error('Invalid uploaded video reference');
  }

  const persistedBlob = await readPersistentMediaBlob(`video:${cacheKey}`);
  if (persistedBlob) {
    const blobUrl = URL.createObjectURL(persistedBlob);
    videoBlobCache.set(cacheKey, blobUrl);
    return blobUrl;
  }

  try {
    const snap = await getDocs(query(collection(db, 'scenarios', scenarioId, 'videoChunks'), limit(35)));
    const chunks = snap.docs
      .map((d) => d.data() as { index: number; data: string; mimeType: string })
      .sort((a, b) => a.index - b.index);

    if (chunks.length === 0) {
      throw new Error('Video chunks not found');
    }

    const combinedBase64 = chunks.map((c) => c.data).join('');
    const blob = base64ToBlob(combinedBase64, chunks[0].mimeType || parsed.mimeType);
    await writePersistentMediaBlob(`video:${cacheKey}`, blob);
    const blobUrl = URL.createObjectURL(blob);
    videoBlobCache.set(cacheKey, blobUrl);
    return blobUrl;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `scenarios/${scenarioId}/videoChunks`);
  }
}

// ================= SITE BACKGROUND MUSIC UPLOAD / CHUNKED STORAGE =================

const AUDIO_CHUNK_CHARS = 480_000;
export const MAX_AUDIO_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_AUDIO_MIMES = [
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
] as const;

type AllowedAudioMime = (typeof ALLOWED_AUDIO_MIMES)[number];

const audioBlobCache = new Map<string, string>();

export function isUploadedAudioUrl(url?: string): boolean {
  return Boolean(url && url.startsWith('uploaded-audio://'));
}

export function parseUploadedAudioRef(url?: string): {
  chunks: number;
  mimeType: string;
  fileName: string;
  version: string;
} | null {
  if (!url || !url.startsWith('uploaded-audio://')) return null;
  try {
    const queryStr = url.slice('uploaded-audio://'.length);
    const params = new URLSearchParams(queryStr);
    const chunks = Number(params.get('chunks') || '0');
    const mimeType = params.get('mime') || 'audio/mpeg';
    const fileName = params.get('name') || 'song.mp3';
    const version = params.get('v') || '1';
    if (!Number.isFinite(chunks) || chunks < 1) return null;
    return { chunks, mimeType, fileName, version };
  } catch {
    return null;
  }
}

export async function deleteSiteMusicChunks(): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'settings', 'site', 'musicChunks'), limit(35)),
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch {
    // Non-fatal if no chunks exist
  }
}

export async function uploadSiteMusicChunks(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const lowerName = (file.name || '').toLowerCase();
  const normalizedType =
    file.type === 'audio/mp3'
      ? 'audio/mpeg'
      : file.type === 'audio/x-m4a' || file.type === 'audio/m4a'
      ? 'audio/mp4'
      : file.type === 'audio/x-wav'
      ? 'audio/wav'
      : file.type;

  const mime: AllowedAudioMime = ALLOWED_AUDIO_MIMES.includes(
    normalizedType as AllowedAudioMime,
  )
    ? (normalizedType as AllowedAudioMime)
    : lowerName.endsWith('.m4a') || lowerName.endsWith('.mp4')
    ? 'audio/mp4'
    : lowerName.endsWith('.ogg')
    ? 'audio/ogg'
    : lowerName.endsWith('.wav')
    ? 'audio/wav'
    : lowerName.endsWith('.webm')
    ? 'audio/webm'
    : 'audio/mpeg';

  if (file.size > MAX_AUDIO_FILE_BYTES) {
    throw new Error('AUDIO_TOO_LARGE');
  }

  onProgress?.(5);
  const buffer = await file.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);
  const totalChunks = Math.ceil(base64.length / AUDIO_CHUNK_CHARS);
  if (totalChunks < 1 || totalChunks > 30) {
    throw new Error('AUDIO_TOO_LARGE');
  }

  const safeName = (file.name || 'holiday-song.mp3').slice(0, 120);

  await deleteSiteMusicChunks();

  for (let i = 0; i < totalChunks; i++) {
    const slice = base64.slice(i * AUDIO_CHUNK_CHARS, (i + 1) * AUDIO_CHUNK_CHARS);
    try {
      await setDoc(doc(db, 'settings', 'site', 'musicChunks', `chunk_${i}`), {
        index: i,
        totalChunks,
        mimeType: mime,
        fileName: safeName,
        data: slice,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `settings/site/musicChunks/chunk_${i}`);
    }
    onProgress?.(Math.min(98, Math.round(10 + ((i + 1) / totalChunks) * 88)));
  }

  const version = String(Date.now());
  const params = new URLSearchParams({
    chunks: String(totalChunks),
    mime,
    name: safeName.slice(0, 60),
    v: version,
  });
  const refUrl = `uploaded-audio://${params.toString()}`;

  const localBlobUrl = URL.createObjectURL(new Blob([buffer], { type: mime }));
  audioBlobCache.set(refUrl, localBlobUrl);
  onProgress?.(100);
  return refUrl;
}

export async function fetchSiteMusicBlobUrl(musicUrl: string): Promise<string> {
  const cached = audioBlobCache.get(musicUrl);
  if (cached) return cached;

  const parsed = parseUploadedAudioRef(musicUrl);
  if (!parsed) {
    throw new Error('Invalid uploaded audio reference');
  }

  const persistedBlob = await readPersistentMediaBlob(`audio:${musicUrl}`);
  if (persistedBlob) {
    const blobUrl = URL.createObjectURL(persistedBlob);
    audioBlobCache.set(musicUrl, blobUrl);
    return blobUrl;
  }

  try {
    const snap = await getDocs(
      query(collection(db, 'settings', 'site', 'musicChunks'), limit(35)),
    );
    const chunks = snap.docs
      .map((d) => d.data() as { index: number; data: string; mimeType: string })
      .sort((a, b) => a.index - b.index);

    if (chunks.length === 0) {
      throw new Error('Audio chunks not found');
    }

    const combinedBase64 = chunks.map((c) => c.data).join('');
    const blob = base64ToBlob(combinedBase64, chunks[0].mimeType || parsed.mimeType);
    await writePersistentMediaBlob(`audio:${musicUrl}`, blob);
    const blobUrl = URL.createObjectURL(blob);
    audioBlobCache.set(musicUrl, blobUrl);
    return blobUrl;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'settings/site/musicChunks');
  }
}

// ================= CRM ORDERS =================

export async function fetchOrders(): Promise<OrderRecord[]> {
  try {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function fetchOrderPhotos(orderId: string): Promise<OrderPhotoRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders', orderId, 'media'), limit(10)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderPhotoRecord, 'id'>) }))
      .sort((a, b) => (a.id || '').localeCompare(b.id || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `orders/${orderId}/media`);
  }
}

export async function updateOrderCrmFields(
  orderId: string,
  updates: { status: OrderStatus; adminNotes: string; deliveryVideoUrl: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: updates.status,
      adminNotes: updates.adminNotes.slice(0, 2000),
      deliveryVideoUrl: updates.deliveryVideoUrl.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function deleteOrderWithPhoto(orderId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    try {
      const mediaSnap = await getDocs(query(collection(db, 'orders', orderId, 'media'), limit(10)));
      mediaSnap.docs.forEach((d) => batch.delete(d.ref));
    } catch {
      // Media docs may not exist; proceed to delete parent order
    }
    batch.delete(doc(db, 'orders', orderId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
  }
}
