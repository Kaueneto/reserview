import { useState, useEffect } from 'react';
import type { Unit } from '../types';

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
    <div className="mt-1 inline-flex items-center rounded-full bg-white/30 px-2 py-0.5 shadow-sm">
      <span className="font-mono text-[10px] font-bold tabular-nums tracking-tighter">
        {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
      </span>
    </div>
  );
}

const statusLabel: Record<string, string> = {
  available: 'Disponível',
  reserved: 'Reservado',
  sold: 'Vendido',
  blocked: 'Bloqueado',
};

const statusStyles = {
  available: 'bg-emerald-500 border-emerald-600 text-white shadow-emerald-200',
  reserved: 'bg-amber-400 border-amber-500 text-amber-950 shadow-amber-200',
  sold: 'bg-rose-500 border-rose-600 text-white shadow-rose-200',
  blocked: 'bg-slate-300 border-slate-400 text-slate-600 shadow-transparent',
};

export function UnitMap({
  units,
  onUnitSelect,
  selectedUnitId,
  showValues = false,
}: {
  units: Unit[];
  onUnitSelect: (u: Unit) => void;
  selectedUnitId?: string;
  showValues?: boolean;
}) {
  const formatValue = (value: unknown) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return null;
    return `R$ ${n.toLocaleString('pt-BR')}`;
  };

  return (
    <div className="grid grid-cols-3 gap-2 p-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5">
      {units.map((unit) => {
        const active = selectedUnitId === unit.id;
        const cls = statusStyles[unit.status as keyof typeof statusStyles] || statusStyles.blocked;
        const valueLabel = formatValue((unit as Unit & { valor_total?: unknown }).valor_total);

        return (
          <button
            key={unit.id}
            type="button"
            onClick={() => onUnitSelect(unit)}
            className={`
              group relative flex min-h-[110px] flex-col items-center justify-center
              rounded-xl border-b-4 p-3 transition-all duration-200
              hover:brightness-105 active:scale-95
              ${cls}
              ${active ? 'z-10 scale-[1.02] ring-2 ring-blue-500 ring-offset-2' : 'hover:-translate-y-1'}
            `}
          >
            {active && (
              <div className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-white shadow-lg">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            )}

            <div className="flex flex-col items-center text-center">
              <span className="text-xl font-black leading-none tracking-tight">
                {unit.identifier}
              </span>

              <span className="mt-1 text-[9px] font-bold uppercase tracking-widest opacity-90">
                {statusLabel[unit.status] || unit.status}
              </span>

              {showValues && valueLabel && (
                <span className="mt-1 text-[10px] font-black uppercase tracking-wide opacity-95">
                  {valueLabel}
                </span>
              )}
            </div>

            <div className="mt-2 w-full overflow-hidden text-center">
              {unit.status === 'reserved' && (
                <>
                  {unit.broker_name && (
                    <div className="truncate px-1 text-[11px] font-bold uppercase opacity-90">
                      {unit.broker_name.split(' ')[0]}
                    </div>
                  )}
                  {unit.expires_at && <Countdown expiresAt={unit.expires_at} />}
                </>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}