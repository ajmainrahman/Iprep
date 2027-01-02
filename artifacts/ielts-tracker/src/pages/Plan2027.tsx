import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Pencil, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { VisionStep } from './Plan2027Vision';
import { MonthlyStep, TidyStep, MoneyStep, GrowthStep, EMPTY_EXTRA, type Extra, type SetExtra } from './Plan2027More';
import { GoalsStep, TagsStep, uid, type Goal, type Vision, type Shared, type SetShared } from './Plan2027Parts';

/* ─── The 2027 Reset: 12 steps to plan the year ────────────────────────────
   One JSON document per user, saved a moment after every change.          */

const RED = '#E0382D';
const PINK = '#F8C9C6';
const INK = '#1B1814';
const MUTED = '#6B655A';
const LINE = '#ECE6D9';

interface Plan {
  done: Record<string, boolean>;          // "<step>.<item>" → ticked
  notes: Record<string, string>;          // "<step>.<item>" → note
  text: Record<string, string>;           // free text fields (months, priorities, letter)
  goals: Goal[];                          // steps 1–2: goals, each with an optional category tag
  vision: Vision;                         // step 3: places, lifestyle, habits
  customCats: string[];                   // categories the user created
  extra: Extra;                           // steps 4–7
}
const EMPTY: Plan = { done: {}, notes: {}, text: {}, goals: [], vision: { places: [], lifestyle: [], habits: [] }, customCats: [], extra: EMPTY_EXTRA };

type Kind = 'goals' | 'tags' | 'vision' | 'monthly' | 'tidy' | 'money' | 'growth' | 'list' | 'letter';
interface Step {
  n: number; title: string; hl?: string; kind: Kind; items?: string[]; desc?: string; wide?: boolean;
  hint?: string;
}

const STEPS: Step[] = [
  { n: 1, title: 'Decide What You Want From 2027', hl: 'What You Want', kind: 'goals', wide: true },
  { n: 2, title: 'Sort Goals Into Categories', kind: 'tags', wide: true },
  { n: 3, title: 'Build Your 2027 Vision Board', hl: 'Vision Board', kind: 'vision', wide: true },
  { n: 4, title: 'Set Monthly Goals', kind: 'monthly', wide: true },
  { n: 5, title: 'Organise Your Life', hl: 'Organise', kind: 'tidy', wide: true },
  { n: 6, title: 'Plan Your Money', kind: 'money', wide: true },
  { n: 7, title: 'Make A Personal Growth List', hl: 'Growth', kind: 'growth', wide: true },
  { n: 8, title: 'Build Your Ideal Routine', kind: 'list', hint: 'Describe how it should look.',
    items: ['Fix your sleep schedule', 'Morning and evening routines', 'Time to move every day', 'A realistic weekly plan'] },
  { n: 9, title: 'Plan Your First 90 Days', hl: 'First 90 Days', kind: 'list',
    items: ['Pick 3 main priorities', 'Break them into monthly goals', 'Decide your first steps', 'Track progress weekly'] },
  { n: 10, title: 'List The Experiences You Want', kind: 'list', hint: 'Write them down.',
    items: ['Places to explore', 'New things to try', 'People to see more', 'Things just for you'] },
  { n: 11, title: 'Write To Your Future Self', hl: 'Future Self', kind: 'letter', wide: true,
    desc: 'Where you are now, what you’re working toward and who you hope to be by December 2027.' },
  { n: 12, title: 'Give Yourself A Fresh Start', kind: 'list', wide: true,
    items: ['Forgive what didn’t happen', 'Stop waiting for perfect timing', 'Choose where your energy goes', 'Show up for the life you want'] },
];

const PRIORITIES = ['p1', 'p2', 'p3'];

/** 0–1 progress of a single step. */
function stepProgress(s: Step, p: Plan): number {
  if (s.kind === 'goals') {
    const secs = ['personal', 'money', 'career', 'day'] as const;
    return secs.filter(k => p.goals.some(g => g.section === k && g.text.trim())).length / secs.length;
  }
  if (s.kind === 'tags') {
    const real = p.goals.filter(g => g.section !== 'day' && g.text.trim());
    return real.length ? real.filter(g => g.cat).length / real.length : 0;
  }
  if (s.kind === 'vision') {
    const parts = [p.goals.some(g => g.section !== 'day' && g.text.trim()), p.vision.places.length > 0, p.vision.lifestyle.length > 0, p.vision.habits.length > 0];
    return parts.filter(Boolean).length / parts.length;
  }
  if (s.kind === 'monthly') {
    const l = p.extra.monthly.filter(m => m.month < Math.max(3, p.extra.monthsShown || 3));
    return l.length ? l.filter(m => m.done).length / l.length : 0;
  }
  if (s.kind === 'tidy') return p.extra.tidy.length ? p.extra.tidy.filter(t => t.done).length / p.extra.tidy.length : 0;
  if (s.kind === 'money') {
    const m = p.extra.money;
    return [m.saving > 0, m.subs.length > 0, m.income > 0 && m.budget.length > 0, m.targets.length > 0].filter(Boolean).length / 4;
  }
  if (s.kind === 'growth') {
    const g = p.extra.growth;
    return [g.skills.length, g.books.length, g.improve.length, g.bounds.length].filter(n => n > 0).length / 4;
  }
  if (s.kind === 'letter') return (p.text.letter || '').trim().length > 20 ? 1 : 0;
  const items = s.items || [];
  const ticked = items.filter((_, i) => p.done[`${s.n}.${i}`]).length;
  if (s.n === 9) {
    const pri = PRIORITIES.filter(k => (p.text[k] || '').trim()).length;
    return (ticked + pri / PRIORITIES.length) / (items.length + 1);
  }
  return ticked / items.length;
}

/* ─── Small pieces ─────────────────────────────────────────────────────── */
function Title({ s }: { s: Step }) {
  const i = s.hl ? s.title.indexOf(s.hl) : -1;
  return (
    <h3 className="p27-title">
      {i < 0 ? s.title : (<>{s.title.slice(0, i)}<span className="p27-hl">{s.hl}</span>{s.title.slice(i + (s.hl as string).length)}</>)}
    </h3>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <span className={`p27-tick ${on ? 'on' : ''}`} aria-hidden="true">
      {on && <Check className="h-3 w-3" strokeWidth={3.5} />}
    </span>
  );
}

function Area({ value, onChange, placeholder, rows = 3, label }: { value: string; onChange: (v: string) => void; placeholder: string; rows?: number; label: string }) {
  return (
    <textarea
      aria-label={label}
      value={value}
      rows={rows}
      placeholder={placeholder}
      onChange={e => onChange(e.target.value)}
      className="p27-area"
    />
  );
}

function ListStep({ s, p, setDone, setNote, setText }: {
  s: Step; p: Plan; setDone: (k: string, v: boolean) => void; setNote: (k: string, v: string) => void; setText: (k: string, v: string) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ul className="p27-list">
      {(s.items || []).map((label, i) => {
        const key = `${s.n}.${i}`;
        const on = !!p.done[key];
        const hasNote = !!(p.notes[key] || '').trim();
        const isOpen = open === i;
        return (
          <li key={key}>
            <div className="p27-row">
              <button type="button" className={`p27-item ${on ? 'done' : ''}`} onClick={() => setDone(key, !on)} aria-pressed={on} data-testid={`p27-item-${key}`}>
                <Tick on={on} />
                <span className="p27-label">{label}</span>
              </button>
              <button type="button" className={`p27-pen ${hasNote || isOpen ? 'has' : ''}`} onClick={() => setOpen(isOpen ? null : i)}
                aria-label={`Notes for ${label}`} aria-expanded={isOpen} title="Write notes">
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
            {s.n === 9 && i === 0 && (
              <div className="p27-prio">
                {PRIORITIES.map((k, n) => (
                  <input key={k} value={p.text[k] || ''} onChange={e => setText(k, e.target.value)} placeholder={`Priority ${n + 1}`} aria-label={`Priority ${n + 1}`} className="p27-input" maxLength={120} />
                ))}
              </div>
            )}
            {isOpen && (
              <div className="p27-note">
                <Area label={`Notes for ${label}`} value={p.notes[key] || ''} onChange={v => setNote(key, v)} placeholder={s.hint || 'Write here…'} rows={3} />
              </div>
            )}
            {!isOpen && hasNote && <p className="p27-peek" onClick={() => setOpen(i)}>{(p.notes[key] || '').trim()}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/* ─── Page ─────────────────────────────────────────────────────────────── */
export function Plan2027Tab() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['plan27'], queryFn: () => api.getPlan27(), staleTime: Infinity });
  const [plan, setPlanState] = useState<Plan>(EMPTY);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const hydrated = useRef(false);
  const dirty = useRef(false);
  const latest = useRef<Plan>(EMPTY);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (hydrated.current || !data || data.error) return;
    const d = (data.data || {}) as Partial<Plan>;
    const old = d as any;
    let goals: Goal[] = Array.isArray(d.goals) ? d.goals : [];
    if (!Array.isArray(d.goals)) {
      // Carry over anything typed into the first version of steps 1–2.
      const secs = ['personal', 'money', 'career', 'day'] as const;
      secs.forEach((k, i) => { const n = (old.notes?.[`1.${i}`] || '').trim(); if (n) goals.push({ id: uid(), section: k, text: n }); });
      Object.entries((old.catGoals || {}) as Record<string, string>).forEach(([c, t]) => { if ((t || '').trim()) goals.push({ id: uid(), section: c === 'Money' ? 'money' : c === 'Career' ? 'career' : 'personal', text: t.trim(), cat: c }); });
    }
    const ex0 = ((d as any).extra || {}) as Partial<Extra>;
    const extra: Extra = {
      monthly: ex0.monthly || [], monthsShown: ex0.monthsShown || 3, tidy: ex0.tidy || [],
      money: { ...EMPTY_EXTRA.money, ...(ex0.money || {}) }, growth: { ...EMPTY_EXTRA.growth, ...(ex0.growth || {}) },
    };
    if (!(d as any).extra) {
      // Carry over what was typed into the first version of steps 4–7.
      const lines = (t?: string) => (t || '').split('\n').map(x => x.trim()).filter(Boolean);
      ['m1', 'm2', 'm3'].forEach((k, i) => lines(old.text?.[k]).forEach(t => extra.monthly.push({ id: uid(), month: i, text: t })));
      (['room', 'phone', 'laptop', 'notes'] as const).forEach((a, i) => lines(old.notes?.[`5.${i}`]).forEach(t => extra.tidy.push({ id: uid(), area: a, text: t })));
      lines(old.notes?.['6.3']).forEach(t => extra.money.targets.push({ id: uid(), name: t, target: 0, saved: 0 }));
      lines(old.notes?.['7.0']).forEach(t => extra.growth.skills.push({ id: uid(), text: t, pct: 0 }));
      lines(old.notes?.['7.1']).forEach(t => extra.growth.books.push({ id: uid(), text: t, status: 'to' }));
      lines(old.notes?.['7.2']).forEach(t => extra.growth.improve.push({ id: uid(), text: t }));
      lines(old.notes?.['7.3']).forEach(t => extra.growth.bounds.push({ id: uid(), text: t }));
    }
    const next: Plan = { ...EMPTY, done: d.done || {}, notes: d.notes || {}, text: d.text || {}, goals,
      vision: { places: d.vision?.places || [], lifestyle: d.vision?.lifestyle || [], habits: d.vision?.habits || [], word: d.vision?.word || '' }, customCats: d.customCats || [], extra };
    hydrated.current = true; latest.current = next; setPlanState(next);
  }, [data]);

  const flush = useCallback(async () => {
    if (!dirty.current) return;
    dirty.current = false;
    setState('saving');
    try {
      const r = await api.savePlan27(latest.current as unknown as Record<string, unknown>);
      if (r?.error) throw new Error(r.error);
      setState('saved');
    } catch { dirty.current = true; setState('error'); }
  }, []);

  const setPlan = useCallback((f: (p: Plan) => Plan) => {
    if (!hydrated.current) return;
    const next = f(latest.current);
    latest.current = next; dirty.current = true; setPlanState(next); setState('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 700);
  }, [flush]);

  useEffect(() => () => { window.clearTimeout(timer.current); if (dirty.current) void api.savePlan27(latest.current as unknown as Record<string, unknown>); }, []);

  const shared: Shared = { goals: plan.goals, vision: plan.vision, customCats: plan.customCats };
  const setShared: SetShared = f => setPlan(p => ({ ...p, ...f({ goals: p.goals, vision: p.vision, customCats: p.customCats }) }));
  const setExtra: SetExtra = f => setPlan(p => ({ ...p, extra: f(p.extra) }));
  const setDone = (k: string, v: boolean) => setPlan(p => ({ ...p, done: { ...p.done, [k]: v } }));
  const setNote = (k: string, v: string) => setPlan(p => ({ ...p, notes: { ...p.notes, [k]: v } }));
  const setText = (k: string, v: string) => setPlan(p => ({ ...p, text: { ...p.text, [k]: v } }));

  const progress = useMemo(() => STEPS.map(s => stepProgress(s, plan)), [plan]);
  const complete = progress.filter(x => x >= 0.999).length;
  const overall = Math.round((progress.reduce((a, b) => a + b, 0) / STEPS.length) * 100);

  if (isLoading) return <div className="p27-skel" aria-busy="true"><div /><div /><div /></div>;
  if (isError || data?.error) return <div className="p27-card" role="alert">Could not load your 2027 plan. Check your connection and try again.</div>;

  return (
    <div className="p27">
      <section className="p27-hero">
        <div className="p27-hero-text">
          <span className="p27-eyebrow"><Sparkles className="h-3.5 w-3.5" /> 12 steps</span>
          <h2 className="p27-h2">Your <em>2027</em> reset</h2>
          <p>Tick each step off, write your answers and come back whenever you like. Everything saves by itself.</p>
        </div>
        <div className="p27-hero-meter" aria-label={`${overall}% complete`}>
          <div className="p27-ring" style={{ ['--p' as any]: overall }}>
            <span>{overall}<small>%</small></span>
          </div>
          <div className="p27-meter-copy">
            <b>{complete} of {STEPS.length}</b>
            <span>steps complete</span>
            <em className={`p27-save ${state}`} aria-live="polite">{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : state === 'error' ? 'Not saved — will retry' : ' '}</em>
          </div>
        </div>
      </section>

      <div className="p27-grid">
        {STEPS.map((s, idx) => {
          const pr = progress[idx];
          const finished = pr >= 0.999;
          return (
            <article key={s.n} className={`p27-card ${s.wide ? 'wide' : ''} ${finished ? 'finished' : ''}`} style={{ animationDelay: `${Math.min(idx, 8) * 60}ms` }} data-testid={`p27-step-${s.n}`}>
              <header className="p27-head">
                <span className="p27-num">{String(s.n).padStart(2, '0')}</span>
                <Title s={s} />
                {finished && <span className="p27-done"><Check className="h-3 w-3" strokeWidth={3.5} /> Done</span>}
              </header>
              <div className="p27-bar" aria-hidden="true"><i style={{ width: `${Math.round(pr * 100)}%` }} /></div>

              {s.kind === 'list' && <ListStep s={s} p={plan} setDone={setDone} setNote={setNote} setText={setText} />}
              {s.kind === 'goals' && <GoalsStep sh={shared} set={setShared} />}
              {s.kind === 'tags' && <TagsStep sh={shared} set={setShared} />}
              {s.kind === 'vision' && <VisionStep sh={shared} set={setShared} />}
              {s.kind === 'monthly' && <MonthlyStep ex={plan.extra} set={setExtra} goals={plan.goals} />}
              {s.kind === 'tidy' && <TidyStep ex={plan.extra} set={setExtra} />}
              {s.kind === 'money' && <MoneyStep ex={plan.extra} set={setExtra} />}
              {s.kind === 'growth' && <GrowthStep ex={plan.extra} set={setExtra} />}
              {s.kind === 'letter' && (
                <>
                  {s.desc && <p className="p27-desc">{s.desc}</p>}
                  <Area label="Letter to my future self" value={plan.text.letter || ''} onChange={v => setText('letter', v)} placeholder="Dear December 2027 me…" rows={8} />
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
