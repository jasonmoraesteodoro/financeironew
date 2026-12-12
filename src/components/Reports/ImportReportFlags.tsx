import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useFinance } from '../../contexts/FinanceContext';

export default function ImportReportFlags() {
  const { user } = useAuth();
  const { transactions, updateTransaction, localReportFlags, loading } = useFinance();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  if (!user || localReportFlags || loading || dismissed) return null;

  const key = (id: string) => `report-excluded:${user.id}:${id}`;
  const pending = transactions.filter(t => t.type !== 'investment' &&
    t.includeInReport !== false && localStorage.getItem(key(t.id)) === '1');
  if (!pending.length) return null;

  async function resolve(importFlags: boolean) {
    setBusy(true);
    setError(false);
    try {
      for (const t of pending) {
        if (importFlags) await updateTransaction(t.id, { includeInReport: false });
        localStorage.removeItem(key(t.id));
      }
      setDismissed(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <aside className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
    <p>Há {pending.length} lançamento(s) desmarcado(s) neste navegador e incluído(s) no Supabase.
      Importar remove esses lançamentos dos relatórios e da DRE em todos os dispositivos.</p>
    <div className="mt-3 flex flex-wrap gap-3">
      <button disabled={busy} onClick={() => resolve(true)} className="rounded-lg bg-blue-700 px-3 py-2 text-white">
        {busy ? 'Salvando…' : 'Importar marcações locais'}
      </button>
      <button disabled={busy} onClick={() => resolve(false)}>Manter opções do Supabase</button>
    </div>
    {error && <p role="alert">Não foi possível concluir. Tente novamente.</p>}
  </aside>;
}
