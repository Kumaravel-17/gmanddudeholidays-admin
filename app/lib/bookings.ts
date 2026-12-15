'use server';

import { apiCall, type Result } from './api';
import type { Booking } from './types';

// Server actions for /api/bookings (admin only). The API writes the activity log.

type BookingInput = Omit<Booking, 'id' | 'createdAt' | 'activity'>;

// Only the editable fields are sent; id, createdAt and activity are owned by the server.
const body = (b: BookingInput) =>
  JSON.stringify({
    customerName: b.customerName,
    phone: b.phone,
    busId: b.busId,
    from: b.from,
    to: b.to,
    date: b.date,
    endDate: b.endDate,
    status: b.status,
    totalAmount: b.totalAmount ?? null,
    advancePaid: b.advancePaid ?? null,
    paymentStatus: b.paymentStatus,
    notes: b.notes ?? '',
  });

export async function listBookings(): Promise<Result<Booking[]>> {
  const r = await apiCall<{ bookings: Booking[] }>('/api/bookings');
  return r.ok ? { ok: true, data: r.data.bookings } : r;
}

export async function createBooking(b: BookingInput): Promise<Result<Booking>> {
  const r = await apiCall<{ booking: Booking }>('/api/bookings', { method: 'POST', body: body(b) });
  return r.ok ? { ok: true, data: r.data.booking } : r;
}

export async function updateBooking(id: string, b: BookingInput): Promise<Result<Booking>> {
  const r = await apiCall<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}`, { method: 'PUT', body: body(b) });
  return r.ok ? { ok: true, data: r.data.booking } : r;
}

export async function addBookingNote(id: string, text: string): Promise<Result<Booking>> {
  const r = await apiCall<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}/notes`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
  return r.ok ? { ok: true, data: r.data.booking } : r;
}

export async function deleteBooking(id: string): Promise<Result<null>> {
  const r = await apiCall<unknown>(`/api/bookings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return r.ok ? { ok: true, data: null } : r;
}
