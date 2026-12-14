// src/app/(auth)/Login.tsx

import React, { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'

// useLocalSearchParams reads values passed from another screen, e.g. the
// ?registered=1 that Register sends after a successful sign-up.
import { useRouter, useLocalSearchParams } from 'expo-router'

import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans'

// api() = fetch helper (headers, timeout, readable errors). User = the type of the user object.
import { api, type User } from '../../lib/api'
// useAuth().login(user, token) saves the session on the device and in app state.
import { useAuth } from '../../context/AuthContext'

// Where each role lands after login.
const Role_Routes = {
  admin: '/Admin',
  user: '/Home',
}

const NAVY = '#0A1C4D'
const BLUE = '#2563EB'

export default function Login() {
  const router = useRouter()
  const { login } = useAuth()

  // "1" when the user just came from the Register screen.
  const { registered } = useLocalSearchParams<{ registered?: string }>()

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  })

  // Form fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Request state
  const [loading, setLoading] = useState(false) // true while the request runs
  const [error, setError] = useState('') // red message, '' = none
  const [success, setSuccess] = useState('') // green message, '' = none
  const [slow, setSlow] = useState(false) // true after 5s: the free Render server may be waking up

  const handleSignIn = async () => {
    // Clear messages from any previous attempt.
    setError('')
    setSuccess('')

    // Check the fields before bothering the server.
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }

    setLoading(true)
    // After 5 seconds, explain why it is slow.
    const slowTimer = setTimeout(() => setSlow(true), 5000)

    try {
      // Same endpoint as the web app. auth: false = no token yet, we are fetching one.
      const data = await api<{ user: User; token: string }>('/api/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
        auth: false,
      })

      // Save the token and user on the device (awaited so it is stored before the next screen loads data).
      await login(data.user, data.token)

      // Show a welcome message for a moment, then move on.
      setSuccess(
        data.user.firstName ? `Welcome back, ${data.user.firstName}!` : 'Logged in successfully.'
      )
      await new Promise((r) => setTimeout(r, 900))

      // replace (not push) so the back button does not return to the login screen.
      // "as any" avoids typed-route complaints.
      router.replace(
        (data.user.role === 'admin' ? Role_Routes.admin : Role_Routes.user) as any
      )
    } catch (e) {
      // api() throws readable messages: wrong password, no connection, timeout...
      setError(e instanceof Error ? e.message : 'Could not log in.')
      setSuccess('')
    } finally {
      clearTimeout(slowTimer)
      setSlow(false)
      setLoading(false)
    }
  }

  // Keep this below all hooks: React needs hooks to run in the same order every render.
  if (!fontsLoaded) return null

  return (
    <View style={styles.screen}>
      <View style={styles.content}>
        {/* Header: logo + name, version badge */}
        <View style={styles.headerRow}>
          <View style={styles.brand}>
            <Image
              source={require('../../../assets/images/PitchOracle.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brandName}>PitchOracle AI</Text>
          </View>
          <View style={styles.badge}>
            <View style={styles.badgeDot} />
            <Text style={styles.badgeText}>Forecast v1</Text>
          </View>
        </View>

        {/* Title */}
        <View style={styles.titleBlock}>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>
            Sign in to access your <Text style={styles.highlight}>prediction models</Text> and{' '}
            <Text style={styles.highlight}>live match forecasts</Text>.
          </Text>
        </View>

        {/* Form card */}
        <View style={styles.card}>
          {/* Shown right after registering, until the user tries to sign in */}
          {registered === '1' && !error && !success && (
            <Text style={[styles.success, { marginTop: 0, marginBottom: 12 }]}>
              Your account is ready. Sign in to continue.
            </Text>
          )}

          <Text style={styles.label}>Email</Text>
          <View style={styles.inputWrap}>
            <Ionicons name="mail-outline" size={18} color="#6B7280" />
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor="#9CA3AF"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
          </View>

          <Text style={[styles.label, { marginTop: 14 }]}>Password</Text>
          <View style={styles.inputWrap}>
            <Ionicons name="lock-closed-outline" size={18} color="#6B7280" />
            <TextInput
              style={styles.input}
              placeholder="Enter your password"
              placeholderTextColor="#9CA3AF"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              editable={!loading}
              returnKeyType="go" // the keyboard's "Go" key submits, like Enter on the web
              onSubmitEditing={handleSignIn}
            />
            <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={10}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color="#6B7280"
              />
            </Pressable>
          </View>

          {/* Not wired yet: needs a reset route on the backend. */}
          <Pressable style={styles.forgotWrap}>
            <Text style={styles.forgot}>Forgot password?</Text>
          </Pressable>

          {/* Messages */}
          {!!error && <Text style={styles.error}>{error}</Text>}
          {!!success && <Text style={styles.success}>{success}</Text>}
          {loading && slow && !success && (
            <Text style={styles.hint}>Waking up the server, this can take up to a minute…</Text>
          )}

          {/* Sign-in button: spinner while loading, ignores taps during the request */}
          <Pressable
            style={({ pressed }) => [styles.signin, (pressed || loading) && { opacity: 0.8 }]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.signinText}>Sign In to PitchOracle</Text>
            )}
          </Pressable>
        </View>

        {/* Pushes the footer to the bottom */}
        <View style={{ flex: 1 }} />

        <Text style={styles.footer}>
          New to PitchOracle-AI?{' '}
          <Text style={styles.footerLink} onPress={() => router.push('/Register')}>
            Create an account
          </Text>
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F4' },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 28,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 32, height: 32, borderRadius: 8, marginRight: 10 },
  brandName: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, color: '#111827' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#B9F3E2',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#0F766E', marginRight: 6 },
  badgeText: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 11,
    color: '#0F4F47',
  },
  titleBlock: { marginTop: 64, marginBottom: 20 },
  title: { fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 26, color: '#0B1220' },
  subtitle: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: '#4B5563',
    marginTop: 8,
  },
  highlight: { color: BLUE, fontFamily: 'PlusJakartaSans_500Medium' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECE9E3',
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  label: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, color: '#374151', marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    gap: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    color: '#111827',
    // Removes the blue focus outline in the browser (web only).
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  forgotWrap: { alignSelf: 'flex-end', marginTop: 10 },
  forgot: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, color: '#374151' },
  error: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, color: '#B91C1C', marginTop: 12 },
  success: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, color: '#047857', marginTop: 12 },
  hint: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, color: '#6B7280', marginTop: 8 },
  signin: {
    height: 48,
    borderRadius: 12,
    backgroundColor: NAVY,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  signinText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: '#FFFFFF' },
  footer: {
    textAlign: 'center',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    color: '#374151',
    marginTop: 24,
  },
  footerLink: { fontFamily: 'PlusJakartaSans_700Bold', color: NAVY },
})