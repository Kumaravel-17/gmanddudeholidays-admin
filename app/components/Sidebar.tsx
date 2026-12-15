'use client';

import { BusFront, ClipboardList, ExternalLink, Globe, House, LogOut, Settings, X } from 'lucide-react';
import { AdminUser } from '../lib/types';

// Four top-level sections; Fleet and Website have sub-tabs, Settings opens from the profile card.
export const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: House },
  { id: 'bookings', label: 'Bookings', icon: ClipboardList },
  { id: 'fleet', label: 'Fleet', icon: BusFront },
  { id: 'website', label: 'Website', icon: Globe },
];

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  admin: AdminUser;
  onLogout: () => void;
  pendingBookingsCount: number;
  isOpen: boolean; // drawer open (below lg)
  collapsed: boolean; // hidden on desktop (lg and up)
  onClose: () => void;
}

const navItem =
  'relative flex w-full items-center cursor-pointer justify-between gap-2 rounded-xl px-3.5 py-3 text-[0.92rem] font-medium transition-colors';

export default function Sidebar({
  currentTab,
  setCurrentTab,
  admin,
  onLogout,
  pendingBookingsCount,
  isOpen,
  collapsed,
  onClose,
}: SidebarProps) {
  const badges: Record<string, number> = { bookings: pendingBookingsCount };
  const websiteUrl = process.env.NEXT_PUBLIC_WEBSITE_URL ?? 'http://localhost:3000';

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px] lg:hidden" onClick={onClose} />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-zinc-200 bg-white transition-transform duration-300 ${
          isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        } ${collapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0 lg:shadow-none'}`}
      >
        <div className="flex items-center justify-between px-5 pt-6 pb-5">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-brand-100 text-brand-500">
              <BusFront size={24} />
            </span>
            <div>
              <div className="font-serif text-lg leading-tight font-bold text-zinc-900">GM &amp; Dude</div>
              <div className="text-xs font-bold tracking-wide text-brand-500 uppercase">Admin Portal</div>
            </div>
          </div>
          <button
            className="grid size-8 place-items-center rounded-lg border border-zinc-200 text-zinc-500 hover:border-brand-500 hover:text-brand-500 lg:hidden"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
          {NAV.map(({ id, label, icon: Icon }) => {
            const active = currentTab === id;
            return (
              <button
                key={id}
                className={`${navItem} ${active ? 'bg-brand-50 font-semibold text-brand-500' : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'}`}
                onClick={() => {
                  setCurrentTab(id);
                  onClose();
                }}
              >
                {active && <span className="absolute inset-y-0 -left-3 w-[3px] rounded-r bg-brand-500" />}
                <span className="flex items-center gap-3.5">
                  <Icon size={19} />
                  {label}
                </span>
                {badges[id] > 0 && (
                  <span className="grid h-[22px] min-w-[22px] place-items-center rounded-full bg-brand-500 px-1.5 text-xs font-bold text-white">
                    {badges[id]}
                  </span>
                )}
              </button>
            );
          })}
          <a className={`${navItem} text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900`} href={websiteUrl} target="_blank" rel="noopener noreferrer">
            <span className="flex items-center gap-3.5">
              <ExternalLink size={19} />
              View website
            </span>
          </a>
        </nav>

        <div className="border-t border-zinc-100 p-4 pb-5">
          <button
            className={`mb-3.5 flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
              currentTab === 'settings' ? 'border-brand-200 bg-brand-50' : 'border-transparent hover:border-brand-200 hover:bg-brand-50'
            }`}
            onClick={() => {
              setCurrentTab('settings');
              onClose();
            }}
            title="Account & settings"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-500 font-bold text-white">{admin.name.charAt(0)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-zinc-900">{admin.name}</span>
              <span className="block text-xs text-zinc-500 capitalize">{admin.role.replace('_', ' ').toLowerCase()}</span>
            </span>
            <Settings size={16} className="shrink-0 text-zinc-400" />
          </button>
          <button
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-brand-100 bg-brand-50 text-sm font-semibold text-brand-500 transition-colors hover:bg-brand-100"
            onClick={onLogout}
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>
    </>
  );
}
