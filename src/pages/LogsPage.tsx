import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../utils/api';
import type { ReservationLog } from '../types';

export default function LogsPage() {
  const { id } = useParams<{ id: string }>();
  const [logs, setLogs] = useState<ReservationLog[]>([]);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      const data = await api.getLogs(id);
      setLogs(data);
    };

    void load();
  }, [id]);

  if (!id) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 lg:px-6">
        <div className="mx-auto max-w-7xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          Campanha inválida.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 lg:px-6">
      <div className="mx-auto max-w-7xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-black">Histórico</h1>

        <div className="mt-4 overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider text-slate-400">
                  Unidade
                </th>
                <th className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider text-slate-400">
                  Ação
                </th>
                <th className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider text-slate-400">
                  Detalhes
                </th>
                <th className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider text-slate-400">
                  Corretor
                </th>
                <th className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider text-slate-400">
                  Data
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-semibold">{log.unit_identifier}</td>
                  <td className="px-3 py-2">{log.action}</td>
                  <td className="px-3 py-2">{log.details}</td>
                  <td className="px-3 py-2">{log.actor_name || 'Sistema'}</td>
                  <td className="px-3 py-2 text-slate-500">
                    {new Date(log.created_at).toLocaleString('pt-BR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}