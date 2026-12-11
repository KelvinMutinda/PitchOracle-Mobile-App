import { useSyncExternalStore } from 'react'

export type Role = 'admin' | 'user'
export type AuthUser = { name: string; role: Role } | null

// Set to true once Login calls signIn() with the real role from your API.
// While false, anyone can open the admin pages (handy for testing).
export const ENFORCE_ROLES = false

let user: AuthUser = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

export const signIn = (u: NonNullable<AuthUser>) => {
  user = u
  emit()
}
export const signOut = () => {
  user = null
  emit()
}

export function useAuth(): AuthUser {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    },
    () => user,
    () => user
  )
}