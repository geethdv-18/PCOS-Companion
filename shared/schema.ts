import { sql } from "drizzle-orm";
import { pgTable, serial, varchar, text, integer, decimal, boolean, timestamp, date, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  pcosStatus: varchar("pcos_status", { length: 20 }).default("tracking"),
  waterGoal: integer("water_goal").default(2000),
  catEnabled: boolean("cat_enabled").default(true),
  onboardingComplete: boolean("onboarding_complete").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const supplementConfigs = pgTable("supplement_configs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  name: varchar("name", { length: 100 }).notNull(),
  timeOfDay: varchar("time_of_day", { length: 10 }).default("morning"),
  active: boolean("active").default(true),
});

export const dailyLogs = pgTable("daily_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  date: date("date").notNull(),
  sleepQuality: integer("sleep_quality"),
  sleepHours: decimal("sleep_hours", { precision: 3, scale: 1 }),
  moodScore: integer("mood_score"),
  energyLevel: integer("energy_level"),
  waterTotal: integer("water_total").default(0),
  completionPct: integer("completion_pct").default(0),
}, (table) => [
  unique("daily_logs_user_date").on(table.userId, table.date),
]);

export const waterEntries = pgTable("water_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  date: date("date").notNull(),
  amount: integer("amount").notNull(),
  loggedAt: timestamp("logged_at").defaultNow(),
});

export const foodEntries = pgTable("food_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  date: date("date").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  calories: integer("calories"),
  protein: decimal("protein", { precision: 5, scale: 1 }),
  carbs: decimal("carbs", { precision: 5, scale: 1 }),
  fat: decimal("fat", { precision: 5, scale: 1 }),
  rating: varchar("rating", { length: 20 }),
  giNote: text("gi_note"),
  mealType: varchar("meal_type", { length: 20 }),
  photoUrl: text("photo_url"),
  loggedAt: timestamp("logged_at").defaultNow(),
});

export const supplementLogs = pgTable("supplement_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  supplementId: integer("supplement_id").references(() => supplementConfigs.id),
  date: date("date").notNull(),
  taken: boolean("taken").default(false),
}, (table) => [
  unique("supplement_logs_unique").on(table.userId, table.supplementId, table.date),
]);

export const periodEntries = pgTable("period_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  date: date("date").notNull(),
  flow: varchar("flow", { length: 20 }).notNull(),
}, (table) => [
  unique("period_entries_user_date").on(table.userId, table.date),
]);

export const streaks = pgTable("streaks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).unique(),
  currentStreak: integer("current_streak").default(0),
  longestStreak: integer("longest_streak").default(0),
  graceDaysRemaining: integer("grace_days_remaining").default(0),
  lastCompleteDate: date("last_complete_date"),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type SupplementConfig = typeof supplementConfigs.$inferSelect;
export type DailyLog = typeof dailyLogs.$inferSelect;
export type WaterEntry = typeof waterEntries.$inferSelect;
export type FoodEntry = typeof foodEntries.$inferSelect;
export type SupplementLog = typeof supplementLogs.$inferSelect;
export type PeriodEntry = typeof periodEntries.$inferSelect;
export type Streak = typeof streaks.$inferSelect;
