import { db, today } from "./db";

export type BudgetStatus = { category: string; monthly: number; spent: number; pct: number };

/** EUR spending vs monthly budget for the current month. */
export function budgetStatus(): BudgetStatus[] {
  const month = today().slice(0, 7);
  const rows = db
    .prepare(
      `SELECT b.category, b.monthly, ROUND(COALESCE(SUM(e.amount),0),2) spent
       FROM budgets b LEFT JOIN expenses e ON e.category=b.category AND e.currency='EUR' AND substr(e.date,1,7)=?
       GROUP BY b.category ORDER BY b.category`,
    )
    .all(month) as { category: string; monthly: number; spent: number }[];
  return rows.map((r) => ({ ...r, pct: Math.round((r.spent / r.monthly) * 100) }));
}

export const SKIN_INTERVAL_DAYS = Number(process.env.SKIN_INTERVAL_DAYS || 28);
