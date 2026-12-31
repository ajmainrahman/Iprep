/* planner-v1 */
import React, { useState } from 'react';
import { Sun, CalendarCheck, Briefcase, LayoutGrid, Wallet } from 'lucide-react';
import { C, Card, todayStr, useBoot, useWarmFont } from './shared';
import { Today } from './Today';
import { PlanView } from './PlanView';
import { Tracker } from './Tracker';
import { Finance } from './Finance';

type View = 'today' | 'planner' | 'work' | 'tracker' | 'finance';
const VIEWS: { id: View; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Today', icon: Sun }, { id: 'planner', label: 'Planner', icon: CalendarCheck }, { id: 'work', label: 'Work', icon: Briefcase },
  { id: 'tracker', label: 'Tracker', icon: LayoutGrid }, { id: 'finance', label: 'Finance', icon: Wallet },
];

export function PlannerTab() {
  useWarmFont();
  const [view, setViewState] = useState<View>(() => { try { const v = localStorage.getItem('pg-view') as View | null; return v && VIEWS.some(x => x.id === v) ? v : 'today'; } catch { return 'today'; } });
  const setView = (v: View) => { setViewState(v); try { localStorage.setItem('pg-view', v); } catch { /* ignore */ } };
  const [date, setDate] = useState(todayStr());
  const { data: boot, isLoading, isError } = useBoot();

  return (
    <div className="-m-4 min-h-full rounded-none p-3 sm:-m-6 sm:p-5 lg:-m-8 lg:p-5" style={{ background: C.page, color: C.ink }} data-testid="planner">
      <div className="mx-auto max-w-[1180px] space-y-4">
        <Card className="flex items-center gap-1 overflow-x-auto p-2" data-testid="pg-nav">
          <div className="mr-2 hidden shrink-0 items-center gap-2 pl-2 pr-3 sm:flex" style={{ borderRight: `1px solid ${C.line}` }}>
            <span className="text-[17px] font-semibold" style={{ fontFamily: "'Quicksand', system-ui, sans-serif", color: C.ink }}>Planner</span>
          </div>
          <div className="flex flex-1 gap-1" role="tablist" aria-label="Planner sections">
            {VIEWS.map(v => (
              <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)} data-testid={`pg-tab-${v.id}`}
                className="flex min-h-[52px] min-w-[68px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-2.5 text-[13px] font-semibold transition-colors sm:min-h-[56px]"
                style={view === v.id ? { background: C.creamDeep, color: C.ink, boxShadow: `inset 0 0 0 1px ${C.tan}` } : { color: C.muted }}>
                <v.icon className="h-[18px] w-[18px]" />{v.label}
              </button>
            ))}
          </div>
        </Card>

        {isError ? (
          <Card className="p-6 text-sm" style={{ color: C.muted }} data-testid="pg-error">Could not load the Planner. If you just updated the site, restart the API server and refresh.</Card>
        ) : isLoading || !boot ? (
          <Card className="p-10 text-center text-sm" style={{ color: C.faint }}>Loading your Planner…</Card>
        ) : view === 'today' ? <Today boot={boot} date={date} setDate={setDate} go={v => setView(v)} />
          : view === 'planner' ? <PlanView kind="planner" boot={boot} date={date} setDate={setDate} />
          : view === 'work' ? <PlanView kind="work" boot={boot} date={date} setDate={setDate} />
          : view === 'tracker' ? <Tracker boot={boot} date={date} setDate={setDate} />
          : <Finance boot={boot} date={date} setDate={setDate} />}
      </div>
    </div>
  );
}
