export const colors = {
  rose: '#C4848E',
  roseDark: '#A66B74',
  roseLight: '#F3E4E7',
  roseSoft: '#FAF4F5',

  bg: '#FAFAF9',
  card: '#FFFFFF',
  text: '#1C1C1E',
  textMid: '#6B6B6F',
  textLight: '#A0A0A5',
  border: '#EBEBED',
  subtle: '#F2F2F3',

  green: '#5A9E6F',
  greenBg: '#EDF5F0',
  yellow: '#B89230',
  yellowBg: '#FBF6EA',
  red: '#C25B5B',

  catFur: '#DDD0C8',
  catDark: '#C7B9B0',
  catNose: '#E8A0A0',
  catCheek: '#F0C4C4',
  catEye: '#4A4540',
};

export const typography = {
  pageTitle: { fontSize: 22, fontWeight: '800' as const, color: colors.text },
  sectionHeader: { fontSize: 16, fontWeight: '700' as const, color: colors.text },
  cardTitle: { fontSize: 13, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 12, fontWeight: '400' as const, color: colors.textMid },
  label: { fontSize: 10, fontWeight: '600' as const, textTransform: 'uppercase' as const, letterSpacing: 0.5, color: colors.textLight },
  caption: { fontSize: 9, fontWeight: '400' as const, color: colors.textLight },
};
