/* planner-v1 */
import React, { useMemo, useState } from 'react';
import { CalendarDays, BarChart3, SlidersHorizontal, ChevronDown, Plus, Minus, Check as CheckIcon, Target, Pencil } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  C, H, Card, NavBar, Seg, useSaved, usePg, useFin, money, pct, addMonths, monthLabel, monthStart, monthEnd, yearStart, yearEnd, todayStr, parse, MONTHS, dnum, HEAD_FONT,
  type Boot, type Tx, type Fund,
} from './shared';
import { TxDialog, FundDialog, INCOME_CATS, EXPENSE_CATS, PrimaryBtn } from './dialogs';

const CAT_COLORS: Record<string, string> = {
  Salary: '#74CDB1', 'Side income': '#6E8FE0', Gifts: '#E48FA8', Interest: '#DFC05A',
  Housing: '#C5B79E', Groceries: '#A7C497', Transportation: '#9DB8D6', Leisure: '#E7A790',
};
const PALETTE = ['#8FB8A8', '#B7A3D9', '#E6B86A', '#D98B8B', '#7FB0C9', '#C9A27E', '#A3B97A', '#D7A0C4'];
export function catColor(name: string) {
  if (CAT_COLORS[name]) return CAT_COLORS[name];
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length];
}
const FUND_COLORS = ['#6E8FE0', '#74CDB1', '#E6B86A', '#B7A3D9', '#E48FA8', '#9DB8D6'];
const DEBT_COLORS = ['#E8A890', '#EE8686', '#E6B86A', '#B7A3D9', '#C9A27E', '#9DB8D6'];

function group(items: { key: string; value: number }[]) {
  const m = new Map<string, number>(); items.forEach(i => m.set(i.key, (m.get(i.key) ?? 0) + i.value));
  return [...m.entries()].map(([name, value]) => ({ name, value })).filter(x => x.value > 0).sort((a, b) => b.value - a.value);
}

function Donut({ slices, size = 128, stroke = 18, label, value, empty }: { slices: { value: number; color: string; name: string }[]; size?: number; stroke?: number; label: string; value: string; empty: string }) {
  const total = slices.reduce((a, s) => a + s.value, 0); const r = (size - stroke) / 2; const circ = 2 * Math.PI * r; let acc = 0;
  return (
    <div className="relative mx-auto shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label} ${value}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C.track} strokeWidth={stroke} />
        {total > 0 && slices.map((s, i) => {
          const len = (s.value / total) * circ; const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke} strokeDasharray={`${Math.max(0, len - (slices.length > 1 ? 1.5 : 0))} ${circ}`} strokeDashoffset={-acc}><title>{`${s.name}: ${s.value}`}</title></circle>;
          acc += len; return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
        <span className="text-[11px] font-semibold" style={{ color: C.muted }}>{total > 0 ? label : empty}</span>
        {total > 0 && <span className="mt-0.5 max-w-full truncate text-[17px] font-bold leading-tight" style={{ color: C.ink }}>{value}</span>}
      </div>
    </div>
  );
}

function Legend({ rows, cur, total }: { rows: { name: string; value: number; color: string }[]; cur: string; total: number }) {
  return (
    <ul className="mt-3 space-y-1.5 border-t pt-3" style={{ borderColor: C.line }}>
      {rows.slice(0, 4).map(r => (
        <li key={r.name} className="flex items-center gap-2 text-[13px]">
          <i className="block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
          <span className="min-w-0 flex-1 truncate" style={{ color: C.ink }}>{r.name}</span>
          <span className="shrink-0 font-bold tabular-nums" style={{ color: C.ink }}>{money(r.value, cur)}</span>
          <span className="w-9 shrink-0 text-right tabular-nums" style={{ color: C.muted }}>{pct(r.value, total)}%</span>
        </li>
      ))}
      {rows.length > 4 && <li className="text-xs" style={{ color: C.muted }}>+ {rows.length - 4} more</li>}
    </ul>
  );
}

function Mini({ title, children, onGear, testid, gearLabel }: { title: string; children: React.ReactNode; onGear: () => void; testid: string; gearLabel: string }) {
  return (
    <Card className="min-w-0 p-4" data-testid={testid}>
      <div className="mb-3 flex items-center justify-between"><H className="text-[17px]">{title}</H>
        <button type="button" onClick={onGear} aria-label={gearLabel} data-testid={`${testid}-gear`} className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ background: C.cream, color: C.tanDark }}><SlidersHorizontal className="h-4 w-4" /></button></div>
      {children}
    </Card>
  );
}

function ListDialog({ title, items, cur, onClose, onEdit, onAdd }: { title: string; items: Tx[]; cur: string; onClose: () => void; onEdit: (t: Tx) => void; onAdd: () => void }) {
  const sum = items.reduce((a, t) => a + t.amount, 0);
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-lg overflow-x-hidden rounded-[22px]" data-testid="dialog-txlist">
        <DialogHeader><DialogTitle style={{ fontFamily: HEAD_FONT, color: C.ink }}>{title} <span className="text-sm font-semibold" style={{ color: C.muted }}>· {money(sum, cur)}</span></DialogTitle></DialogHeader>
        <ul className="max-h-[55vh] overflow-y-auto">
          {items.length === 0 && <li className="py-6 text-center text-sm" style={{ color: C.faint }}>Nothing yet.</li>}
          {[...items].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).map(t => (
            <li key={t.id}><button type="button" onClick={() => onEdit(t)} className="flex min-h-[48px] w-full items-center gap-3 border-b py-1.5 text-left" style={{ borderColor: C.line }}>
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold" style={{ color: C.ink }}>{t.title}</span><span className="block text-xs" style={{ color: C.muted }}>{MONTHS[parse(t.date).getMonth()].slice(0, 3)} {dnum(t.date)} · {t.category}{t.kind === 'bill' ? (t.paid ? ' · Paid' : ' · To pay') : ''}</span></span>
              <span className="shrink-0 text-[15px] font-bold tabular-nums" style={{ color: t.kind === 'income' ? '#2F7452' : '#B9503A' }}>{t.kind === 'income' ? '+' : '−'}{money(t.amount, cur).replace('−', '')}</span>
            </button></li>
          ))}
        </ul>
        <div className="flex justify-end"><PrimaryBtn onClick={onAdd}><Plus className="mr-1 h-4 w-4" />Add</PrimaryBtn></div>
      </DialogContent>
    </Dialog>
  );
}

function FundsManager({ kind, funds, cur, onClose, onEdit, onAdd }: { kind: Fund['kind']; funds: Fund[]; cur: string; onClose: () => void; onEdit: (f: Fund) => void; onAdd: () => void }) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md overflow-x-hidden rounded-[22px]" data-testid="dialog-funds">
        <DialogHeader><DialogTitle style={{ fontFamily: HEAD_FONT, color: C.ink }}>{kind === 'saving' ? 'Savings goals' : 'Debts'}</DialogTitle></DialogHeader>
        <ul className="max-h-[50vh] overflow-y-auto">
          {funds.length === 0 && <li className="py-6 text-center text-sm" style={{ color: C.faint }}>{kind === 'saving' ? 'No savings goals yet.' : 'No debts. Nice.'}</li>}
          {funds.map(f => (
            <li key={f.id}><button type="button" onClick={() => onEdit(f)} data-testid={`fund-${f.id}`} className="flex min-h-[52px] w-full items-center gap-3 border-b py-2 text-left" style={{ borderColor: C.line }}>
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold" style={{ color: C.ink }}>{f.name}</span>
                <span className="block text-xs" style={{ color: C.muted }}>{kind === 'saving' ? `${money(f.current, cur)} of ${money(f.total, cur)}` : `${money(f.current, cur)} paid of ${money(f.total, cur)}`}</span></span>
              <Pencil className="h-4 w-4 shrink-0" style={{ color: C.muted }} />
            </button></li>
          ))}
        </ul>
        <div className="flex justify-end"><PrimaryBtn onClick={onAdd} data-testid="fund-add"><Plus className="mr-1 h-4 w-4" />{kind === 'saving' ? 'Add goal' : 'Add debt'}</PrimaryBtn></div>
      </DialogContent>
    </Dialog>
  );
}

function TxRow({ t, cur, onOpen, onPaid }: { t: Tx; cur: string; onOpen: () => void; onPaid: (v: boolean) => void }) {
  const sub = `${MONTHS[parse(t.date).getMonth()].slice(0, 3)} ${dnum(t.date)} · ${t.kind === 'bill' ? (t.paid ? 'Paid' : 'To pay') : t.category}`;
  return (
    <li className="flex min-h-[52px] items-center gap-3 border-b py-1.5 last:border-b-0" style={{ borderColor: C.line }} data-testid={`tx-${t.id}`}>
      {t.kind === 'bill' ? (
        <button type="button" role="checkbox" aria-checked={t.paid} aria-label={`${t.paid ? 'Mark unpaid' : 'Mark paid'}: ${t.title}`} onClick={() => onPaid(!t.paid)} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-[1.5px]" style={{ background: t.paid ? C.green : '#fff', borderColor: t.paid ? C.green : '#CFC7B6' }}>{t.paid && <CheckIcon className="h-3.5 w-3.5 text-white" />}</button>
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: t.kind === 'income' ? '#E4F1EA' : '#FBE6E1', color: t.kind === 'income' ? '#2F7452' : '#C4553A' }}>{t.kind === 'income' ? <Plus className="h-4 w-4" /> : <Minus className="h-4 w-4" />}</span>
      )}
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left" aria-label={`Edit ${t.title}`}><span className="block truncate text-[15px] font-bold" style={{ color: C.ink }}>{t.title}</span><span className="block truncate text-xs" style={{ color: C.muted }}>{sub}</span></button>
      <span className="shrink-0 text-[15px] font-bold tabular-nums" style={{ color: t.kind === 'income' ? '#2F7452' : t.kind === 'bill' ? C.ink : '#B9503A' }}>{t.kind === 'income' ? '+' : t.kind === 'expense' ? '−' : ''}{money(t.amount, cur)}</span>
    </li>
  );
}

export function Finance({ boot, date, setDate }: { boot: Boot; date: string; setDate: (d: string) => void }) {
  const pg = usePg(); const cur = boot.prefs.currency;
  const [mode, setMode] = useSaved<'month' | 'year'>('pg-mode-finance', 'month', ['month', 'year']);
  const month = mode === 'month';
  const [from, to] = month ? [monthStart(date), monthEnd(date)] : [yearStart(date), yearEnd(date)];
  const { data, isError } = useFin(from, to);
  const tx = data?.tx ?? []; const funds = data?.funds ?? [];
  const [txDlg, setTxDlg] = useState<{ kind: Tx['kind']; tx?: Tx } | null>(null);
  const [list, setList] = useState<Tx['kind'] | null>(null);
  const [fundsDlg, setFundsDlg] = useState<Fund['kind'] | null>(null);
  const [fundDlg, setFundDlg] = useState<{ kind: Fund['kind']; fund?: Fund } | null>(null);

  const incomeTx = tx.filter(t => t.kind === 'income');
  const spent = tx.filter(t => t.kind === 'expense' || (t.kind === 'bill' && t.paid));
  const bills = tx.filter(t => t.kind === 'bill');
  const unpaid = bills.filter(t => !t.paid);
  const income = incomeTx.reduce((a, t) => a + t.amount, 0); const expenses = spent.reduce((a, t) => a + t.amount, 0); const stillToPay = unpaid.reduce((a, t) => a + t.amount, 0);
  const balance = income - expenses;
  const incCats = group(incomeTx.map(t => ({ key: t.category, value: t.amount }))).map(c => ({ ...c, color: catColor(c.name) }));
  const expCats = group(spent.map(t => ({ key: t.category, value: t.amount }))).map(c => ({ ...c, color: catColor(c.name) }));
  const savings = funds.filter(f => f.kind === 'saving'); const debts = funds.filter(f => f.kind === 'debt');
  const saved = savings.reduce((a, f) => a + f.current, 0); const goal = savings.reduce((a, f) => a + f.total, 0);
  const savRows = savings.filter(f => f.current > 0).map((f, i) => ({ name: f.name, value: f.current, color: FUND_COLORS[i % FUND_COLORS.length] }));
  const owed = debts.reduce((a, f) => a + f.total, 0); const paidOff = debts.reduce((a, f) => a + Math.min(f.current, f.total), 0); const remaining = Math.max(0, owed - paidOff);
  const debtRows = debts.map((f, i) => ({ name: f.name, value: Math.max(0, f.total - f.current), color: DEBT_COLORS[i % DEBT_COLORS.length] })).filter(r => r.value > 0);
  const cats = useMemo(() => ({ income: Array.from(new Set([...INCOME_CATS, ...incomeTx.map(t => t.category)])), expense: Array.from(new Set([...EXPENSE_CATS, ...tx.filter(t => t.kind !== 'income').map(t => t.category)])) }), [tx]); // eslint-disable-line react-hooks/exhaustive-deps
  const byMonth = Array.from({ length: 12 }, (_, i) => {
    const key = `${date.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`;
    const inc = tx.filter(t => t.kind === 'income' && t.date.startsWith(key)).reduce((a, t) => a + t.amount, 0);
    const exp = tx.filter(t => (t.kind === 'expense' || (t.kind === 'bill' && t.paid)) && t.date.startsWith(key)).reduce((a, t) => a + t.amount, 0);
    return { inc, exp };
  });
  const barMax = Math.max(1, ...byMonth.flatMap(m => [m.inc, m.exp]));
  const itemsOf = (k: Tx['kind']) => tx.filter(t => t.kind === k);
  const recent = (k: Tx['kind']) => [...itemsOf(k)].sort((a, b) => (k === 'bill' ? Number(a.paid) - Number(b.paid) || a.date.localeCompare(b.date) : b.date.localeCompare(a.date)) || b.id - a.id).slice(0, 4);
  if (isError) return <Card className="p-6 text-sm" style={{ color: C.muted }}>Could not load. Check your connection and refresh.</Card>;

  const saveTx = (kind: Tx['kind'], t?: Tx) => (v: Record<string, unknown>) => (t ? pg.editTx(t.id, v) : pg.addTx(v));

  return (
    <div className="space-y-4" data-testid="pg-finance">
      <NavBar testid="fin-nav" label={month ? monthLabel(date) : date.slice(0, 4)} date={date} onPick={setDate}
        onPrev={() => setDate(month ? addMonths(date, -1) : `${Number(date.slice(0, 4)) - 1}${date.slice(4)}`)} onNext={() => setDate(month ? addMonths(date, 1) : `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`)}
        mode={mode} onMode={setMode} modes={[{ id: 'month', label: 'Month', icon: <CalendarDays className="h-4 w-4" /> }, { id: 'year', label: 'Year', icon: <BarChart3 className="h-4 w-4" /> }]}
        thisLabel={month ? 'This month' : 'This year'} onThis={() => setDate(todayStr())}
        right={<label className="relative flex min-h-[40px] items-center rounded-xl px-3 text-base font-bold" style={{ background: C.cream, color: C.ink }}>
          <span aria-hidden>{cur}</span><ChevronDown className="ml-1 h-4 w-4" style={{ color: C.muted }} />
          <select value={cur} onChange={e => pg.setPrefs({ currency: e.target.value })} aria-label="Currency" data-testid="currency" className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
            {['৳', '$', '€', '£', '₹', '¥'].map(c => <option key={c} value={c}>{c}</option>)}
          </select></label>} />

      <div className="grid grid-cols-2 overflow-hidden rounded-[22px] border bg-white sm:grid-cols-4" style={{ borderColor: C.line }} data-testid="fin-strip">
        {[
          { k: 'balance', l: 'Balance', v: balance, hi: true }, { k: 'income', l: 'Income', v: income, open: 'income' as const },
          { k: 'expenses', l: 'Expenses', v: expenses, open: 'expense' as const }, { k: 'still', l: 'Still to pay', v: stillToPay, open: 'bill' as const },
        ].map((c, i) => {
          const Tag: any = c.open ? 'button' : 'div';
          return (
            <Tag key={c.k} {...(c.open ? { type: 'button', onClick: () => setList(c.open!), 'aria-label': `See ${c.l}` } : {})} data-testid={`fin-${c.k}`}
              className={`relative flex flex-col justify-center px-4 py-3 text-left ${i % 2 === 1 ? 'border-l' : ''} ${i >= 2 ? 'border-t sm:border-t-0' : ''} ${i >= 1 ? 'sm:border-l' : ''}`} style={{ borderColor: C.line, background: c.hi ? C.tan : '#fff' }}>
              <span className="text-xs font-bold" style={{ color: c.hi ? '#4A3F2B' : C.muted }}>{c.l}</span>
              <span className="text-[22px] font-medium leading-tight tabular-nums sm:text-[26px]" style={{ color: c.hi && balance < 0 ? '#8F2E1B' : C.ink, fontFamily: HEAD_FONT }} data-testid={`fin-${c.k}-value`}>{money(c.v, cur)}</span>
              {c.open && <ChevronDown className="absolute right-3 top-3 h-4 w-4" style={{ color: C.muted }} />}
            </Tag>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Mini title="Income by category" testid="mini-income" onGear={() => setList('income')} gearLabel="See all income">
          <Donut slices={incCats} label="Received" value={money(income, cur)} empty="No income" /><Legend rows={incCats} cur={cur} total={income} />
        </Mini>
        <Mini title="Expenses by category" testid="mini-expenses" onGear={() => setList('expense')} gearLabel="See all expenses">
          <Donut slices={expCats} label="Spent" value={money(expenses, cur)} empty="No expenses" /><Legend rows={expCats} cur={cur} total={expenses} />
        </Mini>
        <Mini title="Savings" testid="mini-savings" onGear={() => setFundsDlg('saving')} gearLabel="Manage savings goals">
          <Donut slices={savRows} label="Saved" value={money(saved, cur)} empty={savings.length ? 'Nothing saved' : 'No goals yet'} />
          <Legend rows={savRows} cur={cur} total={saved} />
          {savings.length > 0 ? (
            <div className="mt-3 rounded-xl px-3 py-2" style={{ background: C.cream }} data-testid="saving-goal"><div className="flex items-center gap-2 text-[13px] font-bold" style={{ color: C.ink }}><Target className="h-4 w-4" style={{ color: C.tanDark }} /><span>Goal {money(goal, cur)}</span><span className="ml-auto">{pct(saved, goal)}%</span></div>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full" style={{ background: C.track }}><i className="block h-full rounded-full" style={{ width: `${Math.min(100, pct(saved, goal))}%`, background: C.tan }} /></span></div>
          ) : <button type="button" onClick={() => setFundDlg({ kind: 'saving' })} className="mt-3 min-h-[40px] w-full rounded-xl text-sm font-bold" style={{ background: C.cream, color: C.tanDark }}>+ Add a savings goal</button>}
        </Mini>
        <Mini title="Debts" testid="mini-debts" onGear={() => setFundsDlg('debt')} gearLabel="Manage debts">
          <Donut slices={debtRows} label="Remaining" value={money(remaining, cur)} empty={debts.length ? 'All paid off' : 'No debts'} />
          <Legend rows={debtRows} cur={cur} total={remaining} />
          {debts.length > 0 ? (
            <div className="mt-3 rounded-xl px-3 py-2" style={{ background: C.cream }} data-testid="debt-paid"><div className="flex items-center gap-2 text-[13px] font-bold" style={{ color: C.ink }}><CheckIcon className="h-4 w-4" style={{ color: C.tanDark }} /><span>Paid off {money(paidOff, cur)}</span><span className="ml-auto">{pct(paidOff, owed)}%</span></div>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full" style={{ background: C.track }}><i className="block h-full rounded-full" style={{ width: `${Math.min(100, pct(paidOff, owed))}%`, background: C.green }} /></span></div>
          ) : <button type="button" onClick={() => setFundDlg({ kind: 'debt' })} className="mt-3 min-h-[40px] w-full rounded-xl text-sm font-bold" style={{ background: C.cream, color: C.tanDark }}>+ Add a debt</button>}
        </Mini>
      </div>

      {month ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3" data-testid="fin-lists">
          {([['income', 'Income'], ['bill', 'Bills'], ['expense', 'Expenses']] as [Tx['kind'], string][]).map(([k, title]) => (
            <Card key={k} className="min-w-0 p-4" data-testid={`list-${k}`}>
              <div className="flex items-center justify-between"><H className="text-xl">{title}</H><button type="button" onClick={() => setTxDlg({ kind: k })} aria-label={`Add ${title.toLowerCase()}`} data-testid={`add-${k}`} className="flex h-9 w-9 items-center justify-center rounded-full text-xl" style={{ background: C.cream, color: C.tanDark }}>+</button></div>
              <ul className="mt-2">
                {itemsOf(k).length === 0 && <li className="py-5 text-center text-sm" style={{ color: C.faint }}>Nothing this month.</li>}
                {recent(k).map(t => <TxRow key={t.id} t={t} cur={cur} onOpen={() => setTxDlg({ kind: k, tx: t })} onPaid={v => pg.editTx(t.id, { paid: v })} />)}
              </ul>
              {itemsOf(k).length > 4 && <button type="button" onClick={() => setList(k)} className="mt-2 min-h-[36px] text-sm font-bold" style={{ color: C.tanDark }}>See all {itemsOf(k).length}</button>}
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-4 sm:p-5" data-testid="fin-year">
          <div className="flex flex-wrap items-center justify-between gap-2"><H className="text-[22px]">Month by month</H>
            <span className="flex items-center gap-3 text-xs font-semibold" style={{ color: C.muted }}><span className="flex items-center gap-1.5"><i className="block h-2.5 w-2.5 rounded-sm" style={{ background: '#74CDB1' }} />Income</span><span className="flex items-center gap-1.5"><i className="block h-2.5 w-2.5 rounded-sm" style={{ background: C.tan }} />Spent</span></span></div>
          <div className="mt-4 flex h-44 items-end gap-1.5 sm:gap-3">
            {byMonth.map((m, i) => (
              <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${MONTHS[i]}: income ${money(m.inc, cur)}, spent ${money(m.exp, cur)}`}>
                <div className="flex h-full w-full items-end justify-center gap-[3px]">
                  <i className="block w-1/2 max-w-[18px] rounded-t" style={{ height: `${(m.inc / barMax) * 100}%`, background: '#74CDB1', minHeight: m.inc ? 3 : 0 }} />
                  <i className="block w-1/2 max-w-[18px] rounded-t" style={{ height: `${(m.exp / barMax) * 100}%`, background: C.tan, minHeight: m.exp ? 3 : 0 }} />
                </div>
                <span className="text-[10px] font-semibold sm:text-xs" style={{ color: C.muted }}>{MONTHS[i].slice(0, 3)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {txDlg && <TxDialog kind={txDlg.kind} tx={txDlg.tx} cats={txDlg.kind === 'income' ? cats.income : cats.expense} onClose={() => setTxDlg(null)} onSave={saveTx(txDlg.kind, txDlg.tx)} onDelete={txDlg.tx ? () => pg.removeTx(txDlg.tx!.id) : undefined} />}
      {list && <ListDialog title={list === 'income' ? 'Income' : list === 'bill' ? 'Bills' : 'Expenses'} items={list === 'expense' ? [...itemsOf('expense'), ...bills.filter(b => b.paid)] : itemsOf(list)} cur={cur} onClose={() => setList(null)} onEdit={t => { setList(null); setTxDlg({ kind: t.kind, tx: t }); }} onAdd={() => { const k = list; setList(null); setTxDlg({ kind: k }); }} />}
      {fundsDlg && <FundsManager kind={fundsDlg} funds={fundsDlg === 'saving' ? savings : debts} cur={cur} onClose={() => setFundsDlg(null)} onEdit={f => setFundDlg({ kind: f.kind, fund: f })} onAdd={() => setFundDlg({ kind: fundsDlg })} />}
      {fundDlg && <FundDialog kind={fundDlg.kind} fund={fundDlg.fund} onClose={() => setFundDlg(null)} onSave={v => (fundDlg.fund ? pg.editFund(fundDlg.fund.id, v) : pg.addFund(v))} onDelete={fundDlg.fund ? () => pg.removeFund(fundDlg.fund!.id) : undefined} />}
    </div>
  );
}
