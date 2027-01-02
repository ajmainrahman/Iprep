import { pgTable, integer, text, timestamp } from "drizzle-orm/pg-core";

// 2027 Reset guide (Grow > 2027 Plan): one JSON document per user. Table is created on first use by routes/plan2027.ts.
export const plan2027Table = pgTable("plan_2027", {
  userId: integer("user_id").primaryKey(),
  data: text("data").notNull().default("{}"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
