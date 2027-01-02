import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Home, Laptop, Plus, Smartphone, StickyNote, X, Shield, Sparkles } from 'lucide-react';
import { AddRow, hash, uid, type Goal } from './Plan2027Parts';
import { useCountUp, useReveal } from './Plan2027Vision';

/* ─── Steps 04–07 of the 2027 Reset ─────────────────────────────────────
   04 monthly targets · 05 clean-up areas · 06 money tools · 07 growth list */

export type TidyArea = 'room' | 'phone' | 'laptop' | 'notes';
export interface MGoal { id: string; month: number; text: string; done?: boolean; link?: string }
export interface Tidy { id: string; area: TidyArea; text: string; done?: boolean }
export interface Sub { id: string; name: string; cost: number; cancel?: boolean }
export interface Line { id: string; name: string; amount: number }
export interface Target { id: string; name: string; target: number; saved: number }
export interface Money { currency: string; income: number; saving: number; subs: Sub[]; budget: Line[]; targets: Target[] }
export interface Skill { id: string; text: string; pct: number }
export interface Book { id: string; text: string; author?: string; status: 'to' | 'reading' | 'done' }
export interface Item { id: string; text: string; done?: boolean }
export interface Growth { skills: Skill[]; books: Book[]; improve: Item[]; bounds: Item[] }
export interface Extra { monthly: MGoal[]; monthsShown: number; tidy: Tidy[]; money: Money; growth: Growth }
export type SetExtra = (f: (e: Extra) => Extra) => void;

export const EMPTY_EXTRA: Extra = {
  monthly: [], monthsShown: 3, tidy: [],
  money: { currency: '৳', income: 0, saving: 0, subs: [], budget: [], targets: [] },
  growth: { skills: [], books: [], improve: [], bounds: [] },
};

const upd = <T extends { id: string }>(arr: T[], id: string, patch: Partial<T>) => arr.map(x => (x.id === id ? { ...x, ...patch } : x));
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const num = (v: string) => { const n = parseFloat(v.replace(/,/g, '')); return Number.isFinite(n) && n > 0 ? n : 0; };

function Ring({ pct, size = 44, stroke = 5, color = '#2F8F63', children }: { pct: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return (
    <span className="pm-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EFE8D8" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${(p / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dasharray .8s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <b>{children ?? `${Math.round(p)}%`}</b>
    </span>
  );
}

function Suggest({ items, taken, onPick }: { items: string[]; taken: string[]; onPick: (t: string) => void }) {
  const left = items.filter(s => !taken.some(t => t.toLowerCase() === s.toLowerCase()));
  if (!left.length) return null;
  return (
    <div className="pm-sugg" aria-label="Ideas">
      <span>Ideas</span>
      {left.slice(0, 5).map(s => <button key={s} type="button" onClick={() => onPick(s)}><Plus className="h-3 w-3" />{s}</button>)}
    </div>
  );
}

function Row({ done, text, onTick, onText, onDelete, extra }: { done?: boolean; text: string; onTick?: () => void; onText: (v: string) => void; onDelete: () => void; extra?: React.ReactNode }) {
  return (
    <li className={`p27-goalrow ${done ? 'done' : ''}`}>
      {onTick && <button type="button" className={`p27-tick ${done ? 'on' : ''}`} aria-pressed={!!done} aria-label="Mark as done" onClick={onTick}>{done && <Check className="h-3 w-3" strokeWidth={3.5} />}</button>}
      <input className="p27-goaltext" value={text} onChange={e => onText(e.target.value)} maxLength={160} aria-label="Item" />
      {extra}
      <button type="button" className="p27-x" aria-label="Delete" onClick={onDelete}><X className="h-3.5 w-3.5" /></button>
    </li>
  );
}

/* ══ 04 · Monthly goals ═══════════════════════════════════════════════════ */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MCOL = ['#E0382D', '#2F7A55', '#3D6FB5', '#B8862B', '#8A5AB8', '#C2507A', '#4E8E96', '#7B6B4F', '#D26A2E', '#5B7FCB', '#3F9A7A', '#A14D4D'];

export function MonthlyStep({ ex, set, goals }: { ex: Extra; set: SetExtra; goals: Goal[] }) {
  const shown = Math.max(3, Math.min(12, ex.monthsShown || 3));
  const real = goals.filter(g => g.section !== 'day' && g.text.trim());
  const now = new Date();
  const cur = now.getFullYear() === 2027 ? now.getMonth() : -1;
  const [ref, on] = useReveal<HTMLDivElement>();
  const total = ex.monthly.filter(m => m.month < shown).length, done = ex.monthly.filter(m => m.month < shown && m.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="pm" ref={ref}>
      <p className="p27-desc">Break big goals into monthly targets. Write what you’ll finish by the end of each month.</p>
      <div className="pm-runway" data-testid="pm-runway" aria-label={`${done} of ${total} monthly targets done`}>
        <div className="pm-runway-bar">
          {Array.from({ length: shown }, (_, i) => {
            const l = ex.monthly.filter(m => m.month === i); const d = l.filter(m => m.done).length;
            return <span key={i} style={{ flexGrow: Math.max(1, l.length) }} title={`${MONTHS[i]}: ${d}/${l.length}`}><i style={{ width: on && l.length ? `${(d / l.length) * 100}%` : 0, background: MCOL[i] }} /></span>;
          })}
        </div>
        <div className="pm-runway-meta"><b>{pct}%</b> of your monthly targets done <em>{done}/{total}</em></div>
      </div>
      <div className="pm-months">
        {Array.from({ length: shown }, (_, i) => {
          const list = ex.monthly.filter(m => m.month === i);
          const d = list.filter(m => m.done).length;
          return (
            <section key={i} className={`pm-month ${cur === i ? 'now' : ''}`} style={{ ['--mc' as any]: MCOL[i] }} data-testid={`pm-month-${i}`}>
              <header>
                <h4>{MONTHS[i]}{cur === i && <small>This month</small>}</h4>
                <Ring pct={list.length ? (d / list.length) * 100 : 0} size={40} stroke={4} color={MCOL[i]}>{list.length ? `${d}/${list.length}` : '–'}</Ring>
              </header>
              {list.length === 0 && <p className="p27-empty">What will be finished by the end of {MONTHS[i]}?</p>}
              <ul className="p27-goallist">
                {list.map(m => (
                  <Row key={m.id} done={m.done} text={m.text} onTick={() => set(e => ({ ...e, monthly: upd(e.monthly, m.id, { done: !m.done }) }))}
                    onText={v => set(e => ({ ...e, monthly: upd(e.monthly, m.id, { text: v }) }))}
                    onDelete={() => set(e => ({ ...e, monthly: e.monthly.filter(x => x.id !== m.id) }))}
                    extra={real.length > 0 && (
                      <select className={`p27-tagsel ${m.link ? 'has' : ''}`} value={m.link || ''} aria-label="Linked goal"
                        onChange={ev => set(e => ({ ...e, monthly: upd(e.monthly, m.id, { link: ev.target.value || undefined }) }))}>
                        <option value="">Link goal</option>
                        {real.map(g => <option key={g.id} value={g.id}>{g.text.slice(0, 40)}</option>)}
                      </select>
                    )} />
                ))}
              </ul>
              <AddRow label={`${MONTHS[i]} target`} placeholder="Add a target…" onAdd={t => set(e => ({ ...e, monthly: [...e.monthly, { id: uid(), month: i, text: t }] }))} />
            </section>
          );
        })}
      </div>
      {shown < 12 && <button type="button" className="pm-more" onClick={() => set(e => ({ ...e, monthsShown: shown + 1 }))}><Plus className="h-4 w-4" /> Plan {MONTHS[shown]} too</button>}
    </div>
  );
}

/* ══ 05 · Organise your life ══════════════════════════════════════════════ */
const AREAS: { k: TidyArea; label: string; icon: React.ComponentType<any>; ph: string; ideas: string[]; col: string }[] = [
  { k: 'room', label: 'Declutter your room', icon: Home, col: '#B8862B', ph: 'e.g. Clear the desk drawer', ideas: ['Desk drawer', 'Wardrobe', 'Under the bed', 'Old chargers and cables', 'Donate clothes'] },
  { k: 'phone', label: 'Clean your phone gallery', icon: Smartphone, col: '#3D6FB5', ph: 'e.g. Delete duplicate photos', ideas: ['Delete duplicates', 'Screenshots folder', 'Back up to the cloud', 'Old videos', 'Unused apps'] },
  { k: 'laptop', label: 'Sort your laptop files', icon: Laptop, col: '#2F7A55', ph: 'e.g. Organise the Downloads folder', ideas: ['Downloads folder', 'Desktop', 'Name documents clearly', 'Back up important files', 'Uninstall old software'] },
  { k: 'notes', label: 'Clear old notes and lists', icon: StickyNote, col: '#8A5AB8', ph: 'e.g. Delete finished to-do lists', ideas: ['Finished to-do lists', 'Old chat notes', 'Merge scattered notes', 'Unsubscribe from emails', 'Archive old plans'] },
];

export function TidyStep({ ex, set }: { ex: Extra; set: SetExtra }) {
  const [ref, on] = useReveal<HTMLDivElement>();
  const total = ex.tidy.length, done = ex.tidy.filter(t => t.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const shown = useCountUp(pct, on);
  return (
    <div className="pm" ref={ref}>
      <div className="pm-meter" data-testid="pm-meter">
        <div className="pm-gauge" style={{ ['--p' as any]: on ? pct : 0 }}><span>{shown}<small>%</small></span></div>
        <div>
          <h4>Clean-up meter</h4>
          <p>{total === 0 ? 'Pick a few small jobs below. Tiny wins make the biggest difference.' : pct === 100 ? 'Everything is clear. A fresh start feels good.' : `${done} of ${total} jobs done. Keep going, one small job at a time.`}</p>
        </div>
      </div>
      <div className="pm-areas">
        {AREAS.map(a => {
          const list = ex.tidy.filter(t => t.area === a.k);
          const d = list.filter(t => t.done).length;
          const clean = list.length > 0 && d === list.length;
          const Icon = a.icon;
          return (
            <section key={a.k} className={`pm-area ${clean ? 'clean' : ''}`} style={{ ['--ac' as any]: a.col }} data-testid={`pm-area-${a.k}`}>
              <header>
                <span className="ico"><Icon className="h-5 w-5" /></span>
                <h4>{a.label}</h4>
                <Ring pct={list.length ? (d / list.length) * 100 : 0} size={40} stroke={4} color={a.col}>{list.length ? `${d}/${list.length}` : '–'}</Ring>
              </header>
              {clean && <span className="pm-clean"><Sparkles className="h-3.5 w-3.5" /> All clear</span>}
              <ul className="p27-goallist">
                {list.map(t => (
                  <Row key={t.id} done={t.done} text={t.text} onTick={() => set(e => ({ ...e, tidy: upd(e.tidy, t.id, { done: !t.done }) }))}
                    onText={v => set(e => ({ ...e, tidy: upd(e.tidy, t.id, { text: v }) }))} onDelete={() => set(e => ({ ...e, tidy: e.tidy.filter(x => x.id !== t.id) }))} />
                ))}
              </ul>
              <AddRow label={a.label} placeholder={a.ph} onAdd={t => set(e => ({ ...e, tidy: [...e.tidy, { id: uid(), area: a.k, text: t }] }))} />
              <Suggest items={a.ideas} taken={list.map(t => t.text)} onPick={t => set(e => ({ ...e, tidy: [...e.tidy, { id: uid(), area: a.k, text: t }] }))} />
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ══ 06 · Plan your money ═════════════════════════════════════════════════ */
const CURRENCIES = ['৳', '$', '€', '£', '₹', 'kr'];
const BCOL = ['#E0382D', '#3D6FB5', '#2F7A55', '#B8862B', '#8A5AB8', '#C2507A', '#4E8E96', '#7B6B4F'];
const BUDGET_IDEAS = ['Rent', 'Food', 'Transport', 'Bills', 'Savings', 'Family', 'Fun'];
const SUB_IDEAS = ['Netflix', 'Spotify', 'YouTube Premium', 'Cloud storage', 'Gym'];

function Money$({ value, onChange, cur, label, ph = '0' }: { value: number; onChange: (n: number) => void; cur: string; label: string; ph?: string }) {
  return (
    <label className="pm-money-in"><span>{cur}</span>
      <input inputMode="decimal" value={value ? String(value) : ''} placeholder={ph} aria-label={label} onChange={e => onChange(num(e.target.value))} /></label>
  );
}

export function MoneyStep({ ex, set }: { ex: Extra; set: SetExtra }) {
  const m = ex.money, cur = m.currency || '৳';
  const [ref, on] = useReveal<HTMLDivElement>();
  const setM = (f: (m: Money) => Money) => set(e => ({ ...e, money: f(e.money) }));
  const yearly = useCountUp(m.saving * 12, on);
  const saveRate = m.income > 0 ? Math.min(100, Math.round((m.saving / m.income) * 100)) : 0;
  const subsTotal = m.subs.reduce((a, s) => a + s.cost, 0);
  const cancelTotal = m.subs.filter(s => s.cancel).reduce((a, s) => a + s.cost, 0);
  const cancelYear = useCountUp(cancelTotal * 12, on);
  const budgetSum = m.budget.reduce((a, b) => a + b.amount, 0);
  const left = m.income - budgetSum;
  const denom = Math.max(m.income, budgetSum, 1);
  const tLeft = m.targets.reduce((a, t) => a + Math.max(0, t.target - t.saved), 0);
  const months = m.saving > 0 && tLeft > 0 ? Math.ceil(tLeft / m.saving) : 0;
  const [tn, setTn] = useState(''); const [tt, setTt] = useState('');
  const [sn, setSn] = useState(''); const [sc, setSc] = useState('');
  const [bn, setBn] = useState(''); const [ba, setBa] = useState('');
  const addTarget = () => { if (!tn.trim()) return; setM(x => ({ ...x, targets: [...x.targets, { id: uid(), name: tn.trim(), target: num(tt), saved: 0 }] })); setTn(''); setTt(''); };
  const addSub = (name = sn, cost = sc) => { if (!name.trim()) return; setM(x => ({ ...x, subs: [...x.subs, { id: uid(), name: name.trim(), cost: num(cost) }] })); setSn(''); setSc(''); };
  const addLine = (name = bn, amt = ba) => { if (!name.trim()) return; setM(x => ({ ...x, budget: [...x.budget, { id: uid(), name: name.trim(), amount: num(amt) }] })); setBn(''); setBa(''); };
  return (
    <div className="pm" ref={ref}>
      <div className="pm-money-top">
        <label className="pm-cur"><span>Currency</span>
          <select value={cur} onChange={e => setM(x => ({ ...x, currency: e.target.value }))} aria-label="Currency">{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label>
      </div>
      <div className="pm-grid2">
        <section className="pm-card" data-testid="pm-saving">
          <h4><span className="p27-sq" /> A monthly savings goal</h4>
          <div className="pm-fields">
            <label><span>Monthly income</span><Money$ value={m.income} cur={cur} label="Monthly income" onChange={n => setM(x => ({ ...x, income: n }))} /></label>
            <label><span>I will save each month</span><Money$ value={m.saving} cur={cur} label="Monthly savings" onChange={n => setM(x => ({ ...x, saving: n }))} /></label>
          </div>
          <div className="pm-saving-vis">
            <Ring pct={saveRate} size={84} stroke={9} color="#2F8F63">{m.income > 0 ? `${saveRate}%` : '–'}</Ring>
            <div><small>In a year you’ll have saved</small><b>{cur}{fmt(yearly)}</b>{m.income > 0 && <em>{saveRate}% of your income</em>}</div>
          </div>
        </section>

        <section className="pm-card" data-testid="pm-targets">
          <h4><span className="p27-sq" /> Know what you’re saving for</h4>
          {m.targets.length === 0 && <p className="p27-empty">Name what the money is for, and how much you need.</p>}
          <ul className="pm-targets">
            {m.targets.map(t => {
              const p = t.target > 0 ? Math.min(100, (t.saved / t.target) * 100) : 0;
              return (
                <li key={t.id}>
                  <div className="r1">
                    <input className="p27-goaltext" value={t.name} aria-label="Saving for" onChange={e => setM(x => ({ ...x, targets: upd(x.targets, t.id, { name: e.target.value }) }))} />
                    <button type="button" className="p27-x" aria-label="Delete" onClick={() => setM(x => ({ ...x, targets: x.targets.filter(y => y.id !== t.id) }))}><X className="h-3.5 w-3.5" /></button>
                  </div>
                  <div className="r2">
                    <label><span>Saved</span><Money$ value={t.saved} cur={cur} label="Saved so far" onChange={n => setM(x => ({ ...x, targets: upd(x.targets, t.id, { saved: n }) }))} /></label>
                    <label><span>Goal</span><Money$ value={t.target} cur={cur} label="Target amount" onChange={n => setM(x => ({ ...x, targets: upd(x.targets, t.id, { target: n }) }))} /></label>
                  </div>
                  <i className="bar"><u style={{ width: on ? `${p}%` : 0 }} /></i>
                </li>
              );
            })}
          </ul>
          <div className="pm-add3">
            <input className="p27-input" value={tn} onChange={e => setTn(e.target.value)} placeholder="e.g. Tuition fees" aria-label="New saving target" maxLength={60} onKeyDown={e => e.key === 'Enter' && addTarget()} />
            <input className="p27-input amt" value={tt} onChange={e => setTt(e.target.value)} placeholder="Amount" inputMode="decimal" aria-label="Target amount" onKeyDown={e => e.key === 'Enter' && addTarget()} />
            <button type="button" className="p27-addbtn" onClick={addTarget} disabled={!tn.trim()}><Plus className="h-4 w-4" /> Add</button>
          </div>
          {months > 0 && <p className="pm-note">At {cur}{fmt(m.saving)} a month, everything above takes about <b>{months} months</b>.</p>}
        </section>

        <section className="pm-card" data-testid="pm-subs">
          <h4><span className="p27-sq" /> Cancel unused subscriptions</h4>
          {m.subs.length === 0 && <p className="p27-empty">List what you pay for each month, then mark what to cancel.</p>}
          <ul className="pm-subs">
            {m.subs.map(s => (
              <li key={s.id} className={s.cancel ? 'cancel' : ''}>
                <input className="p27-goaltext" value={s.name} aria-label="Subscription" onChange={e => setM(x => ({ ...x, subs: upd(x.subs, s.id, { name: e.target.value }) }))} />
                <Money$ value={s.cost} cur={cur} label="Cost per month" onChange={n => setM(x => ({ ...x, subs: upd(x.subs, s.id, { cost: n }) }))} />
                <button type="button" className={`pm-toggle ${s.cancel ? 'on' : ''}`} aria-pressed={!!s.cancel} onClick={() => setM(x => ({ ...x, subs: upd(x.subs, s.id, { cancel: !s.cancel }) }))}>{s.cancel ? 'Cancel' : 'Keep'}</button>
                <button type="button" className="p27-x" aria-label="Delete" onClick={() => setM(x => ({ ...x, subs: x.subs.filter(y => y.id !== s.id) }))}><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
          <div className="pm-add3">
            <input className="p27-input" value={sn} onChange={e => setSn(e.target.value)} placeholder="e.g. Netflix" aria-label="New subscription" maxLength={40} onKeyDown={e => e.key === 'Enter' && addSub()} />
            <input className="p27-input amt" value={sc} onChange={e => setSc(e.target.value)} placeholder="Per month" inputMode="decimal" aria-label="Monthly cost" onKeyDown={e => e.key === 'Enter' && addSub()} />
            <button type="button" className="p27-addbtn" onClick={() => addSub()} disabled={!sn.trim()}><Plus className="h-4 w-4" /> Add</button>
          </div>
          <Suggest items={SUB_IDEAS} taken={m.subs.map(s => s.name)} onPick={t => addSub(t, '')} />
          {m.subs.length > 0 && (
            <div className="pm-subs-sum"><span>Paying now <b>{cur}{fmt(subsTotal)}</b>/mo</span><span className="save">Cancelling saves <b>{cur}{fmt(cancelYear)}</b> a year</span></div>
          )}
        </section>

        <section className="pm-card" data-testid="pm-budget">
          <h4><span className="p27-sq" /> A simple monthly budget</h4>
          <div className="pm-stack" aria-label="Budget split">
            {m.budget.filter(b => b.amount > 0).map((b, i) => <span key={b.id} style={{ width: on ? `${(b.amount / denom) * 100}%` : 0, background: BCOL[i % BCOL.length] }} title={`${b.name}: ${cur}${fmt(b.amount)}`} />)}
          </div>
          <div className={`pm-left ${left < 0 ? 'over' : ''}`}>
            {m.income <= 0 ? 'Add your monthly income above to see what is left.' : left >= 0 ? <>Left to assign <b>{cur}{fmt(left)}</b></> : <>Over budget by <b>{cur}{fmt(-left)}</b></>}
          </div>
          <ul className="pm-lines">
            {m.budget.map((b, i) => (
              <li key={b.id}>
                <span className="dot" style={{ background: BCOL[i % BCOL.length] }} />
                <input className="p27-goaltext" value={b.name} aria-label="Budget line" onChange={e => setM(x => ({ ...x, budget: upd(x.budget, b.id, { name: e.target.value }) }))} />
                <Money$ value={b.amount} cur={cur} label="Amount" onChange={n => setM(x => ({ ...x, budget: upd(x.budget, b.id, { amount: n }) }))} />
                <button type="button" className="p27-x" aria-label="Delete" onClick={() => setM(x => ({ ...x, budget: x.budget.filter(y => y.id !== b.id) }))}><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
          <div className="pm-add3">
            <input className="p27-input" value={bn} onChange={e => setBn(e.target.value)} placeholder="e.g. Rent" aria-label="New budget line" maxLength={40} onKeyDown={e => e.key === 'Enter' && addLine()} />
            <input className="p27-input amt" value={ba} onChange={e => setBa(e.target.value)} placeholder="Amount" inputMode="decimal" aria-label="Budget amount" onKeyDown={e => e.key === 'Enter' && addLine()} />
            <button type="button" className="p27-addbtn" onClick={() => addLine()} disabled={!bn.trim()}><Plus className="h-4 w-4" /> Add</button>
          </div>
          <Suggest items={BUDGET_IDEAS} taken={m.budget.map(b => b.name)} onPick={t => addLine(t, '')} />
        </section>
      </div>
    </div>
  );
}

/* ══ 07 · Personal growth list ════════════════════════════════════════════ */
const SKILL_IDEAS = ['Academic writing', 'Public speaking', 'Python', 'A Nordic language', 'Time management'];
const IMPROVE_IDEAS = ['Sleep on time', 'Stay calm under pressure', 'Finish what I start', 'Speak up more'];
const BOUND_IDEAS = ['Say no without guilt', 'No phone during study', 'Protect my sleep', 'Limit social media'];
const SPINE = ['#3D6FB5', '#2F7A55', '#B8862B', '#8A5AB8', '#C2507A', '#4E8E96', '#D26A2E', '#7B6B4F'];
const NEXT: Record<Book['status'], Book['status']> = { to: 'reading', reading: 'done', done: 'to' };
const STATUS_LABEL: Record<Book['status'], string> = { to: 'To read', reading: 'Reading', done: 'Read' };

export function GrowthStep({ ex, set }: { ex: Extra; set: SetExtra }) {
  const g = ex.growth;
  const [ref, on] = useReveal<HTMLDivElement>();
  const setG = (f: (g: Growth) => Growth) => set(e => ({ ...e, growth: f(e.growth) }));
  const avg = g.skills.length ? Math.round(g.skills.reduce((a, s) => a + s.pct, 0) / g.skills.length) : 0;
  const read = g.books.filter(b => b.status === 'done').length;
  const imp = g.improve.filter(i => i.done).length;
  const av = useCountUp(avg, on), rd = useCountUp(read, on), im = useCountUp(imp, on);
  const [ba, setBa] = useState('');
  const addBook = (t: string) => { if (!t.trim()) return; setG(x => ({ ...x, books: [...x.books, { id: uid(), text: t.trim(), author: ba.trim() || undefined, status: 'to' }] })); setBa(''); };
  const sh = useMemo(() => g.books, [g.books]);
  return (
    <div className="pm" ref={ref}>
      <div className="pm-growth-stats">
        <div className="vb-stat" style={{ ['--t' as any]: '#2F7A55' }}><span className="vb-stat-ico"><Sparkles className="h-4 w-4" /></span><b>{av}%</b><span>Skill progress</span></div>
        <div className="vb-stat" style={{ ['--t' as any]: '#3D6FB5' }}><span className="vb-stat-ico"><BookOpen className="h-4 w-4" /></span><b>{rd}<small>/{g.books.length}</small></b><span>Books read</span></div>
        <div className="vb-stat" style={{ ['--t' as any]: '#B8862B' }}><span className="vb-stat-ico"><Check className="h-4 w-4" /></span><b>{im}<small>/{g.improve.length}</small></b><span>Improved</span></div>
        <div className="vb-stat" style={{ ['--t' as any]: '#8A5AB8' }}><span className="vb-stat-ico"><Shield className="h-4 w-4" /></span><b>{g.bounds.length}</b><span>Boundaries</span></div>
      </div>
      <div className="pm-grid2">
        <section className="pm-card" data-testid="pg-skills">
          <h4><span className="p27-sq" /> Skills to learn <em>{g.skills.length || ''}</em></h4>
          {g.skills.length === 0 && <p className="p27-empty">What do you want to be able to do by December?</p>}
          <ul className="pm-skills">
            {g.skills.map(s => (
              <li key={s.id}>
                <div className="r1">
                  <input className="p27-goaltext" value={s.text} aria-label="Skill" onChange={e => setG(x => ({ ...x, skills: upd(x.skills, s.id, { text: e.target.value }) }))} />
                  <b>{s.pct}%</b>
                  <button type="button" className="p27-x" aria-label="Delete" onClick={() => setG(x => ({ ...x, skills: x.skills.filter(y => y.id !== s.id) }))}><X className="h-3.5 w-3.5" /></button>
                </div>
                <input type="range" min={0} max={100} step={5} value={s.pct} aria-label={`${s.text} progress`} className="pm-range" style={{ ['--v' as any]: `${s.pct}%` }}
                  onChange={e => setG(x => ({ ...x, skills: upd(x.skills, s.id, { pct: parseInt(e.target.value, 10) }) }))} />
              </li>
            ))}
          </ul>
          <AddRow label="Skill to learn" placeholder="e.g. Academic writing" onAdd={t => setG(x => ({ ...x, skills: [...x.skills, { id: uid(), text: t, pct: 0 }] }))} />
          <Suggest items={SKILL_IDEAS} taken={g.skills.map(s => s.text)} onPick={t => setG(x => ({ ...x, skills: [...x.skills, { id: uid(), text: t, pct: 0 }] }))} />
        </section>

        <section className="pm-card" data-testid="pg-books">
          <h4><span className="p27-sq" /> Books to read <em>{g.books.length || ''}</em></h4>
          {sh.length > 0 && (
            <div className="pm-shelf" aria-hidden="true">
              {sh.map((b, i) => (
                <span key={b.id} className={`spine ${b.status}`} style={{ background: SPINE[hash(b.text) % SPINE.length], height: 70 + (hash(b.id) % 5) * 9, animationDelay: `${i * 60}ms` }}><i>{b.text}</i></span>
              ))}
            </div>
          )}
          {g.books.length === 0 && <p className="p27-empty">Build your shelf. Each book you add stands on it.</p>}
          <ul className="p27-goallist">
            {g.books.map(b => (
              <Row key={b.id} done={b.status === 'done'} text={b.text} onText={v => setG(x => ({ ...x, books: upd(x.books, b.id, { text: v }) }))}
                onDelete={() => setG(x => ({ ...x, books: x.books.filter(y => y.id !== b.id) }))}
                extra={<button type="button" className={`pm-status ${b.status}`} onClick={() => setG(x => ({ ...x, books: upd(x.books, b.id, { status: NEXT[b.status] }) }))} title="Tap to change">{STATUS_LABEL[b.status]}</button>} />
            ))}
          </ul>
          <div className="pm-add3">
            <AddRowInline placeholder="Book title" onAdd={addBook} author={ba} setAuthor={setBa} />
          </div>
        </section>

        <section className="pm-card" data-testid="pg-improve">
          <h4><span className="p27-sq" /> Things to improve <em>{g.improve.length || ''}</em></h4>
          {g.improve.length === 0 && <p className="p27-empty">Be kind to yourself and be specific.</p>}
          <ul className="p27-goallist">
            {g.improve.map(i => <Row key={i.id} done={i.done} text={i.text} onTick={() => setG(x => ({ ...x, improve: upd(x.improve, i.id, { done: !i.done }) }))}
              onText={v => setG(x => ({ ...x, improve: upd(x.improve, i.id, { text: v }) }))} onDelete={() => setG(x => ({ ...x, improve: x.improve.filter(y => y.id !== i.id) }))} />)}
          </ul>
          <AddRow label="Thing to improve" placeholder="e.g. Sleep before midnight" onAdd={t => setG(x => ({ ...x, improve: [...x.improve, { id: uid(), text: t }] }))} />
          <Suggest items={IMPROVE_IDEAS} taken={g.improve.map(i => i.text)} onPick={t => setG(x => ({ ...x, improve: [...x.improve, { id: uid(), text: t }] }))} />
        </section>

        <section className="pm-card" data-testid="pg-bounds">
          <h4><span className="p27-sq" /> Boundaries to set <em>{g.bounds.length || ''}</em></h4>
          {g.bounds.length === 0 && <p className="p27-empty">What will you protect this year?</p>}
          <ul className="pm-bounds">
            {g.bounds.map(b => (
              <li key={b.id}>
                <span className="q" aria-hidden="true">“</span>
                <input className="p27-goaltext" value={b.text} aria-label="Boundary" onChange={e => setG(x => ({ ...x, bounds: upd(x.bounds, b.id, { text: e.target.value }) }))} />
                <button type="button" className="p27-x" aria-label="Delete" onClick={() => setG(x => ({ ...x, bounds: x.bounds.filter(y => y.id !== b.id) }))}><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
          <AddRow label="Boundary" placeholder="e.g. No phone after 10 pm" onAdd={t => setG(x => ({ ...x, bounds: [...x.bounds, { id: uid(), text: t }] }))} />
          <Suggest items={BOUND_IDEAS} taken={g.bounds.map(b => b.text)} onPick={t => setG(x => ({ ...x, bounds: [...x.bounds, { id: uid(), text: t }] }))} />
        </section>
      </div>
    </div>
  );
}

/** Book entry: title plus an optional author. */
function AddRowInline({ placeholder, onAdd, author, setAuthor }: { placeholder: string; onAdd: (t: string) => void; author: string; setAuthor: (v: string) => void }) {
  const [t, setT] = useState('');
  const submit = () => { if (!t.trim()) return; onAdd(t); setT(''); };
  return (
    <>
      <input className="p27-input" value={t} onChange={e => setT(e.target.value)} placeholder={placeholder} aria-label="Book title" maxLength={120} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), submit())} />
      <input className="p27-input amt" value={author} onChange={e => setAuthor(e.target.value)} placeholder="Author" aria-label="Author" maxLength={60} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), submit())} />
      <button type="button" className="p27-addbtn" onClick={submit} disabled={!t.trim()}><Plus className="h-4 w-4" /> Add</button>
    </>
  );
}
