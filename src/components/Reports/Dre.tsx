import { useRows } from '../../utils/movements';
import { Fragment, useState } from 'react';
import { MinusSquare, PlusSquare } from 'lucide-react';
import { useFinance } from '../../contexts/FinanceContext';
import { calculateDre, DRE_START_YEAR } from '../../utils/dre';

const headers = 'Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ');
const br = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function format(cents: number) {
  const text = br.format(Math.abs(cents) / 100);
  return cents < 0 ? '(' + text + ')' : text;
}

const months = 'Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(' ');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 });
type Group = 'income' | 'expense';
const control = 'rounded-lg border bg-white px-3 py-2 text-sm text-slate-700 disabled:text-gray-400';

export default function Dre() {
  const { transactions, categories, subcategories, loading } = useFinance();
  const moves = useRows('cash_movements');
  const [exporting, setExporting] = useState(false);
  const [year, setYear] = useState(2026);
  const [through, setThrough] = useState(12);
  const [shares, setShares] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [order, setOrder] = useState('desc');
  const [column, setColumn] = useState(-1);
  const last = transactions.reduce((max, t) => t.type === 'investment' ? max :
    Math.max(max, Number(t.date.slice(0, 4))), moves.rows.reduce((max,m) => Math.max(max, Number(m.date.slice(0,4))),new Date().getFullYear()));
  const data = calculateDre(transactions, year, through, moves.rows);
  const names = new Map(categories.map(c => [c.id, c.name]));
  const subs = new Map(subcategories.map(s => [s.id, s.name]));
  const columns = [...headers.slice(0, through), through === 12 ? 'Total anual' : 'Total do período'];
  const expandable = ['income','expense', ...(data.byKind.size ? ['movement'] : []), ...[...data.children].filter(([, parts]) =>
    parts.size > 1 || !parts.has('')).map(([key]) => key)];
  if (moves.failed) return <button onClick={moves.retry}>Não foi possível carregar as movimentações. Tentar novamente</button>;
  if (loading || moves.pending) return <p>Carregando histórico…</p>;

  function toggle(key: string) {
    const next = new Set(open);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setOpen(next);
  }

  function period(values: number[]) {
    if (values === data.opening) return values[0];
    if (values === data.closing) return values[through - 1];
    return values.slice(0, through).reduce((a,b) => a + b, 0);
  }

  function sorted(items: Map<string, number[]>, labels: Map<string, string>, fallback: string) {
    const size = (values: number[]) => Math.abs(column === -1 ? period(values) : values[column]);
    return [...items].map(([id, values]) => ({id, values, label: labels.get(id) || fallback}))
      .sort((a,b) => {
        const diff = order === 'az' ? 0 : size(a.values) - size(b.values);
        return (order === 'desc' ? -diff : diff) || a.label.localeCompare(b.label, 'pt-BR');
      });
  }

  function row(label: string, values: number[], group?: Group, depth = 0, key?: string) {
    const final = values === data.closing;
    const start = values === data.opening;
    const Icon = key && open.has(key) ? MinusSquare : PlusSquare;
    const shade = final ? 'bg-[#D1FAE5]' : depth === 2 ? 'bg-slate-50' : 'bg-white';
    const tone = depth ? 'text-gray-600 font-normal' : group === 'income' ? 'text-green-700' : group === 'expense' ? 'text-red-700' : 'text-slate-800';
    const base = group && data[group];
    return <tr data-depth={depth} className={shade + (depth ? ' font-normal' : ' font-semibold')}>
      <th scope="row" className={`sticky left-0 border-r p-3 text-left max-w-[220px] break-words ${shade} ${tone}`}>
        {key ? <button aria-expanded={open.has(key)} onClick={() => toggle(key)}
          className={`flex items-center gap-2 text-left py-1 ${depth ? 'pl-4' : ''}`}><Icon className="shrink-0" size={17}/>{label}</button>
          : <span className={depth === 2 ? 'block pl-14 text-xs' : depth ? 'block pl-10' : ''}>{label}</span>}
      </th>
      {[...values.slice(0, through), period(values)].map((n, i) => {
        const color = n === 0 ? 'text-gray-400' : n < 0 ? 'text-red-700' : start ? 'text-blue-900' : 'text-green-700';
        const bg = i === through ? 'border-[#b9e7d7]' + (final ? '' : ' bg-[#ECFDF5]') : '';
        const total = base && (i === through ? period(base) : base[i]);
        return <Fragment key={i}>
          <td className={`px-3 py-3 whitespace-nowrap ${color} ${bg} ${i === through ? 'border-l font-bold' : ''}`}>{format(n)}</td>
          {shares && <td className={`pr-3 pl-1 text-xs text-slate-500 border-r ${bg}`}>{total ? percent.format(n / total) : '—'}</td>}
        </Fragment>;
      })}
    </tr>;
  }

  function breakdown(group: Group) {
    if (!open.has(group)) return null;
    const entries = sorted(data.details[group], names, 'Sem categoria');
    if (!entries.length) return <tr><td colSpan={1 + columns.length * (shares ? 2 : 1)} className="p-3 text-left text-gray-500">Sem movimentação no período.</td></tr>;
    return entries.map(item => {
      const key = group + ':' + item.id;
      const parts = data.children.get(key);
      const canExpand = expandable.includes(key);
      return <Fragment key={key}>
        {row(item.label, item.values, group, 1, canExpand ? key : undefined)}
        {canExpand && parts && open.has(key) && sorted(parts, subs, 'Sem subcategoria').map(part =>
          <Fragment key={part.id}>{row(part.label, part.values, group, 2)}</Fragment>)}
      </Fragment>;
    });
  }

  return <section className="space-y-4">
    <div>
      <h3 className="text-lg font-semibold text-gray-900">DRE Gerencial</h3>
      <p className="text-sm text-gray-600">Realizado em R$ · Receitas recebidas, despesas pagas e movimentações incluídas na DRE.</p>
    </div>
    <div className="flex flex-wrap gap-2 items-end text-sm">
      <label className="grid gap-1">Ano<select aria-label="Ano da DRE" value={year} onChange={e => setYear(Number(e.target.value))} className={control}>
        {Array.from({ length: last - DRE_START_YEAR + 1 }, (_, i) => <option key={i}>{last - i}</option>)}
      </select></label>
      <label className="grid gap-1">Até o mês<select value={through} onChange={e => {
        setThrough(Number(e.target.value));
        if (column >= Number(e.target.value)) setColumn(-1);
      }} className={control}>
        {months.map((m,i) => <option key={m} value={i+1}>{m}</option>)}
      </select></label>
      <label className="grid gap-1">Ordenar por<select className={control} value={order} onChange={e => {setOrder(e.target.value); setColumn(-1);}}>
        <option value="az">Nome (A–Z)</option><option value="desc">Maior valor</option><option value="asc">Menor valor</option>
      </select></label>
      <button aria-pressed={shares} onClick={() => setShares(!shares)} className={control + ' aria-pressed:bg-blue-600 aria-pressed:text-white'}>% Participação</button>
      {[true, false].map(expand => <button key={String(expand)} className={control}
        disabled={expand ? expandable.every(k => open.has(k)) : !open.size}
        onClick={() => setOpen(new Set(expand ? expandable : []))}>{expand ? 'Expandir tudo' : 'Recolher tudo'}</button>)}
      <button className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700" disabled={exporting}
        onClick={async () => {
          const table = document.querySelector<HTMLTableElement>('table[aria-label="DRE Gerencial"]')!;
          const rows = Array.from(table.tBodies[0].rows, r => ({
            depth: Number(r.dataset.depth || 0),
            cells: Array.from(r.cells, c => c.innerText.trim())
          }));
          setExporting(true);
          try {
            const {exportDre} = await import('./exportDre');
            await exportDre(rows,columns,year,months[through-1],shares);
          } catch {
            alert('Não foi possível gerar o PDF. Tente novamente.');
          } finally { setExporting(false); }
        }}>{exporting ? 'Gerando PDF…' : 'Exportar PDF'}</button>
    </div>
    <p className="text-xs text-slate-600">Clique no mês ou no total para ordenar por valor. {shares && 'Cada percentual usa o total de receitas ou despesas da coluna, inclusive nas subcategorias.'}</p>
    <div className="max-h-[65vh] overflow-auto rounded-xl border bg-white shadow-sm" tabIndex={0}>
      <table aria-label="DRE Gerencial" className="w-full text-right text-sm tabular-nums">
        <thead className="sticky top-0 z-10 bg-[#147D64] text-white">
          <tr><th className="sticky left-0 min-w-[145px] bg-[#147D64] p-3 text-left sm:min-w-[205px]">Descrição</th>
          {columns.map((h,i) => {
            const headerBg = i === through ? 'bg-[#109879]' : 'bg-[#147D64]';
            const index = i === through ? -1 : i;
            const active = order !== 'az' && column === index;
            return <Fragment key={h}>
              <th scope="col" className={headerBg} aria-sort={active ? order === 'desc' ? 'descending' : 'ascending' : 'none'}>
                <button className="p-3 w-full min-w-[108px] text-right whitespace-nowrap hover:bg-black/10" onClick={() => {
                  setColumn(index);
                  setOrder(active && order === 'desc' ? 'asc' : 'desc');
                }}>{h} {active ? order === 'desc' ? '↓' : '↑' : '↕'}</button>
              </th>
              {shares && <th scope="col" className={headerBg + ' pr-3 text-white'} aria-label={'Participação em ' + h}>%</th>}
            </Fragment>;
          })}</tr>
        </thead>
        <tbody className="divide-y">
          {row('Saldo inicial', data.opening)}
          {row('Receitas', data.income, 'income', 0, 'income')}
          {breakdown('income')}
          {row('Despesas', data.expense, 'expense', 0, 'expense')}
          {breakdown('expense')}
          {row('Resultado operacional', data.result)}
          {data.byKind.size > 0 && row('Movimentações', data.movement, undefined, 0, 'movement')}
          {open.has('movement') && sorted(data.byKind, new Map([...data.byKind.keys()].map(k=>[k,k])), '').map(m=>
            <Fragment key={m.id}>{row(m.label,m.values,undefined,1)}</Fragment>)}
          {row('Saldo final', data.closing)}
        </tbody>
      </table>
    </div>
    <p className="text-xs text-gray-600">O saldo inicial é o de janeiro. O saldo final corresponde ao fechamento de {months[through-1].toLowerCase()}.</p>
  </section>;
}
