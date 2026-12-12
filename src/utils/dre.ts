import type { Movement } from './movements';
import type { Transaction } from '../types';

export const DRE_START_YEAR = 2025;
const months = (): number[] => Array(12).fill(0);

// Signed cents prevent rounding drift across months and years.
export function calculateDre(transactions: Transaction[], year: number, through = 12, moves: Movement[] = []) {
  const income = months();
  const expense = months();
  const opening = months();
  const closing = months();
  const children = new Map<string, Map<string, number[]>>();
  const details = { income: new Map<string, number[]>(), expense: new Map<string, number[]>() };
  let balance = 0;
  for (const t of transactions) {
    if (t.type === 'investment' || t.includeInReport === false) continue;
    if (!(t.type === 'income' ? t.received : t.paid)) continue;
    const y = Number(t.date.slice(0, 4));
    if (y < DRE_START_YEAR || y > year) continue;
    const amount = Math.round(t.amount * 100) * (t.type === 'income' ? 1 : -1);
    if (y < year) {
      balance += amount;
      continue;
    }
    const index = Number(t.date.slice(5, 7)) - 1;
    if (index >= through) continue;
    const totals = t.type === 'income' ? income : expense;
    totals[index] += amount;
    const category = details[t.type].get(t.category) ?? months();
    category[index] += amount;
    details[t.type].set(t.category, category);
    const key = t.type + ':' + t.category;
    const parts = children.get(key) ?? new Map<string, number[]>();
    const id = t.subCategory || '';
    const part = parts.get(id) ?? months();
    part[index] += amount;
    parts.set(id, part);
    children.set(key, parts);
  }
  const movement = months();
  const byKind = new Map<string, number[]>();
  for (const m of moves) {
    if (!m.include_in_report || !m.impact) continue;
    const y = Number(m.date.slice(0, 4));
    if (y < DRE_START_YEAR || y > year) continue;
    const amount = m.impact * Math.round(m.amount * 100);
    if (y < year) {
      balance += amount;
      continue;
    }
    const i = Number(m.date.slice(5, 7)) - 1;
    if (i >= through) continue;
    movement[i] += amount;
    const amounts = byKind.get(m.kind) ?? months();
    amounts[i] += amount;
    byKind.set(m.kind, amounts);
  }
  const result = income.map((value, i) => value + expense[i]);
  result.forEach((value, i) => {
    opening[i] = balance;
    balance += value + movement[i];
    closing[i] = balance;
  });
  return { opening, income, expense, result, closing, details, children, movement, byKind };
}
