import { useState, FormEvent } from 'react';
import { Edit2, Trash2, Plus, FileCheck2, FileX2 } from 'lucide-react';
import InvestmentList from './InvestmentList';
import { useFinance } from '../../contexts/FinanceContext';
import { defaults, impactLabel, useRows, Movement } from '../../utils/movements';
import { formatCurrency, formatDate } from '../../utils/formatters';

const panel='bg-white rounded-xl border p-5 space-y-4 text-sm';
const field='block mt-1 border rounded-lg w-full p-2 bg-white';
const action='inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50';
const impacts=[-1,0,1];
const duplicate=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();

export function MovementTypes(){
  const types=useRows('movement_types');
  const [id,edit]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const current=types.rows.find(t=>t.id===id);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=e.currentTarget;
    const data=new FormData(form);
    const name=String(data.get('name')).trim();
    if(!name || [...defaults,...types.rows].some(t=>t.id!==id && duplicate(name,t.name))){
      setError('Informe um nome novo e válido.');return;
    }
    setBusy(true);
    try{
      await types.save(id,{name,impact:Number(data.get('impact'))});
      form.reset();edit('');setError('');
    }catch{setError('Não foi possível salvar o tipo. Confira se o nome já existe.')}
    finally{setBusy(false)}
  }
  return <section className={panel}>
    <h3 className="text-lg font-bold">Tipos de movimentação</h3>
    <p>O impacto é aplicado ao saldo disponível. Alterações nos tipos personalizados valem para novos lançamentos.</p>
    {types.failed ? <button onClick={types.retry}>Falha ao carregar. Tentar novamente</button> :
    <form key={id} onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label>Nome do tipo<input name="name" className={field} required maxLength={80} defaultValue={current?.name}/></label>
      <label>Impacto<select name="impact" className={field} defaultValue={current?.impact??0}>
        {impacts.map(n=><option key={n} value={n}>{impactLabel(n)}</option>)}</select></label>
      <button className={action} disabled={busy||types.pending}>{id?'Atualizar':'Adicionar tipo'}</button>
      {id&&<button type="button" onClick={()=>edit('')}>Cancelar</button>}
    </form>}
    {error&&<p role="alert">{error}</p>}
    {[...defaults,...types.rows].map(t=><div key={t.id} className="flex gap-3 items-center border-t pt-3">
      <span className="flex-1 break-words min-w-0">{t.name}</span><span>{impactLabel(t.impact)}</span>
      {defaults.includes(t)?<small className="text-gray-500">Padrão</small>:<button className="text-blue-600" onClick={()=>edit(t.id)}>Editar</button>}
    </div>)}
  </section>
}

function Movements(){
  const moves=useRows('cash_movements');
  const types=useRows('movement_types');
  const {bankAccounts}=useFinance();
  const [draft,setDraft]=useState<Movement|null>(null);
  const [busy,setBusy]=useState(false);
  const kinds=[...defaults,...types.rows];
  if(draft && draft.kind && !kinds.some(k=>k.name===draft.kind && k.impact===draft.impact))
    kinds.push({id:'old',name:draft.kind,impact:draft.impact});
  const kind=kinds.find(k=>k.name===draft?.kind && k.impact===draft.impact);
  async function write(id:string,payload:Partial<Movement>|null){
    setBusy(true);
    try{await moves.save(id,payload);setDraft(null)}
    catch{alert('Não foi possível salvar a alteração. Tente novamente.')}
    finally{setBusy(false)}
  }
  if(moves.failed||types.failed)return <button onClick={()=>{moves.retry();types.retry()}}>Falha ao carregar. Tentar novamente</button>
  if(moves.pending||types.pending)return <p>Carregando…</p>
  const bank=(id:string|null)=>{
    const a=bankAccounts.find(b=>b.id===id);
    return a ? a.bankName+' • '+a.accountNumber.slice(-4) : 'Conta indisponível';
  };
  return <section className={panel}>
    <div className="flex flex-wrap gap-4 justify-between items-center">
      <p>Registre apenas valores ainda não lançados em Receitas ou Despesas.</p>
      <button className={action} onClick={()=>setDraft({id:'',date:new Date().toLocaleDateString('sv-SE'),kind:'',impact:0,bank_id:'',amount:0,note:'',include_in_report:true})}><Plus size={16}/>Nova movimentação</button>
    </div>
    {!moves.rows.length && <p className="py-8 text-center text-gray-500">Nenhuma movimentação registrada.</p>}
    {[...moves.rows].sort((a,b)=>b.date.localeCompare(a.date)).map(m=>
      <div key={m.id} className="flex flex-wrap items-center gap-4 border-t pt-4">
        <div className="flex-1 min-w-[160px] break-words"><strong>{m.kind}</strong>
          <p className="text-gray-600">{formatDate(m.date)} · {bank(m.bank_id)}</p>{m.note}</div>
        <div className={m.impact>0?'text-green-700':m.impact<0?'text-red-700':'text-gray-500'}>{impactLabel(m.impact)} · {formatCurrency(m.amount)}</div>
        <button type="button" aria-label="Incluir na DRE" aria-pressed={m.include_in_report}
          title={m.include_in_report ? 'Incluída na DRE. Clique para retirar' : 'Fora da DRE. Clique para incluir'}
          disabled={busy} onClick={() => write(m.id, {include_in_report: !m.include_in_report})}
          className={`rounded-lg p-1.5 transition-colors disabled:opacity-50 ${m.include_in_report
            ? 'text-green-600 hover:bg-green-100' : 'text-gray-500 hover:bg-gray-100'}`}>
          {m.include_in_report ? <FileCheck2 size={16} aria-hidden="true"/> : <FileX2 size={16} aria-hidden="true"/>}
        </button>
        <button aria-label="Editar movimentação" disabled={busy} onClick={()=>setDraft(m)}><Edit2 size={17}/></button>
        <button aria-label="Excluir movimentação" disabled={busy} onClick={()=>confirm('Excluir esta movimentação?')&&write(m.id,null)}><Trash2 size={17}/></button>
      </div>)}
    {draft&&<div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <form role="dialog" aria-modal="true" aria-label="Movimentação" className={panel+' w-full max-w-md max-h-[94vh] overflow-y-auto'}
        onSubmit={e=>{e.preventDefault();const {id,...data}=draft;write(id,{...data,amount:Number(new FormData(e.currentTarget).get('amount'))})}}>
        <h3 className="text-lg font-bold">{draft.id?'Editar':'Nova'} movimentação</h3>
        <label className="block">Banco<select className={field} required value={draft.bank_id??''} onChange={e=>setDraft({...draft,bank_id:e.target.value})}>
          <option value="">Selecione a conta</option>{bankAccounts.map(a=><option key={a.id} value={a.id}>{bank(a.id)}</option>)}</select></label>
        {!bankAccounts.length&&<p>Cadastre uma conta em Configurações antes de lançar.</p>}
        <label className="block">Tipo de movimentação<select className={field} required value={kind?.id??''} onChange={e=>{
          const t=kinds.find(k=>k.id===e.target.value);
          setDraft({...draft,kind:t?.name??'',impact:t?.impact??0});
        }}><option value="">Selecione o tipo</option>{kinds.map(t=><option key={t.id} value={t.id}>{t.name} · {impactLabel(t.impact)}</option>)}</select></label>
        <label className="block">Valor (R$)<input className={field} name="amount" type="number" min="0.01" max="999999999999.99" step="0.01" required defaultValue={draft.amount||''}/></label>
        <label className="block">Data<input className={field} type="date" required value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label>
        <label className="block">Observação<input className={field} value={draft.note} onChange={e=>setDraft({...draft,note:e.target.value})}/></label>
        <label className="block"><input type="checkbox" checked={draft.include_in_report} onChange={e=>setDraft({...draft,include_in_report:e.target.checked})}/> Incluir na DRE</label>
        {kind?.impact===0&&<p>Movimentações neutras não alteram o saldo nem aparecem na DRE.</p>}
        <div className="grid grid-cols-2 gap-3 pt-4">
          <button type="button" disabled={busy} onClick={() => setDraft(null)}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50">
            Cancelar
          </button>
          <button type="submit" disabled={busy} className={`${action} justify-center font-medium transition-colors`}>
            Salvar
          </button>
        </div>
      </form>
    </div>}
  </section>
}

export default function Banks(){
  const [active,setActive]=useState(0);
  return <div className="space-y-5">
    <nav className="flex gap-4 border-b">{['Saldos Bancários','Movimentações'].map((label,i)=>
      <button key={label} aria-pressed={active===i} onClick={()=>setActive(i)} className="py-3 text-sm font-semibold border-b-2 border-transparent aria-pressed:border-orange-500 aria-pressed:text-blue-700">{label}</button>)}</nav>
    {active?<Movements/>:<InvestmentList/>}
  </div>
}
