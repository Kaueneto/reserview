import { useEffect, useMemo, useState } from 'react';
import CurrencyInput from 'react-currency-input-field';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { api } from '../utils/api';
import type { Campaign, Unit } from '../types';

type CampaignType = 'APARTAMENTO' | 'LOTEAMENTO';

type UnitFormState = {
  identifier: string;
  quadra: string;
  lote: string;
  area: string;
  valor_total: string;
};

const emptyUnitForm: UnitFormState = {
  identifier: '',
  quadra: '',
  lote: '',
  area: '',
  valor_total: '',
};

export function CampaignEdit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [showValues, setShowValues] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [campaignFeedback, setCampaignFeedback] = useState<string | null>(null);
  const [unitError, setUnitError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    type: 'APARTAMENTO' as CampaignType,
    reservation_duration_minutes: 120,
  });

  const [newUnitForm, setNewUnitForm] = useState<UnitFormState>(emptyUnitForm);
  const [spreadsheetFile, setSpreadsheetFile] = useState<File | null>(null);

  const [editUnit, setEditUnit] = useState<Unit | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<UnitFormState>(emptyUnitForm);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pendingDeleteAll, setPendingDeleteAll] = useState(false);
  const [doubleConfirm, setDoubleConfirm] = useState(false);

  const availableUnits = useMemo(() => units.filter((u) => u.status === 'available'), [units]);
  const reservedUnits = useMemo(() => units.filter((u) => u.status === 'reserved'), [units]);
  const soldUnits = useMemo(() => units.filter((u) => u.status === 'sold'), [units]);

  const totalValue = useMemo(() => units.reduce((sum, u) => sum + (Number(u.valor_total) || 0), 0), [units]);
  const availableValue = useMemo(() => availableUnits.reduce((sum, u) => sum + (Number(u.valor_total) || 0), 0), [availableUnits]);
  const reservedValue = useMemo(() => reservedUnits.reduce((sum, u) => sum + (Number(u.valor_total) || 0), 0), [reservedUnits]);
  const soldValue = useMemo(() => soldUnits.reduce((sum, u) => sum + (Number(u.valor_total) || 0), 0), [soldUnits]);
  const totalArea = useMemo(() => units.reduce((sum, u) => sum + (Number(u.area) || 0), 0), [units]);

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

  const formatValue = (value: number) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value || 0);

  const normalizeIdentifier = (value: string) => value.trim().toLowerCase();

  const hasDuplicateUnit = (payload: {
    identifier: string;
    quadra?: string | null;
    lote?: string | null;
    currentUnitId?: string;
  }) => {
    return units.some((u) => {
      if (payload.currentUnitId && u.id === payload.currentUnitId) return false;

      if (form.type === 'APARTAMENTO') {
        return normalizeIdentifier(u.identifier || '') === normalizeIdentifier(payload.identifier || '');
      }

      return (
        normalizeIdentifier(u.quadra || '') === normalizeIdentifier(payload.quadra || '') &&
        normalizeIdentifier(u.lote || '') === normalizeIdentifier(payload.lote || '')
      );
    });
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    try {
      setSavingCampaign(true);
      setCampaignFeedback(null);

      await api.updateCampaign(id, {
        name: form.name.trim(),
        type: form.type,
        reservation_duration_minutes: Number(form.reservation_duration_minutes),
      });

      await load();
      setCampaignFeedback('Campanha salva com sucesso.');
    } catch (error: any) {
      setCampaignFeedback(error?.response?.data?.error || error?.message || 'Erro ao salvar campanha.');
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    const payload = {
      identifier: newUnitForm.identifier.trim(),
      quadra: newUnitForm.quadra.trim() || null,
      lote: newUnitForm.lote.trim() || null,
      area: newUnitForm.area ? Number(newUnitForm.area) : null,
      valor_total: newUnitForm.valor_total ? Number(newUnitForm.valor_total) : null,
    };

    if (hasDuplicateUnit(payload)) {
      setUnitError(
        form.type === 'APARTAMENTO'
          ? 'Já existe uma unidade com esse identificador.'
          : 'Já existe uma unidade com essa quadra e lote.'
      );
      return;
    }

    try {
      setUnitError(null);
      await api.addUnit(id, payload);
      setNewUnitForm(emptyUnitForm);
      await load();
    } catch (error: any) {
      setUnitError(error?.response?.data?.error || error?.message || 'Erro ao adicionar unidade.');
    }
  };

  const handleDeleteUnit = async (unit: Unit) => {
    if ((unit.status === 'reserved' || unit.status === 'sold') && pendingDeleteId !== unit.id) {
      setPendingDeleteId(unit.id);
      setDoubleConfirm(false);
      return;
    }
    if ((unit.status === 'reserved' || unit.status === 'sold') && !doubleConfirm) {
      setDoubleConfirm(true);
      return;
    }
    await api.deleteUnit(unit.id);
    setPendingDeleteId(null);
    setDoubleConfirm(false);
    await load();
  };

  const handleDeleteAllUnits = async () => {
    if (!pendingDeleteAll) {
      setPendingDeleteAll(true);
      setDoubleConfirm(false);
      return;
    }
    if (!doubleConfirm) {
      setDoubleConfirm(true);
      return;
    }
    for (const unit of units) {
      await api.deleteUnit(unit.id);
    }
    setPendingDeleteAll(false);
    setDoubleConfirm(false);
    await load();
  };

  const openEditModal = (unit: Unit) => {
    setEditUnit(unit);
    setUnitError(null);
    setEditForm({
      identifier: unit.identifier || '',
      quadra: unit.quadra || '',
      lote: unit.lote || '',
      area: unit.area != null ? String(unit.area) : '',
      valor_total: unit.valor_total != null ? String(unit.valor_total) : '',
    });
    setEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditUnit(null);
  };

  const handleEditUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUnit) return;

    const payload = {
      identifier: editForm.identifier.trim(),
      quadra: editForm.quadra.trim() || null,
      lote: editForm.lote.trim() || null,
      area: editForm.area ? Number(editForm.area) : null,
      valor_total: editForm.valor_total ? Number(editForm.valor_total) : null,
    };

    if (hasDuplicateUnit({ ...payload, currentUnitId: editUnit.id })) {
      setUnitError(
        form.type === 'APARTAMENTO'
          ? 'Já existe outra unidade com esse identificador.'
          : 'Já existe outra unidade com essa quadra e lote.'
      );
      return;
    }

    try {
      setUnitError(null);
      await api.updateUnit(editUnit.id, payload);
      closeEditModal();
      await load();
    } catch (error: any) {
      setUnitError(error?.response?.data?.error || error?.message || 'Erro ao editar unidade.');
    }
  };

  const handleImport = async () => {
    if (!id || !spreadsheetFile) return;
    const formData = new FormData();
    formData.append('file', spreadsheetFile);
    await api.importUnits(id, formData);
    setSpreadsheetFile(null);
    await load();
  };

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
    <div className="flex items-center gap-3">
      <button
        onClick={() => navigate('/')}
        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
      >
        ← Início
      </button>

      <div>
        <div className="text-xs uppercase tracking-wider text-slate-400">Editar campanha</div>
        <h1 className="text-xl font-semibold text-slate-900">{campaign.name}</h1>
      </div>
    </div>
  </div>
</div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_1.5fr] lg:px-6">
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Dados da campanha</h2>
              <button
                type="button"
                onClick={() => setShowValues((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Duração padrão (min)</label>
                <input
                  type="number"
                  min={1}
                  value={form.reservation_duration_minutes}
                  onChange={(e) => setForm((p) => ({ ...p, reservation_duration_minutes: Number(e.target.value) }))}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
                />
              </div>

              {campaignFeedback && (
                <div className={`rounded-xl px-4 py-3 text-sm ${campaignFeedback.includes('sucesso') ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                  {campaignFeedback}
                </div>
              )}

              <button
                type="submit"
                disabled={savingCampaign}
                className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingCampaign ? 'Salvando...' : 'Salvar campanha'}
              </button>
            </form>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">Adicionar unidade manual</h2>

            {unitError && !editModalOpen && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {unitError}
              </div>
            )}

            <form onSubmit={handleAddUnit} className="grid gap-3 md:grid-cols-2">
              <input
                value={newUnitForm.identifier}
                onChange={(e) => setNewUnitForm((p) => ({ ...p, identifier: e.target.value }))}
                placeholder="Identificador"
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
              />
              <input
                value={newUnitForm.quadra}
                onChange={(e) => setNewUnitForm((p) => ({ ...p, quadra: e.target.value }))}
                placeholder="Quadra"
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
              />
              <input
                value={newUnitForm.lote}
                onChange={(e) => setNewUnitForm((p) => ({ ...p, lote: e.target.value }))}
                placeholder="Lote"
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
              />
              <input
                type="number"
                step="any"
                value={newUnitForm.area}
                onChange={(e) => setNewUnitForm((p) => ({ ...p, area: e.target.value }))}
                placeholder="Área"
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
              />
              <CurrencyInput
                value={newUnitForm.valor_total}
                decimalsLimit={2}
                decimalSeparator="," 
                groupSeparator="."
                prefix="R$ "
                intlConfig={{ locale: 'pt-BR', currency: 'BRL' }}
                onValueChange={(_, __, values) => {
                  setNewUnitForm((p) => ({ ...p, valor_total: values?.value ?? '' }));
                }}
                placeholder="Valor total"
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400 md:col-span-2"
              />
              <button className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 md:col-span-2">
                Adicionar unidade
              </button>
            </form>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">Importar planilha</h2>
            <div className="space-y-3">
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setSpreadsheetFile(e.target.files?.[0] ?? null)}
                className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2"
              />
              <button
                type="button"
                onClick={handleImport}
                className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Importar unidades
              </button>
            </div>
          </div>
        </div>

        <div className={`rounded-3xl border p-5 shadow-sm transition-colors ${
          pendingDeleteAll 
            ? 'bg-red-100 border-red-300' 
            : 'bg-white border-slate-200'
        }`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
  <div>
    <h2 className="text-lg font-semibold">Unidades atuais</h2>
  </div>

  <div className="flex items-start gap-3">
    <div className="text-right">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Área total geral</div>
      <div className="text-xs text-slate-600">{totalArea.toLocaleString('pt-BR')} m²</div>
    </div>

    <button
      type="button"
      onClick={handleDeleteAllUnits}
      className="flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
    >
      <Trash2 size={14} />
      Excluir todas
    </button>
  </div>
</div>

          {pendingDeleteAll && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {doubleConfirm
                ? 'Tem certeza absoluta? Esta ação irá remover TODAS as unidades e não pode ser desfeita. Clique novamente para confirmar.'
                : 'Tem certeza que deseja excluir todas as unidades? Clique novamente para confirmar.'}
            </div>
          )}

        <div className="flex flex-row justify-center gap-4 py-2 text-xs font-bold w-full">
        <div className="flex flex-col items-center">
            <span className="rounded-full px-3 py-1 bg-slate-100 text-slate-700">{units.length} Total</span>
            <span className={`mt-1 rounded-full px-2 py-1 bg-slate-200 text-slate-600 text-center h-6 flex items-center ${!showValues ? 'invisible' : ''}`}>
                {formatValue(totalValue)}
            </span>
        </div>

        <div className="flex flex-col items-center">
            <span className="rounded-full px-3 py-1 bg-emerald-100 text-emerald-800">{availableUnits.length} Disponível</span>
            <span className={`mt-1 rounded-full px-2 py-1 bg-green-200 text-slate-600 text-center h-6 flex items-center ${!showValues ? 'invisible' : ''}`}>
                {formatValue(availableValue)}
            </span>
        </div>

        <div className="flex flex-col items-center">
            <span className="rounded-full px-3 py-1 bg-amber-100 text-amber-800">{reservedUnits.length} Reservado</span>
            <span className={`mt-1 rounded-full px-2 py-1 bg-amber-200 text-slate-600 text-center h-6 flex items-center ${!showValues ? 'invisible' : ''}`}>
                {formatValue(reservedValue)}
            </span>
        </div>

        <div className="flex flex-col items-center">
            <span className="rounded-full px-3 py-1 bg-rose-100 text-rose-800">{soldUnits.length} Vendido</span>
            <span className={`mt-1 rounded-full px-2 py-1 bg-red-500 text-white text-center h-6 flex items-center ${!showValues ? 'invisible' : ''}`}>
                {formatValue(soldValue)}
            </span>
        </div>
        </div>
<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
  {units.map((unit) => {
    let statusColor = '';
    let statusLabel = '';

    if (unit.status === 'available') {
      statusColor = 'bg-emerald-100 text-emerald-800';
      statusLabel = 'Disponível';
    } else if (unit.status === 'reserved') {
      statusColor = 'bg-amber-100 text-amber-800';
      statusLabel = 'Reservado';
    } else if (unit.status === 'sold') {
      statusColor = 'bg-rose-100 text-rose-800';
      statusLabel = 'Vendido';
    }

    return (
      <div
        key={unit.id}
        className={`relative rounded-2xl border p-3 shadow-sm transition-colors ${
          pendingDeleteId === unit.id ? 'border-rose-300 bg-rose-50' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-lg font-black leading-none text-slate-900">{unit.identifier}</div>

            <div className={`mt-2 inline-flex rounded-full px-2 py-1 text-[11px] font-bold ${statusColor}`}>
              {statusLabel}
            </div>
          </div>

          <div className="shrink-0 text-right">
           
            <div className="text-xs font-semibold text-slate-600">
              {unit.area != null ? `${unit.area} m²` : ' '}
            </div>
          </div>
        </div>

        <div className="space-y-1 text-xs text-slate-500">
          {unit.quadra && <div>Quadra: {unit.quadra}</div>}
          {unit.lote && <div>Lote: {unit.lote}</div>}
        </div>

        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => openEditModal(unit)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-500 transition-colors hover:bg-blue-100"
            title="Editar unidade"
            aria-label={`Editar unidade ${unit.identifier}`}
          >
            <Pencil size={14} />
          </button>

          <button
            type="button"
            onClick={() => handleDeleteUnit(unit)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-500 transition-colors hover:bg-red-100"
            title="Excluir unidade"
            aria-label={`Excluir unidade ${unit.identifier}`}
          >
            <Trash2 size={14} />
          </button>
        </div>

        {showValues && unit.valor_total != null && (
          <div className="absolute bottom-3 left-3 text-xs font-bold text-slate-700">
            {formatValue(Number(unit.valor_total))}
          </div>
        )}

        {pendingDeleteId === unit.id && (
          <div className="mt-2 rounded border border-rose-400 bg-rose-200 p-2 text-center text-[11px] font-bold text-rose-900">
            {doubleConfirm ? 'Tem certeza que deseja excluir esta unidade?' : 'Unidade reservada ou vendida - Clique novamente para confirmar a exclusão'}
          </div>
        )}
      </div>
    );
  })}
</div>
        </div>
      </div>

      {editModalOpen && editUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="mb-5 text-xl font-semibold">Editar unidade</h3>

            {unitError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {unitError}
              </div>
            )}

            <form onSubmit={handleEditUnit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold">Identificador</label>
                <input
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  value={editForm.identifier}
                  onChange={(e) => setEditForm((f) => ({ ...f, identifier: e.target.value }))}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Quadra</label>
                  <input
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    value={editForm.quadra}
                    onChange={(e) => setEditForm((f) => ({ ...f, quadra: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Lote</label>
                  <input
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    value={editForm.lote}
                    onChange={(e) => setEditForm((f) => ({ ...f, lote: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Área</label>
                  <input
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    value={editForm.area}
                    onChange={(e) => setEditForm((f) => ({ ...f, area: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Valor total</label>
                  <CurrencyInput
                    value={editForm.valor_total}
                    decimalsLimit={2}
                    decimalSeparator="," 
                    groupSeparator="."
                    prefix="R$ "
                    intlConfig={{ locale: 'pt-BR', currency: 'BRL' }}
                    onValueChange={(_, __, values) => {
                      setEditForm((f) => ({ ...f, valor_total: values?.value ?? '' }));
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
                    placeholder="R$ 0,00"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
