import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, typography } from '@/constants/tokens';
import { apiGet, apiPut, apiDelete } from '@/lib/api';

interface PeriodEntry {
  id: number;
  date: string;
  flow: string;
}

interface PeriodHistory {
  startDate: string;
  endDate: string;
  days: number;
  flows: string[];
}

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FLOWS = ['spotting', 'light', 'medium', 'heavy'];
const FLOW_LABELS: Record<string, string> = { spotting: 'Spotting', light: 'Light', medium: 'Medium', heavy: 'Heavy' };

function getToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function CycleScreen() {
  const insets = useSafeAreaInsets();
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [entries, setEntries] = useState<PeriodEntry[]>([]);
  const [history, setHistory] = useState<PeriodHistory[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const today = getToday();

  const loadData = useCallback(async () => {
    try {
      const [cal, hist] = await Promise.all([
        apiGet<PeriodEntry[]>(`/api/cycle/calendar/${year}/${month}`),
        apiGet<PeriodHistory[]>('/api/cycle/history'),
      ]);
      setEntries(cal);
      setHistory(hist);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => { loadData(); }, [loadData]);

  function prevMonth() {
    if (month === 1) { setMonth(12); setYear(year - 1); }
    else setMonth(month - 1);
  }

  function nextMonth() {
    if (month === 12) { setMonth(1); setYear(year + 1); }
    else setMonth(month + 1);
  }

  function getDaysInMonth(y: number, m: number): number {
    return new Date(y, m, 0).getDate();
  }

  function getFirstDayOfWeek(y: number, m: number): number {
    return new Date(y, m - 1, 1).getDay();
  }

  async function toggleFlow(flow: string) {
    if (!selectedDate) return;
    const existing = entries.find(e => e.date === selectedDate);
    try {
      if (existing && existing.flow === flow) {
        await apiDelete(`/api/cycle/${selectedDate}`);
      } else {
        await apiPut('/api/cycle/log', { date: selectedDate, flow });
      }
      await loadData();
    } catch (err) { console.error(err); }
  }

  function getFlowForDate(dateStr: string): string | null {
    const entry = entries.find(e => e.date === dateStr);
    return entry ? entry.flow : null;
  }

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfWeek(year, month);
  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarDays.push(null);
  for (let i = 1; i <= daysInMonth; i++) calendarDays.push(i);

  const selectedFlow = selectedDate ? getFlowForDate(selectedDate) : null;
  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  if (loading) {
    return (
      <View style={[styles.loadCenter, { paddingTop: insets.top + webTopInset }]}>
        <ActivityIndicator size="large" color={colors.rose} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + webTopInset + 16, paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 0) + 100 }}
    >
      <View style={styles.px}>
        <Text style={styles.title}>Cycle</Text>
      </View>

      <View style={[styles.px, { marginTop: 8 }]}>
        <View style={styles.card}>
          <View style={styles.monthHeader}>
            <TouchableOpacity onPress={prevMonth} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Feather name="chevron-left" size={20} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.monthText}>{MONTHS[month - 1]} {year}</Text>
            <TouchableOpacity onPress={nextMonth} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Feather name="chevron-right" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {DAYS.map((d, i) => (
              <View key={i} style={styles.weekCell}>
                <Text style={styles.weekLabel}>{d}</Text>
              </View>
            ))}
          </View>

          <View style={styles.calendarGrid}>
            {calendarDays.map((day, i) => {
              if (day === null) return <View key={i} style={styles.dayCell} />;
              const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isToday = dateStr === today;
              const flow = getFlowForDate(dateStr);
              const isSelected = dateStr === selectedDate;
              return (
                <TouchableOpacity
                  key={i}
                  style={[styles.dayCell, flow && styles.dayCellPeriod, isSelected && styles.dayCellSelected]}
                  onPress={() => setSelectedDate(dateStr === selectedDate ? null : dateStr)}
                >
                  <Text style={[styles.dayText, flow && styles.dayTextPeriod, isSelected && styles.dayTextSelected]}>
                    {day}
                  </Text>
                  {isToday && <View style={styles.todayDot} />}
                  {flow && <View style={styles.periodDot} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      {selectedDate && (
        <View style={[styles.px, { marginTop: 12 }]}>
          <View style={styles.card}>
            <Text style={styles.label}>LOG FLOW FOR {selectedDate}</Text>
            <View style={styles.flowRow}>
              {FLOWS.map(flow => (
                <TouchableOpacity
                  key={flow}
                  style={[styles.flowChip, selectedFlow === flow && styles.flowChipActive]}
                  onPress={() => toggleFlow(flow)}
                >
                  <Text style={[styles.flowChipText, selectedFlow === flow && styles.flowChipTextActive]}>
                    {FLOW_LABELS[flow]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      )}

      <View style={[styles.px, { marginTop: 20 }]}>
        <View style={styles.card}>
          <View style={styles.noteCard}>
            <Feather name="info" size={14} color={colors.textLight} />
            <Text style={styles.noteText}>
              We don't predict your next period because PCOS cycles are naturally irregular.
            </Text>
          </View>
        </View>
      </View>

      {history.length > 0 && (
        <View style={[styles.px, { marginTop: 12 }]}>
          <View style={styles.card}>
            <Text style={styles.label}>PERIOD HISTORY</Text>
            {history.slice(0, 6).map((period, i) => {
              const start = new Date(period.startDate);
              const end = new Date(period.endDate);
              const startStr = `${MONTHS[start.getMonth()].slice(0, 3)} ${start.getDate()}`;
              const endStr = `${MONTHS[end.getMonth()].slice(0, 3)} ${end.getDate()}`;
              return (
                <View key={i} style={styles.historyItem}>
                  <Text style={styles.historyDate}>
                    {startStr} – {endStr}
                  </Text>
                  <Text style={styles.historyDays}>{period.days} days</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  loadCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  px: { paddingHorizontal: 16 },
  title: { ...typography.pageTitle },
  card: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: 12, padding: 14,
  },
  label: { ...typography.label, marginBottom: 10 },
  monthHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 16,
  },
  monthText: { fontSize: 16, fontWeight: '700', color: colors.text },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekCell: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  weekLabel: { fontSize: 10, fontWeight: '600', color: colors.textLight, textTransform: 'uppercase' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center',
    position: 'relative',
  },
  dayCellPeriod: { backgroundColor: colors.roseSoft, borderRadius: 8 },
  dayCellSelected: { backgroundColor: colors.roseLight, borderRadius: 8 },
  dayText: { fontSize: 13, color: colors.text, fontWeight: '500' },
  dayTextPeriod: { color: colors.roseDark },
  dayTextSelected: { color: colors.roseDark, fontWeight: '700' },
  todayDot: {
    position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2,
    backgroundColor: colors.rose,
  },
  periodDot: {
    position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2,
    backgroundColor: colors.rose,
  },
  flowRow: { flexDirection: 'row', gap: 8 },
  flowChip: {
    flex: 1, paddingVertical: 10, borderRadius: 8,
    backgroundColor: colors.subtle, alignItems: 'center',
  },
  flowChipActive: { backgroundColor: colors.rose },
  flowChipText: { fontSize: 12, fontWeight: '600', color: colors.textMid },
  flowChipTextActive: { color: '#fff' },
  noteCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
  },
  noteText: { ...typography.body, fontSize: 12, flex: 1, lineHeight: 18 },
  historyItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.subtle,
  },
  historyDate: { fontSize: 13, fontWeight: '500', color: colors.text },
  historyDays: { fontSize: 12, color: colors.textLight },
});
