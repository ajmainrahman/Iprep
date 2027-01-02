import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Home, MapPin, Repeat, Sparkles, Target, Trophy, X } from 'lucide-react';
import { CATEGORIES, catColor, uid, VAdd, TILE_GRADS, hash, type Shared, type SetShared, type VItem, type Vision } from './Plan2027Parts';

/* ─── Vision Board v2 ────────────────────────────────────────────────────
   A living board: parallax night-sky hero with a 2027 countdown, animated
   infographics (focus wheel, route of places), polaroid boards and a habit
   orbit. Everything reveals as it scrolls into view.                      */

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined' || reduced()) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, on] as const;
}

export function useCountUp(target: number, run: boolean, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (reduced()) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / ms); setV(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms]);
  return v;
}

/* ─── Hero: parallax sky, countdown, word of the year ──────────────────── */
const STARS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 37 + 11) % 100, y: (i * 53 + 7) % 58, d: (i % 7) * 0.6, s: 1 + (i % 3) }));
const FLIES = Array.from({ length: 12 }, (_, i) => ({ x: (i * 61 + 13) % 96, y: 55 + ((i * 29) % 38), d: (i % 6) * 1.1, t: 7 + (i % 5) * 2 }));

function yearInfo() {
  const now = new Date();
  const start = new Date(2027, 0, 1).getTime(), end = new Date(2028, 0, 1).getTime();
  const t = now.getTime();
  const frac = Math.max(0, Math.min(1, (t - start) / (end - start)));
  const left = Math.max(0, Math.ceil((end - t) / 86400000));
  const toStart = Math.max(0, Math.ceil((start - t) / 86400000));
  return { frac, left, toStart, day: Math.min(365, Math.max(0, Math.floor((t - start) / 86400000) + 1)) };
}

function Hero({ vision, onWord }: { vision: Vision; onWord: (w: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const y = useMemo(yearInfo, []);
  const move = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current; if (!el || reduced()) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5) * 2));
    el.style.setProperty('--py', String(((e.clientY - r.top) / r.height - 0.5) * 2));
  };
  const leave = () => { ref.current?.style.setProperty('--px', '0'); ref.current?.style.setProperty('--py', '0'); };
  const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
  return (
    <div ref={ref} className="vb-hero" onMouseMove={move} onMouseLeave={leave} data-testid="vb-hero">
      <svg viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="vb2-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#12153F" /><stop offset=".55" stopColor="#3F3585" /><stop offset="1" stopColor="#C97B8D" /></linearGradient>
          <linearGradient id="vb2-au" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#3DE0B5" stopOpacity="0" /><stop offset=".45" stopColor="#5CF0C0" stopOpacity=".6" /><stop offset="1" stopColor="#8B7CFF" stopOpacity="0" /></linearGradient>
          <radialGradient id="vb2-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#FFE9B0" /><stop offset="1" stopColor="#FFE9B0" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="1200" height="420" fill="url(#vb2-sky)" />
        <g className="vb-l1">
          <path d="M-60 170 C160 70 330 220 540 120 S880 40 1260 150 V270 H-60Z" fill="url(#vb2-au)" className="vb-au a" />
          <path d="M-60 220 C240 130 420 260 660 180 S1000 110 1260 220 V300 H-60Z" fill="url(#vb2-au)" opacity=".6" className="vb-au b" />
          <circle cx="930" cy="262" r="110" fill="url(#vb2-sun)" />
        </g>
        <g className="vb-l2"><path d="M-40 330 L120 215 L230 285 L380 170 L540 305 L690 225 L850 320 L1010 200 L1170 295 L1260 240 V420 H-40Z" fill="#2B2A66" opacity=".95" /></g>
        <g className="vb-l3">
          <path d="M-40 375 L110 292 L230 345 L400 268 L560 362 L740 290 L900 370 L1070 300 L1260 360 V420 H-40Z" fill="#15153D" />
          {[70, 108, 1020, 1062, 1110].map((x, i) => <path key={x} d={`M${x} 420 l16 -${56 + (i % 2) * 16} l16 ${56 + (i % 2) * 16}z`} fill="#0C0C28" />)}
        </g>
      </svg>
      <div className="vb-stars" aria-hidden="true">
        {STARS.map((s, i) => <i key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />)}
        <span className="vb-shoot" />
        {FLIES.map((f, i) => <b key={i} className="vb-fly" style={{ left: `${f.x}%`, top: `${f.y}%`, animationDelay: `${f.d}s`, animationDuration: `${f.t}s` }} />)}
      </div>

      <div className="vb-hero-body">
        <span className="vb-eyebrow">Vision board</span>
        <h3 className="vb-title">My <em>2027</em></h3>
        <label className="vb-word">
          <span>My word for the year</span>
          <input value={vision.word || ''} onChange={e => onWord(e.target.value)} maxLength={24} placeholder="Type your word…" aria-label="My word for 2027" />
        </label>
        <div className="vb-count">
          {y.toStart > 0
            ? <><b>{y.toStart}</b> days until 2027 begins</>
            : y.frac >= 1 ? <>2027 is complete</> : <><b>{y.left}</b> days left in 2027 · day {y.day}</>}
        </div>
      </div>

      <div className="vb-year" aria-label="Progress through 2027">
        <div className="vb-year-track"><i style={{ width: `${y.frac * 100}%` }} /><em style={{ left: `${y.frac * 100}%` }} /></div>
        <div className="vb-year-q">{quarters.map(q => <span key={q}>{q}</span>)}</div>
      </div>
    </div>
  );
}

/* ─── Infographics ─────────────────────────────────────────────────────── */
function StatTile({ icon: Icon, label, value, suffix = '', run, tint }: { icon: React.ComponentType<any>; label: string; value: number; suffix?: string; run: boolean; tint: string }) {
  const v = useCountUp(value, run);
  return (
    <div className="vb-stat" style={{ ['--t' as any]: tint }}>
      <span className="vb-stat-ico"><Icon className="h-4 w-4" /></span>
      <b>{v}{suffix}</b>
      <span>{label}</span>
    </div>
  );
}

function Wheel({ sh, on }: { sh: Shared; on: boolean }) {
  const cats = [...CATEGORIES, ...sh.customCats];
  const goals = sh.goals.filter(g => g.section !== 'day' && g.text.trim());
  const rows = [...cats.map(c => ({ c, col: catColor(c, cats), list: goals.filter(g => g.cat === c) })), { c: 'Untagged', col: '#C9BFA9', list: goals.filter(g => !g.cat || !cats.includes(g.cat)) }]
    .filter(r => r.list.length > 0);
  const total = goals.length, done = goals.filter(g => g.done).length;
  const R = 70, C = 2 * Math.PI * R, GAP = total > rows.length && rows.length > 1 ? 5 : 0;
  let acc = 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const R2 = 52, C2 = 2 * Math.PI * R2;
  return (
    <div className="vb-panel" data-testid="vb-wheel">
      <h4><Target className="h-4 w-4" /> Focus wheel <em>{total || ''}</em></h4>
      {total === 0 ? <p className="p27-empty">Add goals in step 01 and your focus wheel draws itself here.</p> : (
        <div className="vb-wheel">
          <svg viewBox="0 0 180 180" role="img" aria-label="Goals by category">
            <circle cx="90" cy="90" r={R} fill="none" stroke="#EFE8D8" strokeWidth="16" />
            {rows.map(r => {
              const len = Math.max(0, (r.list.length / total) * C - GAP);
              const off = -acc; acc += (r.list.length / total) * C;
              return <circle key={r.c} cx="90" cy="90" r={R} fill="none" stroke={r.col} strokeWidth="16" strokeLinecap="butt"
                className="vb-seg" style={{ strokeDasharray: on ? `${len} ${C - len}` : `0 ${C}`, strokeDashoffset: off, transform: 'rotate(-90deg)', transformOrigin: '90px 90px' }} />;
            })}
            <circle cx="90" cy="90" r={R2} fill="none" stroke="#F4EEDF" strokeWidth="7" />
            <circle cx="90" cy="90" r={R2} fill="none" stroke="#D9A441" strokeWidth="7" strokeLinecap="round" className="vb-seg"
              style={{ strokeDasharray: on ? `${(pct / 100) * C2} ${C2}` : `0 ${C2}`, transform: 'rotate(-90deg)', transformOrigin: '90px 90px' }} />
            <text x="90" y="88" textAnchor="middle" className="vb-wheel-n">{pct}%</text>
            <text x="90" y="104" textAnchor="middle" className="vb-wheel-s">achieved</text>
          </svg>
          <ul className="vb-legend">
            {rows.map(r => {
              const d = r.list.filter(g => g.done).length;
              return (
                <li key={r.c}>
                  <span className="dot" style={{ background: r.col }} />
                  <span className="name">{r.c}</span>
                  <span className="n">{d}/{r.list.length}</span>
                  <i className="bar"><u style={{ width: on ? `${(d / r.list.length) * 100}%` : 0, background: r.col }} /></i>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function Route({ places, on }: { places: VItem[]; on: boolean }) {
  const W = 1000, H = 150;
  const n = places.length;
  const pts = useMemo(() => {
    const out: [number, number][] = [[34, 112]];
    places.forEach((_, i) => out.push([((i + 1) / (n + 0.4)) * (W - 90) + 54, 70 + Math.sin(i * 1.7 + 0.6) * 34]));
    return out;
  }, [places, n]);
  const d = useMemo(() => {
    if (pts.length < 2) return '';
    let s = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      s += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    return s;
  }, [pts]);
  if (n === 0) return null;
  return (
    <div className={`vb-route ${on ? 'on' : ''}`} data-testid="vb-route" aria-label="Your travel route">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        <path d={d} fill="none" stroke="#E0382D" strokeOpacity=".2" strokeWidth="6" strokeLinecap="round" />
        <path id="vb-route-path" d={d} fill="none" stroke="#E0382D" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" className="vb-route-line" />
        <g><circle cx={pts[0][0]} cy={pts[0][1]} r="8" fill="#1B1814" /><text x={pts[0][0]} y={pts[0][1] + 26} textAnchor="middle" className="vb-pin-t">Me</text></g>
        {places.map((p, i) => {
          const [x, y] = pts[i + 1];
          const label = p.text.length > 16 ? p.text.slice(0, 15) + '…' : p.text;
          return (
            <g key={p.id} className="vb-pin" style={{ animationDelay: `${0.5 + i * 0.18}s` }}>
              <circle cx={x} cy={y} r="15" fill="#E0382D" opacity=".15" className="vb-ping" />
              <circle cx={x} cy={y} r="11" fill="#E0382D" /><text x={x} y={y + 4} textAnchor="middle" className="vb-pin-n">{i + 1}</text>
              <text x={x} y={y + 30} textAnchor="middle" className="vb-pin-t">{label}</text>
            </g>
          );
        })}
        {pts.length > 1 && (
          <g className="vb-plane">
            <path d="M-10 -5 L12 0 L-10 5 L-6 0Z" fill="#1B1814" />
            <animateMotion dur={`${6 + n * 1.5}s`} repeatCount="indefinite" rotate="auto"><mpath href="#vb-route-path" /></animateMotion>
          </g>
        )}
      </svg>
    </div>
  );
}

/* ─── Polaroid boards ──────────────────────────────────────────────────── */
function Polaroid({ item, icon: Icon, i, onRemove }: { item: VItem; icon: React.ComponentType<any>; i: number; onRemove: () => void }) {
  const [bad, setBad] = useState(false);
  const img = !!item.img && !bad;
  const rot = ((hash(item.id) % 7) - 3) * 0.9;
  return (
    <figure className="vb-pol" style={{ ['--r' as any]: `${rot}deg`, animationDelay: `${Math.min(i, 8) * 70}ms` }}>
      <i className="tape" aria-hidden="true" />
      <div className="art" style={img ? undefined : { background: TILE_GRADS[hash(item.text + item.id) % TILE_GRADS.length] }}>
        {img ? <img src={item.img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : <Icon className="ico" strokeWidth={1.3} />}
      </div>
      <figcaption>{item.text}</figcaption>
      <button type="button" aria-label={`Remove ${item.text}`} onClick={onRemove}><X className="h-3.5 w-3.5" /></button>
    </figure>
  );
}

/* ─── Habit orbit ──────────────────────────────────────────────────────── */
function Orbit({ habits, onRemove }: { habits: VItem[]; onRemove: (id: string) => void }) {
  const n = habits.length;
  return (
    <div className="vb-orbit" data-testid="vb-orbit">
      <i className="ring r1" /><i className="ring r2" />
      <div className="core"><Sparkles className="h-5 w-5" /><span>Me</span></div>
      <div className="spin">
        {habits.map((h, i) => {
          const outer = n > 6 && i % 2 === 1;
          const a = (i / n) * Math.PI * 2 - Math.PI / 2, r = n > 6 ? (outer ? 43 : 30) : 38;
          return (
            <span key={h.id} className="node" style={{ left: `${50 + r * Math.cos(a)}%`, top: `${50 + r * Math.sin(a)}%` }}>
              <span className="chip"><Repeat className="h-3 w-3" />{h.text}
                <button type="button" aria-label={`Remove ${h.text}`} onClick={() => onRemove(h.id)}><X className="h-3 w-3" /></button></span>
            </span>
          );
        })}
      </div>
      {n === 0 && <p className="hint">Add a habit below and it joins your orbit.</p>}
    </div>
  );
}

/* ─── The section ──────────────────────────────────────────────────────── */
function Reveal({ children, className = '', ...rest }: { children: (on: boolean) => React.ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  const [ref, on] = useReveal<HTMLElement>();
  return <section ref={ref} className={`vb-rv ${on ? 'in' : ''} ${className}`} {...rest}>{children(on)}</section>;
}

export function VisionStep({ sh, set }: { sh: Shared; set: SetShared }) {
  const v = sh.vision;
  const goals = sh.goals.filter(g => g.section !== 'day' && g.text.trim());
  const put = (k: 'places' | 'lifestyle' | 'habits', item: VItem) => set(s => ({ ...s, vision: { ...s.vision, [k]: [...s.vision[k], item] } }));
  const drop = (k: 'places' | 'lifestyle' | 'habits', id: string) => set(s => ({ ...s, vision: { ...s.vision, [k]: s.vision[k].filter(x => x.id !== id) } }));
  const setWord = (w: string) => set(s => ({ ...s, vision: { ...s.vision, word: w } }));
  const done = goals.filter(g => g.done).length;
  const areas = new Set(goals.filter(g => g.cat).map(g => g.cat)).size;

  return (
    <div className="vb">
      <Hero vision={v} onWord={setWord} />

      <Reveal className="vb-stats">
        {on => (<>
          <StatTile icon={Target} label="Goals set" value={goals.length} run={on} tint="#E0382D" />
          <StatTile icon={Trophy} label="Achieved" value={goals.length ? Math.round((done / goals.length) * 100) : 0} suffix="%" run={on} tint="#2F7A55" />
          <StatTile icon={MapPin} label="Places" value={v.places.length} run={on} tint="#3D6FB5" />
          <StatTile icon={Repeat} label="Habits" value={v.habits.length} run={on} tint="#B8862B" />
          <StatTile icon={Sparkles} label="Focus areas" value={areas} run={on} tint="#8A5AB8" />
        </>)}
      </Reveal>

      <Reveal>{on => <Wheel sh={sh} on={on} />}</Reveal>

      <Reveal className="vb-panel" data-testid="p27-v-places">
        {on => (<>
          <h4><MapPin className="h-4 w-4" /> Places I want to visit <em>{v.places.length || ''}</em></h4>
          <Route places={v.places} on={on} />
          <div className="vb-board">{v.places.map((it, i) => <Polaroid key={it.id} item={it} icon={MapPin} i={i} onRemove={() => drop('places', it.id)} />)}</div>
          <VAdd label="Place to visit" placeholder="e.g. Tromsø, Norway" withImage onAdd={(text, img) => put('places', { id: uid(), text, img })} />
        </>)}
      </Reveal>

      <Reveal className="vb-panel" data-testid="p27-v-lifestyle">
        {() => (<>
          <h4><Home className="h-4 w-4" /> My dream lifestyle <em>{v.lifestyle.length || ''}</em></h4>
          <div className="vb-board">{v.lifestyle.map((it, i) => <Polaroid key={it.id} item={it} icon={Sparkles} i={i} onRemove={() => drop('lifestyle', it.id)} />)}</div>
          <VAdd label="Dream lifestyle" placeholder="e.g. A quiet flat near the lake" withImage onAdd={(text, img) => put('lifestyle', { id: uid(), text, img })} />
        </>)}
      </Reveal>

      <Reveal className="vb-panel" data-testid="p27-v-habits">
        {() => (<>
          <h4><Repeat className="h-4 w-4" /> Habits I want to have <em>{v.habits.length || ''}</em></h4>
          <Orbit habits={v.habits} onRemove={id => drop('habits', id)} />
          <VAdd label="Habit" placeholder="e.g. Read 20 minutes every night" onAdd={text => put('habits', { id: uid(), text })} />
        </>)}
      </Reveal>
    </div>
  );
}
