/* daily-life-v1 */
import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
  Briefcase, Heart, Users, HandHeart, BedDouble, Utensils, BookOpen, Dumbbell, Gamepad2, Smartphone, Coffee, Car, Home as HomeIcon,
  Sparkles, Music, Tv, Laptop, Sun, Brain, ShoppingBag, Plane, Baby,
  Plus, Pencil, Trash2, ChevronLeft, ChevronRight, Flame, AlertTriangle, Check, Search, CalendarDays, Copy, Archive, ArchiveRestore,
  Timer, Clock, Target, TrendingUp, TrendingDown, Lightbulb,
} from 'lucide-react';

/* ─── Types ─────────────────────────────────────────────────────────────── */
interface Activity { id: number; name: string; icon: string; color: number; group: string; goalType: string | null; goalMin: number | null; archived: boolean; position: number }
interface Log { id: number; activityId: number; date: string; startMin: number | null; minutes: number; note: string | null; updatedAt: string }
interface Data { activities: Activity[]; logs: Log[] }
const KEY = ['life'];
const DAY = 1440;

type Icon = React.ComponentType<{ className?: string }>;
const ICONS: Record<string, Icon> = {
  briefcase: Briefcase, heart: Heart, users: Users, prayer: HandHeart, bed: BedDouble, utensils: Utensils, book: BookOpen, dumbbell: Dumbbell,
  gamepad: Gamepad2, phone: Smartphone, coffee: Coffee, car: Car, home: HomeIcon, sparkles: Sparkles, music: Music, tv: Tv, laptop: Laptop,
  sun: Sun, brain: Brain, shopping: ShoppingBag, plane: Plane, baby: Baby,
};
const ICON_KEYS = Object.keys(ICONS);
const iconOf = (k: string): Icon => ICONS[k] ?? Sparkles;

// 16 colours. The first twelve are used by the starter activities.
const COLORS = [
  '#233B63', '#176B73', '#E0A030', '#D95757', '#7C6CFF', '#2E9E6B', '#1B6FA8', '#B5307A',
  '#F2994A', '#6B7C93', '#8A5A2B', '#4DB6AC', '#A3A847', '#C75D2C', '#5A7FD6', '#9B59B6',
];
const colorOf = (a: { color: number } | undefined) => COLORS[(a?.color ?? 9) % COLORS.length];
const UNALLOC = '#D5DDE6';

const GROUPS: { id: string; label: string; color: string }[] = [
  { id: 'work', label: 'Work', color: '#233B63' },
  { id: 'family', label: 'Family', color: '#D95757' },
  { id: 'spiritual', label: 'Spiritual', color: '#2E9E6B' },
  { id: 'health', label: 'Health & body', color: '#7C6CFF' },
  { id: 'growth', label: 'Learning', color: '#176B73' },
  { id: 'leisure', label: 'Leisure', color: '#F2994A' },
  { id: 'other', label: 'Other', color: '#6B7C93' },
];
const groupOf = (id: string) => GROUPS.find(g => g.id === id) ?? GROUPS[GROUPS.length - 1];

/* ─── Dates & durations (local time) ────────────────────────────────────── */
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s: string, n: number) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (s: string, n: number) => { const d = parseYmd(s); d.setDate(1); d.setMonth(d.getMonth() + n); return ymd(d); };
const niceDate = (s: string) => parseYmd(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = (s: string) => parseYmd(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const weekdayShort = (s: string) => parseYmd(s).toLocaleDateString(undefined, { weekday: 'short' });
/** Monday of the week that contains the date. */
const weekStart = (s: string) => { const d = parseYmd(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return ymd(d); };
const monthDays = (s: string) => { const d = parseYmd(s); const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const first = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`; return Array.from({ length: n }, (_, i) => addDays(first, i)); };

export function fmtDur(m: number): string {
  m = Math.round(m);
  if (m <= 0) return '0m';
  const h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
}
export function fmtClock(min: number): string {
  const m = ((Math.round(min) % DAY) + DAY) % DAY;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${pad(m % 60)} ${h >= 12 ? 'PM' : 'AM'}`;
}
const toTimeInput = (min: number) => { const m = ((min % DAY) + DAY) % DAY; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const fromTimeInput = (s: string) => { const [h, m] = s.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const pct = (n: number, d: number) => (d > 0 ? (n / d) * 100 : 0);
const fmtPct = (p: number) => (p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`);

/* ─── Time maths ────────────────────────────────────────────────────────── */
/** The part of an entry that falls on one calendar day. An entry that runs past midnight is split over two days. */
interface Seg { log: Log; date: string; from: number; to: number; spill: boolean }
export function segmentsOf(l: Log): Seg[] {
  if (l.startMin == null) return [];
  const end = l.startMin + l.minutes;
  const out: Seg[] = [{ log: l, date: l.date, from: l.startMin, to: Math.min(end, DAY), spill: false }];
  if (end > DAY) out.push({ log: l, date: addDays(l.date, 1), from: 0, to: Math.min(end - DAY, DAY), spill: true });
  return out;
}

interface DayInfo { date: string; byAct: Map<number, number>; tracked: number; segs: Seg[]; untimed: Log[]; untimedMin: number; owned: number; clash: Set<number>; overlapMin: number; covered: number }
function emptyDay(date: string): DayInfo { return { date, byAct: new Map(), tracked: 0, segs: [], untimed: [], untimedMin: 0, owned: 0, clash: new Set(), overlapMin: 0, covered: 0 }; }

export function buildDays(logs: Log[]): Map<string, DayInfo> {
  const m = new Map<string, DayInfo>();
  const day = (d: string) => { let x = m.get(d); if (!x) { x = emptyDay(d); m.set(d, x); } return x; };
  const add = (x: DayInfo, id: number, n: number) => { x.byAct.set(id, (x.byAct.get(id) ?? 0) + n); x.tracked += n; };
  for (const l of logs) {
    const own = day(l.date); own.owned++;
    if (l.startMin == null) { own.untimed.push(l); own.untimedMin += l.minutes; add(own, l.activityId, l.minutes); }
    else for (const s of segmentsOf(l)) { const x = day(s.date); x.segs.push(s); add(x, l.activityId, s.to - s.from); }
  }
  m.forEach(x => {
    x.segs.sort((a, b) => a.from - b.from || a.to - b.to);
    for (let i = 0; i < x.segs.length; i++) for (let j = i + 1; j < x.segs.length; j++) {
      const a = x.segs[i], b = x.segs[j];
      if (b.from >= a.to) break; // sorted by start, so nothing later can overlap a
      const ov = Math.min(a.to, b.to) - Math.max(a.from, b.from);
      if (ov > 0) { x.clash.add(a.log.id); x.clash.add(b.log.id); x.overlapMin += ov; }
    }
    let end = -1, union = 0;
    for (const s of x.segs) { if (s.from >= end) { union += s.to - s.from; end = s.to; } else if (s.to > end) { union += s.to - end; end = s.to; } }
    x.covered = union + x.untimedMin;
  });
  return m;
}

/** Existing entries that a new or edited entry would overlap. */
export function findConflicts(days: Map<string, DayInfo>, date: string, startMin: number, minutes: number, excludeId: number | null): Log[] {
  const probe: Log = { id: -1, activityId: 0, date, startMin, minutes, note: null, updatedAt: '' };
  const found = new Map<number, Log>();
  for (const s of segmentsOf(probe)) {
    for (const o of days.get(s.date)?.segs ?? []) {
      if (o.log.id === excludeId) continue;
      if (Math.min(s.to, o.to) - Math.max(s.from, o.from) > 0) found.set(o.log.id, o.log);
    }
  }
  return Array.from(found.values());
}

export function computeStreak(dates: Set<string>, today: string): { current: number; best: number } {
  let d = dates.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (dates.has(d)) { current++; d = addDays(d, -1); }
  const sorted = Array.from(dates).sort();
  let best = 0, run = 0, prev = '';
  for (const s of sorted) { run = prev && addDays(prev, 1) === s ? run + 1 : 1; if (run > best) best = run; prev = s; }
  return { current, best };
}

/* ─── Period maths ──────────────────────────────────────────────────────── */
type Period = 'day' | 'week' | 'month';
function periodDates(p: Period, anchor: string): string[] {
  if (p === 'day') return [anchor];
  if (p === 'week') { const s = weekStart(anchor); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); }
  return monthDays(anchor);
}
function shiftPeriod(p: Period, anchor: string, dir: 1 | -1): string {
  return p === 'day' ? addDays(anchor, dir) : p === 'week' ? addDays(anchor, 7 * dir) : addMonths(anchor, dir);
}
function periodLabel(p: Period, anchor: string, today: string): string {
  if (p === 'day') return anchor === today ? `Today, ${shortDate(anchor)}` : niceDate(anchor);
  if (p === 'week') { const ds = periodDates('week', anchor); return `${shortDate(ds[0])} – ${shortDate(ds[6])}${ds[6].slice(0, 4) !== ds[0].slice(0, 4) ? '' : ' ' + ds[6].slice(0, 4)}`; }
  return parseYmd(anchor).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

interface Agg { byAct: Map<number, number>; tracked: number; unalloc: number; daysTracked: number; dayCount: number; overlapMin: number; clashEntries: number; perDay: { date: string; tracked: number; unalloc: number; owned: number }[] }

interface Clock { today: string; nowMin: number; firstDate: string | null }
/** How many minutes of a day have gone by (the part that can still be "unallocated"). */
function availFor(date: string, c: Clock): number {
  if (date > c.today) return 0;
  if (c.firstDate && date < c.firstDate) return 0;
  return date === c.today ? Math.max(c.nowMin, 1) : DAY;
}

function aggregate(days: Map<string, DayInfo>, dates: string[], c: Clock, skipEmpty: boolean): Agg {
  const byAct = new Map<number, number>();
  let tracked = 0, unalloc = 0, daysTracked = 0, overlapMin = 0, clashEntries = 0;
  const perDay: Agg['perDay'] = [];
  for (const d of dates) {
    const x = days.get(d);
    const owned = x?.owned ?? 0;
    x?.byAct.forEach((v, k) => byAct.set(k, (byAct.get(k) ?? 0) + v));
    const t = x?.tracked ?? 0;
    const counted = !skipEmpty || owned > 0;
    const un = counted ? Math.max(0, availFor(d, c) - (x?.covered ?? 0)) : 0;
    tracked += t; unalloc += un; if (owned > 0) daysTracked++;
    overlapMin += x?.overlapMin ?? 0; clashEntries += x?.clash.size ?? 0;
    perDay.push({ date: d, tracked: t, unalloc: un, owned });
  }
  return { byAct, tracked, unalloc, daysTracked, dayCount: dates.length, overlapMin, clashEntries, perDay };
}

type GoalState = 'met' | 'miss' | 'none';
function goalState(a: Activity, avgPerDay: number, hasData: boolean): GoalState {
  if (!a.goalType || !a.goalMin || !hasData) return 'none';
  return a.goalType === 'atleast' ? (avgPerDay >= a.goalMin ? 'met' : 'miss') : (avgPerDay <= a.goalMin ? 'met' : 'miss');
}

/* ─── Charts (plain SVG / CSS, no extra libraries) ──────────────────────── */
interface Slice { key: string; label: string; value: number; color: string; unalloc?: boolean }

function Donut({ slices, shown, onHover, onPin, centerTop, centerBottom }: {
  slices: Slice[]; shown: string | null; onHover: (k: string | null) => void; onPin: (k: string) => void; centerTop: string; centerBottom: string;
}) {
  const R = 74, SW = 28, C = 2 * Math.PI * R;
  const total = slices.reduce((a, s) => a + s.value, 0);
  let acc = 0;
  return (
    <svg viewBox="0 0 200 200" className="mx-auto block w-full max-w-[250px]" role="group" aria-label="Time distribution">
      <circle cx="100" cy="100" r={R} fill="none" stroke="#EDF0F4" strokeWidth={SW} />
      <g transform="rotate(-90 100 100)">
        {total > 0 && slices.filter(s => s.value > 0).map(s => {
          const len = (s.value / total) * C;
          const gap = slices.length > 1 ? Math.min(1.6, len * 0.4) : 0;
          const on = shown === s.key;
          const el = (
            <circle key={s.key} cx="100" cy="100" r={R} fill="none" stroke={s.color} strokeWidth={on ? SW + 6 : SW}
              strokeDasharray={`${Math.max(len - gap, 0.01)} ${C}`} strokeDashoffset={-acc}
              opacity={shown && !on ? 0.35 : 1} style={{ transition: 'opacity .15s, stroke-width .15s', cursor: 'pointer', outline: 'none' }}
              tabIndex={0} role="button" aria-label={`${s.label}: ${fmtDur(s.value)}, ${fmtPct(pct(s.value, total))}`} data-testid={`slice-${s.key}`}
              onMouseEnter={() => onHover(s.key)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(s.key)} onBlur={() => onHover(null)}
              onClick={() => onPin(s.key)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPin(s.key); } }} />
          );
          acc += len;
          return el;
        })}
      </g>
      <text x="100" y="94" textAnchor="middle" fontSize="11" fill="#64748B" className="font-sans">{centerTop}</text>
      <text x="100" y="116" textAnchor="middle" fontSize="20" fontWeight="700" fill="#17243D" className="font-heading" data-testid="donut-center">{centerBottom}</text>
    </svg>
  );
}

/** Donut with its legend. Hover, focus or tap a slice or a row to look closer. */
function DonutCard({ slices, wide, emptyText }: { slices: Slice[]; wide?: boolean; emptyText: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const total = slices.reduce((a, s) => a + s.value, 0);
  const shown = hover ?? pin;
  const sel = slices.find(s => s.key === shown);
  useEffect(() => { if (pin && !slices.some(s => s.key === pin)) setPin(null); }, [slices, pin]);
  if (total <= 0) return <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  const sorted = [...slices].filter(s => s.value > 0);
  return (
    <div className={wide ? 'grid items-center gap-5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]' : 'space-y-4'}>
      <Donut slices={sorted} shown={shown} onHover={setHover} onPin={k => setPin(p => (p === k ? null : k))}
        centerTop={sel ? sel.label : 'Total'} centerBottom={sel ? `${fmtPct(pct(sel.value, total))} · ${fmtDur(sel.value)}` : fmtDur(total)} />
      <ul className="min-w-0 space-y-1" data-testid="legend">
        {sorted.map(s => (
          <li key={s.key}>
            <button type="button" onClick={() => setPin(p => (p === s.key ? null : s.key))} onMouseEnter={() => setHover(s.key)} onMouseLeave={() => setHover(null)}
              aria-pressed={pin === s.key} data-testid={`legend-${s.key}`}
              className={`flex min-h-[36px] w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${shown === s.key ? 'bg-[#F1F5F9]' : 'hover:bg-[#F8FAFC]'}`}>
              <span className="h-3 w-3 shrink-0 rounded-sm" style={s.unalloc ? { background: `repeating-linear-gradient(45deg, ${s.color}, ${s.color} 3px, #fff 3px, #fff 5px)`, border: `1px solid ${s.color}` } : { backgroundColor: s.color }} />
              <span className="min-w-0 flex-1 truncate font-medium text-[#17243D]">{s.label}</span>
              <span className="shrink-0 tabular-nums text-xs text-muted-foreground">{fmtDur(s.value)}</span>
              <span className="w-10 shrink-0 text-right text-xs font-bold tabular-nums text-[#17243D]">{fmtPct(pct(s.value, total))}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One 24-hour band for a day. Overlaps are outlined in red. */
function Timeline({ day, actById, nowMin, isToday, onEdit }: { day: DayInfo | undefined; actById: Map<number, Activity>; nowMin: number; isToday: boolean; onEdit: (l: Log) => void }) {
  const segs = day?.segs ?? [];
  return (
    <div data-testid="timeline">
      <div className="relative h-12 overflow-hidden rounded-xl bg-[#EDF0F4]" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0, transparent calc(100%/24 - 1px), #fff calc(100%/24 - 1px), #fff calc(100%/24))' }}>
        {segs.map((s, i) => {
          const a = actById.get(s.log.activityId); const bad = day?.clash.has(s.log.id);
          return (
            <button key={`${s.log.id}-${i}`} type="button" onClick={() => onEdit(s.log)} data-testid={`seg-${s.log.id}`}
              title={`${a?.name ?? 'Activity'} · ${fmtClock(s.from)} – ${fmtClock(s.to === DAY ? 0 : s.to)}${bad ? ' · overlaps another entry' : ''}`}
              aria-label={`Edit ${a?.name ?? 'entry'} ${fmtClock(s.from)} to ${fmtClock(s.to === DAY ? 0 : s.to)}`}
              className="absolute top-0 h-full min-w-[3px] border-x border-white/60 opacity-95 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#17243D]"
              style={{ left: `${(s.from / DAY) * 100}%`, width: `${((s.to - s.from) / DAY) * 100}%`, backgroundColor: colorOf(a), boxShadow: bad ? 'inset 0 0 0 2px #D95757' : undefined, backgroundImage: bad ? 'repeating-linear-gradient(135deg, rgba(255,255,255,.35) 0 4px, transparent 4px 8px)' : undefined }} />
          );
        })}
        {isToday && <span className="pointer-events-none absolute top-0 h-full w-0.5 bg-[#17243D]" style={{ left: `${(nowMin / DAY) * 100}%` }} aria-hidden />}
      </div>
      <div className="relative mt-1 h-4 text-[10px] text-muted-foreground" aria-hidden>
        {[0, 6, 12, 18, 24].map(h => <span key={h} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: `${(h / 24) * 100}%` }}>{h === 0 || h === 24 ? '12 AM' : h === 12 ? '12 PM' : `${h % 12} ${h < 12 ? 'AM' : 'PM'}`}</span>)}
      </div>
    </div>
  );
}

/* ─── Insights ──────────────────────────────────────────────────────────── */
interface Insight { tone: 'good' | 'warn' | 'info'; text: string }
function makeInsights(cur: Agg, prev: Agg | null, acts: Activity[], actById: Map<number, Activity>, period: Period): Insight[] {
  const out: Insight[] = [];
  if (cur.daysTracked === 0 || cur.tracked <= 0) return out;
  const days = Math.max(1, cur.daysTracked);
  const per = (id: number) => (cur.byAct.get(id) ?? 0) / days;
  const ranked = Array.from(cur.byAct.entries()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  if (top) {
    const a = actById.get(top[0]);
    out.push({ tone: 'info', text: `${a?.name ?? 'One activity'} takes the most time: ${fmtPct(pct(top[1], cur.tracked))} of what you logged, about ${fmtDur(per(top[0]))} a day.` });
  }
  // goals that are missed by the most, then goals that are met
  const miss = acts.filter(a => !a.archived && goalState(a, per(a.id), true) === 'miss')
    .map(a => ({ a, gap: Math.abs(per(a.id) - (a.goalMin ?? 0)) })).sort((x, y) => y.gap - x.gap).slice(0, 3);
  for (const { a, gap } of miss) {
    out.push({ tone: 'warn', text: a.goalType === 'atleast'
      ? `${a.name} averaged ${fmtDur(per(a.id))} a day, ${fmtDur(gap)} under your ${fmtDur(a.goalMin ?? 0)} goal.`
      : `${a.name} averaged ${fmtDur(per(a.id))} a day, ${fmtDur(gap)} over your ${fmtDur(a.goalMin ?? 0)} limit.` });
  }
  const met = acts.filter(a => !a.archived && goalState(a, per(a.id), true) === 'met');
  if (met.length) out.push({ tone: 'good', text: `Goals on track: ${met.slice(0, 4).map(a => a.name).join(', ')}${met.length > 4 ? ` and ${met.length - 4} more` : ''}.` });
  // balance between groups
  const g = new Map<string, number>();
  cur.byAct.forEach((v, k) => { const id = actById.get(k)?.group ?? 'other'; g.set(id, (g.get(id) ?? 0) + v); });
  const leisure = g.get('leisure') ?? 0, growth = g.get('growth') ?? 0;
  if (leisure > 0 && leisure > growth * 1.5) out.push({ tone: 'warn', text: `Leisure (${fmtDur(leisure / days)} a day) is well ahead of learning (${fmtDur(growth / days)} a day).` });
  const fs = (g.get('family') ?? 0) + (g.get('spiritual') ?? 0);
  out.push({ tone: fs > 0 ? 'info' : 'warn', text: fs > 0 ? `Family and spiritual time together is ${fmtPct(pct(fs, cur.tracked))} of your logged time.` : 'No family or spiritual time was logged in this period.' });
  // change against the period before
  if (prev && prev.daysTracked > 0) {
    const pd = Math.max(1, prev.daysTracked);
    const ch = acts.map(a => ({ a, d: per(a.id) - (prev.byAct.get(a.id) ?? 0) / pd })).filter(x => Math.abs(x.d) >= 15).sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0];
    if (ch) out.push({ tone: 'info', text: `${ch.a.name} is ${ch.d > 0 ? 'up' : 'down'} ${fmtDur(Math.abs(ch.d))} a day compared with the previous ${period}.` });
  }
  if (cur.unalloc > 0 && pct(cur.unalloc, cur.unalloc + cur.tracked) >= 25) out.push({ tone: 'info', text: `${fmtPct(pct(cur.unalloc, cur.unalloc + cur.tracked))} of your logged days is unallocated. Log the gaps to see the full picture.` });
  if (cur.clashEntries > 0) out.push({ tone: 'warn', text: `${cur.clashEntries} entries overlap each other (${fmtDur(cur.overlapMin)} counted twice). Fix them in the Log tab.` });
  return out.slice(0, 8);
}

/* ─── Main tab ──────────────────────────────────────────────────────────── */
type View = 'log' | 'distribution' | 'trends' | 'history' | 'activities';
const TABS: [View, string][] = [['log', 'Log'], ['distribution', 'Distribution'], ['trends', 'Trends'], ['history', 'History'], ['activities', 'Activities']];
const Card = ({ children, className = '', ...rest }: React.HTMLAttributes<HTMLElement>) => (
  <section {...rest} className={`min-w-0 rounded-2xl border border-[#E3EAF0] bg-white p-4 shadow-[0_8px_30px_rgba(23,36,61,.045)] sm:p-5 ${className}`}>{children}</section>
);
const CardTitle = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div className="mb-3"><h3 className="font-heading text-base font-bold text-[#17243D]">{children}</h3>{sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}</div>
);

export function DailyLifeTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const now = new Date();
  const today = ymd(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const { data, isLoading, isError } = useQuery<Data>({
    queryKey: KEY,
    queryFn: async () => {
      const r: any = await api.getLife();
      if (!r || !Array.isArray(r.activities)) throw new Error(r?.error || 'Could not load');
      return r as Data;
    },
  });
  const activities = data?.activities ?? [];
  const logs = data?.logs ?? [];

  const [view, setView] = useState<View>('log');
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(today);
  const [showUnalloc, setShowUnalloc] = useState(true);
  const [skipEmpty, setSkipEmpty] = useState(true);
  const [entryDlg, setEntryDlg] = useState<{ edit: Log | null; date: string; activityId: number | null } | null>(null);
  const [actDlg, setActDlg] = useState<{ edit: Activity | null } | null>(null);
  const [range, setRange] = useState<7 | 14 | 30 | 90>(14);
  const [trendAct, setTrendAct] = useState<number | null>(null);
  const [trendDay, setTrendDay] = useState<string | null>(null);
  const [histAct, setHistAct] = useState<'all' | number>('all');
  const [histSearch, setHistSearch] = useState('');
  const [histDays, setHistDays] = useState(14);
  const [showArchived, setShowArchived] = useState(false);

  const fail = (err: unknown) => toast({ title: 'Could not save', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  async function check<T>(p: Promise<T>): Promise<T> {
    const r: any = await p;
    if (r && typeof r === 'object' && !Array.isArray(r) && 'error' in r) throw new Error(String(r.error));
    return r;
  }

  const actById = useMemo(() => new Map(activities.map(a => [a.id, a])), [activities]);
  const liveActs = useMemo(() => activities.filter(a => !a.archived), [activities]);
  const days = useMemo(() => buildDays(logs), [logs]);
  const firstDate = useMemo(() => logs.reduce<string | null>((m, l) => (m === null || l.date < m ? l.date : m), null), [logs]);
  const clock: Clock = { today, nowMin, firstDate };

  const trackedDates = useMemo(() => new Set(logs.map(l => l.date)), [logs]);
  const streak = useMemo(() => computeStreak(trackedDates, today), [trackedDates, today]);

  useEffect(() => { if (trendAct === null && liveActs.length) setTrendAct(liveActs[0].id); }, [liveActs, trendAct]);

  /* mutations */
  const logMut = useMutation({
    mutationFn: (v: { id?: number; body: Record<string, unknown> }) => check(v.id ? api.updateLifeLog(v.id, v.body) : api.addLifeLog(v.body)),
    onSuccess: (_r, v) => { refresh(); setEntryDlg(null); toast({ title: v.id ? 'Entry updated' : 'Entry added' }); },
    onError: fail,
  });
  const actMut = useMutation({
    mutationFn: (v: { id?: number; body: Record<string, unknown> }) => check(v.id ? api.updateLifeActivity(v.id, v.body) : api.addLifeActivity(v.body)),
    onSuccess: (_r, v) => { refresh(); setActDlg(null); toast({ title: v.id ? 'Activity updated' : 'Activity added' }); },
    onError: fail,
  });
  const copyMut = useMutation({
    mutationFn: (v: { from: string; to: string }) => check(api.copyLifeDay(v)),
    onSuccess: (r: any) => { refresh(); toast({ title: `Copied ${Array.isArray(r) ? r.length : ''} entries` }); },
    onError: fail,
  });
  async function removeLog(l: Log) {
    const a = actById.get(l.activityId);
    if (!window.confirm(`Delete this ${a?.name ?? ''} entry (${fmtDur(l.minutes)}) from ${niceDate(l.date)}?`)) return;
    try { await check(api.deleteLifeLog(l.id)); toast({ title: 'Entry deleted' }); } catch (e) { fail(e); } finally { refresh(); }
  }
  async function removeActivity(a: Activity) {
    const n = logs.filter(l => l.activityId === a.id).length;
    if (!window.confirm(`Delete "${a.name}"${n ? ` and its ${n} logged entr${n === 1 ? 'y' : 'ies'}` : ''}? This cannot be undone. (Archive keeps your history.)`)) return;
    try { await check(api.deleteLifeActivity(a.id)); toast({ title: 'Activity deleted' }); } catch (e) { fail(e); } finally { refresh(); }
  }
  async function quickCreate(name: string): Promise<number | null> {
    try {
      const used = new Set(activities.map(a => a.color));
      const color = Array.from({ length: COLORS.length }, (_, i) => i).find(i => !used.has(i)) ?? activities.length % COLORS.length;
      const r: any = await check(api.addLifeActivity({ name, icon: 'sparkles', color, group: 'other' }));
      await refresh();
      return typeof r?.id === 'number' ? r.id : null;
    } catch (e) { fail(e); return null; }
  }
  const openAdd = (d: string, activityId: number | null = null) => setEntryDlg({ edit: null, date: d, activityId });

  /* today */
  const todayAgg = useMemo(() => aggregate(days, [today], clock, false), [days, today, nowMin, firstDate]); // eslint-disable-line react-hooks/exhaustive-deps
  const goalsToday = useMemo(() => {
    const withGoal = liveActs.filter(a => a.goalType && a.goalMin);
    const met = withGoal.filter(a => goalState(a, todayAgg.byAct.get(a.id) ?? 0, true) === 'met').length;
    return { met, total: withGoal.length };
  }, [liveActs, todayAgg]);

  /* selected day (Log tab) */
  const dayInfo = days.get(date);
  const dayAgg = useMemo(() => aggregate(days, [date], clock, false), [days, date, nowMin, firstDate]); // eslint-disable-line react-hooks/exhaustive-deps
  const dayEntries = useMemo(() => logs.filter(l => l.date === date).sort((a, b) => (a.startMin ?? 99999) - (b.startMin ?? 99999) || a.id - b.id), [logs, date]);
  const spillIn = (dayInfo?.segs ?? []).filter(s => s.spill);

  function sliceList(agg: Agg, withUnalloc: boolean): Slice[] {
    const s: Slice[] = Array.from(agg.byAct.entries()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
      .map(([id, v]) => { const a = actById.get(id); return { key: `a${id}`, label: a?.name ?? 'Activity', value: v, color: colorOf(a) }; });
    if (withUnalloc && agg.unalloc > 0) s.push({ key: 'un', label: 'Unallocated', value: agg.unalloc, color: UNALLOC, unalloc: true });
    return s;
  }

  /* distribution */
  const pDates = useMemo(() => periodDates(period, anchor), [period, anchor]);
  const pAgg = useMemo(() => aggregate(days, pDates, clock, period !== 'day' && skipEmpty), [days, pDates, period, skipEmpty, nowMin, firstDate]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevAgg = useMemo(() => { const pd = periodDates(period, shiftPeriod(period, anchor, -1)); return aggregate(days, pd, clock, period !== 'day' && skipEmpty); }, [days, period, anchor, skipEmpty, nowMin, firstDate]); // eslint-disable-line react-hooks/exhaustive-deps
  const groupBars = useMemo(() => {
    const g = new Map<string, number>();
    pAgg.byAct.forEach((v, k) => { const id = actById.get(k)?.group ?? 'other'; g.set(id, (g.get(id) ?? 0) + v); });
    const total = Array.from(g.values()).reduce((a, b) => a + b, 0);
    return { total, rows: GROUPS.map(x => ({ ...x, value: g.get(x.id) ?? 0 })).filter(x => x.value > 0).sort((a, b) => b.value - a.value) };
  }, [pAgg, actById]);
  const insights = useMemo(() => makeInsights(pAgg, prevAgg, liveActs, actById, period), [pAgg, prevAgg, liveActs, actById, period]);

  /* trends */
  const trendDates = useMemo(() => Array.from({ length: range }, (_, i) => addDays(today, -(range - 1 - i))), [range, today]);
  const trend = useMemo(() => {
    const totals = new Map<number, number>();
    trendDates.forEach(d => days.get(d)?.byAct.forEach((v, k) => totals.set(k, (totals.get(k) ?? 0) + v)));
    const order = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const topIds = order.slice(0, 7);
    const rows = trendDates.map(d => {
      const x = days.get(d); let rest = 0; const parts: { id: number; v: number }[] = [];
      x?.byAct.forEach((v, k) => { if (topIds.includes(k)) parts.push({ id: k, v }); else rest += v; });
      parts.sort((a, b) => topIds.indexOf(a.id) - topIds.indexOf(b.id));
      return { d, parts, rest, total: x?.tracked ?? 0, tracked: (x?.owned ?? 0) > 0 };
    });
    const maxH = Math.max(1, Math.ceil(Math.max(0, ...rows.map(r => r.total)) / 60));
    return { rows, topIds, hasRest: rows.some(r => r.rest > 0), maxMin: Math.min(24, Math.max(2, maxH + (maxH % 2))) * 60 };
  }, [days, trendDates]);
  const trendAgg = useMemo(() => aggregate(days, trendDates, clock, true), [days, trendDates, nowMin, firstDate]); // eslint-disable-line react-hooks/exhaustive-deps
  const actTrend = useMemo(() => {
    if (trendAct === null) return null;
    const a = actById.get(trendAct); if (!a) return null;
    const vals = trendDates.map(d => ({ d, v: days.get(d)?.byAct.get(trendAct) ?? 0, tracked: (days.get(d)?.owned ?? 0) > 0 }));
    const trackedVals = vals.filter(x => x.tracked);
    const avg = trackedVals.length ? trackedVals.reduce((s, x) => s + x.v, 0) / trackedVals.length : 0;
    const best = vals.reduce((m, x) => (x.v > m.v ? x : m), vals[0]);
    const wk = (start: string) => { const ds = Array.from({ length: 7 }, (_, i) => addDays(start, i)); const tr = ds.filter(d => (days.get(d)?.owned ?? 0) > 0); return tr.length ? ds.reduce((s, d) => s + (days.get(d)?.byAct.get(trendAct) ?? 0), 0) / tr.length : null; };
    const thisW = wk(weekStart(today)); const lastW = wk(addDays(weekStart(today), -7));
    return { a, vals, avg, best, thisW, lastW, max: Math.max(60, ...vals.map(x => x.v), a.goalMin ?? 0) };
  }, [trendAct, actById, trendDates, days, today]);
  const heat = useMemo(() => {
    const start = addDays(weekStart(today), -7 * 11);
    return Array.from({ length: 84 }, (_, i) => { const d = addDays(start, i); return { d, m: days.get(d)?.tracked ?? 0, future: d > today, tracked: (days.get(d)?.owned ?? 0) > 0 }; });
  }, [days, today]);

  /* history */
  const histGroups = useMemo(() => {
    const s = histSearch.trim().toLowerCase();
    const rows = logs.filter(l => (histAct === 'all' || l.activityId === histAct) && (!s || (l.note ?? '').toLowerCase().includes(s) || (actById.get(l.activityId)?.name ?? '').toLowerCase().includes(s)));
    const by = new Map<string, Log[]>();
    rows.forEach(l => { const a = by.get(l.date) ?? []; a.push(l); by.set(l.date, a); });
    return Array.from(by.entries()).sort((a, b) => b[0].localeCompare(a[0])).map(([d, ls]) => ({ d, ls: ls.sort((x, y) => (x.startMin ?? 99999) - (y.startMin ?? 99999) || x.id - y.id) }));
  }, [logs, histAct, histSearch, actById]);

  if (isLoading) return <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>;
  if (isError) return <p className="py-10 text-center text-sm text-[#D95757]">Could not load the Daily Life Tracker. Check that the server is running and try again.</p>;

  const stats = [
    { label: 'Logged today', value: fmtDur(todayAgg.tracked), icon: Clock, bg: '#E3F2FB', ink: '#1B6FA8', id: 'logged' },
    { label: 'Unallocated today', value: fmtDur(todayAgg.unalloc), icon: Timer, bg: '#FDF8EB', ink: '#B8860B', id: 'unalloc' },
    { label: 'Day streak', value: `${streak.current}`, icon: Flame, bg: '#FBEEEE', ink: '#D95757', id: 'streak' },
    { label: 'Goals met today', value: goalsToday.total ? `${goalsToday.met}/${goalsToday.total}` : '–', icon: Target, bg: '#E1FAF3', ink: '#0F8F72', id: 'goals' },
  ];
  const isToday = date === today;
  const fillGrad = { background: 'linear-gradient(120deg, #233B63, #176B73)' };

  return (
    <div className="space-y-5" data-testid="daily-life">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#DDF4F7] text-[#176B73] sm:h-20 sm:w-20"><Timer className="h-8 w-8 sm:h-10 sm:w-10" /></span>
          <div className="min-w-0">
            <h2 className="font-heading text-3xl font-bold leading-tight text-[#17243D]">Daily Life Tracker</h2>
            <p className="mt-1 text-sm text-[#475569]">See where your time goes. Keep work, family, faith, rest and growth in balance.</p>
          </div>
        </div>
        <Button type="button" className="h-11 text-white" style={fillGrad} data-testid="life-add" onClick={() => openAdd(view === 'log' ? date : today)}><Plus className="mr-1.5 h-4 w-4" /> Log time</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(s => (
          <div key={s.label} data-testid={`life-stat-${s.id}`} className="flex items-center gap-2.5 rounded-2xl border border-[#E3EAF0] bg-white p-3 shadow-[0_8px_30px_rgba(23,36,61,.045)] sm:gap-4 sm:p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full sm:h-14 sm:w-14" style={{ backgroundColor: s.bg, color: s.ink }}><s.icon className="h-4 w-4 sm:h-6 sm:w-6" /></span>
            <div className="min-w-0"><p className="whitespace-nowrap font-heading text-xl font-bold leading-none text-[#17243D] sm:text-[1.7rem]">{s.value}</p><p className="mt-1 text-xs text-muted-foreground sm:text-sm">{s.label}</p></div>
          </div>
        ))}
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-[#E3EAF0]" role="tablist" aria-label="Daily Life Tracker views">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={view === k} data-testid={`life-tab-${k}`} onClick={() => setView(k)}
            className={`min-h-[44px] shrink-0 border-b-2 px-4 text-sm font-semibold transition-colors ${view === k ? 'border-[#176B73] text-[#176B73]' : 'border-transparent text-muted-foreground hover:text-[#17243D]'}`}>{label}</button>
        ))}
      </div>

      {/* ───── LOG ───── */}
      {view === 'log' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-[#E3EAF0] bg-white p-1">
              <button type="button" aria-label="Previous day" data-testid="day-prev" onClick={() => setDate(addDays(date, -1))} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[#F1F5F9]"><ChevronLeft className="h-4 w-4" /></button>
              <label className="relative flex min-h-[40px] min-w-[10.5rem] cursor-pointer items-center justify-center gap-2 px-2 text-sm font-semibold text-[#17243D]">
                <CalendarDays className="h-4 w-4 text-[#176B73]" /><span data-testid="day-label">{isToday ? `Today, ${shortDate(date)}` : niceDate(date)}</span>
                <input type="date" aria-label="Pick a day" value={date} max={addDays(today, 60)} onChange={e => e.target.value && setDate(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
              </label>
              <button type="button" aria-label="Next day" data-testid="day-next" onClick={() => setDate(addDays(date, 1))} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[#F1F5F9]"><ChevronRight className="h-4 w-4" /></button>
            </div>
            {!isToday && <Button type="button" variant="outline" className="h-10" onClick={() => setDate(today)}>Today</Button>}
          </div>

          {/* quick add */}
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" data-testid="quick-add" aria-label="Quick add">
            {liveActs.map(a => { const I = iconOf(a.icon); const c = colorOf(a); return (
              <button key={a.id} type="button" onClick={() => openAdd(date, a.id)} data-testid={`quick-${a.id}`}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border bg-white px-3 text-xs font-semibold text-[#17243D] hover:bg-[#F8FAFC]" style={{ borderColor: `${c}55` }}>
                <span className="flex h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: `${c}1f`, color: c }}><I className="h-3.5 w-3.5" /></span>{a.name}
              </button>
            ); })}
          </div>

          {(dayInfo?.clash.size ?? 0) > 0 && (
            <div role="alert" data-testid="warn-overlap" className="flex items-start gap-2 rounded-xl border border-[#F3C9C9] bg-[#FBEEEE] p-3 text-sm text-[#9B2C2C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span><b>{dayInfo!.clash.size} entries overlap</b> ({fmtDur(dayInfo!.overlapMin)} counted twice). They are outlined in red. Edit one of them to fix it.</span>
            </div>
          )}
          {dayAgg.tracked > DAY && (
            <div role="alert" data-testid="warn-over24" className="flex items-start gap-2 rounded-xl border border-[#F2D9A6] bg-[#FDF8EB] p-3 text-sm text-[#7A5A0B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>This day adds up to <b>{fmtDur(dayAgg.tracked)}</b>, more than 24 hours. Check the durations.</span>
            </div>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="min-w-0 space-y-4">
              <Card>
                <CardTitle sub={`${dayEntries.length} ${dayEntries.length === 1 ? 'entry' : 'entries'}${dayInfo && dayInfo.untimedMin ? ` · ${fmtDur(dayInfo.untimedMin)} without a clock time` : ''}`}>The 24 hours of {isToday ? 'today' : shortDate(date)}</CardTitle>
                <Timeline day={dayInfo} actById={actById} nowMin={nowMin} isToday={isToday} onEdit={l => setEntryDlg({ edit: l, date: l.date, activityId: l.activityId })} />
              </Card>

              <Card data-testid="day-entries">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-heading text-base font-bold text-[#17243D]">Entries</h3>
                  <Button type="button" size="sm" variant="outline" className="h-9" onClick={() => openAdd(date)}><Plus className="mr-1 h-3.5 w-3.5" /> Add</Button>
                </div>
                {dayEntries.length === 0 && spillIn.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-6 text-center">
                    <p className="text-sm text-muted-foreground">Nothing logged for this day yet.</p>
                    <div className="mt-3 flex flex-wrap justify-center gap-2">
                      <Button type="button" size="sm" className="h-10 text-white" style={fillGrad} onClick={() => openAdd(date)}>Log time</Button>
                      {trackedDates.has(addDays(date, -1)) && <Button type="button" size="sm" variant="outline" className="h-10" disabled={copyMut.isPending} data-testid="copy-yesterday" onClick={() => copyMut.mutate({ from: addDays(date, -1), to: date })}><Copy className="mr-1.5 h-3.5 w-3.5" /> Copy the day before</Button>}
                    </div>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {spillIn.map(s => { const a = actById.get(s.log.activityId); const I = iconOf(a?.icon ?? ''); return (
                      <li key={`sp${s.log.id}`} className="flex items-center gap-3 rounded-xl border border-dashed bg-[#F8FAFC] p-3 text-sm">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${colorOf(a)}1f`, color: colorOf(a) }}><I className="h-4 w-4" /></span>
                        <div className="min-w-0 flex-1"><p className="truncate font-semibold text-[#17243D]">{a?.name} <span className="font-normal text-muted-foreground">· from last night</span></p><p className="text-xs text-muted-foreground">12:00 AM – {fmtClock(s.to)} · {fmtDur(s.to - s.from)}</p></div>
                      </li>
                    ); })}
                    {dayEntries.map(l => <EntryRow key={l.id} l={l} a={actById.get(l.activityId)} clash={dayInfo?.clash.has(l.id) ?? false} onEdit={() => setEntryDlg({ edit: l, date: l.date, activityId: l.activityId })} onDelete={() => removeLog(l)} />)}
                  </ul>
                )}
              </Card>
            </div>

            <Card data-testid="day-split">
              <CardTitle sub={isToday ? 'Unallocated counts the hours that have gone by.' : 'Unallocated is the rest of the 24 hours.'}>{isToday ? "Today's split" : 'Day split'}</CardTitle>
              <DonutCard slices={sliceList(dayAgg, true)} emptyText="Log something to see how this day is spent." />
              {liveActs.some(a => a.goalType) && dayAgg.tracked > 0 && (
                <div className="mt-4 border-t border-[#EEF2F6] pt-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Goals</p>
                  <ul className="space-y-1.5">{liveActs.filter(a => a.goalType && a.goalMin).map(a => <GoalLine key={a.id} a={a} avg={dayAgg.byAct.get(a.id) ?? 0} hasData />)}</ul>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ───── DISTRIBUTION ───── */}
      {view === 'distribution' && (
        <div className="space-y-4" data-testid="life-distribution">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-[#E3EAF0] bg-white p-1" role="group" aria-label="Period">
              {(['day', 'week', 'month'] as Period[]).map(p => (
                <button key={p} type="button" aria-pressed={period === p} data-testid={`period-${p}`} onClick={() => setPeriod(p)}
                  className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold capitalize ${period === p ? 'bg-[#233B63] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'}`}>{p}</button>
              ))}
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-[#E3EAF0] bg-white p-1">
              <button type="button" aria-label={`Previous ${period}`} data-testid="period-prev" onClick={() => setAnchor(shiftPeriod(period, anchor, -1))} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[#F1F5F9]"><ChevronLeft className="h-4 w-4" /></button>
              <span className="min-w-[9.5rem] px-2 text-center text-sm font-semibold text-[#17243D]" data-testid="period-label">{periodLabel(period, anchor, today)}</span>
              <button type="button" aria-label={`Next ${period}`} data-testid="period-next" onClick={() => setAnchor(shiftPeriod(period, anchor, 1))} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[#F1F5F9]"><ChevronRight className="h-4 w-4" /></button>
            </div>
            {!pDates.includes(today) && <Button type="button" variant="outline" className="h-10" onClick={() => setAnchor(today)}>This {period}</Button>}
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="dist-summary">
            {[
              { l: 'Logged', v: fmtDur(pAgg.tracked), s: `${pAgg.daysTracked} of ${pAgg.dayCount} ${pAgg.dayCount === 1 ? 'day' : 'days'} tracked` },
              { l: 'Average per tracked day', v: fmtDur(pAgg.daysTracked ? pAgg.tracked / pAgg.daysTracked : 0), s: 'of what you logged' },
              { l: 'Most time on', v: (() => { const t = Array.from(pAgg.byAct.entries()).sort((a, b) => b[1] - a[1])[0]; return t ? actById.get(t[0])?.name ?? '–' : '–'; })(), s: (() => { const t = Array.from(pAgg.byAct.entries()).sort((a, b) => b[1] - a[1])[0]; return t ? `${fmtPct(pct(t[1], pAgg.tracked))} of logged time` : 'nothing logged'; })() },
              { l: 'Unallocated', v: fmtDur(pAgg.unalloc), s: period === 'day' ? 'of the day so far' : skipEmpty ? 'on days you logged' : 'on every day so far' },
            ].map(x => (
              <div key={x.l} className="min-w-0 rounded-2xl border border-[#E3EAF0] bg-white p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{x.l}</p>
                <p className="mt-1 truncate font-heading text-xl font-bold text-[#17243D]">{x.v}</p>
                <p className="truncate text-[11px] text-muted-foreground">{x.s}</p>
              </div>
            ))}
          </div>

          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-base font-bold text-[#17243D]">Where the time went</h3>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                <label className="flex min-h-[32px] cursor-pointer items-center gap-1.5"><input type="checkbox" checked={showUnalloc} onChange={e => setShowUnalloc(e.target.checked)} data-testid="toggle-unalloc" className="h-4 w-4 accent-[#176B73]" /> Show unallocated</label>
                {period !== 'day' && <label className="flex min-h-[32px] cursor-pointer items-center gap-1.5"><input type="checkbox" checked={skipEmpty} onChange={e => setSkipEmpty(e.target.checked)} data-testid="toggle-skip" className="h-4 w-4 accent-[#176B73]" /> Ignore days with no entries</label>}
              </div>
            </div>
            <DonutCard wide slices={sliceList(pAgg, showUnalloc)} emptyText="Nothing logged in this period yet." />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card data-testid="dist-balance">
              <CardTitle sub="Your logged time by area of life.">Balance</CardTitle>
              {groupBars.total <= 0 ? <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">Nothing logged in this period.</p> : (
                <>
                  <div className="flex h-5 overflow-hidden rounded-full bg-[#EDF0F4]" role="img" aria-label="Balance between areas of life">
                    {groupBars.rows.map(g => <div key={g.id} title={`${g.label}: ${fmtDur(g.value)}`} style={{ width: `${pct(g.value, groupBars.total)}%`, backgroundColor: g.color }} />)}
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {groupBars.rows.map(g => (
                      <li key={g.id} className="flex items-center gap-2 text-sm"><span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: g.color }} /><span className="min-w-0 flex-1 truncate text-[#17243D]">{g.label}</span><span className="text-xs tabular-nums text-muted-foreground">{fmtDur(g.value)}</span><span className="w-10 text-right text-xs font-bold tabular-nums text-[#17243D]">{fmtPct(pct(g.value, groupBars.total))}</span></li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
            <Card data-testid="dist-goals">
              <CardTitle sub={period === 'day' ? 'Compared with your daily goals.' : 'Average per tracked day, compared with your daily goals.'}>Goals</CardTitle>
              {liveActs.some(a => a.goalType && a.goalMin) ? (
                <ul className="space-y-2">{liveActs.filter(a => a.goalType && a.goalMin).map(a => <GoalLine key={a.id} a={a} avg={pAgg.daysTracked ? (pAgg.byAct.get(a.id) ?? 0) / Math.max(1, pAgg.daysTracked) : 0} hasData={pAgg.daysTracked > 0} />)}</ul>
              ) : <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">Set a goal on an activity (for example Sleep: at least 7h) in the Activities tab.</p>}
            </Card>
          </div>

          <Card data-testid="dist-insights">
            <CardTitle sub="Worked out from what you logged.">Insights</CardTitle>
            {insights.length === 0 ? <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">Log a few days and your insights will show up here.</p> : (
              <ul className="grid gap-2 md:grid-cols-2">
                {insights.map((x, i) => (
                  <li key={i} className={`flex items-start gap-2.5 rounded-xl p-3 text-sm ${x.tone === 'warn' ? 'bg-[#FDF8EB] text-[#7A5A0B]' : x.tone === 'good' ? 'bg-[#E1FAF3] text-[#0B6B55]' : 'bg-[#F1F5F9] text-[#334155]'}`}>
                    {x.tone === 'warn' ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : x.tone === 'good' ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />}
                    <span className="min-w-0 break-words">{x.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* ───── TRENDS ───── */}
      {view === 'trends' && (
        <div className="space-y-4" data-testid="life-trends">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-[#E3EAF0] bg-white p-1" role="group" aria-label="Range">
              {([7, 14, 30, 90] as const).map(r => (
                <button key={r} type="button" aria-pressed={range === r} data-testid={`range-${r}`} onClick={() => { setRange(r); setTrendDay(null); }}
                  className={`min-h-[40px] rounded-lg px-3.5 text-sm font-semibold ${range === r ? 'bg-[#233B63] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'}`}>{r} days</button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">{trendAgg.daysTracked} of {range} days tracked</span>
          </div>

          <Card data-testid="trend-stack">
            <CardTitle sub="Hours logged each day, by activity. Tap a day for the detail.">Daily time</CardTitle>
            <div className="flex gap-2">
              <div className="flex w-8 shrink-0 flex-col-reverse justify-between pb-0 text-[10px] text-muted-foreground" style={{ height: '11rem' }} aria-hidden>
                {[0, 1, 2, 3, 4].map(i => <span key={i} className="leading-none">{Math.round((trend.maxMin / 60) * (i / 4))}h</span>)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="relative flex items-end gap-[2px]" style={{ height: '11rem' }}>
                  {[1, 2, 3].map(i => <div key={i} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#E3EAF0]" style={{ bottom: `${i * 25}%` }} />)}
                  {trend.rows.map(r => (
                    <button key={r.d} type="button" onClick={() => setTrendDay(d => (d === r.d ? null : r.d))} aria-label={`${niceDate(r.d)}: ${fmtDur(r.total)}`} data-testid={`bar-${r.d}`}
                      className={`relative z-[1] flex h-full min-w-0 flex-1 flex-col-reverse justify-start rounded-t-sm ${trendDay === r.d ? 'bg-[#EEF2FF]' : ''}`}>
                      {r.parts.map(p => <span key={p.id} className="block w-full" style={{ height: `${Math.min(100, (p.v / trend.maxMin) * 100)}%`, backgroundColor: colorOf(actById.get(p.id)) }} />)}
                      {r.rest > 0 && <span className="block w-full" style={{ height: `${Math.min(100, (r.rest / trend.maxMin) * 100)}%`, backgroundColor: '#9AA7B6' }} />}
                    </button>
                  ))}
                </div>
                <div className="mt-1 flex gap-[2px] text-[10px] text-muted-foreground" aria-hidden>
                  {trend.rows.map((r, i) => { const step = range <= 7 ? 1 : range <= 14 ? 2 : range <= 30 ? 5 : 15; return <span key={r.d} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">{(trend.rows.length - 1 - i) % step === 0 ? (range <= 7 ? weekdayShort(r.d) : parseYmd(r.d).getDate()) : ''}</span>; })}
                </div>
              </div>
            </div>
            {trendDay && (() => { const x = days.get(trendDay); const ents = Array.from(x?.byAct.entries() ?? []).sort((a, b) => b[1] - a[1]); return (
              <div className="mt-3 rounded-xl bg-[#F8FAFC] p-3 text-sm" data-testid="trend-day">
                <p className="mb-1.5 font-semibold text-[#17243D]">{niceDate(trendDay)} · {fmtDur(x?.tracked ?? 0)} logged</p>
                {ents.length === 0 ? <p className="text-xs text-muted-foreground">Nothing logged.</p> : <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">{ents.map(([id, v]) => <li key={id} className="flex items-center gap-2 text-xs"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: colorOf(actById.get(id)) }} /><span className="min-w-0 flex-1 truncate">{actById.get(id)?.name}</span><span className="tabular-nums text-muted-foreground">{fmtDur(v)}</span></li>)}</ul>}
                <button type="button" onClick={() => { setDate(trendDay); setView('log'); }} className="mt-2 min-h-[32px] text-xs font-semibold text-[#176B73] hover:underline">Open this day</button>
              </div>
            ); })()}
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#475569]">
              {trend.topIds.map(id => <li key={id} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: colorOf(actById.get(id)) }} />{actById.get(id)?.name}</li>)}
              {trend.hasRest && <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#9AA7B6]" />Everything else</li>}
            </ul>
          </Card>

          <Card data-testid="trend-activity">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <CardTitle sub="Pick an activity to see how it changes day to day.">Activity trend</CardTitle>
              <select aria-label="Activity" data-testid="trend-select" value={trendAct ?? ''} onChange={e => setTrendAct(Number(e.target.value))} className="h-10 max-w-full rounded-lg border bg-white px-3 text-sm">
                {liveActs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            {actTrend ? (
              <>
                <div className="relative flex items-end gap-[2px]" style={{ height: '8rem' }}>
                  {actTrend.vals.map(x => (
                    <div key={x.d} title={`${niceDate(x.d)}: ${x.tracked ? fmtDur(x.v) : 'not tracked'}`} className="flex h-full min-w-0 flex-1 items-end">
                      <div className="w-full rounded-t-sm" style={{ height: `${x.tracked ? Math.max(x.v ? 3 : 1.5, (x.v / actTrend.max) * 100) : 1.5}%`, backgroundColor: x.tracked ? colorOf(actTrend.a) : '#E3EAF0' }} />
                    </div>
                  ))}
                  <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#17243D]/50" style={{ bottom: `${(actTrend.avg / actTrend.max) * 100}%` }}><span className="absolute right-0 -top-4 rounded bg-white/80 px-1 text-[10px] font-semibold text-[#17243D]">avg {fmtDur(actTrend.avg)}</span></div>
                  {actTrend.a.goalMin && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed" style={{ bottom: `${(actTrend.a.goalMin / actTrend.max) * 100}%`, borderColor: '#2E9E6B' }}><span className="absolute left-0 -top-4 rounded bg-white/80 px-1 text-[10px] font-semibold text-[#0F8F72]">{actTrend.a.goalType === 'atleast' ? 'goal ≥' : 'limit ≤'} {fmtDur(actTrend.a.goalMin)}</span></div>}
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>{shortDate(trendDates[0])}</span><span>today</span></div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#DDF4F7] p-2"><p className="font-heading text-base font-bold text-[#176B73]">{fmtDur(actTrend.avg)}</p><p className="text-[10px] text-[#176B73]">average per tracked day</p></div>
                  <div className="rounded-xl bg-[#F2F0FF] p-2"><p className="font-heading text-base font-bold text-[#6A5CE0]">{fmtDur(actTrend.best.v)}</p><p className="text-[10px] text-[#6A5CE0]">best day{actTrend.best.v ? ` · ${shortDate(actTrend.best.d)}` : ''}</p></div>
                  <div className="rounded-xl bg-[#FDF8EB] p-2" data-testid="week-vs-week">
                    {actTrend.thisW !== null && actTrend.lastW !== null ? (() => { const d = actTrend.thisW - actTrend.lastW; const Up = d >= 0 ? TrendingUp : TrendingDown; return (<><p className="flex items-center justify-center gap-1 font-heading text-base font-bold text-[#B8860B]"><Up className="h-4 w-4" />{d >= 0 ? '+' : '−'}{fmtDur(Math.abs(d))}</p><p className="text-[10px] text-[#B8860B]">per day vs last week</p></>); })()
                      : <><p className="font-heading text-base font-bold text-[#B8860B]">–</p><p className="text-[10px] text-[#B8860B]">vs last week</p></>}
                  </div>
                </div>
              </>
            ) : <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">Add an activity first.</p>}
          </Card>

          <Card data-testid="trend-streak">
            <CardTitle sub="Every day you log something keeps your streak alive.">Tracking streak</CardTitle>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#FBEEEE] p-2"><p className="font-heading text-lg font-bold text-[#D95757]" data-testid="streak-now">{streak.current}</p><p className="text-[10px] text-[#D95757]">current streak</p></div>
              <div className="rounded-xl bg-[#F2F0FF] p-2"><p className="font-heading text-lg font-bold text-[#6A5CE0]">{streak.best}</p><p className="text-[10px] text-[#6A5CE0]">longest streak</p></div>
              <div className="rounded-xl bg-[#E1FAF3] p-2"><p className="font-heading text-lg font-bold text-[#0F8F72]">{Array.from(trackedDates).filter(d => d.startsWith(today.slice(0, 7))).length}</p><p className="text-[10px] text-[#0F8F72]">days tracked this month</p></div>
            </div>
            <div className="mt-4 grid max-w-xl auto-cols-fr grid-flow-col grid-rows-7 gap-[3px]" role="img" aria-label="Hours logged per day, last 12 weeks" data-testid="heatmap">
              {heat.map(c => { const h = c.m / 60; const lvl = c.future ? -1 : !c.tracked ? 0 : h < 6 ? 1 : h < 12 ? 2 : h < 18 ? 3 : 4; return (
                <div key={c.d} title={c.future ? shortDate(c.d) : `${niceDate(c.d)}: ${c.tracked ? fmtDur(c.m) : 'not tracked'}`} className="aspect-square min-h-[10px] rounded-[3px]"
                  style={{ backgroundColor: lvl < 0 ? 'transparent' : ['#EDF0F4', '#CFEDEF', '#8FD0D6', '#3F9AA4', '#176B73'][lvl], outline: c.d === today ? '2px solid #17243D' : undefined }} />
              ); })}
            </div>
            <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">less {['#EDF0F4', '#CFEDEF', '#8FD0D6', '#3F9AA4', '#176B73'].map(c => <span key={c} className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: c }} />)} more logged</div>
          </Card>
        </div>
      )}

      {/* ───── HISTORY ───── */}
      {view === 'history' && (
        <div className="space-y-4" data-testid="life-history">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[12rem] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search notes" data-testid="hist-search" value={histSearch} onChange={e => { setHistSearch(e.target.value); setHistDays(14); }} placeholder="Search notes or activities" className="h-10 pl-9" />
            </div>
            <select aria-label="Filter by activity" data-testid="hist-filter" value={histAct} onChange={e => { setHistAct(e.target.value === 'all' ? 'all' : Number(e.target.value)); setHistDays(14); }} className="h-10 rounded-lg border bg-white px-3 text-sm">
              <option value="all">All activities</option>
              {activities.map(a => <option key={a.id} value={a.id}>{a.name}{a.archived ? ' (archived)' : ''}</option>)}
            </select>
          </div>
          {histGroups.length === 0 ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{logs.length ? 'No entries match.' : 'Nothing logged yet. Use "Log time" to add your first entry.'}</p> : (
            <ul className="space-y-3">
              {histGroups.slice(0, histDays).map(g => { const x = days.get(g.d); return (
                <li key={g.d} className="rounded-2xl border border-[#E3EAF0] bg-white p-3 sm:p-4" data-testid={`hist-day-${g.d}`}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onClick={() => { setDate(g.d); setView('log'); }} className="min-h-[32px] text-left text-sm font-bold text-[#17243D] hover:text-[#176B73]">{niceDate(g.d)}</button>
                    <span className="text-xs text-muted-foreground">{fmtDur(x?.tracked ?? 0)} logged{(x?.clash.size ?? 0) > 0 ? ' · overlaps' : ''}</span>
                  </div>
                  <ul className="space-y-2">{g.ls.map(l => <EntryRow key={l.id} l={l} a={actById.get(l.activityId)} clash={x?.clash.has(l.id) ?? false} onEdit={() => setEntryDlg({ edit: l, date: l.date, activityId: l.activityId })} onDelete={() => removeLog(l)} />)}</ul>
                </li>
              ); })}
            </ul>
          )}
          {histGroups.length > histDays && <Button type="button" variant="outline" className="w-full" onClick={() => setHistDays(n => n + 14)}>Show more days ({histGroups.length - histDays} left)</Button>}
        </div>
      )}

      {/* ───── ACTIVITIES ───── */}
      {view === 'activities' && (
        <div className="space-y-4" data-testid="life-activities">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-[#475569]">Your activities and the daily goals that keep your life in balance.</p>
            <div className="flex items-center gap-3">
              {activities.some(a => a.archived) && <label className="flex min-h-[36px] cursor-pointer items-center gap-1.5 text-xs text-[#475569]"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} className="h-4 w-4 accent-[#176B73]" /> Show archived</label>}
              <Button type="button" className="h-10 text-white" style={fillGrad} data-testid="add-activity" onClick={() => setActDlg({ edit: null })}><Plus className="mr-1.5 h-4 w-4" /> New activity</Button>
            </div>
          </div>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
            {activities.filter(a => showArchived || !a.archived).map(a => { const I = iconOf(a.icon); const c = colorOf(a); const month = days; const mTotal = monthDays(today).reduce((s, d) => s + (month.get(d)?.byAct.get(a.id) ?? 0), 0); const n = logs.filter(l => l.activityId === a.id).length; return (
              <li key={a.id} data-testid={`act-${a.id}`} className={`flex items-center gap-3 rounded-2xl border border-[#E3EAF0] bg-white p-3.5 ${a.archived ? 'opacity-60' : ''}`}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${c}1f`, color: c }}><I className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#17243D]">{a.name}{a.archived && <span className="ml-1.5 text-[10px] font-semibold uppercase text-muted-foreground">archived</span>}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{groupOf(a.group).label} · {a.goalType && a.goalMin ? `${a.goalType === 'atleast' ? 'at least' : 'at most'} ${fmtDur(a.goalMin)} a day` : 'no goal'}</p>
                  <p className="text-[11px] text-muted-foreground">{fmtDur(mTotal)} this month · {n} {n === 1 ? 'entry' : 'entries'}</p>
                </div>
                <div className="flex shrink-0 items-center">
                  <button type="button" aria-label={`Edit ${a.name}`} onClick={() => setActDlg({ edit: a })} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-[#F1F5F9]"><Pencil className="h-4 w-4" /></button>
                  <button type="button" aria-label={`${a.archived ? 'Restore' : 'Archive'} ${a.name}`} onClick={async () => { try { await check(api.updateLifeActivity(a.id, { archived: !a.archived })); toast({ title: a.archived ? 'Activity restored' : 'Activity archived' }); } catch (e) { fail(e); } finally { refresh(); } }} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-[#F1F5F9]">{a.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}</button>
                  <button type="button" aria-label={`Delete ${a.name}`} onClick={() => removeActivity(a)} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#D95757] hover:bg-[#FBEEEE]"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ); })}
          </ul>
        </div>
      )}

      <EntryDialog state={entryDlg} activities={activities} days={days} saving={logMut.isPending} onClose={() => setEntryDlg(null)}
        onCreateActivity={quickCreate} onSubmit={(id, body) => logMut.mutate({ id, body })} />
      <ActivityDialog state={actDlg} saving={actMut.isPending} usedColors={activities.map(a => a.color)} onClose={() => setActDlg(null)} onSubmit={(id, body) => actMut.mutate({ id, body })} />
    </div>
  );
}

/* ─── Small pieces ──────────────────────────────────────────────────────── */
function EntryRow({ l, a, clash, onEdit, onDelete }: { l: Log; a: Activity | undefined; clash: boolean; onEdit: () => void; onDelete: () => void }) {
  const I = iconOf(a?.icon ?? ''); const c = colorOf(a);
  const end = l.startMin != null ? l.startMin + l.minutes : null;
  return (
    <li data-testid={`entry-${l.id}`} className={`flex items-center gap-3 rounded-xl border p-3 ${clash ? 'border-[#F3C9C9] bg-[#FFF8F8]' : 'border-[#EEF2F6] bg-white'}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${c}1f`, color: c }}><I className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-[#17243D]"><span className="truncate">{a?.name ?? 'Deleted activity'}</span>
          {clash && <span className="inline-flex items-center gap-1 rounded-full bg-[#FBEEEE] px-2 py-0.5 text-[10px] font-bold text-[#D95757]"><AlertTriangle className="h-3 w-3" />overlaps</span>}
        </p>
        <p className="text-xs text-muted-foreground">
          {l.startMin != null && end != null ? `${fmtClock(l.startMin)} – ${fmtClock(end)}${end > DAY ? ' (next day)' : ''} · ` : ''}<b className="font-semibold text-[#475569]">{fmtDur(l.minutes)}</b>
        </p>
        {l.note && <p className="mt-0.5 break-words text-xs text-[#475569]">{l.note}</p>}
      </div>
      <div className="flex shrink-0 items-center">
        <button type="button" aria-label={`Edit ${a?.name ?? 'entry'}`} data-testid={`edit-${l.id}`} onClick={onEdit} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-[#F1F5F9]"><Pencil className="h-4 w-4" /></button>
        <button type="button" aria-label={`Delete ${a?.name ?? 'entry'}`} data-testid={`del-${l.id}`} onClick={onDelete} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#D95757] hover:bg-[#FBEEEE]"><Trash2 className="h-4 w-4" /></button>
      </div>
    </li>
  );
}

function GoalLine({ a, avg, hasData }: { a: Activity; avg: number; hasData: boolean }) {
  const st = goalState(a, avg, hasData); const goal = a.goalMin ?? 1;
  const ratio = Math.min(1, avg / goal);
  const ok = st === 'met';
  return (
    <li data-testid={`goal-${a.id}`} data-state={st} className="text-xs">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-semibold text-[#17243D]">{a.name} <span className="font-normal text-muted-foreground">{a.goalType === 'atleast' ? '≥' : '≤'} {fmtDur(goal)}</span></span>
        <span className={`shrink-0 font-bold tabular-nums ${!hasData ? 'text-muted-foreground' : ok ? 'text-[#0F8F72]' : 'text-[#D95757]'}`}>{hasData ? fmtDur(avg) : '–'}{hasData && (ok ? ' ✓' : '')}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#EDF0F4]"><div className="h-full rounded-full" style={{ width: `${hasData ? ratio * 100 : 0}%`, backgroundColor: ok ? '#2E9E6B' : '#E0A030' }} /></div>
    </li>
  );
}

/* ─── Dialogs ───────────────────────────────────────────────────────────── */
const fillGradient = { background: 'linear-gradient(120deg, #233B63, #176B73)' };
const PRESETS = [15, 30, 45, 60, 90, 120, 240, 480];

function EntryDialog({ state, activities, days, saving, onClose, onCreateActivity, onSubmit }: {
  state: { edit: Log | null; date: string; activityId: number | null } | null; activities: Activity[]; days: Map<string, DayInfo>; saving: boolean;
  onClose: () => void; onCreateActivity: (name: string) => Promise<number | null>; onSubmit: (id: number | undefined, body: Record<string, unknown>) => void;
}) {
  const edit = state?.edit ?? null;
  const [actId, setActId] = useState<number | null>(null);
  const [date, setDate] = useState('');
  const [mode, setMode] = useState<'duration' | 'range'>('duration');
  const [hours, setHours] = useState(''); const [mins, setMins] = useState('');
  const [start, setStart] = useState('09:00'); const [end, setEnd] = useState('10:00');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false); const [newName, setNewName] = useState(''); const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!state) return;
    setAdding(false); setNewName('');
    if (edit) {
      setActId(edit.activityId); setDate(edit.date); setNote(edit.note ?? '');
      setHours(String(Math.floor(edit.minutes / 60))); setMins(String(edit.minutes % 60));
      if (edit.startMin != null) { setMode('range'); setStart(toTimeInput(edit.startMin)); setEnd(toTimeInput(edit.startMin + edit.minutes)); } else { setMode('duration'); setStart('09:00'); setEnd('10:00'); }
    } else {
      setActId(state.activityId ?? activities.find(a => !a.archived)?.id ?? null); setDate(state.date); setNote(''); setMode('duration'); setHours(''); setMins('');
      const last = [...(days.get(state.date)?.segs ?? [])].sort((a, b) => b.to - a.to)[0];
      const s = last && last.to < DAY ? last.to : 9 * 60;
      setStart(toTimeInput(s)); setEnd(toTimeInput(s + 60));
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const s = fromTimeInput(start), e = fromTimeInput(end);
  const minutes = mode === 'duration' ? (parseInt(hours || '0', 10) || 0) * 60 + (parseInt(mins || '0', 10) || 0) : e > s ? e - s : e < s ? e + DAY - s : 0;
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const valid = actId !== null && okDate && minutes >= 1 && minutes <= DAY;
  const conflicts = mode === 'range' && valid ? findConflicts(days, date, s, minutes, edit?.id ?? null) : [];
  const actName = (id: number) => activities.find(a => a.id === id)?.name ?? 'Activity';
  // total already on that day, without the entry being edited
  const own = (() => { if (!edit) return 0; if (edit.startMin == null) return edit.date === date ? edit.minutes : 0; return segmentsOf(edit).filter(x => x.date === date).reduce((t, x) => t + x.to - x.from, 0); })();
  const dayTotal = (days.get(date)?.tracked ?? 0) - own + (valid ? minutes : 0);
  const choices = activities.filter(a => !a.archived || a.id === actId);

  async function addNew() {
    const n = newName.trim(); if (!n) return;
    setCreating(true);
    const id = await onCreateActivity(n);
    setCreating(false);
    if (id !== null) { setActId(id); setAdding(false); setNewName(''); }
  }

  return (
    <Dialog open={state !== null} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overflow-x-hidden" data-testid="dialog-entry">
        <DialogHeader><DialogTitle className="text-base">{edit ? 'Edit entry' : 'Log time'}</DialogTitle></DialogHeader>
        <form className="min-w-0 space-y-4" onSubmit={ev => {
          ev.preventDefault(); if (!valid || actId === null) return;
          onSubmit(edit?.id, { activityId: actId, date, startMin: mode === 'range' ? s : null, minutes, note: note.trim() || null });
        }}>
          <div className="space-y-1.5">
            <Label className="text-xs">Activity</Label>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Activity">
              {choices.map(a => { const I = iconOf(a.icon); const c = colorOf(a); const on = actId === a.id; return (
                <button key={a.id} type="button" role="radio" aria-checked={on} data-testid={`pick-${a.id}`} onClick={() => setActId(a.id)}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-full border-2 px-3 text-xs font-semibold text-[#17243D]" style={{ borderColor: on ? c : '#E3EAF0', backgroundColor: on ? `${c}1f` : '#fff' }}>
                  <I className="h-3.5 w-3.5" style={undefined} />{a.name}
                </button>
              ); })}
              <button type="button" onClick={() => setAdding(v => !v)} aria-expanded={adding} data-testid="pick-new" className="flex min-h-[40px] items-center gap-1 rounded-full border-2 border-dashed border-[#CBD5E1] px-3 text-xs font-semibold text-[#176B73]"><Plus className="h-3.5 w-3.5" /> New</button>
            </div>
            {adding && (
              <div className="flex gap-2 pt-1">
                <Input aria-label="New activity name" data-testid="new-name" value={newName} maxLength={60} autoComplete="off" placeholder="e.g. Reading, Commute" className="h-10" onChange={ev => setNewName(ev.target.value)}
                  onKeyDown={ev => { if (ev.key === 'Enter') { ev.preventDefault(); void addNew(); } }} />
                <Button type="button" variant="outline" className="h-10" disabled={!newName.trim() || creating} data-testid="new-add" onClick={() => void addNew()}>{creating ? 'Adding…' : 'Add'}</Button>
              </div>
            )}
          </div>

          <div className="space-y-1.5"><Label htmlFor="life-date" className="text-xs">Date</Label><Input id="life-date" type="date" value={date} onChange={ev => setDate(ev.target.value)} className="h-10" /></div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F5F9] p-1" role="group" aria-label="How to enter the time">
              {([['duration', 'Duration'], ['range', 'Start & end']] as const).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={mode === k} data-testid={`mode-${k}`} onClick={() => setMode(k)} className={`min-h-[40px] rounded-lg text-sm font-semibold ${mode === k ? 'bg-white text-[#17243D] shadow-sm' : 'text-[#64748B]'}`}>{label}</button>
              ))}
            </div>
            {mode === 'duration' ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label htmlFor="life-h" className="text-xs">Hours</Label><Input id="life-h" data-testid="in-hours" type="number" inputMode="numeric" min={0} max={24} value={hours} onChange={ev => setHours(ev.target.value)} placeholder="0" className="h-10" /></div>
                  <div className="space-y-1"><Label htmlFor="life-m" className="text-xs">Minutes</Label><Input id="life-m" data-testid="in-mins" type="number" inputMode="numeric" min={0} max={59} value={mins} onChange={ev => setMins(ev.target.value)} placeholder="0" className="h-10" /></div>
                </div>
                <div className="flex flex-wrap gap-1.5">{PRESETS.map(p => <button key={p} type="button" onClick={() => { setHours(String(Math.floor(p / 60))); setMins(String(p % 60)); }} className="min-h-[34px] rounded-full bg-[#EEF2FF] px-3 text-xs font-semibold text-[#233B63]">{fmtDur(p)}</button>)}</div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label htmlFor="life-s" className="text-xs">Start</Label><Input id="life-s" data-testid="in-start" type="time" value={start} onChange={ev => setStart(ev.target.value)} className="h-10" /></div>
                <div className="space-y-1"><Label htmlFor="life-e" className="text-xs">End</Label><Input id="life-e" data-testid="in-end" type="time" value={end} onChange={ev => setEnd(ev.target.value)} className="h-10" /></div>
              </div>
            )}
            <p className="text-xs text-[#475569]" data-testid="entry-summary" aria-live="polite">
              {minutes > 0 ? <>Total: <b>{fmtDur(minutes)}</b>{mode === 'range' && e < s ? ' · ends the next day' : ''}</> : mode === 'range' && e === s ? 'Start and end are the same time.' : 'Enter how long it took.'}
            </p>
          </div>

          <div className="space-y-1.5"><Label htmlFor="life-note" className="text-xs">Note (optional)</Label><Textarea id="life-note" rows={2} maxLength={500} value={note} onChange={ev => setNote(ev.target.value)} placeholder="e.g. Fajr, team meeting, long walk" /></div>

          {conflicts.length > 0 && (
            <div role="alert" data-testid="entry-conflict" className="rounded-xl border border-[#F3C9C9] bg-[#FBEEEE] p-3 text-xs text-[#9B2C2C]">
              <p className="mb-1 flex items-center gap-1.5 font-bold"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Overlaps {conflicts.length === 1 ? 'another entry' : `${conflicts.length} entries`}</p>
              <ul className="space-y-0.5">{conflicts.slice(0, 4).map(c => <li key={c.id}>{actName(c.activityId)}, {fmtClock(c.startMin ?? 0)} – {fmtClock((c.startMin ?? 0) + c.minutes)}</li>)}</ul>
              <p className="mt-1">You can still save it. The overlapping time will be counted twice.</p>
            </div>
          )}
          {dayTotal > DAY && (
            <div role="alert" data-testid="entry-over24" className="rounded-xl border border-[#F2D9A6] bg-[#FDF8EB] p-3 text-xs text-[#7A5A0B]">This day would add up to {fmtDur(dayTotal)}, more than 24 hours.</div>
          )}

          <Button type="submit" disabled={!valid || saving} data-testid="entry-save" className="h-11 w-full text-white" style={fillGradient}>
            {saving ? 'Saving…' : conflicts.length ? 'Save anyway' : edit ? 'Save changes' : 'Save'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ActivityDialog({ state, saving, usedColors, onClose, onSubmit }: {
  state: { edit: Activity | null } | null; saving: boolean; usedColors: number[]; onClose: () => void; onSubmit: (id: number | undefined, body: Record<string, unknown>) => void;
}) {
  const edit = state?.edit ?? null;
  const [name, setName] = useState(''); const [icon, setIcon] = useState('sparkles'); const [color, setColor] = useState(0); const [group, setGroup] = useState('other');
  const [gType, setGType] = useState<'none' | 'atleast' | 'atmost'>('none'); const [gH, setGH] = useState(''); const [gM, setGM] = useState('');
  useEffect(() => {
    if (!state) return;
    setName(edit?.name ?? ''); setIcon(edit?.icon ?? 'sparkles'); setGroup(edit?.group ?? 'other');
    setColor(edit?.color ?? (Array.from({ length: COLORS.length }, (_, i) => i).find(i => !usedColors.includes(i)) ?? 0));
    const t = edit?.goalType === 'atleast' || edit?.goalType === 'atmost' ? edit.goalType : 'none';
    setGType(t); setGH(edit?.goalMin ? String(Math.floor(edit.goalMin / 60)) : ''); setGM(edit?.goalMin ? String(edit.goalMin % 60) : '');
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const goalMin = (parseInt(gH || '0', 10) || 0) * 60 + (parseInt(gM || '0', 10) || 0);
  const valid = name.trim().length > 0 && (gType === 'none' || (goalMin >= 1 && goalMin <= DAY));
  return (
    <Dialog open={state !== null} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overflow-x-hidden" data-testid="dialog-activity">
        <DialogHeader><DialogTitle className="text-base">{edit ? 'Edit activity' : 'New activity'}</DialogTitle></DialogHeader>
        <form className="min-w-0 space-y-3.5" onSubmit={ev => {
          ev.preventDefault(); if (!valid) return;
          onSubmit(edit?.id, { name: name.trim(), icon, color, group, goalType: gType === 'none' ? null : gType, goalMin: gType === 'none' ? null : goalMin });
        }}>
          <div className="space-y-1.5"><Label htmlFor="life-a-name" className="text-xs">Name *</Label><Input id="life-a-name" data-testid="act-name" value={name} maxLength={60} autoComplete="off" onChange={ev => setName(ev.target.value)} placeholder="e.g. Reading, Commute, Time with parents" className="h-10" /></div>
          <div className="space-y-1.5"><Label className="text-xs">Icon</Label>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Icon">
              {ICON_KEYS.map(k => { const I = ICONS[k]; const on = icon === k; const c = COLORS[color % COLORS.length]; return (
                <button key={k} type="button" role="radio" aria-checked={on} aria-label={k} onClick={() => setIcon(k)} className="flex h-10 w-10 items-center justify-center rounded-xl border-2" style={{ backgroundColor: on ? `${c}1f` : '#fff', color: on ? c : '#64748B', borderColor: on ? c : '#E3EAF0' }}><I className="h-4 w-4" /></button>
              ); })}
            </div>
          </div>
          <div className="space-y-1.5"><Label className="text-xs">Colour</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {COLORS.map((c, i) => <button key={i} type="button" role="radio" aria-checked={color === i} aria-label={`Colour ${i + 1}`} onClick={() => setColor(i)} className="flex h-9 w-9 items-center justify-center rounded-full border-2" style={{ backgroundColor: c, borderColor: color === i ? '#17243D' : 'transparent' }}>{color === i && <Check className="h-4 w-4 text-white" />}</button>)}
            </div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="life-a-group" className="text-xs">Area of life</Label>
            <select id="life-a-group" value={group} onChange={ev => setGroup(ev.target.value)} className="h-10 w-full rounded-lg border bg-white px-3 text-sm">{GROUPS.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
          </div>
          <div className="space-y-1.5"><Label htmlFor="life-a-goal" className="text-xs">Daily goal</Label>
            <select id="life-a-goal" data-testid="act-goal-type" value={gType} onChange={ev => setGType(ev.target.value as 'none' | 'atleast' | 'atmost')} className="h-10 w-full rounded-lg border bg-white px-3 text-sm">
              <option value="none">No goal</option><option value="atleast">At least (a minimum, like sleep)</option><option value="atmost">At most (a limit, like gaming)</option>
            </select>
            {gType !== 'none' && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1"><Label htmlFor="life-g-h" className="text-xs">Hours</Label><Input id="life-g-h" data-testid="act-goal-h" type="number" inputMode="numeric" min={0} max={24} value={gH} onChange={ev => setGH(ev.target.value)} placeholder="0" className="h-10" /></div>
                <div className="space-y-1"><Label htmlFor="life-g-m" className="text-xs">Minutes</Label><Input id="life-g-m" data-testid="act-goal-m" type="number" inputMode="numeric" min={0} max={59} value={gM} onChange={ev => setGM(ev.target.value)} placeholder="0" className="h-10" /></div>
              </div>
            )}
          </div>
          <Button type="submit" disabled={!valid || saving} data-testid="act-save" className="h-11 w-full text-white" style={fillGradient}>{saving ? 'Saving…' : edit ? 'Save changes' : 'Add activity'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
