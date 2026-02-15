import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import bcrypt from "bcryptjs";
import { registerSchema, loginSchema } from "../shared/schema";
import { authMiddleware, generateToken, type AuthRequest } from "./middleware/auth";
import * as storage from "./storage";
import { calculateCompletion } from "./services/completion";
import { analyzeFood } from "./services/aiFood";

export async function registerRoutes(app: Express): Promise<Server> {

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });

      const existing = await storage.getUserByEmail(parsed.data.email);
      if (existing) return res.status(409).json({ message: "Email already registered" });

      const passwordHash = await bcrypt.hash(parsed.data.password, 10);
      const user = await storage.createUser(parsed.data.email, passwordHash, parsed.data.name);
      const token = generateToken(user.id);
      res.json({ token, user: { id: user.id, email: user.email, name: user.name, onboardingComplete: user.onboardingComplete } });
    } catch (err) {
      console.error("Register error:", err);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

      const user = await storage.getUserByEmail(parsed.data.email);
      if (!user) return res.status(401).json({ message: "Invalid email or password" });

      const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!valid) return res.status(401).json({ message: "Invalid email or password" });

      const token = generateToken(user.id);
      res.json({ token, user: { id: user.id, email: user.email, name: user.name, waterGoal: user.waterGoal, catEnabled: user.catEnabled, onboardingComplete: user.onboardingComplete, pcosStatus: user.pcosStatus, createdAt: user.createdAt } });
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.get("/api/auth/me", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const user = await storage.getUserById(req.userId!);
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json({ id: user.id, email: user.email, name: user.name, waterGoal: user.waterGoal, catEnabled: user.catEnabled, onboardingComplete: user.onboardingComplete, pcosStatus: user.pcosStatus, createdAt: user.createdAt });
    } catch (err) {
      res.status(500).json({ message: "Failed to get user" });
    }
  });

  app.put("/api/user/onboarding", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { name, pcosStatus, supplements, waterGoal } = req.body;
      await storage.updateUser(req.userId!, { name, pcosStatus, waterGoal, onboardingComplete: true });
      if (supplements && Array.isArray(supplements)) {
        for (const supp of supplements) {
          await storage.createSupplementConfig(req.userId!, supp.name, supp.timeOfDay || "morning");
        }
      }
      const user = await storage.getUserById(req.userId!);
      res.json(user);
    } catch (err) {
      console.error("Onboarding error:", err);
      res.status(500).json({ message: "Onboarding failed" });
    }
  });

  app.put("/api/user/settings", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { waterGoal, catEnabled, name } = req.body;
      const data: any = {};
      if (waterGoal !== undefined) data.waterGoal = waterGoal;
      if (catEnabled !== undefined) data.catEnabled = catEnabled;
      if (name !== undefined) data.name = name;
      const user = await storage.updateUser(req.userId!, data);
      res.json(user);
    } catch (err) {
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  app.get("/api/user/supplements", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const configs = await storage.getSupplementConfigs(req.userId!);
      res.json(configs);
    } catch (err) {
      res.status(500).json({ message: "Failed to get supplements" });
    }
  });

  app.post("/api/user/supplements", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { name, timeOfDay } = req.body;
      const config = await storage.createSupplementConfig(req.userId!, name, timeOfDay || "morning");
      res.json(config);
    } catch (err) {
      res.status(500).json({ message: "Failed to add supplement" });
    }
  });

  app.delete("/api/user/supplements/:id", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      await storage.deleteSupplementConfig(parseInt(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete supplement" });
    }
  });

  app.get("/api/daily/:date", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { date } = req.params;
      const user = await storage.getUserById(req.userId!);
      if (!user) return res.status(404).json({ message: "User not found" });

      const dailyLog = await storage.getOrCreateDailyLog(req.userId!, date);
      const waterEntriesList = await storage.getWaterEntries(req.userId!, date);
      const foodEntriesList = await storage.getFoodEntries(req.userId!, date);
      const suppConfigs = await storage.getSupplementConfigs(req.userId!);
      const suppLogs = await storage.getSupplementLogs(req.userId!, date);
      const streak = await storage.getStreak(req.userId!);

      const completion = calculateCompletion(
        { sleepQuality: dailyLog.sleepQuality, moodScore: dailyLog.moodScore },
        suppLogs,
        foodEntriesList,
        dailyLog.waterTotal || 0,
        user.waterGoal || 2000
      );

      res.json({
        date,
        sleep: { quality: dailyLog.sleepQuality, hours: dailyLog.sleepHours ? parseFloat(dailyLog.sleepHours) : null },
        mood: { score: dailyLog.moodScore, energy: dailyLog.energyLevel },
        water: {
          total: dailyLog.waterTotal || 0,
          goal: user.waterGoal || 2000,
          entries: waterEntriesList.map(e => ({ id: e.id, amount: e.amount, time: e.loggedAt })),
        },
        supplements: {
          configs: suppConfigs,
          logs: suppLogs,
        },
        food: foodEntriesList,
        completion,
        streak: { current: streak?.currentStreak || 0, graceAvailable: (streak?.graceDaysRemaining || 0) > 0 },
      });
    } catch (err) {
      console.error("Daily log error:", err);
      res.status(500).json({ message: "Failed to get daily data" });
    }
  });

  app.put("/api/daily/:date/sleep", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { date } = req.params;
      const { quality, hours } = req.body;
      const log = await storage.updateDailyLog(req.userId!, date, { sleepQuality: quality, sleepHours: String(hours) });
      res.json(log);
    } catch (err) {
      res.status(500).json({ message: "Failed to log sleep" });
    }
  });

  app.put("/api/daily/:date/mood", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { date } = req.params;
      const { score, energy } = req.body;
      const log = await storage.updateDailyLog(req.userId!, date, { moodScore: score, energyLevel: energy });
      res.json(log);
    } catch (err) {
      res.status(500).json({ message: "Failed to log mood" });
    }
  });

  app.put("/api/daily/:date/water", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { date } = req.params;
      const { amount } = req.body;
      const result = await storage.addWaterEntry(req.userId!, date, amount);
      res.json(result);
    } catch (err) {
      res.status(500).json({ message: "Failed to add water" });
    }
  });

  app.delete("/api/daily/:date/water/last", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { date } = req.params;
      const total = await storage.deleteLastWaterEntry(req.userId!, date);
      res.json({ total });
    } catch (err) {
      res.status(500).json({ message: "Failed to undo water" });
    }
  });

  app.put("/api/daily/:date/supplements", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { date } = req.params;
      const entries = req.body;
      for (const [supplementId, taken] of Object.entries(entries)) {
        await storage.upsertSupplementLog(req.userId!, parseInt(supplementId), date, taken as boolean);
      }
      const logs = await storage.getSupplementLogs(req.userId!, date);
      res.json(logs);
    } catch (err) {
      res.status(500).json({ message: "Failed to log supplements" });
    }
  });

  app.post("/api/food/analyze", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { image } = req.body;
      if (!image) return res.status(400).json({ message: "Image required" });
      const result = await analyzeFood(image);
      res.json(result);
    } catch (err) {
      console.error("Food analysis error:", err);
      res.status(500).json({ message: "Food analysis failed" });
    }
  });

  app.post("/api/food/log", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const entry = await storage.addFoodEntry(req.userId!, req.body);
      res.json(entry);
    } catch (err) {
      res.status(500).json({ message: "Failed to log food" });
    }
  });

  app.get("/api/food/:date", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const entries = await storage.getFoodEntries(req.userId!, req.params.date);
      res.json(entries);
    } catch (err) {
      res.status(500).json({ message: "Failed to get food entries" });
    }
  });

  app.delete("/api/food/:id", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      await storage.deleteFoodEntry(parseInt(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete food entry" });
    }
  });

  app.get("/api/cycle/calendar/:year/:month", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const entries = await storage.getPeriodEntries(req.userId!, parseInt(req.params.year), parseInt(req.params.month));
      res.json(entries);
    } catch (err) {
      res.status(500).json({ message: "Failed to get calendar" });
    }
  });

  app.put("/api/cycle/log", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { date, flow } = req.body;
      const entry = await storage.logPeriod(req.userId!, date, flow);
      res.json(entry);
    } catch (err) {
      res.status(500).json({ message: "Failed to log period" });
    }
  });

  app.delete("/api/cycle/:date", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      await storage.deletePeriodEntry(req.userId!, req.params.date);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete period entry" });
    }
  });

  app.get("/api/cycle/history", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const entries = await storage.getPeriodHistory(req.userId!);
      const periods: { startDate: string; endDate: string; days: number; flows: string[] }[] = [];
      let currentPeriod: { startDate: string; endDate: string; days: number; flows: string[] } | null = null;

      const sorted = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      for (const entry of sorted) {
        const entryDate = new Date(entry.date);
        if (!currentPeriod) {
          currentPeriod = { startDate: entry.date, endDate: entry.date, days: 1, flows: [entry.flow] };
        } else {
          const lastDate = new Date(currentPeriod.endDate);
          const dayDiff = (entryDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
          if (dayDiff <= 2) {
            currentPeriod.endDate = entry.date;
            currentPeriod.days++;
            currentPeriod.flows.push(entry.flow);
          } else {
            periods.push(currentPeriod);
            currentPeriod = { startDate: entry.date, endDate: entry.date, days: 1, flows: [entry.flow] };
          }
        }
      }
      if (currentPeriod) periods.push(currentPeriod);

      res.json(periods.reverse().slice(0, 12));
    } catch (err) {
      res.status(500).json({ message: "Failed to get period history" });
    }
  });

  app.get("/api/export/summary", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { from, to } = req.query;
      if (!from || !to) return res.status(400).json({ message: "from and to dates required" });

      const user = await storage.getUserById(req.userId!);
      const dailyLogsList = await storage.getDailyLogsRange(req.userId!, from as string, to as string);
      const foodEntriesList = await storage.getFoodEntriesRange(req.userId!, from as string, to as string);
      const periodHistory = await storage.getPeriodHistory(req.userId!);
      const suppConfigs = await storage.getSupplementConfigs(req.userId!);
      const suppAdherence = await storage.getSupplementAdherence(req.userId!, from as string, to as string);

      const totalDays = dailyLogsList.length || 1;

      const avgCalories = foodEntriesList.length > 0 ? Math.round(foodEntriesList.reduce((sum, f) => sum + (f.calories || 0), 0) / totalDays) : 0;
      const ratingCounts = { good: 0, moderate: 0, limit: 0 };
      foodEntriesList.forEach(f => { if (f.rating && ratingCounts[f.rating as keyof typeof ratingCounts] !== undefined) ratingCounts[f.rating as keyof typeof ratingCounts]++; });

      const avgWater = Math.round(dailyLogsList.reduce((sum, d) => sum + (d.waterTotal || 0), 0) / totalDays);
      const waterGoalMet = dailyLogsList.filter(d => (d.waterTotal || 0) >= (user?.waterGoal || 2000)).length;

      const moodLogs = dailyLogsList.filter(d => d.moodScore !== null);
      const avgMood = moodLogs.length > 0 ? (moodLogs.reduce((sum, d) => sum + (d.moodScore || 0), 0) / moodLogs.length).toFixed(1) : "N/A";

      const sleepLogs = dailyLogsList.filter(d => d.sleepQuality !== null);
      const avgSleepQuality = sleepLogs.length > 0 ? (sleepLogs.reduce((sum, d) => sum + (d.sleepQuality || 0), 0) / sleepLogs.length).toFixed(1) : "N/A";
      const avgSleepHours = sleepLogs.length > 0 ? (sleepLogs.reduce((sum, d) => sum + (d.sleepHours ? parseFloat(d.sleepHours) : 0), 0) / sleepLogs.length).toFixed(1) : "N/A";

      const lowEnergyDays = dailyLogsList.filter(d => d.energyLevel !== null && (d.energyLevel || 0) <= 2).length;

      res.json({
        period: { from, to },
        user: { name: user?.name },
        cycle: periodHistory.slice(0, 3),
        nutrition: { avgCalories, ratingCounts, totalMeals: foodEntriesList.length },
        water: { avgDaily: avgWater, goalMetDays: waterGoalMet, totalDays },
        moodSleep: { avgMood, avgSleepQuality, avgSleepHours, lowEnergyDays },
        supplements: suppConfigs.map(s => {
          const logs = suppAdherence.filter(l => l.supplementId === s.id);
          const taken = logs.filter(l => l.taken).length;
          return { name: s.name, taken, total: totalDays, pct: Math.round((taken / totalDays) * 100) };
        }),
      });
    } catch (err) {
      console.error("Export error:", err);
      res.status(500).json({ message: "Failed to generate summary" });
    }
  });

  app.put("/api/streak/update", authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
      const { date } = req.body;
      const user = await storage.getUserById(req.userId!);
      if (!user) return res.status(404).json({ message: "User not found" });

      const dailyLog = await storage.getOrCreateDailyLog(req.userId!, date);
      const suppLogs = await storage.getSupplementLogs(req.userId!, date);
      const foodEntriesList = await storage.getFoodEntries(req.userId!, date);

      const completion = calculateCompletion(
        { sleepQuality: dailyLog.sleepQuality, moodScore: dailyLog.moodScore },
        suppLogs,
        foodEntriesList,
        dailyLog.waterTotal || 0,
        user.waterGoal || 2000
      );

      await storage.updateDailyLog(req.userId!, date, { completionPct: completion.pct });

      const streak = await storage.getStreak(req.userId!);
      if (completion.pct >= 100 && streak) {
        const lastComplete = streak.lastCompleteDate;
        const today = new Date(date);
        let newStreak = streak.currentStreak;
        let graceRemaining = streak.graceDaysRemaining || 0;

        if (lastComplete) {
          const last = new Date(lastComplete);
          const dayDiff = Math.floor((today.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
          if (dayDiff === 1) {
            newStreak++;
          } else if (dayDiff === 2 && graceRemaining > 0) {
            newStreak++;
            graceRemaining--;
          } else if (dayDiff > 2) {
            newStreak = 1;
            graceRemaining = 0;
          }
        } else {
          newStreak = 1;
        }

        if (newStreak > 0 && newStreak % 7 === 0) {
          graceRemaining = 1;
        }

        await storage.updateStreak(req.userId!, {
          currentStreak: newStreak,
          longestStreak: Math.max(newStreak, streak.longestStreak || 0),
          graceDaysRemaining: graceRemaining,
          lastCompleteDate: date,
        });
      }

      const updatedStreak = await storage.getStreak(req.userId!);
      res.json({ completion, streak: { current: updatedStreak?.currentStreak || 0, graceAvailable: (updatedStreak?.graceDaysRemaining || 0) > 0 } });
    } catch (err) {
      console.error("Streak update error:", err);
      res.status(500).json({ message: "Failed to update streak" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
