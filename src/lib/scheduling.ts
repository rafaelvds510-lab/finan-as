// Helpers for projecting recurring payments with variable amounts.

export interface ScheduledRule {
  id: string;
  amount: number;
  flow_type: "income" | "expense";
  frequency: "monthly" | "weekly" | "yearly" | "once";
  is_variable: boolean;
  active: boolean;
  due_day: number | null;
  start_date: string;
  end_date: string | null;
}

export interface OccurrenceLite {
  scheduled_payment_id: string;
  due_date: string;
  expected_amount: number;
  actual_amount: number | null;
  status: string;
}

/** Last day of the month for a given year/month (0-indexed month). */
export const lastDayOfMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

/** Compute the canonical due date for a monthly rule in a given month, clamping day 31 → last day. */
export function dueDateForMonth(rule: ScheduledRule, year: number, month: number): string {
  const day = Math.min(rule.due_day ?? 1, lastDayOfMonth(year, month));
  const d = new Date(year, month, day);
  return d.toISOString().slice(0, 10);
}

/**
 * Project total expense for a given month combining:
 *  - fixed bills (use rule.amount)
 *  - variable bills with actual_amount filled (use actual)
 *  - variable bills without actual (use rule.amount as estimate)
 */
export function projectMonthExpense(
  rules: ScheduledRule[],
  occurrences: OccurrenceLite[],
  year: number,
  month: number,
): { fixed: number; estimated: number; confirmed: number; total: number } {
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  let fixed = 0;
  let estimated = 0;
  let confirmed = 0;

  for (const r of rules) {
    if (!r.active || r.flow_type !== "expense" || r.frequency !== "monthly") continue;
    const occ = occurrences.find(
      (o) => o.scheduled_payment_id === r.id && o.due_date.startsWith(monthKey),
    );
    if (r.is_variable) {
      if (occ?.actual_amount != null) confirmed += Number(occ.actual_amount);
      else estimated += Number(r.amount);
    } else {
      fixed += Number(r.amount);
    }
  }
  return { fixed, estimated, confirmed, total: fixed + estimated + confirmed };
}
