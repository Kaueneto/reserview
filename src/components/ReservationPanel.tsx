import { useMemo, useState } from 'react';
import type { Campaign, Unit } from '../types';

export function ReservationPanel({
  //campaign,
  selectedUnit,
  availableUnits,
  onSelectUnit,
  onReserve,
  onBack,
}: {
  campaign: Campaign;
  selectedUnit: Unit | null;
  availableUnits: Unit[];
  onSelectUnit: (u: Unit | null) => void;
  onReserve: (payload: {
    unit_id: string;
    unit_identifier: string;
    campaign_id: string;
    client_name: string;
    broker_name: string;
    duration_minutes: number;
  }) => void;
  onBack: () => void;
}) {
  const [clientName, setClientName] = useState('');
  const [brokerName, setBrokerName] = useState('');
  const [hours, setHours] = useState('2');
  const [unitSearch, setUnitSearch] = useState('');
  const [showList, setShowList] = useState(false);

const filtered = useMemo(
  () =>
    availableUnits
      .filter((u) => u.status === 'available')
      .filter((u) => u.identifier.toLowerCase().includes(unitSearch.toLowerCase()))
      .slice(0, 12),
  [availableUnits, unitSearch]
);

const submit = (e: React.FormEvent) => {
  e.preventDefault();

  if (!selectedUnit) {
    alert('Selecione uma unidade.');
    return;
  }

  const unitStillAvailable = availableUnits.some(
    (u) => u.id === selectedUnit.id && u.status === 'available'
  );

  if (!unitStillAvailable) {
    alert('Essa unidade já está reservada ou ja foi vendida.');
    onSelectUnit(null);
    setUnitSearch('');
    return;
  }

  if (!clientName.trim() || !brokerName.trim()) {
    alert('Preencha cliente e corretor.');
    return;
  }

  onReserve({
    unit_id: selectedUnit.id,
    unit_identifier: selectedUnit.identifier,
    campaign_id: selectedUnit.campaign_id,
    client_name: clientName.trim(),
    broker_name: brokerName.trim(),
    duration_minutes: Number(hours) * 60,
  });

  //setClientName('');
 // setBrokerName('');
  setHours('2');
  setUnitSearch('');
};
  return (
    <form onSubmit={submit} className="space-y-5 p-5">
      <div className="grid gap-3 lg:grid-cols-[1fr_180px]">
        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Unidade</label>
          <input
            value={selectedUnit ? selectedUnit.identifier : unitSearch}
            onChange={(e) => {
              setUnitSearch(e.target.value);
              setShowList(true);
              if (!e.target.value) onSelectUnit(null);
            }}
            onFocus={() => setShowList(true)}
            placeholder="Digite ou selecione no mapa..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-400"
          />
          {showList && filtered.length > 0 && (
            <div className="mt-2 max-h-52 overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
              {filtered.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onMouseDown={() => {
                    onSelectUnit(u);
                    setUnitSearch(u.identifier);
                    setShowList(false);
                  }}
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  {u.identifier}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Duração (horas)</label>
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-400"
          />
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Cliente</label>
          <input
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-400"
            placeholder="Nome do cliente"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Corretor</label>
          <input
            value={brokerName}
            onChange={(e) => setBrokerName(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-400"
            placeholder="Nome do corretor"
          />
        </div>
      </div>

      <div className="flex gap-3 pt-4">
        <button
          type="button"
          onClick={onBack}
          className="h-11 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>

        <button
          type="submit"
          disabled={!selectedUnit || !clientName.trim() || !brokerName.trim()}
          className="h-11 flex-[1.4] rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Reservar
        </button>
      </div>
    </form>
  );
}