import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminPanel, type AdminTab } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Storefront } from './components/Storefront';
import { DEFAULT_HEROES, DEFAULT_SCENARIOS, DEFAULT_SETTINGS } from './data/defaults';
import { fetchPublicCatalog } from './lib/catalogService';
import { auth } from './lib/firebase';
import type { HeroItem, Lang, ScenarioItem, SiteSettings } from './types';

function readIsAdminRoute(): boolean {
  return typeof window !== 'undefined' && window.location.hash.startsWith('#admin');
}

export default function App() {
  const [lang, setLang] = useState<Lang>('uk');
  const [view, setView] = useState<'store' | 'admin'>(() =>
    readIsAdminRoute() ? 'admin' : 'store',
  );
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('orders');
  const [adminInitialScenarioId, setAdminInitialScenarioId] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [scenarios, setScenarios] = useState<ScenarioItem[]>(DEFAULT_SCENARIOS);
  const [heroes, setHeroes] = useState<HeroItem[]>(DEFAULT_HEROES);

  const refreshPublicCatalog = useCallback(async () => {
    try {
      const data = await fetchPublicCatalog();
      setSettings(data.settings);
      setScenarios(data.scenarios);
      setHeroes(data.heroes);
    } catch (err) {
      console.error('Failed to load catalog from Firestore, keeping defaults:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    refreshPublicCatalog();
  }, [refreshPublicCatalog]);

  useEffect(() => {
    const onHashChange = () => {
      setView(readIsAdminRoute() ? 'admin' : 'store');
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
    window.scrollTo({ top: 0 });
  };

  return (
    <ErrorBoundary>
      {view === 'admin' ? (
        <AdminPanel
          lang={lang}
          onChangeLang={setLang}
          user={user}
          authReady={authReady}
          initialTab={adminInitialTab}
          initialScenarioId={adminInitialScenarioId}
          onBackToStore={openStore}
          onCatalogChanged={refreshPublicCatalog}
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
