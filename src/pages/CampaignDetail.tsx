import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, EyeOff, Map as MapIcon } from 'lucide-react';
import { api } from '../utils/api';
import type { Campaign, Reservation, Unit } from '../types';
import { UnitMap } from '../components/UnitMap';
import { ReservationPanel } from '../components/ReservationPanel';
import { ReservationsTable } from '../components/ReservationsTable';

export function CampaignDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [unitFilter, setUnitFilter] = useState('');
  const [showValues, setShowValues] = useState(false);

  const availableUnits = useMemo(() => units.filter((u) => u.status === 'available'), [units]);
  const reservedUnits = useMemo(() => units.filter((u) => u.status === 'reserved'), [units]);
  const soldUnits = useMemo(() => units.filter((u) => u.status === 'sold'), [units]);
  const blockedUnits = useMemo(() => units.filter((u) => u.status === 'blocked'), [units]);
  const expiredReservations = useMemo(() => reservations.filter((r) => r.status === 'expired'), [reservations]);

  const filteredUnits = useMemo(() => {
    const q = unitFilter.trim().toLowerCase();
    if (!q) return units;
    return units.filter((u) => u.identifier.toLowerCase().includes(q));
  }, [units, unitFilter]);

  const totalValue = units.reduce((sum, unit) => sum + (Number(unit.valor_total) || 0), 0);
  const availableValue = availableUnits.reduce((sum, unit) => sum + (Number(unit.valor_total) || 0), 0);
  const reservedValue = reservedUnits.reduce((sum, unit) => sum + (Number(unit.valor_total) || 0), 0);
  const soldValue = soldUnits.reduce((sum, unit) => sum + (Number(unit.valor_total) || 0), 0);
  const expiredValue = expiredReservations.reduce((sum, r) => {
    const unit = units.find((u) => u.id === r.unit_id);
    return sum + (Number(unit?.valor_total) || 0);
  }, 0);

  const load = async () => {
    if (!id) return;
    const [c, u, r] = await Promise.all([
      api.getCampaign(id),
      api.getUnits(id),
      api.getReservations(id)
    ]);
    setCampaign(c);
    setUnits(u);
    setReservations(r);
    if (selectedUnit) setSelectedUnit(u.find((x) => x.id === selectedUnit.id) ?? null);
  };

  useEffect(() => { void load(); }, [id]);

  if (!campaign) return <div className="p-6">Carregando...</div>;

  const handleReserve = async (payload: any) => {
    await api.createReservation(payload);
    setSelectedUnit(null);
    await load();
  };

  const handleSell = async (r: Reservation) => {
    await api.sellReservation(r.id);
    await load();
  };

  const handleCancel = async (r: Reservation) => {
    await api.cancelReservation(r.id);
    await load();
  };

  const handleRenew = async (payload: any) => {
    await api.renewReservation(payload.id, {
      duration_minutes: payload.duration_minutes,
      client_name: payload.client_name,
      broker_name: payload.broker_name,
    });
    await load();
  };

  const formatValue = (value: number) => `R$ ${value.toLocaleString('pt-BR')}`;

const Badge = ({ label, count, value, colorClass }: { label: string, count: number, value: number, colorClass: string }) => {
  const textColorMap: Record<string, string> = {
    'bg-slate-100 text-slate-700': 'text-slate-700',
    'bg-emerald-100 text-emerald-800': 'text-emerald-800',
    'bg-amber-100 text-amber-800': 'text-amber-800',
    'bg-rose-100 text-rose-800': 'text-rose-800',
  };
  
  const textColor = textColorMap[colorClass] || 'text-slate-600';

  return (
    <div className="flex flex-col items-end min-w-[100px]">
      <span className={`rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${colorClass}`}>
        {count} {label}
      </span>
      {showValues && (
        <span className={`mt-1 pr-2 text-sm tracking-tight ${textColor}`}>
          {formatValue(value)}
        </span>
      )}
    </div>
  );
};

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* HEADER */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-10">
        <div className="mx-auto max-w-[1600px] px-4 py-4 lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            
            {/* parte esuqerda: Voltar + Nome da Campanha */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                ← Início
              </button>
              <div>
                <h1 className="text-xl font-black text-slate-800 leading-tight">{campaign.name}</h1>
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Campanha Ativa</p>
              </div>
            </div>

            {/* parte direita: Badges + bt Mostrar Mapa */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex gap-3">
                <Badge label="Total" count={units.length} value={totalValue} colorClass="bg-slate-100 text-slate-700" />
                <Badge label="Disponível" count={availableUnits.length} value={availableValue} colorClass="bg-emerald-100 text-emerald-800" />
                <Badge label="Reservado" count={reservedUnits.length} value={reservedValue} colorClass="bg-amber-100 text-amber-800" />
                <Badge label="Vendido" count={soldUnits.length} value={soldValue} colorClass="bg-rose-100 text-rose-800" />
              </div>

              <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
                <button
                  type="button"
                  onClick={() => setShowValues(!showValues)}
                  className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
                  title={showValues ? "Ocultar valores" : "Mostrar valores"}
                >
                  {showValues ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
                <button
                  onClick={() => window.open(`/campaign/${campaign.id}/mapview`, '_blank')}
                  className="flex items-center gap-2 rounded-full bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-700 transition-all"
                >
                  <MapIcon size={14} />
                  MAPA GERAL
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 gap-6 p-4 lg:grid-cols-[1fr_1.7fr] lg:p-6">
        
        {/* COLUNA ESQUERDA: MAPA */}
        <div className="flex flex-col rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-100 p-4 bg-slate-50/50 flex justify-between items-center">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Mapa de Unidades</span>
            <div className="flex gap-4 text-[10px] font-bold uppercase text-slate-400">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Livre</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> Reservado</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> Vendido</span>
            </div>
          </div>
          <div className="flex-1 p-4">
            <UnitMap
              units={filteredUnits}
              onUnitSelect={setSelectedUnit}
              selectedUnitId={selectedUnit?.id}
              showValues={showValues}
            />
          </div>
        </div>

        {/* COLUNA DIREITA: RESERVA E TABELA */}
        <div className="flex flex-col gap-6">
          <div className="rounded-3xl border border-slate-200 bg-white shadow-sm">
             <ReservationPanel
              campaign={campaign}
              selectedUnit={selectedUnit}
              availableUnits={availableUnits}
              onSelectUnit={setSelectedUnit}
              onReserve={handleReserve}
              onBack={() => navigate('/')}
            />
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
               <h3 className="text-sm font-bold text-slate-700">Histórico de Reservas</h3>
            </div>
            <ReservationsTable
              reservations={reservations}
              onSell={handleSell}
              onCancel={handleCancel}
              onRenew={handleRenew}
            />
          </div>
        </div>
      </main>
    </div>
  );
}