import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, typography } from '@/constants/tokens';
import { useAuth } from '@/context/AuthContext';
import { apiPut } from '@/lib/api';

const SUPPLEMENTS = [
  'Inositol', 'NAC', 'Omega-3', 'Vitamin D', 'CoQ10', 'Probiotics',
  'Berberine', 'Spearmint Tea', 'Magnesium', 'Zinc', 'Iron', 'Folic Acid',
];

const PCOS_OPTIONS = [
  { value: 'diagnosed', label: 'Yes, diagnosed' },
  { value: 'suspect', label: 'I suspect I might' },
  { value: 'tracking', label: 'Just tracking my health' },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(user?.name || '');
  const [pcosStatus, setPcosStatus] = useState('tracking');
  const [selectedSupplements, setSelectedSupplements] = useState<string[]>([]);
  const [waterGoal, setWaterGoal] = useState(2000);
  const [loading, setLoading] = useState(false);

  function toggleSupplement(s: string) {
    setSelectedSupplements(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  }

  async function finish() {
    setLoading(true);
    try {
      const supplements = selectedSupplements.map(name => ({
        name,
        timeOfDay: ['Omega-3', 'Probiotics', 'CoQ10'].includes(name) ? 'evening' : 'morning',
      }));
      await apiPut('/api/user/onboarding', { name, pcosStatus, supplements, waterGoal });
      await refreshUser();
      router.replace('/(tabs)');
    } catch (err) {
      console.error('Onboarding error:', err);
    } finally {
      setLoading(false);
    }
  }

  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.dots}>
        {[0, 1, 2, 3, 4].map(i => (
          <View key={i} style={[styles.dot, i === step && styles.dotActive, i < step && styles.dotDone]} />
        ))}
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Welcome to PCOS Buddy</Text>
            <Text style={styles.stepSubtitle}>Your daily health companion</Text>
            <Text style={styles.stepBody}>
              Track your sleep, nutrition, supplements, water intake, mood, and cycle — all in one calm, private space.
            </Text>
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>What should we call you?</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={colors.textLight}
              autoCapitalize="words"
              autoFocus
            />
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Have you been diagnosed with PCOS?</Text>
            {PCOS_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.optionCard, pcosStatus === opt.value && styles.optionCardActive]}
                onPress={() => setPcosStatus(opt.value)}
              >
                <Text style={[styles.optionText, pcosStatus === opt.value && styles.optionTextActive]}>
                  {opt.label}
                </Text>
                {pcosStatus === opt.value && <Feather name="check" size={16} color={colors.rose} />}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Taking any supplements?</Text>
            <Text style={styles.stepSubtitle}>Select all that apply</Text>
            <View style={styles.chipGrid}>
              {SUPPLEMENTS.map(s => (
                <TouchableOpacity
                  key={s}
                  style={[styles.chip, selectedSupplements.includes(s) && styles.chipActive]}
                  onPress={() => toggleSupplement(s)}
                >
                  <Text style={[styles.chipText, selectedSupplements.includes(s) && styles.chipTextActive]}>
                    {s}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity onPress={() => setStep(4)}>
              <Text style={styles.skipText}>Not yet, skip</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 4 && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Daily water goal</Text>
            <Text style={styles.stepSubtitle}>You can change this later</Text>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => setWaterGoal(Math.max(1000, waterGoal - 250))}
              >
                <Feather name="minus" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.stepperValue}>{waterGoal} ml</Text>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => setWaterGoal(Math.min(4000, waterGoal + 250))}
              >
                <Feather name="plus" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 16) }]}>
        {step > 0 && (
          <TouchableOpacity style={styles.ghostBtn} onPress={() => setStep(step - 1)}>
            <Text style={styles.ghostBtnText}>Back</Text>
          </TouchableOpacity>
        )}
        <View style={{ flex: 1 }} />
        {step < 4 ? (
          <TouchableOpacity
            style={[styles.nextBtn, step === 1 && !name.trim() && styles.btnDisabled]}
            onPress={() => setStep(step + 1)}
            disabled={step === 1 && !name.trim()}
          >
            <Text style={styles.nextBtnText}>{step === 0 ? 'Get Started' : 'Continue'}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.nextBtn} onPress={finish} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextBtnText}>Start Tracking</Text>}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.subtle },
  dotActive: { backgroundColor: colors.rose, width: 20 },
  dotDone: { backgroundColor: colors.roseLight },
  content: { flexGrow: 1, paddingHorizontal: 24 },
  stepContent: { paddingTop: 40 },
  stepTitle: { ...typography.pageTitle, marginBottom: 8 },
  stepSubtitle: { ...typography.body, fontSize: 14, marginBottom: 24 },
  stepBody: { ...typography.body, fontSize: 14, lineHeight: 22, marginTop: 16 },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 8,
    paddingHorizontal: 14, paddingVertical: 14,
    fontSize: 16, color: colors.text, backgroundColor: colors.card, marginTop: 8,
  },
  optionCard: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 12,
    padding: 16, marginTop: 12, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', backgroundColor: colors.card,
  },
  optionCardActive: { borderColor: colors.rose, backgroundColor: colors.roseSoft },
  optionText: { fontSize: 15, color: colors.text, fontWeight: '500' },
  optionTextActive: { color: colors.roseDark },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20,
    backgroundColor: colors.subtle, borderWidth: 1, borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.roseLight, borderColor: colors.rose },
  chipText: { fontSize: 13, color: colors.textMid, fontWeight: '500' },
  chipTextActive: { color: colors.roseDark },
  skipText: { color: colors.textLight, fontSize: 13, textAlign: 'center', marginTop: 20 },
  stepper: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, marginTop: 32,
  },
  stepperBtn: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1,
    borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  stepperValue: { fontSize: 28, fontWeight: '800', color: colors.text, minWidth: 120, textAlign: 'center' },
  footer: {
    flexDirection: 'row', paddingHorizontal: 24, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg,
  },
  ghostBtn: {
    paddingVertical: 14, paddingHorizontal: 20, borderWidth: 1,
    borderColor: colors.border, borderRadius: 8,
  },
  ghostBtnText: { fontWeight: '600', fontSize: 15, color: colors.text },
  nextBtn: { backgroundColor: colors.rose, borderRadius: 8, paddingVertical: 14, paddingHorizontal: 24 },
  nextBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  btnDisabled: { opacity: 0.5 },
});
