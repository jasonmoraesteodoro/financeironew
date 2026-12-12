import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

export type Kind = {id:string; name:string; impact:number};
export type Movement = {
  id:string; kind:string; impact:number; date:string; bank_id:string|null;
  amount:number; note:string; include_in_report:boolean;
};
export const defaults: Kind[] = [
  {id:'application',name:'Aplicação',impact:-1},
  {id:'withdraw',name:'Resgate',impact:1},
  {id:'gift',name:'Doação recebida',impact:1},
  {id:'personal',name:'Retirada pessoal',impact:-1},
  {id:'transfer',name:'Transferência',impact:0}
];
export const impactLabel = (n:number) => n === 1 ? 'Entrada (+)' : n === -1 ? 'Saída (−)' : 'Neutro';

type Tables = {cash_movements:Movement; movement_types:Kind};
export function useRows<K extends keyof Tables>(table:K) {
  const {user}=useAuth();
  const uid=user?.id;
  const [rows,setRows]=useState<Tables[K][]>([]);
  const [pending,setPending]=useState(true);
  const [failed,setFailed]=useState(false);
  const [version,setVersion]=useState(0);
  useEffect(()=>{
    let active=true;
    setRows([]);setPending(true);setFailed(false);
    async function read(){
      if (!uid) return;
      const all:Tables[K][]=[];
      let count=0;
      do {
        const page=await supabase.from(table).select('*',{count:'exact'}).eq('user_id',uid)
          .order('id').range(all.length,all.length+499);
        if(page.error || (!page.data.length && all.length<count)) throw Error();
        count=page.count ?? 0;
        all.push(...page.data as Tables[K][]);
      } while(all.length<count);
      if(active) setRows(all);
    }
    read().catch(()=>{if(active)setFailed(true)}).finally(()=>{if(active)setPending(false)});
    return ()=>{active=false};
  },[table,uid,version]);
  async function save(id:string, payload:Partial<Tables[K]>|null){
    if(!uid || pending || failed) throw Error();
    const target=supabase.from(table);
    const query=!id ? target.insert({...payload,user_id:uid}) :
      (payload ? target.update(payload) : target.delete()).eq('id',id).eq('user_id',uid);
    const {data,error}=await query.select().single();
    if(error || !data) throw Error();
    setRows(prev=>[...(payload?[data as Tables[K]]:[]),...prev.filter(item=>item.id!==data.id)]);
  }
  return {rows,pending,failed,save,retry:()=>setVersion(v=>v+1)};
}
