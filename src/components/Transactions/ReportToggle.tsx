import { useState } from 'react';
import { FileCheck2, FileX2 } from 'lucide-react';
import { Transaction } from '../../types';
import { useFinance } from '../../contexts/FinanceContext';

export default function ReportToggle({ transaction }: { transaction: Transaction }) {
  const { updateTransaction, localReportFlags } = useFinance();
  const [saving, setSaving] = useState(false);
  const included = transaction.includeInReport !== false;
  const Icon = included ? FileCheck2 : FileX2;
  const title = (included ? 'Incluído no relatório. Clique para retirar' : 'Fora do relatório. Clique para incluir')
    + (localReportFlags ? ' (somente neste navegador)' : '');

  async function toggle() {
    setSaving(true);
    try {
      await updateTransaction(transaction.id, { includeInReport: !included });
    } catch {
      alert('Não foi possível salvar a opção do relatório. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <button type="button" title={title} aria-label="Incluir no relatório" aria-pressed={included}
      disabled={saving} onClick={toggle}
      className={`rounded-lg p-1.5 transition-colors disabled:opacity-50 ${included
        ? 'text-blue-600 hover:bg-blue-100' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'}`}>
      <Icon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}
