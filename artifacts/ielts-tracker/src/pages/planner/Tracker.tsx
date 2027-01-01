/* planner-v1 */
import React, { useMemo, useState } from 'react';
import { CalendarDays, CalendarCheck, Pencil, Plus } from 'lucide-react';
import {
  C, H, Card, Ring, Box, LineChart, NavBar, useSaved, pctColor, pct, usePg, useRange, weekDays, addDays, addMonths, monthDays, monthStart, monthEnd, monthLabel, weekLabel, todayStr,
  WD_SHORT, dnum, wd, habitCounts, type Boot, type Habit,
} from './shared';
import { HabitDialog } from './dialogs';

export function Tracker({ boot, date, setDate }: { boot: Boot; date: string; setDate: (d: string) => void }) {
  const pg = usePg(); const today = todayStr();
  const [mode, setMode] = useSaved<'week' | 'month'>('pg-mode-tracker', 'month', ['week', 'month']);
  const days = mode === 'week' ? weekDays(date) : monthDays(date);
  const { data, isError } = useRange(days[0], days[days.length - 1]);
  const checks = data?.checks ?? [];
  const habits = boot.habits.filter(h => !h.archived);
  const [dlg, setDlg] = useState<{ habit?: Habit } | null>(null);
  const ticked = (h: Habit, d: string) => checks.some(k => k.habitId === h.id && k.date === d);

  const perDay = useMemo(() => days.map(d => {
    const hs = habits.filter(h => habitCounts(h, d, ticked(h, d)));
    return { total: hs.length, done: hs.filter(h => ticked(h, d)).length };
  }), [days.join(','), habits, checks]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = perDay.reduce((a, s) => a + s.total, 0); const done = perDay.reduce((a, s) => a + s.done, 0);
  const rowStats = (h: Habit) => { let t = 0, dn = 0; days.forEach(d => { const tk = ticked(h, d); if (habitCounts(h, d, tk)) { t++; if (tk) dn++; } }); return { t, dn, p: pct(dn, t) }; };
  const N = days.length; const month = mode === 'month';
  const hi = days.indexOf(today);
  // week bands over the month: 1–7, 8–14, ...
  const bands = month ? Array.from({ length: Math.ceil(N / 7) }, (_, i) => ({ from: i * 7 + 1, to: Math.min(N, i * 7 + 7) })) : [];
  const cols = `min(${month ? 200 : 240}px, 48vw) repeat(${N}, minmax(${month ? 19 : 40}px, 1fr)) ${month ? 96 : 120}px`;
  if (isError) return <Card className="p-6 text-sm" style={{ color: C.muted }}>Could not load. Check your connection and refresh.</Card>;

  return (
    <div className="space-y-4" data-testid="pg-tracker">
      <NavBar testid="trk-nav" label={month ? monthLabel(date) : weekLabel(date)} date={date} onPick={setDate}
        onPrev={() => setDate(month ? addMonths(date, -1) : addDays(date, -7))} onNext={() => setDate(month ? addMonths(date, 1) : addDays(date, 7))}
        mode={mode} onMode={setMode} modes={[{ id: 'week', label: 'Week', icon: <CalendarCheck className="h-4 w-4" /> }, { id: 'month', label: 'Month', icon: <CalendarDays className="h-4 w-4" /> }]}
        thisLabel={month ? 'This month' : 'This week'} onThis={() => setDate(today)} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.7fr_1fr]">
        <Card className="min-w-0 p-4 sm:p-5">
          <div className="flex items-center justify-between"><H className="text-[22px]">Productivity progress</H><span className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: C.muted }}><i className="block h-[3px] w-5 rounded" style={{ background: C.green }} />Done</span></div>
          <div className="mt-2"><LineChart gid={`trk-${mode}`} labels={days.map(d => (month ? String(dnum(d)) : WD_SHORT[wd(d)]))} done={perDay.map(s => s.done)} highlight={hi >= 0 ? hi : undefined} height={month ? 170 : 180} /></div>
        </Card>
        <Card className="p-4 sm:p-5" data-testid="progress-card">
          <H className="text-[22px]">{month ? 'Monthly' : 'Weekly'} progress</H>
          <div className="mt-3 flex items-center gap-4">
            <Ring value={pct(done, total)} size={112} stroke={11} color={C.amber}><span className="text-[28px] font-semibold" style={{ color: C.ink }} data-testid="progress-pct">{pct(done, total)}%</span></Ring>
            <dl className="min-w-0 flex-1 space-y-1.5 text-[15px]">
              {[['Total', total, C.ink], ['Done', done, C.tanDark], ['Left', total - done, C.ink]].map(([k, v, c]) => (
                <div key={k as string} className="flex items-center justify-between gap-3"><dt className="font-semibold" style={{ color: C.muted }}>{k}</dt><dd className="text-lg font-bold tabular-nums" style={{ color: c as string }} data-testid={`progress-${(k as string).toLowerCase()}`}>{v}</dd></div>
              ))}
            </dl>
          </div>
        </Card>
      </div>

      <Card className="p-3 sm:p-4" data-testid="habit-grid">
        {habits.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-lg font-semibold" style={{ fontFamily: "'Quicksand', system-ui, sans-serif", color: C.ink }}>Build your habit grid</p>
            <p className="mx-auto mt-1 max-w-sm text-sm" style={{ color: C.muted }}>Add habits like “Read 20 minutes” or “Evening walk”, then tick them off each day. Pick the weekdays they apply to.</p>
            <button type="button" onClick={() => setDlg({})} data-testid="habit-add-empty" className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-bold text-white" style={{ background: C.tanDark }}><Plus className="h-4 w-4" /> Add your first habit</button>
          </div>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div style={{ minWidth: month ? 112 + 96 + N * 21 : 0 }}>
              {month && (
                <div className="mb-1 grid items-center gap-x-[1px]" style={{ gridTemplateColumns: cols }}>
                  <span />
                  {bands.map(b => {
                    const cur = hi + 1 >= b.from && hi + 1 <= b.to;
                    return <span key={b.from} className="rounded-md py-0.5 text-center text-[11px] font-bold" style={{ gridColumn: `${b.from + 1} / ${b.to + 2}`, background: cur ? C.creamDeep : C.cream, color: C.muted }}>{b.from}–{b.to}</span>;
                  })}
                  <span />
                </div>
              )}
              <div className="grid items-end gap-x-[1px]" style={{ gridTemplateColumns: cols }}>
                <H className="sticky left-0 z-10 self-center bg-white pb-1 text-lg">My habits</H>
                {days.map(d => (
                  <div key={d} className="flex flex-col items-center rounded-t-lg pb-0.5 pt-1 text-center" style={{ background: d === today ? C.cream : 'transparent' }}>
                    <span className={`${month ? 'text-[11px]' : 'text-sm'} font-bold leading-none`} style={{ color: C.ink }}>{dnum(d)}</span>
                    <span className={`${month ? 'text-[8.5px]' : 'text-[11px]'} mt-0.5 leading-none`} style={{ color: C.muted }}>{WD_SHORT[wd(d)]}</span>
                  </div>
                ))}
                <span className="pb-1 text-right text-xs font-bold" style={{ color: C.muted }}>{month ? 'This month' : 'This week'}</span>
              </div>
              <div className="grid items-center gap-x-[1px] py-1" style={{ gridTemplateColumns: cols }}>
                <span className="sticky left-0 z-10 self-stretch bg-white" />
                {days.map((d, i) => {
                  const s = perDay[i]; const p = pct(s.done, s.total);
                  return (
                    <div key={d} className="flex justify-center rounded-b-lg pb-1" style={{ background: d === today ? C.cream : 'transparent' }}>
                      <span className="flex h-[17px] min-w-[19px] items-center justify-center rounded-full border text-[8.5px] font-bold tabular-nums leading-none" style={{ borderColor: s.total ? pctColor(p) : C.line, color: s.total ? C.muted : C.faint }} data-testid={`daysum-${d}`}>{s.done}/{s.total}</span>
                    </div>
                  );
                })}
                <span />
              </div>

              {habits.map(h => {
                const st = rowStats(h);
                return (
                  <div key={h.id} className="grid items-center gap-x-[1px] border-t py-[5px]" style={{ gridTemplateColumns: cols, borderColor: C.line }} data-testid={`habit-${h.id}`}>
                    <div className="sticky left-0 z-10 flex min-w-0 items-center gap-1 self-stretch bg-white pr-1">
                      <span className="min-w-0 flex-1 break-words text-sm font-bold leading-snug" style={{ color: C.ink }} title={h.name}>{h.name}</span>
                      <button type="button" aria-label={`Edit ${h.name}`} data-testid={`habit-edit-${h.id}`} onClick={() => setDlg({ habit: h })} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ color: C.muted }}><Pencil className="h-3.5 w-3.5" /></button>
                    </div>
                    {days.map(d => {
                      const tk = ticked(h, d); const sched = h.days.includes(String(wd(d))); const future = d > today;
                      return (
                        <div key={d} className="flex h-full items-center justify-center" style={{ background: d === today ? C.cream : 'transparent' }}>
                          {!sched ? <span className="text-xs" style={{ color: C.faint }} aria-label="Not scheduled">–</span>
                            : future ? <span className="block rounded-[5px] border opacity-60" style={{ width: month ? 17 : 24, height: month ? 17 : 24, borderColor: '#DDD5C3' }} aria-label="Future day" />
                            : <Box done={tk} onChange={v => pg.tick(h.id, d, v)} label={`${h.name}, ${d}: ${tk ? 'done' : 'not done'}`} size={month ? 17 : 24} />}
                        </div>
                      );
                    })}
                    <div className="pl-1.5 text-right" data-testid={`habit-stat-${h.id}`}>
                      <p className="whitespace-nowrap text-[12px] font-semibold" style={{ color: C.ink }}>{st.dn} of {st.t} <span className="ml-1 font-bold">{st.p}%</span></p>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full" style={{ background: C.track }}><i className="block h-full rounded-full" style={{ width: `${st.p}%`, background: C.amber }} /></span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-start border-t pt-3" style={{ borderColor: C.line }}>
              <button type="button" onClick={() => setDlg({})} data-testid="habit-add" className="sticky left-0 flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-bold" style={{ background: C.cream, color: C.tanDark }}><Plus className="h-4 w-4" /> Add habit</button>
            </div>
          </div>
        )}
      </Card>
      {dlg && <HabitDialog habit={dlg.habit} onClose={() => setDlg(null)} onSave={v => (dlg.habit ? pg.editHabit(dlg.habit.id, v) : pg.addHabit(v))} onDelete={dlg.habit ? () => pg.removeHabit(dlg.habit!.id) : undefined} />}
    </div>
  );
}
