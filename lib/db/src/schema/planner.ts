import { pgTable, serial, text, integer, boolean, timestamp, doublePrecision, index } from "drizzle-orm/pg-core";

// Planner (Grow > Planner): tasks, daily trackers, habits and finance. Tables are created on first use by routes/planner.ts.
export const pgTasksTable = pgTable("pg_tasks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  kind: text("kind").notNull().default("planner"), // "planner" | "work"
  date: text("date").notNull(), // YYYY-MM-DD
  time: text("time"), // HH:MM or null
  title: text("title").notNull(),
  done: boolean("done").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({ byUserDate: index("pg_tasks_user_date").on(t.userId, t.date) }));

export const pgDaysTable = pgTable("pg_days", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  date: text("date").notNull(),
  focus: text("focus"),
  water: integer("water").notNull().default(0),
  mood: integer("mood"), // 1-5
  energy: integer("energy"), // 1-5
});

export const pgPrefsTable = pgTable("pg_prefs", {
  userId: integer("user_id").primaryKey(),
  waterGoal: integer("water_goal").notNull().default(8),
  currency: text("currency").notNull().default("৳"),
});

export const pgHabitsTable = pgTable("pg_habits", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  name: text("name").notNull(),
  days: text("days").notNull().default("0123456"), // weekdays it applies to, 0 = Sunday
  archived: boolean("archived").notNull().default(false),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const pgHabitChecksTable = pgTable("pg_habit_checks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  habitId: integer("habit_id").notNull(),
  date: text("date").notNull(),
});

export const pgFinTxTable = pgTable("pg_fin_tx", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  kind: text("kind").notNull(), // "income" | "expense" | "bill"
  date: text("date").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull().default("Other"),
  amount: doublePrecision("amount").notNull(),
  paid: boolean("paid").notNull().default(false), // bills only
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({ byUserDate: index("pg_fin_tx_user_date").on(t.userId, t.date) }));

export const pgFinFundsTable = pgTable("pg_fin_funds", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  kind: text("kind").notNull(), // "saving" | "debt"
  name: text("name").notNull(),
  total: doublePrecision("total").notNull().default(0), // saving: target, debt: total owed
  current: doublePrecision("current").notNull().default(0), // saving: saved so far, debt: paid so far
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PgTask = typeof pgTasksTable.$inferSelect;
