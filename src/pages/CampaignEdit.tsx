import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '../utils/api';
import type { Campaign, Unit } from '../types';

type CampaignType = 'APARTAMENTO' | 'LOTEAMENTO';

type ManualUnit = {
  identifier: string;
  quadra?: string | null;
  lote?: string | null;
  area?: number | null;
  valor_total?: number | null;
};

export function CampaignEdit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [showValues, setShowValues] = useState(false);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    name: '',
    type: 'APARTAMENTO' as CampaignType,
    reservation_duration_minutes: 120,
  });

  const [newUnit, setNewUnit] = useState<ManualUnit>({
    identifier: '',
    quadra: '',
    lote: '',
    area: null,
    valor_total: null,
  });

  const [spreadsheetFile, setSpreadsheetFile] = useState<File | null>(null);

  const availableUnits = useMemo(() => units.filter((u) => u.status === 'available'), [units]);
  const reservedUnits = useMemo(() => units.filter((u) => u.status === 'reserved'), [units]);
  const soldUnits = useMemo(() => units.filter((u) => u.status === 'sold'), [units]);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    const c = await api.getCampaign(id);
    const u = await api.getUnits(id);
    setCampaign(c);
    setUnits(u);
    setForm({
      name: c.name,
      type: c.type as CampaignType,
      reservation_duration_minutes: c.reservation_duration_minutes,
    });
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [id]);

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    await api.updateCampaign(id, {
      name: form.name,
      type: form.type,
      reservation_duration_minutes: form.reservation_duration_minutes,
    });
    await load();
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    await api.addUnit(id, {
      identifier: newUnit.identifier.trim(),
      quadra: newUnit.quadra?.trim() || null,
      lote: newUnit.lote?.trim() || null,
      area: newUnit.area,
      valor_total: newUnit.valor_total,
    });

    setNewUnit({ identifier: '', quadra: '', lote: '', area: null, valor_total: null });
    await load();
  };

  const handleDeleteUnit = async (unitId: string) => {
    await api.deleteUnit(unitId);
    await load();
  };

  const handleImport = async () => {
    if (!id || !spreadsheetFile) return;
    const formData = new FormData();
    formData.append('file', spreadsheetFile);
    await api.importUnits(id, formData);
    setSpreadsheetFile(null);
    await load();
  };

  const formatValue = (value: number) => `R$ ${value.toLocaleString('pt-BR')}`;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-7xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          Carregando...
        </div>
      </div>
    );
  }

  if (!campaign) return null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 lg:px-6">
          <button
            onClick={() => navigate('/')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            ← Início
          </button>

          <div>
            <div className="text-sm uppercase tracking-wider text-slate-400">Editar campanha</div>
            <h1 className="text-2xl font-black">{campaign.name}</h1>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_1.5fr] lg:px-6">
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-black">Dados da campanha</h2>
              <button
                type="button"
                onClick={() => setShowValues((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {showValues ? <EyeOff size={14} /> : <Eye size={14} />}
                {showValues ? 'Ocultar valores' : 'Mostrar valores'}
              </button>
            </div>

            <form onSubmit={handleSaveCampaign} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Nome</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Tipo</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value as CampaignType }))}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
                >
                  <option value="APARTAMENTO">Apartamento</option>
                  <option value="LOTEAMENTO">Loteamento</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Duração padrão (min)
                </label>
                <input
                  type="number"
                  min={30}
                  step={30}
                  value={form.reservation_duration_minutes}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      reservation_duration_minutes: Number(e.target.value),
                    }))
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
                />
              </div>

              <button className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800">
                Salvar campanha
              </button>
            </form>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-black">Adicionar unidade manual</h2>
            <form onSubmit={handleAddUnit} className="grid gap-3">
              <input
                value={newUnit.identifier}
                onChange={(e) => setNewUnit((p) => ({ ...p, identifier: e.target.value }))}
                placeholder="Identificador"
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
              />
              <div className="grid gap-3 lg:grid-cols-2">
                <input
                  value={newUnit.quadra ?? ''}
                  onChange={(e) => setNewUnit((p) => ({ ...p, quadra: e.target.value }))}
                  placeholder="Quadra"
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
                />
                <input
                  value={newUnit.lote ?? ''}
                  onChange={(e) => setNewUnit((p) => ({ ...p, lote: e.target.value }))}
                  placeholder="Lote"
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
                />
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <input
                  type="number"
                  value={newUnit.area ?? ''}
                  onChange={(e) =>
                    setNewUnit((p) => ({
                      ...p,
                      area: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                  placeholder="Área"
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
                />
                <input
                  type="number"
                  value={newUnit.valor_total ?? ''}
                  onChange={(e) =>
                    setNewUnit((p) => ({
                      ...p,
                      valor_total: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                  placeholder="Valor total"
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
                />
              </div>
              <button className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500">
                Adicionar unidade
              </button>
            </form>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-black">Importar planilha</h2>
            <div className="flex flex-col gap-3">
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setSpreadsheetFile(e.target.files?.[0] ?? null)}
                className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2"
              />
              <button
                type="button"
                onClick={handleImport}
                disabled={!spreadsheetFile}
                className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Importar unidades
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-black">Unidades atuais</h2>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                {units.length} Total
              </span>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                {availableUnits.length} Disponível
              </span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                {reservedUnits.length} Reservado
              </span>
              <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-800">
                {soldUnits.length} Vendido
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {units.map((unit) => (
              <div key={unit.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-lg font-black">{unit.identifier}</div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      {unit.status}
                    </div>
                    {showValues && unit.valor_total != null && (
                      <div className="mt-1 text-sm font-bold text-slate-700">
                        {formatValue(Number(unit.valor_total))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteUnit(unit.id)}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}