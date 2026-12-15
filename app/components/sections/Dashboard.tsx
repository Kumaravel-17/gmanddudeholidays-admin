'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bus,
  BusFront,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  IndianRupee,
  Info,
  PieChart,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { datesOverlap, inr, tripDays, useStore } from '../../lib/store';
import { Booking, BookingActivity, BookingStatus } from '../../lib/types';

const DAY = 86_400_000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shortDate = (d: Date) => d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }).replace(/(\d+) (\w+)/, '$2 $1');

// Chart / donut colours (SVG needs raw values). Same as brand-500 / brand-300 in globals.css.
const ORANGE = '#f47920';
const PEACH = '#fbbf8a';
const STATUS_COLORS: Record<BookingStatus, string> = {
  PENDING: ORANGE,
  CONFIRMED: PEACH,
  COMPLETED: '#c7c7cc',
  CANCELLED: '#e9e9ec',
};

const RANGES = [
  { days: 7, label: 'Last 7 Days', buckets: 7 },
  { days: 30, label: 'Last 30 Days', buckets: 7 },
  { days: 90, label: 'Last 90 Days', buckets: 9 },
];

// Shared class strings
const card = 'min-w-0 rounded-2xl border border-zinc-100 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_4px_18px_rgba(0,0,0,0.035)] sm:p-5';
const cardHead = 'mb-3 flex items-center justify-between gap-3 sm:mb-4';
const cardTitle = 'flex items-center gap-2 text-base font-bold whitespace-nowrap text-zinc-900 sm:gap-3 sm:text-[1.08rem]';
const headIcon = 'size-5 shrink-0 text-brand-500 sm:size-6';

// "↑ 12% from last month": the last 30 days against the 30 before.
function trend(now: number, prev: number) {
  if (prev === 0) return now > 0 ? { up: true, text: 'New', note: 'this month' } : { up: true, text: '0%', note: 'from last month' };
  const pct = Math.round(((now - prev) / prev) * 100);
  return { up: pct >= 0, text: `${Math.abs(pct)}%`, note: 'from last month' };
}

function timeAgo(at: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  const months = Math.round(days / 30);
  return `${months} month${months > 1 ? 's' : ''} ago`;
}

function activityTitle(a: BookingActivity) {
  if (a.kind === 'CREATED') return 'New booking received';
  if (a.kind === 'STATUS' && a.text.endsWith('completed')) return 'Trip completed';
  if (a.kind === 'STATUS' && a.text.endsWith('confirmed')) return 'Booking confirmed';
  if (a.kind === 'STATUS' && a.text.endsWith('cancelled')) return 'Booking cancelled';
  if (a.kind === 'PAYMENT') return 'Payment updated';
  if (a.kind === 'NOTE') return 'Note added';
  return a.text;
}

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const tripDate = (d: string) =>
  new Date(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(/^(\w+)/, '$1,');

export default function Dashboard({ goTo }: { goTo: (tab: string) => void }) {
  const { data } = useStore();
  const { bookings, buses } = data;

  const now = new Date();
  const today = iso(now);
  const inWindow = (s: string, fromDays: number, toDays: number) => {
    const t = new Date(s).getTime();
    return t > now.getTime() - toDays * DAY && t <= now.getTime() - fromDays * DAY;
  };

  const live = bookings.filter((b) => b.status !== 'CANCELLED');
  const sumRev = (list: Booking[]) => list.reduce((s, b) => s + (b.totalAmount ?? 0), 0);
  const revenue = sumRev(live);
  const bookingTrend = trend(
    bookings.filter((b) => inWindow(b.createdAt, 0, 30)).length,
    bookings.filter((b) => inWindow(b.createdAt, 30, 60)).length,
  );
  const revenueTrend = trend(sumRev(live.filter((b) => inWindow(b.createdAt, 0, 30))), sumRev(live.filter((b) => inWindow(b.createdAt, 30, 60))));

  const active = buses.filter((b) => b.status === 'ACTIVE').length;
  const maintenance = buses.filter((b) => b.status === 'MAINTENANCE').length;
  const outToday = live.filter((b) => b.status !== 'COMPLETED' && datesOverlap(b, { date: today, endDate: today }));
  const upcoming = bookings
    .filter((b) => (b.endDate || b.date) >= today && (b.status === 'CONFIRMED' || b.status === 'PENDING'))
    .sort((a, b) => a.date.localeCompare(b.date));
  const bus = (id: string) => buses.find((b) => b.id === id);

  const byStatus = (['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const).map((s) => ({
    status: s,
    count: bookings.filter((b) => b.status === s).length,
  }));

  const activity = bookings
    .flatMap((b) => b.activity.map((a) => ({ ...a, booking: b })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 4);

  return (
    <div className="pb-8">
      {/* Welcome banner: peach background, the bus art fills it (fades in from the left on wide screens) */}
      <section className="relative overflow-hidden bg-gradient-to-r from-brand-50 via-[#fff0e4] to-peach px-4 pt-5 pb-[190px] sm:px-5 sm:pt-8 sm:pb-[230px] md:min-h-[220px] md:pt-10 md:pb-8 lg:px-7">
        <div
          aria-hidden
          className="absolute inset-0 bg-[url('/images/dashboard-banner.jpg')] bg-[length:auto_215px] bg-[position:36%_100%] bg-no-repeat sm:bg-[length:auto_255px] sm:bg-[position:30%_100%] md:left-[42%] md:bg-cover md:bg-[position:100%_100%] md:[mask-image:linear-gradient(90deg,transparent,#000_25%)]"
        />
        {/* Phones: the text sits on plain peach at the top, the full bus shows below it */}
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,var(--color-peach)_0%,var(--color-peach)_38%,transparent_58%)] md:hidden" />

        <div className="relative z-10 max-w-xl md:max-w-[55%] xl:max-w-xl">
          <h1 className="font-serif text-[1.4rem] leading-tight font-extrabold tracking-tight text-zinc-900 sm:text-3xl xl:text-[2.4rem]">
            Welcome back, {data.admin.name}!
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 sm:text-base">Here&apos;s what&apos;s happening with your travel platform today.</p>
          <span className="mt-3 block h-[3px] w-14 rounded bg-brand-500 sm:mt-4 sm:w-[72px]" />
        </div>
        <div className="relative z-10 mt-3 inline-flex items-center gap-2 rounded-lg bg-white/60 px-2.5 py-1 text-xs font-medium text-zinc-700 backdrop-blur md:absolute md:top-4 md:right-5 md:mt-0 md:text-[0.8rem] lg:right-7">
          <CalendarDays size={15} />
          {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '')}
        </div>
      </section>

      <div className="space-y-3.5 px-3 pt-4 sm:space-y-5 sm:px-5 sm:pt-6 lg:px-7">
        {/* Stat cards */}
        <div className="grid grid-cols-2 gap-2.5 max-[359px]:grid-cols-1 sm:gap-4 xl:grid-cols-4">
          <StatCard
            onClick={() => goTo('bookings')}
            icon={<CalendarCheck className="size-5 sm:size-[22px]" />}
            label="Total Bookings"
            value={bookings.length}
            note={<TrendNote t={bookingTrend} />}
            decor={<MiniBars />}
          />
          <StatCard
            onClick={() => goTo('bookings')}
            icon={<IndianRupee className="size-5 sm:size-[22px]" />}
            label="Booking Revenue"
            value={inr(revenue)}
            note={<TrendNote t={revenueTrend} />}
            decor={<MiniBars />}
          />
          <StatCard
            onClick={() => goTo('fleet')}
            icon={<BusFront className="size-5 sm:size-[22px]" />}
            label="Active Buses"
            value={`${active}/${buses.length}`}
            note={
              <span className="inline-flex items-center gap-1.5 text-orange-600">
                <span className="size-2 rounded-full bg-green-600" /> {maintenance} In Maintenance
              </span>
            }
            decor={<GhostBus />}
          />
          <StatCard
            onClick={() => goTo('bookings')}
            icon={<BusFront className="size-5 sm:size-[22px]" />}
            label="Buses out today"
            value={outToday.length}
            note={
              <span className="inline-flex items-center gap-1 text-blue-700">
                <Info size={13} /> {upcoming.length} trip{upcoming.length === 1 ? '' : 's'} scheduled
              </span>
            }
            decor={<GhostBus />}
          />
        </div>

        {/* Chart + status */}
        <div className="grid gap-3.5 sm:gap-5 xl:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
          <div className={card}>
            <BookingOverview bookings={bookings} />
          </div>

          <div className={card}>
            <div className={cardHead}>
              <h2 className={cardTitle}>
                <PieChart className={headIcon} /> Booking by Status
              </h2>
            </div>
            <div className="flex items-center justify-around gap-4 py-1 max-[359px]:flex-col sm:gap-6 sm:py-3">
              <Donut parts={byStatus.map((s) => ({ value: s.count, color: STATUS_COLORS[s.status] }))} total={bookings.length} />
              <ul className="grid min-w-0 flex-1 gap-3 sm:max-w-52 sm:gap-4">
                {byStatus.map(({ status, count }) => (
                  <li key={status}>
                    <button
                      className="grid w-full grid-cols-[12px_1fr_auto] items-center gap-2.5 text-left text-sm text-zinc-800 hover:text-brand-500 sm:grid-cols-[15px_1fr_auto] sm:gap-3 sm:text-[0.92rem]"
                      onClick={() => goTo('bookings')}
                    >
                      <span className="size-3 rounded-full sm:size-[15px]" style={{ background: STATUS_COLORS[status] }} />
                      {titleCase(status)}
                      <strong className="font-bold text-zinc-900">{count}</strong>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Upcoming trips + recent activity */}
        <div className="grid gap-3.5 sm:gap-5 xl:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
          <div className={card}>
            <div className={cardHead}>
              <h2 className={cardTitle}>
                <Bus className={headIcon} /> Upcoming Trips
              </h2>
              <button
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-brand-500 sm:text-[0.92rem]"
                onClick={() => goTo('bookings')}
              >
                View all <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>

            {upcoming.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No upcoming trips.</p>
            ) : (
              <>
                {/* Phones: one card per trip */}
                <ul className="grid gap-2.5 md:hidden">
                  {upcoming.slice(0, 5).map((b) => (
                    <li key={b.id}>
                      <button
                        className="flex w-full items-center gap-3 rounded-xl border border-zinc-200 p-2.5 text-left transition-colors hover:border-brand-200 hover:bg-brand-50"
                        onClick={() => goTo(`bookings/${b.id}`)}
                      >
                        <BusThumb src={bus(b.busId)?.imageUrl ?? undefined} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-zinc-900">
                            {b.from} → {b.to}
                          </span>
                          <span className="block truncate text-xs text-zinc-500">
                            {tripDate(b.date)} · {tripDays(b)} Day{tripDays(b) > 1 ? 's' : ''}
                          </span>
                          <span className="block truncate text-xs text-zinc-600 uppercase">
                            {b.customerName} · {bus(b.busId)?.name ?? b.busId}
                          </span>
                        </span>
                        <StatusPill status={b.status} />
                      </button>
                    </li>
                  ))}
                </ul>

                {/* Tablets and up: table */}
                <div className="overflow-x-auto max-md:hidden">
                  <table className="w-full border-separate border-spacing-0 text-sm">
                    <thead>
                      <tr className="text-left text-[0.68rem] font-semibold tracking-wide text-zinc-700 uppercase">
                        <th className="rounded-l-xl bg-zinc-100/70 py-3 pl-3" aria-label="Bus photo" />
                        <th className="bg-zinc-100/70 px-3 py-3">Date</th>
                        <th className="bg-zinc-100/70 px-3 py-3">Customer</th>
                        <th className="bg-zinc-100/70 px-3 py-3">Bus</th>
                        <th className="bg-zinc-100/70 px-3 py-3">Trip</th>
                        <th className="rounded-r-xl bg-zinc-100/70 px-3 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {upcoming.slice(0, 5).map((b) => (
                        <tr
                          key={b.id}
                          className="cursor-pointer [&>td]:border-b [&>td]:border-zinc-100 last:[&>td]:border-0 hover:[&>td]:bg-brand-50"
                          onClick={() => goTo(`bookings/${b.id}`)}
                        >
                          <td className="w-20 py-3 pl-4">
                            <BusThumb src={bus(b.busId)?.imageUrl ?? undefined} />
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-semibold whitespace-nowrap text-zinc-900">{tripDate(b.date)}</div>
                            <div className="text-xs text-zinc-500">
                              {tripDays(b)} Day{tripDays(b) > 1 ? 's' : ''}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-medium uppercase">{b.customerName}</td>
                          <td className="px-3 py-3">{bus(b.busId)?.name ?? b.busId}</td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {b.from} → {b.to}
                          </td>
                          <td className="px-3 py-3">
                            <StatusPill status={b.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className={card}>
            <div className={cardHead}>
              <h2 className={cardTitle}>
                <Zap className={headIcon} fill="currentColor" /> Recent Activity
              </h2>
            </div>
            {activity.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No activity yet.</p>
            ) : (
              <ul>
                {activity.map((a, i) => (
                  <li key={a.id} className="relative">
                    {i < activity.length - 1 && <span className="absolute top-7 -bottom-2 left-[6px] w-px bg-zinc-200" />}
                    <button
                      className="group grid w-full grid-cols-[13px_1fr_auto] items-center gap-3 py-2 text-left text-sm sm:gap-4 sm:text-[0.9rem]"
                      onClick={() => goTo(`bookings/${a.booking.id}`)}
                      title={`${a.booking.id} · ${a.booking.customerName} — ${a.text}`}
                    >
                      <span
                        className={`size-[13px] rounded-full ${a.kind === 'CREATED' ? 'bg-brand-500' : a.kind === 'STATUS' ? 'bg-zinc-400' : 'bg-zinc-600'}`}
                      />
                      <span className="truncate text-zinc-800 group-hover:text-brand-500">{activityTitle(a)}</span>
                      <span className="text-xs whitespace-nowrap text-zinc-500">{timeAgo(a.at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  onClick,
  icon,
  label,
  value,
  note,
  decor,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  note: React.ReactNode;
  decor: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="relative flex flex-col items-start gap-2.5 overflow-hidden rounded-2xl border border-zinc-100 bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03),0_6px_20px_rgba(0,0,0,0.05)] transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_20px_40px_-12px_rgba(244,121,32,0.2)] sm:flex-row sm:gap-4 sm:p-5"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-500 sm:size-12">{icon}</span>
      <span className="relative z-10 grid min-w-0 gap-0.5">
        <span className="text-xs font-medium text-zinc-900 sm:text-[0.9rem]">{label}</span>
        <span className="text-xl leading-tight font-extrabold whitespace-nowrap text-zinc-900 sm:text-[1.6rem] 2xl:text-[1.75rem]">{value}</span>
        <span className="text-[0.68rem] text-zinc-500 sm:text-xs">{note}</span>
      </span>
      <span className="pointer-events-none absolute top-3.5 right-3 opacity-80 sm:top-4 sm:right-4 2xl:top-auto 2xl:bottom-4">{decor}</span>
    </button>
  );
}

function TrendNote({ t }: { t: { up: boolean; text: string; note: string } }) {
  const Icon = t.up ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Icon size={13} strokeWidth={3} className={t.up ? 'text-green-600' : 'text-red-600'} />
      <b className={t.up ? 'text-green-600' : 'text-red-600'}>{t.text}</b> {t.note}
    </span>
  );
}

function MiniBars() {
  return (
    <span className="flex h-8 items-end gap-[3px] 2xl:h-12 2xl:gap-1" aria-hidden>
      {[38, 55, 48, 72, 92].map((h, i) => (
        <span key={i} className="w-1.5 rounded-t-sm bg-gradient-to-t from-[#fde3cd] to-[#fbc69a] 2xl:w-2.5" style={{ height: `${h}%` }} />
      ))}
    </span>
  );
}

function GhostBus() {
  return <Bus className="size-10 fill-brand-50 text-[#fbd3b0] 2xl:size-20" strokeWidth={1.2} aria-hidden />;
}

function BusThumb({ src }: { src?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="size-12 shrink-0 rounded-full object-cover object-[center_60%] ring-2 ring-brand-200 ring-offset-2 ring-offset-white shadow-sm sm:size-14"
      src={src}
      alt=""
    />
  ) : (
    <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-500 ring-2 ring-brand-200 ring-offset-2 ring-offset-white sm:size-14">
      <Bus size={18} />
    </span>
  );
}

function StatusPill({ status }: { status: BookingStatus }) {
  const tone = status === 'PENDING' ? 'bg-brand-100 text-brand-500' : status === 'CONFIRMED' ? 'bg-green-50 text-green-700' : 'bg-zinc-100 text-zinc-600';
  return <span className={`inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-semibold sm:px-4 sm:py-1.5 sm:text-[0.8rem] ${tone}`}>{titleCase(status)}</span>;
}

function Donut({ parts, total }: { parts: { value: number; color: string }[]; total: number }) {
  const r = 62;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="relative size-32 shrink-0 sm:size-40 xl:size-36 2xl:size-44">
      <svg viewBox="0 0 180 180" className="size-full">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#f1f1f3" strokeWidth="34" />
        {total > 0 &&
          parts.map((p, i) => {
            const len = (p.value / total) * c;
            const el = (
              <circle
                key={i}
                cx="90"
                cy="90"
                r={r}
                fill="none"
                stroke={p.color}
                strokeWidth="34"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 90 90)"
                className="transition-[stroke-dasharray] duration-700"
              />
            );
            offset += len;
            return el;
          })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <strong className="text-2xl leading-none font-extrabold text-zinc-900 sm:text-[2rem]">{total}</strong>
        <span className="text-xs text-zinc-600 sm:text-sm">Total</span>
      </div>
    </div>
  );
}

function BookingOverview({ bookings }: { bookings: Booking[] }) {
  const [rangeIdx, setRangeIdx] = useState(1);
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const range = RANGES[rangeIdx];

  // Draw at the real pixel width so text and dots keep their size on any screen.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Split the range into equal buckets; each point is the bookings received (and their value) in it.
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const span = (range.days * DAY) / range.buckets;
  const points = Array.from({ length: range.buckets }, (_, i) => {
    const to = end.getTime() - (range.buckets - 1 - i) * span;
    const from = to - span;
    const inBucket = bookings.filter((b) => {
      const t = new Date(b.createdAt).getTime();
      return t > from && t <= to;
    });
    return {
      label: shortDate(new Date(to)),
      bookings: inBucket.length,
      revenue: inBucket.filter((b) => b.status !== 'CANCELLED').reduce((s, b) => s + (b.totalAmount ?? 0), 0),
    };
  });

  const maxB = Math.max(...points.map((p) => p.bookings));
  const yMax = Math.max(10, Math.ceil((maxB * 1.2) / 2) * 2);
  const maxRev = Math.max(...points.map((p) => p.revenue), 1);

  const H = W < 480 ? 210 : 260;
  // On narrow charts only every other date label fits.
  const showLabel = (i: number) => W >= 560 || i % 2 === 0 || i === points.length - 1;
  const L = 30;
  const R = 12;
  const T = 16;
  const B = 30;
  const x = (i: number) => L + 14 + (i * (W - L - R - 28)) / (points.length - 1);
  const y = (v: number) => T + (H - T - B) * (1 - v / yMax);
  // Revenue is drawn on its own scale, peaking a little below the bookings peak.
  const yRev = (v: number) => y((v / maxRev) * Math.max(maxB, 1) * 0.72);

  const line = (f: (i: number) => number) => points.map((_, i) => `${i ? 'L' : 'M'}${x(i)},${f(i)}`).join(' ');
  const bLine = line((i) => y(points[i].bookings));
  const rLine = line((i) => yRev(points[i].revenue));
  const base = y(0);
  const area = `${bLine} L${x(points.length - 1)},${base} L${x(0)},${base} Z`;
  const ticks = Array.from({ length: 6 }, (_, i) => (yMax / 5) * i);
  const slot = (W - L - R) / points.length;

  return (
    <>
      <div className={cardHead}>
        <h2 className={cardTitle}>
          <TrendingUp className={headIcon} /> Booking Overview
        </h2>
        <div className="relative">
          <button
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-semibold whitespace-nowrap text-zinc-900 hover:border-brand-500 sm:h-9 sm:gap-2.5 sm:px-3.5 sm:text-[0.82rem]"
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={open}
          >
            {range.label} <ChevronDown size={15} />
          </button>
          {open && (
            <ul role="listbox" className="absolute top-full right-0 z-20 mt-1.5 min-w-40 rounded-xl border border-zinc-200 bg-white p-1 shadow-xl">
              {RANGES.map((r, i) => (
                <li key={r.days}>
                  <button
                    className={`w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-brand-50 hover:text-brand-500 ${i === rangeIdx ? 'bg-brand-50 font-semibold text-brand-500' : ''}`}
                    onClick={() => {
                      setRangeIdx(i);
                      setOpen(false);
                    }}
                  >
                    {r.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div ref={box}>
        <div className="mb-1 flex justify-end gap-4 text-xs font-medium text-zinc-800 sm:gap-5">
          <span className="inline-flex items-center gap-1.5">
            <i className="size-[11px] rounded-full bg-brand-500" /> Bookings
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="size-[11px] rounded-full bg-brand-300" /> Revenue (₹)
          </span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block w-full overflow-visible" onMouseLeave={() => setHover(null)}>
          <defs>
            <linearGradient id="gBook" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ORANGE} stopOpacity="0.16" />
              <stop offset="100%" stopColor={ORANGE} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="stroke-zinc-200/80" />
              <text x={L - 10} y={y(t) + 4} textAnchor="end" className="fill-zinc-700 text-xs font-medium">
                {t}
              </text>
            </g>
          ))}
          {points.map((p, i) => (
            <g key={i}>
              <line x1={x(i)} x2={x(i)} y1={T} y2={base} className="stroke-zinc-100" />
              {showLabel(i) && (
                <text x={x(i)} y={H - 6} textAnchor="middle" className="fill-zinc-700 text-xs font-medium">
                  {p.label}
                </text>
              )}
            </g>
          ))}
          <path d={area} fill="url(#gBook)" />
          <path d={rLine} fill="none" stroke={PEACH} strokeWidth="2.5" strokeLinejoin="round" />
          <path d={bLine} fill="none" stroke={ORANGE} strokeWidth="2.5" strokeLinejoin="round" />
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={x(i)} cy={yRev(p.revenue)} r="5" fill="#fff" stroke={PEACH} strokeWidth="2.5" />
              <circle cx={x(i)} cy={y(p.bookings)} r="5" fill="#fff" stroke={ORANGE} strokeWidth="2.5" />
              <rect x={x(i) - slot / 2} y={T} width={slot} height={base - T} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
            </g>
          ))}
          {hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={T} y2={base} stroke={ORANGE} strokeDasharray="3 3" />
              <g transform={`translate(${Math.min(Math.max(x(hover) - 70, L), W - R - 140)}, ${T})`}>
                <rect width="140" height="58" rx="8" className="fill-zinc-900/90" />
                <text x="12" y="20" className="fill-white text-xs font-bold">
                  {points[hover].label}
                </text>
                <text x="12" y="37" className="fill-zinc-200 text-[11px]">
                  Bookings: {points[hover].bookings}
                </text>
                <text x="12" y="51" className="fill-zinc-200 text-[11px]">
                  Revenue: {inr(points[hover].revenue)}
                </text>
              </g>
            </g>
          )}
        </svg>
      </div>
    </>
  );
}
