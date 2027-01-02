import React, { useState } from 'react';
import { Check, Home, MapPin, Plus, Repeat, Sparkles, Target, X, Image as ImageIcon } from 'lucide-react';

/* ─── Data model for steps 1–3 of the 2027 Reset ───────────────────────── */
export type SectionKey = 'personal' | 'money' | 'career' | 'day';
export interface Goal { id: string; section: SectionKey; text: string; cat?: string; done?: boolean }
export interface VItem { id: string; text: string; img?: string }
export interface Vision { places: VItem[]; lifestyle: VItem[]; habits: VItem[] }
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
function AddRow({ placeholder, onAdd, label }: { placeholder: string; onAdd: (v: string) => void; label: string }) {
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

/* ─── Step 03 · vision board ───────────────────────────────────────────── */
const TILE_GRADS = [
  'linear-gradient(135deg,#243B6B,#6C4BA6)', 'linear-gradient(135deg,#1F6F78,#5FB9A0)', 'linear-gradient(135deg,#B8562E,#F0B35A)',
  'linear-gradient(135deg,#3E4C8A,#8BB8E8)', 'linear-gradient(135deg,#6B3F5E,#E08A8A)', 'linear-gradient(135deg,#2F5D4A,#A5CF9A)',
];
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

function Tile({ item, icon: Icon, onRemove, wide }: { item: VItem; icon: React.ComponentType<any>; onRemove: () => void; wide?: boolean }) {
  const [bad, setBad] = useState(false);
  const showImg = !!item.img && !bad;
  return (
    <figure className={`p27-tile ${wide ? 'wide' : ''}`}>
      <div className="p27-tile-art" style={showImg ? undefined : { background: TILE_GRADS[hash(item.text + item.id) % TILE_GRADS.length] }}>
        {showImg
          ? <img src={item.img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} />
          : <Icon className="p27-tile-ico" strokeWidth={1.4} />}
      </div>
      <figcaption>{item.text}</figcaption>
      <button type="button" className="p27-tile-x" aria-label={`Remove ${item.text}`} onClick={onRemove}><X className="h-3.5 w-3.5" /></button>
    </figure>
  );
}

function VAdd({ label, placeholder, withImage, onAdd }: { label: string; placeholder: string; withImage?: boolean; onAdd: (t: string, img?: string) => void }) {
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

function Banner() {
  return (
    <div className="p27-banner" aria-hidden="true">
      <svg viewBox="0 0 1200 360" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="vb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B1F4B" /><stop offset=".55" stopColor="#4B3A86" /><stop offset="1" stopColor="#C77B8B" /></linearGradient>
          <linearGradient id="vb-au" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#3DE0B5" stopOpacity="0" /><stop offset=".45" stopColor="#5CF0C0" stopOpacity=".55" /><stop offset="1" stopColor="#8B7CFF" stopOpacity="0" /></linearGradient>
          <radialGradient id="vb-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#FFE9B0" /><stop offset="1" stopColor="#FFE9B0" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="1200" height="360" fill="url(#vb-sky)" />
        {[[120, 40], [260, 90], [420, 30], [610, 70], [760, 28], [930, 84], [1090, 44], [330, 140], [870, 140]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.2 : 1.4} fill="#fff" opacity={0.75} />)}
        <path d="M-20 150 C180 70 330 190 520 110 S860 40 1220 130 V230 H-20Z" fill="url(#vb-au)" className="p27-aurora" />
        <path d="M-20 190 C240 120 400 230 640 160 S980 100 1220 190 V260 H-20Z" fill="url(#vb-au)" opacity=".6" className="p27-aurora b" />
        <circle cx="960" cy="230" r="90" fill="url(#vb-sun)" />
        <path d="M0 290 L140 190 L230 250 L360 150 L500 270 L640 200 L780 280 L930 180 L1080 260 L1200 210 V360 H0Z" fill="#2A2A5E" opacity=".9" />
        <path d="M0 320 L120 250 L220 300 L380 230 L520 310 L700 250 L860 320 L1020 260 L1200 310 V360 H0Z" fill="#17173F" />
        {[60, 90, 1040, 1080, 1120].map((x, i) => <path key={x} d={`M${x} 360 l14 -${48 + (i % 2) * 14} l14 ${48 + (i % 2) * 14}z`} fill="#0E0E2B" />)}
      </svg>
      <div className="p27-banner-text">
        <span>Vision board</span>
        <h3>My <em>2027</em></h3>
        <p>The life I’m building, one picture at a time.</p>
      </div>
    </div>
  );
}

export function VisionStep({ sh, set }: { sh: Shared; set: SetShared }) {
  const cats = [...CATEGORIES, ...sh.customCats];
  const goals = sh.goals.filter(g => g.section !== 'day' && g.text.trim());
  const v = sh.vision;
  const put = (k: keyof Vision, item: VItem) => set(s => ({ ...s, vision: { ...s.vision, [k]: [...s.vision[k], item] } }));
  const drop = (k: keyof Vision, id: string) => set(s => ({ ...s, vision: { ...s.vision, [k]: s.vision[k].filter(x => x.id !== id) } }));
  return (
    <div className="p27-vb">
      <Banner />
      <div className="p27-vgrid">
        <section className="p27-vpanel goals" data-testid="p27-v-goals">
          <h4><Target className="h-4 w-4" /> My goals <em>{goals.length}</em></h4>
          {goals.length === 0
            ? <p className="p27-empty">Your goals from step 01 appear here automatically.</p>
            : <ul className="p27-vgoals">
              {goals.slice(0, 14).map(g => (
                <li key={g.id} className={g.done ? 'done' : ''}>
                  <span className="dot" style={{ background: g.cat ? catColor(g.cat, cats) : '#C9BFA9' }} />
                  <span className="t">{g.text}</span>
                  {g.cat && <small style={{ color: catColor(g.cat, cats) }}>{g.cat}</small>}
                </li>
              ))}
              {goals.length > 14 && <li className="more">+ {goals.length - 14} more in step 01</li>}
            </ul>}
        </section>

        <section className="p27-vpanel" data-testid="p27-v-places">
          <h4><MapPin className="h-4 w-4" /> Places I want to visit <em>{v.places.length || ''}</em></h4>
          <div className="p27-tiles">
            {v.places.map(it => <Tile key={it.id} item={it} icon={MapPin} onRemove={() => drop('places', it.id)} />)}
          </div>
          <VAdd label="Place to visit" placeholder="e.g. Tromsø, Norway" withImage onAdd={(text, img) => put('places', { id: uid(), text, img })} />
        </section>

        <section className="p27-vpanel" data-testid="p27-v-lifestyle">
          <h4><Home className="h-4 w-4" /> My dream lifestyle <em>{v.lifestyle.length || ''}</em></h4>
          <div className="p27-tiles">
            {v.lifestyle.map(it => <Tile key={it.id} item={it} icon={Sparkles} onRemove={() => drop('lifestyle', it.id)} />)}
          </div>
          <VAdd label="Dream lifestyle" placeholder="e.g. A quiet flat near the lake" withImage onAdd={(text, img) => put('lifestyle', { id: uid(), text, img })} />
        </section>

        <section className="p27-vpanel habits" data-testid="p27-v-habits">
          <h4><Repeat className="h-4 w-4" /> Habits I want to have <em>{v.habits.length || ''}</em></h4>
          <ul className="p27-habits">
            {v.habits.map(it => (
              <li key={it.id}><Repeat className="h-3.5 w-3.5" /> {it.text}
                <button type="button" aria-label={`Remove ${it.text}`} onClick={() => drop('habits', it.id)}><X className="h-3 w-3" /></button></li>
            ))}
          </ul>
          <VAdd label="Habit" placeholder="e.g. Read 20 minutes every night" onAdd={text => put('habits', { id: uid(), text })} />
        </section>
      </div>
    </div>
  );
}
