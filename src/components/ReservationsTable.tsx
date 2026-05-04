import { useEffect, useMemo, useState } from 'react';
import type { Reservation, ReservationLog } from '../types';
import { api } from '../utils/api';




function Countdown({ expiresAt }: { expiresAt: string }) {
  const [, force] = useState(0);

  useEffect(() => {
    const t = setInterval(() => force((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const sec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;



  return (
    <span className="font-mono text-xs font-bold text-amber-700">
      {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  );
}

const statusMap: Record<string, string> = {
  active: 'Ativa',
  expired: 'Expirada',
  cancelled: 'Cancelada',
  sold: 'Vendida',
};

function actionLabel(action: string) {
  const map: Record<string, string> = {
    created: 'Criada',
    renewed: 'Renovada',
    sold: 'Vendida',
    cancelled: 'Reserva cancelada',
    expired: 'Expirada',
    edited: 'Editada',
  };
  return map[action] || action;
}
function actionBadgeClass(action: string) {
  const map: Record<string, string> = {
    created: 'bg-blue-50 text-blue-700 border-blue-200',
    renewed: 'bg-amber-50 text-amber-700 border-amber-200',
    sold: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
    expired: 'bg-slate-100 text-slate-600 border-slate-200',
    edited: 'bg-violet-50 text-violet-700 border-violet-200',
  };

  return map[action] || 'bg-slate-100 text-slate-700 border-slate-200';
}
function RenewModal({
  open,
  onClose,
  reservation,
  hours,
  setHours,
  clientName,
  setClientName,
  brokerName,
  setBrokerName,
  showDetails,
  setShowDetails,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  reservation: Reservation | null;
  hours: string;
  setHours: (value: string) => void;
  clientName: string;
  setClientName: (value: string) => void;
  brokerName: string;
  setBrokerName: (value: string) => void;
  showDetails: boolean;
  setShowDetails: (value: boolean) => void;
  onSave: () => void;
}) {
  if (!open || !reservation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm" onMouseDown={onClose}>
      <div className="w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Renovar reserva</div>
            <h3 className="text-xl font-black text-slate-900">{reservation.unit_identifier}</h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Fechar
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">Horas</span>
            <input
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
              type="number"
              min="1"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            className="text-sm font-semibold text-blue-700"
          >
            {showDetails ? 'Ocultar detalhes' : 'Editar cliente/corretor'}
          </button>

          {showDetails && (
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-slate-700">Cliente</span>
                <input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                  type="text"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-slate-700">Corretor</span>
                <input
                  value={brokerName}
                  onChange={(e) => setBrokerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                  type="text"
                />
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                const durationMinutes = Number(hours) * 60;
                if (!hours || durationMinutes <= 0 || isNaN(durationMinutes)) {
                  alert('Por favor, insira um valor válido de horas (maior que 0)');
                  return;
                }
                onSave();
              }}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700"
            >
              Renovar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function LogModal({
  open,
  onClose,
  unitIdentifier,
  campaignId,
}: {
  open: boolean;
  onClose: () => void;
  unitIdentifier: string | null;
  campaignId: string | null;
}) {
  const [logs, setLogs] = useState<ReservationLog[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!open || !campaignId || !unitIdentifier) return;
      setLoading(true);
      try {
        const data = await api.getLogs(campaignId);
        setLogs(data.filter((l) => l.unit_identifier === unitIdentifier));
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [open, campaignId, unitIdentifier]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6 "
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Auditoria da unidade</div>
            <h3 className="text-xl font-black text-slate-900">{unitIdentifier}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Fechar
          </button>
        </div>

        <div className="max-h-[75vh] overflow-auto">
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Carregando logs...</div>
          ) : logs.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">Nenhum log encontrado para esta unidade.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {logs.map((log) => (
                <div key={log.id} className="grid gap-3 px-5 py-4 md:grid-cols-[150px_1fr_140px_180px] md:items-start">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Ação</div>
                <div
                  className={`mt-1 inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${actionBadgeClass(log.action)}`}
                >
                  {actionLabel(log.action)}
                </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Detalhes</div>
                    <div className="mt-1 text-sm text-slate-700">{log.details}</div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Corretor</div>
                    <div className="mt-1 text-sm font-semibold text-slate-900">{log.actor_name || 'Sistema'}</div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Data</div>
                    <div className="mt-1 text-sm text-slate-700">
                      {new Date(log.created_at).toLocaleString('pt-BR')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ReservationsTable({
  reservations,
  onSell,
  onCancel,
  onRenew,
}: {
  reservations: Reservation[];
  onSell: (r: Reservation) => void;
  onCancel: (r: Reservation) => void;
onRenew: (payload: {
  id: string;
  duration_minutes: number;
  client_name: string;
  broker_name: string;
}) => Promise<void> | void;
}) {
  const [logsTarget, setLogsTarget] = useState<{ unit_identifier: string; campaign_id: string } | null>(null);

  const sorted = useMemo(() => {
    const order: Record<string, number> = { active: 0, expired: 1, sold: 2, cancelled: 3 };
    return [...reservations].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
  }, [reservations]);



  const [renewTarget, setRenewTarget] = useState<Reservation | null>(null);
const [renewHours, setRenewHours] = useState('2');
const [renewClientName, setRenewClientName] = useState('');
const [renewBrokerName, setRenewBrokerName] = useState('');
const [showRenewDetails, setShowRenewDetails] = useState(false);


  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">


        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="whitespace-nowrap"> 
                <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Unidade</th>
                <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Cliente</th>
                <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Corretor</th>
                <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Data Reserva</th>
                <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Duração</th>
                <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Expira em</th>
                <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</th>
                <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 ">
                  <td className="px-3 py-2.5 font-bold text-slate-900">{r.unit_identifier}</td>
                  <td className="px-3 py-2.5 max-w-[150px] truncate whitespace-nowrap text-slate-700">{r.client_name}</td>
                  <td className="px-3 py-2.5 text-slate-500">{r.broker_name}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{new Date(r.created_at).toLocaleString('pt-BR')}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{(r.duration_minutes / 60).toFixed(1)}h</td>
                  <td className="px-3 py-2.5">
                    {r.status === 'active' ? (
                      <Countdown expiresAt={r.expires_at} />
                    ) : (
                      <span className="text-xs text-slate-500">{new Date(r.expires_at).toLocaleString('pt-BR')}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs font-bold ${
                        r.status === 'active'
                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                          : r.status === 'sold'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : r.status === 'expired'
                          ? 'border-slate-200 bg-slate-100 text-slate-600'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {statusMap[r.status] || r.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-nowrap items-center gap-2">
                      {r.status === 'active' && (
                        <>
                          <button
                            onClick={() => onSell(r)}
                            className="whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                          >
                            Vender
                          </button>
                          <button
                            onClick={() => onCancel(r)}
                            className="whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700"
                          >
                            Liberar
                          </button>
                        </>
                      )}
                      {(r.status === 'active' || r.status === 'expired') && (
                        <button
                          onClick={() => {
                            setRenewTarget(r);
                            setRenewHours(String(r.duration_minutes / 60));
                            setRenewClientName(r.client_name);
                            setRenewBrokerName(r.broker_name);
                            setShowRenewDetails(false);
                          }}
                          className="whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"
                        >
                          Renovar
                        </button>
                      )}
                      {r.status !== 'active' && r.status !== 'expired' && (
                        <button
                          onClick={() => onCancel(r)}
                          className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                        >
                          Disponibilizar
                        </button>
                      )}
                      <button
                        onClick={() => setLogsTarget({ unit_identifier: r.unit_identifier, campaign_id: r.campaign_id })}
                        className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                      >
                        Logs
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <LogModal
        open={!!logsTarget}
        onClose={() => setLogsTarget(null)}
        unitIdentifier={logsTarget?.unit_identifier ?? null}
        campaignId={logsTarget?.campaign_id ?? null}
      />

      <RenewModal
        open={!!renewTarget}
        onClose={() => setRenewTarget(null)}
        reservation={renewTarget}
        hours={renewHours}
        setHours={setRenewHours}
        clientName={renewClientName}
        setClientName={setRenewClientName}
        brokerName={renewBrokerName}
        setBrokerName={setRenewBrokerName}
        showDetails={showRenewDetails}
        setShowDetails={setShowRenewDetails}
      onSave={() => {
  if (!renewTarget) return;
  onRenew({
    ...renewTarget,
    duration_minutes: Number(renewHours) * 60,
    client_name: showRenewDetails ? renewClientName : renewTarget.client_name,
    broker_name: showRenewDetails ? renewBrokerName : renewTarget.broker_name,
  });
  setRenewTarget(null);
}}
      />
    </>
  );
}