

import React, { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans'


import { api } from '../../lib/api'

const NAVY = '#0A1C4D'

export default function Register() {
  const router = useRouter()
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  })

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Request state
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('') 
  const [success, setSuccess] = useState('') 
  const [slow, setSlow] = useState(false)

  const handleRegister = async () => {
    setSuccess('')

    // Same checks as before, run on the device first so obvious mistakes never hit the server.
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !phone.trim() || !password) {
      return setError('Please fill in all fields.')
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      return setError('Enter a valid email address.')
    }
    if (password.length < 8) {
      return setError('Password must be at least 8 characters.')
    }
    if (password !== confirm) {
      return setError('Passwords do not match.')
    }

    setError('')
    setLoading(true)
    const slowTimer = setTimeout(() => setSlow(true), 5000)

    try {
      // auth: false because a new user has no token yet.
      await api('/api/auth/register', {
        method: 'POST',
        auth: false,
        body: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        },
      })

      setSuccess('Account created! Taking you to sign in…')
      await new Promise((r) => setTimeout(r, 1200))


      router.replace({ pathname: '/Login', params: { registered: '1' } } as any)
    } catch (e) {
    
      setError(e instanceof Error ? e.message : 'Could not create your account.')
    } finally {
      clearTimeout(slowTimer)
      setSlow(false)
      setLoading(false)
    }
  }

  // Keep below all hooks.
  if (!fontsLoaded) return null

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <Image
              source={require('../../../assets/images/PitchOracle.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brandName}>PitchOracle AI</Text>
          </View>

          {/* Title */}
          <View style={styles.titleBlock}>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>
              Create your account to access AI-driven match predictions.
            </Text>
          </View>

          {/* Form card */}
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.half}>
                <Text style={styles.label}>First name</Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    style={styles.input}
                    placeholder="First name"
                    placeholderTextColor="#9CA3AF"
                    value={firstName}
                    onChangeText={setFirstName}
                    editable={!loading}
                  />
                </View>
              </View>
              <View style={styles.half}>
                <Text style={styles.label}>Last name</Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    style={styles.input}
                    placeholder="Last name"
                    placeholderTextColor="#9CA3AF"
                    value={lastName}
                    onChangeText={setLastName}
                    editable={!loading}
                  />
                </View>
              </View>
            </View>

            <Text style={[styles.label, styles.gap]}>Email</Text>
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

            <Text style={[styles.label, styles.gap]}>Phone number</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="call-outline" size={18} color="#6B7280" />
              <TextInput
                style={styles.input}
                placeholder="e.g. 0712 345 678"
                placeholderTextColor="#9CA3AF"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                editable={!loading}
              />
            </View>

            <Text style={[styles.label, styles.gap]}>Password</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={18} color="#6B7280" />
              <TextInput
                style={styles.input}
                placeholder="At least 8 characters"
                placeholderTextColor="#9CA3AF"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!loading}
              />
              <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={10}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color="#6B7280"
                />
              </Pressable>
            </View>

            <Text style={[styles.label, styles.gap]}>Confirm password</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={18} color="#6B7280" />
              <TextInput
                style={styles.input}
                placeholder="Re-enter your password"
                placeholderTextColor="#9CA3AF"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!loading}
                returnKeyType="go" // the keyboard's "Go" key submits the form
                onSubmitEditing={handleRegister}
              />
            </View>

            {/* Messages */}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {success ? <Text style={styles.success}>{success}</Text> : null}
            {loading && slow && !success ? (
              <Text style={styles.hint}>Waking up the server, this can take up to a minute…</Text>
            ) : null}

            {/* Submit button: spinner while loading, ignores taps during the request */}
            <Pressable
              style={({ pressed }) => [styles.button, (pressed || loading) && { opacity: 0.8 }]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Create account</Text>
              )}
            </Pressable>
          </View>

          {/* Footer */}
          <Text style={styles.footer}>
            Already have an account?{' '}
            <Text style={styles.footerLink} onPress={() => router.push('/Login')}>
              Sign in
            </Text>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F4' },
  scroll: { flexGrow: 1 },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 28,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 32, height: 32, borderRadius: 8, marginRight: 10 },
  brandName: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, color: '#111827' },
  titleBlock: { marginTop: 40, marginBottom: 20 },
  title: { fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 26, color: '#0B1220' },
  subtitle: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: '#4B5563',
    marginTop: 8,
  },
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
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  label: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, color: '#374151', marginBottom: 6 },
  gap: { marginTop: 14 },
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
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  error: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, color: '#DC2626', marginTop: 12 },
  success: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, color: '#047857', marginTop: 12 },
  hint: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, color: '#6B7280', marginTop: 8 },
  button: {
    height: 48,
    borderRadius: 12,
    backgroundColor: NAVY,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  buttonText: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: '#FFFFFF' },
  footer: {
    textAlign: 'center',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    color: '#374151',
    marginTop: 24,
  },
  footerLink: { fontFamily: 'PlusJakartaSans_700Bold', color: NAVY },
})