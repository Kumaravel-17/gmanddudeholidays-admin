'use server';

import { apiCall, type Result } from './api';
import type { ApiBus, BusStatus } from './types';

// Server actions for /api/buses. The browser calls these; they run on the Next server.

export async function listBuses(): Promise<Result<ApiBus[]>> {
  const r = await apiCall<{ buses: ApiBus[] }>('/api/buses', {}, false);
  return r.ok ? { ok: true, data: r.data.buses } : r;
}

// formData: name, busType, status, registrationNumber, image (optional File)
export async function createBus(formData: FormData): Promise<Result<ApiBus>> {
  const r = await apiCall<{ bus: ApiBus }>('/api/buses', { method: 'POST', body: formData });
  return r.ok ? { ok: true, data: r.data.bus } : r;
}

export async function updateBus(id: string, formData: FormData): Promise<Result<ApiBus>> {
  const r = await apiCall<{ bus: ApiBus }>(`/api/buses/${encodeURIComponent(id)}`, { method: 'PUT', body: formData });
  return r.ok ? { ok: true, data: r.data.bus } : r;
}

export async function setBusStatus(id: string, status: BusStatus): Promise<Result<ApiBus>> {
  const r = await apiCall<{ bus: ApiBus }>(`/api/buses/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return r.ok ? { ok: true, data: r.data.bus } : r;
}

export async function deleteBus(id: string): Promise<Result<null>> {
  const r = await apiCall<unknown>(`/api/buses/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return r.ok ? { ok: true, data: null } : r;
}
