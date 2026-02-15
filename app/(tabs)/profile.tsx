import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator, TextInput, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, typography } from '@/constants/tokens';
import { useAuth } from '@/context/AuthContext';
import { apiGet, apiPut, apiPost, apiDelete } from '@/lib/api';
import Cat from '@/components/Cat';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

interface SupplementConfig {
  id: number; name: string; timeOfDay: string;
}

function getToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function get30DaysAgo(): string {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysSince(dateStr: string): number {
  const created = new Date(dateStr);
  const now = new Date();
  return Math.max(1, Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)));
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, refreshUser } = useAuth();
  const [supplements, setSupplements] = useState<SupplementConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [waterGoal, setWaterGoal] = useState(user?.waterGoal || 2000);
  const [catEnabled, setCatEnabled] = useState(user?.catEnabled !== false);
  const [showAddSupp, setShowAddSupp] = useState(false);
  const [newSuppName, setNewSuppName] = useState('');
  const [newSuppTime, setNewSuppTime] = useState('morning');
  const [exporting, setExporting] = useState(false);
  const [settingsSection, setSettingsSection] = useState(false);

  const loadSupplements = useCallback(async () => {
    try {
      const supps = await apiGet<SupplementConfig[]>('/api/user/supplements');
      setSupplements(supps);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadSupplements(); }, [loadSupplements]);

  async function updateWaterGoal(delta: number) {
    const newGoal = Math.max(1000, Math.min(4000, waterGoal + delta));
    setWaterGoal(newGoal);
    try {
      await apiPut('/api/user/settings', { waterGoal: newGoal });
      refreshUser();
    } catch (err) { console.error(err); }
  }

  async function toggleCat() {
    const newVal = !catEnabled;
    setCatEnabled(newVal);
    try {
      await apiPut('/api/user/settings', { catEnabled: newVal });
      refreshUser();
    } catch (err) { console.error(err); }
  }

  async function addSupplement() {
    if (!newSuppName.trim()) return;
    try {
      await apiPost('/api/user/supplements', { name: newSuppName.trim(), timeOfDay: newSuppTime });
      setNewSuppName('');
      setShowAddSupp(false);
      await loadSupplements();
    } catch (err) { console.error(err); }
  }

  async function removeSupplement(id: number) {
    try {
      await apiDelete(`/api/user/supplements/${id}`);
      await loadSupplements();
    } catch (err) { console.error(err); }
  }

  async function exportSummary() {
    setExporting(true);
    try {
      const summary = await apiGet<any>(`/api/export/summary?from=${get30DaysAgo()}&to=${getToday()}`);

      const html = `
      <html><head><style>
        body { font-family: -apple-system, sans-serif; padding: 24px; color: #1C1C1E; max-width: 600px; margin: 0 auto; }
        h1 { font-size: 20px; font-weight: 800; margin-bottom: 4px; }
        h2 { font-size: 10px; letter-spacing: 0.5px; text-transform: uppercase; color: #A0A0A5; margin-top: 24px; margin-bottom: 12px; font-weight: 600; }
        .row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; border-bottom: 1px solid #EBEBED; }
        .value { font-weight: 600; }
        .bar-bg { height: 3px; background: #F2F2F3; border-radius: 2px; margin: 4px 0; }
        .bar-fill { height: 3px; background: #C4848E; border-radius: 2px; }
        .disclaimer { font-size: 9px; color: #A0A0A5; margin-top: 32px; line-height: 1.4; }
        .subtitle { font-size: 12px; color: #6B6B6F; }
      </style></head><body>
        <h1>PCOS Buddy Health Summary</h1>
        <p class="subtitle">${summary.user?.name || 'User'} · ${summary.period.from} to ${summary.period.to}</p>

        <h2>Cycle History</h2>
        ${(summary.cycle || []).slice(0, 3).map((p: any) => `<div class="row"><span>${p.startDate} – ${p.endDate}</span><span class="value">${p.days} days</span></div>`).join('')}
        ${summary.cycle?.length === 0 ? '<p style="font-size:12px;color:#A0A0A5">No period data recorded</p>' : ''}

        <h2>Nutrition</h2>
        <div class="row"><span>Average daily calories</span><span class="value">${summary.nutrition.avgCalories}</span></div>
        <div class="row"><span>Total meals logged</span><span class="value">${summary.nutrition.totalMeals}</span></div>
        <div class="row"><span>PCOS-friendly</span><span class="value">${summary.nutrition.ratingCounts.good}</span></div>
        <div class="row"><span>Moderate</span><span class="value">${summary.nutrition.ratingCounts.moderate}</span></div>
        <div class="row"><span>Limit</span><span class="value">${summary.nutrition.ratingCounts.limit}</span></div>

        <h2>Water Intake</h2>
        <div class="row"><span>Average daily intake</span><span class="value">${summary.water.avgDaily} ml</span></div>
        <div class="row"><span>Days goal met</span><span class="value">${summary.water.goalMetDays} of ${summary.water.totalDays}</span></div>

        <h2>Mood & Sleep</h2>
        <div class="row"><span>Average mood score</span><span class="value">${summary.moodSleep.avgMood} / 5</span></div>
        <div class="row"><span>Average sleep quality</span><span class="value">${summary.moodSleep.avgSleepQuality} / 5</span></div>
        <div class="row"><span>Average sleep hours</span><span class="value">${summary.moodSleep.avgSleepHours}h</span></div>
        <div class="row"><span>Low energy days</span><span class="value">${summary.moodSleep.lowEnergyDays}</span></div>

        <h2>Supplements</h2>
        ${(summary.supplements || []).map((s: any) => `
          <div class="row"><span>${s.name}</span><span class="value">${s.pct}%</span></div>
          <div class="bar-bg"><div class="bar-fill" style="width:${s.pct}%"></div></div>
        `).join('')}
        ${summary.supplements?.length === 0 ? '<p style="font-size:12px;color:#A0A0A5">No supplements configured</p>' : ''}

        <p class="disclaimer">This is a self-reported tracking summary, not a medical document. Please consult your healthcare provider for diagnosis and treatment.</p>
      </body></html>`;

      const { uri } = await Print.printToFileAsync({ html, base64: false });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } else {
        Alert.alert('PDF Generated', 'PDF has been saved. Sharing is not available on this device.');
      }
    } catch (err) {
      console.error('Export error:', err);
      Alert.alert('Export Failed', 'Could not generate the summary. Please try again.');
    } finally {
      setExporting(false);
    }
  }

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + webTopInset + 16, paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 0) + 100 }}
    >
      <View style={styles.px}>
        <View style={styles.profileHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user?.name || 'User'}</Text>
            <Text style={styles.trackingSince}>
              Tracking for {user?.createdAt ? daysSince(user.createdAt) : 1} days
            </Text>
          </View>
          {user?.catEnabled !== false && <Cat state="curious" size={44} />}
        </View>
      </View>

      <View style={[styles.px, { marginTop: 20 }]}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Share with Doctor</Text>
          <Text style={styles.sectionSubtitle}>
            Generate a summary of your last 30 days of tracking data.
          </Text>
          <View style={styles.exportBtns}>
            <TouchableOpacity style={styles.exportBtn} onPress={exportSummary} disabled={exporting}>
              {exporting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Feather name="download" size={16} color="#fff" />
                  <Text style={styles.exportBtnText}>Download PDF</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={[styles.px, { marginTop: 20 }]}>
        <TouchableOpacity style={styles.settingsToggle} onPress={() => setSettingsSection(!settingsSection)}>
          <Text style={styles.sectionTitle}>Settings</Text>
          <Feather name={settingsSection ? 'chevron-up' : 'chevron-down'} size={20} color={colors.text} />
        </TouchableOpacity>

        {settingsSection && (
          <View style={[styles.card, { marginTop: 8 }]}>
            <Text style={styles.label}>WATER GOAL</Text>
            <View style={styles.stepper}>
              <TouchableOpacity style={styles.stepperBtn} onPress={() => updateWaterGoal(-250)}>
                <Feather name="minus" size={16} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.stepperValue}>{waterGoal} ml</Text>
              <TouchableOpacity style={styles.stepperBtn} onPress={() => updateWaterGoal(250)}>
                <Feather name="plus" size={16} color={colors.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            <Text style={styles.label}>CAT COMPANION</Text>
            <TouchableOpacity style={styles.toggleRow} onPress={toggleCat}>
              <Text style={styles.toggleText}>{catEnabled ? 'Enabled' : 'Disabled'}</Text>
              <View style={[styles.toggle, catEnabled && styles.toggleActive]}>
                <View style={[styles.toggleDot, catEnabled && styles.toggleDotActive]} />
              </View>
            </TouchableOpacity>

            <View style={styles.divider} />

            <Text style={styles.label}>SUPPLEMENTS</Text>
            {loading ? (
              <ActivityIndicator color={colors.rose} />
            ) : (
              <>
                {supplements.map(supp => (
                  <View key={supp.id} style={styles.suppItem}>
                    <View>
                      <Text style={styles.suppName}>{supp.name}</Text>
                      <Text style={styles.suppTime}>{supp.timeOfDay}</Text>
                    </View>
                    <TouchableOpacity onPress={() => removeSupplement(supp.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                      <Feather name="x" size={16} color={colors.textLight} />
                    </TouchableOpacity>
                  </View>
                ))}

                {showAddSupp ? (
                  <View style={styles.addSuppForm}>
                    <TextInput
                      style={styles.suppInput}
                      value={newSuppName}
                      onChangeText={setNewSuppName}
                      placeholder="Supplement name"
                      placeholderTextColor={colors.textLight}
                    />
                    <View style={styles.suppTimeRow}>
                      <TouchableOpacity
                        style={[styles.timeBtn, newSuppTime === 'morning' && styles.timeBtnActive]}
                        onPress={() => setNewSuppTime('morning')}
                      >
                        <Text style={[styles.timeBtnText, newSuppTime === 'morning' && styles.timeBtnTextActive]}>Morning</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.timeBtn, newSuppTime === 'evening' && styles.timeBtnActive]}
                        onPress={() => setNewSuppTime('evening')}
                      >
                        <Text style={[styles.timeBtnText, newSuppTime === 'evening' && styles.timeBtnTextActive]}>Evening</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.addSuppActions}>
                      <TouchableOpacity style={styles.addBtn} onPress={addSupplement}>
                        <Text style={styles.addBtnText}>Add</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => { setShowAddSupp(false); setNewSuppName(''); }}>
                        <Text style={styles.cancelText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.addSuppBtn} onPress={() => setShowAddSupp(true)}>
                    <Feather name="plus" size={14} color={colors.rose} />
                    <Text style={styles.addSuppBtnText}>Add supplement</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        )}
      </View>

      <View style={[styles.px, { marginTop: 24 }]}>
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Feather name="log-out" size={16} color={colors.red} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.px, { marginTop: 16 }]}>
        <Text style={styles.aboutText}>PCOS Buddy v1.0</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  px: { paddingHorizontal: 16 },
  profileHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { ...typography.pageTitle },
  trackingSince: { ...typography.body, fontSize: 13, marginTop: 4 },
  card: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: 12, padding: 14,
  },
  sectionTitle: { ...typography.sectionHeader },
  sectionSubtitle: { ...typography.body, fontSize: 13, marginTop: 4, lineHeight: 20 },
  exportBtns: { flexDirection: 'row', gap: 8, marginTop: 14 },
  exportBtn: {
    flex: 1, backgroundColor: colors.rose, borderRadius: 8, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  exportBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  settingsToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  label: { ...typography.label, marginBottom: 8, marginTop: 4 },
  stepper: {
    flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 8,
  },
  stepperBtn: {
    width: 36, height: 36, borderRadius: 18, borderWidth: 1,
    borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  stepperValue: { fontSize: 18, fontWeight: '700', color: colors.text, minWidth: 90, textAlign: 'center' },
  divider: { height: 1, backgroundColor: colors.subtle, marginVertical: 14 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleText: { fontSize: 14, color: colors.text },
  toggle: {
    width: 44, height: 26, borderRadius: 13, backgroundColor: colors.subtle,
    justifyContent: 'center', paddingHorizontal: 2,
  },
  toggleActive: { backgroundColor: colors.rose },
  toggleDot: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff',
  },
  toggleDotActive: { alignSelf: 'flex-end' },
  suppItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.subtle,
  },
  suppName: { fontSize: 14, fontWeight: '500', color: colors.text },
  suppTime: { fontSize: 11, color: colors.textLight, marginTop: 2 },
  addSuppBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 10,
  },
  addSuppBtnText: { fontSize: 13, color: colors.rose, fontWeight: '600' },
  addSuppForm: { marginTop: 8 },
  suppInput: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text,
  },
  suppTimeRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  timeBtn: {
    flex: 1, paddingVertical: 8, borderRadius: 6, backgroundColor: colors.subtle,
    alignItems: 'center',
  },
  timeBtnActive: { backgroundColor: colors.roseLight },
  timeBtnText: { fontSize: 12, fontWeight: '600', color: colors.textMid },
  timeBtnTextActive: { color: colors.roseDark },
  addSuppActions: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 10 },
  addBtn: { backgroundColor: colors.rose, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 20 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  cancelText: { fontSize: 13, color: colors.textLight },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 8,
  },
  logoutText: { color: colors.red, fontWeight: '600', fontSize: 14 },
  aboutText: { ...typography.caption, textAlign: 'center' },
});
