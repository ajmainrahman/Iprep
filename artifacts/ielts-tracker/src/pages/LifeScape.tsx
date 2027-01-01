import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useBoot, useRange, todayStr } from '@/pages/planner/shared';

type Kind = 'library' | 'school' | 'park' | 'tree' | 'house' | 'lamp';
const LABEL: Record<Kind, string> = { library: 'Reading', school: 'Learning', park: 'Exercise', tree: 'Other habits', house: 'Tasks done', lamp: 'Journal nights' };

/** Picks a building from the habit's name. */
function kindOf(name: string): Kind {
  const n = name.toLowerCase();
  if (/read|book|quran/.test(n)) return 'library';
  if (/study|learn|ielts|vocab|course|research|code|listen|writ|speak/.test(n)) return 'school';
  if (/walk|run|gym|exercise|workout|sport|yoga|cycl/.test(n)) return 'park';
  return 'tree';
}

const house = (roof: string, wall: string, w: number, h: number) => (
  <>
    <rect x={-w / 2} y={-h} width={w} height={h} fill={wall} />
    <path d={`M${-w / 2 - 6} ${-h}L0 ${-h - 24}L${w / 2 + 6} ${-h}Z`} fill={roof} />
    <rect x={-6} y={-17} width={12} height={17} fill="#6b5640" />
    <path d="M-18 -29h8v9h-8zM10 -29h8v9h-8z" fill="#ffe7a3" />
  </>
);
const ART: Record<Kind, React.ReactNode> = {
  library: house('#b86b5a', '#f3dfc4', 52, 38),
  school: house('#5a6fa8', '#e9e4f5', 64, 46),
  house: house('#8C7B5E', '#fbf3e4', 44, 32),
  park: <><ellipse cy={-6} rx={34} ry={12} fill="#d98e73" stroke="#fff" strokeWidth={3} /><ellipse cy={-6} rx={17} ry={5} fill="#8cbf7a" /></>,
  tree: <><rect x={-3} y={-22} width={6} height={22} fill="#8a6a48" /><circle cy={-32} r={17} fill="#6fa77a" /><circle cx={-6} cy={-36} r={4} fill="#f6b7c8" /></>,
  lamp: <><rect x={-2} y={-36} width={4} height={36} fill="#4a443b" /><circle cy={-40} r={13} fill="#ffe7a3" opacity={0.45} /><circle cy={-40} r={6} fill="#ffd477" /></>,
};
const SPOTS = 56;

export function LifeScapeTab() {
  const boot = useBoot();
  const range = useRange('2025-01-01', todayStr());
  const journal = useQuery<{ date: string }[]>({ queryKey: ['journal', 'lifescape'], queryFn: () => api.getJournalEntries() as Promise<{ date: string }[]> });

  if (boot.isError || range.isError || journal.isError) return <p role="alert">Couldn’t load your progress. Please refresh.</p>;
  if (!boot.data || !range.data || !journal.data) return <p>Building your world…</p>;

  const habits = new Map(boot.data.habits.map(h => [h.id, h.name]));
  const all: { date: string; kind: Kind }[] = [
    ...range.data.checks.map(c => ({ date: c.date, kind: kindOf(habits.get(c.habitId) ?? '') })),
    ...range.data.tasks.filter(t => t.done).map(t => ({ date: t.date, kind: 'house' as Kind })),
    ...journal.data.map(e => ({ date: e.date.slice(0, 10), kind: 'lamp' as Kind })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const total = all.length;
  const stage = total === 0 ? 'Empty meadow' : total < 15 ? 'Little garden' : total < 50 ? 'Village' : total < 150 ? 'Town' : 'City';
  const shown = all.slice(-SPOTS)
    .map((item, i) => ({ ...item, i, x: 60 + (i % 8) * 92 + (Math.floor(i / 8) % 2) * 36, y: 185 + Math.floor(i / 8) * 38 }));

  return (
    <div className="space-y-4 rounded-[26px] bg-[#F6F3EC] p-3 text-[#2A2723] sm:p-5">
      <div>
        <h2 className="text-3xl font-bold">LifeScape</h2>
        <p className="text-[#7C766A]">{stage}: {total} {total === 1 ? 'step' : 'steps'} taken{total > SPOTS ? `, showing your latest ${SPOTS}` : ''}</p>
      </div>
      <svg viewBox="0 0 800 450" role="img" aria-label={`${stage} built from ${total} completed steps`} className="w-full rounded-3xl" style={{ background: 'linear-gradient(#cfe4ee,#f8ead6)' }}>
        <style>{'.ls-new{animation:ls-pop .6s cubic-bezier(.2,1.6,.4,1) backwards;transform-box:fill-box;transform-origin:bottom}@keyframes ls-pop{from{transform:scale(0)}}@media (prefers-reduced-motion:reduce){.ls-new{animation:none}}'}</style>
        <circle cx={710} cy={62} r={28} fill="#ffd477" />
        <path d="M0 150Q200 85 400 140T800 115V450H0Z" fill="#b9d3a0" />
        <path d="M0 165Q220 135 800 165V450H0Z" fill="#a8c98e" />
        {shown.map(o => (
          <g key={o.i} transform={`translate(${o.x} ${o.y})`}>
            <g className="ls-new" style={{ animationDelay: `${o.i * 30}ms` }}>{ART[o.kind]}</g>
          </g>
        ))}
      </svg>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(Object.keys(LABEL) as Kind[]).map(k => (
          <li key={k} className="rounded-2xl bg-white p-4">
            <b className="block text-2xl">{all.filter(a => a.kind === k).length}</b>
            <span className="text-sm text-[#7C766A]">{LABEL[k]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
