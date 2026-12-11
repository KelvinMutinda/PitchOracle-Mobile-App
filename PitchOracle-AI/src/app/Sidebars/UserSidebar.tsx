import React from 'react'
import { useRouter } from 'expo-router'
import { SidebarShell, NavItem, SidebarButton, UserLine } from '../../lib/sidebar'
import { useAuth, signOut } from '../../lib/auth'

export default function UserSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter()
  const user = useAuth()

  const go = (route: string) => {
    onNavigate?.()
    router.replace(route as any)
  }
  const logout = () => {
    onNavigate?.()
    signOut()
    router.replace('/Login' as any)
  }

  return (
    <SidebarShell
      footer={
        user ? (
          <>
            <UserLine name={user.name} />
            <SidebarButton label="Log out" icon="log-out-outline" onPress={logout} />
          </>
        ) : (
          <>
            <SidebarButton label="Login" icon="log-in-outline" onPress={() => go('/Login')} primary />
            <SidebarButton label="Register" icon="person-add-outline" onPress={() => go('/Register')} />
          </>
        )
      }
    >
      <NavItem label="Home" icon="home-outline" route="/Home" onNavigate={onNavigate} />
      <NavItem label="Results" icon="stats-chart-outline" route="/Results" onNavigate={onNavigate} />
    </SidebarShell>
  )
}