import React, { useState } from 'react';
import { Check, Plus, X, Image as ImageIcon } from 'lucide-react';

/* ─── Data model for steps 1–3 of the 2027 Reset ───────────────────────── */
export type SectionKey = 'personal' | 'money' | 'career' | 'day';
export interface Goal { id: string; section: SectionKey; text: string; cat?: string; done?: boolean }
export interface VItem { id: string; text: string; img?: string }
export interface Vision { places: VItem[]; lifestyle: VItem[]; habits: VItem[]; word?: string }
export interface Shared {
  goals: Goal[]; vision: Vision; customCats: string[];
}
export type SetShared = (f: (s: Shared) => Shared) => void;

export const CATEGORIES = ['Personal growth', 'Career', 'Money', 'Health', 'Relationships', 'Travel'];
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

export const GOAL_SECTIONS: { k: SectionKey; label: string; ph: string; defCat?: string }[] = [
  { k: 'personal', label: 'Your personal goals', ph: 'e.g. Gain 5 kg of healthy weight' },
  { k: 'money', label: 'Your money goals', ph: 'e.g. Save ৳50,000 by June', defCat: 'Money' },
  { k: 'career', label: 'Career or study direction', ph: 'e.g. Get an Erasmus offer in the Nordics', defCat: 'Career' },
  { k: 'day', label: 'What a normal day looks like', ph: 'e.g. Wake at 5:30, Fajr, study for 2 hours' },
];

const catColors = ['#E0382D', '#2F7A55', '#B8862B', '#3D6FB5', '#8A5AB8', '#C2507A', '#4E8E96', '#7B6B4F'];
export const catColor = (c: string, all: string[]) => catColors[Math.max(0, all.indexOf(c)) % catColors.length];

/* ─── Step 01 · goals in four sections ─────────────────────────────────── */
export function AddRow({ placeholder, onAdd, label }: { placeholder: string; onAdd: (v: string) => void; label: string }) {
  const [v, setV] = useState('');
  const submit = () => { const t = v.trim(); if (!t) return; onAdd(t); setV(''); };
  return (
    <div className="p27-addrow">
      <input value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }}
        placeholder={placeholder} aria-label={label} maxLength={200} className="p27-input" />
      <button type="button" onClick={submit} disabled={!v.trim()} className="p27-addbtn" aria-label={`Add: ${label}`}><Plus className="h-4 w-4" /> Add</button>
    </div>
  );
}

function TagSelect({ value, cats, onChange }: { value?: string; cats: string[]; onChange: (v: string | undefined) => void }) {
  const col = value ? catColor(value, cats) : undefined;
  return (
    <select value={value || ''} onChange={e => onChange(e.target.value || undefined)} aria-label="Category tag"
      className={`p27-tagsel ${value ? 'has' : ''}`} style={col ? { color: col, borderColor: col + '66', background: col + '12' } : undefined}>
      <option value="">+ Tag</option>
      {cats.map(c => <option key={c} value={c}>{c}</option>)}
    </select>
  );
}

export function GoalsStep({ sh, set }: { sh: Shared; set: SetShared }) {
  const cats = [...CATEGORIES, ...sh.customCats];
  const edit = (id: string, patch: Partial<Goal>) => set(s => ({ ...s, goals: s.goals.map(g => (g.id === id ? { ...g, ...patch } : g)) }));
  return (
    <div className="p27-secgrid">
      {GOAL_SECTIONS.map(sec => {
        const list = sh.goals.filter(g => g.section === sec.k);
        return (
          <section key={sec.k} className="p27-sec" data-testid={`p27-sec-${sec.k}`}>
            <h4 className="p27-sechead"><span className="p27-sq" /> {sec.label} <em>{list.length || ''}</em></h4>
            {list.length === 0 && <p className="p27-empty">Nothing here yet. Add your first one below.</p>}
            <ul className="p27-goallist">
              {list.map(g => (
                <li key={g.id} className={`p27-goalrow ${g.done ? 'done' : ''}`}>
                  {sec.k !== 'day' && (
                    <button type="button" className={`p27-tick ${g.done ? 'on' : ''}`} aria-pressed={!!g.done} aria-label="Mark as achieved" onClick={() => edit(g.id, { done: !g.done })}>
                      {g.done && <Check className="h-3 w-3" strokeWidth={3.5} />}
                    </button>
                  )}
                  <input className="p27-goaltext" value={g.text} onChange={e => edit(g.id, { text: e.target.value })} aria-label="Goal" maxLength={200} />
                  {sec.k !== 'day' && <TagSelect value={g.cat} cats={cats} onChange={v => edit(g.id, { cat: v })} />}
                  <button type="button" className="p27-x" aria-label="Delete" onClick={() => set(s => ({ ...s, goals: s.goals.filter(x => x.id !== g.id) }))}><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
            <AddRow label={sec.label} placeholder={sec.ph}
              onAdd={t => set(s => ({ ...s, goals: [...s.goals, { id: uid(), section: sec.k, text: t, cat: sec.defCat }] }))} />
          </section>
        );
      })}
    </div>
  );
}

/* ─── Step 02 · tag goals into categories ──────────────────────────────── */
export function TagsStep({ sh, set }: { sh: Shared; set: SetShared }) {
  const cats = [...CATEGORIES, ...sh.customCats];
  const real = sh.goals.filter(g => g.section !== 'day');
  const untagged = real.filter(g => !g.cat || !cats.includes(g.cat));
  const [newCat, setNewCat] = useState('');
  const secFor = (c: string): SectionKey => (c === 'Money' ? 'money' : c === 'Career' ? 'career' : 'personal');
  const edit = (id: string, patch: Partial<Goal>) => set(s => ({ ...s, goals: s.goals.map(g => (g.id === id ? { ...g, ...patch } : g)) }));
  const addCat = () => {
    const c = newCat.trim();
    if (!c || cats.some(x => x.toLowerCase() === c.toLowerCase())) { setNewCat(''); return; }
    set(s => ({ ...s, customCats: [...s.customCats, c] })); setNewCat('');
  };
  return (
    <>
      <p className="p27-desc">A tag is just a label: <b>“Gain 5 kg”</b> belongs under <span className="p27-tagdemo">Health</span>. Tag your goals here or right inside step 01.</p>
      {untagged.length > 0 && (
        <div className="p27-untagged" data-testid="p27-untagged">
          <h4 className="p27-sechead"><span className="p27-sq" /> Needs a tag <em>{untagged.length}</em></h4>
          <ul className="p27-goallist">
            {untagged.map(g => (
              <li key={g.id} className="p27-goalrow">
                <span className="p27-goaltext static">{g.text || 'Untitled goal'}</span>
                <TagSelect value={g.cat} cats={cats} onChange={v => edit(g.id, { cat: v })} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="p27-catgrid">
        {cats.map(c => {
          const list = real.filter(g => g.cat === c);
          const col = catColor(c, cats);
          return (
            <section key={c} className="p27-catcard" style={{ ['--cc' as any]: col }} data-testid={`p27-cat-${c}`}>
              <h4 className="p27-cathead"><span>{c}</span><b>{list.length}</b></h4>
              <ul className="p27-catlist">
                {list.map(g => (
                  <li key={g.id} className={g.done ? 'done' : ''}>
                    <span>{g.text}</span>
                    <button type="button" aria-label={`Remove tag from ${g.text}`} onClick={() => edit(g.id, { cat: undefined })}><X className="h-3 w-3" /></button>
                  </li>
                ))}
                {list.length === 0 && <li className="none">No goals yet</li>}
              </ul>
              <AddRow label={`Add a ${c} goal`} placeholder={`Add a ${c.toLowerCase()} goal`}
                onAdd={t => set(s => ({ ...s, goals: [...s.goals, { id: uid(), section: secFor(c), text: t, cat: c }] }))} />
            </section>
          );
        })}
      </div>
      <div className="p27-newcat">
        <input value={newCat} onChange={e => setNewCat(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCat(); } }}
          placeholder="Create your own category" aria-label="New category" maxLength={30} className="p27-input" />
        <button type="button" className="p27-addbtn" onClick={addCat} disabled={!newCat.trim()}><Plus className="h-4 w-4" /> Category</button>
      </div>
    </>
  );
}

/* ─── Shared bits for the vision board (see Plan2027Vision.tsx) ─────────── */
export const TILE_GRADS = [
  'linear-gradient(135deg,#243B6B,#6C4BA6)', 'linear-gradient(135deg,#1F6F78,#5FB9A0)', 'linear-gradient(135deg,#B8562E,#F0B35A)',
  'linear-gradient(135deg,#3E4C8A,#8BB8E8)', 'linear-gradient(135deg,#6B3F5E,#E08A8A)', 'linear-gradient(135deg,#2F5D4A,#A5CF9A)',
];
export const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

export function VAdd({ label, placeholder, withImage, onAdd }: { label: string; placeholder: string; withImage?: boolean; onAdd: (t: string, img?: string) => void }) {
  const [t, setT] = useState(''); const [img, setImg] = useState(''); const [open, setOpen] = useState(false);
  const submit = () => { const v = t.trim(); if (!v) return; onAdd(v, img.trim() || undefined); setT(''); setImg(''); setOpen(false); };
  return (
    <div className="p27-vadd">
      <div className="p27-addrow">
        <input value={t} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }}
          placeholder={placeholder} aria-label={label} maxLength={120} className="p27-input" />
        {withImage && <button type="button" className={`p27-imgbtn ${open || img ? 'on' : ''}`} onClick={() => setOpen(o => !o)} aria-label="Add a picture link" title="Add a picture (paste a link)"><ImageIcon className="h-4 w-4" /></button>}
        <button type="button" onClick={submit} disabled={!t.trim()} className="p27-addbtn" aria-label={`Add: ${label}`}><Plus className="h-4 w-4" /> Add</button>
      </div>
      {open && <input value={img} onChange={e => setImg(e.target.value)} placeholder="Paste a picture link (optional), starts with https://" aria-label="Picture link" className="p27-input mt" />}
    </div>
  );
}

