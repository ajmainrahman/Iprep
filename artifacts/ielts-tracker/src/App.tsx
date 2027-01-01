import { Bot as KwBot, Brain as KwBrain, Camera as KwCamera, Eye as KwEye, GraduationCap as KwGraduationCap, Heart as KwHeart, Hourglass as KwHourglass, Lightbulb as KwLightbulb, Plane as KwPlane, Rocket as KwRocket, ShieldCheck as KwShieldCheck, Users as KwUsers, Wallet as KwWallet } from 'lucide-react';
import React, { useState, lazy, Suspense } from 'react';
import { SiteName } from '@/components/SiteName';
import { DailyReminder } from '@/components/DailyReminder';
import { SettingsPanel } from '@/components/SettingsPanel';
import { Confetti } from '@/components/Confetti';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import SignInPage from '@/pages/SignInPage';
import SignUpPage from '@/pages/SignUpPage';
import {
  type LucideIcon, ArrowLeft, Menu, PanelLeftClose, PanelLeftOpen, LogOut, Plane, BookOpenCheck,
  LayoutDashboard, GraduationCap, BarChart3, Trophy, FileText, NotebookPen,
  Home, TrendingUp, BookOpen, Target, BookMarked, Compass, CalendarClock,
  ChevronRight, Quote, ClipboardCheck, Clock, Gauge, Headphones, PenLine, FilePlus2,
  Rocket, ArrowUpRight, ListChecks, CircleCheckBig, ChevronDown, Zap, Linkedin, Youtube, Twitter, Leaf, Mountain,
  SpellCheck, Flame,
} from 'lucide-react';
import { Moon as JournalMoon, Brain as SelfBrain } from 'lucide-react';
import { Sprout as GrowSprout } from 'lucide-react';
import { Sparkles as ReflectSparkles } from 'lucide-react';
import { CalendarCheck as PlannerIcon } from 'lucide-react';
import { PieChart as LifePie } from 'lucide-react';
import { Switch, Route, Redirect, useLocation, useParams } from 'wouter';

// Pages load on demand so the first visit downloads far less code.
const Dashboard = lazy(() => import('@/pages/Dashboard').then(m => ({ default: m.Dashboard })));
const IELTSAnalytics = lazy(() => import('@/pages/IELTSAnalytics').then(m => ({ default: m.IELTSAnalytics })));
const ScoreTracker = lazy(() => import('@/pages/ScoreTracker').then(m => ({ default: m.ScoreTracker })));
const StudyLog = lazy(() => import('@/pages/StudyLog').then(m => ({ default: m.StudyLog })));
const PracticeTracker = lazy(() => import('@/pages/PracticeTracker').then(m => ({ default: m.PracticeTracker })));
const VocabularyBank = lazy(() => import('@/pages/VocabularyBank').then(m => ({ default: m.VocabularyBank })));
const PlanningCorner = lazy(() => import('@/pages/PlanningCorner').then(m => ({ default: m.PlanningCorner })));
const IELTSJourneyPlanner = lazy(() => import('@/pages/IELTSJourneyPlanner').then(m => ({ default: m.IELTSJourneyPlanner })));
const FlyNotepad = lazy(() => import('@/pages/FlyNotepad').then(m => ({ default: m.FlyNotepad })));
const HigherStudyPrep = lazy(() => import('@/pages/HigherStudyPrep').then(m => ({ default: m.HigherStudyPrep })));
const SpellingPractice = lazy(() => import('@/pages/SpellingPractice').then(m => ({ default: m.SpellingPractice })));
const GoodHabitsTab = lazy(() => import('@/pages/GoodHabits').then(m => ({ default: m.GoodHabitsTab })));
const AchievementsTab = lazy(() => import('@/pages/Achievements').then(m => ({ default: m.AchievementsTab })));
const NightJournalTab = lazy(() => import('@/pages/NightJournal').then(m => ({ default: m.NightJournalTab })));
const KnowMyselfTab = lazy(() => import('@/pages/KnowMyself').then(m => ({ default: m.KnowMyselfTab })));
const DeepReflectionTab = lazy(() => import('@/pages/DeepReflection').then(m => ({ default: m.DeepReflectionTab })));
const DailyLifeTab = lazy(() => import('@/pages/DailyLife').then(m => ({ default: m.DailyLifeTab })));
const PlannerTab = lazy(() => import('@/pages/planner/Planner').then(m => ({ default: m.PlannerTab })));

// After the first screen is up, quietly fetch the other pages so switching tabs feels instant.
const prefetchPages = () => {
  const go = () => {
    import('@/pages/planner/Planner'); import('@/pages/GoodHabits'); import('@/pages/Dashboard');
    import('@/pages/HigherStudyPrep'); import('@/pages/DailyLife'); import('@/pages/DeepReflection');
    import('@/pages/NightJournal'); import('@/pages/KnowMyself'); import('@/pages/Achievements');
    import('@/pages/IELTSAnalytics'); import('@/pages/ScoreTracker'); import('@/pages/StudyLog');
  };
  const w = window as any;
  if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 2500);
};

function PageFallback() {
  return (
    <div className="space-y-3 animate-pulse" aria-busy="true">
      <div className="h-8 w-48 rounded-lg bg-muted" />
      <div className="h-32 rounded-2xl bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2"><div className="h-40 rounded-2xl bg-muted" /><div className="h-40 rounded-2xl bg-muted" /></div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

type AppMode  = 'home' | 'fly' | 'study';
type FlyTab   = 'overview' | 'applications' | 'tests' | 'scholarships' | 'documents' | 'templates' | 'notepad' | 'habits' | 'achievements' | 'journal' | 'myself';
type StudyTab = 'dashboard' | 'analytics' | 'scores' | 'study' | 'practice' | 'vocab' | 'spelling' | 'planning' | 'journey';
type GrowTab  = 'planner' | 'habits' | 'achievements' | 'journal' | 'myself' | 'reflection' | 'life';

/* ─── DATE / STREAK HELPERS ─────────────────────────────────────────────── */
/** YYYY-MM-DD in LOCAL timezone — never use toISOString() for date comparisons */
function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  // Parse "YYYY-MM-DD" as local date to avoid UTC-offset issues
  const [y, mo, d] = dateStr.split('-').map(Number);
  const target = new Date(y, mo - 1, d);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}

function calcStreak(sessions: any[]): number {
  const studyDates = new Set(sessions.map((s: any) => s.date));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d = new Date(today);
  // Grace: if today has no session yet, still count from yesterday
  if (!studyDates.has(localDateStr(d))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (studyDates.has(localDateStr(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function CountdownBadge({
  label, days, color,
}: { label: string; days: number; color: 'indigo' | 'teal' | 'amber' }) {
  const palettes = {
    indigo: { bg: '#FFFFFF', border: '#DAD6FF', text: '#233B63', shadow: '0 2px 10px rgba(124, 108, 255, 0.08)' },
    teal:   { bg: '#FFFFFF', border: '#DDF4F7', text: '#176B73', shadow: '0 2px 10px rgba(25, 199, 183, 0.08)' },
    amber:  { bg: '#FFFFFF', border: '#F2C75C', text: '#B8860B', shadow: '0 2px 10px rgba(242, 199, 92, 0.08)' },
  };
  const p = palettes[color];
  const display =
    days === 0 ? 'Today!' :
    days > 0   ? `${days} day${days === 1 ? '' : 's'}` :
                 `${Math.abs(days)}d ago`;
  return (
    <div className="flex flex-col items-center gap-1 px-5 py-3 rounded-2xl min-w-[120px]"
      style={{ background: p.bg, border: `1px solid ${p.border}`, boxShadow: p.shadow }}>
      <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: p.text }}>{label}</span>
      <span className="text-2xl font-black leading-none" style={{ color: p.text }}>
        {display}
      </span>
    </div>
  );
}

/* ─── AUTH GATE ─────────────────────────────────────────────────────────── */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  React.useEffect(() => { if (user) prefetchPages(); }, [user]);
  if (isLoading) {
    return (
      <div style={{ minHeight: '100vh', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <style>{`@keyframes wfw-spin{to{transform:rotate(360deg)}}`}</style>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '32px', height: '32px', border: '3px solid #E3EAF0', borderTopColor: '#176B73', borderRadius: '50%', animation: 'wfw-spin 0.8s linear infinite', margin: '0 auto 1rem' }} />
          <p style={{ color: '#94A3B8', fontSize: '0.875rem' }}>Loading…</p>
        </div>
      </div>
    );
  }
  if (window.location.pathname === '/sign-up') return <SignUpPage />;
  if (!user) return <SignInPage />;
  return <>{children}</>;
}

/* ─── RESOURCES DROPDOWN (Home nav) ─────────────────────────────────────── */
// Add or edit links here. An entry with an empty href stays hidden until you paste a link.
const RESOURCE_LINKS: { label: string; href: string; kind?: 'video' | 'doc' }[] = [
  { label: 'Updates about Fly', href: 'https://youtube.com/playlist?list=PLb9m3FmRpwa8&si=drHFHb2oD0EQ9IKL' },
  { label: 'Iprep 2027', href: 'https://youtube.com/playlist?list=PLT9y-1EiZd74&si=fDxh75q-X5ha7jGF' },
  { label: 'SOP/LOM - 2027', href: 'https://docs.google.com/document/d/18YQTDLG0vxSzGDUJs5ePc8PKHOZKPyPad4LP4xCCqLs/edit?usp=sharing', kind: 'doc' },
  { label: 'LOR - 2027', href: 'https://docs.google.com/document/d/1G2nQMoe6bMsuWlOUqPwvt4WWODUyLg_WezcRmOSWPek/edit?usp=sharing', kind: 'doc' },
  { label: 'YouTube playlist', href: '' },
];

function ResourcesMenu() {
  const [open, setOpen] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const links = RESOURCE_LINKS.filter(l => l.href);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} data-testid="button-resources-menu"
        className="inline-flex items-center gap-1 text-[13px] font-medium pb-1 border-b-2 border-transparent transition-colors hover:text-[#176B73]" style={{ color: open ? '#176B73' : '#64748B' }}>
        Resources <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-full z-30 mt-2 w-64 rounded-2xl border bg-white p-1.5" style={{ borderColor: '#E3EAF0', boxShadow: '0 12px 32px rgba(23,36,61,.12)' }}>
          {links.map(l => (
            <a key={l.label} role="menuitem" href={l.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[#233B63] transition-colors hover:bg-[#F8FAFC]">
              {l.kind === 'doc'
                ? <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DDF4F7] text-[#176B73]"><FileText className="h-4 w-4" /></span>
                : <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FBEEEE] text-[#D95757]"><Youtube className="h-4 w-4" /></span>}
              <span className="flex-1">{l.label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#94A3B8]" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function UserMenu({ name, email, initials, onLogout }: { name?: string; email?: string; initials: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} data-testid="button-user-menu"
        className="flex items-center gap-2.5 rounded-full py-1 pl-3 pr-2 transition-colors hover:bg-[#DDF4F7]" style={{ background: open ? '#DDF4F7' : 'transparent' }}>
        <span className="hidden sm:block text-[13px] font-medium" style={{ color: '#475569' }}>{name}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-bold text-white shrink-0 ring-2 ring-[#DDF4F7]" style={{ background: 'linear-gradient(140deg, #233B63, #176B73)' }}>{initials}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} style={{ color: '#64748B' }} />
      </button>
      {open && (
        <div role="menu" className="user-menu-pop absolute right-0 top-full z-30 mt-2 w-60 rounded-2xl border bg-white p-1.5" style={{ borderColor: '#E3EAF0', boxShadow: '0 12px 32px rgba(23,36,61,.14)' }}>
          <div className="px-3 py-2.5 border-b" style={{ borderColor: '#EEF2F6' }}>
            <p className="text-[13px] font-semibold truncate" style={{ color: '#233B63' }}>{name}</p>
            {email && <p className="text-[11.5px] truncate" style={{ color: '#94A3B8' }}>{email}</p>}
          </div>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onLogout(); }} data-testid="button-sign-out"
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[#D95757] transition-colors hover:bg-[#FBEEEE]">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function useCountUp(target: number, ms = 1300) {
  const [v, setV] = useState(0);
  React.useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / ms); setV(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/* ─── LANDING PAGE ──────────────────────────────────────────────────────── */
function LandingPage({ onFly, onStudy }: { onFly: () => void; onStudy: () => void }) {
  const [, setLocation] = useLocation();
  const { user, logout } = useAuth();
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: api.getSettings });
  const { data: applications = [] } = useQuery({ queryKey: ['applications'], queryFn: api.getApplications });
  const { data: scholarships = [] } = useQuery({ queryKey: ['scholarships'], queryFn: api.getScholarships });
  const { data: studySessions = [] } = useQuery({ queryKey: ['study-sessions'], queryFn: api.getStudySessions });
  const { data: scores = [] } = useQuery({ queryKey: ['scores'], queryFn: api.getScores });
  const { data: practiceLogs = [] } = useQuery({ queryKey: ['practice-logs'], queryFn: api.getPracticeLogs });
  const { data: homeJournal = [], isSuccess: homeJournalReady } = useQuery({ queryKey: ['journal-entries'], queryFn: api.getJournalEntries });
  const homeJournalDays = new Set((homeJournal as any[]).filter(e => (e.content || '').trim() || e.inNotebook).map(e => e.date as string));
  const homeJournalFirst = Array.from(homeJournalDays).sort()[0] ?? null;
  const homeJournalToday = localDateStr(new Date());
  const homeJournalMissed: string[] = [];
  if (homeJournalFirst) {
    for (let i = 7; i >= 1; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const ds = localDateStr(d);
      if (ds >= homeJournalFirst && !homeJournalDays.has(ds)) homeJournalMissed.push(ds);
    }
  }
  const homeJournalTonight = new Date().getHours() >= 18 && !homeJournalDays.has(homeJournalToday);
  const showJournalBanner = homeJournalReady && (homeJournalMissed.length > 0 || homeJournalTonight);
  const { data: homeSelfNotes = [] } = useQuery({ queryKey: ['self-notes'], queryFn: api.getSelfNotes });
  const homeToWorkOn = (homeSelfNotes as any[]).filter(n => n.kind !== 'strength' && n.status !== 'resolved').length;
  const homeNightStreak = (() => {
    const d = new Date();
    if (!homeJournalDays.has(localDateStr(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (homeJournalDays.has(localDateStr(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  })();
  const { data: homeHabitLogs = [] } = useQuery({ queryKey: ['home-habit-logs'], queryFn: api.getHabitLogs });
  const { data: homeAchItems = [] } = useQuery({ queryKey: ['home-achievements'], queryFn: api.getAchievements });
  const homeToday = localDateStr(new Date());
  const homeWeekStart = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return localDateStr(d); })();
  const homePrayerKeys = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const homePrayersToday = (homeHabitLogs as any[]).filter(l => l.date === homeToday && l.status === 'done' && homePrayerKeys.includes(l.habitKey)).length;
  const homeHabitsWeek = (homeHabitLogs as any[]).filter(l => l.date >= homeWeekStart && l.status === 'done' && !String(l.habitKey).startsWith('_')).length;
  const homeAchieved = (homeAchItems as any[]).filter(i => i.done).length;
  const homeOpenGoals = (homeAchItems as any[]).filter(i => !i.done).length;

  const examDays = daysUntil((settings as any)?.examDate);
  const streak = calcStreak(studySessions as any[]);
  const initials = (user?.name || '?').trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]?.toUpperCase()).join('');

  const sevenDaysAgo = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return localDateStr(d); })();
  const withinLast7Days = (dateStr: string) => Boolean(dateStr) && dateStr >= sevenDaysAgo;

  // ── Fly metrics — all derived directly from the SAME applications/scholarships
  // queries Fly → Applications and Fly → Scholarships themselves render from. ──
  const appRows = (applications as any[]).map(a => ({ ...a, days: daysUntil(a.deadline) }));
  const upcomingApplications = appRows.filter(a => a.status !== 'withdrawn' && a.status !== 'missed_deadline' && a.days !== null && a.days >= 0).sort((a, b) => a.days - b.days);
  const nextDeadline = upcomingApplications[0] ?? null;
  const upcomingDeadlineCount = upcomingApplications.filter(a => a.days <= 30).length;
  let docsDone = 0, docsTotal = 0;
  appRows.forEach(a => {
    if (a.status === 'withdrawn' || a.status === 'missed_deadline') return; // Not Applied: documents not counted
    const reqs: { done?: boolean }[] = (() => { try { return JSON.parse(a.requirementsJson || '[]'); } catch { return []; } })();
    docsTotal += reqs.length;
    docsDone += reqs.filter(r => r.done).length;
  });

  // ── Study metrics — same "latest score per module, averaged" band calc the
  // Study dashboard uses, plus this-week practice/study activity. ──────────
  const currentBand = React.useMemo(() => {
    const modules = ['Reading', 'Listening', 'Writing', 'Speaking'];
    const latest: number[] = [];
    modules.forEach(mod => {
      const modScores = (scores as any[]).filter(s => s.module === mod).sort((a, b) => (a.date < b.date ? 1 : -1));
      if (modScores.length) latest.push(modScores[0].band);
    });
    return latest.length ? latest.reduce((a, b) => a + b, 0) / latest.length : null;
  }, [scores]);

  const practiceThisWeek = (practiceLogs as any[]).filter(p => withinLast7Days(p.date));
  const minutesThisWeek = (studySessions as any[]).filter(s => withinLast7Days(s.date)).reduce((sum, s) => sum + (s.minutes || 0), 0);
  const accuracyLogs = practiceThisWeek.filter(p => p.module === 'Reading' || p.module === 'Listening');
  const avgAccuracy = accuracyLogs.length
    ? Math.round((accuracyLogs.reduce((sum, p) => sum + (p.score / p.totalQuestions), 0) / accuracyLogs.length) * 100)
    : null;

  const streakShown = useCountUp(streak);
  const examShown = useCountUp(examDays !== null && examDays > 0 ? examDays : 0);
  const fmtDays = (d: number) => (d === 0 ? 'Today' : d === 1 ? '1 day' : `${d} days`);

  // ── What's Next — built only from real signals; nothing here is fabricated. ──
  type NextItem = { icon: LucideIcon; iconBg: string; iconColor: string; label: string; sub: string; onClick: () => void };
  const nextItems: NextItem[] = [];
  if (nextDeadline) {
    nextItems.push({
      icon: GraduationCap, iconBg: '#DDF4F7', iconColor: '#176B73',
      label: `${nextDeadline.universityName} deadline`,
      sub: `${fmtDays(nextDeadline.days)} left to apply`,
      onClick: () => setLocation(`/fly/applications/${nextDeadline.id}`),
    });
  }
  if (docsTotal > 0 && docsDone < docsTotal) {
    nextItems.push({
      icon: FileText, iconBg: '#FDF8EB', iconColor: '#B8860B',
      label: 'Application documents',
      sub: `${docsTotal - docsDone} item${docsTotal - docsDone === 1 ? '' : 's'} left to complete`,
      onClick: () => setLocation('/fly/applications'),
    });
  }
  if (examDays !== null && examDays >= 0 && examDays <= 21) {
    nextItems.push({
      icon: CalendarClock, iconBg: '#A9DCE8', iconColor: '#233B63',
      label: 'IELTS exam approaching',
      sub: `${fmtDays(examDays)} to prepare`,
      onClick: () => setLocation('/study/scores'),
    });
  }
  if (practiceThisWeek.length === 0) {
    nextItems.push({
      icon: Target, iconBg: '#DDF4F7', iconColor: '#176B73',
      label: 'No practice logged this week',
      sub: 'Log a practice session to stay on track',
      onClick: () => setLocation('/study/practice'),
    });
  }
  const upcomingScholarship = (scholarships as any[])
    .map((s: any) => ({ ...s, days: daysUntil(s.deadline) }))
    .filter(s => s.status !== 'not_eligible' && s.status !== 'expired' && s.days !== null && s.days >= 0)
    .sort((a, b) => a.days - b.days)[0];
  if (upcomingScholarship && upcomingScholarship.days <= 21) {
    nextItems.push({
      icon: Trophy, iconBg: '#FDF8EB', iconColor: '#B8860B',
      label: `${upcomingScholarship.name} deadline`,
      sub: `${fmtDays(upcomingScholarship.days)} left`,
      onClick: () => setLocation(`/fly/scholarships/${upcomingScholarship.id}`),
    });
  }
  const shownItems = nextItems.slice(0, 4);

  return (
    <div className="landing-page min-h-[100dvh] flex flex-col" style={{ background: '#FCFCFF', color: '#182238' }}>
      <style>{`
        .landing-page { --land-ink:#182238; --land-muted:#64748B; --land-border:#E3EAF0; --land-sea:#176B73; }
        .landing-page .land-card { border:1px solid #E3EAF0; box-shadow:0 2px 8px rgba(23,36,61,.035),0 14px 34px rgba(23,36,61,.035); }
        .landing-page .land-link { transition:transform 180ms ease, background-color 180ms ease, border-color 180ms ease; }
        .landing-page .land-link:hover { transform:translateY(-2px); }
        .landing-page .land-enter { animation:land-enter 620ms cubic-bezier(.2,.7,.2,1) both; }
        .landing-page .land-enter-delay { animation:land-enter 720ms cubic-bezier(.2,.7,.2,1) 100ms both; }
        @keyframes land-enter { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        /* Premium finish: grain, vignette, hairline gold, refined glass */
        .landing-page main.land-gradient { position:relative; overflow:hidden; display:flex; align-items:center; min-height:calc(100dvh - 140px); }
        .landing-page main.land-gradient::before { content:""; position:absolute; inset:0; z-index:0; pointer-events:none; opacity:.09; mix-blend-mode:overlay; background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"); }
        .landing-page main.land-gradient::after { content:""; position:absolute; inset:0; z-index:0; pointer-events:none; background:radial-gradient(120% 90% at 50% 40%, transparent 55%, rgba(10,8,14,.55) 100%); }
        .landing-page main.land-gradient > div { position:relative; z-index:1; width:100%; }
        .landing-page .land-eyebrow { display:inline-flex; align-items:center; gap:12px; font-size:11px; font-weight:700; letter-spacing:.32em; text-transform:uppercase; color:#F2C75C; }
        .landing-page .land-eyebrow::before { content:""; width:38px; height:1px; background:linear-gradient(90deg, transparent, #F2C75C); }
        .landing-page .land-tag { font-family:'Cormorant Garamond', Georgia, serif; font-size:clamp(1.5rem,2.3vw,2rem); line-height:1.25; font-weight:500; color:rgba(255,255,255,.92); letter-spacing:.005em; }
        .landing-page .land-tag em { font-style:italic; color:#F5D68A; }
        .landing-page .land-rule { width:64px; height:1px; background:linear-gradient(90deg, #F2C75C, transparent); }
        .landing-page .land-btn-primary { position:relative; overflow:hidden; background:linear-gradient(180deg,#fff,#F3EDE2); color:#1E1826; box-shadow:0 1px 0 rgba(255,255,255,.9) inset, 0 10px 30px rgba(0,0,0,.35), 0 0 0 1px rgba(242,199,92,.55); letter-spacing:.01em; }
        .landing-page .land-btn-primary::after { content:""; position:absolute; inset:0; background:linear-gradient(110deg, transparent 35%, rgba(242,199,92,.45) 50%, transparent 65%); transform:translateX(-130%); transition:transform 700ms ease; }
        .landing-page .land-btn-primary:hover::after { transform:translateX(130%); }
        .landing-page .land-btn-ghost { background:rgba(255,255,255,.06); border-color:rgba(255,255,255,.35) !important; backdrop-filter:blur(8px); letter-spacing:.01em; }
        .landing-page .land-btn-ghost:hover { background:rgba(255,255,255,.14); border-color:rgba(242,199,92,.7) !important; }
        .landing-page .land-stats { display:flex; align-items:stretch; gap:0; border:1px solid rgba(255,255,255,.16); border-radius:18px; background:linear-gradient(145deg, rgba(255,255,255,.10), rgba(255,255,255,.03)); backdrop-filter:blur(12px); box-shadow:0 14px 40px rgba(0,0,0,.28), 0 1px 0 rgba(255,255,255,.12) inset; }
        .landing-page .land-stat { padding:12px 22px; display:flex; flex-direction:column; gap:2px; }
        .landing-page .land-stat { animation:land-enter 700ms cubic-bezier(.2,.7,.2,1) both; }
        .landing-page .land-stat b { display:inline-flex; align-items:baseline; gap:6px; font-variant-numeric:tabular-nums; animation:land-num 3.2s ease-in-out 1.6s infinite; }
        .landing-page .land-stat b small { font-size:13px; font-weight:700; color:rgba(245,214,138,.8); letter-spacing:.04em; }
        .landing-page .land-flame { width:18px; height:18px; align-self:center; color:#F5A54A; fill:#F5A54A33; transform-origin:50% 90%; animation:land-flame 1.6s ease-in-out infinite; filter:drop-shadow(0 0 6px rgba(245,165,74,.6)); }
        @keyframes land-flame { 0%,100% { transform:scale(1) rotate(-3deg); } 50% { transform:scale(1.18) rotate(4deg); } }
        @keyframes land-num { 0%,100% { text-shadow:0 0 0 rgba(245,214,138,0); } 50% { text-shadow:0 0 18px rgba(245,214,138,.55); } }
        .landing-page .land-stat + .land-stat { border-left:1px solid rgba(255,255,255,.14); }
        .landing-page .land-stat b { font-family:'Manrope',sans-serif; font-size:22px; line-height:1.1; font-weight:800; color:#F5D68A; letter-spacing:-.01em; }
        .landing-page .land-stat span { font-size:10.5px; font-weight:600; letter-spacing:.18em; text-transform:uppercase; color:rgba(255,255,255,.62); }
        .landing-page .land-orbit { position:relative; isolation:isolate; }
        .landing-page .land-spot { position:absolute; left:28%; top:18%; width:44%; height:66%; z-index:-1; border-radius:50%; background:radial-gradient(closest-side, rgba(255,236,200,.30), rgba(255,236,200,.08) 55%, transparent); filter:blur(8px); }
        .landing-page .land-ring { position:absolute; z-index:-1; border-radius:50%; pointer-events:none; }
        .landing-page .land-ring.r1 { inset:11% 12%; border:1px solid rgba(255,255,255,.20); }
        .landing-page .land-ring.r2 { inset:2% 3%; border:1px solid rgba(242,199,92,.16); animation:land-spin 90s linear infinite; }
        .landing-page .land-ring.r2::before { content:""; position:absolute; top:-4px; left:50%; width:8px; height:8px; border-radius:50%; background:#F2C75C; box-shadow:0 0 14px 3px rgba(242,199,92,.65); }
        .landing-page .land-ring.r3 { inset:20% 21%; border:1px dashed rgba(255,255,255,.12); animation:land-spin 140s linear infinite reverse; }
        @keyframes land-spin { to { transform:rotate(360deg); } }
        .landing-page .land-orbit::before { content:""; position:absolute; inset:4% 6%; z-index:-1; border-radius:50%; background:radial-gradient(closest-side, rgba(196,170,255,.55), rgba(150,110,190,.22) 60%, transparent); animation:land-glow 7s ease-in-out infinite; }
        @keyframes land-glow { 50% { opacity:.65; transform:scale(1.05); } }
        .landing-page .land-art { display:block; width:100%; filter:drop-shadow(0 26px 34px rgba(0,0,0,.45)) drop-shadow(0 0 40px rgba(255,220,170,.10)); transition:translate .35s ease-out; translate:calc(var(--px,0) * 10px) calc(var(--py,0) * 6px); }
        .landing-page .land-words { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; }
        .landing-page .land-chip { display:inline-flex; align-items:center; gap:8px; white-space:nowrap; padding:7px 15px 7px 8px; border-radius:999px; color:#fff; font-weight:600; letter-spacing:.015em; font-size:13px; background:linear-gradient(145deg, rgba(255,255,255,.16), rgba(255,255,255,.04)), rgba(28,22,38,.5); border:1px solid rgba(255,255,255,.20); backdrop-filter:blur(14px); box-shadow:0 10px 28px rgba(0,0,0,.30), 0 1px 0 rgba(255,255,255,.22) inset; animation:land-float 5s ease-in-out infinite; transition:scale 250ms, border-color 250ms, translate .35s ease-out; }
        .landing-page .land-chip .land-ico { display:flex; align-items:center; justify-content:center; width:24px; height:24px; border-radius:50%; background:rgba(255,255,255,.10); box-shadow:0 0 0 1px rgba(255,255,255,.12) inset; }
        .landing-page .land-chip svg { filter:brightness(1.4); }
        .landing-page .land-chip:hover { scale:1.08; border-color:rgba(242,199,92,.7); }
        @media (min-width:1024px) {
          .landing-page .land-orbit { aspect-ratio:13/10; padding:0; }
          .landing-page .land-art { position:absolute; left:18.5%; top:21%; width:62%; }
          .landing-page .land-words { display:block; }
          .landing-page .land-chip { position:absolute; translate:calc(-50% + var(--px,0) * -14px) calc(-50% + var(--py,0) * -9px); }
        }
        .landing-page .land-gradient { background:
          radial-gradient(40% 38% at 52% 6%, rgba(240,238,244,.75), transparent 100%),
          radial-gradient(48% 50% at 22% 10%, #8A5A8C, transparent 100%),
          radial-gradient(45% 55% at 92% 14%, #67627A, transparent 100%),
          radial-gradient(60% 45% at 70% 45%, #5A4E66, transparent 100%),
          radial-gradient(70% 55% at 30% 78%, #17141B, transparent 100%),
          #262129; }
        @keyframes land-float { 50% { transform:translateY(-10px); } }
        @media (prefers-reduced-motion: reduce) { .landing-page .land-chip, .landing-page .land-ring, .landing-page .land-flame, .landing-page .land-stat, .landing-page .land-stat b { animation:none; } .landing-page .land-art { translate:none; } }
        @media (prefers-reduced-motion: reduce) { .landing-page .land-enter,.landing-page .land-enter-delay,.landing-page .land-orbit::before { animation:none; } .landing-page .land-link { transition:none; } }
      `}</style>

      <nav className="relative z-20 flex items-center justify-between px-5 sm:px-8 lg:px-12 py-4 bg-white/95 border-b" style={{ borderColor: '#E3EAF0' }}>
        <div className="flex items-center gap-3">
          <img src="/images/logo-mark.png" alt="2027.Ajmain" width="34" height="34" className="shrink-0" />
          <SiteName className="text-[16px] sm:text-[18px]" style={{ color: '#17243D', fontFamily: 'Manrope, sans-serif' }} />
        </div>
        <div className="hidden md:flex items-center gap-8">
          <span className="text-[13px] font-semibold pb-1 border-b-2" style={{ color: '#176B73', borderColor: '#19C7B7' }}>Home</span>
          <button onClick={onFly} className="text-[13px] font-medium pb-1 border-b-2 border-transparent transition-colors hover:text-[#176B73]" style={{ color: '#64748B' }}>Higher Study</button>
          <button onClick={onStudy} className="text-[13px] font-medium pb-1 border-b-2 border-transparent transition-colors hover:text-[#176B73]" style={{ color: '#64748B' }}>IELTS</button>
          <button onClick={() => setLocation('/grow')} className="text-[13px] font-medium pb-1 border-b-2 border-transparent transition-colors hover:text-[#176B73]" style={{ color: '#64748B' }}>Growth</button>
          <ResourcesMenu />
        </div>
        <div className="flex items-center gap-2.5 sm:gap-3">
          <UserMenu name={user?.name} email={(user as any)?.email} initials={initials} onLogout={logout} />
        </div>
      </nav>

      <div className="md:hidden flex justify-center gap-8 bg-white border-b border-[#E3EAF0] py-3">
        <button onClick={onFly} className="text-[13px] font-semibold" style={{ color: '#64748B' }}>Higher Study</button>
        <button onClick={onStudy} className="text-[13px] font-semibold" style={{ color: '#64748B' }}>IELTS</button>
        <button onClick={() => setLocation('/grow')} className="text-[13px] font-semibold" style={{ color: '#64748B' }}>Growth</button>
      </div>

      <main className="land-gradient flex-1 w-full px-5 sm:px-8 py-10">
       <div className="max-w-[1200px] mx-auto flex flex-col gap-10">
        <section className="flex flex-col lg:flex-row lg:items-center gap-8">
          <div className="land-enter lg:w-[36%] flex flex-col items-start gap-6 text-white">
            <span className="land-eyebrow">Nordic study journey</span>
            <h1><SiteName light className="text-[clamp(2.6rem,5vw,3.6rem)] text-white" style={{ fontFamily: 'Manrope, sans-serif' }} /></h1>
            <div className="land-rule" />
            <p className="land-tag">One steady step at a time toward your <em>Nordic study goal.</em></p>
            <div className="flex flex-wrap gap-3">
              <button onClick={onStudy} className="land-link land-btn-primary rounded-full px-7 py-3.5 font-bold">Open study space</button>
              <button onClick={onFly} className="land-link land-btn-ghost rounded-full border px-7 py-3.5 font-bold text-white">Higher study</button>
            </div>
            <div className="land-stats">
              <div className="land-stat" style={{ animationDelay: '.5s' }}>
                <b>{streak > 0 ? <>{streakShown}<Flame className="land-flame" aria-hidden="true" /></> : 'Today'}</b>
                <span>{streak > 0 ? 'Day streak' : 'Start your streak'}</span>
              </div>
              {examDays !== null && examDays >= 0 && (
                <div className="land-stat" style={{ animationDelay: '.7s' }}>
                  <b>{examDays === 0 ? 'Today' : <>{examShown} <small>{examDays === 1 ? 'day' : 'days'}</small></>}</b>
                  <span>{examDays === 0 ? 'IELTS exam' : 'Until IELTS'}</span>
                </div>
              )}
            </div>
          </div>
          <div className="land-enter-delay land-orbit w-full lg:w-[66%]"
            onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5) * 2)); e.currentTarget.style.setProperty('--py', String(((e.clientY - r.top) / r.height - 0.5) * 2)); }}
            onMouseLeave={(e) => { e.currentTarget.style.setProperty('--px', '0'); e.currentTarget.style.setProperty('--py', '0'); }}>
            <span className="land-spot" aria-hidden="true" /><span className="land-ring r1" aria-hidden="true" /><span className="land-ring r2" aria-hidden="true" /><span className="land-ring r3" aria-hidden="true" />
            <img src="/home/hero-cutout.webp" alt="Student working on a laptop beside a study dashboard" className="land-art" />
            <ul className="land-words">
              {([
              ['AI Researcher', KwBot, '#3B82F6', 24, 11],
              ['Computer Vision', KwEye, '#14A8A0', 48, 6],
              ['Collaboration', KwUsers, '#8B6CF0', 73, 11],
              ['Ambitious', KwRocket, '#8B6CF0', 12, 24],
              ['Responsible', KwShieldCheck, '#14A8A0', 87, 24],
              ['Husband', KwHeart, '#E0587A', 10, 41],
              ['Thoughtful', KwLightbulb, '#D99A1E', 89, 41],
              ['Patience', KwHourglass, '#14A8A0', 11, 58],
              ['Photography', KwCamera, '#3B82F6', 88, 58],
              ['Overthinker', KwBrain, '#8B6CF0', 14, 76],
              ['Travel', KwPlane, '#3B82F6', 86, 76],
              ['IELTS', KwGraduationCap, '#3B82F6', 35, 89],
              ['Financial Stability', KwWallet, '#14A8A0', 64, 89],
              ] as const).map(([word, Icon, color, x, y], i) => (
                <li key={word} className="land-chip" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `-${i * 0.6}s` }}>
                  <span className="land-ico"><Icon className="h-3.5 w-3.5 shrink-0" style={{ color }} /></span>{word}
                </li>
              ))}
            </ul>
          </div>
        </section>
       </div>
      </main>

      <footer className="mt-auto" style={{ background: '#17141B' }}>
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[10px] font-semibold tracking-[.18em] uppercase text-white/60">2027.Ajmain <span className="mx-2 text-white/30">·</span> Erasmus <span className="mx-2 text-white/30">·</span> Europe <span className="mx-2 text-white/30">·</span> Beyond</p>
          <div className="flex items-center gap-2.5">
            <a href="#" aria-label="LinkedIn" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors"><Linkedin className="h-4 w-4 text-white" /></a>
            <a href="#" aria-label="YouTube" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors"><Youtube className="h-4 w-4 text-white" /></a>
            <a href="#" aria-label="X" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors"><Twitter className="h-4 w-4 text-white" /></a>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ─── SHARED APP SHELL (Part 1 — design system foundation) ─────────────────
   Centralised sidebar, header and mobile navigation used by both products.
   Product identity (Fly = indigo/violet, Study = navy/teal) comes entirely
   from the `.fly-mode` / `.study-mode` CSS scopes in index.css — the shell
   markup itself is shared, so the two products look related, not identical. */
type NavItem<T extends string> = { id: T; label: string; icon: LucideIcon; badge?: number };

const FLY_TABS: NavItem<FlyTab>[] = [
  { id: 'overview',     label: 'Overview',      icon: LayoutDashboard },
  { id: 'applications', label: 'Applications',  icon: GraduationCap },
  { id: 'tests',        label: 'Test Scores',   icon: BarChart3 },
  { id: 'scholarships', label: 'Scholarships',  icon: Trophy },
  { id: 'documents',    label: 'Document Tracking', icon: ClipboardCheck },
  { id: 'templates',    label: 'Doc Templates', icon: FileText },
  { id: 'notepad',      label: 'Notepad',       icon: NotebookPen },
];

const GROW_TABS: NavItem<GrowTab>[] = [
  { id: 'planner',      label: 'Planner',       icon: PlannerIcon },
  { id: 'achievements', label: 'Achievements',  icon: Mountain },
  { id: 'journal',      label: 'Night Journal', icon: JournalMoon },
  { id: 'myself',       label: 'Know Myself',   icon: SelfBrain },
  { id: 'reflection',   label: 'Deep Reflection', icon: ReflectSparkles },
  { id: 'life',         label: 'Daily Life',    icon: LifePie },
];

const STUDY_TABS: NavItem<StudyTab>[] = [
  { id: 'dashboard', label: 'Dashboard',        icon: Home },
  { id: 'analytics', label: 'Analytics',        icon: BarChart3 },
  { id: 'scores',    label: 'Mock Test',        icon: TrendingUp },
  { id: 'study',     label: 'Study Log',        icon: BookOpen },
  { id: 'practice',  label: 'Practice Tracker', icon: Target },
  { id: 'vocab',     label: 'Vocab Bank',       icon: BookMarked },
  { id: 'spelling',  label: 'Spelling Practice', icon: SpellCheck },
  { id: 'journey',   label: 'My Journey',       icon: Compass },
  { id: 'planning',  label: 'Planning',         icon: CalendarClock },
];

const SIDEBAR_COLLAPSE_KEY = 'wfw-sidebar-collapsed';
function useSidebarCollapsed(): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === '1'; } catch { return false; }
  });
  function toggle() {
    setCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? '1' : '0'); } catch { /* storage unavailable — non-fatal */ }
      return next;
    });
  }
  return [collapsed, toggle];
}

/* ─── DESKTOP SIDEBAR — collapsible, icon+label / icon-only ─────────────── */
interface SidebarProps<T extends string> {
  tabs: NavItem<T>[];
  activeTab: T;
  onTab: (t: T) => void;
  onBack: () => void;
  productName: string;
  productSubtitle: string;
  productIcon: LucideIcon;
  bottomWidget?: React.ReactNode;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

function AppSidebar<T extends string>({
  tabs, activeTab, onTab, onBack, productName, productSubtitle, productIcon: ProductIcon,
  bottomWidget, collapsed, onToggleCollapsed,
}: SidebarProps<T>) {
  return (
    <aside
      className={`hidden md:flex flex-col ${collapsed ? 'w-20' : 'w-[17rem]'} bg-sidebar text-sidebar-foreground border-r border-sidebar-border sticky top-0 h-screen shrink-0 transition-[width] duration-200 ease-out`}
    >
      <div className={`flex items-center gap-2 p-4 ${collapsed ? 'justify-center' : ''}`}>
        <button
          onClick={onBack}
          aria-label="Back to home"
          title="Back to home"
          className="flex items-center justify-center w-9 h-9 rounded-xl text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        {!collapsed && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'hsl(var(--sidebar-primary) / 0.18)' }}>
              <ProductIcon className="w-5 h-5" style={{ color: 'hsl(var(--sidebar-primary))' }} />
            </div>
            <div className="min-w-0">
              <p className="display-title truncate" style={{ fontSize: '1.45rem' }}>{productName}</p>
              <p className="display-sub text-sidebar-foreground/60 truncate" style={{ fontSize: '0.85rem' }}>{productSubtitle}</p>
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 px-3 space-y-1 mt-2 overflow-y-auto">
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          const button = (
            <button
              key={tab.id}
              onClick={() => onTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 rounded-xl text-sm transition-all duration-200 ${collapsed ? 'justify-center px-0 py-3' : 'px-3 py-3'} ${
                isActive ? 'gradient-aurora text-white font-semibold shadow-sm' : 'text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="flex-1 text-left truncate">{tab.label}</span>}
              {!collapsed && (tab.badge ?? 0) > 0 && (
                tab.badge === 1
                  ? <span className="w-1.5 h-1.5 rounded-full bg-[#D95757] shrink-0" />
                  : <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold text-white bg-[#D95757] shrink-0">{tab.badge}</span>
              )}
            </button>
          );
          if (!collapsed) return button;
          return (
            <Tooltip key={tab.id} delayDuration={200}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              <TooltipContent side="right">{tab.label}{(tab.badge ?? 0) > 0 ? ` · ${tab.badge}` : ''}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>

      {bottomWidget && !collapsed && (
        <div className="px-3 pb-2">
          <div className="h-px bg-sidebar-border mb-3" />
          {bottomWidget}
        </div>
      )}

      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="flex items-center justify-center gap-2 mx-3 mb-4 h-9 rounded-xl text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors text-xs font-medium shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <><PanelLeftClose className="w-4 h-4" /> Collapse</>}
      </button>
    </aside>
  );
}

/* ─── MOBILE NAVIGATION DRAWER — replaces the old fixed bottom tab bar ──── */
interface MobileNavDrawerProps<T extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tabs: NavItem<T>[];
  activeTab: T;
  onTab: (t: T) => void;
  onBack: () => void;
  productName: string;
  productSubtitle: string;
  productIcon: LucideIcon;
  bottomWidget?: React.ReactNode;
}

function MobileNavDrawer<T extends string>({
  open, onOpenChange, tabs, activeTab, onTab, onBack, productName, productSubtitle, productIcon: ProductIcon, bottomWidget,
}: MobileNavDrawerProps<T>) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className={`${productName.toLowerCase()}-mode w-[min(20rem,88vw)] p-0 flex flex-col bg-sidebar text-sidebar-foreground border-sidebar-border [&_svg.absolute]:text-sidebar-foreground/60`}>
        <SheetTitle className="sr-only">{productName} navigation</SheetTitle>
        <div className="flex items-center gap-3 p-5 border-b border-sidebar-border">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'hsl(var(--sidebar-primary) / 0.18)' }}>
            <ProductIcon className="w-5 h-5" style={{ color: 'hsl(var(--sidebar-primary))' }} />
          </div>
          <div className="min-w-0">
            <p className="display-title" style={{ fontSize: '1.45rem' }}>{productName}</p>
            <p className="display-sub text-sidebar-foreground/60" style={{ fontSize: '0.85rem' }}>{productSubtitle}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {tabs.map(tab => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => { onTab(tab.id); onOpenChange(false); }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm transition-all duration-200 ${isActive ? 'gradient-aurora text-white font-semibold shadow-sm' : 'text-sidebar-foreground/75 hover:text-sidebar-foreground hover:bg-sidebar-accent'}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left">{tab.label}</span>
                {(tab.badge ?? 0) > 0 && (
                  <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold text-white bg-[#D95757]">{tab.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => { onOpenChange(false); onBack(); }}
          className="flex items-center gap-2 mx-3 mb-3 px-3 py-3 rounded-xl text-sm text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <ArrowLeft className="w-4 h-4" /> Back to home
        </button>

        {bottomWidget && (
          <div className="px-3 pb-4">
            <div className="h-px bg-sidebar-border mb-3" />
            {bottomWidget}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* ─── LIGHTWEIGHT TOP HEADER — title, subtitle, actions; no wasted height ── */
function AppHeader({
  title, subtitle, onOpenMobileNav, actions,
}: { title: string; subtitle: string; onOpenMobileNav: () => void; actions?: React.ReactNode }) {
  return (
    <header className="bg-card/90 backdrop-blur-xl border-b border-border/70 sticky top-0 z-40 shadow-sm">
      <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onOpenMobileNav}
            className="md:hidden flex items-center justify-center w-9 h-9 rounded-xl shrink-0 transition-colors hover:bg-accent/70 text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label="Open navigation menu"
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>
          <div className="min-w-0">
            <h1 className="display-title truncate">{title}</h1>
            <p className="display-sub text-muted-foreground truncate hidden sm:block">{subtitle}</p>
          </div>
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
    </header>
  );
}

/* ─── FLY LAYOUT (Higher Study) ─────────────────────────────────────────── */
function FlyLayout() {
  const params = useParams<{ tab?: string; id?: string }>();
  const [, setLocation] = useLocation();
  const tab = (params.tab as FlyTab) || 'overview';
  function setTab(next: FlyTab) { setLocation(`/fly/${next}`); }
  function onBack() { setLocation('/'); }

  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { user, logout } = useAuth();
  const pageTitle = FLY_TABS.find(t => t.id === tab)?.label ?? 'Overview';

  const { data: applications = [] } = useQuery({ queryKey: ['applications'], queryFn: api.getApplications });
  const urgentDeadlineCount = (applications as any[]).filter((a: any) => {
    const d = daysUntil(a.deadline);
    return d !== null && d >= 0 && d <= 15;
  }).length;

  const flyTabsWithBadges = FLY_TABS.map(t => ({
    ...t,
    badge: (t.id === 'applications' || t.id === 'overview') ? urgentDeadlineCount : undefined,
  }));

  const bottomWidget = (
    <div className="flex flex-col gap-2">
      <div className="px-1 flex items-center justify-between gap-2 min-w-0">
        <p className="text-[12px] text-sidebar-foreground/60 truncate">{user?.name}</p>
        <button onClick={logout} aria-label="Sign out" title="Sign out" className="text-sidebar-foreground/45 hover:text-sidebar-foreground transition-colors shrink-0">
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="fly-mode h-screen overflow-hidden bg-background text-foreground font-sans flex">
      <AppSidebar
        tabs={flyTabsWithBadges}
        activeTab={tab}
        onTab={(nextTab) => setTab(nextTab as FlyTab)}
        onBack={onBack}
        productName="Fly"
        productSubtitle="Higher Study Prep"
        productIcon={Plane}
        bottomWidget={bottomWidget}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
      />
      <MobileNavDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        tabs={flyTabsWithBadges}
        activeTab={tab}
        onTab={(nextTab) => setTab(nextTab as FlyTab)}
        onBack={onBack}
        productName="Fly"
        productSubtitle="Higher Study Prep"
        productIcon={Plane}
        bottomWidget={bottomWidget}
      />

      {/* This column is pinned to the viewport height; `main` below is the ONE
          deliberate scroll region, so long/filtered lists always stay reachable
          regardless of zoom level or screen height (never clipped). */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <AppHeader
          title={pageTitle}
          subtitle="Higher Study · 2027.Ajmain"
          onOpenMobileNav={() => setMobileNavOpen(true)}
          actions={urgentDeadlineCount > 0 ? (
            <button
              onClick={() => setTab('applications')}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--apps-priority-high)' }}
            >
              {urgentDeadlineCount} deadline{urgentDeadlineCount > 1 ? 's' : ''} in ≤15 days
            </button>
          ) : undefined}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-5xl mx-auto page-in" key={tab}><Suspense fallback={<PageFallback />}>
            {tab === 'notepad'
              ? <FlyNotepad />
              : <HigherStudyPrep tab={tab} onTabChange={(t) => setTab(t as FlyTab)} />
            }
          </Suspense></div>
        </main>
      </div>
    </div>
  );
}

/* ─── STUDY LAYOUT (IELTS) ──────────────────────────────────────────────── */
function StudyLayout() {
  const params = useParams<{ tab?: string }>();
  const [, setLocation] = useLocation();
  const tab = (params.tab as StudyTab) || 'dashboard';
  function setTab(next: StudyTab) { setLocation(`/study/${next}`); }
  function onBack() { setLocation('/'); }

  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const { user, logout } = useAuth();
  const { data: studySettings } = useQuery({ queryKey: ['settings'], queryFn: api.getSettings });
  const pageTitle = STUDY_TABS.find(t => t.id === tab)?.label ?? 'Dashboard';

  function fireConfetti() {
    setConfetti(true);
    setTimeout(() => setConfetti(false), 3200);
  }

  const targetAvg = (studySettings as any)?.targetReading
    ? (((studySettings as any).targetReading + (studySettings as any).targetListening + (studySettings as any).targetWriting + (studySettings as any).targetSpeaking) / 4).toFixed(1)
    : '7.0';

  const bottomWidget = (
    <div className="flex flex-col gap-2">
      <div className="rounded-lg px-3 py-2 text-center" style={{ backgroundColor: 'hsl(var(--sidebar-primary) / 0.12)' }}>
        <p className="text-[9.5px] uppercase tracking-widest text-sidebar-foreground/45 mb-0.5">IELTS Target</p>
        <p className="text-lg font-heading font-bold" style={{ color: 'hsl(var(--sidebar-primary))' }}>{targetAvg}</p>
      </div>
      <div className="px-1 flex items-center justify-between gap-2 min-w-0">
        <p className="text-[12px] text-sidebar-foreground/60 truncate">{(studySettings as any)?.name || user?.name || 'Student'}</p>
        <div className="flex items-center gap-1.5 shrink-0">
          <SettingsPanel dark />
          <button onClick={logout} aria-label="Sign out" title="Sign out" className="text-sidebar-foreground/45 hover:text-sidebar-foreground transition-colors">
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="study-mode h-screen overflow-hidden bg-background text-foreground font-sans flex">
      <Confetti active={confetti} />

      <AppSidebar
        tabs={STUDY_TABS}
        activeTab={tab}
        onTab={(nextTab) => setTab(nextTab as StudyTab)}
        onBack={onBack}
        productName="Study"
        productSubtitle="IELTS Journey"
        productIcon={BookOpenCheck}
        bottomWidget={bottomWidget}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
      />
      <MobileNavDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        tabs={STUDY_TABS}
        activeTab={tab}
        onTab={(nextTab) => setTab(nextTab as StudyTab)}
        onBack={onBack}
        productName="Study"
        productSubtitle="IELTS Journey"
        productIcon={BookOpenCheck}
        bottomWidget={bottomWidget}
      />

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <AppHeader
          title={pageTitle}
          subtitle="IELTS Journey · 2027.Ajmain"
          onOpenMobileNav={() => setMobileNavOpen(true)}
          actions={<SettingsPanel />}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-5xl mx-auto page-in" key={tab}><Suspense fallback={<PageFallback />}>
            {tab === 'dashboard' && <Dashboard />}
            {tab === 'analytics' && <IELTSAnalytics />}
            {tab === 'scores'    && <ScoreTracker triggerConfetti={fireConfetti} />}
            {tab === 'study'     && <StudyLog />}
            {tab === 'practice'  && <PracticeTracker />}
            {tab === 'vocab'     && <VocabularyBank />}
            {tab === 'spelling'  && <SpellingPractice />}
            {tab === 'journey'   && <IELTSJourneyPlanner />}
            {tab === 'planning'  && <PlanningCorner />}
          </Suspense></div>
        </main>
      </div>
    </div>
  );
}

/* ─── GROW LAYOUT (personal growth: habits, achievements, journal, self-notes) ─── */
function GrowLayout() {
  const params = useParams<{ tab?: string }>();
  const [, setLocation] = useLocation();
  const tab = (GROW_TABS.some(t => t.id === params.tab) ? params.tab : 'planner') as GrowTab;
  function setTab(next: GrowTab) { setLocation(`/grow/${next}`); }
  function onBack() { setLocation('/'); }

  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { user, logout } = useAuth();
  const pageTitle = GROW_TABS.find(t => t.id === tab)?.label ?? 'Planner';

  const bottomWidget = (
    <div className="flex flex-col gap-2">
      <div className="px-1 flex items-center justify-between gap-2 min-w-0">
        <p className="text-[12px] text-sidebar-foreground/60 truncate">{user?.name}</p>
        <button onClick={logout} aria-label="Sign out" title="Sign out" className="text-sidebar-foreground/45 hover:text-sidebar-foreground transition-colors shrink-0">
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="grow-mode h-screen overflow-hidden bg-background text-foreground font-sans flex">
      <AppSidebar
        tabs={GROW_TABS}
        activeTab={tab}
        onTab={(nextTab) => setTab(nextTab as GrowTab)}
        onBack={onBack}
        productName="Grow"
        productSubtitle="Personal Growth"
        productIcon={GrowSprout}
        bottomWidget={bottomWidget}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
      />
      <MobileNavDrawer
        open={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        tabs={GROW_TABS}
        activeTab={tab}
        onTab={(nextTab) => setTab(nextTab as GrowTab)}
        onBack={onBack}
        productName="Grow"
        productSubtitle="Personal Growth"
        productIcon={GrowSprout}
        bottomWidget={bottomWidget}
      />

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <AppHeader
          title={pageTitle}
          subtitle="Personal growth · 2027.Ajmain"
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className={(tab === 'planner' ? 'max-w-none mx-auto' : 'max-w-5xl mx-auto') + ' page-in'} key={tab}><Suspense fallback={<PageFallback />}>
            {tab === 'achievements' && <AchievementsTab />}
            {tab === 'journal'      && <NightJournalTab />}
            {tab === 'myself'       && <KnowMyselfTab />}
            {tab === 'reflection'   && <DeepReflectionTab />}
            {tab === 'life'         && <DailyLifeTab />}
            {tab === 'planner'      && <PlannerTab />}
          </Suspense></div>
        </main>
      </div>
    </div>
  );
}

/* ─── MAIN APP — real URL routing so refresh/direct-links land on the exact
   page the user was viewing, instead of always resetting to Home. ────────── */
function MainApp() {
  const [, setLocation] = useLocation();
  return (
    <Switch>
      <Route path="/">
        <LandingPage onFly={() => setLocation('/fly/overview')} onStudy={() => setLocation('/study/dashboard')} />
      </Route>
      <Route path="/fly"><Redirect to="/fly/overview" /></Route>
      <Route path="/fly/habits"><Redirect to="/grow/habits" /></Route>
      <Route path="/fly/achievements"><Redirect to="/grow/achievements" /></Route>
      <Route path="/fly/journal"><Redirect to="/grow/journal" /></Route>
      <Route path="/fly/myself"><Redirect to="/grow/myself" /></Route>
      <Route path="/grow"><Redirect to="/grow/habits" /></Route>
      <Route path="/grow/:tab"><GrowLayout /></Route>
      <Route path="/fly/:tab/:id?"><FlyLayout /></Route>
      <Route path="/study"><Redirect to="/study/dashboard" /></Route>
      <Route path="/study/:tab"><StudyLayout /></Route>
      <Route><Redirect to="/" /></Route>
    </Switch>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthGate>
            <MainApp />
          </AuthGate>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </AuthProvider>
  );
}
