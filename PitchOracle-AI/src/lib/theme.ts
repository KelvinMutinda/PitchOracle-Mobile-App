import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans'

export const C = {
  navy: '#0A1C4D',
  blue: '#2563EB',
  amber: '#F5A524',
  bg: '#FAF8F4',
  card: '#FFFFFF',
  line: '#ECE9E3',
  ink: '#0B1220',
  text: '#374151',
  mute: '#6B7280',
  green: '#0F766E',
  greenBg: '#B9F3E2',
  red: '#DC2626',
  redBg: '#FEE2E2',
  amberBg: '#FFF1CC',
}

export const F = {
  r: 'PlusJakartaSans_400Regular',
  m: 'PlusJakartaSans_500Medium',
  s: 'PlusJakartaSans_600SemiBold',
  b: 'PlusJakartaSans_700Bold',
  x: 'PlusJakartaSans_800ExtraBold',
}

export function useAppFonts() {
  const [loaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  })
  return loaded
}