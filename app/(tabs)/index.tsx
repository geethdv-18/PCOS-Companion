import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, RefreshControl, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, typography } from '@/constants/tokens';
import { useAuth } from '@/context/AuthContext';
import { apiGet, apiPut } from '@/lib/api';
import Cat from '@/components/Cat';

function getToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isMorning(): boolean {
  return new Date().getHours() < 16;
}

function formatDate(): string {
  const d = new Date();
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}`;
}

const SLEEP_LABELS = ['Rough', 'Poor', 'Okay', 'Good', 'Great'];
const MOOD_LABELS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];

type CatState = 'sleeping' | 'sleepy' | 'curious' | 'playful' | 'purring';

interface DailyData {
  sleep: { quality: number | null; hours: number | null };
  mood: { score: number | null; energy: number | null };
  water: { total: number; goal: number; entries: any[] };
  completion: { pct: number; tasks: Record<string, boolean>; catState: CatState };
  streak: { current: number; graceAvailable: boolean };
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [data, setData] = useState<DailyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sleepHours, setSleepHours] = useState(7.5);

  const today = getToday();
  const morning = isMorning();

  const loadData = useCallback(async () => {
    try {
      const result = await apiGet<DailyData>(`/api/daily/${today}`);
      setData(result);
      if (result.sleep.hours) setSleepHours(result.sleep.hours);
    } catch (err) {
      console.error('Load data error:', err);
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  async function logSleep(quality: number) {
    try {
      await apiPut(`/api/daily/${today}/sleep`, { quality, hours: sleepHours });
      await apiPut('/api/streak/update', { date: today });
      await loadData();
    } catch (err) { console.error(err); }
  }

  async function adjustHours(delta: number) {
    const newH = Math.max(0, Math.min(16, sleepHours + delta));
    setSleepHours(newH);
    if (data?.sleep.quality) {
      await apiPut(`/api/daily/${today}/sleep`, { quality: data.sleep.quality, hours: newH });
    }
  }

  async function logMood(score: number) {
    try {
      await apiPut(`/api/daily/${today}/mood`, { score, energy: score });
      await apiPut('/api/streak/update', { date: today });
      await loadData();
    } catch (err) { console.error(err); }
  }

  async function addWater(amount: number) {
    try {
      await apiPut(`/api/daily/${today}/water`, { amount });
      await apiPut('/api/streak/update', { date: today });
      await loadData();
    } catch (err) { console.error(err); }
  }

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: insets.top + webTopInset }]}>
        <ActivityIndicator size="large" color={colors.rose} />
      </View>
    );
  }

  const completion = data?.completion || { pct: 0, tasks: {}, catState: 'sleeping' as CatState };
  const streak = data?.streak || { current: 0, graceAvailable: false };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + webTopInset + 16, paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 0) + 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.rose} />}
    >
      <View style={styles.px}>
        <Text style={styles.greeting}>
          {morning ? 'Good morning' : 'Good evening'}, {user?.name || 'there'}
        </Text>
        <Text style={styles.dateText}>{formatDate()}</Text>
      </View>

      <View style={[styles.px, { marginTop: 20 }]}>
        <View style={styles.streakCard}>
          <Text style={styles.streakNumber}>{streak.current} days</Text>
          <Text style={styles.streakSub}>
            {streak.graceAvailable ? 'Grace day available' : streak.current > 0 ? 'Current streak' : 'Start your streak'}
          </Text>
        </View>
      </View>

      {user?.catEnabled !== false && (
        <View style={[styles.px, { marginTop: 12 }]}>
          <View style={styles.card}>
            <View style={styles.catRow}>
              <Cat state={completion.catState} size={56} />
              <View style={styles.catInfo}>
                <Text style={styles.catLabel}>
                  {completion.catState === 'sleeping' ? 'Napping' :
                   completion.catState === 'sleepy' ? 'Waking up' :
                   completion.catState === 'curious' ? 'Curious' :
                   completion.catState === 'playful' ? 'Playful' : 'Purring'}
                </Text>
                <Text style={styles.catPct}>{completion.pct}% complete</Text>
                <View style={styles.segments}>
                  {[0, 1, 2, 3, 4].map(i => (
                    <View key={i} style={[styles.segment, completion.pct >= (i + 1) * 20 && styles.segmentFilled]} />
                  ))}
                </View>
              </View>
            </View>
          </View>
        </View>
      )}

      <View style={[styles.px, { marginTop: 12 }]}>
        <View style={styles.card}>
          {morning ? (
            <>
              <Text style={styles.label}>HOW DID YOU SLEEP?</Text>
              <View style={styles.btnRow}>
                {SLEEP_LABELS.map((label, i) => (
                  <TouchableOpacity
                    key={label}
                    style={[styles.qualityBtn, data?.sleep.quality === i + 1 && styles.qualityBtnActive]}
                    onPress={() => logSleep(i + 1)}
                  >
                    <Text style={[styles.qualityBtnText, data?.sleep.quality === i + 1 && styles.qualityBtnTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.hourRow}>
                <TouchableOpacity style={styles.hourBtn} onPress={() => adjustHours(-0.5)}>
                  <Feather name="minus" size={16} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.hourValue}>{sleepHours.toFixed(1)}h</Text>
                <TouchableOpacity style={styles.hourBtn} onPress={() => adjustHours(0.5)}>
                  <Feather name="plus" size={16} color={colors.text} />
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.label}>HOW ARE YOU FEELING?</Text>
              <View style={styles.btnRow}>
                {MOOD_LABELS.map((label, i) => (
                  <TouchableOpacity
                    key={label}
                    style={[styles.qualityBtn, data?.mood.score === i + 1 && styles.qualityBtnActive]}
                    onPress={() => logMood(i + 1)}
                  >
                    <Text style={[styles.qualityBtnText, data?.mood.score === i + 1 && styles.qualityBtnTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </View>
      </View>

      <View style={[styles.px, { marginTop: 12 }]}>
        <View style={styles.card}>
          <View style={styles.waterHeader}>
            <Text style={styles.label}>WATER</Text>
            <Text style={styles.waterCount}>
              {data?.water.total || 0} / {data?.water.goal || 2000} ml
            </Text>
          </View>
          <View style={styles.progressBg}>
            <View style={[styles.progressFill, { width: `${Math.min(100, ((data?.water.total || 0) / (data?.water.goal || 2000)) * 100)}%` }]} />
          </View>
          <View style={styles.waterBtns}>
            <TouchableOpacity style={styles.waterBtnSmall} onPress={() => addWater(250)}>
              <Text style={styles.waterBtnSmallText}>+ 250ml</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.waterBtnLarge} onPress={() => addWater(500)}>
              <Text style={styles.waterBtnLargeText}>+ 500ml</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={[styles.px, { marginTop: 12 }]}>
        <View style={styles.card}>
          <Text style={styles.label}>TODAY</Text>
          <View style={styles.checklistRow}>
            {['sleep', 'supplements', 'food', 'water', 'mood'].map(task => {
              const done = completion.tasks[task];
              const labels: Record<string, string> = { sleep: 'Sleep', supplements: 'Suppl.', food: 'Food', water: 'Water', mood: 'Mood' };
              return (
                <View key={task} style={[styles.checkChip, done && styles.checkChipDone]}>
                  {done && <Feather name="check" size={10} color={colors.roseDark} style={{ marginRight: 3 }} />}
                  <Text style={[styles.checkChipText, done && styles.checkChipTextDone]}>
                    {labels[task]}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  px: { paddingHorizontal: 16 },
  greeting: { ...typography.pageTitle },
  dateText: { ...typography.body, fontSize: 13, marginTop: 4 },
  streakCard: {
    backgroundColor: colors.roseSoft, borderWidth: 1, borderColor: colors.roseLight,
    borderRadius: 12, padding: 16,
  },
  streakNumber: { fontSize: 24, fontWeight: '800', color: colors.text },
  streakSub: { ...typography.body, fontSize: 12, marginTop: 4 },
  card: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: 12, padding: 12,
  },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  catInfo: { flex: 1 },
  catLabel: { ...typography.cardTitle },
  catPct: { ...typography.body, fontSize: 11, marginTop: 2 },
  segments: { flexDirection: 'row', gap: 3, marginTop: 6 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.subtle },
  segmentFilled: { backgroundColor: colors.rose },
  label: { ...typography.label, marginBottom: 10 },
  btnRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  qualityBtn: {
    flex: 1, minWidth: 50, paddingVertical: 8, borderRadius: 6,
    backgroundColor: colors.subtle, alignItems: 'center',
  },
  qualityBtnActive: { backgroundColor: colors.rose },
  qualityBtnText: { fontSize: 11, fontWeight: '600', color: colors.textMid },
  qualityBtnTextActive: { color: '#fff' },
  hourRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, gap: 16 },
  hourBtn: {
    width: 36, height: 36, borderRadius: 18, borderWidth: 1,
    borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  hourValue: { fontSize: 20, fontWeight: '700', color: colors.text, minWidth: 60, textAlign: 'center' },
  waterHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  waterCount: { ...typography.cardTitle, fontSize: 12 },
  progressBg: { height: 4, borderRadius: 2, backgroundColor: colors.subtle },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: colors.rose },
  waterBtns: { flexDirection: 'row', gap: 8, marginTop: 10 },
  waterBtnSmall: {
    flex: 1, paddingVertical: 8, borderRadius: 6,
    backgroundColor: colors.subtle, alignItems: 'center',
  },
  waterBtnSmallText: { fontSize: 12, fontWeight: '600', color: colors.textMid },
  waterBtnLarge: {
    flex: 1, paddingVertical: 8, borderRadius: 6,
    backgroundColor: colors.roseLight, alignItems: 'center',
  },
  waterBtnLargeText: { fontSize: 12, fontWeight: '600', color: colors.roseDark },
  checklistRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  checkChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12,
    backgroundColor: colors.subtle,
  },
  checkChipDone: { backgroundColor: colors.roseLight },
  checkChipText: { fontSize: 11, fontWeight: '600', color: colors.textLight },
  checkChipTextDone: { color: colors.roseDark },
});
