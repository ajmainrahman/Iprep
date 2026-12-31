import { Router, type IRouter } from "express";
import { eq, and, asc, gte, lte, sql } from "drizzle-orm";
import { db, pgTasksTable, pgDaysTable, pgPrefsTable, pgHabitsTable, pgHabitChecksTable, pgFinTxTable, pgFinFundsTable } from "@workspace/db";
import { z } from "zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

// Tables are created on first use. They match lib/db/src/schema/planner.ts exactly.
let tablesReady: Promise<void> | null = null;
function ensureTables(): Promise<void> {
  if (tablesReady) return tablesReady;
  const created: Promise<void> = (async () => {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS pg_tasks (
      id serial PRIMARY KEY, user_id integer NOT NULL, kind text NOT NULL DEFAULT 'planner', date text NOT NULL, time text,
      title text NOT NULL, done boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now())`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS pg_tasks_user_date ON pg_tasks (user_id, date)`);
    await db.execute(sql`CREATE TABLE IF NOT EXISTS pg_days (
      id serial PRIMARY KEY, user_id integer NOT NULL, date text NOT NULL, focus text, water integer NOT NULL DEFAULT 0, mood integer, energy integer)`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS pg_days_user_date ON pg_days (user_id, date)`);
    await db.execute(sql`CREATE TABLE IF NOT EXISTS pg_prefs (
      user_id integer PRIMARY KEY, water_goal integer NOT NULL DEFAULT 8, currency text NOT NULL DEFAULT '৳')`);
    await db.execute(sql`CREATE TABLE IF NOT EXISTS pg_habits (
      id serial PRIMARY KEY, user_id integer NOT NULL, name text NOT NULL, days text NOT NULL DEFAULT '0123456',
      archived boolean NOT NULL DEFAULT false, position integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now())`);
    await db.execute(sql`CREATE TABLE IF NOT EXISTS pg_habit_checks (
      id serial PRIMARY KEY, user_id integer NOT NULL, habit_id integer NOT NULL, date text NOT NULL)`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS pg_habit_checks_uq ON pg_habit_checks (habit_id, date)`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS pg_habit_checks_user_date ON pg_habit_checks (user_id, date)`);
    await db.execute(sql`CREATE TABLE IF NOT EXISTS pg_fin_tx (
      id serial PRIMARY KEY, user_id integer NOT NULL, kind text NOT NULL, date text NOT NULL, title text NOT NULL,
      category text NOT NULL DEFAULT 'Other', amount double precision NOT NULL, paid boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now())`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS pg_fin_tx_user_date ON pg_fin_tx (user_id, date)`);
    await db.execute(sql`CREATE TABLE IF NOT EXISTS pg_fin_funds (
      id serial PRIMARY KEY, user_id integer NOT NULL, kind text NOT NULL, name text NOT NULL,
      total double precision NOT NULL DEFAULT 0, current double precision NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now())`);
  })().catch((err: unknown) => { tablesReady = null; throw err; });
  tablesReady = created;
  return created;
}

router.use("/pg", requireAuth, async (_req, res, next): Promise<void> => {
  try { await ensureTables(); next(); }
  catch (err: any) { console.error("planner table error:", err?.message); res.status(500).json({ error: "The Planner is not available right now." }); }
});

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const rangeQ = z.object({ from: dateStr, to: dateStr });
const id = (v: unknown) => parseInt(String(v), 10);
const money = (n: number) => Math.round(n * 100) / 100;

async function getPrefs(userId: number) {
  await db.insert(pgPrefsTable).values({ userId }).onConflictDoNothing();
  const [p] = await db.select().from(pgPrefsTable).where(eq(pgPrefsTable.userId, userId));
  return p;
}

/* ── start-up data: settings and habits ── */
router.get("/pg/boot", async (req, res): Promise<void> => {
  const userId = req.userId!;
  const [prefs, habits] = await Promise.all([
    getPrefs(userId),
    db.select().from(pgHabitsTable).where(eq(pgHabitsTable.userId, userId)).orderBy(asc(pgHabitsTable.position), asc(pgHabitsTable.id)),
  ]);
  res.json({ prefs, habits });
});

router.put("/pg/prefs", async (req, res): Promise<void> => {
  const parsed = z.object({ waterGoal: z.number().int().min(1).max(30).optional(), currency: z.string().trim().min(1).max(4).optional() }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const userId = req.userId!;
  await getPrefs(userId);
  const [row] = await db.update(pgPrefsTable).set(parsed.data).where(eq(pgPrefsTable.userId, userId)).returning();
  res.json(row);
});

/* ── tasks, daily trackers and habit ticks for a date range ── */
router.get("/pg/range", async (req, res): Promise<void> => {
  const q = rangeQ.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "from and to are required (YYYY-MM-DD)" }); return; }
  const userId = req.userId!; const { from, to } = q.data;
  const [tasks, days, checks] = await Promise.all([
    db.select().from(pgTasksTable).where(and(eq(pgTasksTable.userId, userId), gte(pgTasksTable.date, from), lte(pgTasksTable.date, to))).orderBy(asc(pgTasksTable.date), sql`${pgTasksTable.time} asc nulls last`, asc(pgTasksTable.id)),
    db.select().from(pgDaysTable).where(and(eq(pgDaysTable.userId, userId), gte(pgDaysTable.date, from), lte(pgDaysTable.date, to))),
    db.select().from(pgHabitChecksTable).where(and(eq(pgHabitChecksTable.userId, userId), gte(pgHabitChecksTable.date, from), lte(pgHabitChecksTable.date, to))),
  ]);
  res.json({ tasks, days, checks });
});

/* ── tasks ── */
const taskSchema = z.object({
  kind: z.enum(["planner", "work"]),
  date: dateStr,
  time: timeStr.nullable().optional(),
  title: z.string().trim().min(1).max(200),
  done: z.boolean().optional(),
});
router.post("/pg/tasks", async (req, res): Promise<void> => {
  const parsed = taskSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.insert(pgTasksTable).values({ ...parsed.data, userId: req.userId! }).returning();
  res.status(201).json(row);
});
router.put("/pg/tasks/:id", async (req, res): Promise<void> => {
  const tid = id(req.params.id); if (isNaN(tid)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = taskSchema.partial().omit({ kind: true }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.update(pgTasksTable).set(parsed.data).where(and(eq(pgTasksTable.id, tid), eq(pgTasksTable.userId, req.userId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});
router.delete("/pg/tasks/:id", async (req, res): Promise<void> => {
  const tid = id(req.params.id); if (isNaN(tid)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(pgTasksTable).where(and(eq(pgTasksTable.id, tid), eq(pgTasksTable.userId, req.userId!)));
  res.json({ ok: true });
});

/* ── one day: focus, water, mood, energy (saved on demand) ── */
router.put("/pg/day", async (req, res): Promise<void> => {
  const parsed = z.object({
    date: dateStr, focus: z.string().trim().max(200).nullable().optional(),
    water: z.number().int().min(0).max(60).optional(),
    mood: z.number().int().min(1).max(5).nullable().optional(), energy: z.number().int().min(1).max(5).nullable().optional(),
  }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const userId = req.userId!; const { date, ...rest } = parsed.data;
  const set: Record<string, unknown> = {};
  if (rest.focus !== undefined) set.focus = rest.focus || null;
  if (rest.water !== undefined) set.water = rest.water;
  if (rest.mood !== undefined) set.mood = rest.mood;
  if (rest.energy !== undefined) set.energy = rest.energy;
  await db.insert(pgDaysTable).values({ userId, date, ...set }).onConflictDoUpdate({ target: [pgDaysTable.userId, pgDaysTable.date], set: Object.keys(set).length ? set : { userId } });
  const [row] = await db.select().from(pgDaysTable).where(and(eq(pgDaysTable.userId, userId), eq(pgDaysTable.date, date)));
  res.json(row);
});

/* ── habits ── */
const habitSchema = z.object({
  name: z.string().trim().min(1).max(60),
  days: z.string().regex(/^[0-6]{1,7}$/).optional(),
  archived: z.boolean().optional(),
});
router.post("/pg/habits", async (req, res): Promise<void> => {
  const parsed = habitSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const userId = req.userId!;
  const [{ n }] = await db.select({ n: sql<number>`coalesce(max(${pgHabitsTable.position}), -1) + 1` }).from(pgHabitsTable).where(eq(pgHabitsTable.userId, userId));
  const days = parsed.data.days ? Array.from(new Set(parsed.data.days.split(""))).sort().join("") : "0123456";
  const [row] = await db.insert(pgHabitsTable).values({ ...parsed.data, days, userId, position: Number(n) }).returning();
  res.status(201).json(row);
});
router.put("/pg/habits/:id", async (req, res): Promise<void> => {
  const hid = id(req.params.id); if (isNaN(hid)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = habitSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const set = { ...parsed.data, ...(parsed.data.days ? { days: Array.from(new Set(parsed.data.days.split(""))).sort().join("") } : {}) };
  const [row] = await db.update(pgHabitsTable).set(set).where(and(eq(pgHabitsTable.id, hid), eq(pgHabitsTable.userId, req.userId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});
router.delete("/pg/habits/:id", async (req, res): Promise<void> => {
  const hid = id(req.params.id); if (isNaN(hid)) { res.status(400).json({ error: "Invalid id" }); return; }
  const userId = req.userId!;
  await db.delete(pgHabitChecksTable).where(and(eq(pgHabitChecksTable.habitId, hid), eq(pgHabitChecksTable.userId, userId)));
  await db.delete(pgHabitsTable).where(and(eq(pgHabitsTable.id, hid), eq(pgHabitsTable.userId, userId)));
  res.json({ ok: true });
});
router.put("/pg/habits/:id/check", async (req, res): Promise<void> => {
  const hid = id(req.params.id); if (isNaN(hid)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = z.object({ date: dateStr, done: z.boolean() }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const userId = req.userId!;
  const [h] = await db.select({ id: pgHabitsTable.id }).from(pgHabitsTable).where(and(eq(pgHabitsTable.id, hid), eq(pgHabitsTable.userId, userId)));
  if (!h) { res.status(404).json({ error: "Habit not found" }); return; }
  if (parsed.data.done) await db.insert(pgHabitChecksTable).values({ userId, habitId: hid, date: parsed.data.date }).onConflictDoNothing();
  else await db.delete(pgHabitChecksTable).where(and(eq(pgHabitChecksTable.habitId, hid), eq(pgHabitChecksTable.date, parsed.data.date), eq(pgHabitChecksTable.userId, userId)));
  res.json({ ok: true });
});

/* ── finance ── */
router.get("/pg/fin", async (req, res): Promise<void> => {
  const q = rangeQ.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "from and to are required (YYYY-MM-DD)" }); return; }
  const userId = req.userId!;
  const [tx, funds] = await Promise.all([
    db.select().from(pgFinTxTable).where(and(eq(pgFinTxTable.userId, userId), gte(pgFinTxTable.date, q.data.from), lte(pgFinTxTable.date, q.data.to))).orderBy(asc(pgFinTxTable.date), asc(pgFinTxTable.id)),
    db.select().from(pgFinFundsTable).where(eq(pgFinFundsTable.userId, userId)).orderBy(asc(pgFinFundsTable.id)),
  ]);
  res.json({ tx, funds });
});
const txSchema = z.object({
  kind: z.enum(["income", "expense", "bill"]),
  date: dateStr,
  title: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(40).optional(),
  amount: z.number().positive().max(1e12),
  paid: z.boolean().optional(),
});
router.post("/pg/fin/tx", async (req, res): Promise<void> => {
  const parsed = txSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const d = parsed.data;
  const [row] = await db.insert(pgFinTxTable).values({ ...d, amount: money(d.amount), category: d.category ?? "Other", userId: req.userId! }).returning();
  res.status(201).json(row);
});
router.put("/pg/fin/tx/:id", async (req, res): Promise<void> => {
  const tid = id(req.params.id); if (isNaN(tid)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = txSchema.partial().omit({ kind: true }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const set = { ...parsed.data, ...(parsed.data.amount !== undefined ? { amount: money(parsed.data.amount) } : {}) };
  const [row] = await db.update(pgFinTxTable).set(set).where(and(eq(pgFinTxTable.id, tid), eq(pgFinTxTable.userId, req.userId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});
router.delete("/pg/fin/tx/:id", async (req, res): Promise<void> => {
  const tid = id(req.params.id); if (isNaN(tid)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(pgFinTxTable).where(and(eq(pgFinTxTable.id, tid), eq(pgFinTxTable.userId, req.userId!)));
  res.json({ ok: true });
});
const fundSchema = z.object({
  kind: z.enum(["saving", "debt"]),
  name: z.string().trim().min(1).max(60),
  total: z.number().min(0).max(1e12),
  current: z.number().min(0).max(1e12),
});
router.post("/pg/fin/funds", async (req, res): Promise<void> => {
  const parsed = fundSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const d = parsed.data;
  const [row] = await db.insert(pgFinFundsTable).values({ ...d, total: money(d.total), current: money(d.current), userId: req.userId! }).returning();
  res.status(201).json(row);
});
router.put("/pg/fin/funds/:id", async (req, res): Promise<void> => {
  const fid = id(req.params.id); if (isNaN(fid)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = fundSchema.partial().omit({ kind: true }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const set = { ...parsed.data, ...(parsed.data.total !== undefined ? { total: money(parsed.data.total) } : {}), ...(parsed.data.current !== undefined ? { current: money(parsed.data.current) } : {}) };
  const [row] = await db.update(pgFinFundsTable).set(set).where(and(eq(pgFinFundsTable.id, fid), eq(pgFinFundsTable.userId, req.userId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});
router.delete("/pg/fin/funds/:id", async (req, res): Promise<void> => {
  const fid = id(req.params.id); if (isNaN(fid)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(pgFinFundsTable).where(and(eq(pgFinFundsTable.id, fid), eq(pgFinFundsTable.userId, req.userId!)));
  res.json({ ok: true });
});

export default router;
