/* planner-v1 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Target, Pencil, ChevronLeft, ChevronRight, ChevronDown, ArrowRight, Briefcase, CalendarCheck, SlidersHorizontal, Minus, Plus, Check as CheckIcon } from 'lucide-react';
import {
  C, H, Card, Ring, PlusBtn, Box, pctColor, pulse, planStats, pct, usePg, useRange, weekDays, addDays, weekStart, todayStr, parse, WD_SHORT, WD_LONG, MONTHS, dnum, wd,
  weekLabel, timeLabel, habitCounts, type Boot, type Task,
} from './shared';
import { TaskDialog, GoalsDialog } from './dialogs';

const MOODS = [{ v: 1, e: '😞', l: 'Bad' }, { v: 2, e: '🙁', l: 'Sad' }, { v: 3, e: '😐', l: 'Okay' }, { v: 4, e: '🙂', l: 'Good' }, { v: 5, e: '😄', l: 'Great' }];
const ENERGY = [{ v: 1, l: 'Empty' }, { v: 2, l: 'Low' }, { v: 3, l: 'Okay' }, { v: 4, l: 'High' }, { v: 5, l: 'Peak' }];

function longDate(s: string) { const d = parse(s); return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; }

function TaskCard({ kind, title, icon, date, tasks, pg }: { kind: 'planner' | 'work'; title: string; icon: React.ReactNode; date: string; tasks: Task[]; pg: ReturnType<typeof usePg> }) {
  const [dlg, setDlg] = useState<{ task?: Task } | null>(null);
  const list = tasks.filter(t => t.kind === kind && t.date === date);
  const done = list.filter(t => t.done).length;
  return (
    <Card className="flex min-w-0 flex-col p-4 sm:p-5" data-testid={`card-${kind}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: C.cream, color: C.tanDark }}>{icon}</span>
        <H className="text-xl">{title}</H>
        <span className="ml-auto text-sm font-semibold" style={{ color: C.muted }} data-testid={`${kind}-count`}>{done}/{list.length}</span>
        <PlusBtn onClick={() => setDlg({})} label={`Add ${title} task`} testid={`${kind}-add`} />
      </div>
      <ul className="mt-3 flex-1" data-testid={`${kind}-list`}>
        {list.length === 0 && <li className="py-6 text-center text-sm" style={{ color: C.faint }}>Nothing here yet. Tap + to add.</li>}
        {list.map(t => (
          <li key={t.id} className="flex min-h-[46px] items-center gap-3 border-b py-1.5 last:border-b-0" style={{ borderColor: C.line }} data-testid={`task-${t.id}`}>
            <Box done={t.done} onChange={v => pg.editTask(t.id, { done: v })} label={`${t.done ? 'Mark not done' : 'Mark done'}: ${t.title}`} size={24} />
            <button type="button" onClick={() => setDlg({ task: t })} className="flex min-w-0 flex-1 items-baseline gap-2 text-left" aria-label={`Edit ${t.title}`}>
              {t.time && <span className="shrink-0 text-[13px] tabular-nums" style={{ color: C.muted }}>{timeLabel(t.time)}</span>}
              <span className={`min-w-0 break-words text-[15px] ${t.done ? 'line-through' : ''}`} style={{ color: t.done ? C.muted : C.ink }}>{t.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {dlg && <TaskDialog kind={kind} date={date} task={dlg.task} onClose={() => setDlg(null)}
        onSave={v => (dlg.task ? pg.editTask(dlg.task.id, v) : pg.addTask(v))} onDelete={dlg.task ? () => pg.removeTask(dlg.task!.id) : undefined} />}
    </Card>
  );
}

export function Today({ boot, date, setDate, go }: { boot: Boot; date: string; setDate: (d: string) => void; go: (v: 'planner') => void }) {
  const pg = usePg();
  const week = weekDays(date); const today = todayStr();
  const { data, isLoading, isError } = useRange(week[0], week[6]);
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  const [goals, setGoals] = useState(false);
  const [editFocus, setEditFocus] = useState(false); const [focusText, setFocusText] = useState('');
  const dateInput = useRef<HTMLInputElement>(null);

  const ctx = useMemo(() => ({ tasks: data?.tasks ?? [], days: data?.days ?? [], checks: data?.checks ?? [], habits: boot.habits, prefs: boot.prefs }), [data, boot]);
  const day = ctx.days.find(d => d.date === date); const water = day?.water ?? 0; const goal = boot.prefs.waterGoal;
  const p = pulse(date, ctx);
  const habitsToday = boot.habits.filter(h => habitCounts(h, date, ctx.checks.some(k => k.habitId === h.id && k.date === date)));
  const wdate = parse(date);
  const timeText = date === today ? ` · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : '';

  if (isError) return <Card className="p-6 text-sm" style={{ color: C.muted }}>Could not load your day. Check your connection and refresh.</Card>;

  return (
    <div className="space-y-4" data-testid="pg-today">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.75fr_1fr]">
        {/* Hero: date, focus and the Day Pulse */}
        <Card className="relative overflow-hidden p-5 sm:p-6" style={{ background: `linear-gradient(120deg, #fff 0%, ${C.cream} 100%)`, borderColor: C.line }}>
          <svg className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[62%] sm:block" viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden>
            <path d="M0 90 L40 90 L55 40 L70 130 L85 70 L100 90 L190 90 M250 90 L290 90 L300 60 L312 110 L322 90 L400 90" fill="none" stroke={C.tan} strokeWidth="2.4" strokeLinejoin="round" opacity=".7" />
          </svg>
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-semibold sm:text-base" style={{ color: C.muted }}><CalendarDays className="h-4 w-4" /><span data-testid="today-date">{longDate(date)}{timeText}</span></p>
              <h2 className="mt-1 text-[40px] font-medium leading-none sm:text-[52px]" style={{ fontFamily: "'Quicksand', system-ui, sans-serif", color: C.ink }} data-testid="today-weekday">{WD_LONG[wdate.getDay()]}</h2>
              <div className="mt-3 flex items-start gap-2">
                <Target className="mt-0.5 h-4 w-4 shrink-0" style={{ color: C.tanDark }} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold" style={{ color: C.muted }}>Focus of the day</p>
                  {editFocus ? (
                    <input autoFocus value={focusText} maxLength={200} onChange={e => setFocusText(e.target.value)} data-testid="focus-input"
                      onBlur={() => { setEditFocus(false); if (focusText.trim() !== (day?.focus ?? '')) pg.setDay(date, { focus: focusText.trim() || null }); }}
                      onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setFocusText(day?.focus ?? ''); setEditFocus(false); } }}
                      className="mt-0.5 h-10 w-full rounded-lg border bg-white px-2.5 text-[17px] font-semibold outline-none" style={{ borderColor: C.tan, color: C.ink }} />
                  ) : (
                    <button type="button" onClick={() => { setFocusText(day?.focus ?? ''); setEditFocus(true); }} className="group flex min-h-[40px] max-w-full items-center gap-2 text-left" data-testid="focus-edit" aria-label="Edit focus of the day">
                      <span className="break-words text-[17px] font-bold leading-snug sm:text-lg" style={{ color: day?.focus ? C.ink : C.faint }}>{day?.focus || 'What matters most today?'}</span>
                      <Pencil className="h-3.5 w-3.5 shrink-0" style={{ color: C.muted }} />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="relative mx-auto shrink-0 sm:mx-0 sm:mr-4" data-testid="day-pulse">
              <Ring value={p.pct} size={148} stroke={12} color={C.tanDark} track="#E9E1D0">
                <div><p className="text-[11px] font-semibold" style={{ color: C.muted }}>Day Pulse</p><p className="text-[34px] font-semibold leading-none" style={{ color: C.ink }} data-testid="pulse-pct">{p.pct}%</p><p className="mt-0.5 text-[11px] font-semibold" style={{ color: C.tanDark }} data-testid="pulse-count">{p.done} of {p.total}</p></div>
              </Ring>
            </div>
          </div>
        </Card>

        {/* Daily progress for the week */}
        <Card className="p-4 sm:p-5" data-testid="daily-progress">
          <div className="flex items-center justify-between"><H className="text-[22px]">Daily progress</H>
            <button type="button" onClick={() => go('planner')} aria-label="Open the Planner" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#F4EFE4]" style={{ color: C.muted }}><ArrowRight className="h-5 w-5" /></button></div>
          <div className="mt-3 flex items-end justify-between gap-1.5">
            {week.map(d => {
              const s = pulse(d, ctx); const sel = d === date;
              return (
                <button key={d} type="button" onClick={() => setDate(d)} aria-label={`${WD_LONG[wd(d)]}: ${s.pct}%`} data-testid={`bar-${d}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl py-1" style={{ background: sel ? C.cream : 'transparent' }}>
                  <span className="text-[11px] font-semibold tabular-nums" style={{ color: C.muted }}>{s.pct}%</span>
                  <span className="relative h-[84px] w-[22px] overflow-hidden rounded-full" style={{ background: C.track }}>
                    <span className="absolute inset-x-0 bottom-0 rounded-full transition-[height]" style={{ height: `${Math.max(s.pct, s.pct > 0 ? 8 : 0)}%`, background: pctColor(s.pct) }} />
                  </span>
                  <span className="text-[12px] font-semibold" style={{ color: sel ? C.ink : C.muted }}>{WD_SHORT[wd(d)]}</span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Week strip */}
      <Card className="flex flex-wrap items-center gap-x-2 gap-y-1 p-2.5 sm:flex-nowrap sm:gap-3 sm:p-3" data-testid="week-strip">
        <label className="relative flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-2.5 text-sm font-bold sm:px-3" style={{ color: C.ink }}>
          <CalendarDays className="h-[18px] w-[18px]" style={{ color: C.tanDark }} /><span data-testid="week-label">{weekLabel(date).replace(/, \d{4}$/, '')}</span><ChevronDown className="h-4 w-4" style={{ color: C.muted }} />
          <input ref={dateInput} type="date" value={date} aria-label="Pick a date" data-testid="date-pick" onClick={e => (e.currentTarget as HTMLInputElement).showPicker?.()} onChange={e => e.target.value && setDate(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        <span className="flex-1 sm:hidden" /><button type="button" aria-label="Previous week" data-testid="week-prev" onClick={() => setDate(addDays(date, -7))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[#F4EFE4]" style={{ color: C.muted }}><ChevronLeft className="h-5 w-5" /></button>
        <div className="order-last flex min-w-0 basis-full gap-1 overflow-x-auto sm:order-none sm:basis-0 sm:flex-1 sm:gap-1.5" role="tablist" aria-label="Days of the week">
          {week.map(d => {
            const sel = d === date; const isToday = d === today;
            return (
              <button key={d} type="button" role="tab" aria-selected={sel} onClick={() => setDate(d)} data-testid={`day-${d}`}
                className="flex min-h-[44px] min-w-[58px] flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-sm transition-colors"
                style={sel ? { background: C.tan, color: C.ink, fontWeight: 700 } : { color: C.muted, fontWeight: 600, boxShadow: isToday ? `inset 0 0 0 1.5px ${C.tan}` : undefined }}>
                <span>{WD_SHORT[wd(d)]}</span><span className="text-base font-bold" style={{ color: C.ink }}>{dnum(d)}</span>
              </button>
            );
          })}
        </div>
        <button type="button" aria-label="Next week" data-testid="week-next" onClick={() => setDate(addDays(date, 7))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[#F4EFE4]" style={{ color: C.muted }}><ChevronRight className="h-5 w-5" /></button>
      </Card>

      {/* Planner, Work, Trackers */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <TaskCard kind="planner" title="Planner" icon={<CalendarCheck className="h-[18px] w-[18px]" />} date={date} tasks={ctx.tasks} pg={pg} />
        <TaskCard kind="work" title="Work" icon={<Briefcase className="h-[18px] w-[18px]" />} date={date} tasks={ctx.tasks} pg={pg} />
        <Card className="min-w-0 p-4 sm:p-5 md:col-span-2 lg:col-span-1" data-testid="card-trackers">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: C.cream, color: C.tanDark }}><SlidersHorizontal className="h-[18px] w-[18px]" /></span>
            <H className="text-xl">Trackers</H>
            <button type="button" onClick={() => setGoals(true)} data-testid="goals-open" className="ml-auto flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold" style={{ background: C.cream, color: C.tanDark }}><Target className="h-3.5 w-3.5" /> Goals</button>
          </div>

          <div className="mt-3 rounded-2xl p-3" style={{ background: C.cream }} data-testid="water">
            <div className="flex items-center gap-3">
              <svg width="38" height="46" viewBox="0 0 38 46" aria-hidden className="shrink-0"><path d="M5 4h28l-3 36a4 4 0 0 1-4 3.6H12a4 4 0 0 1-4-3.6z" fill="#fff" stroke={C.tan} strokeWidth="2" /><path d={`M${6.2 + (1 - Math.min(1, water / goal)) * 0.5} ${40 - Math.min(1, water / goal) * 32}h${25.6 - (1 - Math.min(1, water / goal)) * 1}l-1.8 22.4a3 3 0 0 1-3 2.6H11.8a3 3 0 0 1-3-2.6z`} fill="#CDBB98" opacity=".85" /></svg>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold" style={{ color: C.ink }}>Water <span className="text-2xl font-bold" data-testid="water-count">{water}</span><span className="text-sm" style={{ color: C.muted }}> / {goal}</span></p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {Array.from({ length: Math.min(goal, 12) }, (_, i) => (
                    <button key={i} type="button" aria-label={`Set water to ${i + 1}`} onClick={() => pg.setDay(date, { water: water === i + 1 ? i : i + 1 })} className="flex h-6 w-5 items-center justify-center">
                      <svg width="12" height="16" viewBox="0 0 12 16" aria-hidden><path d="M6 1C6 1 1.5 7 1.5 10.2A4.5 4.5 0 0 0 10.5 10.2C10.5 7 6 1 6 1z" fill={i < water ? C.tanDark : '#E3DCCB'} /></svg>
                    </button>
                  ))}
                  {goal > 12 && <span className="self-center text-[11px]" style={{ color: C.muted }}>+{goal - 12}</span>}
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                <button type="button" aria-label="One less glass" data-testid="water-minus" disabled={water <= 0} onClick={() => pg.setDay(date, { water: water - 1 })} className="flex h-10 w-10 items-center justify-center rounded-full border bg-white disabled:opacity-40" style={{ borderColor: C.line, color: C.ink }}><Minus className="h-4 w-4" /></button>
                <button type="button" aria-label="One more glass" data-testid="water-plus" onClick={() => pg.setDay(date, { water: water + 1 })} className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ background: C.tanDark }}><Plus className="h-4 w-4" /></button>
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border p-3" style={{ borderColor: C.line, background: '#FCFAF5' }}>
            <p className="text-xs font-bold" style={{ color: C.ink }}>Mood</p>
            <div className="mt-1.5 grid grid-cols-5 gap-1.5" data-testid="mood">
              {MOODS.map(m => (
                <button key={m.v} type="button" aria-pressed={day?.mood === m.v} onClick={() => pg.setDay(date, { mood: day?.mood === m.v ? null : m.v })} data-testid={`mood-${m.v}`}
                  className="flex min-h-[52px] flex-col items-center justify-center rounded-xl border text-[10px] font-semibold" style={day?.mood === m.v ? { background: C.creamDeep, borderColor: C.tanDark, color: C.ink } : { background: '#fff', borderColor: C.line, color: C.muted }}>
                  <span className="text-lg leading-none">{m.e}</span>{m.l}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs font-bold" style={{ color: C.ink }}>Energy</p>
            <div className="mt-1.5 grid grid-cols-5 gap-1.5" data-testid="energy">
              {ENERGY.map(m => (
                <button key={m.v} type="button" aria-pressed={day?.energy === m.v} onClick={() => pg.setDay(date, { energy: day?.energy === m.v ? null : m.v })} data-testid={`energy-${m.v}`}
                  className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl border text-[10px] font-semibold" style={day?.energy === m.v ? { background: C.creamDeep, borderColor: C.tanDark, color: C.ink } : { background: '#fff', borderColor: C.line, color: C.muted }}>
                  <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>{[1, 2, 3, 4, 5].map(b => <i key={b} className="block w-[3px] rounded-sm" style={{ height: 3 + b * 2, background: b <= m.v ? C.tanDark : '#DDD5C3' }} />)}</span>{m.l}
                </button>
              ))}
            </div>
          </div>

          {habitsToday.length > 0 && (
            <div className="mt-3" data-testid="today-habits">
              <p className="text-xs font-bold" style={{ color: C.ink }}>Habits <span style={{ color: C.muted }}>{habitsToday.filter(h => ctx.checks.some(k => k.habitId === h.id && k.date === date)).length}/{habitsToday.length}</span></p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {habitsToday.map(h => {
                  const on = ctx.checks.some(k => k.habitId === h.id && k.date === date);
                  return (
                    <button key={h.id} type="button" aria-pressed={on} onClick={() => pg.tick(h.id, date, !on)} data-testid={`th-${h.id}`} className="flex min-h-[40px] max-w-full items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold"
                      style={on ? { background: '#E4F1EA', borderColor: C.green, color: '#2F7452' } : { background: '#fff', borderColor: C.line, color: C.muted }}>
                      {on && <CheckIcon className="h-3.5 w-3.5 shrink-0" />}<span className="truncate">{h.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      </div>
      {isLoading && <p className="text-center text-xs" style={{ color: C.faint }}>Loading your day…</p>}
      {goals && <GoalsDialog waterGoal={goal} onClose={() => setGoals(false)} onSave={n => pg.setPrefs({ waterGoal: n })} />}
    </div>
  );
}
