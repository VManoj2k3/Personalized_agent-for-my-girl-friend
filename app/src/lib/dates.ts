import { today } from "./db";

// Special dates that repeat every year (anniversary, first date, birthdays...). The morning job
// sends reminders 7 days and 1 day before, and on the day.
export function nextOccurrence(date: string, from = today()): { next: string; days: number; years: number } {
  const [y, m, d] = date.split("-").map(Number);
  const f = new Date(from);
  let next = new Date(f.getFullYear(), m - 1, d);
  if (next.toLocaleDateString("en-CA") < from) next = new Date(f.getFullYear() + 1, m - 1, d);
  const days = Math.round((next.getTime() - new Date(from).getTime()) / 86400000);
  return { next: next.toLocaleDateString("en-CA"), days, years: next.getFullYear() - y };
}

