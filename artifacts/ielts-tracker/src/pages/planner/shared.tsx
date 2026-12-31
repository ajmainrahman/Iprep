/* planner-v1 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, ChevronDown, Sun } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

/* ─── Look: warm beige, used only inside the Planner ───────────────────── */
export const C = {
  page: '#F6F3EC', card: '#FFFFFF', line: '#ECE6D9', cream: '#F4EFE4', creamDeep: '#EBE2CF', tan: '#C4B49A', tanDark: '#8C7B5E',
  ink: '#2A2723', muted: '#7C766A', faint: '#A9A296', green: '#4E9A74', olive: '#8A9A5B', amber: '#D9A441', coral: '#E2785C', track: '#EDE8DD',
};
export const pctColor = (p: number) => (p >= 100 ? C.green : p >= 75 ? C.olive : p >= 50 ? C.amber : C.coral);
export const HEAD_FONT = "'Quicksand', ui-rounded, 'Nunito', system-ui, sans-serif";

export function useWarmFont() {
  useEffect(() => {
    if (document.getElementById('pg-font')) return;
    const l = document.createElement('link'); l.id = 'pg-font'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600;700&display=swap'; document.head.appendChild(l);
  }, []);
}

/* ─── Types ────────────────────────────────────────────────────────────── */
export interface Task { id: number; kind: 'planner' | 'work'; date: string; time: string | null; title: string; done: boolean }
export interface DayRow { id?: number; date: string; focus: string | null; water: number; mood: number | null; energy: number | null }
export interface Habit { id: number; name: string; days: string; archived: boolean; position: number; createdAt: string }
export interface Check { habitId: number; date: string }
export interface Prefs { waterGoal: number; currency: string }
export interface Boot { prefs: Prefs; habits: Habit[] }
export interface Range { tasks: Task[]; days: DayRow[]; checks: Check[] }
export interface Tx { id: number; kind: 'income' | 'expense' | 'bill'; date: string; title: string; category: string; amount: number; paid: boolean }
export interface Fund { id: number; kind: 'saving' | 'debt'; name: string; total: number; current: number }
export interface Fin { tx: Tx[]; funds: Fund[] }

/* ─── Dates (weeks start on Monday) ────────────────────────────────────── */
const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayStr = () => ymd(new Date());
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const weekStart = (s: string) => { const d = parse(s); return addDays(s, -((d.getDay() + 6) % 7)); };
export const weekDays = (s: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(s), i));
export const monthStart = (s: string) => `${s.slice(0, 7)}-01`;
export const daysInMonth = (s: string) => { const d = parse(s); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
export const monthEnd = (s: string) => `${s.slice(0, 7)}-${pad(daysInMonth(s))}`;
export const monthDays = (s: string) => Array.from({ length: daysInMonth(s) }, (_, i) => `${s.slice(0, 7)}-${pad(i + 1)}`);
export const addMonths = (s: string, n: number) => { const d = parse(monthStart(s)); d.setMonth(d.getMonth() + n); return ymd(d); };
export const yearStart = (s: string) => `${s.slice(0, 4)}-01-01`;
export const yearEnd = (s: string) => `${s.slice(0, 4)}-12-31`;
export const WD_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const wd = (s: string) => parse(s).getDay();
export const dnum = (s: string) => Number(s.slice(8));
export const monthLabel = (s: string) => `${MONTHS[parse(s).getMonth()]} ${parse(s).getFullYear()}`;
export function weekLabel(s: string) {
  const a = parse(weekStart(s)); const b = parse(addDays(weekStart(s), 6));
  const m = (d: Date) => MONTHS[d.getMonth()].slice(0, 3);
  return a.getMonth() === b.getMonth() ? `${m(a)} ${a.getDate()}–${b.getDate()}, ${b.getFullYear()}` : `${m(a)} ${a.getDate()} – ${m(b)} ${b.getDate()}, ${b.getFullYear()}`;
}
export function timeLabel(t: string | null) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}

/* ─── Data ─────────────────────────────────────────────────────────────── */
export function useBoot() {
  return useQuery<Boot>({ queryKey: ['pg', 'boot'], queryFn: async () => { const r = await api.pgBoot(); if (!r || r.error) throw new Error(r?.error || 'Could not load'); return r as Boot; } });
}
export function useRange(from: string, to: string) {
  return useQuery<Range>({ queryKey: ['pg', 'range', from, to], queryFn: async () => { const r = await api.pgRange(from, to); if (!r || r.error) throw new Error(r?.error || 'Could not load'); return r as Range; } });
}
export function useFin(from: string, to: string) {
  return useQuery<Fin>({ queryKey: ['pg', 'fin', from, to], queryFn: async () => { const r = await api.pgFin(from, to); if (!r || r.error) throw new Error(r?.error || 'Could not load'); return r as Fin; } });
}

/** Everything that changes data. Ticking, counting and adding update the screen straight away, then re-read from the server. */
export function usePg() {
  const qc = useQueryClient(); const { toast } = useToast();
  const fail = (e: unknown) => toast({ title: 'Could not save', description: e instanceof Error ? e.message : 'Please try again.', variant: 'destructive' });
  const refresh = () => qc.invalidateQueries({ queryKey: ['pg'] });
  const patchRanges = (fn: (r: Range) => Range) => qc.getQueriesData<Range>({ queryKey: ['pg', 'range'] }).forEach(([k, v]) => { if (v) qc.setQueryData(k, fn(v)); });
  async function run(p: Promise<any>, optimistic?: () => void, ok?: string): Promise<boolean> {
    optimistic?.();
    try { const r = await p; if (r && r.error) throw new Error(r.error); if (ok) toast({ title: ok }); return true; }
    catch (e) { fail(e); return false; }
    finally { refresh(); }
  }
  return {
    addTask: (b: Omit<Task, 'id' | 'done'>) => run(api.pgAddTask(b), () => patchRanges(r => ({ ...r, tasks: [...r.tasks, { ...b, id: -Date.now(), done: false }] }))),
    editTask: (id: number, b: Partial<Task>) => run(api.pgUpdateTask(id, b), () => patchRanges(r => ({ ...r, tasks: r.tasks.map(t => (t.id === id ? { ...t, ...b } : t)) }))),
    removeTask: (id: number) => run(api.pgDeleteTask(id), () => patchRanges(r => ({ ...r, tasks: r.tasks.filter(t => t.id !== id) }))),
    setDay: (date: string, b: Partial<DayRow>) => run(api.pgSetDay({ date, ...b }), () => patchRanges(r => {
      const has = r.days.some(d => d.date === date);
      return { ...r, days: has ? r.days.map(d => (d.date === date ? { ...d, ...b } : d)) : [...r.days, { date, focus: null, water: 0, mood: null, energy: null, ...b }] };
    })),
    tick: (habitId: number, date: string, done: boolean) => run(api.pgCheckHabit(habitId, { date, done }), () => patchRanges(r => ({
      ...r, checks: done ? [...r.checks.filter(c => !(c.habitId === habitId && c.date === date)), { habitId, date }] : r.checks.filter(c => !(c.habitId === habitId && c.date === date)),
    }))),
    addHabit: (b: Record<string, unknown>) => run(api.pgAddHabit(b), undefined, 'Habit added'),
    editHabit: (id: number, b: Record<string, unknown>) => run(api.pgUpdateHabit(id, b), undefined, 'Habit updated'),
    removeHabit: (id: number) => run(api.pgDeleteHabit(id), undefined, 'Habit deleted'),
    setPrefs: (b: Partial<Prefs>) => run(api.pgSetPrefs(b), () => qc.setQueryData<Boot>(['pg', 'boot'], v => (v ? { ...v, prefs: { ...v.prefs, ...b } } : v))),
    addTx: (b: Record<string, unknown>) => run(api.pgAddTx(b), undefined, 'Added'),
    editTx: (id: number, b: Record<string, unknown>) => run(api.pgUpdateTx(id, b)),
    removeTx: (id: number) => run(api.pgDeleteTx(id), undefined, 'Deleted'),
    addFund: (b: Record<string, unknown>) => run(api.pgAddFund(b), undefined, 'Added'),
    editFund: (id: number, b: Record<string, unknown>) => run(api.pgUpdateFund(id, b)),
    removeFund: (id: number) => run(api.pgDeleteFund(id), undefined, 'Deleted'),
  };
}

/* ─── Numbers ──────────────────────────────────────────────────────────── */
export const pct = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);
export function money(n: number, cur: string) {
  const abs = Math.abs(n); const s = abs.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(abs) ? 0 : 2, maximumFractionDigits: 2 });
  return `${n < 0 ? '−' : ''}${cur}${s}`;
}
export const createdDay = (h: Habit) => ymd(new Date(h.createdAt));
/** Does this habit count on this date? (scheduled that weekday, and already started — or ticked anyway) */
export const habitCounts = (h: Habit, date: string, ticked: boolean) => !h.archived && h.days.includes(String(wd(date))) && (date >= createdDay(h) || ticked);

export interface Ctx { tasks: Task[]; days: DayRow[]; checks: Check[]; habits: Habit[]; prefs: Prefs }
/** One day's score: tasks + scheduled habits + the three trackers (water goal, mood, energy). */
export function pulse(date: string, c: Ctx) {
  const ts = c.tasks.filter(t => t.date === date);
  const day = c.days.find(d => d.date === date);
  const hs = c.habits.filter(h => habitCounts(h, date, c.checks.some(k => k.habitId === h.id && k.date === date)));
  const hDone = hs.filter(h => c.checks.some(k => k.habitId === h.id && k.date === date)).length;
  const done = ts.filter(t => t.done).length + hDone + ((day?.water ?? 0) >= c.prefs.waterGoal ? 1 : 0) + (day?.mood ? 1 : 0) + (day?.energy ? 1 : 0);
  const total = ts.length + hs.length + 3;
  return { done, total, pct: pct(done, total) };
}
export function planStats(kind: 'planner' | 'work', date: string, tasks: Task[]) {
  const ts = tasks.filter(t => t.kind === kind && t.date === date); const done = ts.filter(t => t.done).length;
  return { done, total: ts.length, pct: pct(done, ts.length) };
}

/* ─── Small pieces ─────────────────────────────────────────────────────── */
export function Card({ className = '', children, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-[22px] border bg-white ${className}`} style={{ borderColor: C.line, boxShadow: '0 1px 0 rgba(120,100,60,.04), 0 10px 28px rgba(120,100,60,.05)' }} {...p}>{children}</div>;
}
export const H = ({ className = '', children }: { className?: string; children: React.ReactNode }) => <h3 className={`font-medium leading-tight ${className}`} style={{ fontFamily: HEAD_FONT, color: C.ink }}>{children}</h3>;

export function Ring({ value, size = 64, stroke = 7, color, children, track = C.track }: { value: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode; track?: string }) {
  const r = (size - stroke) / 2; const circ = 2 * Math.PI * r; const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        {v > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color ?? pctColor(v)} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(circ * v) / 100} ${circ}`} />}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange, testid }: { value: T; options: { id: T; label: string; icon?: React.ReactNode }[]; onChange: (v: T) => void; testid?: string }) {
  return (
    <div className="inline-flex rounded-xl p-1" style={{ background: C.cream }} role="tablist" data-testid={testid}>
      {options.map(o => (
        <button key={o.id} type="button" role="tab" aria-selected={value === o.id} data-testid={testid ? `${testid}-${o.id}` : undefined} onClick={() => onChange(o.id)}
          className="flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors" style={value === o.id ? { background: '#fff', color: C.ink, boxShadow: '0 1px 4px rgba(0,0,0,.08)' } : { color: C.muted }}>{o.icon}{o.label}</button>
      ))}
    </div>
  );
}

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null); const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function smoothPath(pts: [number, number][], top: number, bottom: number) {
  if (pts.length < 2) return '';
  const cl = (y: number) => Math.max(top, Math.min(bottom, y));
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${cl(p1[1] + (p2[1] - p0[1]) / 6)} ${p2[0] - (p3[0] - p1[0]) / 6},${cl(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/** Smooth line chart with a soft fill: "done" (solid) and optionally "planned" (dashed). */
export function LineChart({ labels, subs, done, planned, height = 170, highlight, doneName = 'Done', gid }: {
  labels: string[]; subs?: string[]; done: number[]; planned?: number[]; height?: number; highlight?: number; doneName?: string; gid: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const n = labels.length; const padL = 26, padR = 14, padT = 12, padB = subs ? 38 : 24;
  const maxV = Math.max(1, ...done, ...(planned ?? []));
  const step = maxV <= 4 ? 1 : maxV <= 8 ? 2 : maxV <= 20 ? 5 : Math.pow(10, Math.floor(Math.log10(maxV)));
  const top = Math.ceil(maxV / step) * step;
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  const iw = Math.max(10, w - padL - padR); const ih = height - padT - padB;
  const x = (i: number) => padL + (n === 1 ? iw / 2 : (i * iw) / (n - 1)); const y = (v: number) => padT + ih - (v / top) * ih;
  const dp = done.map((v, i) => [x(i), y(v)] as [number, number]);
  const pp = (planned ?? []).map((v, i) => [x(i), y(v)] as [number, number]);
  const line = smoothPath(dp, padT, padT + ih);
  const dense = n > 12; const gap = n > 1 ? iw / (n - 1) : iw; const every = Math.max(1, Math.ceil(17 / gap));
  return (
    <div ref={ref} className="w-full">
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label="Progress chart" data-testid={`chart-${gid}`}>
          <defs><linearGradient id={`g-${gid}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={C.green} stopOpacity=".28" /><stop offset="1" stopColor={C.green} stopOpacity="0" /></linearGradient></defs>
          {ticks.map(t => (<g key={t}><line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} stroke={C.line} strokeDasharray={t === 0 ? undefined : '3 4'} /><text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={C.faint}>{t}</text></g>))}
          {line && <path d={`${line} L${dp[dp.length - 1][0]},${padT + ih} L${dp[0][0]},${padT + ih} Z`} fill={`url(#g-${gid})`} />}
          {pp.length > 1 && <path d={smoothPath(pp, padT, padT + ih)} fill="none" stroke={C.faint} strokeWidth="1.6" strokeDasharray="4 4" />}
          {line && <path d={line} fill="none" stroke={C.green} strokeWidth="2.4" strokeLinecap="round" />}
          {dp.map(([px, py], i) => (<g key={i}>
            {(!dense || i === highlight) && <circle cx={px} cy={py} r={i === highlight ? 5 : 3} fill={i === highlight ? C.green : '#fff'} stroke={C.green} strokeWidth="2" />}
            <circle cx={px} cy={py} r="10" fill="transparent"><title>{`${labels[i]}${subs ? ` (${subs[i]})` : ''}: ${doneName} ${done[i]}${planned ? ` of ${planned[i]}` : ''}`}</title></circle>
          </g>))}
          {labels.map((l, i) => ((i % every === 0 || i === highlight) && (i === highlight || Math.abs(i - (highlight ?? -99)) >= every || (highlight ?? -1) < 0) && (<g key={i}>
            <text x={x(i)} y={height - (subs ? 20 : 6)} textAnchor="middle" fontSize={dense ? 10 : 12} fontWeight={i === highlight ? 700 : 500} fill={i === highlight ? C.ink : C.muted}>{l}</text>
            {subs && <text x={x(i)} y={height - 5} textAnchor="middle" fontSize="11" fill={C.faint}>{subs[i]}</text>}
          </g>)))}
        </svg>
      )}
    </div>
  );
}

export function PlusBtn({ onClick, label, testid, className = '' }: { onClick: () => void; label: string; testid?: string; className?: string }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} data-testid={testid} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl leading-none transition-colors hover:brightness-95 ${className}`} style={{ background: C.cream, color: C.tanDark }}>+</button>;
}

export function Box({ done, onChange, label, size = 22 }: { done: boolean; onChange: (v: boolean) => void; label: string; size?: number }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} aria-label={label} onClick={() => onChange(!done)}
      className="flex shrink-0 items-center justify-center rounded-md transition-colors" style={{ width: size, height: size, background: done ? C.green : '#fff', border: `1.5px solid ${done ? C.green : '#CFC7B6'}` }}>
      {done && <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 12 12" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.5l2.3 2.3L9.5 3.8" /></svg>}
    </button>
  );
}

/** Top bar of the Planner, Tracker and Finance pages: step back / forward, pick a date, switch the range, jump to now. */
export function NavBar<M extends string>({ label, onPrev, onNext, date, onPick, mode, modes, onMode, thisLabel, onThis, right, testid }: {
  label: string; onPrev: () => void; onNext: () => void; date: string; onPick: (d: string) => void; mode: M; modes: { id: M; label: string; icon?: React.ReactNode }[]; onMode: (m: M) => void;
  thisLabel: string; onThis: () => void; right?: React.ReactNode; testid: string;
}) {
  return (
    <Card className="flex flex-wrap items-center gap-x-2 gap-y-2 p-2.5 sm:p-3" data-testid={testid}>
      <button type="button" aria-label="Previous" data-testid={`${testid}-prev`} onClick={onPrev} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F4EFE4]" style={{ color: C.muted }}><ChevronLeft className="h-5 w-5" /></button>
      <label className="relative flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-1.5 text-base font-bold sm:text-lg" style={{ color: C.ink, fontFamily: HEAD_FONT }}>
        <CalendarDays className="h-[18px] w-[18px]" style={{ color: C.tanDark }} /><span data-testid={`${testid}-label`}>{label}</span><ChevronDown className="h-4 w-4" style={{ color: C.muted }} />
        <input type="date" value={date} aria-label="Pick a date" data-testid={`${testid}-pick`} onClick={e => (e.currentTarget as HTMLInputElement).showPicker?.()} onChange={e => e.target.value && onPick(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <button type="button" aria-label="Next" data-testid={`${testid}-next`} onClick={onNext} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F4EFE4]" style={{ color: C.muted }}><ChevronRight className="h-5 w-5" /></button>
      <div className="order-last mx-auto w-full sm:order-none sm:mx-0 sm:w-auto sm:flex-1 sm:text-center"><Seg value={mode} options={modes} onChange={onMode} testid={`${testid}-mode`} /></div>
      <div className="ml-auto flex items-center gap-2">
        {right}
        <button type="button" onClick={onThis} data-testid={`${testid}-now`} className="flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-sm font-bold" style={{ color: C.tanDark }}><Sun className="h-4 w-4" />{thisLabel}</button>
      </div>
    </Card>
  );
}

export function useSaved<T extends string>(key: string, initial: T, allowed: readonly T[]): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { try { const s = localStorage.getItem(key) as T | null; return s && allowed.includes(s) ? s : initial; } catch { return initial; } });
  return [v, (n: T) => { setV(n); try { localStorage.setItem(key, n); } catch { /* ignore */ } }];
}
