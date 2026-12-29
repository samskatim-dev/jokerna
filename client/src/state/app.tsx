import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadJson, saveJson } from '../lib/storage.ts';
import { setMuted } from '../lib/sfx.ts';
import type { GameCategory } from '../data/games.ts';
import type { Seat } from '@shared/index.ts';

export type Route =
  | { name: 'home' }
  | { name: 'library'; cat?: GameCategory | 'all' }
  | { name: 'game'; id: string }
  | { name: 'party'; gameId?: string; code?: string; inviteName?: string }
  | { name: 'table'; gameId: string; variantId?: string; code?: string; seatNames?: Partial<Record<Seat, string>>; mode?: 'solo' | 'party' }
  | { name: 'friends' }
  | { name: 'clubs' }
  | { name: 'events' }
  | { name: 'shop' }
  | { name: 'profile' }
  | { name: 'missions' }
  | { name: 'leaderboard' };

export interface Profile {
  name: string;
  handle: string;
  isGuest: boolean;
  joinedAt: string;
  level: number;
  xp: number;
  xpNext: number;
  coins: number;
  gems: number;
}

export interface AppSettings {
  sound: boolean;
  reduceMotion: boolean;
  /** أنيميشن جمع الورق ونقلها للفائز (بيتقفل للأجهزة الضعيفة). */
  animations: boolean;
}

export interface AppData {
  profile: Profile;
  settings: AppSettings;
  recent: string[];
  friends: string[];
  owned: string[];
  claimedMissions: string[];
  matchesPlayed: number;
  wins: number;
  lastRoomCode: string | null;
}

const STORAGE_KEY = 'jokerna:v2';

const DEFAULT_DATA: AppData = {
  profile: {
    name: 'ضيف جوكرنا',
    handle: 'guest',
    isGuest: true,
    joinedAt: new Date().toISOString(),
    level: 3,
    xp: 120,
    xpNext: 400,
    coins: 250,
    gems: 12,
  },
  settings: { sound: true, reduceMotion: false, animations: true },
  recent: [],
  friends: ['f1', 'f2', 'f3', 'f6'],
  owned: [],
  claimedMissions: [],
  matchesPlayed: 0,
  wins: 0,
  lastRoomCode: null,
};

function parseHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const parts = (path ?? '').split('/').filter(Boolean);
  const params = new URLSearchParams(query ?? '');
  const [p0, p1] = parts;
  switch (p0) {
    case 'library':
      return { name: 'library', cat: (params.get('cat') as GameCategory | 'all') ?? 'all' };
    case 'game':
      return p1 ? { name: 'game', id: p1 } : { name: 'home' };
    case 'party':
      return { name: 'party', gameId: p1, code: params.get('code') ?? undefined };
    case 'join':
      return p1 ? { name: 'party', gameId: 'tarneeb', code: p1.toUpperCase() } : { name: 'home' };
    case 'friends':
      return { name: 'friends' };
    case 'clubs':
      return { name: 'clubs' };
    case 'events':
      return { name: 'events' };
    case 'shop':
      return { name: 'shop' };
    case 'profile':
      return { name: 'profile' };
    case 'missions':
      return { name: 'missions' };
    case 'leaderboard':
      return { name: 'leaderboard' };
    default:
      return { name: 'home' };
  }
}

function hashFor(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'library':
      return `#/library${route.cat && route.cat !== 'all' ? `?cat=${route.cat}` : ''}`;
    case 'game':
      return `#/game/${route.id}`;
    case 'party':
      return `#/party/${route.gameId ?? 'tarneeb'}${route.code ? `?code=${route.code}` : ''}`;
    case 'table':
      return `#/game/${route.gameId}`;
    default:
      return `#/${route.name}`;
  }
}

interface AppContextValue {
  data: AppData;
  update: (patch: Partial<AppData>) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  route: Route;
  go: (route: Route) => void;
  back: () => void;
  canGoBack: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => {
    const stored = loadJson<Partial<AppData>>(STORAGE_KEY, {});
    return {
      ...DEFAULT_DATA,
      ...stored,
      settings: { ...DEFAULT_DATA.settings, ...(stored.settings ?? {}) },
      profile: { ...DEFAULT_DATA.profile, ...(stored.profile ?? {}) },
    };
  });
  const [stack, setStack] = useState<Route[]>(() => [parseHash()]);

  useEffect(() => {
    saveJson(STORAGE_KEY, data);
  }, [data]);

  useEffect(() => {
    setMuted(!data.settings.sound);
  }, [data.settings.sound]);

  useEffect(() => {
    const onHash = () => {
      setStack([parseHash()]);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const route = stack[stack.length - 1];

  const go = useCallback((next: Route) => {
    setStack((prev) => [...prev, next]);
    try {
      window.history.replaceState(null, '', hashFor(next));
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0 });
  }, []);

  const back = useCallback(() => {
    setStack((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.slice(0, -1);
      try {
        window.history.replaceState(null, '', hashFor(next[next.length - 1]));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const update = useCallback((patch: Partial<AppData>) => {
    setData((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setData((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({ data, update, updateProfile, updateSettings, route, go, back, canGoBack: stack.length > 1 }),
    [data, update, updateProfile, updateSettings, route, go, back, stack.length],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext<AppContextValue | null>(AppContext);
  if (!ctx) throw new Error('useApp outside AppProvider');
  return ctx;
}

/** استدعاء يشتغل مرة وحدة بس عند أول تركيب (ضد StrictMode double-mount). */
export function useOnce(fn: () => void): void {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    fn();
  });
}
