/* planner-v1 */
import React, { useMemo, useState } from 'react';
import { CalendarCheck, CalendarDays, Trophy } from 'lucide-react';
import {
  C, H, Card, Ring, Box, PlusBtn, LineChart, NavBar, useSaved, pctColor, planStats, pct, usePg, useRange, weekDays, weekStart, addDays, addMonths, monthDays, monthStart, monthEnd,
  monthLabel, weekLabel, todayStr, parse, WD_SHORT, WD_LONG, MONTHS, dnum, wd, timeLabel, type Boot, type Task,
} from './shared';
import { TaskDialog } from './dialogs';

function Progress({ done, total, label, extra }: { done: number; total: number; label: string; extra: React.ReactNode }) {
  const p = pct(done, total);
  return (
    <Card className="p-4 sm:p-5" data-testid="progress-card">
      <H className="text-[22px]">{label}</H>
      <div className="mt-3 flex items-center gap-4">
        <Ring value={p} size={104} stroke={10} color={C.amber}><span className="text-[26px] font-semibold" style={{ color: C.ink }} data-testid="progress-pct">{p}%</span></Ring>
        <dl className="min-w-0 flex-1 space-y-1.5 text-[15px]">
          {[['Total', total, C.ink], ['Done', done, C.tanDark], ['Left', total - done, C.ink]].map(([k, v, c]) => (
            <div key={k as string} className="flex items-center justify-between gap-3"><dt style={{ color: C.muted }} className="font-semibold">{k}</dt><dd className="text-lg font-bold tabular-nums" style={{ color: c as string }} data-testid={`progress-${(k as string).toLowerCase()}`}>{v}</dd></div>
          ))}
        </dl>
      </div>
      {extra}
    </Card>
  );
}

function DayCard({ date, tasks, kind, today, pg, onAdd, onEdit }: { date: string; tasks: Task[]; kind: 'planner' | 'work'; today: string; pg: ReturnType<typeof usePg>; onAdd: () => void; onEdit: (t: Task) => void }) {
  const list = tasks.filter(t => t.kind === kind && t.date === date); const s = planStats(kind, date, tasks); const isToday = date === today;
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white" style={{ borderColor: isToday ? C.tanDark : C.line, boxShadow: isToday ? `0 0 0 1px ${C.tan}` : undefined }} data-testid={`daycard-${date}`}>
      <div className="flex items-center gap-1 px-2 py-2" style={{ background: isToday ? C.creamDeep : C.cream }}>
        <span className="flex h-7 min-w-[26px] items-center justify-center rounded-md px-1 text-[13px] font-bold" style={{ background: isToday ? C.tan : '#fff', color: C.ink }}>{dnum(date)}</span>
        <span className="truncate text-[13px] font-bold" style={{ color: C.ink }}>{WD_LONG[wd(date)]}</span>
      </div>
      <div className="flex flex-col items-center px-2 pt-3">
        <Ring value={s.pct} size={62} stroke={7}><span className="text-[13px] font-bold" style={{ color: C.ink }}>{s.pct}%</span></Ring>
        <p className="mt-1.5 text-xs font-semibold" style={{ color: C.muted }} data-testid={`daydone-${date}`}>Done {s.done} of {s.total}</p>
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t px-2.5 py-1" style={{ borderColor: C.line, background: '#FBF9F4' }}>
        <span className="text-sm font-bold" style={{ color: C.ink }}>Tasks</span>
        <PlusBtn onClick={onAdd} label={`Add task on ${WD_LONG[wd(date)]} ${dnum(date)}`} testid={`dayadd-${date}`} className="!h-8 !w-8" />
      </div>
      <ul className="flex-1">
        {list.length === 0 && <li className="px-2.5 py-3 text-center text-xs" style={{ color: C.faint }}>No tasks</li>}
        {list.map(t => (
          <li key={t.id} className="flex min-h-[42px] items-center gap-2 border-t px-2.5 py-1" style={{ borderColor: C.line }} data-testid={`pt-${t.id}`}>
            <button type="button" onClick={() => onEdit(t)} title={`${t.time ? timeLabel(t.time) + ' · ' : ''}${t.title}`} aria-label={`Edit ${t.title}`} className="min-w-0 flex-1 text-left">
              <span className={`block truncate text-[13px] ${t.done ? 'line-through' : ''}`} style={{ color: t.done ? C.muted : C.ink }}>{t.title}</span>
              {t.time && <span className="block text-[11px]" style={{ color: C.faint }}>{timeLabel(t.time)}</span>}
            </button>
            <Box done={t.done} onChange={v => pg.editTask(t.id, { done: v })} label={`${t.done ? 'Mark not done' : 'Mark done'}: ${t.title}`} size={22} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlanView({ kind, boot, date, setDate }: { kind: 'planner' | 'work'; boot: Boot; date: string; setDate: (d: string) => void }) {
  const pg = usePg(); const today = todayStr();
  const [mode, setMode] = useSaved<'week' | 'month'>(`pg-mode-${kind}`, 'week', ['week', 'month']);
  const week = weekDays(date);
  const [from, to] = mode === 'week' ? [week[0], week[6]] : [monthStart(date), monthEnd(date)];
  const days = mode === 'week' ? week : monthDays(date);
  const { data, isError } = useRange(from, to);
  const tasks = data?.tasks ?? [];
  const [dlg, setDlg] = useState<{ date: string; task?: Task } | null>(null);
  const per = useMemo(() => days.map(d => planStats(kind, d, tasks)), [days.join(','), tasks, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = per.reduce((a, s) => a + s.total, 0); const done = per.reduce((a, s) => a + s.done, 0);
  let best = -1; per.forEach((s, i) => { if (s.done > 0 && (best < 0 || s.done > per[best].done)) best = i; });
  const title = kind === 'work' ? 'Work' : 'Plan';
  const hi = days.indexOf(today);
  const names = kind === 'work' ? 'work' : 'planner';
  if (isError) return <Card className="p-6 text-sm" style={{ color: C.muted }}>Could not load. Check your connection and refresh.</Card>;

  return (
    <div className="space-y-4" data-testid={`pg-${names}`}>
      <NavBar testid="plan-nav" label={mode === 'week' ? weekLabel(date) : monthLabel(date)} date={date} onPick={setDate}
        onPrev={() => setDate(mode === 'week' ? addDays(date, -7) : addMonths(date, -1))} onNext={() => setDate(mode === 'week' ? addDays(date, 7) : addMonths(date, 1))}
        mode={mode} onMode={setMode} modes={[{ id: 'week', label: 'Week', icon: <CalendarCheck className="h-4 w-4" /> }, { id: 'month', label: 'Month', icon: <CalendarDays className="h-4 w-4" /> }]}
        thisLabel={mode === 'week' ? 'This week' : 'This month'} onThis={() => setDate(today)} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.7fr_1fr]">
        <Card className="min-w-0 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <H className="text-[22px]">{title} progress</H>
            <span className="flex items-center gap-3 text-xs font-semibold" style={{ color: C.muted }}>
              <span className="flex items-center gap-1.5"><i className="block w-5 border-t-2 border-dashed" style={{ borderColor: C.faint }} />Planned</span>
              <span className="flex items-center gap-1.5"><i className="block h-[3px] w-5 rounded" style={{ background: C.green }} />Done</span>
            </span>
          </div>
          <div className="mt-2">
            <LineChart gid={`${kind}-${mode}`} labels={mode === 'week' ? days.map(d => WD_SHORT[wd(d)]) : days.map(d => String(dnum(d)))} subs={mode === 'week' ? per.map(s => `${s.done}/${s.total}`) : undefined}
              done={per.map(s => s.done)} planned={per.map(s => s.total)} highlight={hi >= 0 ? hi : undefined} height={mode === 'week' ? 190 : 170} />
          </div>
        </Card>
        <Progress done={done} total={total} label={mode === 'week' ? 'Weekly progress' : 'Monthly progress'}
          extra={best >= 0 ? (
            <div className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: C.cream }} data-testid="most-done">
              <Trophy className="h-5 w-5 shrink-0" style={{ color: C.tanDark }} />
              <div className="min-w-0 flex-1"><p className="text-[11px] font-semibold" style={{ color: C.muted }}>Most done</p><p className="truncate text-sm font-bold" style={{ color: C.ink }}>{WD_LONG[wd(days[best])]}, {MONTHS[parse(days[best]).getMonth()]} {dnum(days[best])}</p></div>
              <span className="shrink-0 text-sm font-bold" style={{ color: C.tanDark }}>{per[best].done} of {per[best].total}</span>
            </div>
          ) : <p className="mt-3 rounded-xl px-3 py-2.5 text-sm" style={{ background: C.cream, color: C.muted }}>Finish a task and your best day shows up here.</p>} />
      </div>

      {mode === 'week' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7" data-testid="week-grid">
          {week.map(d => <DayCard key={d} date={d} tasks={tasks} kind={kind} today={today} pg={pg} onAdd={() => setDlg({ date: d })} onEdit={t => setDlg({ date: d, task: t })} />)}
        </div>
      ) : (
        <Card className="p-3 sm:p-4" data-testid="month-grid">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(n => <div key={n} className="pb-1 text-center text-[11px] font-bold sm:text-xs" style={{ color: C.muted }}>{n}</div>)}
            {Array.from({ length: (wd(days[0]) + 6) % 7 }, (_, i) => <div key={`b${i}`} />)}
            {days.map((d, i) => {
              const s = per[i]; const isToday = d === today;
              return (
                <button key={d} type="button" onClick={() => { setDate(d); setMode('week'); }} data-testid={`mcell-${d}`} aria-label={`${MONTHS[parse(d).getMonth()]} ${dnum(d)}: ${s.done} of ${s.total} done`}
                  className="flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-xl border p-1 text-center sm:min-h-[78px]" style={{ borderColor: isToday ? C.tanDark : C.line, background: s.total ? '#fff' : '#FBF9F4' }}>
                  <span className="text-[11px] font-bold sm:text-xs" style={{ color: isToday ? C.tanDark : C.muted }}>{dnum(d)}</span>
                  {s.total > 0 ? (<>
                    <span className="hidden sm:block"><Ring value={s.pct} size={34} stroke={4}><span className="text-[10px] font-bold" style={{ color: C.ink }}>{s.pct}</span></Ring></span>
                    <span className="text-[10px] font-semibold tabular-nums sm:hidden" style={{ color: pctColor(s.pct) }}>{s.pct}%</span>
                    <span className="text-[10px] tabular-nums" style={{ color: C.faint }}>{s.done}/{s.total}</span>
                  </>) : <span className="text-[10px]" style={{ color: C.faint }}>–</span>}
                </button>
              );
            })}
          </div>
        </Card>
      )}
      {dlg && <TaskDialog kind={kind} date={dlg.date} task={dlg.task} onClose={() => setDlg(null)} onSave={v => (dlg.task ? pg.editTask(dlg.task.id, v) : pg.addTask(v))} onDelete={dlg.task ? () => pg.removeTask(dlg.task!.id) : undefined} />}
    </div>
  );
}
