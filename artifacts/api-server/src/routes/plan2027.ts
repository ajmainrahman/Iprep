import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, plan2027Table } from "@workspace/db";
import { z } from "zod";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

let tableReady: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  if (tableReady) return tableReady;
  const created: Promise<void> = (async () => {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS plan_2027 (
      user_id integer PRIMARY KEY, data text NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now())`);
  })().catch((err: unknown) => { tableReady = null; throw err; });
  tableReady = created;
  return created;
}

router.use("/plan2027", requireAuth, async (_req, res, next): Promise<void> => {
  try { await ensureTable(); next(); }
  catch (err: any) { console.error("plan2027 table error:", err?.message); res.status(500).json({ error: "The 2027 Plan is not available right now." }); }
});

router.get("/plan2027", async (req, res): Promise<void> => {
  const [row] = await db.select().from(plan2027Table).where(eq(plan2027Table.userId, req.userId!));
  let data: unknown = {};
  try { data = row ? JSON.parse(row.data) : {}; } catch { data = {}; }
  res.json({ data, updatedAt: row?.updatedAt ?? null });
});

const body = z.object({ data: z.record(z.string(), z.unknown()) });

router.put("/plan2027", async (req, res): Promise<void> => {
  const parsed = body.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const text = JSON.stringify(parsed.data.data);
  if (text.length > 200_000) { res.status(413).json({ error: "That is too much text to save." }); return; }
  await db.insert(plan2027Table).values({ userId: req.userId!, data: text })
    .onConflictDoUpdate({ target: plan2027Table.userId, set: { data: text, updatedAt: new Date() } });
  res.json({ ok: true });
});

export default router;
