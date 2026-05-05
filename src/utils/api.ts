import type { Campaign, CampaignType, Unit, Reservation, ReservationLog, CustomField } from '../types';

const API_URL = `http://${window.location.hostname}:3001`;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Erro na API');
  }

  return res.json();
}

async function requestForm<T>(path: string, formData: FormData, method: 'POST' | 'PATCH' = 'POST'): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    body: formData,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Erro na API');
  }

  return res.json();
}

export const api = {
  getCampaigns: () => request<Campaign[]>('/campaigns'),
  getCampaign: (id: string) => request<Campaign>(`/campaigns/${id}`),
  getUnits: (campaignId: string) => request<Unit[]>(`/campaigns/${campaignId}/units`),
  getReservations: (campaignId: string) => request<Reservation[]>(`/campaigns/${campaignId}/reservations`),
  getLogs: (campaignId: string) => request<ReservationLog[]>(`/campaigns/${campaignId}/logs`),

createCampaign: (payload: {
  name: string;
  type: CampaignType;
  reservation_duration_minutes: number;
  custom_fields?: CustomField[];
}) =>
  request<{ ok: boolean; id: string }>('/campaigns', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),

createCampaignWithFile: (formData: FormData) =>
  requestForm<{ ok: boolean; id: string }>('/campaigns', formData, 'POST'),

  updateCampaign: (id: string, payload: { name: string; type: CampaignType; reservation_duration_minutes: number }) =>
    request<{ ok: boolean }>(`/campaigns/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteCampaign: (id: string) =>
    request<{ ok: boolean }>(`/campaigns/${id}`, {
      method: 'DELETE',
    }),

  addUnit: (
    campaignId: string,
    payload: {
      identifier: string;
      quadra?: string | null;
      lote?: string | null;
      area?: number | null;
      valor_total?: number | null;
    }
  ) =>
    request<{ ok: boolean }>(`/campaigns/${campaignId}/units`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUnit: (
    unitId: string,
    payload: {
      identifier: string;
      quadra?: string | null;
      lote?: string | null;
      area?: number | null;
      valor_total?: number | null;
    }
  ) =>
    request<{ ok: boolean }>(`/units/${unitId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteUnit: (unitId: string) =>
    request<{ ok: boolean }>(`/units/${unitId}`, {
      method: 'DELETE',
    }),

  importUnits: (campaignId: string, formData: FormData) =>
    requestForm<{ ok: boolean; inserted: number }>(`/campaigns/${campaignId}/import-units`, formData, 'POST'),

  createReservation: (payload: any) =>
    request('/reservations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  renewReservation: (
    id: string,
    payload: { duration_minutes: number; client_name?: string; broker_name?: string }
  ) =>
    request(`/reservations/${id}/renew`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  sellReservation: (id: string) => request(`/reservations/${id}/sell`, { method: 'PATCH' }),
  cancelReservation: (id: string) => request(`/reservations/${id}/cancel`, { method: 'PATCH' }),
};