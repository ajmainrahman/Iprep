import { Router, type IRouter } from "express";
import { eq, and, asc, sql } from "drizzle-orm";
import { db, lifeActivitiesTable, lifeLogsTable } from "@workspace/db";
import { z } from "zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

// Tables are created on first use. They match lib/db/src/schema/life.ts exactly.
let tablesReady: Promise<void> | null = null;
function ensureTables(): Promise<void> {
  if (tablesReady) return tablesReady;
  const created: Promise<void> = (async () => {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS life_activities (
        id serial PRIMARY KEY,
        user_id integer NOT NULL,
        name text NOT NULL,
        icon text NOT NULL DEFAULT 'sparkles',
        color integer NOT NULL DEFAULT 0,
        grp text NOT NULL DEFAULT 'other',
        goal_type text,
        goal_min integer,
        archived boolean NOT NULL DEFAULT false,
        position integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS life_logs (
        id serial PRIMARY KEY,
        user_id integer NOT NULL,
        activity_id integer NOT NULL,
        date text NOT NULL,
        start_min integer,
        minutes integer NOT NULL,
        note text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS life_logs_user_date ON life_logs (user_id, date)`);
    await db.execute(sql`CREATE TABLE IF NOT EXISTS life_seeded (user_id integer PRIMARY KEY)`);
  })().catch((err: unknown) => {
    tablesReady = null;
    throw err;
  });
  tablesReady = created;
  return created;
}

router.use("/life", requireAuth, async (_req, res, next): Promise<void> => {
  try {
    await ensureTables();
    next();
  } catch (err: any) {
    console.error("life table error:", err?.message);
    res.status(500).json({ error: "Daily Life Tracker is not available right now." });
  }
});

// Starter activities, added once the first time you open the tracker. After that everything is yours.
// goal: "atleast" / "atmost" minutes per day. Change or remove any goal in the Activities tab.
const SEED: { name: string; icon: string; color: number; group: string; goalType?: string; goalMin?: number }[] = [
  { name: "Office", icon: "briefcase", color: 0, group: "work" },
  { name: "Wife", icon: "heart", color: 3, group: "family" },
  { name: "Family", icon: "users", color: 7, group: "family" },
  { name: "Prayers", icon: "prayer", color: 5, group: "spiritual", goalType: "atleast", goalMin: 45 },
  { name: "Sleep", icon: "bed", color: 4, group: "health", goalType: "atleast", goalMin: 420 },
  { name: "Food", icon: "utensils", color: 2, group: "health" },
  { name: "Study", icon: "book", color: 1, group: "growth", goalType: "atleast", goalMin: 60 },
  { name: "Exercise", icon: "dumbbell", color: 8, group: "health", goalType: "atleast", goalMin: 30 },
  { name: "Gaming", icon: "gamepad", color: 6, group: "leisure", goalType: "atmost", goalMin: 60 },
  { name: "Social Media", icon: "phone", color: 11, group: "leisure", goalType: "atmost", goalMin: 60 },
  { name: "Break", icon: "coffee", color: 9, group: "leisure" },
  { name: "Travel", icon: "car", color: 10, group: "other" },
  { name: "Chores", icon: "home", color: 12, group: "other" },
];

async function seedOnce(userId: number): Promise<void> {
  const claimed = await db.execute(sql`INSERT INTO life_seeded (user_id) VALUES (${userId}) ON CONFLICT DO NOTHING RETURNING user_id`);
  const rows = (claimed as any).rows ?? claimed;
  if (!Array.isArray(rows) || rows.length === 0) return; // already seeded (or being seeded)
  await db.insert(lifeActivitiesTable).values(SEED.map((a, i) => ({
    userId, name: a.name, icon: a.icon, color: a.color, group: a.group,
    goalType: a.goalType ?? null, goalMin: a.goalMin ?? null, position: i,
  })));
}

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// Everything for the page in one call.
router.get("/life/data", async (req, res): Promise<void> => {
  const userId = req.userId!;
  await seedOnce(userId);
  const [activities, logs] = await Promise.all([
    db.select().from(lifeActivitiesTable).where(eq(lifeActivitiesTable.userId, userId)).orderBy(asc(lifeActivitiesTable.position), asc(lifeActivitiesTable.id)),
    db.select().from(lifeLogsTable).where(eq(lifeLogsTable.userId, userId)).orderBy(asc(lifeLogsTable.date), asc(lifeLogsTable.startMin), asc(lifeLogsTable.id)),
  ]);
  res.json({ activities, logs });
});

/* ── activities ── */
const GROUPS = ["work", "family", "spiritual", "health", "growth", "leisure", "other"] as const;
const activitySchema = z.object({
  name: z.string().trim().min(1).max(60),
  icon: z.string().trim().min(1).max(30).optional(),
  color: z.number().int().min(0).max(15).optional(),
  group: z.enum(GROUPS).optional(),
  goalType: z.enum(["atleast", "atmost"]).nullable().optional(),
  goalMin: z.number().int().min(1).max(1440).nullable().optional(),
  archived: z.boolean().optional(),
});

function cleanGoal<T extends { goalType?: string | null; goalMin?: number | null }>(d: T): T {
  // a goal needs both parts; clearing one clears the other
  if (d.goalType === null || d.goalMin === null) return { ...d, goalType: null, goalMin: null };
  return d;
}

router.post("/life/activities", async (req, res): Promise<void> => {
  const parsed = activitySchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const userId = req.userId!;
  const [dup] = await db.select({ id: lifeActivitiesTable.id }).from(lifeActivitiesTable)
    .where(and(eq(lifeActivitiesTable.userId, userId), sql`lower(${lifeActivitiesTable.name}) = lower(${parsed.data.name})`));
  if (dup) { res.status(409).json({ error: `You already have an activity called "${parsed.data.name}".` }); return; }
  const [{ n }] = await db.select({ n: sql<number>`coalesce(max(${lifeActivitiesTable.position}), -1) + 1` }).from(lifeActivitiesTable).where(eq(lifeActivitiesTable.userId, userId));
  const [row] = await db.insert(lifeActivitiesTable).values({ ...cleanGoal(parsed.data), userId, position: Number(n) }).returning();
  res.status(201).json(row);
});

router.put("/life/activities/:id", async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = activitySchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const userId = req.userId!;
  if (parsed.data.name) {
    const [dup] = await db.select({ id: lifeActivitiesTable.id }).from(lifeActivitiesTable)
      .where(and(eq(lifeActivitiesTable.userId, userId), sql`lower(${lifeActivitiesTable.name}) = lower(${parsed.data.name})`, sql`${lifeActivitiesTable.id} <> ${id}`));
    if (dup) { res.status(409).json({ error: `You already have an activity called "${parsed.data.name}".` }); return; }
  }
  const [row] = await db.update(lifeActivitiesTable).set(cleanGoal(parsed.data))
    .where(and(eq(lifeActivitiesTable.id, id), eq(lifeActivitiesTable.userId, userId))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/life/activities/:id", async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const userId = req.userId!;
  const [a] = await db.select().from(lifeActivitiesTable).where(and(eq(lifeActivitiesTable.id, id), eq(lifeActivitiesTable.userId, userId)));
  if (!a) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(lifeLogsTable).where(and(eq(lifeLogsTable.activityId, id), eq(lifeLogsTable.userId, userId)));
  await db.delete(lifeActivitiesTable).where(and(eq(lifeActivitiesTable.id, id), eq(lifeActivitiesTable.userId, userId)));
  res.sendStatus(204);
});

/* ── logs ── */
async function ownsActivity(userId: number, activityId: number): Promise<boolean> {
  const [a] = await db.select({ id: lifeActivitiesTable.id }).from(lifeActivitiesTable)
    .where(and(eq(lifeActivitiesTable.id, activityId), eq(lifeActivitiesTable.userId, userId)));
  return !!a;
}

const logSchema = z.object({
  activityId: z.number().int(),
  date: dateStr,
  startMin: z.number().int().min(0).max(1439).nullable().optional(),
  minutes: z.number().int().min(1).max(1440),
  note: z.string().trim().max(500).nullable().optional(),
});

router.post("/life/logs", async (req, res): Promise<void> => {
  const parsed = logSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  if (!(await ownsActivity(req.userId!, parsed.data.activityId))) { res.status(404).json({ error: "Activity not found" }); return; }
  const [row] = await db.insert(lifeLogsTable).values({ ...parsed.data, note: parsed.data.note || null, userId: req.userId! }).returning();
  res.status(201).json(row);
});

router.put("/life/logs/:id", async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = logSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  if (parsed.data.activityId !== undefined && !(await ownsActivity(req.userId!, parsed.data.activityId))) { res.status(404).json({ error: "Activity not found" }); return; }
  const set: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() };
  if ("note" in parsed.data) set.note = parsed.data.note || null;
  const [row] = await db.update(lifeLogsTable).set(set)
    .where(and(eq(lifeLogsTable.id, id), eq(lifeLogsTable.userId, req.userId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/life/logs/:id", async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [row] = await db.delete(lifeLogsTable).where(and(eq(lifeLogsTable.id, id), eq(lifeLogsTable.userId, req.userId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.sendStatus(204);
});

// Copy every entry of one day onto another (a quick way to start from a routine day).
router.post("/life/logs/copy-day", async (req, res): Promise<void> => {
  const parsed = z.object({ from: dateStr, to: dateStr }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const userId = req.userId!;
  const src = await db.select().from(lifeLogsTable).where(and(eq(lifeLogsTable.userId, userId), eq(lifeLogsTable.date, parsed.data.from)));
  if (!src.length) { res.status(404).json({ error: "Nothing logged on that day." }); return; }
  const rows = await db.insert(lifeLogsTable)
    .values(src.map(l => ({ userId, activityId: l.activityId, date: parsed.data.to, startMin: l.startMin, minutes: l.minutes, note: l.note })))
    .returning();
  res.status(201).json(rows);
});

export default router;
