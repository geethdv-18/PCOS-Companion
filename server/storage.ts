import { db } from "./db";
import { eq, and, between, desc, asc, sql } from "drizzle-orm";
import {
  users, supplementConfigs, dailyLogs, waterEntries,
  foodEntries, supplementLogs, periodEntries, streaks,
} from "../shared/schema";
import type {
  User, InsertUser, SupplementConfig, DailyLog,
  WaterEntry, FoodEntry, SupplementLog, PeriodEntry, Streak,
} from "../shared/schema";

export async function createUser(email: string, passwordHash: string, name: string): Promise<User> {
  const [user] = await db.insert(users).values({ email, passwordHash, name }).returning();
  await db.insert(streaks).values({ userId: user.id });
  return user;
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user;
}

export async function getUserById(id: number): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user;
}

export async function updateUser(id: number, data: Partial<InsertUser & { waterGoal: number; catEnabled: boolean; onboardingComplete: boolean; pcosStatus: string }>) {
  const [user] = await db.update(users).set(data).where(eq(users.id, id)).returning();
  return user;
}

export async function getSupplementConfigs(userId: number): Promise<SupplementConfig[]> {
  return db.select().from(supplementConfigs).where(and(eq(supplementConfigs.userId, userId), eq(supplementConfigs.active, true)));
}

export async function createSupplementConfig(userId: number, name: string, timeOfDay: string = "morning") {
  const [config] = await db.insert(supplementConfigs).values({ userId, name, timeOfDay }).returning();
  return config;
}

export async function deleteSupplementConfig(id: number) {
  await db.update(supplementConfigs).set({ active: false }).where(eq(supplementConfigs.id, id));
}

export async function getOrCreateDailyLog(userId: number, date: string): Promise<DailyLog> {
  let [log] = await db.select().from(dailyLogs).where(and(eq(dailyLogs.userId, userId), eq(dailyLogs.date, date)));
  if (!log) {
    [log] = await db.insert(dailyLogs).values({ userId, date }).returning();
  }
  return log;
}

export async function updateDailyLog(userId: number, date: string, data: Partial<{ sleepQuality: number; sleepHours: string; moodScore: number; energyLevel: number; waterTotal: number; completionPct: number }>) {
  await getOrCreateDailyLog(userId, date);
  const [log] = await db.update(dailyLogs).set(data).where(and(eq(dailyLogs.userId, userId), eq(dailyLogs.date, date))).returning();
  return log;
}

export async function addWaterEntry(userId: number, date: string, amount: number) {
  const [entry] = await db.insert(waterEntries).values({ userId, date, amount }).returning();
  const result = await db.select({ total: sql<number>`COALESCE(SUM(${waterEntries.amount}), 0)` }).from(waterEntries).where(and(eq(waterEntries.userId, userId), eq(waterEntries.date, date)));
  const total = Number(result[0]?.total || 0);
  await updateDailyLog(userId, date, { waterTotal: total });
  return { entry, total };
}

export async function getWaterEntries(userId: number, date: string): Promise<WaterEntry[]> {
  return db.select().from(waterEntries).where(and(eq(waterEntries.userId, userId), eq(waterEntries.date, date))).orderBy(asc(waterEntries.loggedAt));
}

export async function deleteLastWaterEntry(userId: number, date: string) {
  const entries = await db.select().from(waterEntries).where(and(eq(waterEntries.userId, userId), eq(waterEntries.date, date))).orderBy(desc(waterEntries.loggedAt)).limit(1);
  if (entries.length > 0) {
    await db.delete(waterEntries).where(eq(waterEntries.id, entries[0].id));
    const result = await db.select({ total: sql<number>`COALESCE(SUM(${waterEntries.amount}), 0)` }).from(waterEntries).where(and(eq(waterEntries.userId, userId), eq(waterEntries.date, date)));
    const total = Number(result[0]?.total || 0);
    await updateDailyLog(userId, date, { waterTotal: total });
    return total;
  }
  return 0;
}

export async function addFoodEntry(userId: number, data: { date: string; name: string; calories?: number; protein?: string; carbs?: string; fat?: string; rating?: string; giNote?: string; mealType?: string }) {
  const [entry] = await db.insert(foodEntries).values({ userId, ...data }).returning();
  return entry;
}

export async function getFoodEntries(userId: number, date: string): Promise<FoodEntry[]> {
  return db.select().from(foodEntries).where(and(eq(foodEntries.userId, userId), eq(foodEntries.date, date))).orderBy(asc(foodEntries.loggedAt));
}

export async function deleteFoodEntry(id: number) {
  await db.delete(foodEntries).where(eq(foodEntries.id, id));
}

export async function getSupplementLogs(userId: number, date: string): Promise<SupplementLog[]> {
  return db.select().from(supplementLogs).where(and(eq(supplementLogs.userId, userId), eq(supplementLogs.date, date)));
}

export async function upsertSupplementLog(userId: number, supplementId: number, date: string, taken: boolean) {
  const existing = await db.select().from(supplementLogs).where(and(eq(supplementLogs.userId, userId), eq(supplementLogs.supplementId, supplementId), eq(supplementLogs.date, date)));
  if (existing.length > 0) {
    const [log] = await db.update(supplementLogs).set({ taken }).where(eq(supplementLogs.id, existing[0].id)).returning();
    return log;
  }
  const [log] = await db.insert(supplementLogs).values({ userId, supplementId, date, taken }).returning();
  return log;
}

export async function getSupplementAdherence(userId: number, startDate: string, endDate: string) {
  const logs = await db.select().from(supplementLogs).where(and(eq(supplementLogs.userId, userId), between(supplementLogs.date, startDate, endDate)));
  return logs;
}

export async function logPeriod(userId: number, date: string, flow: string) {
  const existing = await db.select().from(periodEntries).where(and(eq(periodEntries.userId, userId), eq(periodEntries.date, date)));
  if (existing.length > 0) {
    const [entry] = await db.update(periodEntries).set({ flow }).where(eq(periodEntries.id, existing[0].id)).returning();
    return entry;
  }
  const [entry] = await db.insert(periodEntries).values({ userId, date, flow }).returning();
  return entry;
}

export async function deletePeriodEntry(userId: number, date: string) {
  await db.delete(periodEntries).where(and(eq(periodEntries.userId, userId), eq(periodEntries.date, date)));
}

export async function getPeriodEntries(userId: number, year: number, month: number): Promise<PeriodEntry[]> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;
  return db.select().from(periodEntries).where(and(eq(periodEntries.userId, userId), between(periodEntries.date, startDate, endDate))).orderBy(asc(periodEntries.date));
}

export async function getPeriodHistory(userId: number): Promise<PeriodEntry[]> {
  return db.select().from(periodEntries).where(eq(periodEntries.userId, userId)).orderBy(desc(periodEntries.date)).limit(180);
}

export async function getStreak(userId: number): Promise<Streak | undefined> {
  const [streak] = await db.select().from(streaks).where(eq(streaks.userId, userId));
  return streak;
}

export async function updateStreak(userId: number, data: Partial<{ currentStreak: number; longestStreak: number; graceDaysRemaining: number; lastCompleteDate: string }>) {
  const [streak] = await db.update(streaks).set(data).where(eq(streaks.userId, userId)).returning();
  return streak;
}

export async function getDailyLogsRange(userId: number, startDate: string, endDate: string) {
  return db.select().from(dailyLogs).where(and(eq(dailyLogs.userId, userId), between(dailyLogs.date, startDate, endDate)));
}

export async function getFoodEntriesRange(userId: number, startDate: string, endDate: string) {
  return db.select().from(foodEntries).where(and(eq(foodEntries.userId, userId), between(foodEntries.date, startDate, endDate)));
}
