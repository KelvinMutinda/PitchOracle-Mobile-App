import React from 'react'
import { View, Text, Image, Pressable, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter, usePathname } from 'expo-router'
import { C, F } from './theme'

export type IconName = React.ComponentProps<typeof Ionicons>['name']

export function SidebarShell({
  badge,
  children,
  footer,
}: {
  badge?: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <View style={s.shell}>
      <View style={s.brandRow}>
        <Image
          source={require('../../assets/images/PitchOracle.png')}
          style={s.logo}
          resizeMode="contain"
        />
        <View>
          <Text style={s.brand}>PitchOracle AI</Text>
          {badge ? <Text style={s.badge}>{badge}</Text> : null}
        </View>
      </View>
      <View style={s.nav}>{children}</View>
      <View style={s.footer}>{footer}</View>
    </View>
  )
}

export function NavItem({
  label,
  icon,
  route,
  onNavigate,
}: {
  label: string
  icon: IconName
  route: string
  onNavigate?: () => void
}) {
  const router = useRouter()
  const path = usePathname()
  const on = path.toLowerCase() === route.toLowerCase()
  return (
    <Pressable
      style={[s.item, on && s.itemOn]}
      onPress={() => {
        onNavigate?.()
        if (!on) router.replace(route as any)
      }}
    >
      <Ionicons name={icon} size={20} color={on ? '#FFFFFF' : '#B8C4E6'} />
      <Text style={[s.itemText, on && s.itemTextOn]}>{label}</Text>
    </Pressable>
  )
}

export function SidebarButton({
  label,
  icon,
  onPress,
  primary,
}: {
  label: string
  icon: IconName
  onPress: () => void
  primary?: boolean
}) {
  return (
    <Pressable style={[s.btn, primary && s.btnPrimary]} onPress={onPress}>
      <Ionicons name={icon} size={18} color={primary ? C.navy : '#FFFFFF'} />
      <Text style={[s.btnText, primary && { color: C.navy }]}>{label}</Text>
    </Pressable>
  )
}

export function UserLine({ name }: { name: string }) {
  return (
    <View style={s.userRow}>
      <View style={s.avatar}>
        <Text style={s.avatarText}>{name.charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={s.userName} numberOfLines={1}>
        Hi, {name}
      </Text>
    </View>
  )
}

const s = StyleSheet.create({
  shell: { flex: 1, backgroundColor: C.navy, paddingHorizontal: 14, paddingTop: 28, paddingBottom: 20 },
  brandRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, marginBottom: 26 },
  logo: { width: 36, height: 36, borderRadius: 9, marginRight: 10 },
  brand: { fontFamily: F.b, fontSize: 16, color: '#FFFFFF' },
  badge: { fontFamily: F.m, fontSize: 11, color: C.amber, marginTop: 1 },
  nav: { flex: 1, gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12 },
  itemOn: { backgroundColor: 'rgba(255,255,255,0.14)' },
  itemText: { fontFamily: F.s, fontSize: 14, color: '#B8C4E6' },
  itemTextOn: { color: '#FFFFFF', fontFamily: F.b },
  footer: { gap: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 16 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  btnPrimary: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  btnText: { fontFamily: F.b, fontSize: 13, color: '#FFFFFF' },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.amber, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: F.x, fontSize: 14, color: C.navy },
  userName: { flex: 1, fontFamily: F.s, fontSize: 13, color: '#FFFFFF' },
})