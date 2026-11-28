export const colors = {
  navy: '#0D456F',
  navyDeep: '#082F52',
  navySoft: '#EAF2F7',
  cream: '#F7F0E2',
  creamElevated: '#FFFBF3',
  creamSoft: '#FBF6EC',
  gold: '#C5923D',
  goldDeep: '#80551C',
  goldSoft: '#E7C98F',
  hope: '#496B43',
  hopeSoft: '#EDF3E9',
  sky: '#A9C9DB',
  rose: '#D9847A',
  roseSoft: '#F9EAE7',
  ink: '#23394A',
  inkSoft: '#55616E',
  line: '#E6DAC8',
  lineSoft: '#F0E7D9',
  white: '#FFFFFF',
  danger: '#A84747',
  night: '#0C2340',
  nightCard: '#172E4A',
} as const;

export const fonts = {
  display: 'CormorantGaramond_700Bold',
  heading: 'CormorantGaramond_600SemiBold',
  headingMedium: 'CormorantGaramond_500Medium',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 30,
  pill: 999,
} as const;

export const typeScale = {
  display: 44,
  title: 32,
  heading: 24,
  body: 16,
  bodySmall: 14,
  caption: 12,
  micro: 10,
} as const;

export const shadows = {
  soft: {
    shadowColor: '#0B2E4F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  card: {
    shadowColor: '#0B2E4F',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
} as const;
