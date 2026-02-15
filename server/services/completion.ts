import type { SupplementLog, FoodEntry } from "../../shared/schema";

interface DailyLogData {
  sleepQuality: number | null;
  moodScore: number | null;
}

export function calculateCompletion(
  dailyLog: DailyLogData,
  supplementLogs: SupplementLog[],
  foodEntries: FoodEntry[],
  waterTotal: number,
  waterGoal: number
) {
  let completed = 0;
  const tasks: Record<string, boolean> = {};

  tasks.sleep = dailyLog.sleepQuality !== null;
  if (tasks.sleep) completed += 20;

  const totalSupplements = supplementLogs.length;
  const takenCount = supplementLogs.filter(s => s.taken).length;
  tasks.supplements = totalSupplements > 0 && (takenCount / totalSupplements) > 0.5;
  if (tasks.supplements) completed += 20;

  tasks.food = foodEntries.length > 0;
  if (tasks.food) completed += 20;

  tasks.water = waterTotal >= waterGoal;
  if (tasks.water) completed += 20;

  tasks.mood = dailyLog.moodScore !== null;
  if (tasks.mood) completed += 20;

  const catState = completed >= 100 ? 'purring'
    : completed >= 75 ? 'playful'
    : completed >= 50 ? 'curious'
    : completed >= 25 ? 'sleepy'
    : 'sleeping';

  return { pct: completed, tasks, catState };
}
