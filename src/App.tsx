import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminPanel, type AdminTab } from './components/AdminPanel';
import { AmbientTreeBackdrop } from './components/AmbientTreeBackdrop';
import { ErrorBoundary } from './components/ErrorBoundary';
import { parsePayHash, PaymentPage, type ParsedPayLink } from './components/PaymentPage';
import { Storefront } from './components/Storefront';
import { DEFAULT_HEROES, DEFAULT_SCENARIOS, DEFAULT_SETTINGS } from './data/defaults';
import { fetchPublicCatalog } from './lib/catalogService';
import { auth } from './lib/firebase';
import type { HeroItem, Lang, ScenarioItem, SiteSettings } from './types';

const CATALOG_CACHE_KEY = 'sribna_kazka_live_catalog_v1';
const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes to conserve Firestore daily reads

interface CachedCatalog {
  settings: SiteSettings;
  scenarios: ScenarioItem[];
  heroes: HeroItem[];
  cachedAt?: number;
}

function readCachedCatalog(): CachedCatalog | null {
  try {
    const raw = window.localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedCatalog>;
    if (!parsed.settings || !Array.isArray(parsed.scenarios) || !Array.isArray(parsed.heroes)) {
      return null;
    }
    return {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      scenarios: parsed.scenarios,
      heroes: parsed.heroes,
      cachedAt: typeof parsed.cachedAt === 'number' ? parsed.cachedAt : 0,
    };
  } catch {
    return null;
  }
}

function writeCachedCatalog(data: CachedCatalog): void {
  try {
    window.localStorage.setItem(
      CATALOG_CACHE_KEY,
      JSON.stringify({ ...data, cachedAt: Date.now() }),
    );
  } catch {
    // Ignore storage quota limits (e.g., if many high-res data URLs are uploaded)
  }
}

type AppRoute = 'store' | 'admin' | 'pay';

function readRoute(): { route: AppRoute; payData: ParsedPayLink | null } {
  if (typeof window === 'undefined') return { route: 'store', payData: null };
  const hash = window.location.hash || '';
  if (hash.startsWith('#admin')) {
    return { route: 'admin', payData: null };
  }
  if (hash.startsWith('#pay')) {
    return { route: 'pay', payData: parsePayHash(hash) };
  }
  return { route: 'store', payData: null };
}

export default function App() {
  const [initialRoute] = useState(() => readRoute());
  const [lang, setLang] = useState<Lang>(() => initialRoute.payData?.lang || 'uk');
  const [view, setView] = useState<AppRoute>(initialRoute.route);
  const [payData, setPayData] = useState<ParsedPayLink | null>(initialRoute.payData);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('orders');
  const [adminInitialScenarioId, setAdminInitialScenarioId] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [initialCache] = useState<CachedCatalog | null>(() => readCachedCatalog());
  const [settings, setSettings] = useState<SiteSettings>(
    () => initialCache?.settings ?? DEFAULT_SETTINGS,
  );
  const [scenarios, setScenarios] = useState<ScenarioItem[]>(
    () => initialCache?.scenarios ?? [],
  );
  const [heroes, setHeroes] = useState<HeroItem[]>(() => initialCache?.heroes ?? []);
  const [catalogReady, setCatalogReady] = useState<boolean>(() => Boolean(initialCache));

  const refreshPublicCatalog = useCallback(async (force = false) => {
    if (
      !force &&
      initialCache &&
      initialCache.scenarios.length > 0 &&
      initialCache.cachedAt &&
      Date.now() - initialCache.cachedAt < CATALOG_CACHE_TTL_MS
    ) {
      setCatalogReady(true);
      return;
    }
    try {
      const data = await fetchPublicCatalog();
      setSettings(data.settings);
      setScenarios(data.scenarios);
      setHeroes(data.heroes);
      writeCachedCatalog({
        settings: data.settings,
        scenarios: data.scenarios,
        heroes: data.heroes,
      });
    } catch (err) {
      console.error('Failed to load catalog from Firestore, falling back to defaults:', err);
      setScenarios((prev) => (prev.length > 0 ? prev : DEFAULT_SCENARIOS.filter((s) => s.active)));
      setHeroes((prev) => (prev.length > 0 ? prev : DEFAULT_HEROES.filter((h) => h.active)));
    } finally {
      setCatalogReady(true);
    }
  }, [initialCache]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    refreshPublicCatalog(false);
  }, [refreshPublicCatalog]);

  useEffect(() => {
    const onHashChange = () => {
      const next = readRoute();
      setView(next.route);
      setPayData(next.payData);
      if (next.payData?.lang) {
        setLang(next.payData.lang);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openAdmin = (tab: AdminTab = 'orders', scenarioId?: string) => {
    setAdminInitialTab(tab);
    setAdminInitialScenarioId(scenarioId || null);
    window.location.hash = '#admin';
    setView('admin');
    window.scrollTo({ top: 0 });
  };

  const openStore = () => {
    setAdminInitialScenarioId(null);
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setView('store');
    setPayData(null);
    window.scrollTo({ top: 0 });
  };

  return (
    <ErrorBoundary>
      {view !== 'admin' && <AmbientTreeBackdrop />}
      {view === 'admin' ? (
        <AdminPanel
          lang={lang}
          onChangeLang={setLang}
          user={user}
          authReady={authReady}
          initialTab={adminInitialTab}
          initialScenarioId={adminInitialScenarioId}
          onBackToStore={openStore}
          onCatalogChanged={() => refreshPublicCatalog(true)}
        />
      ) : !catalogReady ? (
        <div className="relative z-[5] min-h-screen text-[#f8fafc] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#122247]/90 border border-[#f4c86a]/45 flex items-center justify-center mb-4 shadow-[0_0_32px_rgba(244,200,106,0.28)] animate-pulse backdrop-blur-sm">
            <svg viewBox="0 0 64 64" className="w-10 h-10" aria-hidden="true">
              <rect x="8" y="16" width="48" height="32" rx="6" fill="#f6e7c8" stroke="#e5a93c" strokeWidth="2.5" />
              <path d="M10 18l22 16 22-16" fill="none" stroke="#d98e2b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="32" cy="33" r="6" fill="#c83434" />
            </svg>
          </div>
          <p className="font-cartoon text-xl sm:text-2xl text-[#ffd56b]">
            {lang === 'ru' ? 'Открываем сказочное письмо…' : 'Відкриваємо казковий лист…'}
          </p>
        </div>
      ) : view === 'pay' && payData ? (
        <PaymentPage
          lang={lang}
          onChangeLang={setLang}
          settings={settings}
          payData={payData}
          onBackToStore={openStore}
        />
      ) : (
        <Storefront
          lang={lang}
          onChangeLang={setLang}
          settings={settings}
          scenarios={scenarios}
          heroes={heroes}
          onOpenAdmin={openAdmin}
        />
      )}
    </ErrorBoundary>
  );
}
