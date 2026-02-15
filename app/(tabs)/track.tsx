import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, ActivityIndicator, Image, Alert, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { colors, typography } from '@/constants/tokens';
import { useAuth } from '@/context/AuthContext';
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';
import Svg, { Circle, Path } from 'react-native-svg';

function getToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type SubTab = 'food' | 'supplements' | 'water';

interface FoodEntry {
  id: number; name: string; calories: number; protein: string; carbs: string; fat: string;
  rating: string; giNote: string; mealType: string; loggedAt: string;
}

interface SupplementConfig {
  id: number; name: string; timeOfDay: string;
}

interface SupplementLog {
  supplementId: number; taken: boolean;
}

interface WaterEntry {
  id: number; amount: number; time: string;
}

interface AnalysisResult {
  name: string; calories: number; protein: number; carbs: number; fat: number;
  rating: string; gi_note: string;
}

function WaterRing({ current, goal, size = 140 }: { current: number; goal: number; size?: number }) {
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, current / goal);
  const dashOffset = circumference * (1 - progress);

  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.subtle} strokeWidth={strokeWidth} fill="none" />
      <Circle
        cx={size / 2} cy={size / 2} r={radius}
        stroke={colors.rose} strokeWidth={strokeWidth} fill="none"
        strokeDasharray={`${circumference}`} strokeDashoffset={dashOffset}
        strokeLinecap="round"
        transform={`rotate(-90, ${size / 2}, ${size / 2})`}
      />
    </Svg>
  );
}

export default function TrackScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [subTab, setSubTab] = useState<SubTab>('food');
  const [foodEntries, setFoodEntries] = useState<FoodEntry[]>([]);
  const [suppConfigs, setSuppConfigs] = useState<SupplementConfig[]>([]);
  const [suppLogs, setSuppLogs] = useState<SupplementLog[]>([]);
  const [waterEntries, setWaterEntries] = useState<WaterEntry[]>([]);
  const [waterTotal, setWaterTotal] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mealType, setMealType] = useState('lunch');

  const today = getToday();
  const waterGoal = user?.waterGoal || 2000;

  const loadData = useCallback(async () => {
    try {
      const result = await apiGet<any>(`/api/daily/${today}`);
      setFoodEntries(result.food || []);
      setSuppConfigs(result.supplements?.configs || []);
      setSuppLogs(result.supplements?.logs || []);
      setWaterEntries(result.water?.entries || []);
      setWaterTotal(result.water?.total || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => { loadData(); }, [loadData]);

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera Permission', 'Camera access is needed to analyze your meals.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: true });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      setAnalyzing(true);
      setAnalysisResult(null);
      try {
        const analysis = await apiPost<AnalysisResult>('/api/food/analyze', { image: result.assets[0].base64 });
        setAnalysisResult(analysis);
      } catch (err) {
        Alert.alert('Analysis Failed', 'Could not analyze the photo. Please try again.');
        setPhotoUri(null);
      } finally {
        setAnalyzing(false);
      }
    }
  }

  async function pickImage() {
    const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.7, base64: true });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      setAnalyzing(true);
      setAnalysisResult(null);
      try {
        const analysis = await apiPost<AnalysisResult>('/api/food/analyze', { image: result.assets[0].base64 });
        setAnalysisResult(analysis);
      } catch (err) {
        Alert.alert('Analysis Failed', 'Could not analyze the photo. Please try again.');
        setPhotoUri(null);
      } finally {
        setAnalyzing(false);
      }
    }
  }

  async function logFood() {
    if (!analysisResult) return;
    try {
      await apiPost('/api/food/log', {
        date: today, name: analysisResult.name,
        calories: analysisResult.calories, protein: String(analysisResult.protein),
        carbs: String(analysisResult.carbs), fat: String(analysisResult.fat),
        rating: analysisResult.rating, giNote: analysisResult.gi_note, mealType,
      });
      await apiPut('/api/streak/update', { date: today });
      setAnalysisResult(null);
      setPhotoUri(null);
      await loadData();
    } catch (err) { console.error(err); }
  }

  async function toggleSupplement(supplementId: number, taken: boolean) {
    try {
      await apiPut(`/api/daily/${today}/supplements`, { [supplementId]: !taken });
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

  async function undoWater() {
    try {
      await apiDelete(`/api/daily/${today}/water/last`);
      await loadData();
    } catch (err) { console.error(err); }
  }

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  if (loading) {
    return (
      <View style={[styles.loadCenter, { paddingTop: insets.top + webTopInset }]}>
        <ActivityIndicator size="large" color={colors.rose} />
      </View>
    );
  }

  const morningSupps = suppConfigs.filter(s => s.timeOfDay === 'morning');
  const eveningSupps = suppConfigs.filter(s => s.timeOfDay === 'evening');
  const takenCount = suppLogs.filter(l => l.taken).length;

  function getRatingStyle(rating: string) {
    if (rating === 'good') return { bg: colors.greenBg, text: colors.green, label: 'PCOS-friendly' };
    if (rating === 'moderate') return { bg: colors.yellowBg, text: colors.yellow, label: 'Moderate' };
    return { bg: colors.red, text: '#fff', label: 'Limit' };
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + webTopInset + 16, paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 0) + 100 }}
    >
      <View style={styles.px}>
        <Text style={styles.title}>Track</Text>
      </View>

      <View style={[styles.px, styles.tabRow]}>
        {(['food', 'supplements', 'water'] as SubTab[]).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabBtn, subTab === tab && styles.tabBtnActive]}
            onPress={() => setSubTab(tab)}
          >
            <Text style={[styles.tabBtnText, subTab === tab && styles.tabBtnTextActive]}>
              {tab === 'food' ? 'Food' : tab === 'supplements' ? 'Supplements' : 'Water'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {subTab === 'food' && (
        <View style={styles.px}>
          {!photoUri && !analysisResult && (
            <View style={{ gap: 8 }}>
              <TouchableOpacity style={styles.cameraBtn} onPress={takePhoto}>
                <Feather name="camera" size={22} color="#fff" />
                <Text style={styles.cameraBtnText}>Snap a photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.galleryBtn} onPress={pickImage}>
                <Feather name="image" size={18} color={colors.textMid} />
                <Text style={styles.galleryBtnText}>Choose from gallery</Text>
              </TouchableOpacity>
            </View>
          )}

          {analyzing && photoUri && (
            <View style={styles.card}>
              <Image source={{ uri: photoUri }} style={styles.photoThumb} />
              <View style={styles.shimmer}>
                <ActivityIndicator color={colors.rose} size="small" />
                <Text style={styles.shimmerText}>Analyzing your meal...</Text>
              </View>
            </View>
          )}

          {analysisResult && (
            <View style={styles.card}>
              {photoUri && <Image source={{ uri: photoUri }} style={styles.photoThumb} />}
              
              <Text style={styles.label}>FOOD NAME</Text>
              <TextInput
                style={styles.editInput}
                value={analysisResult.name}
                onChangeText={(text) => setAnalysisResult({ ...analysisResult, name: text })}
                placeholder="Food name"
              />

              <View style={[styles.ratingBadge, { backgroundColor: getRatingStyle(analysisResult.rating).bg, marginTop: 12 }]}>
                <Text style={[styles.ratingText, { color: getRatingStyle(analysisResult.rating).text }]}>
                  {getRatingStyle(analysisResult.rating).label}
                </Text>
              </View>

              <View style={styles.macroGrid}>
                <View style={styles.macroItem}>
                  <Text style={styles.macroLabel}>Calories</Text>
                  <TextInput
                    style={styles.macroEditInput}
                    value={String(analysisResult.calories)}
                    onChangeText={(text) => setAnalysisResult({ ...analysisResult, calories: parseInt(text) || 0 })}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.macroItem}>
                  <Text style={styles.macroLabel}>Protein (g)</Text>
                  <TextInput
                    style={styles.macroEditInput}
                    value={String(analysisResult.protein)}
                    onChangeText={(text) => setAnalysisResult({ ...analysisResult, protein: parseFloat(text) || 0 })}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.macroItem}>
                  <Text style={styles.macroLabel}>Carbs (g)</Text>
                  <TextInput
                    style={styles.macroEditInput}
                    value={String(analysisResult.carbs)}
                    onChangeText={(text) => setAnalysisResult({ ...analysisResult, carbs: parseFloat(text) || 0 })}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.macroItem}>
                  <Text style={styles.macroLabel}>Fat (g)</Text>
                  <TextInput
                    style={styles.macroEditInput}
                    value={String(analysisResult.fat)}
                    onChangeText={(text) => setAnalysisResult({ ...analysisResult, fat: parseFloat(text) || 0 })}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <Text style={styles.label}>PCOS NOTE</Text>
              <TextInput
                style={[styles.editInput, { height: 60, textAlignVertical: 'top' }]}
                value={analysisResult.gi_note}
                onChangeText={(text) => setAnalysisResult({ ...analysisResult, gi_note: text })}
                multiline
                placeholder="Notes about GI and PCOS compatibility"
              />

              <View style={styles.mealTypeRow}>
                {['breakfast', 'lunch', 'dinner', 'snack'].map(mt => (
                  <TouchableOpacity
                    key={mt}
                    style={[styles.mealTypeBtn, mealType === mt && styles.mealTypeBtnActive]}
                    onPress={() => setMealType(mt)}
                  >
                    <Text style={[styles.mealTypeText, mealType === mt && styles.mealTypeTextActive]}>
                      {mt.charAt(0).toUpperCase() + mt.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.foodActions}>
                <TouchableOpacity style={styles.logBtn} onPress={logFood}>
                  <Text style={styles.logBtnText}>Log this</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.retakeBtn} onPress={() => { setAnalysisResult(null); setPhotoUri(null); }}>
                  <Text style={styles.retakeBtnText}>Retake</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {foodEntries.length > 0 && (
            <View style={[styles.card, { marginTop: 12 }]}>
              <Text style={styles.label}>TODAY'S MEALS</Text>
              {foodEntries.map(entry => (
                <View key={entry.id} style={styles.foodItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.foodItemName}>{entry.name}</Text>
                    <Text style={styles.foodItemMeta}>
                      {entry.calories} cal · {entry.mealType || 'meal'}
                    </Text>
                  </View>
                  {entry.rating && (
                    <View style={[styles.ratingBadgeSmall, { backgroundColor: getRatingStyle(entry.rating).bg }]}>
                      <Text style={[styles.ratingTextSmall, { color: getRatingStyle(entry.rating).text }]}>
                        {getRatingStyle(entry.rating).label}
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {subTab === 'supplements' && (
        <View style={styles.px}>
          {suppConfigs.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.emptyText}>No supplements configured yet.</Text>
              <Text style={styles.emptySubtext}>Add supplements in your Profile settings.</Text>
            </View>
          ) : (
            <>
              {morningSupps.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.label}>MORNING</Text>
                  {morningSupps.map(supp => {
                    const log = suppLogs.find(l => l.supplementId === supp.id);
                    const taken = log?.taken || false;
                    return (
                      <TouchableOpacity key={supp.id} style={styles.suppRow} onPress={() => toggleSupplement(supp.id, taken)}>
                        <View style={[styles.checkbox, taken && styles.checkboxChecked]}>
                          {taken && <Feather name="check" size={12} color="#fff" />}
                        </View>
                        <Text style={[styles.suppName, taken && styles.suppNameDone]}>{supp.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              {eveningSupps.length > 0 && (
                <View style={[styles.card, { marginTop: 12 }]}>
                  <Text style={styles.label}>EVENING</Text>
                  {eveningSupps.map(supp => {
                    const log = suppLogs.find(l => l.supplementId === supp.id);
                    const taken = log?.taken || false;
                    return (
                      <TouchableOpacity key={supp.id} style={styles.suppRow} onPress={() => toggleSupplement(supp.id, taken)}>
                        <View style={[styles.checkbox, taken && styles.checkboxChecked]}>
                          {taken && <Feather name="check" size={12} color="#fff" />}
                        </View>
                        <Text style={[styles.suppName, taken && styles.suppNameDone]}>{supp.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              <View style={[styles.card, { marginTop: 12 }]}>
                <Text style={styles.label}>ADHERENCE</Text>
                <Text style={styles.adherenceText}>
                  {takenCount} of {suppConfigs.length} taken today
                </Text>
                <View style={styles.progressBg}>
                  <View style={[styles.progressFill, { width: `${suppConfigs.length > 0 ? (takenCount / suppConfigs.length) * 100 : 0}%` }]} />
                </View>
              </View>
            </>
          )}
        </View>
      )}

      {subTab === 'water' && (
        <View style={styles.px}>
          <View style={styles.card}>
            <View style={styles.waterRingContainer}>
              <WaterRing current={waterTotal} goal={waterGoal} size={160} />
              <View style={styles.waterRingCenter}>
                <Text style={styles.waterRingValue}>{waterTotal}</Text>
                <Text style={styles.waterRingUnit}>of {waterGoal} ml</Text>
              </View>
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

          {waterEntries.length > 0 && (
            <View style={[styles.card, { marginTop: 12 }]}>
              <Text style={styles.label}>TODAY'S LOG</Text>
              {waterEntries.map((entry, i) => {
                const time = new Date(entry.time);
                const timeStr = time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
                return (
                  <View key={i} style={styles.waterLogItem}>
                    <Text style={styles.waterLogTime}>{timeStr}</Text>
                    <Text style={styles.waterLogAmount}>{entry.amount}ml</Text>
                  </View>
                );
              })}
              <TouchableOpacity style={styles.undoBtn} onPress={undoWater}>
                <Feather name="rotate-ccw" size={14} color={colors.textLight} />
                <Text style={styles.undoBtnText}>Undo last entry</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  loadCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  px: { paddingHorizontal: 16 },
  title: { ...typography.pageTitle, marginBottom: 16 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  tabBtn: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: colors.subtle,
  },
  tabBtnActive: { backgroundColor: colors.rose },
  tabBtnText: { fontSize: 13, fontWeight: '600', color: colors.textMid },
  tabBtnTextActive: { color: '#fff' },
  card: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: 12, padding: 14,
  },
  label: { ...typography.label, marginBottom: 10 },
  cameraBtn: {
    backgroundColor: colors.rose, borderRadius: 12, padding: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  cameraBtnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  galleryBtn: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  galleryBtnText: { color: colors.textMid, fontWeight: '500', fontSize: 14 },
  photoThumb: { width: '100%', height: 180, borderRadius: 8, marginBottom: 12 },
  shimmer: { alignItems: 'center', gap: 8, paddingVertical: 12 },
  shimmerText: { ...typography.body, fontSize: 13 },
  foodName: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 8 },
  ratingBadge: {
    alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 6, marginBottom: 12,
  },
  ratingText: { fontSize: 11, fontWeight: '600' },
  ratingBadgeSmall: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  ratingTextSmall: { fontSize: 9, fontWeight: '600' },
  macroGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  macroItem: {
    flex: 1, minWidth: '40%', backgroundColor: colors.subtle,
    borderRadius: 8, padding: 10, alignItems: 'center',
  },
  macroValue: { fontSize: 16, fontWeight: '700', color: colors.text },
  macroLabel: { fontSize: 10, color: colors.textLight, marginTop: 2, textTransform: 'uppercase' },
  giNote: { ...typography.body, fontSize: 12, fontStyle: 'italic', marginBottom: 12, lineHeight: 18 },
  mealTypeRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  mealTypeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, backgroundColor: colors.subtle },
  mealTypeBtnActive: { backgroundColor: colors.roseLight },
  mealTypeText: { fontSize: 11, fontWeight: '600', color: colors.textMid },
  mealTypeTextActive: { color: colors.roseDark },
  foodActions: { flexDirection: 'row', gap: 8 },
  logBtn: { flex: 1, backgroundColor: colors.rose, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  logBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  retakeBtn: {
    flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 8,
    paddingVertical: 12, alignItems: 'center',
  },
  retakeBtnText: { color: colors.text, fontWeight: '600', fontSize: 14 },
  foodItem: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.subtle,
  },
  foodItemName: { fontSize: 14, fontWeight: '600', color: colors.text },
  foodItemMeta: { fontSize: 11, color: colors.textLight, marginTop: 2 },
  suppRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 1.5,
    borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: colors.rose, borderColor: colors.rose },
  suppName: { fontSize: 14, color: colors.text, fontWeight: '500' },
  suppNameDone: { textDecorationLine: 'line-through', color: colors.textLight },
  adherenceText: { fontSize: 13, color: colors.textMid, marginBottom: 8 },
  progressBg: { height: 4, borderRadius: 2, backgroundColor: colors.subtle },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: colors.rose },
  emptyText: { fontSize: 14, color: colors.textMid, textAlign: 'center' },
  emptySubtext: { fontSize: 12, color: colors.textLight, textAlign: 'center', marginTop: 4 },
  waterRingContainer: { alignItems: 'center', justifyContent: 'center', marginVertical: 16, position: 'relative' },
  waterRingCenter: { position: 'absolute', alignItems: 'center' },
  waterRingValue: { fontSize: 28, fontWeight: '800', color: colors.text },
  waterRingUnit: { fontSize: 11, color: colors.textLight, marginTop: 2 },
  waterBtns: { flexDirection: 'row', gap: 8, marginTop: 4 },
  waterBtnSmall: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.subtle, alignItems: 'center' },
  waterBtnSmallText: { fontSize: 13, fontWeight: '600', color: colors.textMid },
  waterBtnLarge: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.roseLight, alignItems: 'center' },
  waterBtnLargeText: { fontSize: 13, fontWeight: '600', color: colors.roseDark },
  waterLogItem: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.subtle,
  },
  waterLogTime: { fontSize: 12, color: colors.textLight },
  waterLogAmount: { fontSize: 12, fontWeight: '600', color: colors.text },
  undoBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, marginTop: 12, paddingVertical: 8,
  },
  undoBtnText: { fontSize: 12, color: colors.textLight },
  editInput: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: colors.text,
    backgroundColor: colors.bg,
  },
  macroEditInput: {
    fontSize: 16, fontWeight: '700', color: colors.text,
    width: '100%', textAlign: 'center',
    paddingVertical: 4,
  },
});
