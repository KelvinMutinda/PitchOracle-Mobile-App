import React from 'react'
import { useRouter } from 'expo-router'
import { SidebarShell, NavItem, SidebarButton, UserLine } from '../../lib/sidebar'
import { useAuth, signOut } from '../../lib/auth'

export default function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter()
  const user = useAuth()

  const logout = () => {
    onNavigate?.()
    signOut()
    router.replace('/Login' as any)
  }

  return (
    <SidebarShell
      badge="Administrator"
      footer={
        <>
          <UserLine name={user?.name ?? 'Admin'} />
          <SidebarButton label="Log out" icon="log-out-outline" onPress={logout} />
        </>
      }
    >
      <NavItem label="Admin dashboard" icon="speedometer-outline" route="/Admin" onNavigate={onNavigate} />
      <NavItem label="Post prediction" icon="add-circle-outline" route="/prediction" onNavigate={onNavigate} />
      <NavItem label="Results" icon="stats-chart-outline" route="/Results" onNavigate={onNavigate} />
      <NavItem label="Home" icon="home-outline" route="/Home" onNavigate={onNavigate} />
      <NavItem label="Anlytics AI" icon="add-circle-outline" route="/PitchOracle" onNavigate={onNavigate}/>
    </SidebarShell>
  )
}