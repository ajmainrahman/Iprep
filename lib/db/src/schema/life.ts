import { pgTable, serial, text, integer, boolean, timestamp, index } from "drizzle-orm/pg-core";

// Daily Life Tracker: your activities (Office, Prayers, Sleep ...) and the time you log against them.
export const lifeActivitiesTable = pgTable("life_activities", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("sparkles"),
  color: integer("color").notNull().default(0),
  group: text("grp").notNull().default("other"),
  goalType: text("goal_type"), // "atleast" | "atmost" | null
  goalMin: integer("goal_min"), // minutes per day
  archived: boolean("archived").notNull().default(false),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lifeLogsTable = pgTable("life_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  activityId: integer("activity_id").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD (the day it starts)
  startMin: integer("start_min"), // minutes after midnight, null for duration-only entries
  minutes: integer("minutes").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => ({ byUserDate: index("life_logs_user_date").on(t.userId, t.date) }));

export type LifeActivity = typeof lifeActivitiesTable.$inferSelect;
export type LifeLog = typeof lifeLogsTable.$inferSelect;
