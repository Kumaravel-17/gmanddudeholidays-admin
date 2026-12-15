'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bus,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  LayoutGrid,
  List,
  MessageCircle,
  NotebookPen,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  SearchX,
  Route as RouteIcon,
  Trash2,
} from 'lucide-react';
import {
  datesOverlap,
  digits,
  formatDate,
  formatDateRange,
  formatDateTime,
  inr,
  tripDays,
  useStore,
} from '../../lib/store';
import { ActivityKind, Booking, BOOKING_STATUSES, BookingStatus, ApiBus as BusInfo, PAYMENT_STATUSES, PaymentStatus } from '../../lib/types';
import { addBookingNote, createBooking, deleteBooking, updateBooking } from '../../lib/bookings';
import { AddButton, Badge, Card, confirmDelete, Empty, Field, FormModal, Modal, PageHeader, SearchBox } from '../ui';

const today = () => new Date().toISOString().slice(0, 10);

const blank = (busId: string): Booking => ({
  id: '',
  customerName: '',
  phone: '',
  busId,
  from: '',
  to: '',
  date: today(),
  endDate: today(),
  status: 'CONFIRMED', // the admin is taking the booking directly, so it's confirmed unless changed
  paymentStatus: 'UNPAID',
  createdAt: '',
  activity: [],
});

// Shared by the list and the details page. Every change goes to the API, which also writes the activity log.
// save() resolves to the saved booking's id, or throws with the API's message (e.g. a date clash).
function useBookingActions() {
  const { data, upsert, remove } = useStore();
  const busName = (id: string) => data.buses.find((b) => b.id === id)?.name ?? id;

  const save = async (next: Booking): Promise<string> => {
    const r = next.id ? await updateBooking(next.id, next) : await createBooking(next);
    if (!r.ok) throw new Error(r.error);
    upsert('bookings', r.data);
    return r.data.id;
  };

  // For one-click changes (status, payment): show errors as an alert instead of throwing.
  const quickSave = async (next: Booking) => {
    try {
      await save(next);
    } catch (e) {
      window.alert((e as Error).message);
    }
  };

  const addNote = async (b: Booking, text: string) => {
    const r = await addBookingNote(b.id, text);
    if (r.ok) upsert('bookings', r.data);
    else window.alert(r.error);
    return r.ok;
  };

  const removeBooking = async (id: string) => {
    const r = await deleteBooking(id);
    if (r.ok) remove('bookings', id);
    else window.alert(r.error);
    return r.ok;
  };

  return { save, quickSave, addNote, remove: removeBooking, busName };
}

// sub: "" → pick a bus, "list" → table of all bookings, "bus/<id>" → that bus's calendar, anything else → a booking id.
export default function Bookings({ bookingId: sub, goTo }: { bookingId: string; goTo: (view: string) => void }) {
  const { data } = useStore();
  const openBooking = (id: string) => goTo(`bookings/${encodeURIComponent(id)}`);

  if (!sub || sub === 'list')
    return (
      <>
        <PageHeader title="Bookings" subtitle="Pick a bus to see its next 30 days. Click a booked day for the customer's details." />
        <div className="toolbar">
          <div className="segmented">
            <button className={!sub ? 'active' : ''} onClick={() => goTo('bookings')}>
              <LayoutGrid size={14} /> By bus
            </button>
            <button className={sub === 'list' ? 'active' : ''} onClick={() => goTo('bookings/list')}>
              <List size={14} /> All bookings <span>{data.bookings.length}</span>
            </button>
          </div>
        </div>
        {sub ? <BookingList open={openBooking} /> : <BusPicker open={(id) => goTo(`bookings/bus/${id}`)} />}
      </>
    );

  if (sub.startsWith('bus/')) {
    const busId = sub.slice(4);
    const bus = data.buses.find((b) => b.id === busId);
    if (!bus)
      return (
        <>
          <button className="btn btn-ghost btn-sm back-btn" onClick={() => goTo('bookings')}>
            <ArrowLeft size={15} /> All buses
          </button>
          <Empty text={`Bus ${busId} was not found.`} />
        </>
      );
    return <BusCalendar bus={bus} goTo={goTo} openBooking={openBooking} />;
  }

  const booking = data.bookings.find((b) => b.id === sub);
  if (booking) return <BookingDetails booking={booking} onBack={() => goTo(`bookings/bus/${booking.busId}`)} />;
  return (
    <>
      <button className="btn btn-ghost btn-sm back-btn" onClick={() => goTo('bookings')}>
        <ArrowLeft size={15} /> All buses
      </button>
      <Empty text={`Booking ${sub} was not found. It may have been deleted.`} />
    </>
  );
}

// ---------- 30-day calendar per bus ----------

const CALENDAR_DAYS = 30;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// YYYY-MM-DD in the admin's own time zone (toISOString would give UTC, a day off in early IST mornings).
function localDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function nextDays(count: number) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

// The booking holding this bus on this date; cancelled bookings free the day.
function bookingOn(bookings: Booking[], busId: string, iso: string) {
  return bookings.find((b) => b.busId === busId && b.status !== 'CANCELLED' && datesOverlap(b, { date: iso, endDate: iso }));
}

// Tracks the pointer over the calendar as --px/--py (-1…1) for the CSS parallax. Written straight to
// the element's style in a frame callback, so moving the mouse doesn't re-render the calendar.
function useParallax() {
  const frame = useRef(0);
  const set = (el: HTMLElement, x: number, y: number) => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty('--px', x.toFixed(3));
      el.style.setProperty('--py', y.toFixed(3));
    });
  };
  return {
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse') return;
      const r = e.currentTarget.getBoundingClientRect();
      set(e.currentTarget, ((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => set(e.currentTarget, 0, 0),
  };
}

type DayState = 'free' | 'booked' | 'pending';
const dayState = (b?: Booking): DayState => (!b ? 'free' : b.status === 'PENDING' ? 'pending' : 'booked');

function BusPicker({ open }: { open: (busId: string) => void }) {
  const { data } = useStore();
  const days = useMemo(() => nextDays(CALENDAR_DAYS).map(localDate), []);
  const todayIso = days[0];

  if (data.buses.length === 0)
    return (
      <Card>
        <Empty icon={Bus} title="No buses yet" text="Add your buses under Fleet. Each bus then gets its own 30-day booking calendar here." />
      </Card>
    );

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-4 sm:gap-5">
      {data.buses.map((bus) => {
        const states = days.map((d) => dayState(bookingOn(data.bookings, bus.id, d)));
        const taken = states.filter((st) => st !== 'free').length;
        const todayBooking = bookingOn(data.bookings, bus.id, todayIso);
        const today = dayState(todayBooking);
        const next = data.bookings
          .filter((b) => b.busId === bus.id && b.status !== 'CANCELLED' && (b.endDate || b.date) >= todayIso)
          .sort((a, b) => a.date.localeCompare(b.date))[0];
        const maintenance = bus.status === 'MAINTENANCE';

        return (
          <button
            key={bus.id}
            type="button"
            onClick={() => open(bus.id)}
            className="group flex flex-col overflow-hidden rounded-3xl border border-zinc-100 bg-white text-left shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.05)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-16px_rgba(244,121,32,0.35)] focus-visible:ring-4 focus-visible:ring-brand-200 focus-visible:outline-none cursor-pointer"
          >
            {/* Photo with name over it */}
            <div className="relative aspect-[4/3.4] overflow-hidden bg-brand-50">
              {bus.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={bus.imageUrl}
                  alt={bus.name}
                  className="size-full object-cover object-[center_60%] transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <span className="grid size-full place-items-center text-brand-500">
                  <Bus size={40} />
                </span>
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

              <span
                className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.7rem] font-bold text-white shadow-md backdrop-blur ${
                  today === 'free' ? 'bg-green-600/90' : today === 'pending' ? 'bg-amber-500/95' : 'bg-brand-500/95'
                }`}
              >
                <span className="size-1.5 rounded-full bg-white" />
                {today === 'free' ? 'Free today' : today === 'pending' ? 'Pending today' : 'Booked today'}
              </span>
              {maintenance && (
                <span className="absolute top-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-[0.7rem] font-bold text-red-600 shadow-md">Maintenance</span>
              )}

              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
                <span className="min-w-0">
                  <span className="block truncate text-xl font-bold tracking-tight">{bus.name}</span>
                  <span className="block truncate text-xs text-white/80">{bus.busType}</span>
                </span>
                <span className="shrink-0 rounded-lg bg-white/15 px-2 py-1 text-xs font-semibold backdrop-blur">{bus.registrationNumber}</span>
              </span>
            </div>

            {/* Next 7 days as day chips, with the 30-day count above */}
            <div className="flex flex-1 flex-col gap-3 p-4">
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold tracking-wide text-zinc-500 uppercase">Next 7 days</span>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[0.7rem] text-zinc-600">
                    30 days: <b className="text-zinc-900">{taken}</b> booked · <b className="text-green-700">{CALENDAR_DAYS - taken}</b> free
                  </span>
                </div>
                <div className="grid grid-cols-7 divide-x divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200">
                  {states.slice(0, 7).map((st, i) => {
                    const d = new Date(`${days[i]}T00:00`);
                    const tone =
                      st === 'booked'
                        ? 'bg-brand-500 text-white'
                        : st === 'pending'
                          ? 'bg-amber-50 text-amber-800'
                          : i === 0
                            ? 'bg-brand-50 text-brand-600'
                            : 'bg-white text-zinc-800';
                    const dot = st === 'booked' ? 'bg-white' : st === 'pending' ? 'bg-amber-500' : 'bg-green-500';
                    return (
                      <span key={days[i]} className={`flex flex-col items-center gap-1 py-2 ${tone}`}>
                        <span className={`text-[0.58rem] font-semibold tracking-wide uppercase ${st === 'booked' ? 'text-white/80' : i === 0 ? 'text-brand-500' : 'text-zinc-400'}`}>
                          {i === 0 ? 'Today' : WEEKDAYS[d.getDay()]}
                        </span>
                        <span className="text-[0.95rem] leading-none font-bold">{d.getDate()}</span>
                        <span className={`size-1.5 rounded-full ${dot}`} />
                      </span>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-3 text-[0.65rem] text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-green-500" /> Free
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-brand-500" /> Booked
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-amber-500" /> Pending
                  </span>
                </div>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                <span className="min-w-0 text-xs">
                  {next ? (
                    <>
                      <span className="block text-zinc-400">Next trip</span>
                      <span className="block truncate font-semibold text-zinc-800">
                        {formatDateRange(next)} · {next.customerName}
                      </span>
                    </>
                  ) : (
                    <span className="text-zinc-400">No upcoming bookings</span>
                  )}
                </span>
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-500 transition-colors group-hover:bg-brand-500 group-hover:text-white">
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function BusCalendar({ bus, goTo, openBooking }: { bus: BusInfo; goTo: (view: string) => void; openBooking: (id: string) => void }) {
  const { data } = useStore();
  const { save } = useBookingActions();
  const [selected, setSelected] = useState<Booking | null>(null);
  const [creating, setCreating] = useState<Booking | null>(null);

  const todayIso = localDate(new Date());
  // First day of the month on screen; starts on the current month.
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  // Which way the last month change went, so the new month slides in from that side.
  const [dir, setDir] = useState<'next' | 'prev'>('next');
  const goMonth = (target: Date) => {
    setDir(target < month ? 'prev' : 'next');
    setMonth(target);
  };
  const shiftMonth = (by: number) => goMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const parallax = useParallax();
  const isCurrentMonth = localDate(month).slice(0, 7) === todayIso.slice(0, 7);

  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: daysInMonth }, (_, i) => {
    const d = new Date(month.getFullYear(), month.getMonth(), i + 1);
    const iso = localDate(d);
    const booking = bookingOn(data.bookings, bus.id, iso);
    return { d, iso, booking, state: dayState(booking), past: iso < todayIso };
  });
  // Pad the start so each date sits under its weekday.
  const grid: (typeof cells[number] | null)[] = [...Array(month.getDay()).fill(null), ...cells];
  const monthLabel = month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  // Past free days can't be booked any more, so they don't count as free.
  const count = (s: DayState) => cells.filter((c) => c.state === s && !(s === 'free' && c.past)).length;
  // Read the selected booking from the store so the modal shows its latest data.
  const current = selected ? data.bookings.find((b) => b.id === selected.id) ?? null : null;

  return (
    <>
      <button className="btn btn-ghost btn-sm back-btn" onClick={() => goTo('bookings')}>
        <ArrowLeft size={15} /> All buses
      </button>

      {/* Bus switcher, like the show-time chips on a ticketing site */}
      <div className="bus-switcher" role="tablist" aria-label="Choose bus">
        {data.buses.map((b) => (
          <button
            key={b.id}
            role="tab"
            aria-selected={b.id === bus.id}
            className={`bus-chip ${b.id === bus.id ? 'active' : ''}`}
            onClick={() => goTo(`bookings/bus/${b.id}`)}
          >
            {b.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.imageUrl} alt="" />
            )}
            <span>{b.name}</span>
          </button>
        ))}
      </div>

      <div className="page-header">
        <div>
          <h1>{bus.name}</h1>
          <p>
            {bus.busType} · {bus.registrationNumber}
          </p>
        </div>
        <div className="cal-stats" title={`Days in ${monthLabel}`}>
          <span>
            <strong>{count('booked')}</strong> booked
          </span>
          <span>
            <strong>{count('pending')}</strong> pending
          </span>
          <span>
            <strong>{count('free')}</strong> free
          </span>
        </div>
      </div>

      <div className="cal-stage" {...parallax}>
      <Card className="cal-card">
        <div className="cal-nav">
          <button className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <h2 className={`cal-month-title cal-title-${dir}`} key={monthLabel}>
            {monthLabel}
          </h2>
          <button className="icon-btn" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight size={18} />
          </button>
          {!isCurrentMonth && (
            <button className="btn btn-ghost btn-sm cal-nav-today" onClick={() => goMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>
              Today
            </button>
          )}
        </div>
        <div className={`cal-grid cal-in-${dir}`} key={localDate(month)}>
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal-weekday">
              {w}
            </span>
          ))}
          {grid.map((c, i) =>
            c ? (
              <button
                key={c.iso}
                type="button"
                // Diagonal wave on entry; booked days float higher in the parallax than free or past ones.
                style={
                  {
                    '--wave': `${(Math.floor(i / 7) + (i % 7)) * 28}ms`,
                    '--depth': c.booking ? 7 : c.past ? 2 : 4,
                  } as React.CSSProperties
                }
                disabled={c.past && !c.booking}
                className={`cal-day cal-${c.state} ${c.past ? 'cal-past' : ''} ${c.iso === todayIso ? 'cal-today' : ''} ${
                  (current && c.booking?.id === current.id) || (!creating?.id && creating?.date === c.iso) ? 'cal-selected' : ''
                }`}
                title={
                  c.booking
                    ? `${formatDate(c.iso)} · ${c.booking.customerName} (${c.booking.status.toLowerCase()})`
                    : c.past
                      ? formatDate(c.iso)
                      : `${formatDate(c.iso)} · free, click to book`
                }
                onClick={() =>
                  c.booking
                    ? setSelected(c.booking)
                    : setCreating({ ...blank(bus.id), date: c.iso, endDate: c.iso })
                }
              >
                <span className="cal-day-num">{c.d.getDate()}</span>
                <span className="cal-day-label">
                  {c.booking ? c.booking.customerName.split(' ')[0] : c.iso === todayIso ? 'Today' : c.past ? '—' : 'Free'}
                </span>
              </button>
            ) : (
              <span key={`pad-${i}`} className="cal-pad" />
            ),
          )}
        </div>

        <div className="cal-legend">
          <span>
            <i className="cal-swatch cal-free" /> Available
          </span>
          <span>
            <i className="cal-swatch cal-pending" /> Pending
          </span>
          <span>
            <i className="cal-swatch cal-booked" /> Booked
          </span>
        </div>
      </Card>
      </div>

      {current && (
        <CustomerModal
          booking={current}
          onClose={() => setSelected(null)}
          onOpen={() => openBooking(current.id)}
        />
      )}

      {creating && (
        <BookingForm
          initial={creating}
          onClose={() => setCreating(null)}
          onSave={async (b) => {
            await save(b);
            setCreating(null);
          }}
        />
      )}
    </>
  );
}

// Quick look at who booked the day, without leaving the calendar.
function CustomerModal({ booking: b, onClose, onOpen }: { booking: Booking; onClose: () => void; onOpen: () => void }) {
  const paid = b.advancePaid ?? 0;
  const balance = Math.max(0, (b.totalAmount ?? 0) - paid);
  const days = tripDays(b);
  return (
    <Modal
      title="Customer details"
      onClose={onClose}
      footer={
        <>
          <a className="btn btn-ghost" href={`tel:+${digits(b.phone)}`}>
            <Phone size={15} /> Call
          </a>
          <a className="btn btn-ghost" href={`https://wa.me/${digits(b.phone)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={15} /> WhatsApp
          </a>
          <button className="btn btn-primary" onClick={onOpen}>
            Full booking <ArrowRight size={15} />
          </button>
        </>
      }
    >
      <div className="cust-head">
        <div className="cust-avatar">{b.customerName.trim().charAt(0).toUpperCase() || '?'}</div>
        <div>
          <div className="cust-name">{b.customerName}</div>
          <div className="muted mono">{b.id}</div>
        </div>
        <Badge value={b.status} />
      </div>

      <dl className="details details-wide">
        <dt>
          <Phone size={14} /> Phone
        </dt>
        <dd>
          <a href={`tel:+${digits(b.phone)}`}>{b.phone}</a>
        </dd>
        <dt>
          <RouteIcon size={14} /> Trip
        </dt>
        <dd>
          {b.from} → {b.to}
        </dd>
        <dt>
          <CalendarDays size={14} /> Dates
        </dt>
        <dd>
          {formatDateRange(b)}
          <span className="muted">
            {' '}
            · {days} day{days > 1 ? 's' : ''}
          </span>
        </dd>
        <dt>
          <CircleDollarSign size={14} /> Amount
        </dt>
        <dd>
          {inr(b.totalAmount)} <span className="muted">· paid {inr(paid)}</span>
          {balance > 0 && <span className="text-red"> · due {inr(balance)}</span>}
        </dd>
        <dt>Payment</dt>
        <dd>
          <Badge value={b.paymentStatus} />
        </dd>
      </dl>
      {b.notes && <div className="message-body">{b.notes}</div>}
    </Modal>
  );
}

function BookingList({ open }: { open: (id: string) => void }) {
  const { data } = useStore();
  const { bookings, buses } = data;
  const { save, quickSave, busName } = useBookingActions();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<BookingStatus | 'ALL'>('ALL');
  const [busFilter, setBusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [editing, setEditing] = useState<Booking | null>(null);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return bookings
      .filter((b) => status === 'ALL' || b.status === status)
      .filter((b) => busFilter === 'ALL' || b.busId === busFilter)
      .filter((b) => !dateFilter || datesOverlap(b, { date: dateFilter, endDate: dateFilter }))
      .filter((b) => !q || [b.id, b.customerName, b.phone, b.from, b.to].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [bookings, query, status, busFilter, dateFilter]);

  return (
    <>
      <div className="toolbar">
        <AddButton label="New booking" onClick={() => setEditing(blank(buses[0]?.id ?? ''))} />
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, phone, city, ID…" />
        <select className="input input-auto" value={busFilter} onChange={(e) => setBusFilter(e.target.value)}>
          <option value="ALL">All buses</option>
          {buses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <input
          className="input input-auto"
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          title="Show bookings on this date"
          aria-label="Filter by date"
        />
        <div className="segmented">
          {(['ALL', ...BOOKING_STATUSES] as const).map((s) => (
            <button key={s} className={status === s ? 'active' : ''} onClick={() => setStatus(s)}>
              {s === 'ALL' ? 'All' : s.toLowerCase()}
              <span>{s === 'ALL' ? bookings.length : bookings.filter((b) => b.status === s).length}</span>
            </button>
          ))}
        </div>
      </div>

      <Card className="card-flush">
        {filtered.length === 0 ? (
          bookings.length === 0 ? (
            <Empty
              icon={CalendarDays}
              title="No bookings yet"
              text={buses.length ? 'Bookings you take by phone or WhatsApp will show up here. Add the first one to get started.' : 'Add a bus under Fleet first, then you can take bookings for it.'}
              action={buses.length ? <AddButton label="New booking" onClick={() => setEditing(blank(buses[0].id))} /> : undefined}
            />
          ) : (
            <Empty
              icon={SearchX}
              title="No matching bookings"
              text="Nothing matches your search and filters. Try a different name, bus, date or status."
              action={
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    setQuery('');
                    setStatus('ALL');
                    setBusFilter('ALL');
                    setDateFilter('');
                  }}
                >
                  <RefreshCw size={15} /> Clear filters
                </button>
              }
            />
          )
        ) : (
          <div className="table-wrap">
            {/* On phones each row becomes a card; data-label names each value */}
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Customer</th>
                  <th>Travel dates</th>
                  <th>Bus / trip</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id} className="row-link" onClick={() => open(b.id)}>
                    <td data-label="Booking">
                      <div className="strong mono">{b.id}</div>
                      <div className="muted">{formatDateTime(b.createdAt)}</div>
                    </td>
                    <td data-label="Customer">
                      <div className="strong">{b.customerName}</div>
                      <div className="muted">{b.phone}</div>
                    </td>
                    <td data-label="Travel dates">
                      <div className="strong">{formatDateRange(b)}</div>
                      <div className="muted">
                        {tripDays(b)} day{tripDays(b) > 1 ? 's' : ''}
                      </div>
                    </td>
                    <td data-label="Bus / trip">
                      <div className="strong">{busName(b.busId)}</div>
                      <div className="muted">
                        {b.from} → {b.to}
                      </div>
                    </td>
                    <td data-label="Amount">
                      <div className="strong">{inr(b.totalAmount)}</div>
                      <Badge value={b.paymentStatus} label={`${b.paymentStatus.toLowerCase()}${b.advancePaid ? ` · ${inr(b.advancePaid)}` : ''}`} />
                    </td>
                    <td data-label="Status" onClick={(e) => e.stopPropagation()}>
                      <StatusSelect booking={b} onChange={(s) => quickSave({ ...b, status: s })} />
                    </td>
                    <td className="table-stack-arrow">
                      <div className="row-actions">
                        <ArrowRight size={16} className="row-link-arrow" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && (
        <BookingForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={async (b) => {
            const id = await save(b);
            setEditing(null);
            open(id);
          }}
        />
      )}
    </>
  );
}

function StatusSelect({ booking, onChange }: { booking: Booking; onChange: (s: BookingStatus) => void }) {
  return (
    <select
      className={`status-select status-${booking.status.toLowerCase()}`}
      value={booking.status}
      onChange={(e) => onChange(e.target.value as BookingStatus)}
      aria-label="Booking status"
    >
      {BOOKING_STATUSES.map((st) => (
        <option key={st} value={st}>
          {st.toLowerCase()}
        </option>
      ))}
    </select>
  );
}

const activityIcons: Record<ActivityKind, typeof Plus> = {
  CREATED: Plus,
  STATUS: RefreshCw,
  PAYMENT: CircleDollarSign,
  TRIP: CalendarDays,
  EDIT: Pencil,
  NOTE: NotebookPen,
};

function BookingDetails({ booking: b, onBack }: { booking: Booking; onBack: () => void }) {
  const { data } = useStore();
  const { save, quickSave, addNote, remove, busName } = useBookingActions();
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const [payment, setPayment] = useState('');

  const bus = data.buses.find((x) => x.id === b.busId);
  const paid = b.advancePaid ?? 0;
  const balance = Math.max(0, (b.totalAmount ?? 0) - paid);
  const advanceDue = b.totalAmount ? Math.round((b.totalAmount * data.settings.advancePercent) / 100) : 0;
  const days = tripDays(b);
  const activity = (b.activity ?? []).slice().reverse();

  const recordPayment = () => {
    const amount = Number(payment);
    if (!amount || amount <= 0) return;
    const total = paid + amount;
    const paymentStatus: PaymentStatus = b.totalAmount && total >= b.totalAmount ? 'PAID' : 'ADVANCE';
    quickSave({ ...b, advancePaid: total, paymentStatus });
    setPayment('');
  };

  return (
    <>
      <button className="btn btn-ghost btn-sm back-btn" onClick={onBack}>
        <ArrowLeft size={15} /> All bookings
      </button>

      <div className="page-header">
        <div>
          <h1 className="detail-title">
            {b.customerName}
            <Badge value={b.status} />
          </h1>
          <p>
            <span className="mono">{b.id}</span> · booked {formatDateTime(b.createdAt)}
          </p>
        </div>
        <div className="page-header-actions">
          <a className="btn btn-ghost" href={`tel:+${digits(b.phone)}`}>
            <Phone size={15} /> Call
          </a>
          <a className="btn btn-ghost" href={`https://wa.me/${digits(b.phone)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={15} /> WhatsApp
          </a>
          <button className="btn btn-primary" onClick={() => setEditing(true)}>
            <Pencil size={15} /> Edit
          </button>
        </div>
      </div>

      <div className="detail-layout">
        <div className="stack">
          <Card>
            <div className="card-header">
              <h2>
                <RouteIcon size={18} /> Trip
              </h2>
              <StatusSelect booking={b} onChange={(s) => quickSave({ ...b, status: s })} />
            </div>
            <div className="trip-hero">
              <div>
                <span className="muted">From</span>
                <strong>{b.from}</strong>
              </div>
              <ArrowRight size={20} className="trip-arrow" />
              <div className="text-right">
                <span className="muted">To</span>
                <strong>{b.to}</strong>
              </div>
            </div>
            <dl className="details details-wide">
              <dt>
                <CalendarDays size={14} /> Dates
              </dt>
              <dd>
                {formatDateRange(b)}
                <span className="muted">
                  {' '}
                  · {days} day{days > 1 ? 's' : ''}
                </span>
              </dd>
              <dt>
                <Bus size={14} /> Bus
              </dt>
              <dd>
                {busName(b.busId)}
                {bus && (
                  <span className="muted">
                    {' '}
                    · {bus.busType} · {bus.registrationNumber}
                  </span>
                )}
              </dd>
            </dl>
            {b.notes && <div className="message-body">{b.notes}</div>}
          </Card>

          <Card>
            <div className="card-header">
              <h2>Customer</h2>
            </div>
            <dl className="details details-wide">
              <dt>Name</dt>
              <dd>{b.customerName}</dd>
              <dt>Phone</dt>
              <dd>
                <a href={`tel:+${digits(b.phone)}`}>{b.phone}</a>
              </dd>
            </dl>
          </Card>

          <Card>
            <div className="card-header">
              <h2>
                <CircleDollarSign size={18} /> Payment
              </h2>
              <Badge value={b.paymentStatus} />
            </div>
            <div className="pay-grid">
              <div>
                <span className="muted">Total</span>
                <strong>{inr(b.totalAmount)}</strong>
              </div>
              <div>
                <span className="muted">Received</span>
                <strong className="text-green">{inr(paid)}</strong>
              </div>
              <div>
                <span className="muted">Balance</span>
                <strong className={balance ? 'text-red' : ''}>{inr(balance)}</strong>
              </div>
            </div>
            {b.totalAmount ? (
              <div className="pay-track" title={`${Math.round((paid / b.totalAmount) * 100)}% received`}>
                <span style={{ width: `${Math.min(100, (paid / b.totalAmount) * 100)}%` }} />
              </div>
            ) : null}
            {advanceDue > 0 && paid < advanceDue && (
              <p className="muted">
                Advance to confirm ({data.settings.advancePercent}%): {inr(advanceDue)}
              </p>
            )}
            {b.status !== 'CANCELLED' && balance > 0 && (
              <form
                className="inline-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  recordPayment();
                }}
              >
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={payment}
                  onChange={(e) => setPayment(e.target.value)}
                  placeholder="Amount received (₹)"
                  aria-label="Amount received"
                />
                <button type="submit" className="btn btn-ghost">
                  Record payment
                </button>
              </form>
            )}
          </Card>

          <button
            className="btn btn-danger"
            onClick={() => {
              if (!confirmDelete(`booking ${b.id}`)) return;
              remove(b.id).then((ok) => ok && onBack());
            }}
          >
            <Trash2 size={15} /> Delete booking
          </button>
        </div>

        <Card className="activity-card">
          <div className="card-header">
            <h2>Activity</h2>
            <span className="muted">{activity.length} events</span>
          </div>

          <form
            className="note-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!note.trim()) return;
              addNote(b, note.trim()).then((ok) => ok && setNote(''));
            }}
          >
            <textarea
              className="input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a note: call with customer, pickup change…"
              aria-label="New note"
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!note.trim()}>
              Add note
            </button>
          </form>

          {activity.length === 0 ? (
            <Empty text="No activity yet." />
          ) : (
            <ol className="timeline">
              {activity.map((a) => {
                const Icon = activityIcons[a.kind] ?? Pencil;
                return (
                  <li key={a.id} className={`timeline-item timeline-${a.kind.toLowerCase()}`}>
                    <span className="timeline-dot">
                      <Icon size={13} />
                    </span>
                    <div className="timeline-body">
                      <div className={a.kind === 'NOTE' ? 'timeline-note-text' : 'strong'}>{a.text}</div>
                      <div className="muted">
                        {formatDateTime(a.at)} · {a.by}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </div>

      {editing && (
        <BookingForm
          initial={b}
          onClose={() => setEditing(false)}
          onSave={async (next) => {
            await save(next);
            setEditing(false);
          }}
        />
      )}
    </>
  );
}

function BookingForm({ initial, onClose, onSave }: { initial: Booking; onClose: () => void; onSave: (b: Booking) => Promise<void> }) {
  const { data } = useStore();
  const [b, setB] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave(b);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };
  const set = <K extends keyof Booking>(k: K, v: Booking[K]) => setB((x) => ({ ...x, [k]: v }));
  const bus = data.buses.find((x) => x.id === b.busId);
  const clash = data.bookings.find((x) => x.id !== b.id && x.busId === b.busId && x.status !== 'CANCELLED' && datesOverlap(x, b));

  return (
    <FormModal title={initial.id ? `Edit booking ${initial.id}` : 'New booking'} onClose={onClose} onSave={submit} saving={saving} wide>
      {error && <div className="alert alert-error field-full">{error}</div>}
      <Field label="Customer name">
        <input className="input" required value={b.customerName} onChange={(e) => set('customerName', e.target.value)} />
      </Field>
      <Field label="Phone">
        <input className="input" required type="tel" value={b.phone} onChange={(e) => set('phone', e.target.value)} />
      </Field>
      <Field label="Pickup city">
        <input className="input" list="cities" required value={b.from} onChange={(e) => set('from', e.target.value)} />
      </Field>
      <Field label="Destination">
        <input className="input" list="cities" required value={b.to} onChange={(e) => set('to', e.target.value)} />
      </Field>
      <datalist id="cities">
        {data.settings.cities.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <Field label="Bus" full>
        <select className="input" required value={b.busId} onChange={(e) => set('busId', e.target.value)}>
          {data.buses.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} — {x.busType}
              {x.status === 'MAINTENANCE' ? ' (maintenance)' : ''}
            </option>
          ))}
        </select>
      </Field>
      <Field label="From date">
        <input
          className="input"
          type="date"
          required
          // New bookings can't start in the past; old bookings keep their dates when edited.
          min={initial.id ? undefined : localDate(new Date())}
          value={b.date}
          onChange={(e) => setB((x) => ({ ...x, date: e.target.value, endDate: x.endDate < e.target.value ? e.target.value : x.endDate }))}
        />
      </Field>
      <Field label="To date" hint={`${tripDays(b)} day${tripDays(b) > 1 ? 's' : ''}`}>
        <input className="input" type="date" required min={b.date} value={b.endDate} onChange={(e) => set('endDate', e.target.value)} />
      </Field>
      <Field label="Booking status">
        <select className="input" value={b.status} onChange={(e) => set('status', e.target.value as BookingStatus)}>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.toLowerCase()}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Total amount (₹)">
        <input className="input" type="number" min={0} value={b.totalAmount ?? ''} onChange={(e) => set('totalAmount', e.target.value === '' ? undefined : Number(e.target.value))} />
      </Field>
      <Field label="Advance / paid (₹)" hint={`Advance to confirm: ${data.settings.advancePercent}%${b.totalAmount ? ` = ${inr(Math.round((b.totalAmount * data.settings.advancePercent) / 100))}` : ''}`}>
        <input className="input" type="number" min={0} value={b.advancePaid ?? ''} onChange={(e) => set('advancePaid', e.target.value === '' ? undefined : Number(e.target.value))} />
      </Field>
      <Field label="Payment status">
        <select className="input" value={b.paymentStatus} onChange={(e) => set('paymentStatus', e.target.value as PaymentStatus)}>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.toLowerCase()}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Notes" full>
        <textarea className="input" rows={3} value={b.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Pickup point, stops, special requests…" />
      </Field>
      {clash && b.status !== 'CANCELLED' && (
        <div className="alert alert-warn field-full">
          {bus?.name} is already booked {formatDateRange(clash)} ({clash.id}, {clash.customerName}).
        </div>
      )}
    </FormModal>
  );
}
