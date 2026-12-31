import { EXERCISES } from './counter.js';

const KEY = 'repranks-v1';
export const DAILY_GOAL = 300; // XP za denní úkol
export const DAILY_BONUS = 100;

const empty = () => ({ xp: 0, totals: {}, days: {} });

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function clean(data) {
  const out = empty();
  if (!data || typeof data !== 'object' || !Number.isFinite(data.xp)) throw new Error('Neplatná záloha');
  out.xp = Math.max(0, data.xp);
  for (const k of Object.keys(EXERCISES)) out.totals[k] = Math.max(0, Number(data.totals?.[k]) || 0);
  for (const [day, v] of Object.entries(data.days || {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) out.days[day] = { xp: Number(v.xp) || 0, reps: Number(v.reps) || 0, bonus: !!v.bonus };
  }
  return out;
}

export function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return empty(); }
}

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* úložiště nedostupné */ }
}

export function addRep(data, type, now = new Date()) {
  const day = (data.days[dayKey(now)] ||= { xp: 0, reps: 0, bonus: false });
  let gained = EXERCISES[type].xp;
  day.xp += gained;
  day.reps++;
  data.totals[type] = (data.totals[type] || 0) + 1;
  let bonus = false;
  if (!day.bonus && day.xp >= DAILY_GOAL) { day.bonus = bonus = true; gained += DAILY_BONUS; }
  data.xp += gained;
  return { gained, bonus };
}

// Počet dní v řadě s aspoň jedním opakováním (dnešek ještě sérii nepřeruší).
export function streak(data, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (!data.days[dayKey(d)]?.reps) d.setDate(d.getDate() - 1);
  let n = 0;
  while (data.days[dayKey(d)]?.reps) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
