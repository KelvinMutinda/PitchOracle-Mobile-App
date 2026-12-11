import React, { useEffect, useRef, useState } from 'react'
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  Animated,
  ActivityIndicator,
  TextInput,
  TextInputProps,
  StyleSheet,
  useWindowDimensions,
  ViewStyle,
  Platform,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { C, F } from './theme'
import { useAuth, ENFORCE_ROLES } from './auth'
import AdminSidebar from '../app/Sidebars/AdminSidebar'
import UserSidebar from '../app/Sidebars/UserSidebar'

export { C, F, useAppFonts } from './theme'

const DRAWER = 272
type Role = 'admin' | 'user' | 'auto'
type IconName = React.ComponentProps<typeof Ionicons>['name']

/* ---------- page shell with sidebar ---------- */

export function Screen({ role, children }: { role: Role; children: React.ReactNode }) {
  const { width } = useWindowDimensions()
  const wide = width >= 900
  const [open, setOpen] = useState(false)
  const slide = useRef(new Animated.Value(-DRAWER)).current
  const user = useAuth()
  const router = useRouter()
  const effective = role === 'auto' ? (user?.role === 'admin' ? 'admin' : 'user') : role

  useEffect(() => {
    Animated.timing(slide, {
      toValue: open ? 0 : -DRAWER,
      duration: 220,
      useNativeDriver: Platform.OS !== 'web',
    }).start()
  }, [open, slide])

  if (ENFORCE_ROLES && role === 'admin' && user?.role !== 'admin') {
    return (
      <View style={s.denied}>
        <Text style={s.deniedTitle}>Admins only</Text>
        <Text style={s.deniedText}>You need an administrator account to open this page.</Text>
        <Button label="Go to login" onPress={() => router.replace('/Login' as any)} />
      </View>
    )
  }

  const Sidebar = effective === 'admin' ? AdminSidebar : UserSidebar
  const close = () => setOpen(false)

  return (
    <View style={s.root}>
      {wide ? (
        <View style={s.fixed}>
          <Sidebar />
        </View>
      ) : null}

      <View style={s.main}>
        {!wide ? (
          <View style={s.topbar}>
            <Pressable onPress={() => setOpen(true)} hitSlop={10}>
              <Ionicons name="menu" size={26} color="#111827" />
            </Pressable>
            <Image source={require('../../assets/images/PitchOracle.png')} style={s.topLogo} resizeMode="contain" />
            <Text style={s.topBrand}>PitchOracle AI</Text>
          </View>
        ) : null}

        <ScrollView
          contentContainerStyle={s.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[s.content, { maxWidth: wide ? 880 : 560 }]}>{children}</View>
        </ScrollView>
      </View>

      {!wide ? (
        <>
          <Pressable
            style={[StyleSheet.absoluteFill, s.backdrop, { pointerEvents: open ? 'auto' : 'none', opacity: open ? 1 : 0 }]}
            onPress={close}
          />
          <Animated.View
            style={[s.drawer, { transform: [{ translateX: slide }], pointerEvents: open ? 'auto' : 'none' }]}
          >
            <Sidebar onNavigate={close} />
          </Animated.View>
        </>
      ) : null}
    </View>
  )
}

/* ---------- building blocks ---------- */

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={s.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

export function Pill({ text, tone = 'info' }: { text: string; tone?: 'good' | 'bad' | 'info' | 'warn' }) {
  const map = {
    good: { bg: C.greenBg, fg: '#0F4F47' },
    bad: { bg: C.redBg, fg: '#991B1B' },
    info: { bg: '#E0E9FF', fg: '#1E3A8A' },
    warn: { bg: C.amberBg, fg: '#92400E' },
  }[tone]
  return (
    <View style={[s.pill, { backgroundColor: map.bg }]}>
      <Text style={[s.pillText, { color: map.fg }]}>{text}</Text>
    </View>
  )
}

export function StatCard({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon: IconName }) {
  return (
    <View style={s.stat}>
      <Ionicons name={icon} size={18} color={C.navy} />
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
      {sub ? <Text style={s.statSub}>{sub}</Text> : null}
    </View>
  )
}

export function Bar({ pct, color = C.amber }: { pct: number; color?: string }) {
  return (
    <View style={s.barTrack}>
      <View style={[s.barFill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }]} />
    </View>
  )
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  small,
  disabled,
  loading,
}: {
  label: string
  onPress: () => void
  variant?: 'primary' | 'outline' | 'danger'
  small?: boolean
  disabled?: boolean
  loading?: boolean
}) {
  const bg = variant === 'primary' ? C.navy : '#FFFFFF'
  const fg = variant === 'primary' ? '#FFFFFF' : variant === 'danger' ? C.red : C.navy
  const border = variant === 'primary' ? C.navy : variant === 'danger' ? '#F3C4C4' : '#D1D5DB'
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSm,
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.5 : pressed ? 0.9 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[s.btnText, small && { fontSize: 12 }, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  )
}

export function Field({ label, wrapStyle, ...rest }: { label: string; wrapStyle?: ViewStyle } & TextInputProps) {
  return (
    <View style={[{ marginTop: 12 }, wrapStyle]}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput placeholderTextColor="#9CA3AF" {...rest} style={s.fieldInput} />
    </View>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: C.bg },
  fixed: { width: 248 },
  main: { flex: 1 },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    backgroundColor: '#FFFFFF',
  },
  topLogo: { width: 28, height: 28, borderRadius: 7 },
  topBrand: { fontFamily: F.b, fontSize: 15, color: '#111827' },
  scroll: { flexGrow: 1 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40 },
  backdrop: { backgroundColor: 'rgba(11,18,32,0.45)' },
  drawer: { position: 'absolute', top: 0, bottom: 0, left: 0, width: DRAWER },
  denied: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  deniedTitle: { fontFamily: F.x, fontSize: 22, color: C.ink },
  deniedText: { fontFamily: F.r, fontSize: 14, color: C.mute, textAlign: 'center', marginBottom: 8 },
  card: {
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 10 },
  sectionTitle: { fontFamily: F.b, fontSize: 16, color: C.ink },
  sectionAction: { fontFamily: F.s, fontSize: 12, color: C.blue },
  pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  pillText: { fontFamily: F.s, fontSize: 11 },
  stat: { flex: 1, minWidth: 130, backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 12, gap: 2 },
  statValue: { fontFamily: F.x, fontSize: 22, color: C.ink, marginTop: 6 },
  statLabel: { fontFamily: F.s, fontSize: 11, color: C.text },
  statSub: { fontFamily: F.r, fontSize: 10, color: C.mute },
  barTrack: { height: 7, borderRadius: 4, backgroundColor: '#EEF0F4', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  btn: { height: 46, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnSm: { height: 34, borderRadius: 9, paddingHorizontal: 12 },
  btnText: { fontFamily: F.b, fontSize: 14 },
  fieldLabel: { fontFamily: F.s, fontSize: 12, color: C.text, marginBottom: 6 },
  fieldInput: {
    height: 44,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontFamily: F.r,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
})