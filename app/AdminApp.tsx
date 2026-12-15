'use client';

import { useEffect, useState } from 'react';
import { Bell, Bus, ChevronDown, Maximize, Menu, Minimize } from 'lucide-react';
import Login from './components/Login';
import Sidebar, { NAV } from './components/Sidebar';
import Bookings from './components/sections/Bookings';
import BusTypes from './components/sections/BusTypes';
import Dashboard from './components/sections/Dashboard';
import Faqs from './components/sections/Faqs';
import Fleet from './components/sections/Fleet';
import Settings from './components/sections/Settings';
import SiteContent from './components/sections/SiteContent';
import { logoutAction } from './lib/auth';
import { StoreProvider, useStore } from './lib/store';

// Sub-tabs inside the Fleet and Website sections; the first one opens by default.
const SUB_TABS: Record<string, { id: string; label: string }[]> = {
  fleet: [
    { id: 'buses', label: 'Buses' },
    { id: 'busTypes', label: 'Bus Types' },
  ],
  website: [
    { id: 'content', label: 'Content & Contact' },
    { id: 'faqs', label: 'FAQs' },
  ],
};

const SECTIONS = [...NAV.map((n) => n.id), 'settings'];

// Accepts "section" or "section/sub", e.g. "website/faqs". For bookings, sub is "list",
// "bus/<busId>" (that bus's 30-day calendar) or a booking id.
function parseView(view: string) {
  const [tab, ...rest] = view.split('/');
  const sub = rest.join('/');
  if (!SECTIONS.includes(tab)) return null;
  if (tab === 'bookings') return { tab, sub: decodeURIComponent(sub) };
  const subs = SUB_TABS[tab];
  return { tab, sub: subs ? (subs.some((s) => s.id === sub) ? sub : subs[0].id) : '' };
}

export default function AdminApp({ initialSignedIn }: { initialSignedIn: boolean }) {
  return (
    <StoreProvider>
      <Admin initialSignedIn={initialSignedIn} />
    </StoreProvider>
  );
}

function Admin({ initialSignedIn }: { initialSignedIn: boolean }) {
  const { data, ready, setData, reloadRemote, remoteError } = useStore();
  const [signedIn, setSignedIn] = useState(initialSignedIn);
  const [view, setView] = useState({ tab: 'dashboard', sub: '' });
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // The URL hash only exists in the browser, so it's read after hydration.
  useEffect(() => {
    // Follow the hash on load and when it changes (pasted links, back/forward).
    const sync = () => {
      const fromHash = parseView(window.location.hash.slice(1));
      if (fromHash) setView(fromHash);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const goTo = (target: string) => {
    const next = parseView(target);
    if (!next) return;
    setView(next);
    window.history.replaceState(null, '', `#${next.sub ? `${next.tab}/${next.sub}` : next.tab}`);
    window.scrollTo({ top: 0 });
  };
  const { tab, sub } = view;

  if (!ready)
    return (
      <div
        role="status"
        aria-live="polite"
        className="grid min-h-screen place-items-center bg-gradient-to-br from-brand-50 via-white to-peach"
      >
        <div className="flex flex-col items-center gap-5 animate-slide-up">
          <div className="relative grid size-20 place-items-center">
            <span className="absolute inset-0 rounded-2xl bg-brand-500/25 animate-ping" />
            <span className="absolute -inset-2 rounded-3xl border-2 border-brand-200 border-t-brand-500 animate-spin" />
            <span className="relative grid size-16 place-items-center rounded-2xl bg-brand-500 text-white shadow-lg shadow-brand-500/30">
              <Bus size={30} />
            </span>
          </div>
          <div className="text-center">
            <p className="font-serif text-xl font-semibold text-zinc-900">GM &amp; Dude Holidays</p>
            <p className="mt-1 text-sm text-zinc-500">Loading admin portal…</p>
          </div>
          <div className="h-1 w-40 overflow-hidden rounded-full bg-brand-100">
            <div className="h-full w-1/3 rounded-full bg-brand-500 animate-loading-bar" />
          </div>
        </div>
      </div>
    );

  if (!signedIn)
    return (
      <Login
        onLogin={() => {
          setSignedIn(true);
          reloadRemote(); // bookings need the new token
        }}
      />
    );

  const label = NAV.find((n) => n.id === tab)?.label ?? 'Settings';
  const pendingCount = data.bookings.filter((b) => b.status === 'PENDING').length;
  // Hamburger: opens the drawer on phones, collapses the sidebar on wider screens.
  const toggleMenu = () => (window.matchMedia('(max-width: 1023px)').matches ? setMenuOpen(true) : setCollapsed((c) => !c));
  const subs = SUB_TABS[tab];

  const iconBtn = 'relative grid size-10 place-items-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-brand-500';

  return (
    <div className="min-h-screen">
      <Sidebar
        currentTab={tab}
        setCurrentTab={goTo}
        admin={data.admin}
        onLogout={async () => {
          await logoutAction();
          setData((d) => ({ ...d, bookings: [] }));
          setSignedIn(false);
        }}
        pendingBookingsCount={pendingCount}
        isOpen={menuOpen}
        collapsed={collapsed}
        onClose={() => setMenuOpen(false)}
      />

      <div className={`flex min-h-screen flex-col overflow-x-clip bg-zinc-50/40 transition-[margin] duration-300 ${collapsed ? '' : 'lg:ml-60'}`}>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-zinc-100 bg-white/95 px-3 backdrop-blur sm:h-16 sm:gap-3 sm:px-5 lg:px-7">
          <button className={`${iconBtn} bg-zinc-100`} onClick={toggleMenu} aria-label="Toggle menu">
            <Menu size={20} />
          </button>
          <span className="ml-1 truncate text-base font-bold text-zinc-900 sm:ml-2 sm:text-lg">{label}</span>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <button className={iconBtn} onClick={() => goTo('bookings')} aria-label={`${pendingCount} pending bookings`} title="Pending bookings">
              <Bell size={20} />
              {pendingCount > 0 && (
                <span className="absolute top-1 right-1 grid h-[17px] min-w-[17px] place-items-center rounded-full border-2 border-white bg-red-600 px-1 text-[0.65rem] font-bold text-white">
                  {pendingCount}
                </span>
              )}
            </button>
            <button
              className={`${iconBtn} max-md:hidden`}
              onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
              aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
            >
              {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
            <button
              className="flex items-center gap-2.5 rounded-full p-1 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 sm:pr-2"
              onClick={() => goTo('settings')}
              title="Account & settings"
            >
              <span className="grid size-9 place-items-center rounded-full bg-brand-500 font-bold text-white">{data.admin.name.charAt(0)}</span>
              <span className="max-md:hidden">{data.admin.name}</span>
              <ChevronDown size={16} />
            </button>
          </div>
        </header>

        {subs && (
          <nav className="subtabs top-14 sm:top-16" aria-label={`${label} sections`}>
            {subs.map((s) => (
              <button key={s.id} className={sub === s.id ? 'active' : ''} onClick={() => goTo(`${tab}/${s.id}`)}>
                {s.label}
              </button>
            ))}
          </nav>
        )}

        <main className={`${tab === 'dashboard' ? 'w-full' : 'content'} animate-fade-in`} key={`${tab}/${sub}`}>
          {remoteError && (
            <div className="alert alert-error mx-auto flex max-w-5xl items-center justify-between gap-3">
              <span>Buses/bookings could not be loaded: {remoteError}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => reloadRemote()}>
                Retry
              </button>
            </div>
          )}
          {tab === 'dashboard' && <Dashboard goTo={goTo} />}
          {tab === 'bookings' && <Bookings bookingId={sub} goTo={goTo} />}
          {sub === 'buses' && <Fleet />}
          {sub === 'busTypes' && <BusTypes />}
          {sub === 'content' && <SiteContent />}
          {sub === 'faqs' && <Faqs />}
          {tab === 'settings' && <Settings />}
        </main>
      </div>
    </div>
  );
}
