import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { Reservation, Unit } from '../types';
import { api } from '../utils/api';

type FlatUnit = Unit & {
  campaign_name?: string;
  campaign_type?: string;
};

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone: 'green' | 'amber' | 'red' | 'slate';
}) {
  const toneMap = {
    green: 'border-green-200 bg-emerald-50 text-emerald-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    red: 'border-red-500 bg-red-400 text-white',
    slate: 'border-slate-200 bg-slate-50 text-slate-700',
  };

  return (
    <div className={`rounded-2xl border px-4 py-3 shadow-sm ${toneMap[tone]}`}>
      <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">{label}</div>
      <div className="mt-1 text-2xl font-black leading-none">{value}</div>
    </div>
  );
}

function Countdown({ expiresAt }: { expiresAt: string }) {
  const [, force] = useState(0);

  useEffect(() => {
    const t = setInterval(() => force((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const seconds = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  return (
    <span className="font-mono text-[16px] font-bold tabular-nums text-amber-900">
      {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  );
}

const statusLabel: Record<string, string> = {
  available: 'disponível',
  reserved: 'reservado',
  sold: 'vendido',
  blocked: 'indisponível',
  cancelled: 'cancelado',
  expired: 'expirado',
};

function sameUnits(a: FlatUnit[], b: FlatUnit[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.status !== y.status ||
      x.expires_at !== y.expires_at ||
      x.reserved_by !== y.reserved_by ||
      x.identifier !== y.identifier ||
      x.campaign_id !== y.campaign_id
    ) return false;
  }
  return true;
}

function sameReservations(a: Reservation[], b: Reservation[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.status !== y.status ||
      x.expires_at !== y.expires_at ||
      x.client_name !== y.client_name ||
      x.broker_name !== y.broker_name ||
      x.duration_minutes !== y.duration_minutes
    ) return false;
  }
  return true;
}

export function MapaGeral() {
  const { id } = useParams<{ id: string }>();
  const [units, setUnits] = useState<FlatUnit[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    const load = async (showLoader = false) => {
      if (showLoader && mountedRef.current) setLoading(true);

      try {
        if (!id) {
          if (!cancelled) {
            setUnits([]);
            setReservations([]);
          }
          return;
        }

        const campaign = await api.getCampaign(id);
        const [u, r] = await Promise.all([
          api.getUnits(id),
          api.getReservations(id),
        ]);

        if (cancelled) return;

        const nextUnits = u.map((unit) => ({
          ...unit,
          campaign_name: campaign.name,
          campaign_type: campaign.type,
        }));

        setUnits((prev) => (sameUnits(prev, nextUnits) ? prev : nextUnits));
        setReservations((prev) => (sameReservations(prev, r) ? prev : r));
      } catch (err) {
        if (!cancelled) {
          setUnits([]);
          setReservations([]);
        }
      } finally {
        if (showLoader && !cancelled && mountedRef.current) setLoading(false);
      }
    };

    void load(true);

    const interval = setInterval(() => {
      void load(false);
    }, 1000);

    return () => {
      cancelled = true;
      mountedRef.current = false;
      clearInterval(interval);
    };
  }, [id]);

  const stats = useMemo(() => {
    const total = units.length;
    const available = units.filter((u) => u.status === 'available').length;
    const reserved = units.filter((u) => u.status === 'reserved').length;
    const sold = units.filter((u) => u.status === 'sold').length;
    const blocked = units.filter((u) => u.status === 'blocked').length;
    return { total, available, reserved, sold, blocked };
  }, [units]);

  if (!id) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
          Campanha não informada na rota.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-[1800px] p-4 sm:p-6 lg:p-8">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h3 className="text-2xl font-black tracking-tight text-slate-900">Mapa Geral</h3>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Total Geral" value={stats.total} tone="slate" />
            <StatCard label="Disponíveis" value={stats.available} tone="green" />
            <StatCard label="Reservadas" value={stats.reserved} tone="amber" />
            <StatCard label="Vendidas" value={stats.sold} tone="red" />
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">
            Carregando mapa geral...
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
              {units.map((unit) => {
                const styles =
                  unit.status === 'available'
                    ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-emerald-500 text-white hover:from-emerald-600 hover:to-emerald-700'
                    : unit.status === 'reserved'
                    ? 'bg-gradient-to-br from-amber-400 to-amber-500 border-amber-500 text-amber-950 hover:from-amber-500 hover:to-amber-600'
                    : unit.status === 'sold'
                    ? 'bg-gradient-to-br from-rose-500 to-rose-600 border-rose-500 text-white hover:from-rose-600 hover:to-rose-700'
                    : 'bg-gradient-to-br from-slate-400 to-slate-500 border-slate-600 text-white hover:from-slate-500 hover:to-slate-600';

                return (
                  <button
                    key={`${unit.campaign_id}-${unit.id}`}
                    type="button"
                    className={`group relative flex min-h-28 flex-col items-center justify-center rounded-2xl border-2 p-4 shadow-md transition-all duration-200 hover:shadow-lg hover:scale-105 active:scale-95 ${styles}`}
                  >
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3">
                      <div className="text-center">
                        <div className="text-3xl font-black leading-none tracking-tight">
                          {unit.identifier}
                        </div>
                        <div className="mt-2 text-[11px] font-bold uppercase tracking-widest opacity-80">
                          {statusLabel[unit.status] || unit.status}
                        </div>
                      </div>

                      <div className="space-y-1 text-center">
                        {unit.status === 'reserved' && unit.broker_name && (
                          <div className="truncate text-[13px] font-bold uppercase tracking-wide">
                            {unit.broker_name.split(' ')[0]}
                          </div>
                        )}
                        {unit.status === 'reserved' && unit.expires_at && (
                          <Countdown expiresAt={unit.expires_at} />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}