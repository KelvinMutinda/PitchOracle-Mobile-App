import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'

const hasLocal = () => typeof localStorage !== 'undefined'

export const storage = {
  async get(key: string) {
    if (Platform.OS === 'web') return hasLocal() ? localStorage.getItem(key) : null
    return SecureStore.getItemAsync(key)
  },
  async set(key: string, value: string) {
    if (Platform.OS === 'web') { if (hasLocal()) localStorage.setItem(key, value); return }
    await SecureStore.setItemAsync(key, value)
  },
  async remove(key: string) {
    if (Platform.OS === 'web') { if (hasLocal()) localStorage.removeItem(key); return }
    await SecureStore.deleteItemAsync(key)
  },
}