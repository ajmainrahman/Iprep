/* planner-v1 */
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { C, HEAD_FONT, WD_SHORT, type Task, type Habit, type Tx, type Fund, todayStr } from './shared';

function Shell({ title, onClose, children, testid }: { title: string; onClose: () => void; children: React.ReactNode; testid: string }) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md overflow-x-hidden rounded-[22px]" data-testid={testid}>
        <DialogHeader><DialogTitle style={{ fontFamily: HEAD_FONT, color: C.ink }}>{title}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
const field = 'mt-1.5 h-11 rounded-xl border-[#E3DCCB] bg-white';
export const PrimaryBtn = ({ children, ...p }: React.ComponentProps<typeof Button>) => <Button type="button" className="h-11 rounded-xl px-5 text-white" style={{ background: C.tanDark }} {...p}>{children}</Button>;
function Actions({ onClose, onSave, onDelete, busy, saveLabel = 'Save', disabled, testid }: { onClose: () => void; onSave: () => void; onDelete?: () => void; busy: boolean; saveLabel?: string; disabled?: boolean; testid: string }) {
  return (
    <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
      {onDelete ? <Button type="button" variant="outline" className="h-11 rounded-xl border-[#F0C9BE] text-[#C4553A]" onClick={onDelete} disabled={busy} data-testid={`${testid}-delete`}>Delete</Button> : <span />}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={onClose}>Cancel</Button>
        <PrimaryBtn onClick={onSave} disabled={busy || disabled} data-testid={`${testid}-save`}>{busy ? 'Saving…' : saveLabel}</PrimaryBtn>
      </div>
    </div>
  );
}

/* ─── Task (planner or work) ───────────────────────────────────────────── */
export function TaskDialog({ kind, date, task, onClose, onSave, onDelete }: {
  kind: 'planner' | 'work'; date: string; task?: Task; onClose: () => void;
  onSave: (v: { kind: 'planner' | 'work'; date: string; time: string | null; title: string }) => Promise<boolean>; onDelete?: () => Promise<boolean>;
}) {
  const [title, setTitle] = useState(task?.title ?? ''); const [time, setTime] = useState(task?.time ?? ''); const [d, setD] = useState(task?.date ?? date); const [busy, setBusy] = useState(false);
  async function save() { if (!title.trim() || busy) return; setBusy(true); const ok = await onSave({ kind, date: d, time: time || null, title: title.trim() }); setBusy(false); if (ok) onClose(); }
  async function del() { if (!onDelete) return; setBusy(true); const ok = await onDelete(); setBusy(false); if (ok) onClose(); }
  return (
    <Shell title={task ? `Edit ${kind === 'work' ? 'work task' : 'task'}` : `New ${kind === 'work' ? 'work task' : 'task'}`} onClose={onClose} testid="dialog-task">
      <div><Label htmlFor="pg-title">What needs doing?</Label><Input id="pg-title" autoFocus value={title} maxLength={200} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} className={field} data-testid="task-title" placeholder={kind === 'work' ? 'e.g. Send the report' : 'e.g. Morning workout'} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="pg-time">Time (optional)</Label><Input id="pg-time" type="time" value={time} onChange={e => setTime(e.target.value)} className={field} data-testid="task-time" /></div>
        <div><Label htmlFor="pg-date">Date</Label><Input id="pg-date" type="date" value={d} onChange={e => e.target.value && setD(e.target.value)} className={field} data-testid="task-date" /></div>
      </div>
      <Actions onClose={onClose} onSave={save} onDelete={task ? del : undefined} busy={busy} disabled={!title.trim()} testid="task" saveLabel={task ? 'Save' : 'Add'} />
    </Shell>
  );
}

/* ─── Habit ────────────────────────────────────────────────────────────── */
export function HabitDialog({ habit, onClose, onSave, onDelete }: { habit?: Habit; onClose: () => void; onSave: (v: { name: string; days: string }) => Promise<boolean>; onDelete?: () => Promise<boolean> }) {
  const [name, setName] = useState(habit?.name ?? ''); const [days, setDays] = useState(habit?.days ?? '0123456'); const [busy, setBusy] = useState(false);
  const toggle = (i: number) => setDays(d => (d.includes(String(i)) ? d.replace(String(i), '') : [...d, String(i)].sort().join('')));
  async function save() { if (!name.trim() || !days || busy) return; setBusy(true); const ok = await onSave({ name: name.trim(), days }); setBusy(false); if (ok) onClose(); }
  async function del() { if (!onDelete || !window.confirm(`Delete "${habit?.name}" and all its ticks?`)) return; setBusy(true); const ok = await onDelete(); setBusy(false); if (ok) onClose(); }
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <Shell title={habit ? 'Edit habit' : 'New habit'} onClose={onClose} testid="dialog-habit">
      <div><Label htmlFor="pg-hname">Habit</Label><Input id="pg-hname" autoFocus value={name} maxLength={60} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} className={field} data-testid="habit-name" placeholder="e.g. Read 20 minutes" /></div>
      <div>
        <Label>Which days?</Label>
        <div className="mt-1.5 flex flex-wrap gap-1.5" data-testid="habit-days">
          {order.map(i => (
            <button key={i} type="button" aria-pressed={days.includes(String(i))} onClick={() => toggle(i)} className="h-10 min-w-[46px] rounded-xl px-2 text-sm font-semibold"
              style={days.includes(String(i)) ? { background: C.tanDark, color: '#fff' } : { background: C.cream, color: C.muted }}>{WD_SHORT[i]}</button>
          ))}
        </div>
      </div>
      <Actions onClose={onClose} onSave={save} onDelete={habit ? del : undefined} busy={busy} disabled={!name.trim() || !days} testid="habit" saveLabel={habit ? 'Save' : 'Add habit'} />
    </Shell>
  );
}

/* ─── Goals (water) ────────────────────────────────────────────────────── */
export function GoalsDialog({ waterGoal, onClose, onSave }: { waterGoal: number; onClose: () => void; onSave: (n: number) => Promise<boolean> }) {
  const [n, setN] = useState(String(waterGoal)); const [busy, setBusy] = useState(false);
  const v = parseInt(n, 10); const ok = v >= 1 && v <= 30;
  async function save() { if (!ok || busy) return; setBusy(true); const r = await onSave(v); setBusy(false); if (r) onClose(); }
  return (
    <Shell title="Daily goals" onClose={onClose} testid="dialog-goals">
      <div><Label htmlFor="pg-water">Glasses of water per day</Label><Input id="pg-water" type="number" min={1} max={30} value={n} onChange={e => setN(e.target.value)} className={field} data-testid="goal-water" /><p className="mt-1.5 text-xs" style={{ color: C.muted }}>Reaching this counts as done in your Day Pulse.</p></div>
      <Actions onClose={onClose} onSave={save} busy={busy} disabled={!ok} testid="goals" />
    </Shell>
  );
}

/* ─── Money: income / expense / bill ───────────────────────────────────── */
export const INCOME_CATS = ['Salary', 'Side income', 'Gifts', 'Interest'];
export const EXPENSE_CATS = ['Housing', 'Groceries', 'Transportation', 'Leisure', 'Health', 'Education', 'Family', 'Bills', 'Eating out', 'Shopping'];
export function TxDialog({ kind, tx, cats, onClose, onSave, onDelete }: {
  kind: Tx['kind']; tx?: Tx; cats: string[]; onClose: () => void;
  onSave: (v: { kind: Tx['kind']; date: string; title: string; category: string; amount: number; paid: boolean }) => Promise<boolean>; onDelete?: () => Promise<boolean>;
}) {
  const [title, setTitle] = useState(tx?.title ?? ''); const [amount, setAmount] = useState(tx ? String(tx.amount) : ''); const [date, setDate] = useState(tx?.date ?? todayStr());
  const [category, setCategory] = useState(tx?.category ?? (kind === 'income' ? 'Salary' : kind === 'bill' ? 'Bills' : 'Groceries')); const [paid, setPaid] = useState(tx?.paid ?? false); const [busy, setBusy] = useState(false);
  const amt = parseFloat(amount); const ok = title.trim() && amt > 0 && category.trim();
  async function save() { if (!ok || busy) return; setBusy(true); const r = await onSave({ kind, date, title: title.trim(), category: category.trim(), amount: amt, paid }); setBusy(false); if (r) onClose(); }
  async function del() { if (!onDelete) return; setBusy(true); const r = await onDelete(); setBusy(false); if (r) onClose(); }
  const label = kind === 'income' ? 'income' : kind === 'bill' ? 'bill' : 'expense';
  return (
    <Shell title={`${tx ? 'Edit' : 'Add'} ${label}`} onClose={onClose} testid="dialog-tx">
      <div><Label htmlFor="pg-ttitle">Name</Label><Input id="pg-ttitle" autoFocus value={title} maxLength={120} onChange={e => setTitle(e.target.value)} className={field} data-testid="tx-title" placeholder={kind === 'income' ? 'e.g. Consulting' : kind === 'bill' ? 'e.g. Home internet' : 'e.g. Theater tickets'} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="pg-amt">Amount</Label><Input id="pg-amt" type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={e => setAmount(e.target.value)} className={field} data-testid="tx-amount" /></div>
        <div><Label htmlFor="pg-tdate">{kind === 'bill' ? 'Due date' : 'Date'}</Label><Input id="pg-tdate" type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className={field} data-testid="tx-date" /></div>
      </div>
      <div>
        <Label htmlFor="pg-cat">Category</Label>
        <Input id="pg-cat" list="pg-cats" value={category} maxLength={40} onChange={e => setCategory(e.target.value)} className={field} data-testid="tx-category" />
        <datalist id="pg-cats">{cats.map(c => <option key={c} value={c} />)}</datalist>
      </div>
      {kind === 'bill' && (
        <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium" style={{ color: C.ink }}>
          <input type="checkbox" checked={paid} onChange={e => setPaid(e.target.checked)} className="h-5 w-5 accent-[#4E9A74]" data-testid="tx-paid" /> Already paid
        </label>
      )}
      <Actions onClose={onClose} onSave={save} onDelete={tx ? del : undefined} busy={busy} disabled={!ok} testid="tx" saveLabel={tx ? 'Save' : 'Add'} />
    </Shell>
  );
}

/* ─── Savings goal / debt ──────────────────────────────────────────────── */
export function FundDialog({ kind, fund, onClose, onSave, onDelete }: {
  kind: Fund['kind']; fund?: Fund; onClose: () => void; onSave: (v: { kind: Fund['kind']; name: string; total: number; current: number }) => Promise<boolean>; onDelete?: () => Promise<boolean>;
}) {
  const [name, setName] = useState(fund?.name ?? ''); const [total, setTotal] = useState(fund ? String(fund.total) : ''); const [current, setCurrent] = useState(fund ? String(fund.current) : '0'); const [busy, setBusy] = useState(false);
  const t = parseFloat(total), c = parseFloat(current || '0'); const ok = name.trim() && t >= 0 && c >= 0 && !isNaN(t) && !isNaN(c);
  async function save() { if (!ok || busy) return; setBusy(true); const r = await onSave({ kind, name: name.trim(), total: t, current: c }); setBusy(false); if (r) onClose(); }
  async function del() { if (!onDelete || !window.confirm(`Delete "${fund?.name}"?`)) return; setBusy(true); const r = await onDelete(); setBusy(false); if (r) onClose(); }
  const sv = kind === 'saving';
  return (
    <Shell title={`${fund ? 'Edit' : 'Add'} ${sv ? 'savings goal' : 'debt'}`} onClose={onClose} testid="dialog-fund">
      <div><Label htmlFor="pg-fname">Name</Label><Input id="pg-fname" autoFocus value={name} maxLength={60} onChange={e => setName(e.target.value)} className={field} data-testid="fund-name" placeholder={sv ? 'e.g. Travel' : 'e.g. Car loan'} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="pg-ftotal">{sv ? 'Target' : 'Total owed'}</Label><Input id="pg-ftotal" type="number" inputMode="decimal" min="0" step="any" value={total} onChange={e => setTotal(e.target.value)} className={field} data-testid="fund-total" /></div>
        <div><Label htmlFor="pg-fcur">{sv ? 'Saved so far' : 'Paid so far'}</Label><Input id="pg-fcur" type="number" inputMode="decimal" min="0" step="any" value={current} onChange={e => setCurrent(e.target.value)} className={field} data-testid="fund-current" /></div>
      </div>
      <Actions onClose={onClose} onSave={save} onDelete={fund ? del : undefined} busy={busy} disabled={!ok} testid="fund" saveLabel={fund ? 'Save' : 'Add'} />
    </Shell>
  );
}
