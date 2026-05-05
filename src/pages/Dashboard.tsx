import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreVertical, Edit2, Trash2, MapPin, Clock, Building2 } from 'lucide-react';
import { api } from '../utils/api';
import type { Campaign } from '../types';
import { useNavigate } from 'react-router-dom';


type CampaignType = 'APARTAMENTO' | 'LOTEAMENTO';
type ApartmentUnitRow = { identifier: string };
type LotRow = { quadra: string; start: string; end: string };

type ToastType = 'success' | 'error';
interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

export function Dashboard() {
    const navigate = useNavigate();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCampaign, setNewCampaign] = useState({
    name: '',
    type: 'APARTAMENTO' as CampaignType,
    reservation_duration_minutes: 120,
  });

  const [apartmentUnits, setApartmentUnits] = useState<ApartmentUnitRow[]>([{ identifier: '' }]);
  const [lotRows, setLotRows] = useState<LotRow[]>([{ quadra: '', start: '', end: '' }]);

  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteText, setDeleteText] = useState('');

  // Dropdown menu state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Toast notifications
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastCounter = useRef(0);

  const showToast = (message: string, type: ToastType) => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    void loadCampaigns();
  }, []);

  const loadCampaigns = async () => {
    const data = await api.getCampaigns();
    setCampaigns(data);
  };

  const campaignNameExists = campaigns.some(
    (c) => c.name.toLowerCase().trim() === newCampaign.name.toLowerCase().trim()
  );

  const generatedUnits = useMemo(() => {
    if (newCampaign.type === 'APARTAMENTO') {
      return apartmentUnits
        .map((u) => u.identifier.trim())
        .filter(Boolean)
        .map((identifier) => ({ identifier }));
    }

    return lotRows.flatMap((row) => {
      const quadra = row.quadra.trim();
      const start = Number(row.start);
      const end = Number(row.end);

      if (!quadra || !start || !end || end < start) return [];

      return Array.from({ length: end - start + 1 }, (_, i) => {
        const lote = start + i;
        return {
          identifier: `${quadra}-L${String(lote).padStart(2, '0')}`,
          quadra,
          lote: String(lote),
        };
      });
    });
  }, [newCampaign.type, apartmentUnits, lotRows]);

  const addApartmentRow = () => setApartmentUnits((prev) => [...prev, { identifier: '' }]);
  const removeApartmentRow = (index: number) => setApartmentUnits((prev) => prev.filter((_, i) => i !== index));
  const updateApartmentRow = (index: number, value: string) =>
    setApartmentUnits((prev) => prev.map((row, i) => (i === index ? { ...row, identifier: value } : row)));

  const addLotRow = () => setLotRows((prev) => [...prev, { quadra: '', start: '', end: '' }]);
  const removeLotRow = (index: number) => setLotRows((prev) => prev.filter((_, i) => i !== index));
  const updateLotRow = (index: number, key: keyof LotRow, value: string) =>
    setLotRows((prev) => prev.map((row, i) => (i === index ? { ...row, [key]: value } : row)));


  const [spreadsheetFile, setSpreadsheetFile] = useState<File | null>(null);

const handleDownloadTemplate = () => {
  const isApartamento = newCampaign.type === 'APARTAMENTO';

  const rows =
    isApartamento
      ? [
          ['identificador', 'area', 'valor_total'],
          ['A101', '65.5', '350000'],
          ['A102', '70', '380000'],
        ]
      : [
          ['quadra', 'lote', 'area', 'valor_total'],
          ['A', '1', '200', '120000'],
          ['A', '2', '220', '130000'],
        ];

  const csv = rows.map((row) => row.join(';')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = isApartamento ? 'modelo_apartamento.csv' : 'modelo_loteamento.csv';
  a.click();

  URL.revokeObjectURL(url);
};


  const handleCreateCampaign = async (e: React.FormEvent) => {
  e.preventDefault();

  // validar nome duplicado
  const campaignExists = campaigns.some(
    (c) => c.name.toLowerCase().trim() === newCampaign.name.toLowerCase().trim()
  );

  if (campaignExists) {
    showToast(`Já existe uma campanha com o nome "${newCampaign.name}"`, 'error');
    return;
  }

  const formData = new FormData();
  formData.append('name', newCampaign.name);
  formData.append('type', newCampaign.type);
  formData.append('reservation_duration_minutes', String(newCampaign.reservation_duration_minutes));
  formData.append('manualUnits', JSON.stringify(generatedUnits));

  if (spreadsheetFile) {
    formData.append('file', spreadsheetFile);
  }

await api.createCampaignWithFile(formData);

  setShowCreateModal(false);
  setNewCampaign({ name: '', type: 'APARTAMENTO', reservation_duration_minutes: 120 });
  setApartmentUnits([{ identifier: '' }]);
  setLotRows([{ quadra: '', start: '', end: '' }]);
  setSpreadsheetFile(null);
  await loadCampaigns();
};
  const handleDeleteCampaign = async () => {
    if (!deleteTarget) return;

    try {
      await api.deleteCampaign(deleteTarget.id);
      setCampaigns((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setShowDeleteModal(false);
      setDeleteTarget(null);
      setDeleteText('');
      showToast(`Campanha "${deleteTarget.name}" excluída com sucesso.`, 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Erro ao excluir campanha';
      showToast(msg, 'error');
    }
  };

  const formatDuration = (minutes: number) => {
    const totalHours = minutes / 60;
    const days = Math.floor(totalHours / 24);
    const hours = Math.floor(totalHours % 24);

    if (days > 0) {
      const dayText = days === 1 ? 'dia' : 'dias';
      const hourText = hours === 1 ? 'hora' : 'horas';
      return hours > 0 ? `(${days} ${dayText} e ${hours} ${hourText})` : `(${days} ${dayText})`;
    }

    const hourText = totalHours === 1 ? 'hora' : 'horas';
    return `${totalHours.toFixed(1)}h`;
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 lg:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight">Gerenciador de Reservas</h1>
            <p className="mt-1 text-sm text-slate-500">Administre campanhas e unidades</p>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"
          >
            + Nova Campanha
          </button>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {campaigns.map((campaign) => (
            <div
              key={campaign.id}
              className="relative rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
            >
              {/* iconzinho de tres pontinhos */}
              <div className="absolute right-4 top-4" ref={openMenuId === campaign.id ? menuRef : null}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setOpenMenuId(openMenuId === campaign.id ? null : campaign.id);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Abrir ações"
                >
                  <MoreVertical size={20} />
                </button>

              {/* dropdown menu */}
            {openMenuId === campaign.id && (
              <div className="absolute right-0 top-10 z-20 min-w-[160px] overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xl">
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setOpenMenuId(null);
                    navigate(`/campaign/${campaign.id}/edit`);
                  }}
                  className="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit2 size={15} />
                  Editar
                </button>

                <div className="mx-3 border-t border-slate-100" />

                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setOpenMenuId(null);
                    setDeleteTarget(campaign);
                    setShowDeleteModal(true);
                    setDeleteText('');
                  }}
                  className="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 size={15} />
                  Excluir
                </button>
              </div>
                )}
              </div>

              <Link to={`/campaign/${campaign.id}`} className="block">
                
              <div className="mb-5 flex items-center justify-between pr-10">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                    campaign.type === 'APARTAMENTO'
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {campaign.type === 'APARTAMENTO' ? (
                    <Building2 size={14} strokeWidth={2.5} />
                  ) : (
                    <MapPin size={14} strokeWidth={2.5} />
                  )}
                  {campaign.type}
                </span>
                
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                  <Clock size={12} />
                  {campaign.reservation_duration_minutes} min
                </span>
              </div>

                <h3 className="text-2xl font-black tracking-tight text-slate-900">{campaign.name}</h3>
                <p className="mt-2 text-sm text-slate-500">Abrir campanha</p>
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* toast notifications */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-center gap-3 rounded-2xl px-5 py-4 text-sm font-semibold shadow-xl transition-all ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white'
                : 'bg-rose-600 text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            )}
            {toast.message}
          </div>
        ))}
      </div>

     {showCreateModal && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6">
    <div className="max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl">
      <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Nova campanha</div>
          <h2 className="text-2xl font-semibold text-slate-900">Criar campanha e unidades</h2>
        </div>

        <button
          onClick={() => setShowCreateModal(false)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Fechar
        </button>
      </div>

      <form onSubmit={handleCreateCampaign} className="max-h-[calc(90vh-88px)] overflow-auto p-6">
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Nome da campanha
            </label>
            <input
              value={newCampaign.name}
              onChange={(e) => setNewCampaign((prev) => ({ ...prev, name: e.target.value }))}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
              required
            />
            {campaignNameExists && (
              <p className="mt-2 text-xs font-medium text-rose-600">
                ⚠ Já existe uma campanha com este nome
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Tipo
            </label>
            <select
              value={newCampaign.type}
              onChange={(e) =>
                setNewCampaign((prev) => ({
                  ...prev,
                  type: e.target.value as CampaignType,
                }))
              }
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
            >
              <option value="APARTAMENTO">Apartamento</option>
              <option value="LOTEAMENTO">Loteamento</option>
            </select>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Duração padrão da reserva (min)
              </label>
              <span className="text-sm font-semibold text-blue-700">
                {formatDuration(newCampaign.reservation_duration_minutes)}
              </span>
            </div>
            <input
              type="number"
              min={30}
              step={30}
              value={newCampaign.reservation_duration_minutes}
              onChange={(e) =>
                setNewCampaign((prev) => ({
                  ...prev,
                  reservation_duration_minutes: Number(e.target.value),
                }))
              }
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-blue-400"
            />
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-blue-300  p-4 bg-amber-50">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Unidades da campanha
              </div>
              <div className="text-sm text-slate-500">
                {newCampaign.type === 'APARTAMENTO'
                  ? 'Digite as unidades manualmente ou anexe uma planilha com os dados necessarios do apartamento.'
                  : 'Digite as unidades manualmente ou anexe uma planilha com os dados necessarios do LOTEAMENTO.'}
              </div>
            </div>

            <div className="text-sm font-bold text-slate-700">{generatedUnits.length} unidade(s)</div>
          </div>

          <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_auto]">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Baixar modelo da planilha
            </button>

            <label className="flex h-11 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              {spreadsheetFile ? spreadsheetFile.name : 'Anexar planilha'}
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setSpreadsheetFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
          </div>

          {newCampaign.type === 'APARTAMENTO' ? (
            <div className="space-y-3">
              {apartmentUnits.map((row, index) => (
                <div key={index} className="grid gap-3 lg:grid-cols-[1fr_auto]">
                  <input
                    value={row.identifier}
                    onChange={(e) => updateApartmentRow(index, e.target.value)}
                    placeholder="Ex: A101, A102, 101, 102..."
                    className="h-11 rounded-xl border border-slate-200 bg-white px-4 outline-none focus:border-blue-400"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={addApartmentRow}
                      className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      + Linha
                    </button>
                    {apartmentUnits.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeApartmentRow(index)}
                        className="h-11 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {lotRows.map((row, index) => (
                <div key={index} className="grid gap-3 lg:grid-cols-[1fr_140px_140px_auto]">
                  <input
                    value={row.quadra}
                    onChange={(e) => updateLotRow(index, 'quadra', e.target.value)}
                    placeholder="Quadra"
                    className="h-11 rounded-xl border border-slate-200 bg-white px-4 outline-none focus:border-blue-400"
                  />
                  <input
                    value={row.start}
                    onChange={(e) => updateLotRow(index, 'start', e.target.value)}
                    placeholder="Lote inicial"
                    className="h-11 rounded-xl border border-slate-200 bg-white px-4 outline-none focus:border-blue-400"
                  />
                  <input
                    value={row.end}
                    onChange={(e) => updateLotRow(index, 'end', e.target.value)}
                    placeholder="Lote final"
                    className="h-11 rounded-xl border border-slate-200 bg-white px-4 outline-none focus:border-blue-400"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={addLotRow}
                      className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      + Linha
                    </button>
                    {lotRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLotRow(index)}
                        className="h-11 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={() => setShowCreateModal(false)}
            className="rounded-xl px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!newCampaign.name.trim() || campaignNameExists}
            className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            Criar campanha
          </button>
        </div>
      </form>
    </div>
  </div>
)}

      {showDeleteModal && deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="text-xl font-black text-slate-900">Excluir campanha</h2>
            <p className="mt-2 text-sm text-slate-600">
              Digite <span className="font-bold">EXCLUIR</span> para confirmar a remoção de "{deleteTarget.name}".
            </p>

            <input
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              className="mt-4 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 outline-none focus:border-red-400"
              placeholder="EXCLUIR"
            />

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteTarget(null);
                  setDeleteText('');
                }}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={deleteText !== 'EXCLUIR'}
                onClick={handleDeleteCampaign}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-rose-300"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}