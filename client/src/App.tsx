import { useEffect, useState } from 'react';
import { AppProvider, useApp, type Route } from './state/app.tsx';
import { Splash } from './screens/Splash.tsx';
import { HomeScreen } from './screens/HomeScreen.tsx';
import { GameDetailScreen, LibraryScreen } from './screens/LibraryScreen.tsx';
import { PartyScreen } from './screens/PartyScreen.tsx';
import { TableScreen } from './screens/TableScreen.tsx';
import { TrixTableScreen } from './screens/TrixTableScreen.tsx';
import { EstimationTableScreen } from './screens/EstimationTableScreen.tsx';
import { LeekhaTableScreen } from './screens/LeekhaTableScreen.tsx';
import { FourHundredTableScreen } from './screens/FourHundredTableScreen.tsx';
import { ProfileScreen } from './screens/ProfileScreen.tsx';
import { ClubsScreen, FriendsScreen, LeaderboardScreen } from './screens/SocialScreens.tsx';
import { EventsScreen } from './screens/EventsScreen.tsx';
import { ShopScreen } from './screens/ShopScreen.tsx';
import { MissionsScreen } from './screens/MissionsScreen.tsx';
import { Icon, Toasts, cx } from './ui/kit.tsx';
import { sfx } from './lib/sfx.ts';
import { Avatar } from './ui/Art.tsx';
import { StickerDock } from './components/TableChat.tsx';

const TABS: { name: Route['name']; label: string; icon: string; route: Route }[] = [
  { name: 'home', label: 'الرئيسية', icon: 'home', route: { name: 'home' } },
  { name: 'library', label: 'الألعاب', icon: 'cards', route: { name: 'library', cat: 'all' } },
  { name: 'friends', label: 'الأصدقاء', icon: 'friends', route: { name: 'friends' } },
  { name: 'events', label: 'الأحداث', icon: 'events', route: { name: 'events' } },
  { name: 'shop', label: 'المتجر', icon: 'shop', route: { name: 'shop' } },
];

function ScreenRouter() {
  const { route } = useApp();
  switch (route.name) {
    case 'home':
      return <HomeScreen />;
    case 'library':
      return <LibraryScreen />;
    case 'game':
      return <GameDetailScreen id={route.id} />;
    case 'party':
      return <PartyScreen gameId={route.gameId} code={route.code} />;
    case 'table':
      if (route.gameId === 'terks') {
        return <TrixTableScreen variantId={route.variantId} code={route.code} seatNames={route.seatNames} mode={route.mode} />;
      }
      if (route.gameId === 'estimation') {
        return <EstimationTableScreen variantId={route.variantId} code={route.code} seatNames={route.seatNames} mode={route.mode} />;
      }
      if (route.gameId === 'leekha') {
        return <LeekhaTableScreen variantId={route.variantId} code={route.code} seatNames={route.seatNames} mode={route.mode} />;
      }
      if (route.gameId === 'tarneeb400') {
        return <FourHundredTableScreen variantId={route.variantId} code={route.code} seatNames={route.seatNames} mode={route.mode} />;
      }
      return <TableScreen variantId={route.variantId} code={route.code} seatNames={route.seatNames} mode={route.mode} />;
    case 'profile':
      return <ProfileScreen />;
    case 'friends':
      return <FriendsScreen />;
    case 'clubs':
      return <ClubsScreen />;
    case 'events':
      return <EventsScreen />;
    case 'shop':
      return <ShopScreen />;
    case 'missions':
      return <MissionsScreen />;
    case 'leaderboard':
      return <LeaderboardScreen />;
    default:
      return <HomeScreen />;
  }
}

function Chrome() {
  const { route, go, back, canGoBack, data } = useApp();
  const isTable = route.name === 'table';
  const isTab = TABS.some((t) => t.name === route.name);
  const showBack = canGoBack && !isTab && !isTable;

  return (
    <>
      {showBack && (
        <button type="button" className="back-fab" onClick={() => { sfx.tap(); back(); }} aria-label="رجوع">
          <Icon name="back" />
        </button>
      )}
      {isTable && <StickerDock />}
      {!isTable && (
        <nav className="bottom-nav" aria-label="التنقل الرئيسي">
          {TABS.map((t) => {
            const active = route.name === t.name;
            return (
              <button key={t.name} type="button" className={cx('nav-btn', active && 'nav-active')} onClick={() => { sfx.tap(); go(t.route); }} aria-current={active ? 'page' : undefined}>
                <Icon name={t.icon} size={22} />
                <span>{t.label}</span>
              </button>
            );
          })}
          <button type="button" className={cx('nav-btn nav-profile', route.name === 'profile' && 'nav-active')} onClick={() => { sfx.tap(); go({ name: 'profile' }); }} aria-label="ملفي">
            <Avatar name={data.profile.name} size={26} />
            <span>ملفي</span>
          </button>
        </nav>
      )}
    </>
  );
}

function Shell() {
  const { route, data } = useApp();
  const [splash, setSplash] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setSplash(false), 1500);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className={cx('app-shell', route.name === 'table' && 'app-table', (data.settings.reduceMotion || data.settings.animations === false) && 'no-anim')}>
      {splash && <Splash />}
      <div className="screen-wrap" aria-hidden={splash ? true : undefined}>
        <ScreenRouter />
      </div>
      <Chrome />
      <Toasts />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
